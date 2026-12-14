from datetime import date, datetime, time, timedelta, timezone
from io import StringIO
from unittest.mock import patch

from django.core.management import call_command

from calendars.models import CalendarMember
from calendars.tests.base import CalendarTestCase, utc
from reminders.models import PushDevice, ReminderPrefs, SentReminder
from reminders.services import plural, run_tick, send_digests, send_event_reminders
from tasks.models import ListRole, ListStatus, SchedType

NOW = utc(2026, 10, 15, 9, 0)  # 12:00 в Москве


class WorkerBase(CalendarTestCase):
    def setUp(self):
        super().setUp()
        patcher = patch("reminders.services.send_to_user", return_value=1)
        self.send = patcher.start()
        self.addCleanup(patcher.stop)

    def subscribe(self, user, **prefs) -> ReminderPrefs:
        PushDevice.objects.get_or_create(user=user, endpoint=f"https://fcm.googleapis.com/{user.pk}", defaults={"p256dh": "k", "auth": "a"})
        obj, _ = ReminderPrefs.objects.update_or_create(user=user, defaults=prefs)
        return obj

    def payloads(self):
        return [call.args[1] for call in self.send.call_args_list]


class EventReminderTests(WorkerBase):
    def setUp(self):
        super().setUp()
        self.cal = self.make_calendar(self.anna, "Семья")
        self.subscribe(self.anna, event_lead=15, timezone="Europe/Moscow")

    def test_sends_inside_window_with_local_time(self):
        self.make_event(self.cal, "Врач", utc(2026, 10, 15, 9, 10), utc(2026, 10, 15, 10))
        self.assertEqual(send_event_reminders(NOW), 1)
        p = self.payloads()[0]
        self.assertEqual(p["title"], "Через 10 минут: Врач")
        self.assertIn("В 12:10", p["body"])
        self.assertIn("«Семья»", p["body"])
        self.assertEqual(p["url"], "/calendar")

    def test_outside_window_and_past_are_silent(self):
        self.make_event(self.cal, "Позже", utc(2026, 10, 15, 9, 16), utc(2026, 10, 15, 10))
        self.make_event(self.cal, "Уже было", utc(2026, 10, 15, 8, 50), utc(2026, 10, 15, 9, 30))
        self.assertEqual(send_event_reminders(NOW), 0)

    def test_window_edge_is_inclusive(self):
        self.make_event(self.cal, "Ровно", utc(2026, 10, 15, 9, 15), utc(2026, 10, 15, 10))
        self.assertEqual(send_event_reminders(NOW), 1)

    def test_sent_once(self):
        self.make_event(self.cal, "Врач", utc(2026, 10, 15, 9, 10), utc(2026, 10, 15, 10))
        send_event_reminders(NOW)
        send_event_reminders(NOW + timedelta(seconds=30))
        self.assertEqual(self.send.call_count, 1)

    def test_moved_event_reminds_again(self):
        ev = self.make_event(self.cal, "Врач", utc(2026, 10, 15, 9, 10), utc(2026, 10, 15, 10))
        send_event_reminders(NOW)
        ev.starts_at = utc(2026, 10, 15, 9, 20)
        ev.ends_at = utc(2026, 10, 15, 10, 30)
        ev.save()
        send_event_reminders(NOW + timedelta(minutes=6))
        self.assertEqual(self.send.call_count, 2)

    def test_all_day_events_are_not_reminded(self):
        self.make_event(self.cal, "Праздник", utc(2026, 10, 15, 9, 10), utc(2026, 10, 16, 9, 10), all_day=True)
        self.assertEqual(send_event_reminders(NOW), 0)

    def test_lead_zero_is_off(self):
        self.subscribe(self.anna, event_lead=0)
        self.make_event(self.cal, "Врач", utc(2026, 10, 15, 9, 10), utc(2026, 10, 15, 10))
        self.assertEqual(send_event_reminders(NOW), 0)

    def test_no_device_no_reminder(self):
        PushDevice.objects.all().delete()
        self.make_event(self.cal, "Врач", utc(2026, 10, 15, 9, 10), utc(2026, 10, 15, 10))
        self.assertEqual(send_event_reminders(NOW), 0)

    def test_shared_calendar_reminds_every_member_with_device(self):
        shared = self.shared_calendar(self.anna, self.max, name="Общий")
        self.subscribe(self.max, event_lead=30, timezone="Asia/Yekaterinburg")
        self.make_event(shared, "Ужин", utc(2026, 10, 15, 9, 25), utc(2026, 10, 15, 10))
        # Ане за 15 минут рано, Максу за 30 в самый раз
        self.assertEqual(send_event_reminders(NOW), 1)
        self.assertIn("В 14:25", self.payloads()[0]["body"])  # Екатеринбург, UTC+5

    def test_pending_member_and_stranger_get_nothing(self):
        cal = self.make_calendar(self.anna, "Тайный", members=[(self.max, ListRole.EDIT, ListStatus.PENDING)])
        self.subscribe(self.max)
        self.subscribe(self.stranger)
        self.make_event(cal, "Сюрприз", utc(2026, 10, 15, 9, 10), utc(2026, 10, 15, 10))
        send_event_reminders(NOW)
        self.assertEqual(self.send.call_count, 1)  # только Ане
        self.assertEqual(self.send.call_args.args[0], self.anna)

    def test_hidden_calendar_is_silent(self):
        CalendarMember.objects.filter(calendar=self.cal, user=self.anna).update(visible=False)
        self.make_event(self.cal, "Врач", utc(2026, 10, 15, 9, 10), utc(2026, 10, 15, 10))
        self.assertEqual(send_event_reminders(NOW), 0)

    def test_one_minute_wording(self):
        self.make_event(self.cal, "Скоро", NOW + timedelta(seconds=20), NOW + timedelta(hours=1))
        send_event_reminders(NOW)
        self.assertEqual(self.payloads()[0]["title"], "Через 1 минуту: Скоро")


