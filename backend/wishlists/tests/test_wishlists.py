import os

from wishlists.models import WishItem, WishMember, Wishlist
from wishlists.serializers import shop_url

from .base import WishlistTestCase, image_file


class WishlistCrudTests(WishlistTestCase):
    def test_create_with_invites(self):
        res = self.client_for(self.anna).post(
            self.url, {"name": "Для дома", "note": "Уют", "color": "mint", "invite_user_ids": [self.max.pk]}, format="json"
        )
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.data["name"], "Для дома")
        self.assertTrue(res.data["is_owner"])
        self.assertIsNone(res.data["free"])
        statuses = {m["user_id"]: m["status"] for m in res.data["members"]}
        self.assertEqual(statuses, {self.anna.pk: "ok", self.max.pk: "pending"})

    def test_newcomer_has_no_wishlists(self):
        self.assertEqual(self.client_for(self.stranger).get(self.url).data, [])

    def test_name_required_and_trimmed(self):
        c = self.client_for(self.anna)
        self.assertEqual(c.post(self.url, {"name": "   "}, format="json").status_code, 400)
        self.assertEqual(c.post(self.url, {"name": "  Книги "}, format="json").data["name"], "Книги")

    def test_limit_per_user(self):
        with self.settings(MAX_WISHLISTS_PER_USER=1):
            c = self.client_for(self.anna)
            self.assertEqual(c.post(self.url, {"name": "А"}, format="json").status_code, 201)
            self.assertEqual(c.post(self.url, {"name": "Б"}, format="json").status_code, 400)

    def test_invite_any_active_user_but_not_unknown_ones(self):
        res = self.client_for(self.anna).post(self.url, {"name": "Х", "invite_user_ids": [self.stranger.pk]}, format="json")
        self.assertEqual(res.status_code, 201)  # общее пространство не нужно
        res = self.client_for(self.anna).post(self.url, {"name": "Y", "invite_user_ids": [99999]}, format="json")
        self.assertEqual(res.status_code, 400)
        self.assertEqual(Wishlist.objects.count(), 1)

    def test_list_shows_only_mine_and_shared(self):
        mine = self.make_wishlist(self.anna, "Мой")
        shared = self.make_wishlist(self.max, "Макса", members=[self.anna])
        self.make_wishlist(self.max, "Секретный")
        names = {w["name"] for w in self.client_for(self.anna).get(self.url).data}
        self.assertEqual(names, {mine.name, shared.name})

    def test_pending_sees_card_without_counts_or_items(self):
        wl = self.make_wishlist(self.anna, pending=[self.max])
        self.make_item(wl)
        c = self.client_for(self.max)
        card = c.get(f"/api/wishlists/{wl.pk}/").data
        self.assertEqual((card["my_status"], card["total"], card["free"]), ("pending", 0, None))
        self.assertEqual(c.get(f"/api/wishlists/{wl.pk}/items/").status_code, 404)

    def test_accept_and_decline(self):
        wl = self.make_wishlist(self.anna, pending=[self.max, self.irina])
        r = self.client_for(self.max).post(f"/api/wishlists/{wl.pk}/respond/", {"accept": True}, format="json")
        self.assertEqual(r.data["my_status"], "ok")
        r = self.client_for(self.irina).post(f"/api/wishlists/{wl.pk}/respond/", {"accept": False}, format="json")
        self.assertEqual(r.status_code, 204)
        self.assertFalse(WishMember.objects.filter(wishlist=wl, user=self.irina).exists())

    def test_only_owner_edits_invites_and_deletes(self):
        wl = self.make_wishlist(self.anna, members=[self.max])
        c = self.client_for(self.max)
        self.assertEqual(c.patch(f"/api/wishlists/{wl.pk}/", {"name": "Моё"}, format="json").status_code, 403)
        self.assertEqual(c.post(f"/api/wishlists/{wl.pk}/members/", {"user_ids": [self.irina.pk]}, format="json").status_code, 403)
        self.assertEqual(c.delete(f"/api/wishlists/{wl.pk}/").status_code, 403)
        a = self.client_for(self.anna)
        self.assertEqual(a.patch(f"/api/wishlists/{wl.pk}/", {"name": "Новое", "note": " Ноябрь "}, format="json").data["note"], "Ноябрь")
        self.assertEqual(a.delete(f"/api/wishlists/{wl.pk}/").status_code, 204)

    def test_stranger_gets_404(self):
        wl = self.make_wishlist(self.anna)
        c = self.client_for(self.irina)
        self.assertEqual(c.get(f"/api/wishlists/{wl.pk}/").status_code, 404)
        self.assertEqual(c.get(f"/api/wishlists/{wl.pk}/items/").status_code, 404)

    def test_member_can_leave_owner_cannot(self):
        wl = self.make_wishlist(self.anna, members=[self.max])
        self.assertEqual(self.client_for(self.max).delete(f"/api/wishlists/{wl.pk}/members/{self.max.pk}/").status_code, 204)
        self.assertEqual(self.client_for(self.anna).delete(f"/api/wishlists/{wl.pk}/members/{self.anna.pk}/").status_code, 400)

    def test_member_cannot_remove_others(self):
        wl = self.make_wishlist(self.anna, members=[self.max, self.irina])
        r = self.client_for(self.max).delete(f"/api/wishlists/{wl.pk}/members/{self.irina.pk}/")
        self.assertEqual(r.status_code, 403)

    def test_removed_member_frees_reserved_gifts(self):
        wl = self.make_wishlist(self.anna, members=[self.max])
        item = self.make_item(wl)
        self.client_for(self.max).post(f"/api/wishlist-items/{item.pk}/reserve/")
        self.client_for(self.anna).delete(f"/api/wishlists/{wl.pk}/members/{self.max.pk}/")
        item.refresh_from_db()
        self.assertIsNone(item.reserved_at)


