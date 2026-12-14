from datetime import timedelta

from django.conf import settings
from django.utils import timezone

from .models import Note


def purge_trashed_notes(days: int | None = None) -> int:
    """Удаляет заметки из корзины старше days (по умолчанию NOTE_TRASH_DAYS) дней.

    Удаление идёт по одной записи, чтобы сработал post_delete на NoteImage и стёр файлы с диска.
    """
    ttl = settings.NOTE_TRASH_DAYS if days is None else days
    cutoff = timezone.now() - timedelta(days=ttl)
    deleted = 0
    for note in list(Note.objects.filter(trashed_at__isnull=False, trashed_at__lte=cutoff)):
        note.delete()
        deleted += 1
    return deleted
