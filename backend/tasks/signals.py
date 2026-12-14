from django.db.models.signals import post_delete
from django.dispatch import receiver
from wishlists.images import delete_image

from .models import TaskList


def delete_cover_file(name: str) -> None:
    delete_image(name)


@receiver(post_delete, sender=TaskList)
def remove_cover_file(sender, instance, **kwargs):
    """Файл своей обложки не должен пережить список."""
    delete_cover_file(instance.cover)
