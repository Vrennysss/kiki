import os
from datetime import timedelta

from django.utils import timezone

from vault import storage
from vault.models import FileShare, VaultFile, Zone, ZoneMember
from vault.views import clean_name

from .base import SECRET, VaultTestCase, upload_file


class UploadTests(VaultTestCase):
    def test_upload_encrypts_on_disk_and_roundtrips(self):
        res = self.upload(self.anna)
        self.assertEqual(res.status_code, 201)
        self.assertEqual((res.data["name"], res.data["size"], res.data["shares"]), ("passport.pdf", len(SECRET), []))
        file = VaultFile.objects.get()
        raw = storage.path_of(file.storage_name).read_bytes()
        self.assertNotIn(b"very secret", raw)
        self.assertNotIn(SECRET, raw)
        self.assertNotIn(b"passport", raw)
        self.assertRegex(file.storage_name, r"^[0-9a-f]{32}\.bin$")
        res, body = self.download(self.anna, file)
        self.assertEqual((res.status_code, body), (200, SECRET))

    def test_response_headers_force_download(self):
        file = self.make_file(self.anna, "отчёт 2026.pdf")
        res, _ = self.download(self.anna, file)
        self.assertEqual(res["Content-Type"], "application/octet-stream")
        self.assertIn("attachment", res["Content-Disposition"])
        self.assertIn("filename*=", res["Content-Disposition"])  # кириллица
        self.assertEqual(res["Content-Length"], str(len(SECRET)))
        self.assertEqual(res["X-Content-Type-Options"], "nosniff")
        self.assertIn("no-store", res["Cache-Control"])

    def test_html_file_is_not_served_as_page(self):
        file = self.make_file(self.anna, "x.html", b"<script>alert(1)</script>")
        res, body = self.download(self.anna, file)
        self.assertEqual(res["Content-Type"], "application/octet-stream")
        self.assertIn("attachment", res["Content-Disposition"])
        self.assertEqual(body, b"<script>alert(1)</script>")

    def test_big_multichunk_file(self):
        data = os.urandom(200_000)
        file = self.make_file(self.anna, "big.bin", data)
        self.assertEqual(self.download(self.anna, file)[1], data)

    def test_empty_file(self):
        file = self.make_file(self.anna, "empty.txt", b"")
        res, body = self.download(self.anna, file)
        self.assertEqual((res.status_code, body), (200, b""))

    def test_name_is_sanitized(self):
        for raw, expected in (
            ("../../etc/passwd", "passwd"),
            ("C:\\Users\\a\\secret.txt", "secret.txt"),
            ("a\x00b\r\n.pdf", "ab.pdf"),
            ("   ", "Файл"),
            ("...", "Файл"),
            ("  много   пробелов.txt ", "много пробелов.txt"),
        ):
            self.assertEqual(clean_name(raw), expected, raw)
        long = clean_name("x" * 300 + ".pdf")
        self.assertEqual((len(long), long[-4:]), (200, ".pdf"))

    def test_upload_with_hostile_name_stores_random_blob(self):
        res = self.upload(self.anna, "../../evil.sh")
        self.assertEqual(res.data["name"], "evil.sh")
        self.assertEqual(len(self.blobs()), 1)
        self.assertEqual(os.listdir(self.media), ["vault"])

    def test_rename(self):
        file = self.make_file(self.anna)
        res = self.client_for(self.anna).patch(f"/api/vault/files/{file.pk}/", {"name": " Новое/имя.pdf "}, format="json")
        self.assertEqual(res.data["name"], "имя.pdf")
        self.assertEqual(self.client_for(self.max).patch(f"/api/vault/files/{file.pk}/", {"name": "x"}, format="json").status_code, 404)

    def test_requires_a_file(self):
        self.assertEqual(self.client_for(self.anna).post(self.files_url, {}, format="multipart").status_code, 400)
        self.assertEqual(VaultFile.objects.count(), 0)
        self.assertEqual(self.upload(self.stranger).status_code, 201)  # общее пространство для файлов не нужно

    def test_limits(self):
        with self.settings(VAULT_MAX_FILE_BYTES=10):
            self.assertEqual(self.upload(self.anna).status_code, 400)
        with self.settings(VAULT_USER_QUOTA_BYTES=len(SECRET) + 5):
            self.assertEqual(self.upload(self.anna).status_code, 201)
            self.assertEqual(self.upload(self.anna).status_code, 400)
            self.assertEqual(self.upload(self.max).status_code, 201)  # квота у каждого своя
        with self.settings(MAX_VAULT_FILES_PER_USER=1):
            self.assertEqual(self.upload(self.irina).status_code, 201)
            self.assertEqual(self.upload(self.irina).status_code, 400)
        self.assertEqual(self.blobs().__len__(), VaultFile.objects.count())

    def test_failed_upload_leaves_no_blob(self):
        from unittest.mock import patch

        with patch("vault.views.crypto.encrypt_stream", side_effect=OSError("disk full")):
            res = self.upload(self.anna)
        self.assertEqual(res.status_code, 507)  # понятная ошибка вместо 500
        self.assertIn("Сообщите администратору", res.data["detail"])
        self.assertEqual(self.blobs(), [])
        self.assertFalse(VaultFile.objects.exists())

    def test_unwritable_storage_dir_gives_readable_error(self):
        from unittest.mock import patch

        with patch("vault.views.storage.path_of", side_effect=PermissionError("denied")):
            res = self.upload(self.anna)
        self.assertEqual(res.status_code, 507)
        self.assertFalse(VaultFile.objects.exists())

    def test_list_is_mine_only_with_quota(self):
        self.make_file(self.anna, "a.pdf")
        self.make_file(self.max, "m.pdf")
        data = self.client_for(self.anna).get(self.files_url).data
        self.assertEqual([f["name"] for f in data["files"]], ["a.pdf"])
        self.assertEqual(data["quota"]["used"], len(SECRET))
        self.assertGreater(data["quota"]["limit"], data["quota"]["used"])

    def test_delete_removes_blob(self):
        file = self.make_file(self.anna)
        self.assertEqual(len(self.blobs()), 1)
        self.assertEqual(self.client_for(self.max).delete(f"/api/vault/files/{file.pk}/").status_code, 404)
        self.assertEqual(self.client_for(self.anna).delete(f"/api/vault/files/{file.pk}/").status_code, 204)
        self.assertEqual(self.blobs(), [])

    def test_deleting_an_account_removes_its_blobs(self):
        self.make_file(self.anna)
        self.make_file(self.max)
        self.anna.delete()
        self.assertEqual(len(self.blobs()), 1)
        self.max.delete()
        self.assertEqual(self.blobs(), [])