class WishItemTests(WishlistTestCase):
    def setUp(self):
        super().setUp()
        self.wl = self.make_wishlist(self.anna, members=[self.max])
        self.owner = self.client_for(self.anna)

    def test_create_update_delete(self):
        url = f"/api/wishlists/{self.wl.pk}/items/"
        res = self.owner.post(url, {"title": " Наушники ", "price": "18 900 ₽", "shop": "market.example", "priority": 3}, format="json")
        self.assertEqual(res.status_code, 201)
        self.assertEqual((res.data["title"], res.data["priority"], res.data["shop_url"]), ("Наушники", 3, "https://market.example"))
        self.assertIsNone(res.data["image"])
        pk = res.data["id"]
        res = self.owner.patch(f"/api/wishlist-items/{pk}/", {"price": "17 000 ₽"}, format="json")
        self.assertEqual(res.data["price"], "17 000 ₽")
        self.assertEqual(self.owner.delete(f"/api/wishlist-items/{pk}/").status_code, 204)

    def test_validation(self):
        url = f"/api/wishlists/{self.wl.pk}/items/"
        for body in ({}, {"title": "  "}, {"title": "Х", "priority": 5}, {"title": "Х" * 201}):
            self.assertEqual(self.owner.post(url, body, format="json").status_code, 400, body)

    def test_limit(self):
        with self.settings(MAX_WISHES_PER_LIST=1):
            url = f"/api/wishlists/{self.wl.pk}/items/"
            self.assertEqual(self.owner.post(url, {"title": "А"}, format="json").status_code, 201)
            self.assertEqual(self.owner.post(url, {"title": "Б"}, format="json").status_code, 400)

    def test_member_cannot_edit_items(self):
        item = self.make_item(self.wl)
        c = self.client_for(self.max)
        self.assertEqual(c.post(f"/api/wishlists/{self.wl.pk}/items/", {"title": "Х"}, format="json").status_code, 403)
        self.assertEqual(c.patch(f"/api/wishlist-items/{item.pk}/", {"title": "Х"}, format="json").status_code, 403)
        self.assertEqual(c.delete(f"/api/wishlist-items/{item.pk}/").status_code, 403)

    def test_shop_url(self):
        self.assertEqual(shop_url("market.example"), "https://market.example")
        self.assertEqual(shop_url("https://a.example/x?y=1"), "https://a.example/x?y=1")
        self.assertEqual(shop_url("http://a.example"), "http://a.example")
        for bad in ("", "javascript:alert(1)", "ftp://a.example", "в магазине на углу", "//evil.example", "data:text/html,x", "https://"):
            self.assertIsNone(shop_url(bad), bad)


