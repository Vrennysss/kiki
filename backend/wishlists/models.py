from django.conf import settings
from django.db import models

from core.models import Space, SpaceColor
from tasks.models import ListStatus


class Wishlist(models.Model):
    """Тематический список желаний. Автор не видит, кто и что из него выбрал: подарки остаются сюрпризом."""

    space = models.ForeignKey(Space, on_delete=models.CASCADE, related_name="wishlists")
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="owned_wishlists")
    name = models.CharField("название", max_length=80)
    note = models.CharField("подзаголовок", max_length=120, blank=True)
    color = models.CharField(max_length=12, choices=SpaceColor.choices, default=SpaceColor.ROSE)
    icon = models.CharField("значок", max_length=16, blank=True, default="")
    # Оформление плитки: узор фоном, обложка (готовая или своя картинка в MEDIA_ROOT), размер. Ключи: tasks/appearance.py.
    pattern = models.CharField(max_length=12, blank=True, default="")
    pattern_level = models.FloatField(default=1.0)
    cover_preset = models.CharField(max_length=24, blank=True, default="")
    cover = models.CharField(max_length=120, blank=True, default="")  # имя файла своей обложки; отдаётся только через API
    cover_version = models.PositiveIntegerField(default=0)
    cover_layout = models.CharField(max_length=4, default="hdr")
    cover_x = models.PositiveSmallIntegerField(default=50)
    cover_y = models.PositiveSmallIntegerField(default=50)
    cover_zoom = models.FloatField(default=1.0)
    tile_size = models.CharField(max_length=4, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    # Доступ по ссылке без входа. Токен длинный и случайный; пустой токен значит, что ссылки нет.
    link_token = models.CharField(max_length=40, unique=True, null=True, blank=True)
    link_expires_at = models.DateTimeField(null=True, blank=True)
    link_password = models.CharField(max_length=128, blank=True)  # хеш Django, не сам пароль
    link_views = models.PositiveIntegerField(default=0)
    link_last_view = models.DateTimeField(null=True, blank=True)

    class Meta:
        verbose_name = "вишлист"
        verbose_name_plural = "вишлисты"
        ordering = ["created_at", "id"]

    def __str__(self) -> str:
        return self.name


class WishMember(models.Model):
    """Кто видит список. У автора тоже есть строка, поэтому проверки доступа одинаковы для всех."""

    wishlist = models.ForeignKey(Wishlist, on_delete=models.CASCADE, related_name="members")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="wishlist_memberships")
    status = models.CharField(max_length=7, choices=ListStatus.choices, default=ListStatus.OK)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["wishlist", "user"], name="uniq_wishlist_user")]
        ordering = ["created_at", "id"]


class WishItem(models.Model):
    wishlist = models.ForeignKey(Wishlist, on_delete=models.CASCADE, related_name="items")
    title = models.CharField("желание", max_length=200)
    price = models.CharField("цена", max_length=60, blank=True)
    shop = models.CharField("магазин", max_length=200, blank=True)
    priority = models.PositiveSmallIntegerField(default=2)  # 1 просто нравится, 2 было бы здорово, 3 очень хочу
    # Путь к картинке внутри MEDIA_ROOT. Отдаётся только через API с проверкой доступа, прямой ссылки на файл нет.
    image = models.CharField(max_length=120, blank=True)
    image_version = models.PositiveIntegerField(default=0)
    # Владелец отметил, что подарок уже подарен: такие желания уходят в свёрнутый раздел и не выбираются.
    given_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    # Кто выбрал подарок: участник списка или гость по ссылке (имя и секретный ключ, по которому он может передумать).
    reserved_at = models.DateTimeField(null=True, blank=True)
    reserved_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    reserved_name = models.CharField(max_length=40, blank=True)
    reserved_key = models.CharField(max_length=32, blank=True)

    class Meta:
        verbose_name = "желание"
        verbose_name_plural = "желания"
        ordering = ["id"]

    def __str__(self) -> str:
        return self.title
