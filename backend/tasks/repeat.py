"""Повторяющиеся задачи: правила и расчёт дат.

Правило хранится в самой задаче. Дата задачи (date) для повторяющейся это начало: раньше неё повторов нет.
  weekly:   по дням недели, repeat_days = [0..6], 0 это понедельник;
  monthly:  по числам месяца, repeat_days = [1..31] и -1 («последний день»); число, которого в месяце нет (31 в апреле), падает на последний день;
  interval: каждые repeat_every дней, считая от даты начала.
repeat_until (необязательно) последний день повторов включительно.
Выполненность хранится по датам (TaskCompletion), поэтому один повтор можно отметить, не трогая остальные.
"""
import calendar
from datetime import date, timedelta

from rest_framework import serializers

from .models import RepeatType, Task

MAX_SEARCH_DAYS = 800  # дальше этого ближайший повтор не ищем
MAX_EVERY = 365


def is_recurring(task: Task) -> bool:
    return task.repeat_type != RepeatType.NONE and task.date is not None


def occurs_on(task: Task, day: date) -> bool:
    if not is_recurring(task) or day < task.date:
        return False
    if task.repeat_until and day > task.repeat_until:
        return False
    kind = task.repeat_type
    if kind == RepeatType.WEEKLY:
        return day.weekday() in task.repeat_days
    if kind == RepeatType.MONTHLY:
        last = calendar.monthrange(day.year, day.month)[1]
        days = set(task.repeat_days)
        return day.day in days or (-1 in days and day.day == last) or (day.day == last and any(d > last for d in days))
    if kind == RepeatType.INTERVAL:
        return (day - task.date).days % max(1, task.repeat_every) == 0
    return False


def occurrences(task: Task, first: date, last: date) -> list[date]:
    """Все повторы в отрезке [first, last] включительно."""
    if not is_recurring(task):
        return []
    start = max(first, task.date)
    stop = min(last, task.repeat_until) if task.repeat_until else last
    out, day = [], start
    while day <= stop:
        if occurs_on(task, day):
            out.append(day)
        day += timedelta(days=1)
    return out


def next_occurrence(task: Task, from_day: date, limit: int = MAX_SEARCH_DAYS) -> date | None:
    """Ближайший повтор не раньше from_day (сегодняшний тоже считается) или None, если больше не будет."""
    day = max(from_day, task.date) if task.date else from_day
    for _ in range(limit):
        if task.repeat_until and day > task.repeat_until:
            return None
        if occurs_on(task, day):
            return day
        day += timedelta(days=1)
    return None


def last_occurrence(task: Task, until_day: date, limit: int = MAX_SEARCH_DAYS) -> date | None:
    """Последний повтор не позже until_day: нужен, когда правило уже закончилось."""
    day = min(until_day, task.repeat_until) if task.repeat_until else until_day
    for _ in range(limit):
        if task.date and day < task.date:
            return None
        if occurs_on(task, day):
            return day
        day -= timedelta(days=1)
    return None


def relevant_occurrence(task: Task, day: date) -> date | None:
    """Какой повтор показывать «на день»: сегодняшний, иначе ближайший будущий, иначе последний прошедший."""
    return next_occurrence(task, day) or last_occurrence(task, day)


# ---------------------------------------------------------------- проверка правила из запроса

class RepeatSerializer(serializers.Serializer):
    type = serializers.ChoiceField(choices=[RepeatType.NONE, RepeatType.WEEKLY, RepeatType.MONTHLY, RepeatType.INTERVAL])
    days = serializers.ListField(child=serializers.IntegerField(), required=False, allow_empty=True, max_length=40)
    every = serializers.IntegerField(required=False, min_value=1, max_value=MAX_EVERY)
    until = serializers.DateField(required=False, allow_null=True)

    def validate(self, attrs):
        kind = attrs["type"]
        days = sorted(set(attrs.get("days") or []))
        if kind == RepeatType.WEEKLY:
            if not days:
                raise serializers.ValidationError({"days": ["Выберите хотя бы один день недели"]})
            if any(d < 0 or d > 6 for d in days):
                raise serializers.ValidationError({"days": ["День недели от 0 (понедельник) до 6 (воскресенье)"]})
        elif kind == RepeatType.MONTHLY:
            if not days:
                raise serializers.ValidationError({"days": ["Выберите хотя бы одно число месяца"]})
            if any(d != -1 and not 1 <= d <= 31 for d in days):
                raise serializers.ValidationError({"days": ["Число месяца от 1 до 31, а -1 это последний день"]})
        elif kind == RepeatType.INTERVAL:
            if "every" not in attrs:
                raise serializers.ValidationError({"every": ["Укажите, через сколько дней повторять"]})
            days = []
        else:
            days = []
        attrs["days"] = days
        return attrs


def apply_repeat(task: Task, rule: dict | None, default_start: date) -> None:
    """Записывает правило в задачу. rule None или type none снимает повтор. Для повторяющейся задачи дата обязательна."""
    if rule is None or rule["type"] == RepeatType.NONE:
        task.repeat_type, task.repeat_days, task.repeat_every, task.repeat_until = RepeatType.NONE, [], 1, None
        return
    task.repeat_type = rule["type"]
    task.repeat_days = rule["days"]
    task.repeat_every = rule.get("every", 1) if rule["type"] == RepeatType.INTERVAL else 1
    task.repeat_until = rule.get("until")
    if task.date is None:
        task.date = default_start
    if task.repeat_until and task.repeat_until < task.date:
        raise serializers.ValidationError({"repeat": ["Конец повтора не может быть раньше начала"]})
    task.done, task.done_at, task.done_by = False, None, None  # выполненность повторяющейся задачи хранится по датам
