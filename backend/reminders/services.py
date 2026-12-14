"""Что и когда напоминать. Воркер зовёт run_tick раз в полминуты."""
import logging
import math
from datetime import datetime, timedelta, timezone as dt_timezone
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from django.utils import timezone

from calendars.models import Event
from tasks.models import ListStatus
from tasks.services import pending_count

from .models import ReminderPrefs, SentReminder
from .push import send_to_user

log = logging.getLogger(__name__)

# Сводку, пропущенную из-за простоя воркера, после этого окна уже не шлём: утренняя сводка вечером бессмысленна.
DIGEST_GRACE = timedelta(hours=4)
KEEP_SENT_DAYS = 7


def plural(n: int, one: str, few: str, many: str) -> str:
    n10, n100 = n % 10, n % 100
    word = one if n10 == 1 and n100 != 11 else few if 2 <= n10 <= 4 and not 12 <= n100 <= 14 else many
    return f"{n} {word}"


def zone_of(prefs: ReminderPrefs) -> ZoneInfo:
    try:
        return ZoneInfo(prefs.timezone)
    except (ZoneInfoNotFoundError, ValueError):
        return ZoneInfo("UTC")


def _first_time(sent_key: str, user, kind: str) -> bool:
    """Отмечает напоминание отправленным. False, если оно уже было."""
    return SentReminder.objects.get_or_create(user=user, kind=kind, ref=sent_key)[1]


def send_event_reminders(now: datetime) -> int:
    sent = 0
    people = ReminderPrefs.objects.filter(event_lead__gt=0, user__push_devices__isnull=False).distinct().select_related("user")
    for prefs in people:
        zone = zone_of(prefs)
        lead = timedelta(minutes=prefs.event_lead)
        # Условия на участие в одном filter(): они относятся к одной строке участника. Скрытый календарь молчит.
        events = (
            Event.objects.filter(
                calendar__members__user=prefs.user,
                calendar__members__status=ListStatus.OK,
                calendar__members__visible=True,
                all_day=False,
                starts_at__gt=now,
                starts_at__lte=now + lead,
            )
            .select_related("calendar")
            .order_by("starts_at")
        )
        for event in events:
            if not _first_time(f"{event.pk}:{int(event.starts_at.timestamp())}:{prefs.event_lead}", prefs.user, "event"):
                continue
            minutes = max(1, math.ceil((event.starts_at - now).total_seconds() / 60))
            at = event.starts_at.astimezone(zone).strftime("%H:%M")
            payload = {
                "title": f"Через {plural(minutes, 'минуту', 'минуты', 'минут')}: {event.title}",
                "body": f"В {at}. Календарь «{event.calendar.name}»" + (f". {event.note}" if event.note else ""),
                "url": "/calendar",
                "tag": f"event-{event.pk}",
            }
            sent += send_to_user(prefs.user, payload) > 0
    return sent


def digest_payload(prefs: ReminderPrefs, day_start: datetime, day_end: datetime, day) -> dict | None:
    """Текст утренней сводки или None, если на день ничего нет."""
    user = prefs.user
    zone = zone_of(prefs)
    events = list(
        Event.objects.filter(
            calendar__members__user=user,
            calendar__members__status=ListStatus.OK,
            calendar__members__visible=True,
            starts_at__lt=day_end,
            ends_at__gt=day_start,
        ).order_by("all_day", "starts_at")
    )
    tasks = pending_count(user, day)
    if not events and not tasks:
        return None
    parts = []
    if events:
        first = events[0]
        when = "весь день" if first.all_day else first.starts_at.astimezone(zone).strftime("%H:%M")
        parts.append(f"{plural(len(events), 'событие', 'события', 'событий')}, первое: {when} {first.title}")
    if tasks:
        parts.append(plural(tasks, "дело", "дела", "дел"))
    return {"title": "Доброе утро! Вот что сегодня", "body": ". ".join(parts), "url": "/", "tag": "digest"}


def send_digests(now: datetime) -> int:
    sent = 0
    people = ReminderPrefs.objects.filter(digest_on=True, user__push_devices__isnull=False).distinct().select_related("user")
    for prefs in people:
        zone = zone_of(prefs)
        local = now.astimezone(zone)
        due = datetime.combine(local.date(), prefs.digest_time, tzinfo=zone)
        if not due <= local < due + DIGEST_GRACE:
            continue
        day = local.date()
        if not _first_time(day.isoformat(), prefs.user, "digest"):
            continue
        start = datetime.combine(day, datetime.min.time(), tzinfo=zone).astimezone(dt_timezone.utc)
        end = datetime.combine(day + timedelta(days=1), datetime.min.time(), tzinfo=zone).astimezone(dt_timezone.utc)
        payload = digest_payload(prefs, start, end, day)
        if payload:
            sent += send_to_user(prefs.user, payload) > 0
    return sent


def run_tick(now: datetime | None = None) -> int:
    """Один проход воркера. Возвращает, скольким людям что-то отправлено."""
    now = now or timezone.now()
    sent = send_event_reminders(now) + send_digests(now)
    SentReminder.objects.filter(created_at__lt=now - timedelta(days=KEEP_SENT_DAYS)).delete()
    return sent
