import logging
from datetime import timedelta

from django.conf import settings
from django.db import transaction
from django.db.models import Prefetch
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from rest_framework import status
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from core.services import ensure_personal_space
from core.sharing import check_invitees
from tasks.models import ListRole, ListStatus
from tasks.serializers import InviteMembersSerializer, MemberRoleSerializer, RespondSerializer

from .access import load_calendar, load_event
from .models import Calendar, CalendarMember, Event, EventAttachment
from .serializers import (
    CalendarCreateSerializer,
    CalendarWriteSerializer,
    EventWriteSerializer,
    calendar_payload,
    check_span,
    event_payload,
)

MAX_RANGE_DAYS = 62
log = logging.getLogger(__name__)


def events_queryset():
    return Event.objects.select_related("created_by").prefetch_related("mentions", Prefetch("attachments", queryset=EventAttachment.objects.select_related("file")))


def _fresh(event_id: int) -> dict:
    return event_payload(events_queryset().get(pk=event_id))


def _apply_mentions(event: Event, calendar: Calendar, user_ids: list[int], author) -> None:
    """Отмечать можно только тех, кто в календаре. Новым отмеченным уходит уведомление."""
    ids = set(user_ids)
    ok = set(
        CalendarMember.objects.filter(calendar=calendar, status=ListStatus.OK, user_id__in=ids).values_list("user_id", flat=True)
    )
    if ids - ok:
        raise ValidationError({"mention_ids": ["Отметить можно только участников календаря"]})
    before = set(event.mentions.values_list("pk", flat=True))
    event.mentions.set(ids)
    for user in event.mentions.exclude(pk__in=before).exclude(pk=author.pk):
        try:
            from reminders.push import send_to_user

            send_to_user(
                user,
                {
                    "title": f"Вас отметили: {event.title}",
                    "body": f"{author.display_name}, календарь «{calendar.name}»",
                    "url": "/calendar",
                    "tag": f"mention-{event.pk}",
                },
            )
        except Exception:  # уведомление не должно ломать сохранение события
            log.warning("Не удалось уведомить об отметке", exc_info=True)


def _apply_attachments(event: Event, calendar: Calendar, user, add: list[int], remove: list[int]) -> None:
    from vault.models import VaultFile

    if remove:
        # Убрать вложение может его добавивший, владелец файла и владелец календаря.
        for att in event.attachments.filter(file_id__in=remove):
            if user.id in (att.added_by_id, att.file.owner_id, calendar.owner_id):
                att.delete()
            else:
                raise PermissionDenied("Это вложение убирает тот, кто его добавил, или владелец календаря")
    if add:
        files = {f.pk: f for f in VaultFile.objects.filter(pk__in=add, owner=user)}
        missing = set(add) - set(files)
        if missing:
            raise ValidationError({"attachment_ids": ["Прикладывать можно только свои файлы"]})
        have = set(event.attachments.values_list("file_id", flat=True))
        new = [f for f in files.values() if f.pk not in have]
        if len(have) + len(new) > settings.MAX_EVENT_ATTACHMENTS:
            raise ValidationError({"attachment_ids": [f"К событию можно приложить не больше {settings.MAX_EVENT_ATTACHMENTS} файлов"]})
        EventAttachment.objects.bulk_create([EventAttachment(event=event, file=f, added_by=user) for f in new])


def _calendars_queryset():
    return Calendar.objects.prefetch_related("members__user")


def _payload(user, calendar_id) -> dict:
    return calendar_payload(_calendars_queryset().get(pk=calendar_id), user)


def _invite(calendar: Calendar, user_ids: list[int], role: str) -> None:
    taken = CalendarMember.objects.filter(calendar=calendar).values_list("user_id", flat=True)
    ids = check_invitees(calendar.owner_id, user_ids, taken)
    CalendarMember.objects.bulk_create(
        [CalendarMember(calendar=calendar, user_id=uid, role=role, status=ListStatus.PENDING) for uid in ids]
    )


# ---------------------------------------------------------------- calendars

