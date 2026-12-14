from pathlib import Path

from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image
from rest_framework.test import APIClient

from wishlists.models import Wishlist

from .base import WishlistTestCase, image_file


class WishlistAppearanceTests(WishlistTestCase):
    def setUp(self):
        super().setUp()
        self.wl = self.make_wishlist(self.anna, name="День рождения", members=[self.max], pending=[self.irina])
        self.wl_url = f"/api/wishlists/{self.wl.pk}/"
        self.cover_url = f"{self.wl_url}cover/"

    def patch(self, user, body):
        return self.client_for(user).patch(self.wl_url, body, format="json")

    def upload_cover(self, user, file=None, field="image"):
        return self.client_for(user).post(self.cover_url, {field: file or image_file("JPEG", (800, 400))}, format="multipart")

    def files(self):
        return list(Path(self.media).glob("wishlists/*.webp"))

    def test_defaults(self):
        row = self.client_for(self.anna).get(self.wl_url).data
        self.assertEqual((row["pattern"], row["pattern_level"], row["cover"], row["tile_size"]), ("", 1.0, None, ""))

    def test_create_and_patch_appearance(self):
        res = self.client_for(self.anna).post(
            self.url, {"name": "Отпуск", "pattern": "waves", "pattern_level": 1.4, "tile_size": "wide"}, format="json"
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
        self.assertEqual(self.upload_cover(self.max).status_code, 403)
        self.assertEqual(self.client_for(self.max).delete(self.cover_url).status_code, 403)
        self.assertEqual(self.patch(self.stranger, {"pattern": "dots"}).status_code, 404)
        self.assertEqual(self.upload_cover(self.stranger).status_code, 404)

    def test_upload_resaves_as_webp_without_exif(self):
        res = self.upload_cover(self.anna, image_file("JPEG", (3000, 1500), exif=True))
        self.assertEqual(res.status_code, 200)
        cover = res.data["cover"]
        self.assertEqual(cover["kind"], "upload")
        self.assertTrue(cover["url"].startswith(self.cover_url))
        [path] = self.files()
        with Image.open(path) as img:
            self.assertEqual(img.format, "WEBP")
            self.assertLessEqual(max(img.size), 1200)
            self.assertFalse(img.getexif())

    def test_upload_accepts_file_field(self):
        res = self.upload_cover(self.anna, field="file")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["cover"]["kind"], "upload")

    def test_cover_is_served_to_members_only(self):
        self.upload_cover(self.anna)
        res = self.client_for(self.max).get(self.cover_url)
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res["Content-Type"], "image/webp")
        self.assertEqual(res["X-Content-Type-Options"], "nosniff")
        self.assertEqual(res["Cache-Control"], "private, max-age=31536000, immutable")
        self.assertEqual(self.client_for(self.stranger).get(self.cover_url).status_code, 404)
        self.assertIn(APIClient().get(self.cover_url).status_code, (401, 403))

    def test_pending_invitee_gets_no_cover_and_no_file(self):
        self.upload_cover(self.anna)
        client = self.client_for(self.irina)
        self.assertEqual(client.get(self.cover_url).status_code, 404)
        self.assertIsNone(client.get(self.wl_url).data["cover"])

    def test_rejects_bad_files(self):
        res = self.upload_cover(self.anna, SimpleUploadedFile("a.png", b"<svg onload=alert(1)>", content_type="image/png"))
        self.assertEqual(res.status_code, 400)
        res = self.upload_cover(self.anna, SimpleUploadedFile("a.svg", b"<svg xmlns='http://www.w3.org/2000/svg'/>", content_type="image/svg+xml"))
        self.assertEqual(res.status_code, 400)
        self.assertEqual(self.client_for(self.anna).post(self.cover_url, {}, format="multipart").status_code, 400)
        self.assertEqual(self.files(), [])

    def test_replace_preset_and_delete_clean_files(self):
        self.upload_cover(self.anna)
        self.upload_cover(self.anna)
        self.assertEqual(len(self.files()), 1)
        res = self.patch(self.anna, {"cover_preset": "home"})
        self.assertEqual(res.data["cover"]["kind"], "preset")
        self.assertEqual(self.files(), [])
        self.upload_cover(self.anna)
        res = self.client_for(self.anna).delete(self.cover_url)
        self.assertEqual(res.status_code, 200)
        self.assertIsNone(res.data["cover"])
        self.assertEqual(self.files(), [])
        self.assertEqual(self.client_for(self.anna).get(self.cover_url).status_code, 404)

    def test_upload_clears_preset_and_wishlist_delete_removes_file(self):
        self.patch(self.anna, {"cover_preset": "sea"})
        self.upload_cover(self.anna)
        self.wl.refresh_from_db()
        self.assertEqual(self.wl.cover_preset, "")
        self.assertEqual(len(self.files()), 1)
        self.client_for(self.anna).delete(self.wl_url)
        self.assertFalse(Wishlist.objects.filter(pk=self.wl.pk).exists())
        self.assertEqual(self.files(), [])
