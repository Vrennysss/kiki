from django.db.models.signals import post_delete
from django.dispatch import receiver

from vault.storage import delete_blob

from .models import NoteImage


@receiver(post_delete, sender=NoteImage)
def remove_blob(sender, instance, **kwargs):
    """Зашифрованная картинка не остаётся на диске, когда запись удалена (в том числе вместе с заметкой)."""
    delete_blob(instance.storage_name)