class ReservationTests(WishlistTestCase):
    def setUp(self):
        super().setUp()
        self.wl = self.make_wishlist(self.anna, members=[self.max, self.irina], pending=[self.katya])
        self.item = self.make_item(self.wl)
        self.reserve = f"/api/wishlist-items/{self.item.pk}/reserve/"

    def test_owner_never_sees_reservations(self):
        self.client_for(self.max).post(self.reserve)
        a = self.client_for(self.anna)
        items = a.get(f"/api/wishlists/{self.wl.pk}/items/").data
        self.assertNotIn("reserved", items[0])
        card = a.get(self.url).data[0]
        self.assertIsNone(card["free"])
        self.assertNotIn("reserved", str(items))

    def test_member_reserves_and_others_see_who(self):
        res = self.client_for(self.max).post(self.reserve)
        self.assertEqual(res.data["reserved"], {"by_me": True, "name": "Макс", "via_link": False})
        seen = self.client_for(self.irina).get(f"/api/wishlists/{self.wl.pk}/items/").data[0]["reserved"]
        self.assertEqual(seen, {"by_me": False, "name": "Макс", "via_link": False})
        self.assertEqual(self.client_for(self.irina).get(self.url).data[0]["free"], 0)

    def test_second_reservation_conflicts(self):
        self.client_for(self.max).post(self.reserve)
        res = self.client_for(self.irina).post(self.reserve)
        self.assertEqual(res.status_code, 400)
        self.item.refresh_from_db()
        self.assertEqual(self.item.reserved_by, self.max)

    def test_cancel_only_own(self):
        self.client_for(self.max).post(self.reserve)
        self.client_for(self.irina).delete(self.reserve)
        self.item.refresh_from_db()
        self.assertIsNotNone(self.item.reserved_at)
        self.client_for(self.max).delete(self.reserve)
        self.item.refresh_from_db()
        self.assertIsNone(self.item.reserved_at)

    def test_owner_cannot_reserve_own(self):
        self.assertEqual(self.client_for(self.anna).post(self.reserve).status_code, 403)

    def test_pending_and_stranger_cannot_reserve(self):
        self.assertEqual(self.client_for(self.katya).post(self.reserve).status_code, 404)
        self.assertEqual(self.client_for(self.stranger).post(self.reserve).status_code, 404)
        self.item.refresh_from_db()
        self.assertIsNone(self.item.reserved_at)

    def test_free_count_for_members(self):
        self.make_item(self.wl, "Плед")
        self.client_for(self.max).post(self.reserve)
        self.assertEqual(self.client_for(self.irina).get(self.url).data[0]["free"], 1)


class LinkTests(WishlistTestCase):
    def setUp(self):
        super().setUp()
        self.wl = self.make_wishlist(self.anna, members=[self.max])
        self.owner = self.client_for(self.anna)
        self.link = f"/api/wishlists/{self.wl.pk}/link/"

    def test_enable_defaults(self):
        res = self.owner.put(self.link, {}, format="json")
        self.assertEqual(res.status_code, 200)
        self.assertGreaterEqual(len(res.data["token"]), 20)
        self.assertIsNotNone(res.data["expires_at"])
        self.assertFalse(res.data["has_password"])
        self.assertEqual(self.owner.get(f"/api/wishlists/{self.wl.pk}/").data["link"]["token"], res.data["token"])

    def test_tokens_are_unique_and_random(self):
        a = self.owner.put(self.link, {}, format="json").data["token"]
        b = self.owner.put(self.link, {"regenerate": True}, format="json").data["token"]
        self.assertNotEqual(a, b)
        self.assertEqual(self.anon.get(f"/api/public/wishlists/{a}/").status_code, 404)
        self.assertEqual(self.anon.get(f"/api/public/wishlists/{b}/").status_code, 200)

    def test_update_keeps_token(self):
        a = self.owner.put(self.link, {}, format="json").data["token"]
        res = self.owner.put(self.link, {"expires_days": 0, "password": "pumpkin"}, format="json")
        self.assertEqual(res.data["token"], a)
        self.assertIsNone(res.data["expires_at"])
        self.assertTrue(res.data["has_password"])
        res = self.owner.put(self.link, {"password": ""}, format="json")
        self.assertFalse(res.data["has_password"])
        self.assertEqual(res.data["token"], a)

    def test_password_not_stored_in_clear(self):
        self.owner.put(self.link, {"password": "pumpkin-42"}, format="json")
        self.wl.refresh_from_db()
        self.assertNotIn("pumpkin", self.wl.link_password)

    def test_validation(self):
        self.assertEqual(self.owner.put(self.link, {"expires_days": 5}, format="json").status_code, 400)
        self.assertEqual(self.owner.put(self.link, {"password": "abc"}, format="json").status_code, 400)

    def test_revoke(self):
        token = self.owner.put(self.link, {}, format="json").data["token"]
        self.assertEqual(self.owner.delete(self.link).status_code, 204)
        self.assertEqual(self.anon.get(f"/api/public/wishlists/{token}/").status_code, 404)
        self.assertIsNone(self.owner.get(f"/api/wishlists/{self.wl.pk}/").data["link"])

    def test_only_owner_manages_and_sees_link(self):
        self.owner.put(self.link, {}, format="json")
        c = self.client_for(self.max)
        self.assertEqual(c.put(self.link, {}, format="json").status_code, 403)
        self.assertEqual(c.delete(self.link).status_code, 403)
        self.assertIsNone(c.get(f"/api/wishlists/{self.wl.pk}/").data["link"])
        self.assertEqual(self.client_for(self.stranger).put(self.link, {}, format="json").status_code, 404)