class DigestTests(WorkerBase):
    """Москва, UTC+3: сводка в 08:00 по Москве это 05:00 UTC."""

    def setUp(self):
        super().setUp()
        self.cal = self.make_calendar(self.anna, "Семья")
        self.subscribe(self.anna, digest_on=True, digest_time=time(8, 0), timezone="Europe/Moscow", event_lead=0)
        self.day = date(2026, 10, 15)
        self.list = self.make_list(self.anna, "Дом")

    def morning(self, minutes=0):
        return utc(2026, 10, 15, 5, 0) + timedelta(minutes=minutes)

    def test_not_before_time(self):
        self.make_task(self.list, "Купить хлеб", date=self.day)
        self.assertEqual(send_digests(self.morning(-1)), 0)

    def test_sends_with_events_and_tasks(self):
        self.make_task(self.list, "Купить хлеб", date=self.day)
        self.make_task(self.list, "Позвонить", date=self.day)
        self.make_task(self.list, "Сделано", date=self.day, done=True)
        self.make_task(self.list, "Завтра", date=self.day + timedelta(days=1))
        self.make_event(self.cal, "Врач", utc(2026, 10, 15, 7, 30), utc(2026, 10, 15, 8, 30))
        self.make_event(self.cal, "Вчера", utc(2026, 10, 14, 7, 30), utc(2026, 10, 14, 8, 30))
        self.assertEqual(send_digests(self.morning(5)), 1)
        p = self.payloads()[0]
        self.assertEqual(p["body"], "1 событие, первое: 10:30 Врач. 2 дела")
        self.assertEqual(p["url"], "/")

    def test_list_schedule_counts_and_own_date_wins(self):
        period = self.make_list(self.anna, "Отпуск", sched_type=SchedType.PERIOD, sched_from=date(2026, 10, 14), sched_to=date(2026, 10, 20))
        self.make_task(period, "Без даты")
        self.make_task(period, "Своя дата позже", date=date(2026, 10, 18))
        self.send_and_body = send_digests(self.morning())
        self.assertEqual(self.payloads()[0]["body"], "1 дело")

    def test_all_day_event_in_digest(self):
        self.make_event(self.cal, "Праздник", utc(2026, 10, 14, 21), utc(2026, 10, 15, 21), all_day=True)
        send_digests(self.morning())
        self.assertEqual(self.payloads()[0]["body"], "1 событие, первое: весь день Праздник")

    def test_event_before_midnight_in_utc_but_today_locally(self):
        # 01:30 по Москве 15 октября это 22:30 UTC 14 октября
        self.make_event(self.cal, "Рано", utc(2026, 10, 14, 22, 30), utc(2026, 10, 14, 23, 0))
        send_digests(self.morning())
        self.assertIn("01:30 Рано", self.payloads()[0]["body"])

    def test_empty_day_sends_nothing_but_is_marked(self):
        self.assertEqual(send_digests(self.morning()), 0)
        self.send.assert_not_called()
        self.make_task(self.list, "Появилась", date=self.day)
        self.assertEqual(send_digests(self.morning(10)), 0)  # сводка за этот день уже «закрыта»

    def test_once_per_day_and_again_next_day(self):
        self.make_task(self.list, "Хлеб", date=self.day)
        send_digests(self.morning())
        send_digests(self.morning(30))
        self.assertEqual(self.send.call_count, 1)
        self.make_task(self.list, "Молоко", date=self.day + timedelta(days=1))
        send_digests(self.morning() + timedelta(days=1))
        self.assertEqual(self.send.call_count, 2)

    def test_late_digest_is_skipped(self):
        self.make_task(self.list, "Хлеб", date=self.day)
        self.assertEqual(send_digests(self.morning(60 * 4 + 1)), 0)
        self.assertEqual(send_digests(self.morning(60 * 4 - 1)), 1)

    def test_switched_off(self):
        ReminderPrefs.objects.filter(user=self.anna).update(digest_on=False)
        self.make_task(self.list, "Хлеб", date=self.day)
        self.assertEqual(send_digests(self.morning()), 0)

    def test_own_timezone_decides(self):
        ReminderPrefs.objects.filter(user=self.anna).update(timezone="Asia/Yekaterinburg")  # 08:00 это 03:00 UTC
        self.make_task(self.list, "Хлеб", date=self.day)
        self.assertEqual(send_digests(utc(2026, 10, 15, 2, 59)), 0)
        self.assertEqual(send_digests(utc(2026, 10, 15, 3, 0)), 1)

    def test_bad_timezone_falls_back_to_utc(self):
        ReminderPrefs.objects.filter(user=self.anna).update(timezone="Nowhere/City")
        self.make_task(self.list, "Хлеб", date=self.day)
        self.assertEqual(send_digests(utc(2026, 10, 15, 8, 0)), 1)

    def test_other_peoples_tasks_not_counted(self):
        other = self.make_list(self.max, "Макса")
        self.make_task(other, "Чужое", date=self.day)
        self.make_task(self.list, "Моё", date=self.day)
        send_digests(self.morning())
        self.assertEqual(self.payloads()[0]["body"], "1 дело")


