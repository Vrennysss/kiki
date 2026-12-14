"""Доступ к спискам и задачам. Чужой или недоступный список «не существует»: 404, а не 403."""
from rest_framework.exceptions import NotFound, PermissionDenied

from .models import ListMember, ListRole, ListStatus, Task


def load_list(user, list_id, *, edit=False, owner=False, pending_ok=False) -> ListMember:
    try:
        member = ListMember.objects.select_related("list", "list__space", "list__owner").get(list_id=list_id, user=user)
    except (ListMember.DoesNotExist, ValueError, TypeError):
        raise NotFound("Список не найден")
    if member.status != ListStatus.OK and not pending_ok:
        raise NotFound("Список не найден")
    if owner and member.list.owner_id != user.id:
        raise PermissionDenied("Это может сделать только владелец списка")
    if edit and member.role != ListRole.EDIT:
        raise PermissionDenied("В этом списке вы можете только смотреть")
    return member


def load_task(user, task_id, *, edit=False) -> tuple[Task, ListMember]:
    try:
        task = Task.objects.select_related("list").get(pk=task_id)
    except (Task.DoesNotExist, ValueError, TypeError):
        raise NotFound("Задача не найдена")
    return task, load_list(user, task.list_id, edit=edit)