def exif_of(path) -> dict:
    from PIL import Image

    with Image.open(path) as img:
        return dict(img.getexif())


class ImageTests(WishlistTestCase):
    def setUp(self):
        super().setUp()
        self.wl = self.make_wishlist(self.anna, members=[self.max], pending=[self.katya])
        self.item = self.make_item(self.wl)
        self.owner = self.client_for(self.anna)

    def path(self, item):
        item.refresh_from_db()
        return os.path.join(self.media, item.image)

    def test_upload_converts_and_serves(self):
        res = self.upload(self.owner, self.item)
        self.assertEqual(res.status_code, 200)
        self.assertIn("?v=1", res.data["image"])
        self.item.refresh_from_db()
        self.assertTrue(self.item.image.endswith(".webp"))
        got = self.owner.get(f"/api/wishlist-items/{self.item.pk}/image/")
        self.assertEqual(got.status_code, 200)
        self.assertEqual(got["Content-Type"], "image/webp")
        self.assertEqual(got["X-Content-Type-Options"], "nosniff")
        self.assertIn("private", got["Cache-Control"])
        self.assertTrue(b"".join(got.streaming_content).startswith(b"RIFF"))

    def test_all_formats_accepted(self):
        for fmt in ("JPEG", "PNG", "WEBP", "GIF"):
            self.assertEqual(self.upload(self.owner, self.item, image_file(fmt)).status_code, 200, fmt)

    def test_transparent_png_ok(self):
        self.assertEqual(self.upload(self.owner, self.item, image_file("PNG", mode="RGBA")).status_code, 200)

    def test_exif_and_gps_are_stripped(self):
        source = image_file("JPEG", exif=True)
        from io import BytesIO

        from PIL import Image

        self.assertTrue(Image.open(BytesIO(source.read())).getexif())  # исходник правда с метаданными
        source.seek(0)
        self.upload(self.owner, self.item, source)
        self.assertEqual(exif_of(self.path(self.item)), {})
        with open(self.path(self.item), "rb") as f:
            raw = f.read()
        self.assertNotIn(b"FakeCamera", raw)
        self.assertNotIn(b"Exif", raw)

    def test_large_image_is_downscaled(self):
        from PIL import Image

        self.upload(self.owner, self.item, image_file("PNG", size=(3000, 2000)))
        with Image.open(self.path(self.item)) as img:
            self.assertEqual(max(img.size), 1200)

    def test_rejects_non_images(self):
        from django.core.files.uploadedfile import SimpleUploadedFile

        for name, data in (
            ("a.png", b"not an image"),
            ("a.svg", b'<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'),
            ("a.html", b"<html></html>"),
            ("a.png", b""),
        ):
            res = self.upload(self.owner, self.item, SimpleUploadedFile(name, data, content_type="image/png"))
            self.assertEqual(res.status_code, 400, name)
        self.item.refresh_from_db()
        self.assertEqual(self.item.image, "")
        self.assertEqual(os.listdir(self.media), [])

    def test_rejects_unlisted_image_formats(self):
        self.assertEqual(self.upload(self.owner, self.item, self._bmp()).status_code, 400)

    def _bmp(self):
        from io import BytesIO

        from django.core.files.uploadedfile import SimpleUploadedFile
        from PIL import Image

        out = BytesIO()
        Image.new("RGB", (10, 10)).save(out, "BMP")
        return SimpleUploadedFile("a.bmp", out.getvalue(), content_type="image/bmp")

    def test_rejects_too_big_file(self):
        with self.settings(WISH_IMAGE_MAX_BYTES=100):
            res = self.upload(self.owner, self.item, image_file("PNG", size=(200, 200)))
        self.assertEqual(res.status_code, 400)
        self.assertIn("МБ", res.data["detail"])

    def test_rejects_decompression_bomb(self):
        from wishlists import images

        old = images.MAX_PIXELS
        images.MAX_PIXELS = 100
        self.addCleanup(setattr, images, "MAX_PIXELS", old)
        self.assertEqual(self.upload(self.owner, self.item, image_file("PNG", size=(50, 50))).status_code, 400)

    def test_requires_file(self):
        res = self.owner.post(f"/api/wishlist-items/{self.item.pk}/image/", {}, format="multipart")
        self.assertEqual(res.status_code, 400)

    def test_replace_removes_old_file_and_bumps_version(self):
        self.upload(self.owner, self.item)
        first = self.path(self.item)
        res = self.upload(self.owner, self.item)
        self.assertIn("?v=2", res.data["image"])
        self.assertFalse(os.path.exists(first))
        self.assertTrue(os.path.exists(self.path(self.item)))
        self.assertEqual(len(os.listdir(os.path.join(self.media, "wishlists"))), 1)

    def test_delete_image(self):
        self.upload(self.owner, self.item)
        path = self.path(self.item)
        res = self.owner.delete(f"/api/wishlist-items/{self.item.pk}/image/")
        self.assertIsNone(res.data["image"])
        self.assertFalse(os.path.exists(path))

    def test_deleting_item_or_list_removes_files(self):
        other = self.make_item(self.wl, "Плед")
        self.upload(self.owner, self.item)
        self.upload(self.owner, other)
        self.owner.delete(f"/api/wishlist-items/{self.item.pk}/")
        self.assertEqual(len(os.listdir(os.path.join(self.media, "wishlists"))), 1)
        self.owner.delete(f"/api/wishlists/{self.wl.pk}/")
        self.assertEqual(os.listdir(os.path.join(self.media, "wishlists")), [])

    def test_only_owner_uploads(self):
        res = self.upload(self.client_for(self.max), self.item)
        self.assertEqual(res.status_code, 403)
        self.assertEqual(self.upload(self.client_for(self.stranger), self.item).status_code, 404)

    def test_image_access(self):
        self.upload(self.owner, self.item)
        url = f"/api/wishlist-items/{self.item.pk}/image/"
        self.assertEqual(self.client_for(self.max).get(url).status_code, 200)
        self.assertEqual(self.client_for(self.katya).get(url).status_code, 404)  # приглашена, но не согласилась
        self.assertEqual(self.client_for(self.stranger).get(url).status_code, 404)
        self.assertEqual(self.anon.get(url).status_code, 403)

    def test_no_image_is_404(self):
        self.assertEqual(self.owner.get(f"/api/wishlist-items/{self.item.pk}/image/").status_code, 404)

    def test_file_name_is_random_not_user_controlled(self):
        res = self.upload(self.owner, self.item, image_file("PNG", name="../../evil"))
        self.assertEqual(res.status_code, 200)
        self.item.refresh_from_db()
        self.assertRegex(self.item.image, r"^wishlists/[0-9a-f]{32}\.webp$")


