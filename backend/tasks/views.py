from datetime import date as date_type, timedelta

from django.contrib.auth import get_user_model
from django.http import FileResponse
from django.db import IntegrityError, transaction
from django.db.models import Count, Q
from django.utils import timezone
from rest_framework import status
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from core.services import ensure_personal_space
from wishlists.images import process_image, save_image, storage
from core.sharing import check_invitees

from .access import load_list, load_task
from .signals import delete_cover_file
from .repeat import apply_repeat, is_recurring, occurs_on
from .services import recurring_on_day, recurring_tasks, tasks_on_day
from .models import ListMember, ListRole, ListStatus, RepeatType, SchedType, Task, TaskCompletion, TaskList
from .serializers import (
    ArchiveSerializer,
    InviteMembersSerializer,
    ListCreateSerializer,
    ListWriteSerializer,
    MemberRoleSerializer,
    RespondSerializer,
    TaskWriteSerializer,
    APPEARANCE_FIELDS,
    list_payload,
    parse_sched,
    sched_payload,
    task_payload,
    tasks_payload,
)

User = get_user_model()


def _lists_queryset():
    return TaskList.objects.annotate(
        total=Count("tasks", filter=Q(tasks__repeat_type=RepeatType.NONE), distinct=True),
        done=Count("tasks", filter=Q(tasks__done=True), distinct=True),
        repeating=Count("tasks", filter=~Q(tasks__repeat_type=RepeatType.NONE), distinct=True),
    ).prefetch_related("members__user")


def _payload(user, list_id) -> dict:
    return list_payload(_lists_queryset().get(pk=list_id), user)


def _invite(task_list: TaskList, user_ids: list[int], role: str) -> None:
    """Приглашает людей. Приглашённый видит список после согласия."""
    taken = ListMember.objects.filter(list=task_list).values_list("user_id", flat=True)
    ids = check_invitees(task_list.owner_id, user_ids, taken)
    ListMember.objects.bulk_create(
        [ListMember(list=task_list, user_id=uid, role=role, status=ListStatus.PENDING) for uid in ids]
    )


# ---------------------------------------------------------------- lists

class ListsView(APIView):
    """Все списки, в которых я участвую: мои и те, которыми со мной поделились."""

    def get(self, request):
        qs = _lists_queryset().filter(members__user=request.user)
        return Response([list_payload(tl, request.user) for tl in qs])

    @transaction.atomic
    def post(self, request):
        ser = ListCreateSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        data = ser.validated_data
        sched = parse_sched(data["sched"]) if "sched" in data else {}
        task_list = TaskList.objects.create(
            space=ensure_personal_space(request.user),
            owner=request.user,
            name=data["name"],
            **({"color": data["color"]} if "color" in data else {}),
            **({"icon": data["icon"]} if "icon" in data else {}),
            **{k: data[k] for k in APPEARANCE_FIELDS if k in data},
            **sched,
        )
        ListMember.objects.create(list=task_list, user=request.user, role=ListRole.EDIT, status=ListStatus.OK)
        if data.get("invite_user_ids"):
            _invite(task_list, data["invite_user_ids"], data["role"])
        return Response(_payload(request.user, task_list.pk), status=status.HTTP_201_CREATED)


class RegularListView(APIView):
    """Личный список «Регулярные»: создаётся при первом обращении, у каждого человека он один."""

    def get(self, request):
        # GET создаёт список намеренно: фронтенд берёт его отсюда, не зная, был ли он уже заведён.
        # Повторный и параллельный вызов безопасны: второй список не даст завести ограничение uniq_regular_list_per_owner.
        task_list = TaskList.objects.filter(owner=request.user, is_regular=True).first()
        if task_list is None:
            space = ensure_personal_space(request.user)
            try:
                with transaction.atomic():
                    task_list = TaskList.objects.create(
                        space=space, owner=request.user, name="Регулярные", color="butter", is_regular=True
                    )
                    ListMember.objects.create(list=task_list, user=request.user, role=ListRole.EDIT, status=ListStatus.OK)
            except IntegrityError:  # параллельный запрос успел первым
                task_list = TaskList.objects.get(owner=request.user, is_regular=True)
        return Response(_payload(request.user, task_list.pk))


