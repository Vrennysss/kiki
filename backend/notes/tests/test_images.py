from datetime import timedelta
import io
import os
import shutil
import tempfile

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.utils import timezone
from PIL import Image

from notes.models import Note, NoteImage
from notes.services import purge_trashed_notes
from notes.tests.test_notes import NotesTestCase
from vault import storage


def png(size=(40, 30), color=(200, 120, 160)) -> bytes:
    out = io.BytesIO()
    Image.new("RGB", size, color).save(out, "PNG")
    return out.getvalue()


def jpeg_with_gps(size=(3000, 2000)) -> bytes:
    img = Image.new("RGB", size, (10, 120, 200))
    exif = Image.Exif()
    exif[0x8825] = {1: "N"}  # блок GPS
    exif[0x010F] = "SecretCam"
    out = io.BytesIO()
    img.save(out, "JPEG", exif=exif)
    return out.getvalue()


class ImageTestCase(NotesTestCase):
    def setUp(self):
        super().setUp()
        self.media = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.media, ignore_errors=True)
        override = override_settings(MEDIA_ROOT=self.media)
        override.enable()
        self.addCleanup(override.disable)

    def upload(self, user, data, name="p.png", ctype="image/png"):
        return self.client_for(user).post("/api/notes/images/", {"file": SimpleUploadedFile(name, data, content_type=ctype)}, format="multipart")

    def blobs(self):
        d = storage.vault_dir()
        return [f for f in os.listdir(d)]


class UploadTests(ImageTestCase):
    def test_upload_returns_url_and_serves_inline_with_real_type(self):
        res = self.upload(self.anna, png(), name="evil.html", ctype="text/html")  # тип берём из содержимого
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(res.data["mime"], "image/png")
        got = self.client_for(self.anna).get(res.data["url"])
        self.assertEqual(got.status_code, 200)
        self.assertEqual(got["Content-Type"], "image/png")
        self.assertTrue(got["Content-Disposition"].startswith("inline"))
        self.assertEqual(got["X-Content-Type-Options"], "nosniff")
        body = b"".join(got.streaming_content)
        self.assertEqual(Image.open(io.BytesIO(body)).size, (40, 30))

    def test_file_on_disk_is_encrypted(self):
        self.upload(self.anna, png())
        raw = open(os.path.join(storage.vault_dir(), self.blobs()[0]), "rb").read()
        self.assertNotIn(b"PNG", raw[:200])

    def test_rejects_non_images(self):
        for data, name in [(b"<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>", "a.svg"), (b"hello", "a.png"), (b"\x89PNG\r\n\x1a\nbroken", "b.png"), (b"%PDF-1.4 x", "c.pdf")]:
            res = self.upload(self.anna, data, name=name)
            self.assertEqual(res.status_code, 400, name)
        self.assertEqual(NoteImage.objects.count(), 0)
        self.assertEqual(self.blobs(), [])

    def test_requires_file_and_login(self):
        self.assertEqual(self.client_for(self.anna).post("/api/notes/images/", {}, format="multipart").status_code, 400)
        self.assertIn(self.client.post("/api/notes/images/", {}).status_code, (401, 403))

    @override_settings(NOTE_IMAGE_MAX_BYTES=1000)
    def test_size_limit(self):
        big = io.BytesIO()
        Image.frombytes("RGB", (100, 100), os.urandom(30000)).save(big, "PNG")
        self.assertEqual(self.upload(self.anna, big.getvalue()).status_code, 400)

    def test_metadata_is_stripped_and_big_photo_is_shrunk(self):
        res = self.upload(self.anna, jpeg_with_gps(), name="p.jpg", ctype="image/jpeg")
        self.assertEqual(res.status_code, 201)
        body = b"".join(self.client_for(self.anna).get(res.data["url"]).streaming_content)
        img = Image.open(io.BytesIO(body))
        self.assertEqual(max(img.size), 2400)
        self.assertEqual(len(img.getexif()), 0)

    @override_settings(VAULT_USER_QUOTA_BYTES=100)
    def test_counts_against_quota(self):
        self.assertEqual(self.upload(self.anna, png((200, 200))).status_code, 400)

    @override_settings(MAX_NOTE_IMAGES=2)
    def test_per_note_limit(self):
        ids = [self.upload(self.anna, png((10 + i, 10))).data["id"] for i in range(3)]
        body = "".join(f"![](img:{i})\n" for i in ids)
        self.assertEqual(self.create(self.anna, body=body).status_code, 400)


