from django.utils import timezone

from vault.models import FileGroup, FileShare, VaultFile, ZoneGroup

from .base import VaultTestCase, upload_file


class FileGroupTests(VaultTestCase):
    def setUp(self):
        super().setUp()
        self.url = f"/api/vault/groups/"
        self.a = self.client_for(self.anna)

    def group(self, name="Паспорта", **extra):
        res = self.a.post(self.url, {"name": name, **extra}, format="json")
        self.assertEqual(res.status_code, 201, res.data)
        return res.data

    def test_create_list_and_counts(self):
        g = self.group("Паспорта", color="rose", icon="people")
        self.assertEqual((g["name"], g["color"], g["icon"], g["count"]), ("Паспорта", "rose", "people", 0))
        f = self.make_file(self.anna)
        self.a.patch(f"/api/vault/files/{f.pk}/", {"group_id": g["id"]}, format="json")
        listed = self.a.get(self.url).data
        self.assertEqual([(x["name"], x["count"]) for x in listed], [("Паспорта", 1)])

    def test_validation(self):
        for body in ({}, {"name": "  "}, {"name": "x" * 61}, {"name": "ок", "color": "neon"}, {"name": "ок", "icon": "🎂"}):
            self.assertEqual(self.a.post(self.url, body, format="json").status_code, 400, body)

    def test_duplicate_names_are_refused_ignoring_case(self):
        self.group("Договоры")
        self.assertEqual(self.a.post(self.url, {"name": " договоры "}, format="json").status_code, 400)
        # а у другого человека такое имя можно
        self.assertEqual(self.client_for(self.max).post(self.url, {"name": "Договоры"}, format="json").status_code, 201)

    def test_limit(self):
        with self.settings(MAX_FILE_GROUPS=2):
            self.group("А")
            self.group("Б")
            self.assertEqual(self.a.post(self.url, {"name": "В"}, format="json").status_code, 400)

    def test_newcomer_starts_with_no_groups(self):
        self.assertEqual(self.client_for(self.stranger).get(self.url).data, [])

    def test_groups_are_private(self):
        g = self.group()
        m = self.client_for(self.max)
        self.assertEqual(m.get(self.url).data, [])
        self.assertEqual(m.patch(f"/api/vault/groups/{g['id']}/", {"name": "Моё"}, format="json").status_code, 404)
        self.assertEqual(m.delete(f"/api/vault/groups/{g['id']}/").status_code, 404)
        self.assertTrue(FileGroup.objects.filter(pk=g["id"]).exists())

    def test_rename_recolor_and_icon(self):
        g = self.group()
        res = self.a.patch(f"/api/vault/groups/{g['id']}/", {"name": "Документы", "color": "sky", "icon": "work"}, format="json")
        self.assertEqual((res.data["name"], res.data["color"], res.data["icon"]), ("Документы", "sky", "work"))
        other = self.group("Другая")
        res = self.a.patch(f"/api/vault/groups/{other['id']}/", {"name": "документы"}, format="json")
        self.assertEqual(res.status_code, 400)
        self.assertEqual(self.a.patch(f"/api/vault/groups/{g['id']}/", {"name": "Документы"}, format="json").status_code, 200)  # то же имя у себя же

    def test_assign_on_upload_and_move(self):
        g = self.group()
        res = self.a.post(self.files_url, {"file": upload_file(), "group_id": g["id"]}, format="multipart")
        self.assertEqual((res.status_code, res.data["group_id"]), (201, g["id"]))
        fid = res.data["id"]
        other = self.group("Другая")
        self.assertEqual(self.a.patch(f"/api/vault/files/{fid}/", {"group_id": other["id"]}, format="json").data["group_id"], other["id"])
        self.assertIsNone(self.a.patch(f"/api/vault/files/{fid}/", {"group_id": None}, format="json").data["group_id"])
        self.assertEqual(self.a.patch(f"/api/vault/files/{fid}/", {"name": "Новое.pdf"}, format="json").data["name"], "Новое.pdf")

    def test_rename_keeps_group(self):
        g = self.group()
        f = self.make_file(self.anna)
        self.a.patch(f"/api/vault/files/{f.pk}/", {"group_id": g["id"]}, format="json")
        self.a.patch(f"/api/vault/files/{f.pk}/", {"name": "Переименован.pdf"}, format="json")
        f.refresh_from_db()
        self.assertEqual(f.group_id, g["id"])

    def test_foreign_or_unknown_group_is_refused(self):
        theirs = self.client_for(self.max).post(self.url, {"name": "Макса"}, format="json").data
        f = self.make_file(self.anna)
        for gid in (theirs["id"], 99999, "abc"):
            res = self.a.patch(f"/api/vault/files/{f.pk}/", {"group_id": gid}, format="json")
            self.assertEqual(res.status_code, 400, gid)
        res = self.a.post(self.files_url, {"file": upload_file(), "group_id": theirs["id"]}, format="multipart")
        self.assertEqual(res.status_code, 400)
        self.assertEqual(VaultFile.objects.count(), 1)  # файл с чужой группой не загрузился
        self.assertEqual(self.blobs().__len__(), 1)

    def test_only_owner_changes_file_group(self):
        g = self.client_for(self.max).post(self.url, {"name": "Х"}, format="json").data
        f = self.make_file(self.anna)
        self.assertEqual(self.client_for(self.max).patch(f"/api/vault/files/{f.pk}/", {"group_id": g["id"]}, format="json").status_code, 404)

    def test_deleting_group_keeps_files(self):
        g = self.group()
        f = self.make_file(self.anna)
        self.a.patch(f"/api/vault/files/{f.pk}/", {"group_id": g["id"]}, format="json")
        self.assertEqual(self.a.delete(f"/api/vault/groups/{g['id']}/").status_code, 204)
        f.refresh_from_db()
        self.assertIsNone(f.group_id)
        self.assertEqual(self.download(self.anna, f)[0].status_code, 200)

    def test_file_list_carries_group_id(self):
        g = self.group()
        f = self.make_file(self.anna)
        self.a.patch(f"/api/vault/files/{f.pk}/", {"group_id": g["id"]}, format="json")
        self.assertEqual(self.a.get(self.files_url).data["files"][0]["group_id"], g["id"])