class ListDetailView(APIView):
    def get(self, request, list_id):
        load_list(request.user, list_id, pending_ok=True)
        return Response(_payload(request.user, list_id))

    def patch(self, request, list_id):
        member = load_list(request.user, list_id, edit=True)
        ser = ListWriteSerializer(data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        data = ser.validated_data
        task_list = member.list
        if task_list.is_regular and data:
            raise ValidationError({"detail": ["Список «Регулярные» менять нельзя"]})
        if any(k in data for k in ("name", "color", "icon", *APPEARANCE_FIELDS)) and task_list.owner_id != request.user.id:
            raise PermissionDenied("Название и оформление меняет только владелец")
        if "name" in data:
            task_list.name = data["name"]
        if "color" in data:
            task_list.color = data["color"]
        if "icon" in data:
            task_list.icon = data["icon"]
        for field in APPEARANCE_FIELDS:
            if field in data:
                setattr(task_list, field, data[field])
        if data.get("cover_preset"):  # готовая обложка заменяет свою картинку
            old, task_list.cover = task_list.cover, ""
            task_list.cover_version += 1
            delete_cover_file(old)
        if "sched" in data:
            for field, value in parse_sched(data["sched"]).items():
                setattr(task_list, field, value)
        task_list.save()
        return Response(_payload(request.user, list_id))

    def delete(self, request, list_id):
        member = load_list(request.user, list_id, owner=True)
        if member.list.is_regular:
            raise ValidationError({"detail": ["Список «Регулярные» нельзя удалить"]})
        member.list.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class ListCoverView(APIView):
    """Своя обложка списка. Смотрят участники, менять и убирать может только владелец."""

    def get(self, request, list_id):
        task_list = load_list(request.user, list_id).list
        if not task_list.cover:
            raise NotFound("У списка нет обложки")
        try:
            response = FileResponse(storage().open(task_list.cover), content_type="image/webp")
        except OSError:
            raise NotFound("Картинка не найдена")
        response["Cache-Control"] = "private, max-age=3600"  # версия в адресе (?v=) сбрасывает кэш при замене
        response["X-Content-Type-Options"] = "nosniff"
        response["Content-Security-Policy"] = "default-src 'none'; sandbox"
        return response

    def post(self, request, list_id):
        task_list = load_list(request.user, list_id, owner=True).list
        if task_list.is_regular:
            raise ValidationError({"detail": ["Список «Регулярные» менять нельзя"]})
        upload = request.FILES.get("image")
        if upload is None:
            raise ValidationError({"detail": "Приложите картинку"})
        name = save_image(process_image(upload), folder="lists")
        old, task_list.cover = task_list.cover, name
        task_list.cover_preset = ""
        task_list.cover_version += 1
        task_list.save(update_fields=["cover", "cover_preset", "cover_version"])
        delete_cover_file(old)
        return Response(_payload(request.user, list_id))

    def delete(self, request, list_id):
        task_list = load_list(request.user, list_id, owner=True).list
        old, task_list.cover = task_list.cover, ""
        task_list.cover_preset = ""
        task_list.cover_version += 1
        task_list.save(update_fields=["cover", "cover_preset", "cover_version"])
        delete_cover_file(old)
        return Response(_payload(request.user, list_id))


class ListMembersView(APIView):
    def post(self, request, list_id):
        member = load_list(request.user, list_id, owner=True)
        if member.list.is_regular:
            raise ValidationError({"detail": ["В список «Регулярные» нельзя приглашать"]})
        ser = InviteMembersSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        with transaction.atomic():
            _invite(member.list, ser.validated_data["user_ids"], ser.validated_data["role"])
        return Response(_payload(request.user, list_id), status=status.HTTP_201_CREATED)


class ListMemberDetailView(APIView):
    def _target(self, task_list, user_id) -> ListMember:
        try:
            return ListMember.objects.get(list=task_list, user_id=user_id)
        except (ListMember.DoesNotExist, ValueError):
            raise NotFound("Участник не найден")

    def patch(self, request, list_id, user_id):
        me = load_list(request.user, list_id, owner=True)
        target = self._target(me.list, user_id)
        if target.user_id == me.list.owner_id:
            raise ValidationError({"detail": "Права владельца менять нельзя"})
        ser = MemberRoleSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        target.role = ser.validated_data["role"]
        target.save(update_fields=["role"])
        return Response(_payload(request.user, list_id))

    def delete(self, request, list_id, user_id):
        me = load_list(request.user, list_id, pending_ok=True)
        target = self._target(me.list, user_id)
        if target.user_id == me.list.owner_id:
            raise ValidationError({"detail": "Владелец не может выйти из списка. Удалите список"})
        if target.user_id != request.user.id and me.list.owner_id != request.user.id:
            raise PermissionDenied("Участников убирает только владелец")
        Task.objects.filter(list=me.list, assignee_id=target.user_id).update(assignee=None)
        target.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class ListRespondView(APIView):
    """Ответ на приглашение: принять или отклонить."""

    def post(self, request, list_id):
        member = load_list(request.user, list_id, pending_ok=True)
        if member.status != ListStatus.PENDING:
            raise ValidationError({"detail": "Вы уже в этом списке"})
        ser = RespondSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        if ser.validated_data["accept"]:
            member.status = ListStatus.OK
            member.save(update_fields=["status"])
            return Response(_payload(request.user, list_id))
        member.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class ListArchiveView(APIView):
    """Личный архив списка задач: любой принятый участник может убрать список в архив или вернуть обратно."""

    def post(self, request, list_id):
        member = load_list(request.user, list_id)
        if member.list.is_regular:
            raise ValidationError({"detail": ["Список «Регулярные» нельзя архивировать"]})
        ser = ArchiveSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        archived = ser.validated_data["archived"]
        if member.archived != archived:
            member.archived = archived
            member.save(update_fields=["archived"])
        return Response(_payload(request.user, list_id))


# ---------------------------------------------------------------- tasks

MAX_OCCURRENCE_AHEAD = 400  # дальше стольких дней от «сегодня» повтор отметить нельзя


def _client_day(request) -> date_type:
    """«Сегодня» клиента (?date=, у него может быть другой часовой пояс), иначе дата сервера.
    По нему выбирается показываемый повтор и начало нового повтора."""
    raw = request.query_params.get("date")
    if raw:
        try:
            return date_type.fromisoformat(raw)
        except ValueError:
            raise ValidationError({"date": ["Дата должна быть в формате ГГГГ-ММ-ДД"]})
    return timezone.localdate()


def _rule(task: Task) -> tuple:
    return task.date, task.repeat_type, list(task.repeat_days or []), task.repeat_every, task.repeat_until


def _drop_stale_completions(task: Task) -> None:
    """Удаляет отметки повторов, которых по новому правилу (или новой дате начала) больше нет."""
    stale = [pk for pk, d in TaskCompletion.objects.filter(task=task).values_list("pk", "date") if not occurs_on(task, d)]
    if stale:
        TaskCompletion.objects.filter(pk__in=stale).delete()


def _apply_task_fields(task: Task, data: dict, user, task_list: TaskList, day: date_type) -> date_type | None:
    """Применяет поля из запроса. day это «сегодня» клиента.
    Возвращает повтор, который отметили или сняли, чтобы показать его в ответе. Вызывать внутри transaction.atomic."""
    if "assignee_id" in data:
        aid = data.pop("assignee_id")
        if aid is not None and not ListMember.objects.filter(list=task_list, user_id=aid, status=ListStatus.OK).exists():
            raise ValidationError({"assignee_id": ["Исполнитель должен быть участником списка"]})
        task.assignee_id = aid
    occurrence = data.pop("occurrence", None)
    rule_before = _rule(task)
    if "date" in data:  # дата нужна правилу повтора как начало, поэтому ставим её первой
        task.date = data.pop("date")
    if "repeat" in data:
        apply_repeat(task, data.pop("repeat"), day)
    if _rule(task) != rule_before:
        if task.repeat_type != RepeatType.NONE:
            if task.date is None:
                raise ValidationError({"date": ["У повторяющейся задачи должна быть дата начала. Чтобы убрать дату, сначала отключите повтор"]})
            if task.repeat_until and task.repeat_until < task.date:
                raise ValidationError({"date": ["Дата начала позже конца повтора"]})
        if task.pk is not None:
            _drop_stale_completions(task)
    if "done" in data:
        done = data.pop("done")
        if is_recurring(task):
            # Выполненность повторяющейся задачи это отметка конкретного повтора.
            if occurrence is None:
                raise ValidationError({"occurrence": ["Укажите, какой повтор отмечаете"]})
            if occurrence < task.date or occurrence > day + timedelta(days=MAX_OCCURRENCE_AHEAD):
                raise ValidationError(
                    {"occurrence": [f"Отметить можно повтор не раньше начала задачи и не дальше {MAX_OCCURRENCE_AHEAD} дней вперёд"]}
                )
            if not occurs_on(task, occurrence):
                raise ValidationError({"occurrence": ["В этот день задача не повторяется"]})
            if task.pk is None:
                raise ValidationError({"done": ["Новую повторяющуюся задачу отметить нельзя"]})
            if done:
                TaskCompletion.objects.get_or_create(task=task, date=occurrence, defaults={"done_by": user})
            else:
                TaskCompletion.objects.filter(task=task, date=occurrence).delete()
        else:
            if done and not task.done:
                task.done_at, task.done_by = timezone.now(), user
            elif not done:
                task.done_at, task.done_by = None, None
            task.done = done
    for field, value in data.items():
        setattr(task, field, value)
    return occurrence


class ListTasksView(APIView):
    def get(self, request, list_id):
        member = load_list(request.user, list_id)
        return Response(tasks_payload(member.list.tasks.all(), _client_day(request)))

    def post(self, request, list_id):
        member = load_list(request.user, list_id, edit=True)
        ser = TaskWriteSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        data = dict(ser.validated_data)
        if not data.get("title"):
            raise ValidationError({"title": ["Введите задачу"]})
        day = _client_day(request)
        task = Task(list=member.list, created_by=request.user)
        with transaction.atomic():
            occurrence = _apply_task_fields(task, data, request.user, member.list, day)
            task.save()
        return Response(task_payload(task, occurrence or day), status=status.HTTP_201_CREATED)


class TaskDetailView(APIView):
    def patch(self, request, task_id):
        task, member = load_task(request.user, task_id, edit=True)
        ser = TaskWriteSerializer(task, data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        day = _client_day(request)
        with transaction.atomic():
            occurrence = _apply_task_fields(task, dict(ser.validated_data), request.user, member.list, day)
            task.save()
        return Response(task_payload(task, occurrence or day))

    def delete(self, request, task_id):
        task, _ = load_task(request.user, task_id, edit=True)
        task.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


# ---------------------------------------------------------------- today

class TodayView(APIView):
    def get(self, request):
        day = _client_day(request)
        plain = list(tasks_on_day(request.user, day).select_related("list"))
        items = sorted(plain + recurring_on_day(request.user, day), key=lambda t: (t.list.created_at, t.list_id, t.pk))
        groups: dict[int, dict] = {}
        for task, payload in zip(items, tasks_payload(items, day)):
            group = groups.setdefault(
                task.list_id,
                {"list": {"id": task.list_id, "name": task.list.name, "color": task.list.color, "icon": task.list.icon,
                          "sched_type": task.list.sched_type,
                          "sched_to": task.list.sched_to.isoformat() if task.list.sched_to else None},
                 "tasks": []},
            )
            group["tasks"].append(payload)
        return Response({"date": day.isoformat(), "groups": list(groups.values())})


class DeadlinesView(APIView):
    """Сроки для сетки календаря: списки, намеченные на период, задачи со своей датой и повторы повторяющихся задач."""

    def get(self, request):
        try:
            start = date_type.fromisoformat(request.query_params.get("from", ""))
            end = date_type.fromisoformat(request.query_params.get("to", ""))
        except ValueError:
            raise ValidationError({"detail": "Укажите from и to в формате ГГГГ-ММ-ДД"})
        if end < start or (end - start).days > 62:
            raise ValidationError({"detail": "Период должен быть от 0 до 62 дней"})
        mine = {"members__user": request.user, "members__status": ListStatus.OK, "members__archived": False}
        lists = TaskList.objects.filter(**mine).filter(
            Q(sched_type=SchedType.DATE, sched_from__gte=start, sched_from__lte=end)
            | Q(sched_type=SchedType.PERIOD, sched_from__lte=end, sched_to__gte=start)
        )
        tasks = Task.objects.filter(
            list__members__user=request.user,
            list__members__status=ListStatus.OK,
            list__members__archived=False,
            repeat_type=RepeatType.NONE,
            date__gte=start,
            date__lte=end,
        ).select_related("list")
        out = [
            {"id": t.pk, "list_id": t.list_id, "title": t.title, "date": t.date.isoformat(), "done": t.done,
             "color": t.list.color, "icon": t.list.icon, "repeat": False}
            for t in tasks
        ]
        recurring = list(recurring_tasks(request.user, start, end))
        if recurring:
            from .repeat import occurrences

            done = set(TaskCompletion.objects.filter(task__in=recurring, date__gte=start, date__lte=end).values_list("task_id", "date"))
            for t in recurring:
                for d in occurrences(t, start, end):
                    out.append({"id": t.pk, "list_id": t.list_id, "title": t.title, "date": d.isoformat(), "done": (t.pk, d) in done,
                                "color": t.list.color, "icon": t.list.icon, "repeat": True})
        out.sort(key=lambda x: (x["date"], x["id"]))
        return Response(
            {
                "lists": [
                    {"id": tl.pk, "name": tl.name, "color": tl.color, "icon": tl.icon, "sched": sched_payload(tl)} for tl in lists
                ],
                "tasks": out,
            }
        )
