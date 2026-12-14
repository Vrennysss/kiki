"""Исправления по аудиту задач: дата и правило повтора, отметки, список «Регулярные», доступ."""
from datetime import date

from django.db import IntegrityError, connection, transaction
from django.db.migrations.executor import MigrationExecutor
from django.test import TransactionTestCase

from core.models import Space, User
from tasks.models import ListRole, ListStatus, RepeatType, SchedType, Task, TaskCompletion, TaskList
from tasks.repeat import occurrences, occurs_on

from .base import TasksTestCase

WEEKLY_MON = {"type": "weekly", "days": [0], "every": 1, "until": None}  # понедельники


class RepeatDateTests(TasksTestCase):
    def setUp(self):
        super().setUp()
        self.task_list = self.shared(self.anna, self.max)
        self.url = f"/api/lists/{self.task_list.pk}/tasks/"
        self.a = self.client_for(self.anna)

    def make(self, repeat=WEEKLY_MON, start="2026-10-05", **extra):
        res = self.a.post(self.url, {"title": "Зарядка", "date": start, "repeat": repeat, **extra}, format="json")
        self.assertEqual(res.status_code, 201, res.data)
        return res.data

    def patch(self, task_id, body, day="2026-10-12"):
        return self.a.patch(f"/api/tasks/{task_id}/?date={day}", body, format="json")

    # п.1
    def test_null_date_on_recurring_task_is_rejected(self):
        task = self.make()
        res = self.patch(task["id"], {"date": None})
        self.assertEqual(res.status_code, 400)
        self.assertIn("дата начала", str(res.data["date"][0]))
        self.assertEqual(Task.objects.get(pk=task["id"]).date, date(2026, 10, 5))

    def test_null_date_together_with_removing_repeat_is_allowed(self):
        task = self.make()
        res = self.patch(task["id"], {"date": None, "repeat": None})
        self.assertEqual(res.status_code, 200)
        self.assertEqual((res.data["date"], res.data["repeat"]), (None, None))

    # п.2
    def test_start_after_until_is_rejected(self):
        task = self.make({**WEEKLY_MON, "until": "2026-10-31"})
        res = self.patch(task["id"], {"date": "2026-11-02"})
        self.assertEqual(res.status_code, 400)
        self.assertEqual(str(res.data["date"][0]), "Дата начала позже конца повтора")
        self.assertEqual(Task.objects.get(pk=task["id"]).date, date(2026, 10, 5))
        self.assertEqual(self.patch(task["id"], {"date": "2026-10-31"}).status_code, 200)  # в сам день конца можно

    def test_until_before_start_rejected_on_create_and_update(self):
        res = self.a.post(self.url, {"title": "x", "date": "2026-10-10", "repeat": {**WEEKLY_MON, "until": "2026-10-01"}}, format="json")
        self.assertEqual(res.status_code, 400)
        task = self.make()
        res = self.patch(task["id"], {"repeat": {**WEEKLY_MON, "until": "2026-10-01"}})
        self.assertEqual(res.status_code, 400)
        self.assertEqual(Task.objects.get(pk=task["id"]).repeat_until, None)

    # п.5
    def test_changing_rule_drops_stale_completions(self):
        task = self.make()
        for d in ("2026-10-05", "2026-10-12", "2026-10-19"):
            self.assertEqual(self.patch(task["id"], {"done": True, "occurrence": d}, day="2026-10-20").status_code, 200)
        res = self.patch(task["id"], {"date": "2026-10-12"})  # начало сдвинули: 5 октября больше не повтор
        self.assertEqual(res.status_code, 200)
        self.assertEqual(sorted(TaskCompletion.objects.filter(task_id=task["id"]).values_list("date", flat=True)),
                         [date(2026, 10, 12), date(2026, 10, 19)])
        self.patch(task["id"], {"repeat": {"type": "weekly", "days": [0], "until": "2026-10-12"}})
        self.assertEqual(list(TaskCompletion.objects.filter(task_id=task["id"]).values_list("date", flat=True)), [date(2026, 10, 12)])
        self.patch(task["id"], {"repeat": {"type": "weekly", "days": [1]}})  # вторники: понедельничных отметок не остаётся
        self.assertFalse(TaskCompletion.objects.filter(task_id=task["id"]).exists())

    def test_title_change_keeps_completions(self):
        task = self.make()
        self.patch(task["id"], {"done": True, "occurrence": "2026-10-05"})
        self.patch(task["id"], {"title": "Утренняя зарядка", "repeat": WEEKLY_MON})  # правило то же
        self.assertEqual(TaskCompletion.objects.filter(task_id=task["id"]).count(), 1)

    def test_failed_patch_does_not_drop_completions(self):
        task = self.make()
        self.patch(task["id"], {"done": True, "occurrence": "2026-10-05"})
        # Начало сдвинуто, но отметка в том же запросе неверна: ничего не меняется, отметка цела.
        res = self.patch(task["id"], {"date": "2026-10-12", "done": True, "occurrence": "2026-10-13"})
        self.assertEqual(res.status_code, 400)
        self.assertEqual(Task.objects.get(pk=task["id"]).date, date(2026, 10, 5))
        self.assertEqual(TaskCompletion.objects.filter(task_id=task["id"]).count(), 1)

    # п.6
    def test_occurrence_window(self):
        task = self.make({"type": "interval", "every": 1})
        before = self.patch(task["id"], {"done": True, "occurrence": "2026-10-04"})
        self.assertEqual(before.status_code, 400)
        self.assertIn("400 дней", str(before.data["occurrence"][0]))
        # Окно отсчитывается от «сегодня» клиента: 12.10.2026 + 400 дней = 16.11.2027.
        self.assertEqual(self.patch(task["id"], {"done": True, "occurrence": "2027-11-16"}).status_code, 200)
        self.assertEqual(self.patch(task["id"], {"done": True, "occurrence": "2027-11-17"}).status_code, 400)
        self.assertEqual(self.patch(task["id"], {"done": True, "occurrence": "2027-11-17"}, day="2026-10-13").status_code, 200)

    # п.7
    def test_repeat_start_defaults_to_client_day(self):
        res = self.a.post(f"{self.url}?date=2030-01-07", {"title": "Без даты", "repeat": WEEKLY_MON}, format="json")
        self.assertEqual((res.status_code, res.data["date"]), (201, "2030-01-07"))
        plain = self.a.post(self.url, {"title": "Разовая"}, format="json").data
        res = self.patch(plain["id"], {"repeat": WEEKLY_MON}, day="2031-03-03")
        self.assertEqual(res.data["date"], "2031-03-03")

    def test_bad_client_day_is_rejected(self):
        self.assertEqual(self.a.get("/api/today/?date=вчера").status_code, 400)

    # повтор и срок списка в /today/
    def test_today_recurring_task_ignores_list_schedule(self):
        scheduled = self.make_list(self.anna, "Отпуск", sched_type=SchedType.PERIOD,
                                   sched_from=date(2026, 10, 10), sched_to=date(2026, 10, 20))
        self.make_task(scheduled, "Разовая")
        self.make_task(scheduled, "По понедельникам", date=date(2026, 10, 1), repeat_type=RepeatType.WEEKLY, repeat_days=[0])

        def titles(day):
            res = self.a.get(f"/api/today/?date={day}")
            return sorted(t["title"] for g in res.data["groups"] for t in g["tasks"] if g["list"]["id"] == scheduled.pk)

        self.assertEqual(titles("2026-10-12"), ["По понедельникам", "Разовая"])  # понедельник в сроке списка
        self.assertEqual(titles("2026-10-13"), ["Разовая"])  # вторник: повтора нет, хотя список в сроке
        self.assertEqual(titles("2026-10-05"), ["По понедельникам"])  # понедельник до срока списка


