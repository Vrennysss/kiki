from .base import WishlistTestCase


class GivenTests(WishlistTestCase):
    def setUp(self):
        super().setUp()
        self.wl = self.make_wishlist(self.anna, members=[self.max])
        self.item = self.make_item(self.wl)
        self.detail = f"/api/wishlist-items/{self.item.pk}/"

    def test_owner_marks_and_unmarks_given(self):
        owner = self.client_for(self.anna)
        res = owner.patch(self.detail, {"given": True}, format="json")
        self.assertEqual(res.status_code, 200)
        self.assertTrue(res.data["given"])
        self.item.refresh_from_db()
        self.assertIsNotNone(self.item.given_at)
        self.assertFalse(owner.patch(self.detail, {"given": False}, format="json").data["given"])
        self.item.refresh_from_db()
        self.assertIsNone(self.item.given_at)

    def test_members_see_given_but_cannot_change_it(self):
        self.client_for(self.anna).patch(self.detail, {"given": True}, format="json")
        member = self.client_for(self.max)
        self.assertTrue(member.get(f"/api/wishlists/{self.wl.pk}/items/").data[0]["given"])
        self.assertEqual(member.patch(self.detail, {"given": False}, format="json").status_code, 403)

    def test_given_gift_cannot_be_reserved(self):
        self.client_for(self.anna).patch(self.detail, {"given": True}, format="json")
        res = self.client_for(self.max).post(f"{self.detail}reserve/")
        self.assertEqual(res.status_code, 400)
        self.item.refresh_from_db()
        self.assertIsNone(self.item.reserved_at)