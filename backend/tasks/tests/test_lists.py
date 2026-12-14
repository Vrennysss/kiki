from tasks.models import ListMember, ListRole, ListStatus, SchedType, TaskList

from .base import TasksTestCase


class ListAccessTests(TasksTestCase):
    def test_create_personal_list(self):
        res = self.client_for(self.max).post(self.lists_url, {"name": "  Личное ", "color": "butter"}, format="json")
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.data["name"], "Личное")
        self.assertTrue(res.data["is_owner"])
        self.assertEqual(res.data["my_role"], ListRole.EDIT)
        self.assertEqual([m["user_id"] for m in res.data["members"]], [self.max.pk])
        self.assertEqual(res.data["sched"], {"type": "none", "from": None, "to": None})

    def test_newcomer_has_no_lists_and_cannot_open_foreign_ones(self):
        client = self.client_for(self.stranger)
        self.assertEqual(client.get(self.lists_url).data, [])
        self.assertEqual(client.get("/api/today/").data["groups"], [])
        theirs = self.make_list(self.anna, "Аня")
        self.assertEqual(client.get(f"/api/lists/{theirs.pk}/").status_code, 404)

    def test_create_validation(self):
        client = self.client_for(self.anna)
        self.assertEqual(client.post(self.lists_url, {"name": "  "}, format="json").status_code, 400)
        self.assertEqual(client.post(self.lists_url, {}, format="json").status_code, 400)
        self.assertEqual(client.post(self.lists_url, {"name": "X", "color": "neon"}, format="json").status_code, 400)

    def test_list_index_shows_only_my_lists(self):
        mine = self.make_list(self.anna, "Моё")
        shared = self.shared(self.max, self.anna, name="Общее")
        self.make_list(self.max, "Личное Макса")
        res = self.client_for(self.anna).get(self.lists_url)
        self.assertEqual({row["id"] for row in res.data}, {mine.pk, shared.pk})

    def test_counts(self):
        task_list = self.make_list(self.anna)
        for done in (True, True, False):
            self.make_task(task_list, done=done)
        row = self.client_for(self.anna).get(self.lists_url).data[0]
        self.assertEqual((row["total"], row["done"]), (3, 2))

    def test_other_users_list_is_404(self):
        task_list = self.make_list(self.max)
        client = self.client_for(self.anna)
        self.assertEqual(client.get(f"/api/lists/{task_list.pk}/").status_code, 404)
        self.assertEqual(client.get(f"/api/lists/{task_list.pk}/tasks/").status_code, 404)
        self.assertEqual(client.delete(f"/api/lists/{task_list.pk}/").status_code, 404)

    def test_rename_and_delete_are_owner_only(self):
        task_list = self.shared(self.anna, self.max)
        url = f"/api/lists/{task_list.pk}/"
        self.assertEqual(self.client_for(self.max).patch(url, {"name": "Взлом"}, format="json").status_code, 403)
        self.assertEqual(self.client_for(self.max).delete(url).status_code, 403)
        self.assertEqual(self.client_for(self.anna).patch(url, {"name": "Дача", "color": "mint"}, format="json").status_code, 200)
        task_list.refresh_from_db()
        self.assertEqual((task_list.name, task_list.color), ("Дача", "mint"))
        self.assertEqual(self.client_for(self.anna).delete(url).status_code, 204)
        self.assertFalse(TaskList.objects.filter(pk=task_list.pk).exists())


