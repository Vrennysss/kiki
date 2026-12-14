from django.db.models.signals import post_delete
from django.dispatch import receiver

from .images import delete_image
from .models import WishItem, Wishlist


@receiver(post_delete, sender=WishItem)
def remove_image_file(sender, instance, **kwargs):
    """Файл картинки не остаётся лежать на диске, когда желание или весь список удалены (в том числе каскадом)."""
    delete_image(instance.image)


@receiver(post_delete, sender=Wishlist)
def remove_cover_file(sender, instance, **kwargs):
    """Файл своей обложки не должен пережить вишлист."""
    delete_image(instance.cover)