class PrivacyTests(VaultTestCase):
    def test_other_people_cannot_download_or_even_see_personal_file(self):
        file = self.make_file(self.anna)
        for user in (self.max, self.katya, self.stranger):
            self.assertEqual(self.client_for(user).get(f"/api/vault/files/{file.pk}/download/").status_code, 404, user)
        self.assertEqual(self.client_for(self.max).get(self.files_url).data["files"], [])

    def test_anonymous_cannot_download(self):
        from rest_framework.test import APIClient

        file = self.make_file(self.anna)
        self.assertEqual(APIClient().get(f"/api/vault/files/{file.pk}/download/").status_code, 403)

    def test_unknown_file(self):
        self.assertEqual(self.client_for(self.anna).get("/api/vault/files/999/download/").status_code, 404)

    def test_database_holds_no_plaintext_key(self):
        file = self.make_file(self.anna)
        self.assertEqual(len(bytes(file.wrapped_key)), 12 + 32 + 16)
        self.assertNotIn(SECRET, bytes(file.wrapped_key))

    def test_tampered_blob_is_refused_not_served(self):
        file = self.make_file(self.anna)
        path = storage.path_of(file.storage_name)
        raw = bytearray(path.read_bytes())
        raw[-3] ^= 1
        path.write_bytes(bytes(raw))
        res = self.client_for(self.anna).get(f"/api/vault/files/{file.pk}/download/")
        self.assertEqual(res.status_code, 404)

    def test_missing_blob(self):
        file = self.make_file(self.anna)
        storage.path_of(file.storage_name).unlink()
        self.assertEqual(self.client_for(self.anna).get(f"/api/vault/files/{file.pk}/download/").status_code, 404)

    def test_wrong_master_key_cannot_decrypt(self):
        from vault import crypto

        file = self.make_file(self.anna)
        with self.settings(VAULT_MASTER_KEY=crypto.generate_master_key()):
            self.assertEqual(self.client_for(self.anna).get(f"/api/vault/files/{file.pk}/download/").status_code, 404)


