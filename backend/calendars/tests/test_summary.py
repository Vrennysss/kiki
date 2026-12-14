from datetime import date

from calendars.models import CalendarMember

from .base import CalendarTestCase, utc

URL = "from=2026-01-01&to=2026-12-31"


class SummaryTests(CalendarTestCase):
    def setUp(self):
        super().setUp()
        self.cal = self.make_calendar(self.anna, "Мой")
        self.url = f"/api/events/summary/"
        self.a = self.client_for(self.anna)

    def days(self, query=URL, client=None):
        res = (client or self.a).get(f"{self.url}?{query}")
        self.assertEqual(res.status_code, 200, res.data)
        return res.data["days"]

    def test_counts_events_per_day(self):
        self.make_event(self.cal, "А", utc(2026, 10, 15, 10), utc(2026, 10, 15, 11))
        self.make_event(self.cal, "Б", utc(2026, 10, 15, 12), utc(2026, 10, 15, 13))
        self.make_event(self.cal, "В", utc(2026, 10, 16, 9), utc(2026, 10, 16, 10))
        self.assertEqual(
            self.days("from=2026-01-01&to=2026-12-31&tz=UTC"),
            {"2026-10-15": {"events": 2, "deadlines": 0, "calendars": [self.cal.pk]}, "2026-10-16": {"events": 1, "deadlines": 0, "calendars": [self.cal.pk]}},
        )

    def test_event_across_midnight_counts_both_days(self):
        self.make_event(self.cal, "Ночь", utc(2026, 10, 15, 21), utc(2026, 10, 16, 2))
        self.assertEqual(set(self.days("from=2026-10-01&to=2026-10-31&tz=UTC")), {"2026-10-15", "2026-10-16"})

    def test_event_ending_exactly_at_midnight_does_not_touch_next_day(self):
        self.make_event(self.cal, "До полуночи", utc(2026, 10, 15, 20), utc(2026, 10, 16, 0))
        self.assertEqual(set(self.days("from=2026-10-01&to=2026-10-31&tz=UTC")), {"2026-10-15"})

    def test_all_day_multiday_event_covers_each_day_but_not_the_end(self):
        self.make_event(self.cal, "Отпуск", utc(2026, 10, 14), utc(2026, 10, 17), all_day=True)
        self.assertEqual(set(self.days("from=2026-10-01&to=2026-10-31&tz=UTC")), {"2026-10-14", "2026-10-15", "2026-10-16"})

    def test_days_follow_the_clients_timezone(self):
        # 22:30 UTC 15 октября это 01:30 16 октября в Новосибирске (UTC+7)
        self.make_event(self.cal, "Поздно", utc(2026, 10, 15, 22, 30), utc(2026, 10, 15, 23, 0))
        self.assertEqual(set(self.days("from=2026-10-01&to=2026-10-31&tz=UTC")), {"2026-10-15"})
        self.assertEqual(set(self.days("from=2026-10-01&to=2026-10-31&tz=Asia/Novosibirsk")), {"2026-10-16"})

    def test_range_is_clipped(self):
        self.make_event(self.cal, "Давно", utc(2025, 12, 31, 10), utc(2025, 12, 31, 11))
        self.make_event(self.cal, "В срок", utc(2026, 1, 1, 10), utc(2026, 1, 1, 11))
        self.assertEqual(set(self.days("from=2026-01-01&to=2026-12-31&tz=UTC")), {"2026-01-01"})

    def test_hidden_calendar_is_not_counted(self):
        self.make_event(self.cal, "А", utc(2026, 10, 15, 10), utc(2026, 10, 15, 11))
        CalendarMember.objects.filter(calendar=self.cal, user=self.anna).update(visible=False)
        self.assertEqual(self.days(), {})

    def test_other_peoples_private_calendars_are_not_counted(self):
        other = self.make_calendar(self.max, "Макса")
        self.make_event(other, "Чужое", utc(2026, 10, 15, 10), utc(2026, 10, 15, 11))
        self.assertEqual(self.days(), {})
        shared = self.shared_calendar(self.max, self.anna, name="Общий")
        self.make_event(shared, "Общее", utc(2026, 10, 15, 10), utc(2026, 10, 15, 11))
        self.assertEqual(self.days("from=2026-01-01&to=2026-12-31&tz=UTC"), {"2026-10-15": {"events": 1, "deadlines": 0, "calendars": [shared.pk]}})

    def test_shared_event_is_counted_once(self):
        shared = self.shared_calendar(self.anna, self.max, name="Общий")
        self.make_event(shared, "Общее", utc(2026, 10, 15, 10), utc(2026, 10, 15, 11))
        self.assertEqual(self.days("from=2026-10-01&to=2026-10-31&tz=UTC")["2026-10-15"]["events"], 1)

    def test_deadlines_from_lists_and_tasks(self):
        period = self.make_list(self.anna, "Школа", sched_type="period", sched_from=date(2026, 10, 14), sched_to=date(2026, 10, 15))
        self.make_list(self.anna, "Подарки", sched_type="date", sched_from=date(2026, 10, 20))
        self.make_task(period, "x")
        free = self.make_list(self.anna, "Дом")
        self.make_task(free, "Сдать", date=date(2026, 10, 20))
        got = self.days()
        self.assertEqual(got["2026-10-14"], {"events": 0, "deadlines": 1, "calendars": []})
        self.assertEqual(got["2026-10-15"], {"events": 0, "deadlines": 1, "calendars": []})
        self.assertEqual(got["2026-10-20"], {"events": 0, "deadlines": 2, "calendars": []})

    def test_validation_and_access(self):
        for query in (
            "",
            "from=2026-10-01",
            "from=bad&to=2026-10-02",
            "from=2026-10-05&to=2026-10-01",
            "from=2026-01-01&to=2027-12-31",
            "from=2026-01-01&to=2026-02-01&tz=Mars/Base",
        ):
            self.assertEqual(self.a.get(f"{self.url}?{query}").status_code, 400, query)
        self.assertEqual(self.client_for(self.stranger).get(f"{self.url}?{URL}").data["days"], {})

    def test_full_leap_year_is_allowed(self):
        self.assertEqual(self.a.get(f"{self.url}?from=2028-01-01&to=2028-12-31").status_code, 200)

    def test_lists_calendars_that_have_events_that_day(self):
        other = self.make_calendar(self.anna, "Работа")
        self.make_event(self.cal, "А", utc(2026, 10, 15, 10), utc(2026, 10, 15, 11))
        self.make_event(self.cal, "А2", utc(2026, 10, 15, 12), utc(2026, 10, 15, 13))
        self.make_event(other, "Б", utc(2026, 10, 15, 14), utc(2026, 10, 15, 15))
        got = self.days("from=2026-10-01&to=2026-10-31&tz=UTC")
        self.assertEqual(got["2026-10-15"]["calendars"], sorted([self.cal.pk, other.pk]))
        self.assertEqual(got["2026-10-15"]["events"], 3)
