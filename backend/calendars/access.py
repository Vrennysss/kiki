"""Доступ к календарям и событиям. Недоступный календарь «не существует»: 404, а не 403."""
from rest_framework.exceptions import NotFound, PermissionDenied

from tasks.models import ListRole, ListStatus

from .models import CalendarMember, Event


def load_calendar(user, calendar_id, *, edit=False, owner=False, pending_ok=False) -> CalendarMember:
    try:
        member = CalendarMember.objects.select_related("calendar", "calendar__space").get(calendar_id=calendar_id, user=user)
    except (CalendarMember.DoesNotExist, ValueError, TypeError):
        raise NotFound("Календарь не найден")
    if member.status != ListStatus.OK and not pending_ok:
        raise NotFound("Календарь не найден")
    if owner and member.calendar.owner_id != user.id:
        raise PermissionDenied("Это может сделать только владелец календаря")
    if edit and member.role != ListRole.EDIT:
        raise PermissionDenied("В этом календаре вы можете только смотреть")
    return member


def load_event(user, event_id, *, edit=False) -> tuple[Event, CalendarMember]:
    try:
        event = Event.objects.select_related("calendar").get(pk=event_id)
    except (Event.DoesNotExist, ValueError, TypeError):
        raise NotFound("Событие не найдено")
    return event, load_calendar(user, event.calendar_id, edit=edit)
