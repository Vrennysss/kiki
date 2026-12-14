import re
from urllib.parse import urlsplit

from rest_framework import serializers

from core.icons import IconField
from core.models import SpaceColor
from tasks.appearance import COVER_LAYOUTS, COVER_PRESETS, PATTERNS, TILE_SIZES

from .models import WishItem, Wishlist

_DOMAIN = re.compile(r"^[a-z0-9-]+(\.[a-z0-9-]+)+(/\S*)?$", re.I)


def shop_url(shop: str) -> str | None:
    """Ссылка на магазин, только http(s). «market.example» превращается в https://market.example, остальное не ссылка."""
    text = shop.strip()
    if re.match(r"^https?://", text, re.I):
        return text if urlsplit(text).netloc else None
    return f"https://{text}" if _DOMAIN.match(text) else None


class WishlistWriteSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=80, required=False)
    note = serializers.CharField(max_length=120, required=False, allow_blank=True)
    color = serializers.ChoiceField(choices=SpaceColor.choices, required=False)
    icon = IconField(required=False)
    # Оформление плитки. Пустая строка: «без узора», «без готовой обложки», «обычный размер».
    pattern = serializers.ChoiceField(choices=PATTERNS, allow_blank=True, required=False)
    pattern_level = serializers.FloatField(min_value=0.4, max_value=1.8, required=False)
    cover_preset = serializers.ChoiceField(choices=COVER_PRESETS, allow_blank=True, required=False)
    cover_layout = serializers.ChoiceField(choices=COVER_LAYOUTS, required=False)
    cover_x = serializers.IntegerField(min_value=0, max_value=100, required=False)
    cover_y = serializers.IntegerField(min_value=0, max_value=100, required=False)
    cover_zoom = serializers.FloatField(min_value=1, max_value=2.5, required=False)
    tile_size = serializers.ChoiceField(choices=TILE_SIZES, allow_blank=True, required=False)

    def validate_name(self, value: str) -> str:
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Назовите вишлист")
        return value


class WishlistCreateSerializer(WishlistWriteSerializer):
    name = serializers.CharField(max_length=80)
    invite_user_ids = serializers.ListField(child=serializers.IntegerField(), required=False, allow_empty=True, max_length=50)


class InviteSerializer(serializers.Serializer):
    user_ids = serializers.ListField(child=serializers.IntegerField(), allow_empty=False, max_length=50)


class RespondSerializer(serializers.Serializer):
    accept = serializers.BooleanField()


class ItemWriteSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=200, required=False)
    price = serializers.CharField(max_length=60, required=False, allow_blank=True)
    shop = serializers.CharField(max_length=200, required=False, allow_blank=True)
    priority = serializers.ChoiceField(choices=[1, 2, 3], required=False)
    # отметка «подарено»: ставит только владелец при правке желания
    given = serializers.BooleanField(required=False)

    def validate_title(self, value: str) -> str:
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Назовите желание")
        return value

    def validate_price(self, value: str) -> str:
        return value.strip()

    def validate_shop(self, value: str) -> str:
        return value.strip()


class LinkSerializer(serializers.Serializer):
    expires_days = serializers.ChoiceField(choices=[0, 7, 30], required=False)
    # Пустая строка убирает пароль, отсутствие поля оставляет как есть.
    password = serializers.CharField(max_length=64, required=False, allow_blank=True)
    regenerate = serializers.BooleanField(required=False, default=False)

    def validate_password(self, value: str) -> str:
        if value and len(value) < 4:
            raise serializers.ValidationError("Пароль не короче 4 символов")
        return value


class GuestReserveSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=40)

    def validate_name(self, value: str) -> str:
        value = " ".join(value.split())
        if not value:
            raise serializers.ValidationError("Назовите себя, чтобы близкие автора знали, кто дарит")
        return value


