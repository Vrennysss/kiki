from tasks.models import Task, TaskCompletion, TaskList

from .base import TasksTestCase

WEEKLY = {"type": "weekly", "days": [0, 2], "every": 1, "until": None}


class RegularListTests(TasksTestCase):
    def test_created_once_per_user(self):
        client = self.client_for(self.max)
        first = client.get("/api/lists/regular/")
        second = client.get("/api/lists/regular/")
        self.assertEqual(first.status_code, 200)
        self.assertTrue(first.data["is_regular"])
        self.assertEqual(first.data["id"], second.data["id"])
        self.assertEqual(TaskList.objects.filter(owner=self.max, is_regular=True).count(), 1)
        self.assertNotEqual(self.client_for(self.anna).get("/api/lists/regular/").data["id"], first.data["id"])

    def test_regular_list_appears_in_lists_and_flags_others(self):
        client = self.client_for(self.max)
        regular = client.get("/api/lists/regular/").data
        plain = self.make_list(self.max, "Дом")
        rows = {r["id"]: r for r in client.get(self.lists_url).data}
        self.assertTrue(rows[regular["id"]]["is_regular"])
        self.assertFalse(rows[plain.pk]["is_regular"])

    def test_recurring_task_created_in_regular_list(self):
        client = self.client_for(self.max)
        list_id = client.get("/api/lists/regular/").data["id"]
        res = client.post(f"/api/lists/{list_id}/tasks/", {"title": "Зарядка", "repeat": WEEKLY, "date": "2026-12-07"}, format="json")
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.data["repeat"]["type"], "weekly")
        self.assertEqual(Task.objects.get(pk=res.data["id"]).list_id, list_id)

    def test_cannot_delete_regular_list(self):
        client = self.client_for(self.max)
        list_id = client.get("/api/lists/regular/").data["id"]
        self.assertEqual(client.delete(f"/api/lists/{list_id}/").status_code, 400)
        self.assertTrue(TaskList.objects.filter(pk=list_id).exists())

    def test_delete_recurring_task_with_completions(self):
        client = self.client_for(self.max)
        list_id = client.get("/api/lists/regular/").data["id"]
        task = client.post(f"/api/lists/{list_id}/tasks/", {"title": "Зарядка", "repeat": WEEKLY, "date": "2026-12-07"}, format="json").data
        done = client.patch(f"/api/tasks/{task['id']}/?date=2026-12-07", {"done": True, "occurrence": "2026-12-07"}, format="json")
        self.assertEqual(done.status_code, 200)
        self.assertEqual(TaskCompletion.objects.filter(task_id=task["id"]).count(), 1)
        self.assertEqual(client.delete(f"/api/tasks/{task['id']}/").status_code, 204)
        self.assertFalse(Task.objects.filter(pk=task["id"]).exists())
        self.assertFalse(TaskCompletion.objects.filter(task_id=task["id"]).exists())