class PublicTests(WishlistTestCase):
    def setUp(self):
        super().setUp()
        self.wl = self.make_wishlist(self.anna, "К дню рождения", note="14 ноября", members=[self.max])
        self.item = self.make_item(self.wl, "Наушники", price="18 900 ₽", shop="market.example", priority=3)
        self.owner = self.client_for(self.anna)
        self.token = self.owner.put(f"/api/wishlists/{self.wl.pk}/link/", {}, format="json").data["token"]
        self.url = f"/api/public/wishlists/{self.token}/"

    def test_opens_without_login_and_hides_private_data(self):
        res = self.anon.get(self.url)
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["owner_name"], "Аня")
        self.assertEqual(res.data["items"][0]["title"], "Наушники")
        self.assertEqual(res.data["items"][0]["shop_url"], "https://market.example")
        text = str(res.data)
        for secret in ("anna@example.com", "max@example.com", "Макс", str(self.space.pk), "Семья"):
            self.assertNotIn(secret, text)
        self.assertEqual(set(res.data), {"name", "note", "color", "owner_name", "items"})

    def test_headers(self):
        res = self.anon.get(self.url)
        self.assertIn("noindex", res["X-Robots-Tag"])
        self.assertEqual(res["Referrer-Policy"], "no-referrer")
        self.assertIn("no-store", res["Cache-Control"])

    def test_view_counter(self):
        self.anon.get(self.url)
        self.anon.get(self.url)
        link = self.owner.get(f"/api/wishlists/{self.wl.pk}/").data["link"]
        self.assertEqual(link["views"], 2)
        self.assertIsNotNone(link["last_view_at"])

    def test_unknown_expired_and_garbage_tokens_are_404(self):
        from datetime import timedelta

        from django.utils import timezone

        for token in ("nope", "x" * 24, "..%2F"):
            self.assertEqual(self.anon.get(f"/api/public/wishlists/{token}/").status_code, 404)
        Wishlist.objects.filter(pk=self.wl.pk).update(link_expires_at=timezone.now() - timedelta(seconds=1))
        self.assertEqual(self.anon.get(self.url).status_code, 404)

    def test_never_expires_when_zero(self):
        self.owner.put(f"/api/wishlists/{self.wl.pk}/link/", {"expires_days": 0}, format="json")
        self.assertEqual(self.anon.get(self.url).status_code, 200)

    def test_password_flow(self):
        self.owner.put(f"/api/wishlists/{self.wl.pk}/link/", {"password": "pumpkin-42"}, format="json")
        res = self.anon.get(self.url)
        self.assertEqual((res.status_code, res.data["code"]), (401, "password_required"))
        self.assertNotIn("items", res.data)
        res = self.anon.get(self.url, HTTP_X_WISHLIST_PASSWORD="wrong")
        self.assertEqual((res.status_code, res.data["code"]), (401, "password_wrong"))
        self.assertEqual(self.anon.get(self.url, HTTP_X_WISHLIST_PASSWORD="pumpkin-42").status_code, 200)

    def test_password_brute_force_is_blocked(self):
        self.owner.put(f"/api/wishlists/{self.wl.pk}/link/", {"password": "pumpkin-42"}, format="json")
        codes = [self.anon.get(self.url, HTTP_X_WISHLIST_PASSWORD=f"guess{i}").status_code for i in range(12)]
        self.assertEqual(codes[:10], [401] * 10)
        self.assertEqual(codes[10:], [429, 429])
        # даже верный пароль после блокировки не проходит
        self.assertEqual(self.anon.get(self.url, HTTP_X_WISHLIST_PASSWORD="pumpkin-42").status_code, 429)

    def test_public_image(self):
        self.upload(self.owner, self.item)
        shown = self.anon.get(self.url).data["items"][0]["image"]
        self.assertTrue(shown.startswith(f"/api/public/wishlists/{self.token}/items/{self.item.pk}/image/"))
        res = self.anon.get(shown)
        self.assertEqual((res.status_code, res["Content-Type"]), (200, "image/webp"))
        self.assertIn("noindex", res["X-Robots-Tag"])

    def test_public_image_needs_password_and_valid_token(self):
        self.upload(self.owner, self.item)
        path = f"/api/public/wishlists/{self.token}/items/{self.item.pk}/image/"
        self.owner.put(f"/api/wishlists/{self.wl.pk}/link/", {"password": "pumpkin-42"}, format="json")
        self.assertEqual(self.anon.get(path).status_code, 401)
        self.assertEqual(self.anon.get(path, HTTP_X_WISHLIST_PASSWORD="pumpkin-42").status_code, 200)
        self.owner.delete(f"/api/wishlists/{self.wl.pk}/link/")
        self.assertEqual(self.anon.get(path, HTTP_X_WISHLIST_PASSWORD="pumpkin-42").status_code, 404)

    def test_image_of_another_wishlist_is_not_reachable_with_this_token(self):
        other = self.make_wishlist(self.anna, "Другой")
        secret = self.make_item(other, "Секрет")
        self.upload(self.owner, secret)
        res = self.anon.get(f"/api/public/wishlists/{self.token}/items/{secret.pk}/image/")
        self.assertEqual(res.status_code, 404)
        res = self.anon.post(f"/api/public/wishlists/{self.token}/items/{secret.pk}/reserve/", {"name": "Гость"}, format="json")
        self.assertEqual(res.status_code, 404)

    def test_guest_reserves_and_cancels_with_key(self):
        path = f"{self.url}items/{self.item.pk}/reserve/"
        res = self.anon.post(path, {"name": "  Катя   Орлова "}, format="json")
        self.assertEqual(res.status_code, 201)
        key = res.data["key"]
        self.assertEqual(len(key), 32)
        self.assertTrue(self.anon.get(self.url).data["items"][0]["taken"])
        self.assertNotIn("Катя", str(self.anon.get(self.url).data))
        self.assertEqual(self.anon.post(path, {"name": "Другой"}, format="json").status_code, 400)
        # без ключа и с чужим ключом отменить нельзя
        self.anon.delete(path)
        self.anon.delete(path, HTTP_X_GUEST_KEY="0" * 32)
        self.item.refresh_from_db()
        self.assertIsNotNone(self.item.reserved_at)
        self.assertEqual(self.anon.delete(path, HTTP_X_GUEST_KEY=key).status_code, 204)
        self.item.refresh_from_db()
        self.assertIsNone(self.item.reserved_at)

    def test_guest_name_required(self):
        path = f"{self.url}items/{self.item.pk}/reserve/"
        for body in ({}, {"name": "  "}, {"name": "x" * 41}):
            self.assertEqual(self.anon.post(path, body, format="json").status_code, 400, body)

    def test_guest_choice_is_hidden_from_owner_but_known_to_members(self):
        self.anon.post(f"{self.url}items/{self.item.pk}/reserve/", {"name": "Катя"}, format="json")
        owner_view = self.owner.get(f"/api/wishlists/{self.wl.pk}/items/").data
        self.assertNotIn("Катя", str(owner_view))
        self.assertNotIn("reserved", str(owner_view))
        member_view = self.client_for(self.max).get(f"/api/wishlists/{self.wl.pk}/items/").data[0]["reserved"]
        self.assertEqual(member_view, {"by_me": False, "name": "Катя", "via_link": True})
        # участник не может отменить выбор гостя
        self.client_for(self.max).delete(f"/api/wishlist-items/{self.item.pk}/reserve/")
        self.item.refresh_from_db()
        self.assertIsNotNone(self.item.reserved_at)

    def test_member_choice_shows_as_taken_for_guests(self):
        self.client_for(self.max).post(f"/api/wishlist-items/{self.item.pk}/reserve/")
        item = self.anon.get(self.url).data["items"][0]
        self.assertTrue(item["taken"])
        self.assertNotIn("Макс", str(item))

    def test_guest_reserve_is_throttled(self):
        from unittest.mock import patch

        from rest_framework.throttling import ScopedRateThrottle

        path = f"{self.url}items/{self.item.pk}/reserve/"
        with patch.object(ScopedRateThrottle, "THROTTLE_RATES", {"public_reserve": "2/hour", "public": "100/min"}):
            codes = [self.anon.post(path, {"name": "Г"}, format="json").status_code for _ in range(3)]
        self.assertEqual(codes[2], 429)

    def test_public_endpoint_is_throttled(self):
        from unittest.mock import patch

        from rest_framework.throttling import ScopedRateThrottle

        with patch.object(ScopedRateThrottle, "THROTTLE_RATES", {"public": "2/min"}):
            codes = [self.anon.get(self.url).status_code for _ in range(3)]
        self.assertEqual(codes, [200, 200, 429])

    def test_logged_in_cookie_is_not_needed_or_used(self):
        res = self.owner.get(self.url)
        self.assertEqual(res.status_code, 200)
        self.assertNotIn("reserved", str(res.data))


class SpaceDeleteTests(WishlistTestCase):
    def test_space_deletion_cascades_and_cleans_files(self):
        wl = self.make_wishlist(self.anna)
        item = self.make_item(wl)
        self.upload(self.client_for(self.anna), item)
        self.assertEqual(len(os.listdir(os.path.join(self.media, "wishlists"))), 1)
        self.space.delete()
        self.assertFalse(Wishlist.objects.exists())
        self.assertEqual(os.listdir(os.path.join(self.media, "wishlists")), [])
        self.assertFalse(WishItem.objects.exists())