class MonthlyEdgeTests(TasksTestCase):
    def rule(self, days, start=date(2028, 1, 1)):
        return Task(title="x", date=start, repeat_type=RepeatType.MONTHLY, repeat_days=days)

    def test_31st_in_leap_february(self):
        t = self.rule([31])
        self.assertEqual(occurrences(t, date(2028, 2, 1), date(2028, 3, 31)), [date(2028, 2, 29), date(2028, 3, 31)])
        self.assertFalse(occurs_on(t, date(2028, 2, 28)))

    def test_last_day_with_numbers_no_duplicates(self):
        t = self.rule([-1, 15, 31])
        self.assertEqual(occurrences(t, date(2028, 2, 1), date(2028, 2, 29)), [date(2028, 2, 15), date(2028, 2, 29)])
        self.assertEqual(occurrences(t, date(2027, 2, 1), date(2027, 2, 28)), [])  # раньше начала
        t = self.rule([-1, 30], start=date(2027, 1, 1))
        self.assertEqual(occurrences(t, date(2027, 2, 1), date(2027, 2, 28)), [date(2027, 2, 28)])


class AccessTests(TasksTestCase):
    def setUp(self):
        super().setUp()
        self.task_list = self.make_list(self.anna, members=[(self.max, ListRole.EDIT, ListStatus.PENDING)])
        self.task = self.make_task(self.task_list, "Купить хлеб")

    def test_pending_member_cannot_patch_or_delete_task(self):
        client = self.client_for(self.max)
        self.assertEqual(client.patch(f"/api/tasks/{self.task.pk}/", {"title": "Взлом"}, format="json").status_code, 404)
        self.assertEqual(client.delete(f"/api/tasks/{self.task.pk}/").status_code, 404)
        self.assertEqual(Task.objects.get(pk=self.task.pk).title, "Купить хлеб")

    def test_assignee_from_another_list_is_rejected(self):
        other = self.shared(self.anna, self.irina, name="Дача")
        res = self.client_for(self.anna).patch(f"/api/tasks/{self.task.pk}/", {"assignee_id": self.irina.pk}, format="json")
        self.assertEqual(res.status_code, 400)
        self.assertIn("assignee_id", res.data)
        self.assertTrue(other.members.filter(user=self.irina).exists())
        # Приглашённый, но не согласившийся, исполнителем тоже быть не может.
        res = self.client_for(self.anna).patch(f"/api/tasks/{self.task.pk}/", {"assignee_id": self.max.pk}, format="json")
        self.assertEqual(res.status_code, 400)


