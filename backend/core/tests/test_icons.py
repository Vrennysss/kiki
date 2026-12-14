from core.icons import ICON_KEYS
from tasks.tests.base import TasksTestCase


class IconTests(TasksTestCase):
    """Значок есть у списков, календарей, вишлистов и зон: пустой по умолчанию, ключ из набора, меняется владельцем."""

    def setUp(self):
        super().setUp()
        self.a = self.client_for(self.anna)
        s = self.space.pk
        self.targets = {
            "lists": (f"/api/lists/", "/api/lists/{id}/"),
            "calendars": (f"/api/calendars/", "/api/calendars/{id}/"),
            "wishlists": (f"/api/wishlists/", "/api/wishlists/{id}/"),
            "zones": (f"/api/vault/zones/", "/api/vault/zones/{id}/"),
        }

    def test_empty_by_default(self):
        for name, (create, _) in self.targets.items():
            res = self.a.post(create, {"name": "Х"}, format="json")
            self.assertEqual(res.status_code, 201, name)
            self.assertEqual(res.data["icon"], "", name)

    def test_set_on_create_and_change_and_clear(self):
        for name, (create, detail) in self.targets.items():
            res = self.a.post(create, {"name": "Х", "icon": "cake"}, format="json")
            self.assertEqual((res.status_code, res.data["icon"]), (201, "cake"), name)
            url = detail.format(id=res.data["id"])
            self.assertEqual(self.a.patch(url, {"icon": "plane"}, format="json").data["icon"], "plane", name)
            self.assertEqual(self.a.patch(url, {"icon": ""}, format="json").data["icon"], "", name)
            self.assertEqual(self.a.get(url).data["icon"], "", name)

    def test_unknown_icon_is_rejected(self):
        for name, (create, detail) in self.targets.items():
            for bad in ("🎂", "<script>", "nope", "x" * 40, 5):
                res = self.a.post(create, {"name": "Х", "icon": bad}, format="json")
                self.assertEqual(res.status_code, 400, f"{name} {bad}")
            made = self.a.post(create, {"name": "Х"}, format="json").data
            self.assertEqual(self.a.patch(detail.format(id=made["id"]), {"icon": "nope"}, format="json").status_code, 400, name)

    def test_every_key_is_accepted_and_fits_the_column(self):
        create = self.targets["calendars"][0]
        for key in ICON_KEYS:
            self.assertLessEqual(len(key), 16)
            self.assertEqual(self.a.post(create, {"name": key, "icon": key}, format="json").status_code, 201, key)

    def test_keys_are_unique(self):
        self.assertEqual(len(set(ICON_KEYS)), len(ICON_KEYS))

    def test_only_owner_changes_icon(self):
        made = self.a.post(self.targets["calendars"][0], {"name": "Х", "invite_user_ids": [self.max.pk]}, format="json").data
        self.client_for(self.max).post(f"/api/calendars/{made['id']}/respond/", {"accept": True}, format="json")
        res = self.client_for(self.max).patch(f"/api/calendars/{made['id']}/", {"icon": "heart"}, format="json")
        self.assertEqual(res.status_code, 403)

    def test_icon_reaches_today_and_deadlines(self):
        made = self.a.post(self.targets["lists"][0], {"name": "Школа", "icon": "school", "sched": {"type": "date", "from": "2026-10-16"}}, format="json").data
        self.a.post(f"/api/lists/{made['id']}/tasks/", {"title": "Сдать", "date": "2026-10-16"}, format="json")
        today = self.a.get(f"/api/today/?date=2026-10-16").data
        self.assertEqual(today["groups"][0]["list"]["icon"], "school")
        dl = self.a.get(f"/api/deadlines/?from=2026-10-16&to=2026-10-16").data
        self.assertEqual(dl["lists"][0]["icon"], "school")
        self.assertEqual(dl["tasks"][0]["icon"], "school")
