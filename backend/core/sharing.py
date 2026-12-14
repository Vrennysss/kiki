"""Общие правила приглашения в списки, календари, заметки, зоны и вишлисты: звать можно любого действующего пользователя."""
from django.contrib.auth import get_user_model
from rest_framework.exceptions import ValidationError


def check_invitees(owner_id, user_ids, already_in) -> set[int]:
    """Проверяет, кого приглашают, и возвращает множество id. already_in: id тех, кто уже участник или приглашён."""
    ids = set(user_ids)
    if owner_id in ids:
        raise ValidationError({"detail": "Владелец уже здесь"})
    if ids & set(already_in):
        raise ValidationError({"detail": "Кто-то из них уже участник или уже приглашён"})
    found = set(get_user_model().objects.filter(pk__in=ids, is_active=True).values_list("pk", flat=True))
    if ids - found:
        raise ValidationError({"detail": "Такого пользователя нет"})
    return ids
