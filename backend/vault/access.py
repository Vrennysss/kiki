"""Доступ к файлам и зонам. Недоступное «не существует»: 404, а не 403."""
from django.db.models import Q
from django.utils import timezone
from rest_framework.exceptions import NotFound, PermissionDenied

from tasks.models import ListStatus

from .models import FileShare, VaultFile, ZoneMember


def active_share_q(prefix: str = "") -> Q:
    """Доступ ещё действует: бессрочный или срок не вышел."""
    return Q(**{f"{prefix}expires_at__isnull": True}) | Q(**{f"{prefix}expires_at__gt": timezone.now()})


def load_zone(user, zone_id, *, owner=False, pending_ok=False) -> ZoneMember:
    try:
        member = ZoneMember.objects.select_related("zone", "zone__owner").get(zone_id=zone_id, user=user)
    except (ZoneMember.DoesNotExist, ValueError, TypeError):
        raise NotFound("Зона не найдена")
    if member.status != ListStatus.OK and not pending_ok:
        raise NotFound("Зона не найдена")
    if owner and member.zone.owner_id != user.id:
        raise PermissionDenied("Это может сделать только создатель зоны")
    return member


def get_file(file_id) -> VaultFile:
    try:
        return VaultFile.objects.select_related("owner").get(pk=file_id)
    except (VaultFile.DoesNotExist, ValueError, TypeError):
        raise NotFound("Файл не найден")


def load_own_file(user, file_id) -> VaultFile:
    file = get_file(file_id)
    if file.owner_id != user.id:
        raise NotFound("Файл не найден")
    return file


def can_read(user, file: VaultFile) -> bool:
    """Владелец или участник зоны, в которую файл добавлен и срок доступа не вышел."""
    if file.owner_id == user.id:
        return True
    # Условия на участие в одном filter(): они относятся к одной и той же строке участника.
    return (
        FileShare.objects.filter(file=file, zone__members__user=user, zone__members__status=ListStatus.OK)
        .filter(active_share_q())
        .exists()
    )


def load_readable_file(user, file_id) -> VaultFile:
    file = get_file(file_id)
    if not can_read(user, file):
        raise NotFound("Файл не найден")
    return file


__all__ = ["PermissionDenied", "load_zone", "load_own_file", "load_readable_file", "can_read", "active_share_q"]