class ZoneTests(VaultTestCase):
    def test_create_with_invites(self):
        res = self.client_for(self.anna).post(self.zones_url, {"name": "Документы", "color": "sky", "invite_user_ids": [self.max.pk]}, format="json")
        self.assertEqual(res.status_code, 201)
        self.assertEqual({m["user_id"]: m["status"] for m in res.data["members"]}, {self.anna.pk: "ok", self.max.pk: "pending"})
        self.assertTrue(res.data["is_owner"])

    def test_invite_any_active_user_but_not_unknown_ones(self):
        res = self.client_for(self.anna).post(self.zones_url, {"name": "Х", "invite_user_ids": [self.stranger.pk]}, format="json")
        self.assertEqual(res.status_code, 201)  # общее пространство не нужно
        res = self.client_for(self.anna).post(self.zones_url, {"name": "Y", "invite_user_ids": [99999]}, format="json")
        self.assertEqual(res.status_code, 400)
        self.assertEqual(Zone.objects.count(), 1)

    def test_limit(self):
        with self.settings(MAX_ZONES_PER_USER=1):
            c = self.client_for(self.anna)
            self.assertEqual(c.post(self.zones_url, {"name": "А"}, format="json").status_code, 201)
            self.assertEqual(c.post(self.zones_url, {"name": "Б"}, format="json").status_code, 400)

    def test_pending_member_sees_card_only(self):
        zone = self.make_zone(self.anna, pending=[self.max])
        file = self.make_file(self.anna)
        self.share(file, zone)
        c = self.client_for(self.max)
        card = c.get(f"/api/vault/zones/{zone.pk}/").data
        self.assertEqual((card["my_status"], card["files"]), ("pending", 0))
        self.assertEqual(c.get(f"/api/vault/zones/{zone.pk}/files/").status_code, 404)
        self.assertEqual(self.download(self.max, file)[0].status_code, 404)

    def test_accept_and_decline(self):
        zone = self.make_zone(self.anna, pending=[self.max, self.irina])
        r = self.client_for(self.max).post(f"/api/vault/zones/{zone.pk}/respond/", {"accept": True}, format="json")
        self.assertEqual(r.data["my_status"], "ok")
        r = self.client_for(self.irina).post(f"/api/vault/zones/{zone.pk}/respond/", {"accept": False}, format="json")
        self.assertEqual(r.status_code, 204)
        self.assertFalse(ZoneMember.objects.filter(zone=zone, user=self.irina).exists())

    def test_list_shows_only_my_zones(self):
        mine = self.make_zone(self.anna, "Моя")
        theirs = self.make_zone(self.max, "Макса", members=[self.anna])
        self.make_zone(self.max, "Чужая")
        names = {z["name"] for z in self.client_for(self.anna).get(self.zones_url).data}
        self.assertEqual(names, {mine.name, theirs.name})

    def test_only_owner_manages(self):
        zone = self.make_zone(self.anna, members=[self.max])
        c = self.client_for(self.max)
        self.assertEqual(c.patch(f"/api/vault/zones/{zone.pk}/", {"name": "Х"}, format="json").status_code, 403)
        self.assertEqual(c.post(f"/api/vault/zones/{zone.pk}/members/", {"user_ids": [self.irina.pk]}, format="json").status_code, 403)
        self.assertEqual(c.delete(f"/api/vault/zones/{zone.pk}/").status_code, 403)
        self.assertEqual(self.client_for(self.irina).get(f"/api/vault/zones/{zone.pk}/").status_code, 404)

    def test_owner_invites_more_and_renames(self):
        zone = self.make_zone(self.anna)
        a = self.client_for(self.anna)
        res = a.post(f"/api/vault/zones/{zone.pk}/members/", {"user_ids": [self.max.pk]}, format="json")
        self.assertEqual(res.status_code, 201)
        self.assertEqual(a.post(f"/api/vault/zones/{zone.pk}/members/", {"user_ids": [self.max.pk]}, format="json").status_code, 400)
        self.assertEqual(a.patch(f"/api/vault/zones/{zone.pk}/", {"name": "Новая"}, format="json").data["name"], "Новая")

    def test_deleting_zone_keeps_files(self):
        zone = self.make_zone(self.anna, members=[self.max])
        file = self.make_file(self.max)
        self.share(file, zone)
        self.assertEqual(self.client_for(self.anna).delete(f"/api/vault/zones/{zone.pk}/").status_code, 204)
        self.assertTrue(VaultFile.objects.filter(pk=file.pk).exists())
        self.assertEqual(self.download(self.max, file)[1], SECRET)
        self.assertEqual(len(self.blobs()), 1)

    def test_owner_cannot_leave_member_can(self):
        zone = self.make_zone(self.anna, members=[self.max])
        self.assertEqual(self.client_for(self.anna).delete(f"/api/vault/zones/{zone.pk}/members/{self.anna.pk}/").status_code, 400)
        self.assertEqual(self.client_for(self.max).delete(f"/api/vault/zones/{zone.pk}/members/{self.max.pk}/").status_code, 204)

    def test_member_cannot_remove_others(self):
        zone = self.make_zone(self.anna, members=[self.max, self.irina])
        self.assertEqual(self.client_for(self.max).delete(f"/api/vault/zones/{zone.pk}/members/{self.irina.pk}/").status_code, 403)


