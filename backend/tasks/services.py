"""Что и когда попадает на день."""
from django.db.models import Q

from .models import ListStatus, RepeatType, SchedType, Task, TaskCompletion
from .repeat import occurs_on


def _mine(user) -> dict:
    # Условия на участие в одном filter(): они относятся к одной и той же строке участника.
    return {"list__members__user": user, "list__members__status": ListStatus.OK, "list__members__archived": False}


def tasks_on_day(user, day):
    """Обычные (не повторяющиеся) задачи человека на день. Своя дата задачи важнее срока списка, без неё действует срок списка."""
    by_list_schedule = Q(date__isnull=True) & (
        Q(list__sched_type=SchedType.DATE, list__sched_from=day)
        | Q(list__sched_type=SchedType.PERIOD, list__sched_from__lte=day, list__sched_to__gte=day)
    )
    return Task.objects.filter(**_mine(user), repeat_type=RepeatType.NONE).filter(Q(date=day) | by_list_schedule)


def recurring_tasks(user, first, last):
    """Повторяющиеся задачи человека, которые могут иметь повторы в отрезке [first, last]."""
    return (
        Task.objects.filter(**_mine(user), date__lte=last)
        .exclude(repeat_type=RepeatType.NONE)
        .filter(Q(repeat_until__isnull=True) | Q(repeat_until__gte=first))
        .select_related("list")
        .distinct()
    )


def recurring_on_day(user, day) -> list[Task]:
    return [t for t in recurring_tasks(user, day, day) if occurs_on(t, day)]


def pending_count(user, day) -> int:
    """Сколько дел на день ещё не сделано: обычных и повторов."""
    plain = tasks_on_day(user, day).filter(done=False).distinct().count()
    rec = recurring_on_day(user, day)
    if not rec:
        return plain
    done = set(TaskCompletion.objects.filter(task__in=rec, date=day).values_list("task_id", flat=True))
    return plain + sum(1 for t in rec if t.pk not in done)
