from datetime import date, timedelta

from django.utils import timezone

from tasks.models import RepeatType

from .base import TasksTestCase


class DoneAtTests(TasksTestCase):
    """Дата выполнения нужна клиенту, чтобы со следующего дня убирать задачу в блок «Выполненные»."""

    def setUp(self):
        super().setUp()
        self.task_list = self.make_list(self.anna)
        self.client_ = self.client_for(self.anna)
        self.url = f"/api/lists/{self.task_list.pk}/tasks/"

    def patch(self, task, body):
        return self.client_.patch(f"/api/tasks/{task.pk}/", body, format="json")

    def test_done_sets_server_time_in_utc_and_undo_clears(self):
        task = self.make_task(self.task_list)
        before = timezone.now()
        res = self.patch(task, {"done": True})
        task.refresh_from_db()
        self.assertTrue(before <= task.done_at <= timezone.now())
        self.assertEqual(res.data["done_at"], task.done_at.isoformat())
        self.assertTrue(res.data["done_at"].endswith("+00:00"))
        res = self.patch(task, {"done": False})
        task.refresh_from_db()
        self.assertIsNone(task.done_at)
        self.assertIsNone(task.done_by)
        self.assertIsNone(res.data["done_at"])

    def test_repeated_done_keeps_first_time(self):
        stamp = timezone.now() - timedelta(days=3)
        task = self.make_task(self.task_list, done=True, done_at=stamp)
        self.patch(task, {"done": True})
        task.refresh_from_db()
        self.assertEqual(task.done_at, stamp)

    def test_other_edits_keep_done_at(self):
        task = self.make_task(self.task_list)
        self.patch(task, {"done": True})
        task.refresh_from_db()
        stamp = task.done_at
        self.patch(task, {"title": "Новое"})
        task.refresh_from_db()
        self.assertEqual(task.done_at, stamp)

    def test_created_done_gets_time(self):
        res = self.client_.post(self.url, {"title": "Уже сделано", "done": True}, format="json")
        self.assertEqual(res.status_code, 201)
        self.assertIsNotNone(res.data["done_at"])

    def test_legacy_done_without_time_is_null_in_list(self):
        """Задачи, отмеченные до появления даты выполнения, приходят с null: клиент сразу сворачивает их."""
        self.make_task(self.task_list, "Старая", done=True)
        self.make_task(self.task_list, "Открытая")
        data = {t["title"]: t for t in self.client_.get(self.url).data}
        self.assertIn("done_at", data["Открытая"])
        self.assertIsNone(data["Старая"]["done_at"])
        self.assertTrue(data["Старая"]["done"])

    def test_recurring_task_has_no_done_at(self):
        start = date.today()
        task = self.make_task(self.task_list, date=start, repeat_type=RepeatType.INTERVAL, repeat_every=1)
        res = self.client_.patch(f"/api/tasks/{task.pk}/?date={start.isoformat()}", {"done": True, "occurrence": start.isoformat()}, format="json")
        self.assertEqual(res.status_code, 200, res.data)
        self.assertIsNone(res.data["done_at"])
        task.refresh_from_db()
        self.assertIsNone(task.done_at)