class SharingTests(VaultTestCase):
    def setUp(self):
        super().setUp()
        self.zone = self.make_zone(self.anna, members=[self.max], pending=[self.katya])
        self.file = self.make_file(self.anna)

    def test_member_downloads_shared_file_outsiders_do_not(self):
        self.share(self.file, self.zone)
        self.assertEqual(self.download(self.max, self.file)[1], SECRET)
        self.assertEqual(self.download(self.irina, self.file)[0].status_code, 404)
        self.assertEqual(self.download(self.katya, self.file)[0].status_code, 404)  # приглашена, но не согласилась
        self.assertEqual(self.download(self.stranger, self.file)[0].status_code, 404)

    def test_unshared_file_stays_private_even_in_zone(self):
        self.make_file(self.anna, "other.pdf")
        other = VaultFile.objects.get(name="other.pdf")
        self.share(self.file, self.zone)
        self.assertEqual(self.download(self.max, other)[0].status_code, 404)

    def test_permanent_vs_temporary(self):
        perm = self.share(self.file, self.zone, 0)
        self.assertIsNone(perm.expires_at)
        temp = self.share(self.file, self.zone, 7)
        self.assertEqual(temp.pk, perm.pk)  # тот же файл в той же зоне: срок меняется, а не дублируется
        self.assertAlmostEqual((temp.expires_at - timezone.now()).total_seconds(), 7 * 86400, delta=60)
        self.assertEqual(FileShare.objects.count(), 1)

    def test_expired_share_stops_working_without_any_cleanup(self):
        share = self.share(self.file, self.zone, 1)
        self.assertEqual(self.download(self.max, self.file)[0].status_code, 200)
        FileShare.objects.filter(pk=share.pk).update(expires_at=timezone.now() - timedelta(seconds=1))
        self.assertEqual(self.download(self.max, self.file)[0].status_code, 404)
        self.assertEqual(self.client_for(self.max).get(f"/api/vault/zones/{self.zone.pk}/files/").data, [])
        self.assertEqual(self.client_for(self.max).get(f"/api/vault/zones/{self.zone.pk}/").data["files"], 0)
        # владелец всё ещё видит файл и может продлить доступ
        mine = self.client_for(self.anna).get(self.files_url).data["files"][0]
        self.assertTrue(mine["shares"][0]["expired"])
        self.assertEqual(self.download(self.anna, self.file)[1], SECRET)
        self.share(self.file, self.zone, 30)
        self.assertEqual(self.download(self.max, self.file)[0].status_code, 200)

    def test_expiry_boundary_future_still_works(self):
        share = self.share(self.file, self.zone, 1)
        FileShare.objects.filter(pk=share.pk).update(expires_at=timezone.now() + timedelta(seconds=30))
        self.assertEqual(self.download(self.max, self.file)[0].status_code, 200)

    def test_unshare_revokes_but_keeps_file(self):
        self.share(self.file, self.zone)
        res = self.client_for(self.anna).delete(f"/api/vault/files/{self.file.pk}/shares/{self.zone.pk}/")
        self.assertEqual(res.status_code, 204)
        self.assertEqual(self.download(self.max, self.file)[0].status_code, 404)
        self.assertEqual(self.download(self.anna, self.file)[1], SECRET)

    def test_only_owner_can_share_and_only_into_own_zones(self):
        c = self.client_for(self.max)
        url = f"/api/vault/files/{self.file.pk}/shares/{self.zone.pk}/"
        self.assertEqual(c.put(url, {}, format="json").status_code, 404)  # чужой файл «не существует»
        mine = self.make_file(self.max, "m.pdf")
        self.assertEqual(self.client_for(self.irina).put(f"/api/vault/files/{mine.pk}/shares/{self.zone.pk}/", {}, format="json").status_code, 404)
        pending_zone = self.make_zone(self.irina, pending=[self.max])
        self.assertEqual(c.put(f"/api/vault/files/{mine.pk}/shares/{pending_zone.pk}/", {}, format="json").status_code, 404)

    def test_member_can_share_own_file_into_zone_and_zone_sees_it(self):
        theirs = self.make_file(self.max, "max.pdf", b"max data")
        self.share(theirs, self.zone, 7)
        self.assertEqual(self.download(self.anna, theirs)[1], b"max data")
        rows = self.client_for(self.anna).get(f"/api/vault/zones/{self.zone.pk}/files/").data
        self.assertEqual([(r["name"], r["owner_name"], r["mine"]) for r in rows], [("max.pdf", "Макс", False)])
        self.assertIsNotNone(rows[0]["expires_at"])

    def test_expires_days_validation(self):
        url = f"/api/vault/files/{self.file.pk}/shares/{self.zone.pk}/"
        for body in ({"expires_days": 5}, {"expires_days": -1}, {"expires_days": "x"}):
            self.assertEqual(self.client_for(self.anna).put(url, body, format="json").status_code, 400, body)
        self.assertEqual(self.client_for(self.anna).put(url, {}, format="json").status_code, 200)  # по умолчанию 7 дней

    def test_zone_files_list_has_no_storage_details(self):
        self.share(self.file, self.zone)
        rows = self.client_for(self.max).get(f"/api/vault/zones/{self.zone.pk}/files/").data
        text = str(rows)
        self.assertNotIn(self.file.storage_name, text)
        self.assertNotIn("wrapped_key", text)

    def test_leaving_zone_takes_own_files_out(self):
        theirs = self.make_file(self.max, "max.pdf")
        self.share(theirs, self.zone)
        self.share(self.file, self.zone)
        self.client_for(self.max).delete(f"/api/vault/zones/{self.zone.pk}/members/{self.max.pk}/")
        self.assertFalse(FileShare.objects.filter(file=theirs).exists())
        self.assertTrue(FileShare.objects.filter(file=self.file).exists())
        self.assertEqual(self.download(self.max, self.file)[0].status_code, 404)  # и чужие файлы зоны больше не открываются

    def test_removed_member_loses_access_and_their_files_leave(self):
        theirs = self.make_file(self.max, "max.pdf")
        self.share(theirs, self.zone)
        self.share(self.file, self.zone)
        res = self.client_for(self.anna).delete(f"/api/vault/zones/{self.zone.pk}/members/{self.max.pk}/")
        self.assertEqual(res.status_code, 204)
        self.assertEqual(self.download(self.max, self.file)[0].status_code, 404)
        self.assertEqual(self.download(self.anna, theirs)[0].status_code, 404)

    def test_removing_file_from_zone_by_owner_or_zone_creator(self):
        theirs = self.make_file(self.max, "max.pdf")
        self.share(theirs, self.zone)
        irina_zone = self.make_zone(self.anna, "Другая", members=[self.max, self.irina])
        self.share(theirs, irina_zone)
        url = f"/api/vault/zones/{self.zone.pk}/files/{theirs.pk}/"
        self.assertEqual(self.client_for(self.irina).delete(f"/api/vault/zones/{irina_zone.pk}/files/{theirs.pk}/").status_code, 403)
        self.assertEqual(self.client_for(self.anna).delete(url).status_code, 204)  # создатель зоны
        self.assertEqual(self.client_for(self.max).delete(f"/api/vault/zones/{irina_zone.pk}/files/{theirs.pk}/").status_code, 204)  # владелец
        self.assertTrue(VaultFile.objects.filter(pk=theirs.pk).exists())

    def test_deleting_file_removes_shares_and_blob(self):
        self.share(self.file, self.zone)
        self.client_for(self.anna).delete(f"/api/vault/files/{self.file.pk}/")
        self.assertFalse(FileShare.objects.exists())
        self.assertEqual(self.blobs(), [])
        self.assertEqual(self.client_for(self.max).get(f"/api/vault/zones/{self.zone.pk}/files/").data, [])

    def test_file_payload_lists_shares(self):
        self.share(self.file, self.zone, 7)
        shares = self.client_for(self.anna).get(self.files_url).data["files"][0]["shares"]
        self.assertEqual((shares[0]["zone_name"], shares[0]["expired"]), ("Семейные документы", False))


class UploadFormTests(VaultTestCase):
    def test_upload_name_override(self):
        res = self.client_for(self.anna).post(self.files_url, {"file": upload_file("a.pdf"), "name": "Паспорт.pdf"}, format="multipart")
        self.assertEqual(res.data["name"], "Паспорт.pdf")
