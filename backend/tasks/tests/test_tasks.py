from datetime import date

from tasks.models import ListRole, Task

from .base import TasksTestCase


class TaskCrudTests(TasksTestCase):
    def setUp(self):
        super().setUp()
        self.task_list = self.shared(self.anna, self.max)
        self.viewer_list = self.shared(self.anna, self.max, role=ListRole.VIEW, name="Только смотреть")
        self.url = f"/api/lists/{self.task_list.pk}/tasks/"

    def test_create_and_list(self):
        client = self.client_for(self.max)
        res = client.post(self.url, {"title": "  Купить хлеб ", "note": "до 11:00", "date": "2026-10-16"}, format="json")
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.data["title"], "Купить хлеб")
        self.assertEqual(res.data["date"], "2026-10-16")
        self.assertFalse(res.data["done"])
        self.assertEqual([t["title"] for t in client.get(self.url).data], ["Купить хлеб"])

    def test_title_is_required(self):
        client = self.client_for(self.anna)
        self.assertEqual(client.post(self.url, {}, format="json").status_code, 400)
        self.assertEqual(client.post(self.url, {"title": "   "}, format="json").status_code, 400)
        self.assertEqual(client.post(self.url, {"title": "x" * 201}, format="json").status_code, 400)

    def test_viewer_cannot_change_tasks(self):
        task = self.make_task(self.viewer_list)
        client = self.client_for(self.max)
        self.assertEqual(client.get(f"/api/lists/{self.viewer_list.pk}/tasks/").status_code, 200)
        self.assertEqual(client.post(f"/api/lists/{self.viewer_list.pk}/tasks/", {"title": "X"}, format="json").status_code, 403)
        self.assertEqual(client.patch(f"/api/tasks/{task.pk}/", {"done": True}, format="json").status_code, 403)
        self.assertEqual(client.delete(f"/api/tasks/{task.pk}/").status_code, 403)
        task.refresh_from_db()
        self.assertFalse(task.done)

    def test_outsider_gets_404_for_task(self):
        task = self.make_task(self.task_list)
        client = self.client_for(self.irina)
        self.assertEqual(client.patch(f"/api/tasks/{task.pk}/", {"done": True}, format="json").status_code, 404)
        self.assertEqual(client.delete(f"/api/tasks/{task.pk}/").status_code, 404)
        self.assertEqual(client.get(self.url).status_code, 404)

    def test_toggle_done_records_who_and_when(self):
        task = self.make_task(self.task_list)
        client = self.client_for(self.max)
        res = client.patch(f"/api/tasks/{task.pk}/", {"done": True}, format="json")
        self.assertTrue(res.data["done"])
        self.assertIsNotNone(res.data["done_at"])
        task.refresh_from_db()
        self.assertEqual(task.done_by, self.max)
        res = client.patch(f"/api/tasks/{task.pk}/", {"done": False}, format="json")
        self.assertFalse(res.data["done"])
        self.assertIsNone(res.data["done_at"])

    def test_partial_update_keeps_other_fields(self):
        task = self.make_task(self.task_list, "Старое", note="важно", date=date(2026, 10, 20))
        res = self.client_for(self.anna).patch(f"/api/tasks/{task.pk}/", {"title": "Новое"}, format="json")
        self.assertEqual((res.data["title"], res.data["note"], res.data["date"]), ("Новое", "важно", "2026-10-20"))
        res = self.client_for(self.anna).patch(f"/api/tasks/{task.pk}/", {"date": None}, format="json")
        self.assertIsNone(res.data["date"])

    def test_assignee_must_be_a_list_member(self):
        task = self.make_task(self.task_list)
        client = self.client_for(self.anna)
        ok = client.patch(f"/api/tasks/{task.pk}/", {"assignee_id": self.max.pk}, format="json")
        self.assertEqual(ok.status_code, 200)
        self.assertEqual(ok.data["assignee_id"], self.max.pk)
        bad = client.patch(f"/api/tasks/{task.pk}/", {"assignee_id": self.irina.pk}, format="json")
        self.assertEqual(bad.status_code, 400)
        cleared = client.patch(f"/api/tasks/{task.pk}/", {"assignee_id": None}, format="json")
        self.assertIsNone(cleared.data["assignee_id"])

    def test_pending_member_cannot_be_assigned(self):
        from tasks.models import ListMember, ListStatus

        ListMember.objects.create(list=self.task_list, user=self.irina, role="edit", status=ListStatus.PENDING)
        task = self.make_task(self.task_list)
        res = self.client_for(self.anna).patch(f"/api/tasks/{task.pk}/", {"assignee_id": self.irina.pk}, format="json")
        self.assertEqual(res.status_code, 400)

    def test_delete_task(self):
        task = self.make_task(self.task_list)
        self.assertEqual(self.client_for(self.max).delete(f"/api/tasks/{task.pk}/").status_code, 204)
        self.assertFalse(Task.objects.filter(pk=task.pk).exists())

    def test_deleting_list_removes_its_tasks(self):
        task = self.make_task(self.task_list)
        self.client_for(self.anna).delete(f"/api/lists/{self.task_list.pk}/")
        self.assertFalse(Task.objects.filter(pk=task.pk).exists())