class RegularListLockTests(TasksTestCase):
    def setUp(self):
        super().setUp()
        self.a = self.client_for(self.anna)
        self.regular = self.a.get("/api/lists/regular/").data
        self.url = f"/api/lists/{self.regular['id']}/"

    def test_cannot_invite(self):
        res = self.a.post(self.url + "members/", {"user_ids": [self.max.pk]}, format="json")
        self.assertEqual(res.status_code, 400)
        self.assertEqual(TaskList.objects.get(pk=self.regular["id"]).members.count(), 1)

    def test_cannot_edit(self):
        for body in ({"name": "Мои"}, {"color": "mint"}, {"icon": ""}, {"sched": {"type": "date", "from": "2026-10-01"}}):
            res = self.a.patch(self.url, body, format="json")
            self.assertEqual(res.status_code, 400, body)
        tl = TaskList.objects.get(pk=self.regular["id"])
        self.assertEqual((tl.name, tl.sched_type), ("Регулярные", SchedType.NONE))

    def test_cannot_delete(self):
        self.assertEqual(self.a.delete(self.url).status_code, 400)

    def test_created_list_is_never_regular(self):
        res = self.a.post("/api/lists/", {"name": "Свой", "is_regular": True, "invite_user_ids": [self.max.pk]}, format="json")
        self.assertEqual(res.status_code, 201)
        self.assertFalse(res.data["is_regular"])

    def test_database_allows_one_regular_list_per_owner(self):
        with self.assertRaises(IntegrityError), transaction.atomic():
            TaskList.objects.create(space=self.space, owner=self.anna, name="Ещё", is_regular=True)
        TaskList.objects.create(space=self.space, owner=self.anna, name="Обычный")  # обычных сколько угодно

    def test_get_regular_recovers_from_race(self):
        # Второй запрос не видит списка, создаёт его и упирается в ограничение: отдаём тот, что уже есть.
        from unittest import mock

        real_filter = TaskList.objects.filter

        class Empty:
            def first(self):
                return None

        with mock.patch.object(TaskList.objects, "filter", side_effect=lambda *a, **kw: Empty() if kw.get("is_regular") else real_filter(*a, **kw)) as patched:
            res = self.client_for(self.anna).get("/api/lists/regular/")
        self.assertTrue(patched.called)
        self.assertEqual((res.status_code, res.data["id"]), (200, self.regular["id"]))
        self.assertEqual(TaskList.objects.filter(owner=self.anna, is_regular=True).count(), 1)


