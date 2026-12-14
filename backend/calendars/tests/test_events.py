from calendars.models import Event
from tasks.models import ListRole, ListStatus

from .base import CalendarTestCase, utc

WEEK = "from=2026-10-12T00:00:00Z&to=2026-10-19T00:00:00Z"


class EventTests(CalendarTestCase):
    def setUp(self):
        super().setUp()
        self.cal = self.shared_calendar(self.anna, self.max)
        self.url = f"/api/calendars/{self.cal.pk}/events/"
        self.events_url = f"/api/events/"

    def body(self, **kwargs):
        return {"title": "Стоматолог", "starts_at": "2026-10-14T10:00:00+03:00", "ends_at": "2026-10-14T11:00:00+03:00", **kwargs}

    def test_create_event(self):
        res = self.client_for(self.max).post(self.url, self.body(note="Взять карту"), format="json")
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.data["title"], "Стоматолог")
        self.assertEqual(res.data["note"], "Взять карту")
        self.assertEqual(res.data["created_by_name"], "Макс")
        self.assertFalse(res.data["all_day"])
        event = Event.objects.get(pk=res.data["id"])
        self.assertEqual(event.starts_at, utc(2026, 10, 14, 7))  # хранится в UTC

    def test_all_day_event(self):
        res = self.client_for(self.anna).post(
            self.url, self.body(all_day=True, starts_at="2026-10-17T00:00:00+03:00", ends_at="2026-10-18T00:00:00+03:00"), format="json"
        )
        self.assertEqual(res.status_code, 201)
        self.assertTrue(res.data["all_day"])

    def test_validation(self):
        client = self.client_for(self.anna)
        self.assertEqual(client.post(self.url, {}, format="json").status_code, 400)
        self.assertEqual(client.post(self.url, self.body(title="  "), format="json").status_code, 400)
        self.assertEqual(client.post(self.url, self.body(ends_at="2026-10-14T09:00:00+03:00"), format="json").status_code, 400)
        self.assertEqual(client.post(self.url, self.body(ends_at="2026-10-14T10:00:00+03:00"), format="json").status_code, 400)
        self.assertEqual(client.post(self.url, self.body(ends_at="2026-12-14T10:00:00+03:00"), format="json").status_code, 400)
        self.assertEqual(client.post(self.url, self.body(starts_at="вчера"), format="json").status_code, 400)
        self.assertEqual(client.post(self.url, {"title": "Без времени"}, format="json").status_code, 400)

    def test_viewer_cannot_change_events(self):
        calendar = self.shared_calendar(self.anna, self.max, role=ListRole.VIEW, name="Смотрим")
        event = self.make_event(calendar)
        client = self.client_for(self.max)
        self.assertEqual(client.post(f"/api/calendars/{calendar.pk}/events/", self.body(), format="json").status_code, 403)
        self.assertEqual(client.patch(f"/api/events/{event.pk}/", {"title": "X"}, format="json").status_code, 403)
        self.assertEqual(client.delete(f"/api/events/{event.pk}/").status_code, 403)

    def test_outsider_gets_404(self):
        event = self.make_event(self.cal)
        client = self.client_for(self.irina)
        self.assertEqual(client.patch(f"/api/events/{event.pk}/", {"title": "X"}, format="json").status_code, 404)
        self.assertEqual(client.delete(f"/api/events/{event.pk}/").status_code, 404)

    def test_update_and_delete(self):
        event = self.make_event(self.cal, "Старое")
        client = self.client_for(self.max)
        res = client.patch(f"/api/events/{event.pk}/", {"title": "Новое", "ends_at": "2026-10-15T12:00:00Z"}, format="json")
        self.assertEqual((res.status_code, res.data["title"]), (200, "Новое"))
        bad = client.patch(f"/api/events/{event.pk}/", {"ends_at": "2026-10-15T09:00:00Z"}, format="json")
        self.assertEqual(bad.status_code, 400)  # конец раньше начала
        self.assertEqual(client.delete(f"/api/events/{event.pk}/").status_code, 204)
        self.assertFalse(Event.objects.filter(pk=event.pk).exists())

    def test_move_between_calendars(self):
        personal = self.make_calendar(self.max, "Личный")
        readonly = self.shared_calendar(self.anna, self.max, role=ListRole.VIEW, name="Только смотреть")
        event = self.make_event(self.cal)
        client = self.client_for(self.max)
        url = f"/api/events/{event.pk}/"
        self.assertEqual(client.patch(url, {"calendar_id": personal.pk}, format="json").status_code, 200)
        event.refresh_from_db()
        self.assertEqual(event.calendar, personal)
        self.assertEqual(client.patch(url, {"calendar_id": readonly.pk}, format="json").status_code, 403)
        self.assertEqual(client.patch(url, {"calendar_id": "x"}, format="json").status_code, 400)
        self.assertEqual(client.patch(url, {"calendar_id": 99999}, format="json").status_code, 404)

    # --- чтение за период
    def test_events_in_range_and_overlap(self):
        self.make_event(self.cal, "В неделе", utc(2026, 10, 14, 10), utc(2026, 10, 14, 11))
        self.make_event(self.cal, "Раньше", utc(2026, 10, 5, 10), utc(2026, 10, 5, 11))
        self.make_event(self.cal, "Позже", utc(2026, 10, 25, 10), utc(2026, 10, 25, 11))
        self.make_event(self.cal, "С прошлой недели", utc(2026, 10, 11, 22), utc(2026, 10, 12, 2))
        self.make_event(self.cal, "Заканчивается ровно в начале", utc(2026, 10, 11, 22), utc(2026, 10, 12, 0))
        res = self.client_for(self.anna).get(f"{self.events_url}?{WEEK}")
        self.assertEqual([e["title"] for e in res.data], ["С прошлой недели", "В неделе"])

    def test_only_my_calendars_events(self):
        self.make_event(self.cal, "Общее", utc(2026, 10, 14, 10), utc(2026, 10, 14, 11))
        private = self.make_calendar(self.max, "Личное Макса")
        self.make_event(private, "Тайное", utc(2026, 10, 14, 12), utc(2026, 10, 14, 13))
        pending = self.make_calendar(self.irina, "Приглашён", members=[(self.anna, "edit", ListStatus.PENDING)])
        self.make_event(pending, "Пока закрыто", utc(2026, 10, 14, 14), utc(2026, 10, 14, 15))
        titles = [e["title"] for e in self.client_for(self.anna).get(f"{self.events_url}?{WEEK}").data]
        self.assertEqual(titles, ["Общее"])

    def test_range_validation(self):
        client = self.client_for(self.anna)
        self.assertEqual(client.get(self.events_url).status_code, 400)
        self.assertEqual(client.get(f"{self.events_url}?from=2026-10-19T00:00:00Z&to=2026-10-12T00:00:00Z").status_code, 400)
        self.assertEqual(client.get(f"{self.events_url}?from=2026-01-01T00:00:00Z&to=2026-12-31T00:00:00Z").status_code, 400)
        self.assertEqual(client.get(f"{self.events_url}?from=abc&to=def").status_code, 400)
        self.assertEqual(self.client_for(self.stranger).get(f"{self.events_url}?{WEEK}").data, [])

    def test_naive_range_is_read_in_the_server_timezone(self):
        self.make_event(self.cal, "Утро", utc(2026, 10, 14, 6), utc(2026, 10, 14, 7))
        res = self.client_for(self.anna).get(f"{self.events_url}?from=2026-10-14T00:00:00&to=2026-10-15T00:00:00")
        self.assertEqual(len(res.data), 1)

    def test_query_count_is_constant(self):
        for i in range(12):
            self.make_event(self.cal, f"e{i}", utc(2026, 10, 14, 8), utc(2026, 10, 14, 9), created_by=self.anna)
        with self.assertNumQueries(3):  # события, отмеченные и вложения
            self.client_for(self.anna).get(f"{self.events_url}?{WEEK}")