class TodayTests(TasksTestCase):
    DAY = "2026-10-15"

    def today(self, user=None, day=None, space=None):
        url = f"/api/today/?date={day or self.DAY}"
        return (self.client_for(user or self.anna)).get(url)

    def titles(self, res):
        return [t["title"] for g in res.data["groups"] for t in g["tasks"]]

    def test_task_with_own_date(self):
        task_list = self.make_list(self.anna)
        self.make_task(task_list, "Сегодня", date=date(2026, 10, 15))
        self.make_task(task_list, "Завтра", date=date(2026, 10, 16))
        self.make_task(task_list, "Без даты")
        self.assertEqual(self.titles(self.today()), ["Сегодня"])

    def test_list_scheduled_for_today_brings_all_undated_tasks(self):
        task_list = self.make_list(self.anna, sched_type="date", sched_from=date(2026, 10, 15))
        self.make_task(task_list, "Из списка")
        self.make_task(task_list, "Со своей датой", date=date(2026, 10, 20))
        self.assertEqual(self.titles(self.today()), ["Из списка"])

    def test_period_list_shows_inside_the_period_only(self):
        task_list = self.make_list(self.anna, sched_type="period", sched_from=date(2026, 10, 12), sched_to=date(2026, 10, 23))
        self.make_task(task_list, "В периоде")
        self.assertEqual(self.titles(self.today()), ["В периоде"])
        self.assertEqual(self.titles(self.today(day="2026-10-11")), [])
        self.assertEqual(self.titles(self.today(day="2026-10-23")), ["В периоде"])
        self.assertEqual(self.titles(self.today(day="2026-10-24")), [])

    def test_own_date_beats_list_schedule(self):
        task_list = self.make_list(self.anna, sched_type="period", sched_from=date(2026, 10, 12), sched_to=date(2026, 10, 23))
        self.make_task(task_list, "Перенесена", date=date(2026, 10, 30))
        self.assertEqual(self.titles(self.today()), [])

    def test_done_tasks_stay_in_the_list_for_the_day(self):
        task_list = self.make_list(self.anna)
        self.make_task(task_list, "Сделано", date=date(2026, 10, 15), done=True)
        res = self.today()
        self.assertEqual([t["done"] for t in res.data["groups"][0]["tasks"]], [True])

    def test_only_lists_i_participate_in(self):
        mine = self.make_list(self.anna, "Моё")
        theirs = self.make_list(self.max, "Чужое")
        pending = self.make_list(self.irina, "Приглашён", members=[(self.anna, "edit", "pending")])
        for task_list in (mine, theirs, pending):
            self.make_task(task_list, task_list.name, date=date(2026, 10, 15))
        self.assertEqual(self.titles(self.today()), ["Моё"])

    def test_shared_list_appears_for_every_member(self):
        shared = self.shared(self.anna, self.max)
        self.make_task(shared, "Общая", date=date(2026, 10, 15))
        self.assertEqual(self.titles(self.today(self.max)), ["Общая"])
        self.assertEqual(self.titles(self.today(self.irina)), [])

    def test_groups_are_per_list_in_creation_order(self):
        first = self.make_list(self.anna, "Первый")
        second = self.make_list(self.anna, "Второй")
        self.make_task(second, "b", date=date(2026, 10, 15))
        self.make_task(first, "a", date=date(2026, 10, 15))
        res = self.today()
        self.assertEqual([g["list"]["name"] for g in res.data["groups"]], ["Первый", "Второй"])

    def test_bad_date_is_rejected_and_default_is_server_today(self):
        self.assertEqual(self.today(day="15.10.2026").status_code, 400)
        res = self.client_for(self.anna).get(f"/api/today/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(len(res.data["date"]), 10)

    def test_a_query_count_does_not_grow_with_tasks(self):
        task_list = self.make_list(self.anna)
        for i in range(15):
            self.make_task(task_list, f"t{i}", date=date(2026, 10, 15))
        with self.assertNumQueries(2):  # обычные и повторяющиеся задачи, число запросов от их количества не зависит
            self.today()


class DeadlinesTests(TasksTestCase):
    def url(self, a="2026-10-12", b="2026-10-18", space=None):
        return f"/api/deadlines/?from={a}&to={b}"

    def test_lists_with_dates_and_periods_in_range(self):
        inside = self.make_list(self.anna, "Подарки", sched_type="date", sched_from=date(2026, 10, 17))
        period = self.make_list(self.anna, "Школа", sched_type="period", sched_from=date(2026, 10, 10), sched_to=date(2026, 10, 13))
        self.make_list(self.anna, "Позже", sched_type="period", sched_from=date(2026, 10, 19), sched_to=date(2026, 10, 30))
        self.make_list(self.anna, "Без срока")
        res = self.client_for(self.anna).get(self.url())
        self.assertEqual({row["id"] for row in res.data["lists"]}, {inside.pk, period.pk})

    def test_dated_tasks_in_range(self):
        task_list = self.make_list(self.anna)
        self.make_task(task_list, "В неделе", date=date(2026, 10, 16))
        self.make_task(task_list, "Не в неделе", date=date(2026, 10, 25))
        self.make_task(task_list, "Без даты")
        res = self.client_for(self.anna).get(self.url())
        self.assertEqual([t["title"] for t in res.data["tasks"]], ["В неделе"])
        self.assertEqual(res.data["tasks"][0]["color"], task_list.color)

    def test_only_lists_i_participate_in(self):
        theirs = self.make_list(self.max, "Чужой", sched_type="date", sched_from=date(2026, 10, 17))
        self.make_task(theirs, "Чужая", date=date(2026, 10, 16))
        pending = self.make_list(self.irina, "Приглашён", members=[(self.anna, "edit", "pending")], sched_type="date", sched_from=date(2026, 10, 17))
        self.make_task(pending, "Закрыто", date=date(2026, 10, 16))
        res = self.client_for(self.anna).get(self.url())
        self.assertEqual((res.data["lists"], res.data["tasks"]), ([], []))

    def test_validation_and_isolation(self):
        client = self.client_for(self.anna)
        self.assertEqual(client.get(self.url("15.10.2026", "18.10.2026")).status_code, 400)
        self.assertEqual(client.get(self.url("2026-10-18", "2026-10-12")).status_code, 400)
        self.assertEqual(client.get(self.url("2026-01-01", "2026-12-31")).status_code, 400)
        self.assertEqual(self.client_for(self.stranger).get(self.url()).data, {"lists": [], "tasks": []})