class MergeRegularListsMigrationTests(TransactionTestCase):
    """Миграции 0005–0006 на настоящих данных: откатываемся до 0004, заводим дубли, накатываем снова."""

    before = [("tasks", "0004_tasklist_is_regular")]
    after = [("tasks", "0006_regular_list_unique")]

    def migrate(self, target):
        executor = MigrationExecutor(connection)
        executor.loader.build_graph()
        executor.migrate(target)
        return executor.loader.project_state(target).apps

    def tearDown(self):
        executor = MigrationExecutor(connection)
        executor.loader.build_graph()
        leaves = [n for n in executor.loader.graph.leaf_nodes() if n[0] == "tasks"]
        if leaves:
            executor.migrate(leaves)
        super().tearDown()

    def test_merges_duplicates_into_oldest_and_adds_constraint(self):
        old = self.migrate(self.before)
        # Пространство и людей заводим текущими моделями: core не откатывали, историческое состояние у него неполное.
        TaskList_, Task_ = old.get_model("tasks", "TaskList"), old.get_model("tasks", "Task")
        Member, Completion = old.get_model("tasks", "ListMember"), old.get_model("tasks", "TaskCompletion")
        anna = User.objects.create_user(email="anna@example.com", password="x-42-correct", display_name="Аня")
        max_ = User.objects.create_user(email="max@example.com", password="x-42-correct", display_name="Макс")
        space = Space.objects.create(name="Семья", created_by=anna)

        def make(owner, regular=True, name="Регулярные"):
            tl = TaskList_.objects.create(space_id=space.pk, owner_id=owner.pk, name=name, is_regular=regular)
            Member.objects.create(list=tl, user_id=owner.pk, role="edit", status="ok")
            return tl

        first, second, third, other, plain = make(anna), make(anna), make(anna), make(max_), make(anna, False, "Дом")
        t1 = Task_.objects.create(list=first, title="a")
        t2 = Task_.objects.create(list=second, title="b", date=date(2026, 10, 5), repeat_type="weekly", repeat_days=[0])
        Completion.objects.create(task=t2, date=date(2026, 10, 5))
        t3 = Task_.objects.create(list=plain, title="c")

        after_apps = self.migrate(self.after)
        TaskListAfter = after_apps.get_model("tasks", "TaskList")
        TaskAfter = after_apps.get_model("tasks", "Task")
        CompletionAfter = after_apps.get_model("tasks", "TaskCompletion")

        self.assertEqual(list(TaskListAfter.objects.filter(owner_id=anna.pk, is_regular=True).values_list("pk", flat=True)), [first.pk])
        self.assertFalse(TaskListAfter.objects.filter(pk__in=[second.pk, third.pk]).exists())
        self.assertEqual(set(TaskAfter.objects.filter(list_id=first.pk).values_list("pk", flat=True)), {t1.pk, t2.pk})
        self.assertEqual(CompletionAfter.objects.filter(task_id=t2.pk).count(), 1)  # отметки едут вместе с задачей
        self.assertEqual(TaskAfter.objects.get(pk=t3.pk).list_id, plain.pk)
        self.assertTrue(TaskListAfter.objects.filter(pk=other.pk, is_regular=True).exists())
        with self.assertRaises(IntegrityError), transaction.atomic():
            TaskListAfter.objects.create(space_id=space.pk, owner_id=anna.pk, name="Ещё", is_regular=True)

        self.migrate(self.before)  # обратно: ограничение снимается, слияние не откатывается
        self.migrate(self.after)