class ZoneGroupTests(VaultTestCase):
    def setUp(self):
        super().setUp()
        self.zone = self.make_zone(self.anna, members=[self.max], pending=[self.katya])
        self.url = f"/api/vault/zones/{self.zone.pk}/groups/"
        self.a = self.client_for(self.anna)
        self.m = self.client_for(self.max)

    def group(self, name="Документы на дом", **extra):
        res = self.a.post(self.url, {"name": name, **extra}, format="json")
        self.assertEqual(res.status_code, 201, res.data)
        return res.data

    def test_owner_creates_members_read(self):
        g = self.group(color="sky", icon="home")
        self.assertEqual((g["name"], g["icon"], g["count"]), ("Документы на дом", "home", 0))
        self.assertEqual([x["name"] for x in self.m.get(self.url).data], ["Документы на дом"])

    def test_member_cannot_manage_groups(self):
        g = self.group()
        self.assertEqual(self.m.post(self.url, {"name": "Своя"}, format="json").status_code, 403)
        self.assertEqual(self.m.patch(f"/api/vault/zone-groups/{g['id']}/", {"name": "Х"}, format="json").status_code, 403)
        self.assertEqual(self.m.delete(f"/api/vault/zone-groups/{g['id']}/").status_code, 403)

    def test_outsiders_and_pending_see_nothing(self):
        g = self.group()
        for user in (self.katya, self.irina, self.stranger):
            c = self.client_for(user)
            self.assertEqual(c.get(self.url).status_code, 404, user)
            self.assertEqual(c.patch(f"/api/vault/zone-groups/{g['id']}/", {"name": "Х"}, format="json").status_code, 404, user)

    def test_validation_duplicates_and_limit(self):
        self.group("Дом")
        for body in ({}, {"name": " "}, {"name": "дом"}, {"name": "x" * 61}):
            self.assertEqual(self.a.post(self.url, body, format="json").status_code, 400, body)
        with self.settings(MAX_ZONE_GROUPS=1):
            self.assertEqual(self.a.post(self.url, {"name": "Ещё"}, format="json").status_code, 400)

    def test_same_name_allowed_in_different_zones(self):
        other = self.make_zone(self.anna, "Другая")
        self.group("Дом")
        self.assertEqual(self.a.post(f"/api/vault/zones/{other.pk}/groups/", {"name": "Дом"}, format="json").status_code, 201)

    def test_share_into_group_and_counts(self):
        g = self.group()
        f = self.make_file(self.anna)
        res = self.a.put(f"/api/vault/files/{f.pk}/shares/{self.zone.pk}/", {"expires_days": 0, "group_id": g["id"]}, format="json")
        self.assertEqual(res.data["shares"][0]["group_id"], g["id"])
        self.assertEqual(self.m.get(self.url).data[0]["count"], 1)
        row = self.m.get(f"/api/vault/zones/{self.zone.pk}/files/").data[0]
        self.assertEqual(row["group_id"], g["id"])

    def test_changing_period_keeps_group(self):
        g = self.group()
        f = self.make_file(self.anna)
        self.a.put(f"/api/vault/files/{f.pk}/shares/{self.zone.pk}/", {"expires_days": 0, "group_id": g["id"]}, format="json")
        res = self.a.put(f"/api/vault/files/{f.pk}/shares/{self.zone.pk}/", {"expires_days": 7}, format="json")
        self.assertEqual(res.data["shares"][0]["group_id"], g["id"])
        res = self.a.put(f"/api/vault/files/{f.pk}/shares/{self.zone.pk}/", {"expires_days": 7, "group_id": None}, format="json")
        self.assertIsNone(res.data["shares"][0]["group_id"])

    def test_group_of_another_zone_is_refused(self):
        other = self.make_zone(self.anna, "Другая")
        foreign = self.a.post(f"/api/vault/zones/{other.pk}/groups/", {"name": "Чужая"}, format="json").data
        f = self.make_file(self.anna)
        for gid in (foreign["id"], 9999):
            res = self.a.put(f"/api/vault/files/{f.pk}/shares/{self.zone.pk}/", {"expires_days": 0, "group_id": gid}, format="json")
            self.assertEqual(res.status_code, 400, gid)
        self.assertFalse(FileShare.objects.exists())

    def test_move_by_file_owner_or_zone_owner_only(self):
        g1, g2 = self.group("Дом"), self.group("Машина")
        theirs = self.make_file(self.max, "max.pdf")
        self.share(theirs, self.zone)
        url = f"/api/vault/zones/{self.zone.pk}/files/{theirs.pk}/"
        res = self.m.patch(url, {"group_id": g1["id"]}, format="json")  # владелец файла
        self.assertEqual((res.status_code, res.data["group_id"]), (200, g1["id"]))
        res = self.a.patch(url, {"group_id": g2["id"]}, format="json")  # создатель зоны
        self.assertEqual(res.data["group_id"], g2["id"])
        res = self.a.patch(url, {"group_id": None}, format="json")
        self.assertIsNone(res.data["group_id"])
        third = self.make_zone(self.anna, "Тройка", members=[self.max, self.irina])
        self.share(theirs, third)
        res = self.client_for(self.irina).patch(f"/api/vault/zones/{third.pk}/files/{theirs.pk}/", {"group_id": None}, format="json")
        self.assertEqual(res.status_code, 403)

    def test_cannot_move_expired_or_missing(self):
        g = self.group()
        f = self.make_file(self.anna)
        share = self.share(f, self.zone, 1)
        FileShare.objects.filter(pk=share.pk).update(expires_at=timezone.now() - timezone.timedelta(seconds=1))
        self.assertEqual(self.a.patch(f"/api/vault/zones/{self.zone.pk}/files/{f.pk}/", {"group_id": g["id"]}, format="json").status_code, 404)
        self.assertEqual(self.a.patch(f"/api/vault/zones/{self.zone.pk}/files/999/", {"group_id": g["id"]}, format="json").status_code, 404)

    def test_deleting_group_keeps_files_in_zone_ungrouped(self):
        g = self.group()
        f = self.make_file(self.anna)
        self.a.put(f"/api/vault/files/{f.pk}/shares/{self.zone.pk}/", {"expires_days": 0, "group_id": g["id"]}, format="json")
        self.assertEqual(self.a.delete(f"/api/vault/zone-groups/{g['id']}/").status_code, 204)
        share = FileShare.objects.get(file=f)
        self.assertIsNone(share.group_id)
        self.assertEqual(self.download(self.max, f)[0].status_code, 200)

    def test_counts_ignore_expired_shares(self):
        g = self.group()
        f = self.make_file(self.anna)
        self.a.put(f"/api/vault/files/{f.pk}/shares/{self.zone.pk}/", {"expires_days": 1, "group_id": g["id"]}, format="json")
        FileShare.objects.filter(file=f).update(expires_at=timezone.now() - timezone.timedelta(seconds=1))
        self.assertEqual(self.a.get(self.url).data[0]["count"], 0)

    def test_deleting_zone_deletes_its_groups(self):
        g = self.group()
        self.a.delete(f"/api/vault/zones/{self.zone.pk}/")
        self.assertFalse(ZoneGroup.objects.filter(pk=g["id"]).exists())

    def test_rename_and_recolor(self):
        g = self.group()
        res = self.a.patch(f"/api/vault/zone-groups/{g['id']}/", {"name": "Новое", "color": "mint", "icon": "tree"}, format="json")
        self.assertEqual((res.data["name"], res.data["color"], res.data["icon"]), ("Новое", "mint", "tree"))
