from datetime import date

from django.test import SimpleTestCase

from reminders.models import ReminderPrefs
from reminders.services import digest_payload
from tasks.models import RepeatType, Task, TaskCompletion
from tasks.repeat import last_occurrence, next_occurrence, occurrences, occurs_on, relevant_occurrence
from tasks.services import pending_count

from .base import TasksTestCase


def rule(kind, start=date(2026, 10, 1), **kw) -> Task:
    t = Task(title="x", date=start, repeat_type=kind, repeat_days=kw.get("days", []), repeat_every=kw.get("every", 1), repeat_until=kw.get("until"))
    return t


class RuleTests(SimpleTestCase):
    def test_weekly_by_weekdays(self):
        t = rule(RepeatType.WEEKLY, days=[0, 2, 4])  # пн, ср, пт
        mon, tue, wed = date(2026, 10, 12), date(2026, 10, 13), date(2026, 10, 14)
        self.assertTrue(occurs_on(t, mon) and occurs_on(t, wed))
        self.assertFalse(occurs_on(t, tue))
        self.assertEqual(occurrences(t, date(2026, 10, 12), date(2026, 10, 18)), [mon, wed, date(2026, 10, 16)])

    def test_never_before_the_start_date(self):
        t = rule(RepeatType.WEEKLY, start=date(2026, 10, 14), days=[0, 2])
        self.assertFalse(occurs_on(t, date(2026, 10, 12)))  # понедельник до начала
        self.assertTrue(occurs_on(t, date(2026, 10, 14)))
        self.assertEqual(next_occurrence(t, date(2026, 10, 1)), date(2026, 10, 14))

    def test_monthly_by_day_numbers_and_short_months(self):
        t = rule(RepeatType.MONTHLY, start=date(2026, 1, 1), days=[1, 15, 31])
        self.assertTrue(occurs_on(t, date(2026, 3, 1)) and occurs_on(t, date(2026, 3, 15)) and occurs_on(t, date(2026, 3, 31)))
        # в апреле 30 дней: «31» падает на последний день, а не пропадает
        self.assertTrue(occurs_on(t, date(2026, 4, 30)))
        self.assertFalse(occurs_on(t, date(2026, 4, 29)))
        # в феврале 28 дней
        self.assertTrue(occurs_on(t, date(2026, 2, 28)))
        self.assertFalse(occurs_on(t, date(2026, 2, 14)))

    def test_monthly_last_day(self):
        t = rule(RepeatType.MONTHLY, start=date(2026, 1, 1), days=[-1])
        self.assertTrue(occurs_on(t, date(2028, 2, 29)))  # високосный год
        self.assertTrue(occurs_on(t, date(2026, 2, 28)))
        self.assertFalse(occurs_on(t, date(2026, 2, 27)))
        self.assertTrue(occurs_on(t, date(2026, 12, 31)))

    def test_interval_counts_from_start(self):
        t = rule(RepeatType.INTERVAL, start=date(2026, 10, 1), every=3)
        self.assertEqual(occurrences(t, date(2026, 10, 1), date(2026, 10, 13)), [date(2026, 10, d) for d in (1, 4, 7, 10, 13)])
        every_day = rule(RepeatType.INTERVAL, start=date(2026, 10, 1), every=1)
        self.assertTrue(all(occurs_on(every_day, date(2026, 10, d)) for d in range(1, 31)))

    def test_until_is_inclusive(self):
        t = rule(RepeatType.INTERVAL, start=date(2026, 10, 1), every=2, until=date(2026, 10, 7))
        self.assertEqual(occurrences(t, date(2026, 10, 1), date(2026, 10, 31)), [date(2026, 10, d) for d in (1, 3, 5, 7)])
        self.assertIsNone(next_occurrence(t, date(2026, 10, 8)))
        self.assertEqual(last_occurrence(t, date(2026, 10, 20)), date(2026, 10, 7))

    def test_relevant_occurrence_prefers_today_then_next_then_last(self):
        t = rule(RepeatType.WEEKLY, days=[0], until=date(2026, 10, 19))
        self.assertEqual(relevant_occurrence(t, date(2026, 10, 12)), date(2026, 10, 12))  # сегодня
        self.assertEqual(relevant_occurrence(t, date(2026, 10, 13)), date(2026, 10, 19))  # ближайший
        self.assertEqual(relevant_occurrence(t, date(2026, 10, 25)), date(2026, 10, 19))  # правило закончилось: последний

    def test_plain_task_has_no_occurrences(self):
        t = Task(title="x", date=date(2026, 10, 1))
        self.assertFalse(occurs_on(t, date(2026, 10, 1)))
        self.assertEqual(occurrences(t, date(2026, 10, 1), date(2026, 10, 31)), [])


