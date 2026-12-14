from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from PIL import Image

from core.tests.base import ApiTestCase


def make_image_bytes(size=(400, 200), fmt="PNG", color=(120, 80, 200)) -> bytes:
    buf = BytesIO()
    img = Image.new("RGB", size, color)
    img.save(buf, format=fmt)
    return buf.getvalue()


class AvatarTests(ApiTestCase):
    def setUp(self):
        super().setUp()
        self._tmp = TemporaryDirectory()
        self.addCleanup(self._tmp.cleanup)
        self._override = override_settings(MEDIA_ROOT=self._tmp.name)
        self._override.enable()
        self.addCleanup(self._override.disable)

        self.alice = self.make_user("alice@example.com", "Алиса")
        self.bob = self.make_user("bob@example.com", "Боб")
        self.client_a = self.client_for(self.alice)
        self.client_b = self.client_for(self.bob)

    def test_upload_crops_to_256_square_and_serves_with_cache_header(self):
        upload = SimpleUploadedFile("photo.png", make_image_bytes((400, 200)), content_type="image/png")
        res = self.client_a.post("/api/auth/me/avatar/", {"file": upload}, format="multipart")
        self.assertEqual(res.status_code, 200)
        expected_url = f"/api/users/{self.alice.pk}/avatar/?v=1"
        self.assertEqual(res.data["avatar"], expected_url)

        # Проверяем /api/auth/me и /api/people/
        me = self.client_a.get("/api/auth/me")
        self.assertEqual(me.status_code, 200)
        self.assertEqual(me.data["avatar"], expected_url)

        people = self.client_b.get("/api/people/")
        self.assertEqual(people.status_code, 200)
        alice_row = next(p for p in people.data if p["user_id"] == self.alice.pk)
        self.assertEqual(alice_row["avatar"], expected_url)

        # Получение аватара другим авторизованным пользователем
        img_res = self.client_b.get(expected_url)
        self.assertEqual(img_res.status_code, 200)
        self.assertEqual(img_res["Content-Type"], "image/webp")
        self.assertEqual(img_res["Cache-Control"], "private, max-age=31536000, immutable")
        raw = b"".join(img_res.streaming_content)
        with Image.open(BytesIO(raw)) as out:
            self.assertEqual(out.size, (256, 256))
            self.assertEqual(out.format, "WEBP")

    def test_replace_deletes_old_file_and_increments_version(self):
        up1 = SimpleUploadedFile("a.jpg", make_image_bytes((300, 300), "JPEG"), content_type="image/jpeg")
        self.client_a.post("/api/auth/me/avatar/", {"image": up1}, format="multipart")
        self.alice.refresh_from_db()
        first_path = Path(self._tmp.name) / self.alice.avatar
        self.assertTrue(first_path.is_file())

        up2 = SimpleUploadedFile("b.png", make_image_bytes((300, 300), "PNG"), content_type="image/png")
        res2 = self.client_a.post("/api/auth/me/avatar/", {"file": up2}, format="multipart")
        self.assertEqual(res2.status_code, 200)
        self.assertEqual(res2.data["avatar"], f"/api/users/{self.alice.pk}/avatar/?v=2")
        self.assertFalse(first_path.exists())

    def test_delete_avatar(self):
        upload = SimpleUploadedFile("a.png", make_image_bytes(), content_type="image/png")
        self.client_a.post("/api/auth/me/avatar/", {"file": upload}, format="multipart")
        self.alice.refresh_from_db()
        file_path = Path(self._tmp.name) / self.alice.avatar
        self.assertTrue(file_path.is_file())

        res = self.client_a.delete("/api/auth/me/avatar/")
        self.assertEqual(res.status_code, 200)
        self.assertIsNone(res.data["avatar"])
        self.assertFalse(file_path.exists())

        get_res = self.client_a.get(f"/api/users/{self.alice.pk}/avatar/")
        self.assertEqual(get_res.status_code, 404)

    def test_invalid_file_returns_400(self):
        bad = SimpleUploadedFile("not_img.txt", b"hello world", content_type="text/plain")
        res = self.client_a.post("/api/auth/me/avatar/", {"file": bad}, format="multipart")
        self.assertEqual(res.status_code, 400)

        empty_res = self.client_a.post("/api/auth/me/avatar/", {}, format="multipart")
        self.assertEqual(empty_res.status_code, 400)

    def test_unauthenticated_access_returns_403(self):
        upload = SimpleUploadedFile("a.png", make_image_bytes(), content_type="image/png")
        self.client_a.post("/api/auth/me/avatar/", {"file": upload}, format="multipart")

        res_get = self.client.get(f"/api/users/{self.alice.pk}/avatar/")
        self.assertEqual(res_get.status_code, 403)

        res_post = self.client.post("/api/auth/me/avatar/", {"file": upload}, format="multipart")
        self.assertEqual(res_post.status_code, 403)

    def test_avatar_in_member_payload(self):
        upload = SimpleUploadedFile("a.png", make_image_bytes(), content_type="image/png")
        self.client_a.post("/api/auth/me/avatar/", {"file": upload}, format="multipart")
        self.alice.refresh_from_db()

        res = self.client_a.post("/api/lists/", {"name": "Дела"}, format="json")
        self.assertEqual(res.status_code, 201)
        members = res.data["members"]
        self.assertTrue(any(m["user_id"] == self.alice.pk and m["avatar"] == self.alice.avatar_url for m in members))