class LinkingTests(ImageTestCase):
    def img(self, user, **kw):
        return self.upload(user, png(**kw)).data["id"]

    def test_orphan_is_private_to_uploader(self):
        pk = self.img(self.anna)
        self.assertEqual(self.client_for(self.max).get(f"/api/notes/images/{pk}/").status_code, 404)
        self.assertEqual(self.client_for(self.anna).get(f"/api/notes/images/{pk}/").status_code, 200)

    def test_saving_note_adopts_images_and_members_can_see_them(self):
        pk = self.img(self.anna)
        note = self.create(self.anna, body=f"Фото\n![](img:{pk})").data
        self.assertEqual(NoteImage.objects.get(pk=pk).note_id, note["id"])
        url = f"/api/notes/images/{pk}/"
        self.assertEqual(self.client_for(self.max).get(url).status_code, 404)  # не приглашён
        self.share(self.anna, note["id"], self.max, accept=False)
        self.assertEqual(self.client_for(self.max).get(url).status_code, 404)  # ещё не принял
        self.client_for(self.max).post(f"/api/notes/{note['id']}/respond/", {"accept": True}, format="json")
        self.assertEqual(self.client_for(self.max).get(url).status_code, 200)

    def test_cannot_use_someone_elses_image(self):
        pk = self.img(self.anna)
        res = self.create(self.max, body=f"![](img:{pk})")
        self.assertEqual(res.status_code, 400)
        self.assertEqual(self.create(self.max, body="![](img:99999)").status_code, 400)
        self.assertIsNone(NoteImage.objects.get(pk=pk).note_id)

    def test_cannot_steal_image_of_another_note(self):
        pk = self.img(self.anna)
        self.create(self.anna, body=f"![](img:{pk})")
        self.assertEqual(self.create(self.anna, body=f"![](img:{pk})").status_code, 400)

    def test_editor_can_add_own_image_to_shared_note_and_owner_sees_it(self):
        note = self.create(self.anna).data
        self.share(self.anna, note["id"], self.max, role="edit")
        pk = self.img(self.max)
        res = self.client_for(self.max).patch(f"/api/notes/{note['id']}/", {"body": f"![](img:{pk})"}, format="json")
        self.assertEqual(res.status_code, 200, res.data)
        self.assertEqual(self.client_for(self.anna).get(f"/api/notes/images/{pk}/").status_code, 200)

    def test_viewer_cannot_attach(self):
        note = self.create(self.anna).data
        self.share(self.anna, note["id"], self.max, role="view")
        pk = self.img(self.max)
        res = self.client_for(self.max).patch(f"/api/notes/{note['id']}/", {"body": f"![](img:{pk})"}, format="json")
        self.assertEqual(res.status_code, 403)

    def test_removed_from_text_deletes_image_and_file(self):
        pk = self.img(self.anna)
        note = self.create(self.anna, body=f"![](img:{pk})").data
        self.assertEqual(len(self.blobs()), 1)
        self.client_for(self.anna).patch(f"/api/notes/{note['id']}/", {"body": "без картинки"}, format="json")
        self.assertFalse(NoteImage.objects.filter(pk=pk).exists())
        self.assertEqual(self.blobs(), [])

    def test_editing_other_fields_keeps_images(self):
        pk = self.img(self.anna)
        note = self.create(self.anna, body=f"![](img:{pk})").data
        self.client_for(self.anna).patch(f"/api/notes/{note['id']}/", {"title": "Новое"}, format="json")
        self.assertTrue(NoteImage.objects.filter(pk=pk).exists())

    def test_owner_deleting_note_removes_images_for_everyone(self):
        pk = self.img(self.anna)
        note = self.create(self.anna, body=f"![](img:{pk})").data
        self.share(self.anna, note["id"], self.max)
        # первый delete — в корзину: участнику картинка больше не видна, у владельца ещё есть
        self.assertEqual(self.client_for(self.anna).delete(f"/api/notes/{note['id']}/").status_code, 204)
        self.assertEqual(self.client_for(self.max).get(f"/api/notes/images/{pk}/").status_code, 404)
        self.assertEqual(self.client_for(self.anna).get(f"/api/notes/images/{pk}/").status_code, 200)
        self.assertEqual(NoteImage.objects.count(), 1)
        self.assertEqual(len(self.blobs()), 1)
        # повторный delete — удаление навсегда вместе с зашифрованным файлом
        self.assertEqual(self.client_for(self.anna).delete(f"/api/notes/{note['id']}/").status_code, 204)
        self.assertEqual(NoteImage.objects.count(), 0)
        self.assertEqual(self.blobs(), [])
        self.assertEqual(self.client_for(self.anna).get(f"/api/notes/images/{pk}/").status_code, 404)

    def test_permanent_delete_empty_trash_and_purge_remove_image_blobs(self):
        pk_perm = self.img(self.anna)
        n_perm = self.create(self.anna, body=f"![](img:{pk_perm})").data
        self.assertEqual(self.client_for(self.anna).delete(f"/api/notes/{n_perm['id']}/?permanent=1").status_code, 204)
        self.assertFalse(NoteImage.objects.filter(pk=pk_perm).exists())
        self.assertEqual(self.blobs(), [])

        pk_empty = self.img(self.anna)
        n_empty = self.create(self.anna, body=f"![](img:{pk_empty})").data
        self.client_for(self.anna).delete(f"/api/notes/{n_empty['id']}/")
        self.assertEqual(len(self.blobs()), 1)
        self.assertEqual(self.client_for(self.anna).post("/api/notes/trash/empty/").status_code, 200)
        self.assertEqual(NoteImage.objects.count(), 0)
        self.assertEqual(self.blobs(), [])

        pk_fresh = self.img(self.anna)
        n_fresh = self.create(self.anna, body=f"![](img:{pk_fresh})").data
        pk_old = self.img(self.anna)
        n_old = self.create(self.anna, body=f"![](img:{pk_old})").data
        self.client_for(self.anna).delete(f"/api/notes/{n_fresh['id']}/")
        self.client_for(self.anna).delete(f"/api/notes/{n_old['id']}/")
        Note.objects.filter(pk=n_old["id"]).update(trashed_at=timezone.now() - timedelta(days=31))

        self.assertEqual(purge_trashed_notes(), 1)
        self.assertFalse(NoteImage.objects.filter(pk=pk_old).exists())
        self.assertTrue(NoteImage.objects.filter(pk=pk_fresh).exists())
        self.assertEqual(len(self.blobs()), 1)

    def test_stale_orphans_are_cleaned_on_next_upload(self):
        old = self.img(self.anna)
        from datetime import timedelta
        from django.utils import timezone

        NoteImage.objects.filter(pk=old).update(created_at=timezone.now() - timedelta(days=2))
        self.img(self.anna, size=(20, 20))
        self.assertFalse(NoteImage.objects.filter(pk=old).exists())
        self.assertEqual(len(self.blobs()), 1)

    def test_quota_payload_includes_images(self):
        self.upload(self.anna, png())
        used = self.client_for(self.anna).get("/api/vault/files/").data["quota"]["used"]
        self.assertEqual(used, NoteImage.objects.get().size)
