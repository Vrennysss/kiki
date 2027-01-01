from datetime import date as date_type

from django.utils import timezone
from rest_framework import serializers

from core.icons import IconField
from core.models import SpaceColor

from .appearance import COVER_LAYOUTS, COVER_PRESETS, PATTERNS, TILE_SIZES
from .models import ListRole, RepeatType, SchedType, Task, TaskCompletion, TaskList
from .repeat import RepeatSerializer, is_recurring, relevant_occurrence


def parse_sched(data) -> dict:
    """Срок списка: {type: none|date|period, from, to}. Возвращает поля модели или бросает ошибку."""
    if not isinstance(data, dict):
        raise serializers.ValidationError({"sched": ["Некорректный срок"]})
    kind = data.get("type", SchedType.NONE)
    if kind not in SchedType.values:
        raise serializers.ValidationError({"sched": ["Неизвестный тип срока"]})
    date_field = serializers.DateField()
    try:
        start = date_field.run_validation(data.get("from")) if data.get("from") else None
        end = date_field.run_validation(data.get("to")) if data.get("to") else None
    except serializers.ValidationError:
        raise serializers.ValidationError({"sched": ["Дата должна быть в формате ГГГГ-ММ-ДД"]})
    if kind == SchedType.NONE:
        return {"sched_type": kind, "sched_from": None, "sched_to": None}
    if start is None:
        raise serializers.ValidationError({"sched": ["Укажите дату"]})
    if kind == SchedType.DATE:
        return {"sched_type": kind, "sched_from": start, "sched_to": None}
    if end is None or end < start:
        raise serializers.ValidationError({"sched": ["Конец периода не может быть раньше начала"]})
    return {"sched_type": kind, "sched_from": start, "sched_to": end}


class ListWriteSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=80, required=False)
    color = serializers.ChoiceField(choices=SpaceColor.choices, required=False)
    icon = IconField(required=False)
    sched = serializers.DictField(required=False)
    # Оформление плитки. Пустая строка: «без узора», «без готовой обложки», «обычный размер».
    pattern = serializers.ChoiceField(choices=PATTERNS, allow_blank=True, required=False)
    pattern_level = serializers.FloatField(min_value=0.4, max_value=1.8, required=False)
    cover_preset = serializers.ChoiceField(choices=COVER_PRESETS, allow_blank=True, required=False)
    cover_layout = serializers.ChoiceField(choices=COVER_LAYOUTS, required=False)
    cover_x = serializers.IntegerField(min_value=0, max_value=100, required=False)
    cover_y = serializers.IntegerField(min_value=0, max_value=100, required=False)
    cover_zoom = serializers.FloatField(min_value=1, max_value=2.5, required=False)
    tile_size = serializers.ChoiceField(choices=TILE_SIZES, allow_blank=True, required=False)

    def validate_name(self, value: str) -> str:
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Назовите список")
        return value


class ListCreateSerializer(ListWriteSerializer):
    name = serializers.CharField(max_length=80)
    invite_user_ids = serializers.ListField(child=serializers.IntegerField(), required=False, allow_empty=True)
    role = serializers.ChoiceField(choices=ListRole.choices, default=ListRole.EDIT)


class InviteMembersSerializer(serializers.Serializer):
    user_ids = serializers.ListField(child=serializers.IntegerField(), allow_empty=False, max_length=50)
    role = serializers.ChoiceField(choices=ListRole.choices, default=ListRole.EDIT)


class MemberRoleSerializer(serializers.Serializer):
    role = serializers.ChoiceField(choices=ListRole.choices)


class RespondSerializer(serializers.Serializer):
    accept = serializers.BooleanField()


class ArchiveSerializer(serializers.Serializer):
    archived = serializers.BooleanField(default=True)


class TaskWriteSerializer(serializers.ModelSerializer):
    title = serializers.CharField(max_length=200, required=False)
    note = serializers.CharField(max_length=200, required=False, allow_blank=True)
    assignee_id = serializers.IntegerField(required=False, allow_null=True)
    # Правило повтора (null или type none снимает его) и какой именно повтор отмечают выполненным.
    repeat = RepeatSerializer(required=False, allow_null=True)
    occurrence = serializers.DateField(required=False, write_only=True)

    class Meta:
        model = Task
        fields = ["title", "note", "done", "date", "assignee_id", "repeat", "occurrence"]

    def validate_title(self, value: str) -> str:
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Введите задачу")
        return value


def sched_payload(tl: TaskList) -> dict:
    return {
        "type": tl.sched_type,
        "from": tl.sched_from.isoformat() if tl.sched_from else None,
        "to": tl.sched_to.isoformat() if tl.sched_to else None,
    }