class InviteTests(TasksTestCase):
    def setUp(self):
        super().setUp()
        self.task_list = self.make_list(self.anna, "Дом")
        self.url = f"/api/lists/{self.task_list.pk}/"

    def invite(self, *users, role="edit", client=None):
        return (client or self.client_for(self.anna)).post(
            self.url + "members/", {"user_ids": [u.pk for u in users], "role": role}, format="json"
        )

    def test_invite_creates_pending_members(self):
        res = self.invite(self.max, self.irina, role="view")
        self.assertEqual(res.status_code, 201)
        rows = {m["user_id"]: m for m in res.data["members"]}
        self.assertEqual(rows[self.max.pk]["status"], "pending")
        self.assertEqual(rows[self.max.pk]["role"], "view")

    def test_pending_member_sees_card_but_not_tasks(self):
        self.make_task(self.task_list)
        self.invite(self.max)
        client = self.client_for(self.max)
        index = client.get(self.lists_url).data
        self.assertEqual(index[0]["my_status"], "pending")
        self.assertEqual((index[0]["total"], index[0]["done"]), (0, 0))  # счётчики скрыты
        self.assertEqual(client.get(self.url).status_code, 200)
        self.assertEqual(client.get(self.url + "tasks/").status_code, 404)

    def test_only_owner_can_invite(self):
        shared = self.shared(self.anna, self.max)
        res = self.client_for(self.max).post(
            f"/api/lists/{shared.pk}/members/", {"user_ids": [self.irina.pk]}, format="json"
        )
        self.assertEqual(res.status_code, 403)

    def test_can_invite_any_active_user_but_not_unknown_ones(self):
        self.assertEqual(self.invite(self.stranger).status_code, 201)  # общее пространство для этого не нужно
        res = self.client_for(self.anna).post(self.url + "members/", {"user_ids": [99999]}, format="json")
        self.assertEqual(res.status_code, 400)

    def test_cannot_invite_twice_or_the_owner(self):
        self.assertEqual(self.invite(self.max).status_code, 201)
        self.assertEqual(self.invite(self.max).status_code, 400)
        self.assertEqual(self.invite(self.anna).status_code, 400)

    def test_accept(self):
        self.invite(self.max)
        client = self.client_for(self.max)
        res = client.post(self.url + "respond/", {"accept": True}, format="json")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(ListMember.objects.get(list=self.task_list, user=self.max).status, ListStatus.OK)
        self.assertEqual(client.get(self.url + "tasks/").status_code, 200)

    def test_decline_removes_the_invitation(self):
        self.invite(self.max)
        res = self.client_for(self.max).post(self.url + "respond/", {"accept": False}, format="json")
        self.assertEqual(res.status_code, 204)
        self.assertEqual(self.client_for(self.max).get(self.url).status_code, 404)

    def test_respond_without_invitation_is_404(self):
        self.assertEqual(self.client_for(self.max).post(self.url + "respond/", {"accept": True}, format="json").status_code, 404)

    def test_cannot_respond_twice(self):
        self.invite(self.max)
        client = self.client_for(self.max)
        client.post(self.url + "respond/", {"accept": True}, format="json")
        self.assertEqual(client.post(self.url + "respond/", {"accept": True}, format="json").status_code, 400)

    def test_create_list_with_invitations(self):
        res = self.client_for(self.anna).post(
            self.lists_url,
            {"name": "Покупки", "invite_user_ids": [self.max.pk, self.irina.pk], "role": "view"},
            format="json",
        )
        self.assertEqual(res.status_code, 201)
        self.assertEqual(len(res.data["members"]), 3)

    def test_role_change_and_kick(self):
        self.invite(self.max)
        self.client_for(self.max).post(self.url + "respond/", {"accept": True}, format="json")
        owner = self.client_for(self.anna)
        member_url = f"{self.url}members/{self.max.pk}/"
        self.assertEqual(owner.patch(member_url, {"role": "view"}, format="json").status_code, 200)
        self.assertEqual(ListMember.objects.get(list=self.task_list, user=self.max).role, "view")
        self.assertEqual(owner.patch(f"{self.url}members/{self.anna.pk}/", {"role": "view"}, format="json").status_code, 400)
        self.assertEqual(self.client_for(self.max).patch(member_url, {"role": "edit"}, format="json").status_code, 403)
        task = self.make_task(self.task_list, assignee=self.max)
        self.assertEqual(owner.delete(member_url).status_code, 204)
        task.refresh_from_db()
        self.assertIsNone(task.assignee)
        self.assertEqual(self.client_for(self.max).get(self.url).status_code, 404)

    def test_member_can_leave_but_not_kick_others(self):
        shared = self.shared(self.anna, self.max, self.irina)
        base = f"/api/lists/{shared.pk}/members/"
        self.assertEqual(self.client_for(self.max).delete(f"{base}{self.irina.pk}/").status_code, 403)
        self.assertEqual(self.client_for(self.max).delete(f"{base}{self.max.pk}/").status_code, 204)
        self.assertEqual(self.client_for(self.anna).delete(f"{base}{self.anna.pk}/").status_code, 400)


class ScheduleTests(TasksTestCase):
    def setUp(self):
        super().setUp()
        self.task_list = self.shared(self.anna, self.max, role=ListRole.VIEW)
        self.viewer = self.client_for(self.max)
        self.url = f"/api/lists/{self.task_list.pk}/"

    def test_set_date_and_period(self):
        client = self.client_for(self.anna)
        res = client.patch(self.url, {"sched": {"type": "date", "from": "2026-10-17"}}, format="json")
        self.assertEqual(res.data["sched"], {"type": "date", "from": "2026-10-17", "to": None})
        res = client.patch(self.url, {"sched": {"type": "period", "from": "2026-10-12", "to": "2026-10-23"}}, format="json")
        self.assertEqual(res.data["sched"], {"type": "period", "from": "2026-10-12", "to": "2026-10-23"})
        res = client.patch(self.url, {"sched": {"type": "none"}}, format="json")
        self.assertEqual(res.data["sched"], {"type": "none", "from": None, "to": None})

    def test_schedule_validation(self):
        client = self.client_for(self.anna)
        bad = [
            {"type": "weird"},
            {"type": "date"},
            {"type": "date", "from": "17.10.2026"},
            {"type": "period", "from": "2026-10-20", "to": "2026-10-10"},
            {"type": "period", "from": "2026-10-20"},
        ]
        for sched in bad:
            res = client.patch(self.url, {"sched": sched}, format="json")
            self.assertEqual(res.status_code, 400, sched)
        self.task_list.refresh_from_db()
        self.assertEqual(self.task_list.sched_type, SchedType.NONE)

    def test_editor_can_schedule_viewer_cannot(self):
        self.task_list.members.filter(user=self.max).update(role=ListRole.EDIT)
        res = self.viewer.patch(self.url, {"sched": {"type": "date", "from": "2026-10-17"}}, format="json")
        self.assertEqual(res.status_code, 200)
        self.task_list.members.filter(user=self.max).update(role=ListRole.VIEW)
        res = self.viewer.patch(self.url, {"sched": {"type": "none"}}, format="json")
        self.assertEqual(res.status_code, 403)

    def test_create_list_with_schedule(self):
        res = self.client_for(self.anna).post(
            self.lists_url, {"name": "Отпуск", "sched": {"type": "period", "from": "2027-07-01", "to": "2027-07-31"}}, format="json"
        )
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.data["sched"]["type"], "period")