class CalendarsView(APIView):
    """Все календари, в которых я участвую: мои и те, которыми со мной поделились."""

    def get(self, request):
        qs = _calendars_queryset().filter(members__user=request.user)
        return Response([calendar_payload(c, request.user) for c in qs])

    @transaction.atomic
    def post(self, request):
        ser = CalendarCreateSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        data = ser.validated_data
        calendar = Calendar.objects.create(
            space=ensure_personal_space(request.user),
            owner=request.user,
            name=data["name"],
            **({"color": data["color"]} if "color" in data else {}),
            **({"icon": data["icon"]} if "icon" in data else {}),
        )
        CalendarMember.objects.create(calendar=calendar, user=request.user, role=ListRole.EDIT, status=ListStatus.OK)
        if data.get("invite_user_ids"):
            _invite(calendar, data["invite_user_ids"], data["role"])
        return Response(_payload(request.user, calendar.pk), status=status.HTTP_201_CREATED)


class CalendarDetailView(APIView):
    def get(self, request, calendar_id):
        load_calendar(request.user, calendar_id, pending_ok=True)
        return Response(_payload(request.user, calendar_id))

    def patch(self, request, calendar_id):
        member = load_calendar(request.user, calendar_id)
        ser = CalendarWriteSerializer(data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        data = ser.validated_data
        calendar = member.calendar
        if ("name" in data or "color" in data or "icon" in data) and calendar.owner_id != request.user.id:
            raise PermissionDenied("Название и цвет меняет только владелец")
        if "name" in data:
            calendar.name = data["name"]
        if "color" in data:
            calendar.color = data["color"]
        if "icon" in data:
            calendar.icon = data["icon"]
        calendar.save()
        if "visible" in data:  # личная настройка каждого участника
            member.visible = data["visible"]
            member.save(update_fields=["visible"])
        return Response(_payload(request.user, calendar_id))

    def delete(self, request, calendar_id):
        member = load_calendar(request.user, calendar_id, owner=True)
        member.calendar.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class CalendarMembersView(APIView):
    def post(self, request, calendar_id):
        member = load_calendar(request.user, calendar_id, owner=True)
        ser = InviteMembersSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        with transaction.atomic():
            _invite(member.calendar, ser.validated_data["user_ids"], ser.validated_data["role"])
        return Response(_payload(request.user, calendar_id), status=status.HTTP_201_CREATED)


class CalendarMemberDetailView(APIView):
    def _target(self, calendar, user_id) -> CalendarMember:
        try:
            return CalendarMember.objects.get(calendar=calendar, user_id=user_id)
        except (CalendarMember.DoesNotExist, ValueError):
            raise NotFound("Участник не найден")

    def patch(self, request, calendar_id, user_id):
        me = load_calendar(request.user, calendar_id, owner=True)
        target = self._target(me.calendar, user_id)
        if target.user_id == me.calendar.owner_id:
            raise ValidationError({"detail": "Права владельца менять нельзя"})
        ser = MemberRoleSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        target.role = ser.validated_data["role"]
        target.save(update_fields=["role"])
        return Response(_payload(request.user, calendar_id))

    def delete(self, request, calendar_id, user_id):
        me = load_calendar(request.user, calendar_id, pending_ok=True)
        target = self._target(me.calendar, user_id)
        if target.user_id == me.calendar.owner_id:
            raise ValidationError({"detail": "Владелец не может выйти из календаря. Удалите календарь"})
        if target.user_id != request.user.id and me.calendar.owner_id != request.user.id:
            raise PermissionDenied("Участников убирает только владелец")
        target.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class CalendarRespondView(APIView):
    def post(self, request, calendar_id):
        member = load_calendar(request.user, calendar_id, pending_ok=True)
        if member.status != ListStatus.PENDING:
            raise ValidationError({"detail": "Вы уже в этом календаре"})
        ser = RespondSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        if ser.validated_data["accept"]:
            member.status = ListStatus.OK
            member.save(update_fields=["status"])
            return Response(_payload(request.user, calendar_id))
        member.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


# ---------------------------------------------------------------- events

class CalendarEventsView(APIView):
    def post(self, request, calendar_id):
        member = load_calendar(request.user, calendar_id, edit=True)
        ser = EventWriteSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        data = ser.validated_data
        if not data.get("title") or "starts_at" not in data or "ends_at" not in data:
            raise ValidationError({"detail": "Нужны название, начало и конец"})
        check_span(data["starts_at"], data["ends_at"])
        mention_ids = data.pop("mention_ids", [])
        add = data.pop("attachment_ids", [])
        data.pop("remove_attachment_ids", None)
        with transaction.atomic():
            event = Event.objects.create(calendar=member.calendar, created_by=request.user, **data)
            _apply_mentions(event, member.calendar, mention_ids, request.user)
            _apply_attachments(event, member.calendar, request.user, add, [])
        return Response(_fresh(event.pk), status=status.HTTP_201_CREATED)


class EventDetailView(APIView):
    def patch(self, request, event_id):
        event, member = load_event(request.user, event_id, edit=True)
        ser = EventWriteSerializer(event, data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        data = ser.validated_data
        check_span(data.get("starts_at", event.starts_at), data.get("ends_at", event.ends_at))
        mention_ids = data.pop("mention_ids", None)
        add = data.pop("attachment_ids", [])
        remove = data.pop("remove_attachment_ids", [])
        for field, value in data.items():
            setattr(event, field, value)
        moved = False
        # Перенос в другой календарь, где человек тоже может менять события.
        if "calendar_id" in request.data:
            try:
                target_id = int(request.data["calendar_id"])
            except (TypeError, ValueError):
                raise ValidationError({"calendar_id": ["Некорректный календарь"]})
            if target_id != event.calendar_id:
                load_calendar(request.user, target_id, edit=True)
                event.calendar_id = target_id
                moved = True
        with transaction.atomic():
            event.save()
            if moved:
                # Файл приложил его владелец для участников прежнего календаря. Новой аудитории показывать его без
                # согласия владельца нельзя, поэтому чужие вложения при переносе отпадают; отметки остаются только у участников нового.
                event.attachments.exclude(file__owner=request.user).delete()
                members = CalendarMember.objects.filter(calendar_id=target_id, status=ListStatus.OK).values_list("user_id", flat=True)
                event.mentions.remove(*event.mentions.exclude(pk__in=members))
            if mention_ids is not None:
                _apply_mentions(event, event.calendar, mention_ids, request.user)
            _apply_attachments(event, event.calendar, request.user, add, remove)
        return Response(_fresh(event.pk))

    def delete(self, request, event_id):
        event, _ = load_event(request.user, event_id, edit=True)
        event.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


def _aware(raw: str | None, name: str):
    if not raw:
        raise ValidationError({name: ["Укажите границу периода"]})
    value = parse_datetime(raw)
    if value is None:
        raise ValidationError({name: ["Время должно быть в формате ISO 8601"]})
    return value if timezone.is_aware(value) else timezone.make_aware(value)


class EventsView(APIView):
    """События всех моих календарей за период. Прячет ли календарь человек, решает клиент."""

    def get(self, request):
        start = _aware(request.query_params.get("from"), "from")
        end = _aware(request.query_params.get("to"), "to")
        if end <= start:
            raise ValidationError({"to": ["Конец периода должен быть позже начала"]})
        if end - start > timedelta(days=MAX_RANGE_DAYS):
            raise ValidationError({"to": [f"Период не может быть длиннее {MAX_RANGE_DAYS} дней"]})
        events = (
            events_queryset().filter(
                calendar__members__user=request.user,
                calendar__members__status=ListStatus.OK,
                starts_at__lt=end,
                ends_at__gt=start,
            )
            .distinct()
            .order_by("starts_at", "id")
        )
        return Response([event_payload(e) for e in events])


class EventAttachmentDownloadView(APIView):
    """Вложение скачивают все, кто видит календарь события (владелец файла делится им именно таким образом)."""

    def get(self, request, event_id, file_id):
        from vault.views import stream_file

        event, _ = load_event(request.user, event_id)
        try:
            att = EventAttachment.objects.select_related("file").get(event=event, file_id=file_id)
        except EventAttachment.DoesNotExist:
            raise NotFound("Вложение не найдено")
        return stream_file(att.file)
