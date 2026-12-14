from calendars.models import Calendar, CalendarMember
from tasks.models import ListRole, ListStatus

from .base import CalendarTestCase


class CalendarAccessTests(CalendarTestCase):
    def test_create_personal_calendar(self):
        res = self.client_for(self.max).post(self.cal_url, {"name": "  Работа ", "color": "sky"}, format="json")
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.data["name"], "Работа")
        self.assertTrue(res.data["is_owner"])
        self.assertTrue(res.data["visible"])
        self.assertEqual([m["user_id"] for m in res.data["members"]], [self.max.pk])

    def test_newcomer_has_no_calendars(self):
        self.assertEqual(self.client_for(self.stranger).get(self.cal_url).data, [])

    def test_validation(self):
        client = self.client_for(self.anna)
        self.assertEqual(client.post(self.cal_url, {"name": "  "}, format="json").status_code, 400)
        self.assertEqual(client.post(self.cal_url, {}, format="json").status_code, 400)
        self.assertEqual(client.post(self.cal_url, {"name": "X", "color": "neon"}, format="json").status_code, 400)

    def test_index_shows_only_my_calendars(self):
        mine = self.make_calendar(self.anna, "Моё")
        shared = self.shared_calendar(self.max, self.anna, name="Общее")
        self.make_calendar(self.max, "Личное Макса")
        rows = self.client_for(self.anna).get(self.cal_url).data
        self.assertEqual({r["id"] for r in rows}, {mine.pk, shared.pk})

    def test_other_users_calendar_is_404(self):
        cal = self.make_calendar(self.max)
        client = self.client_for(self.anna)
        self.assertEqual(client.get(f"/api/calendars/{cal.pk}/").status_code, 404)
        self.assertEqual(client.delete(f"/api/calendars/{cal.pk}/").status_code, 404)
        self.assertEqual(client.post(f"/api/calendars/{cal.pk}/events/", {}, format="json").status_code, 404)

    def test_rename_and_delete_are_owner_only(self):
        cal = self.shared_calendar(self.anna, self.max)
        url = f"/api/calendars/{cal.pk}/"
        self.assertEqual(self.client_for(self.max).patch(url, {"name": "Взлом"}, format="json").status_code, 403)
        self.assertEqual(self.client_for(self.max).delete(url).status_code, 403)
        self.assertEqual(self.client_for(self.anna).patch(url, {"name": "Дача", "color": "mint"}, format="json").status_code, 200)
        self.assertEqual(self.client_for(self.anna).delete(url).status_code, 204)
        self.assertFalse(Calendar.objects.filter(pk=cal.pk).exists())

    def test_visibility_is_a_personal_setting(self):
        cal = self.shared_calendar(self.anna, self.max)
        url = f"/api/calendars/{cal.pk}/"
        res = self.client_for(self.max).patch(url, {"visible": False}, format="json")
        self.assertEqual(res.status_code, 200)
        self.assertFalse(res.data["visible"])
        self.assertTrue(self.client_for(self.anna).get(url).data["visible"])  # у владельца осталось включено

    def test_viewer_can_hide_but_not_rename(self):
        cal = self.shared_calendar(self.anna, self.max, role=ListRole.VIEW)
        client = self.client_for(self.max)
        self.assertEqual(client.patch(f"/api/calendars/{cal.pk}/", {"visible": False}, format="json").status_code, 200)
        self.assertEqual(client.patch(f"/api/calendars/{cal.pk}/", {"name": "X"}, format="json").status_code, 403)


class CalendarInviteTests(CalendarTestCase):
    def setUp(self):
        super().setUp()
        self.cal = self.make_calendar(self.anna, "Семья")
        self.url = f"/api/calendars/{self.cal.pk}/"

    def invite(self, *users, role="edit", client=None):
        return (client or self.client_for(self.anna)).post(
            self.url + "members/", {"user_ids": [u.pk for u in users], "role": role}, format="json"
        )

    def test_invite_creates_pending_members(self):
        res = self.invite(self.max, self.irina, role="view")
        self.assertEqual(res.status_code, 201)
        rows = {m["user_id"]: m for m in res.data["members"]}
        self.assertEqual((rows[self.max.pk]["status"], rows[self.max.pk]["role"]), ("pending", "view"))

    def test_pending_member_sees_card_but_no_events(self):
        self.make_event(self.cal)
        self.invite(self.max)
        client = self.client_for(self.max)
        self.assertEqual(client.get(self.cal_url).data[0]["my_status"], "pending")
        self.assertEqual(client.get(self.url).status_code, 200)
        res = client.get(f"/api/events/?from=2026-10-12T00:00:00Z&to=2026-10-19T00:00:00Z")
        self.assertEqual(res.data, [])
        self.assertEqual(client.post(self.url + "events/", {}, format="json").status_code, 404)

    def test_only_owner_invites_and_only_active_users(self):
        shared = self.shared_calendar(self.anna, self.max, name="Общий")
        res = self.client_for(self.max).post(f"/api/calendars/{shared.pk}/members/", {"user_ids": [self.irina.pk]}, format="json")
        self.assertEqual(res.status_code, 403)
        self.assertEqual(self.invite(self.stranger).status_code, 201)  # общее пространство не нужно
        self.assertEqual(self.invite(self.max).status_code, 201)
        self.assertEqual(self.invite(self.max).status_code, 400)
        self.assertEqual(self.invite(self.anna).status_code, 400)

    def test_accept_and_decline(self):
        self.invite(self.max, self.irina)
        res = self.client_for(self.max).post(self.url + "respond/", {"accept": True}, format="json")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(CalendarMember.objects.get(calendar=self.cal, user=self.max).status, ListStatus.OK)
        self.assertEqual(self.client_for(self.max).post(self.url + "respond/", {"accept": True}, format="json").status_code, 400)
        self.assertEqual(self.client_for(self.irina).post(self.url + "respond/", {"accept": False}, format="json").status_code, 204)
        self.assertEqual(self.client_for(self.irina).get(self.url).status_code, 404)

    def test_create_with_invitations(self):
        res = self.client_for(self.anna).post(
            self.cal_url, {"name": "Поездки", "invite_user_ids": [self.max.pk], "role": "view"}, format="json"
        )
        self.assertEqual(res.status_code, 201)
        self.assertEqual(len(res.data["members"]), 2)

    def test_role_change_kick_and_leave(self):
        shared = self.shared_calendar(self.anna, self.max, self.irina, name="Общий")
        base = f"/api/calendars/{shared.pk}/members/"
        owner = self.client_for(self.anna)
        self.assertEqual(owner.patch(f"{base}{self.max.pk}/", {"role": "view"}, format="json").status_code, 200)
        self.assertEqual(owner.patch(f"{base}{self.anna.pk}/", {"role": "view"}, format="json").status_code, 400)
        self.assertEqual(self.client_for(self.max).patch(f"{base}{self.irina.pk}/", {"role": "view"}, format="json").status_code, 403)
        self.assertEqual(self.client_for(self.max).delete(f"{base}{self.irina.pk}/").status_code, 403)
        self.assertEqual(self.client_for(self.max).delete(f"{base}{self.max.pk}/").status_code, 204)
        self.assertEqual(owner.delete(f"{base}{self.irina.pk}/").status_code, 204)
        self.assertEqual(owner.delete(f"{base}{self.anna.pk}/").status_code, 400)
