from datetime import datetime, timezone

from calendars.models import Calendar, CalendarMember, Event
from tasks.models import ListRole, ListStatus
from tasks.tests.base import TasksTestCase


def utc(y, m, d, h=0, minute=0):
    return datetime(y, m, d, h, minute, tzinfo=timezone.utc)


class CalendarTestCase(TasksTestCase):
    """Те же люди, что и в тестах списков: Аня (владелец), Макс и Ирина (участники), Катя (гость), Чужой."""

    def setUp(self):
        super().setUp()
        self.cal_url = f"/api/calendars/"

    def make_calendar(self, owner, name="Семья", *, space=None, members=(), **kwargs) -> Calendar:
        calendar = Calendar.objects.create(space=space or self.space, owner=owner, name=name, **kwargs)
        CalendarMember.objects.create(calendar=calendar, user=owner, role=ListRole.EDIT, status=ListStatus.OK)
        for user, role, st in members:
            CalendarMember.objects.create(calendar=calendar, user=user, role=role, status=st)
        return calendar

    def shared_calendar(self, owner, *others, role=ListRole.EDIT, **kwargs) -> Calendar:
        return self.make_calendar(owner, members=[(u, role, ListStatus.OK) for u in others], **kwargs)

    def make_event(self, calendar, title="Событие", start=None, end=None, **kwargs) -> Event:
        start = start or utc(2026, 10, 15, 10)
        return Event.objects.create(calendar=calendar, title=title, starts_at=start, ends_at=end or utc(2026, 10, 15, 11), **kwargs)