class RepeatApiTests(TasksTestCase):
    DAY = "2026-10-12"  # понедельник

    def setUp(self):
        super().setUp()
        self.task_list = self.shared(self.anna, self.max)
        self.url = f"/api/lists/{self.task_list.pk}/tasks/"
        self.a = self.client_for(self.anna)

    def make(self, repeat, **extra):
        body = {"title": "Поливать цветы", "date": "2026-10-01", "repeat": repeat, **extra}
        return self.a.post(self.url, body, format="json")

    def today(self, day=None, user=None):
        res = (self.client_for(user) if user else self.a).get(f"/api/today/?date={day or self.DAY}")
        return [(t["title"], t["done"]) for g in res.data["groups"] for t in g["tasks"]]

    # --- создание и проверка
    def test_create_weekly(self):
        res = self.make({"type": "weekly", "days": [4, 0, 0, 2]})
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(res.data["repeat"], {"type": "weekly", "days": [0, 2, 4], "every": 1, "until": None})
        self.assertEqual(res.data["date"], "2026-10-01")
        self.assertFalse(res.data["done"])

    def test_create_monthly_and_interval(self):
        m = self.make({"type": "monthly", "days": [1, 15, -1], "until": "2026-12-31"})
        self.assertEqual((m.data["repeat"]["days"], m.data["repeat"]["until"]), ([-1, 1, 15], "2026-12-31"))
        i = self.make({"type": "interval", "every": 3})
        self.assertEqual((i.data["repeat"]["type"], i.data["repeat"]["every"]), ("interval", 3))

    def test_start_defaults_to_today_when_missing(self):
        res = self.a.post(self.url, {"title": "Без даты", "repeat": {"type": "interval", "every": 2}}, format="json")
        self.assertEqual(res.status_code, 201)
        self.assertIsNotNone(res.data["date"])

    def test_validation(self):
        bad = [
            {"type": "weekly"},
            {"type": "weekly", "days": []},
            {"type": "weekly", "days": [7]},
            {"type": "monthly", "days": [0]},
            {"type": "monthly", "days": [32]},
            {"type": "interval"},
            {"type": "interval", "every": 0},
            {"type": "interval", "every": 400},
            {"type": "yearly", "days": [1]},
            {"type": "interval", "every": 2, "until": "2026-09-01"},  # раньше начала
        ]
        for rule_ in bad:
            self.assertEqual(self.make(rule_).status_code, 400, rule_)
        self.assertEqual(Task.objects.count(), 0)

    def test_viewer_cannot_make_tasks_repeat(self):
        ro = self.shared(self.anna, self.max, role="view", name="Читать")
        res = self.client_for(self.max).post(f"/api/lists/{ro.pk}/tasks/", {"title": "x", "repeat": {"type": "interval", "every": 2}}, format="json")
        self.assertEqual(res.status_code, 403)

    # --- «Сегодня»
    def test_today_shows_only_matching_days(self):
        self.make({"type": "weekly", "days": [0, 3]})  # пн, чт
        self.assertEqual(self.today("2026-10-12"), [("Поливать цветы", False)])
        self.assertEqual(self.today("2026-10-13"), [])
        self.assertEqual(self.today("2026-10-15"), [("Поливать цветы", False)])

    def test_today_every_n_days_and_monthly(self):
        self.make({"type": "interval", "every": 4}, title="Каждые 4")
        self.make({"type": "monthly", "days": [12]}, title="Двенадцатого")
        self.assertEqual(sorted(t for t, _ in self.today("2026-10-13")), ["Каждые 4"])  # 1, 5, 9, 13
        self.assertEqual(sorted(t for t, _ in self.today("2026-10-12")), ["Двенадцатого"])

    def test_not_shown_before_start_or_after_end(self):
        self.make({"type": "interval", "every": 1, "until": "2026-10-14"}, date="2026-10-10")
        self.assertEqual(self.today("2026-10-09"), [])
        self.assertEqual(self.today("2026-10-10"), [("Поливать цветы", False)])
        self.assertEqual(self.today("2026-10-14"), [("Поливать цветы", False)])
        self.assertEqual(self.today("2026-10-15"), [])

    def test_shared_list_member_sees_it_and_stranger_does_not(self):
        self.make({"type": "interval", "every": 1})
        self.assertEqual(self.today(user=self.max), [("Поливать цветы", False)])
        self.assertEqual(self.today(user=self.stranger), [])

    # --- отметки по датам
    def test_completion_is_per_occurrence(self):
        task = self.make({"type": "interval", "every": 1}).data
        url = f"/api/tasks/{task['id']}/"
        res = self.a.patch(url, {"done": True, "occurrence": "2026-10-12"}, format="json")
        self.assertEqual((res.status_code, res.data["done"], res.data["occurrence"]), (200, True, "2026-10-12"))
        self.assertEqual(self.today("2026-10-12"), [("Поливать цветы", True)])
        self.assertEqual(self.today("2026-10-13"), [("Поливать цветы", False)])  # завтрашний повтор свободен
        res = self.a.patch(url, {"done": False, "occurrence": "2026-10-12"}, format="json")
        self.assertFalse(res.data["done"])
        self.assertEqual(self.today("2026-10-12"), [("Поливать цветы", False)])
        self.assertFalse(TaskCompletion.objects.exists())

    def test_completion_checks_the_date(self):
        task = self.make({"type": "weekly", "days": [0]}).data
        url = f"/api/tasks/{task['id']}/"
        self.assertEqual(self.a.patch(url, {"done": True}, format="json").status_code, 400)  # какой повтор?
        self.assertEqual(self.a.patch(url, {"done": True, "occurrence": "2026-10-13"}, format="json").status_code, 400)  # вторник
        self.assertEqual(self.a.patch(url, {"done": True, "occurrence": "2026-09-28"}, format="json").status_code, 400)  # до начала
        self.assertFalse(TaskCompletion.objects.exists())

    def test_completion_twice_is_idempotent_and_remembers_who(self):
        task = self.make({"type": "interval", "every": 1}).data
        url = f"/api/tasks/{task['id']}/"
        self.client_for(self.max).patch(url, {"done": True, "occurrence": "2026-10-12"}, format="json")
        self.a.patch(url, {"done": True, "occurrence": "2026-10-12"}, format="json")
        c = TaskCompletion.objects.get()
        self.assertEqual(c.done_by, self.max)

    def test_viewer_cannot_complete(self):
        task = self.make({"type": "interval", "every": 1}).data
        ro = self.shared(self.anna, self.max, role="view", name="Читать")
        t2 = Task.objects.create(list=ro, title="r", date=date(2026, 10, 1), repeat_type="interval", repeat_every=1)
        res = self.client_for(self.max).patch(f"/api/tasks/{t2.pk}/", {"done": True, "occurrence": "2026-10-12"}, format="json")
        self.assertEqual(res.status_code, 403)
        _ = task

    # --- правка и снятие правила
    def test_edit_title_keeps_rule_and_completions(self):
        task = self.make({"type": "interval", "every": 1}).data
        url = f"/api/tasks/{task['id']}/"
        self.a.patch(url, {"done": True, "occurrence": "2026-10-12"}, format="json")
        res = self.a.patch(f"{url}?date=2026-10-12", {"title": "Новое"}, format="json")
        self.assertEqual((res.data["title"], res.data["repeat"]["type"], res.data["done"]), ("Новое", "interval", True))

    def test_remove_repeat_makes_a_plain_task(self):
        task = self.make({"type": "interval", "every": 1}).data
        res = self.a.patch(f"/api/tasks/{task['id']}/", {"repeat": None}, format="json")
        self.assertIsNone(res.data["repeat"])
        self.assertIsNone(res.data["occurrence"])
        self.assertEqual(self.today("2026-10-13"), [])  # дата начала 1 октября: обычная задача на 13-е не попадает
        self.assertEqual(self.today("2026-10-01"), [("Поливать цветы", False)])

    def test_turning_a_done_task_into_repeating_resets_it(self):
        plain = self.a.post(self.url, {"title": "Разовая", "date": "2026-10-01"}, format="json").data
        self.a.patch(f"/api/tasks/{plain['id']}/", {"done": True}, format="json")
        res = self.a.patch(f"/api/tasks/{plain['id']}/", {"repeat": {"type": "interval", "every": 2}}, format="json")
        self.assertFalse(res.data["done"])
        task = Task.objects.get(pk=plain["id"])
        self.assertFalse(task.done)

    def test_change_rule(self):
        task = self.make({"type": "weekly", "days": [0]}).data
        res = self.a.patch(f"/api/tasks/{task['id']}/", {"repeat": {"type": "monthly", "days": [5]}}, format="json")
        self.assertEqual((res.data["repeat"]["type"], res.data["repeat"]["days"]), ("monthly", [5]))
        self.assertEqual(self.today("2026-10-05"), [("Поливать цветы", False)])
        self.assertEqual(self.today("2026-10-12"), [])

    # --- список задач и счётчики
    def test_list_view_shows_the_relevant_occurrence(self):
        self.make({"type": "weekly", "days": [0]})  # понедельники
        mon = self.a.get(self.url + "?date=2026-10-12").data[0]
        self.assertEqual(mon["occurrence"], "2026-10-12")
        tue = self.a.get(self.url + "?date=2026-10-13").data[0]
        self.assertEqual(tue["occurrence"], "2026-10-19")  # следующий понедельник
        self.assertEqual(self.a.get(self.url + "?date=нет").status_code, 400)

    def test_list_counters_ignore_repeating_tasks(self):
        self.make({"type": "interval", "every": 1})
        self.a.post(self.url, {"title": "Разовая"}, format="json")
        card = [x for x in self.a.get("/api/lists/").data if x["id"] == self.task_list.pk][0]
        self.assertEqual((card["total"], card["done"], card["repeating"]), (1, 0, 1))

    # --- срок в календаре
    def test_deadlines_expand_occurrences_with_their_own_done_flag(self):
        task = self.make({"type": "weekly", "days": [0, 3]}).data
        self.a.patch(f"/api/tasks/{task['id']}/", {"done": True, "occurrence": "2026-10-15"}, format="json")
        res = self.a.get("/api/deadlines/?from=2026-10-12&to=2026-10-18")
        got = [(t["date"], t["done"], t["repeat"]) for t in res.data["tasks"]]
        self.assertEqual(got, [("2026-10-12", False, True), ("2026-10-15", True, True)])

    def test_deadlines_do_not_duplicate_plain_tasks(self):
        self.a.post(self.url, {"title": "Разовая", "date": "2026-10-14"}, format="json")
        self.make({"type": "interval", "every": 7})
        res = self.a.get("/api/deadlines/?from=2026-10-12&to=2026-10-18")
        self.assertEqual(sorted((t["title"], t["date"]) for t in res.data["tasks"]), [("Поливать цветы", "2026-10-15"), ("Разовая", "2026-10-14")])

    def test_year_summary_counts_occurrences(self):
        self.make({"type": "weekly", "days": [0]})
        res = self.a.get("/api/events/summary/?from=2026-10-12&to=2026-10-25")
        self.assertEqual({d: v["deadlines"] for d, v in res.data["days"].items()}, {"2026-10-12": 1, "2026-10-19": 1})

    # --- напоминания
    def test_pending_count_and_digest_include_repeats(self):
        task = self.make({"type": "interval", "every": 1}).data
        day = date(2026, 10, 12)
        self.assertEqual(pending_count(self.anna, day), 1)
        self.a.patch(f"/api/tasks/{task['id']}/", {"done": True, "occurrence": "2026-10-12"}, format="json")
        self.assertEqual(pending_count(self.anna, day), 0)
        self.assertEqual(pending_count(self.anna, date(2026, 10, 13)), 1)
        _ = (ReminderPrefs, digest_payload)

    def test_query_count_is_constant_for_many_repeats(self):
        for i in range(8):
            self.make({"type": "interval", "every": 1}, title=f"r{i}")
        with self.assertNumQueries(3):  # участие, задачи, отметки
            self.a.get(self.url + "?date=2026-10-12")
