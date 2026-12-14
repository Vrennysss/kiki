import shutil
import tempfile
from pathlib import Path

from django.test import override_settings
from rest_framework.test import APIClient

from tasks.models import ListRole, ListStatus, TaskList
from wishlists.tests.base import image_file

from .base import TasksTestCase


class ListAppearanceTests(TasksTestCase):
    def setUp(self):
        super().setUp()
        self.media = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.media, ignore_errors=True)
        override = override_settings(MEDIA_ROOT=self.media)
        override.enable()
        self.addCleanup(override.disable)
        self.list = self.shared(self.anna, self.max, name="Дом")
        self.url = f"/api/lists/{self.list.pk}/"
        self.cover_url = f"{self.url}cover/"

    def patch(self, user, body):
        return self.client_for(user).patch(self.url, body, format="json")

    def upload(self, user, file=None):
        return self.client_for(user).post(self.cover_url, {"image": file or image_file("JPEG", (800, 400))}, format="multipart")

    def files(self):
        return list(Path(self.media).glob("lists/*.webp"))

    def test_defaults(self):
        row = self.client_for(self.anna).get(self.url).data
        self.assertEqual((row["pattern"], row["pattern_level"], row["cover"], row["tile_size"]), ("", 1.0, None, ""))

    def test_create_and_patch_appearance(self):
        res = self.client_for(self.anna).post(
            self.lists_url, {"name": "Отпуск", "pattern": "waves", "pattern_level": 1.4, "tile_size": "wide"}, format="json"
        )
        self.assertEqual(res.status_code, 201)
        self.assertEqual((res.data["pattern"], res.data["pattern_level"], res.data["tile_size"]), ("waves", 1.4, "wide"))
        res = self.patch(self.anna, {"cover_preset": "sea", "cover_layout": "bg", "cover_x": 20, "cover_y": 70, "cover_zoom": 1.5})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(
            res.data["cover"], {"kind": "preset", "preset": "sea", "url": None, "layout": "bg", "x": 20, "y": 70, "zoom": 1.5}
        )

    def test_validation(self):
        for body in (
            {"pattern": "spiral"},
            {"pattern_level": 5},
            {"cover_preset": "../etc"},
            {"cover_layout": "x"},
            {"cover_x": 101},
            {"cover_zoom": 0.5},
            {"tile_size": "huge"},
        ):
            self.assertEqual(self.patch(self.anna, body).status_code, 400, body)

    def test_only_owner_changes_appearance(self):
        self.assertEqual(self.patch(self.max, {"pattern": "dots"}).status_code, 403)
        self.assertEqual(self.upload(self.max).status_code, 403)
        self.assertEqual(self.client_for(self.max).delete(self.cover_url).status_code, 403)

    def test_regular_list_cover_is_refused(self):
        regular = self.client_for(self.anna).get("/api/lists/regular/").data
        res = self.client_for(self.anna).post(f"/api/lists/{regular['id']}/cover/", {"image": image_file()}, format="multipart")
        self.assertEqual(res.status_code, 400)

    def test_upload_resaves_as_webp_without_exif(self):
        res = self.upload(self.anna, image_file("JPEG", (3000, 1500), exif=True))
        self.assertEqual(res.status_code, 200)
        cover = res.data["cover"]
        self.assertEqual(cover["kind"], "upload")
        self.assertTrue(cover["url"].startswith(self.cover_url))
        [path] = self.files()
        from PIL import Image

        with Image.open(path) as img:
            self.assertEqual(img.format, "WEBP")
            self.assertLessEqual(max(img.size), 1200)
            self.assertFalse(img.getexif())
        self.assertNotIn("cover", str(res.data["cover"]["url"]).replace("/cover/", ""))  # имя файла наружу не уходит

    def test_cover_is_served_to_members_only(self):
        self.upload(self.anna)
        res = self.client_for(self.max).get(self.cover_url)
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res["Content-Type"], "image/webp")
        self.assertEqual(res["X-Content-Type-Options"], "nosniff")
        self.assertIn("private", res["Cache-Control"])
        self.assertEqual(self.client_for(self.stranger).get(self.cover_url).status_code, 404)
        self.assertIn(APIClient().get(self.cover_url).status_code, (401, 403))

    def test_pending_invitee_gets_no_cover_and_no_file(self):
        self.upload(self.anna)
        ListMember = self.list.members.model
        ListMember.objects.create(list=self.list, user=self.irina, role=ListRole.EDIT, status=ListStatus.PENDING)
        client = self.client_for(self.irina)
        self.assertEqual(client.get(self.cover_url).status_code, 404)
        self.assertIsNone(client.get(self.url).data["cover"])

    def test_rejects_bad_files(self):
        from django.core.files.uploadedfile import SimpleUploadedFile

        res = self.upload(self.anna, SimpleUploadedFile("a.png", b"<svg onload=alert(1)>", content_type="image/png"))
        self.assertEqual(res.status_code, 400)
        res = self.upload(self.anna, SimpleUploadedFile("a.svg", b"<svg xmlns='http://www.w3.org/2000/svg'/>", content_type="image/svg+xml"))
        self.assertEqual(res.status_code, 400)
        self.assertEqual(self.client_for(self.anna).post(self.cover_url, {}, format="multipart").status_code, 400)
        self.assertEqual(self.files(), [])

    def test_replace_preset_and_delete_clean_files(self):
        self.upload(self.anna)
        self.upload(self.anna)
        self.assertEqual(len(self.files()), 1)  # старая убрана
        res = self.patch(self.anna, {"cover_preset": "home"})
        self.assertEqual(res.data["cover"]["kind"], "preset")
        self.assertEqual(self.files(), [])
        self.upload(self.anna)
        res = self.client_for(self.anna).delete(self.cover_url)
        self.assertEqual(res.status_code, 200)
        self.assertIsNone(res.data["cover"])
        self.assertEqual(self.files(), [])
        self.assertEqual(self.client_for(self.anna).get(self.cover_url).status_code, 404)

    def test_upload_clears_preset_and_list_delete_removes_file(self):
        self.patch(self.anna, {"cover_preset": "sea"})
        self.upload(self.anna)
        self.list.refresh_from_db()
        self.assertEqual(self.list.cover_preset, "")
        self.assertEqual(len(self.files()), 1)
        self.client_for(self.anna).delete(self.url)
        self.assertFalse(TaskList.objects.filter(pk=self.list.pk).exists())
        self.assertEqual(self.files(), [])
