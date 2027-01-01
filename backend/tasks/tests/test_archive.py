from datetime import date

from tasks.models import ListRole, ListStatus, SchedType

from .base import TasksTestCase


class ListArchiveTests(TasksTestCase):
    def test_owner_and_member_archive_independently(self):
        tl = self.shared(self.anna, self.max, role=ListRole.VIEW, name="Ремонт")
        url = f"/api/lists/{tl.pk}/archive/"

        # Анна архивирует для себя
        res = self.client_for(self.anna).post(url, {"archived": True}, format="json")
        self.assertEqual(res.status_code, 200)
        self.assertTrue(res.data["archived"])

        # У Макса список не в архиве
        max_row = self.client_for(self.max).get(f"/api/lists/{tl.pk}/").data
        self.assertFalse(max_row["archived"])

        # Макс (даже с ролью view) может убрать в свой архив
        res_max = self.client_for(self.max).post(url, {"archived": True}, format="json")
        self.assertEqual(res_max.status_code, 200)
        self.assertTrue(res_max.data["archived"])

        # Анна возвращает из архива
        res_back = self.client_for(self.anna).post(url, {"archived": False}, format="json")
        self.assertEqual(res_back.status_code, 200)
        self.assertFalse(res_back.data["archived"])
        self.assertTrue(self.client_for(self.max).get(f"/api/lists/{tl.pk}/").data["archived"])

    def test_stranger_and_pending_cannot_archive(self):
        tl = self.make_list(self.anna, name="Секрет", members=[(self.max, ListRole.EDIT, ListStatus.PENDING)])
        url = f"/api/lists/{tl.pk}/archive/"
        self.assertEqual(self.client_for(self.stranger).post(url, {"archived": True}, format="json").status_code, 404)
        self.assertEqual(self.client_for(self.max).post(url, {"archived": True}, format="json").status_code, 404)

    def test_regular_list_cannot_be_archived(self):
        reg = self.client_for(self.anna).get("/api/lists/regular/").data
        res = self.client_for(self.anna).post(f"/api/lists/{reg['id']}/archive/", {"archived": True}, format="json")
        self.assertEqual(res.status_code, 400)

    def test_archived_list_hidden_from_today_and_deadlines(self):
        day = date(2027, 1, 15)
        tl = self.shared(self.anna, self.max, name="Поездка")
        tl.sched_type = SchedType.DATE
        tl.sched_from = day
        tl.save()
        self.make_task(tl, title="Собрать чемодан", date=day)

        # До архивации задача видна обоим
        self.assertEqual(len(self.client_for(self.anna).get(f"/api/today/?date={day.isoformat()}").data["groups"]), 1)
        dl_before = self.client_for(self.anna).get(f"/api/deadlines/?from={day.isoformat()}&to={day.isoformat()}").data
        self.assertEqual(len(dl_before["lists"]), 1)
        self.assertEqual(len(dl_before["tasks"]), 1)

        # Анна архивирует — у неё пропадает из Сегодня и Дедлайнов, у Макса остаётся
        self.client_for(self.anna).post(f"/api/lists/{tl.pk}/archive/", {"archived": True}, format="json")
        self.assertEqual(len(self.client_for(self.anna).get(f"/api/today/?date={day.isoformat()}").data["groups"]), 0)
        dl_after = self.client_for(self.anna).get(f"/api/deadlines/?from={day.isoformat()}&to={day.isoformat()}").data
        self.assertEqual(len(dl_after["lists"]), 0)
        self.assertEqual(len(dl_after["tasks"]), 0)
        self.assertEqual(len(self.client_for(self.max).get(f"/api/today/?date={day.isoformat()}").data["groups"]), 1)