def member_payload(m) -> dict:
    kiki = (m.user.prefs or {}).get("kiki")
    color = kiki.get("color") if isinstance(kiki, dict) else None
    return {
        "user_id": m.user_id,
        "display_name": m.user.display_name,
        "role": m.role,
        "status": m.status,
        "color": color if isinstance(color, str) else None,
        "avatar": m.user.avatar_url,
    }


APPEARANCE_FIELDS = ("pattern", "pattern_level", "cover_preset", "cover_layout", "cover_x", "cover_y", "cover_zoom", "tile_size")


def cover_payload(tl: TaskList) -> dict | None:
    """Обложка плитки: готовая (preset) или своя (url, только для участников). Нет обложки: None."""
    if tl.cover:
        kind, preset, url = "upload", "", f"/api/lists/{tl.pk}/cover/?v={tl.cover_version}"
    elif tl.cover_preset:
        kind, preset, url = "preset", tl.cover_preset, None
    else:
        return None
    return {"kind": kind, "preset": preset, "url": url, "layout": tl.cover_layout, "x": tl.cover_x, "y": tl.cover_y, "zoom": tl.cover_zoom}


def list_payload(tl: TaskList, user) -> dict:
    """Список для карточки: участники и счётчики. Ожидает prefetch members__user и аннотации total/done."""
    members = list(tl.members.all())
    mine = next((m for m in members if m.user_id == user.id), None)
    pending = mine is not None and mine.status != "ok"
    return {
        "id": tl.pk,
        "name": tl.name,
        "color": tl.color,
        "icon": tl.icon,
        "pattern": tl.pattern,
        "pattern_level": tl.pattern_level,
        "cover": None if pending else cover_payload(tl),
        "tile_size": tl.tile_size,
        "owner_id": tl.owner_id,
        "sched": sched_payload(tl),
        "is_regular": tl.is_regular,
        "is_owner": tl.owner_id == user.id,
        "my_role": mine.role if mine else None,
        "my_status": mine.status if mine else None,
        "archived": bool(mine.archived) if mine else False,
        # Приглашённый, но не согласившийся, видит только карточку: без задач и без счётчиков.
        "total": 0 if pending else getattr(tl, "total", 0),
        "done": 0 if pending else getattr(tl, "done", 0),
        "repeating": 0 if pending else getattr(tl, "repeating", 0),
        "members": [member_payload(m) for m in members],
        "created_at": tl.created_at.isoformat(),
    }


def repeat_payload(t: Task) -> dict | None:
    if t.repeat_type == RepeatType.NONE:
        return None
    return {
        "type": t.repeat_type,
        "days": list(t.repeat_days or []),
        "every": t.repeat_every,
        "until": t.repeat_until.isoformat() if t.repeat_until else None,
    }


def task_payload(t: Task, day: date_type | None = None, done_dates: dict[int, set] | None = None) -> dict:
    """Задача для клиента. У повторяющейся done и occurrence относятся к повтору «на день»: сегодняшнему, иначе ближайшему."""
    occurrence = None
    done, done_at = t.done, t.done_at
    if is_recurring(t):
        occurrence = relevant_occurrence(t, day or timezone.localdate())
        if done_dates is None:
            done_dates = {t.pk: set(TaskCompletion.objects.filter(task=t).values_list("date", flat=True))}
        done = occurrence is not None and occurrence in done_dates.get(t.pk, set())
        done_at = None
    return {
        "id": t.pk,
        "list_id": t.list_id,
        "title": t.title,
        "note": t.note,
        "done": done,
        "done_at": done_at.isoformat() if done_at else None,
        "assignee_id": t.assignee_id,
        "date": t.date.isoformat() if t.date else None,
        "repeat": repeat_payload(t),
        "occurrence": occurrence.isoformat() if occurrence else None,
        "created_at": t.created_at.isoformat(),
    }


def tasks_payload(tasks, day: date_type | None = None) -> list[dict]:
    """Список задач одним запросом за отметками повторов."""
    tasks = list(tasks)
    day = day or timezone.localdate()
    wanted: dict[int, date_type] = {}
    for t in tasks:
        if is_recurring(t):
            occ = relevant_occurrence(t, day)
            if occ:
                wanted[t.pk] = occ
    done: dict[int, set] = {t.pk: set() for t in tasks if is_recurring(t)}
    if wanted:
        for task_id, d in TaskCompletion.objects.filter(task_id__in=wanted, date__in=set(wanted.values())).values_list("task_id", "date"):
            done[task_id].add(d)
    return [task_payload(t, day, done) for t in tasks]
