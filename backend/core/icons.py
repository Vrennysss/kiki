"""Значки (маркеры) для списков, календарей, вишлистов и зон. Сами картинки рисует фронтенд, здесь только допустимые ключи."""
from rest_framework import serializers

ICON_KEYS = (
    "home", "heart", "work", "cake", "plane", "school", "paw", "sport", "health", "car",
    "cart", "tree", "cup", "music", "game", "book", "camera", "star", "sun", "moon",
    "baby", "gift", "tooth", "wrench", "ball", "leaf", "coin", "pin", "film", "bell", "people",
    "passports", "contracts", "medicine", "finance", "auto", "travel", "study",
    "family", "pets", "tech", "taxes", "insurance", "invest", "projects",
    "servers", "photos", "books", "recipes", "gifts", "secret",
)


class IconField(serializers.ChoiceField):
    """Ключ значка или пустая строка («без значка»)."""

    def __init__(self, **kwargs):
        kwargs.setdefault("allow_blank", True)
        super().__init__(choices=[(k, k) for k in ICON_KEYS], **kwargs)
