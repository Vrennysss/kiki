from django.db.models.signals import post_delete
from django.dispatch import receiver

from .models import VaultFile
from .storage import delete_blob


@receiver(post_delete, sender=VaultFile)
def remove_blob(sender, instance, **kwargs):
    """Зашифрованный файл не остаётся лежать на диске, когда запись удалена (в том числе каскадом)."""
    delete_blob(instance.storage_name)