def member_payload(m) -> dict:
    kiki = (m.user.prefs or {}).get("kiki")
    color = kiki.get("color") if isinstance(kiki, dict) else None
    # role для совместимости с остальными списками участников: смотреть вишлист можно, менять нельзя.
    return {
        "user_id": m.user_id,
        "display_name": m.user.display_name,
        "role": "view",
        "status": m.status,
        "color": color if isinstance(color, str) else None,
        "avatar": m.user.avatar_url,
    }


def link_payload(wl: Wishlist) -> dict | None:
    if not wl.link_token:
        return None
    return {
        "token": wl.link_token,
        "expires_at": wl.link_expires_at.isoformat() if wl.link_expires_at else None,
        "has_password": bool(wl.link_password),
        "views": wl.link_views,
        "last_view_at": wl.link_last_view.isoformat() if wl.link_last_view else None,
    }


def cover_payload(wl: Wishlist) -> dict | None:
    """Обложка плитки: готовая (preset) или своя (url, только для участников). Нет обложки: None."""
    if wl.cover:
        kind, preset, url = "upload", "", f"/api/wishlists/{wl.pk}/cover/?v={wl.cover_version}"
    elif wl.cover_preset:
        kind, preset, url = "preset", wl.cover_preset, None
    else:
        return None
    return {"kind": kind, "preset": preset, "url": url, "layout": wl.cover_layout, "x": wl.cover_x, "y": wl.cover_y, "zoom": wl.cover_zoom}


def wishlist_payload(wl: Wishlist, user) -> dict:
    """Карточка вишлиста. Ожидает prefetch members__user и аннотации total и reserved_count."""
    members = list(wl.members.all())
    mine = next((m for m in members if m.user_id == user.id), None)
    is_owner = wl.owner_id == user.id
    pending = mine is not None and mine.status != "ok"
    total = 0 if pending else getattr(wl, "total", 0)
    return {
        "id": wl.pk,
        "name": wl.name,
        "note": wl.note,
        "color": wl.color,
        "icon": wl.icon,
        "pattern": wl.pattern,
        "pattern_level": wl.pattern_level,
        "cover": None if pending else cover_payload(wl),
        "tile_size": wl.tile_size,
        "owner_id": wl.owner_id,
        "is_owner": is_owner,
        "my_status": mine.status if mine else None,
        "total": total,
        # Автор не знает, что выбрано, поэтому свободные подарки считаются только для остальных.
        "free": None if is_owner or pending else total - getattr(wl, "reserved_count", 0),
        "members": [member_payload(m) for m in members],
        "link": link_payload(wl) if is_owner else None,
        "created_at": wl.created_at.isoformat(),
    }


def image_url(item: WishItem, token: str | None = None) -> str | None:
    if not item.image:
        return None
    base = f"/api/public/wishlists/{token}/items/{item.pk}/image/" if token else f"/api/wishlist-items/{item.pk}/image/"
    return f"{base}?v={item.image_version}"


def item_payload(item: WishItem, user=None, *, owner: bool) -> dict:
    data = {
        "id": item.pk,
        "wishlist_id": item.wishlist_id,
        "title": item.title,
        "price": item.price,
        "shop": item.shop,
        "shop_url": shop_url(item.shop),
        "priority": item.priority,
        "image": image_url(item),
        "given": bool(item.given_at),
        "created_at": item.created_at.isoformat(),
    }
    if not owner:
        reserved = None
        if item.reserved_at:
            by_me = user is not None and item.reserved_by_id == user.id
            name = item.reserved_by.display_name if item.reserved_by_id else item.reserved_name
            reserved = {"by_me": by_me, "name": name, "via_link": bool(item.reserved_key)}
        data["reserved"] = reserved
    return data


def public_item_payload(item: WishItem, token: str) -> dict:
    return {
        "id": item.pk,
        "title": item.title,
        "price": item.price,
        "shop": item.shop,
        "shop_url": shop_url(item.shop),
        "priority": item.priority,
        "image": image_url(item, token),
        "taken": bool(item.reserved_at),
        "given": bool(item.given_at),
    }
