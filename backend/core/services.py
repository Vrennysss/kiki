"""Личное пространство: у каждого человека есть своё, открывается по умолчанию, видно только ему."""
from django.db import IntegrityError, transaction

from .models import Membership, Role, Space

PERSONAL_NAME = "Личное"


def ensure_personal_space(user) -> Space:
    """Находит личное пространство человека, а если его ещё нет, создаёт. Можно вызывать сколько угодно раз."""
    space = Space.objects.filter(is_personal=True, created_by=user, memberships__user=user).first()
    if space:
        return space
    try:
        with transaction.atomic():
            space = Space.objects.create(name=PERSONAL_NAME, is_personal=True, created_by=user)
            Membership.objects.create(space=space, user=user, role=Role.OWNER)
    except IntegrityError:  # параллельный запрос успел создать его раньше
        space = Space.objects.get(is_personal=True, created_by=user)
    return space
