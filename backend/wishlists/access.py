"""Доступ к вишлистам. Недоступный список «не существует»: 404, а не 403."""
from rest_framework.exceptions import NotFound, PermissionDenied

from tasks.models import ListStatus

from .models import WishItem, WishMember


def load_wishlist(user, wishlist_id, *, owner=False, pending_ok=False) -> WishMember:
    try:
        member = WishMember.objects.select_related("wishlist", "wishlist__owner").get(wishlist_id=wishlist_id, user=user)
    except (WishMember.DoesNotExist, ValueError, TypeError):
        raise NotFound("Вишлист не найден")
    if member.status != ListStatus.OK and not pending_ok:
        raise NotFound("Вишлист не найден")
    if owner and member.wishlist.owner_id != user.id:
        raise PermissionDenied("Это может сделать только автор вишлиста")
    return member


def load_item(user, item_id, *, owner=False) -> tuple[WishItem, WishMember]:
    try:
        item = WishItem.objects.select_related("wishlist").get(pk=item_id)
    except (WishItem.DoesNotExist, ValueError, TypeError):
        raise NotFound("Желание не найдено")
    return item, load_wishlist(user, item.wishlist_id, owner=owner)
