from datetime import timedelta

from rest_framework import serializers

from core.icons import IconField
from core.models import SpaceColor
from tasks.models import ListRole

from .models import Event

MAX_EVENT_DAYS = 31
MAX_MENTIONS = 30


class CalendarWriteSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=80, required=False)
    color = serializers.ChoiceField(choices=SpaceColor.choices, required=False)
    icon = IconField(required=False)
    visible = serializers.BooleanField(required=False)

    def validate_name(self, value: str) -> str:
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Назовите календарь")
        return value


class CalendarCreateSerializer(CalendarWriteSerializer):
    name = serializers.CharField(max_length=80)
    invite_user_ids = serializers.ListField(child=serializers.IntegerField(), required=False, allow_empty=True)
    role = serializers.ChoiceField(choices=ListRole.choices, default=ListRole.EDIT)


class EventWriteSerializer(serializers.ModelSerializer):
    title = serializers.CharField(max_length=200, required=False)
    note = serializers.CharField(max_length=200, required=False, allow_blank=True)
    location = serializers.CharField(max_length=300, required=False, allow_blank=True)
    lat = serializers.FloatField(required=False, allow_null=True, min_value=-90, max_value=90)
    lon = serializers.FloatField(required=False, allow_null=True, min_value=-180, max_value=180)
    # Не поля модели: их разбирает представление.
    mention_ids = serializers.ListField(child=serializers.IntegerField(), required=False, allow_empty=True, max_length=MAX_MENTIONS, write_only=True)
    attachment_ids = serializers.ListField(child=serializers.IntegerField(), required=False, allow_empty=True, max_length=20, write_only=True)
    remove_attachment_ids = serializers.ListField(child=serializers.IntegerField(), required=False, allow_empty=True, max_length=20, write_only=True)

    class Meta:
        model = Event
        fields = ["title", "note", "starts_at", "ends_at", "all_day", "location", "lat", "lon", "mention_ids", "attachment_ids", "remove_attachment_ids"]

    def validate(self, attrs):
        if "location" in attrs:
            attrs["location"] = attrs["location"].strip()
        if "lat" in attrs or "lon" in attrs:
            if "lat" not in attrs or "lon" not in attrs or (attrs["lat"] is None) != (attrs["lon"] is None):
                raise serializers.ValidationError({"lat": ["Широта и долгота задаются вместе"]})
        return attrs

    def validate_title(self, value: str) -> str:
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Назовите событие")
        return value


def check_span(starts_at, ends_at) -> None:
    if ends_at <= starts_at:
        raise serializers.ValidationError({"ends_at": ["Событие должно заканчиваться позже, чем начинается"]})
    if ends_at - starts_at > timedelta(days=MAX_EVENT_DAYS):
        raise serializers.ValidationError({"ends_at": [f"Событие не может быть длиннее {MAX_EVENT_DAYS} дней"]})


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


def calendar_payload(cal, user) -> dict:
    """Ожидает prefetch members__user."""
    members = list(cal.members.all())
    mine = next((m for m in members if m.user_id == user.id), None)
    return {
        "id": cal.pk,
        "name": cal.name,
        "color": cal.color,
        "icon": cal.icon,
        "owner_id": cal.owner_id,
        "is_owner": cal.owner_id == user.id,
        "my_role": mine.role if mine else None,
        "my_status": mine.status if mine else None,
        "visible": mine.visible if mine else True,
        "members": [member_payload(m) for m in members],
        "created_at": cal.created_at.isoformat(),
    }


def attachment_payload(a) -> dict:
    return {
        "file_id": a.file_id,
        "name": a.file.name,
        "size": a.file.size,
        "mime": a.file.mime,
        "owner_id": a.file.owner_id,
        "added_by_id": a.added_by_id,
    }


def event_payload(e: Event) -> dict:
    """Ожидает prefetch mentions и attachments__file (events_queryset)."""
    return {
        "id": e.pk,
        "calendar_id": e.calendar_id,
        "title": e.title,
        "note": e.note,
        "starts_at": e.starts_at.isoformat(),
        "ends_at": e.ends_at.isoformat(),
        "all_day": e.all_day,
        "location": e.location,
        "lat": e.lat,
        "lon": e.lon,
        "mentions": [{"user_id": u.pk, "display_name": u.display_name} for u in e.mentions.all()],
        "attachments": [attachment_payload(a) for a in e.attachments.all()],
        "created_by_id": e.created_by_id,
        "created_by_name": e.created_by.display_name if e.created_by else None,
    }
