from django.apps import AppConfig


class WishlistsConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "wishlists"
    verbose_name = "Вишлисты"

    def ready(self):
        from . import signals  # noqa: F401