class TickTests(WorkerBase):
    def test_tick_cleans_old_records(self):
        self.subscribe(self.anna)
        old = SentReminder.objects.create(user=self.anna, kind="event", ref="old")
        SentReminder.objects.filter(pk=old.pk).update(created_at=NOW - timedelta(days=8))
        fresh = SentReminder.objects.create(user=self.anna, kind="event", ref="fresh")
        run_tick(NOW)
        self.assertEqual(list(SentReminder.objects.values_list("pk", flat=True)), [fresh.pk])

    def test_command_once(self):
        out = StringIO()
        call_command("run_reminders", "--once", stdout=out)
        self.assertIn("Отправлено", out.getvalue())

    def test_worker_purges_trashed_notes_hourly_and_survives_errors(self):
        class StopLoop(BaseException):
            pass

        with (
            patch("reminders.management.commands.run_reminders.get_vapid"),
            patch("reminders.management.commands.run_reminders.run_tick") as tick,
            patch("reminders.management.commands.run_reminders.purge_trashed_notes", return_value=2) as purge,
            patch("reminders.management.commands.run_reminders.time.monotonic", side_effect=[100.0, 150.0, 3700.0]),
            patch("reminders.management.commands.run_reminders.time.sleep", side_effect=[None, None, StopLoop]),
        ):
            with self.assertRaises(StopLoop):
                call_command("run_reminders", interval=30)
            self.assertEqual(tick.call_count, 3)
            self.assertEqual(purge.call_count, 2)  # на 100.0 и 3700.0; на 150.0 пропущено

        with (
            patch("reminders.management.commands.run_reminders.get_vapid"),
            patch("reminders.management.commands.run_reminders.run_tick") as tick,
            patch("reminders.management.commands.run_reminders.purge_trashed_notes", side_effect=RuntimeError("db down")) as purge,
            patch("reminders.management.commands.run_reminders.time.monotonic", return_value=10.0),
            patch("reminders.management.commands.run_reminders.time.sleep", side_effect=[None, StopLoop]),
        ):
            with self.assertRaises(StopLoop):
                call_command("run_reminders", interval=30)
            self.assertEqual(tick.call_count, 2)
            self.assertEqual(purge.call_count, 1)

    def test_plural(self):
        self.assertEqual(
            [plural(n, "дело", "дела", "дел") for n in (1, 2, 5, 11, 12, 21, 22, 25)],
            ["1 дело", "2 дела", "5 дел", "11 дел", "12 дел", "21 дело", "22 дела", "25 дел"],
        )
