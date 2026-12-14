"""Сводка по дням для вида «Год»: сколько событий и сроков в каждом дне периода."""
from collections import Counter
from datetime import date as date_type, datetime, time as time_type, timedelta
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from django.db.models import Q
from django.utils import timezone
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from tasks.models import ListStatus, RepeatType, SchedType, Task, TaskList
from tasks.repeat import occurrences
from tasks.services import recurring_tasks

from .models import Event

MAX_SUMMARY_DAYS = 370


class SummaryView(APIView):
    """Считает только календари, которые человек не скрыл. Дни считаются в часовом поясе клиента (параметр tz)."""

    def get(self, request):
        try:
            first = date_type.fromisoformat(request.query_params.get("from", ""))
            last = date_type.fromisoformat(request.query_params.get("to", ""))
        except ValueError:
            raise ValidationError({"detail": "Укажите from и to в формате ГГГГ-ММ-ДД"})
        if last < first or (last - first).days >= MAX_SUMMARY_DAYS:
            raise ValidationError({"detail": f"Период должен быть от 1 до {MAX_SUMMARY_DAYS} дней"})
        try:
            zone = ZoneInfo(request.query_params.get("tz") or timezone.get_current_timezone_name())
        except (ZoneInfoNotFoundError, ValueError, OSError):
            raise ValidationError({"tz": ["Неизвестный часовой пояс"]})

        start = datetime.combine(first, time_type.min, tzinfo=zone)
        end = datetime.combine(last + timedelta(days=1), time_type.min, tzinfo=zone)
        events = (
            Event.objects.filter(
                calendar__members__user=request.user,
                calendar__members__status=ListStatus.OK,
                calendar__members__visible=True,
                starts_at__lt=end,
                ends_at__gt=start,
            )
            .values_list("pk", "calendar_id", "starts_at", "ends_at")
            .distinct()
        )
        counts: dict[str, Counter] = {}
        calendars: dict[str, set[int]] = {}

        def add(day: date_type, kind: str, calendar_id: int | None = None) -> None:
            if first <= day <= last:
                counts.setdefault(day.isoformat(), Counter())[kind] += 1
                if calendar_id is not None:
                    calendars.setdefault(day.isoformat(), set()).add(calendar_id)

        for _, calendar_id, starts_at, ends_at in events:
            day = starts_at.astimezone(zone).date()
            final = (ends_at.astimezone(zone) - timedelta(microseconds=1)).date()  # конец не включается
            while day <= final:
                add(day, "events", calendar_id)
                day += timedelta(days=1)

        mine = {"members__user": request.user, "members__status": ListStatus.OK}
        lists = TaskList.objects.filter(**mine).filter(
            Q(sched_type=SchedType.DATE, sched_from__gte=first, sched_from__lte=last)
            | Q(sched_type=SchedType.PERIOD, sched_from__lte=last, sched_to__gte=first)
        )
        for tl in lists:
            day = tl.sched_from
            stop = tl.sched_to if tl.sched_type == SchedType.PERIOD else tl.sched_from
            while day <= stop:
                add(day, "deadlines")
                day += timedelta(days=1)
        dated = Task.objects.filter(
            list__members__user=request.user,
            list__members__status=ListStatus.OK,
            repeat_type=RepeatType.NONE,
            date__gte=first,
            date__lte=last,
        ).values_list("date", flat=True)
        for day in dated:
            add(day, "deadlines")
        for task in recurring_tasks(request.user, first, last):
            for day in occurrences(task, first, last):
                add(day, "deadlines")
        # calendars: в каких календарях есть события в этот день, по ним год рисует значки
        days = {d: {"events": c["events"], "deadlines": c["deadlines"], "calendars": sorted(calendars.get(d, ()))} for d, c in sorted(counts.items())}
        return Response({"days": days})
