from django.conf import settings
from django.db import models

from core.models import Space, SpaceColor
from tasks.models import ListStatus


class FileGroup(models.Model):
    """Личная группа файлов («Паспорта», «Договоры»): видна только владельцу, файл лежит в одной группе или ни в какой."""

    space = models.ForeignKey(Space, on_delete=models.CASCADE, related_name="file_groups")
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="file_groups")
    name = models.CharField("название", max_length=60)
    color = models.CharField(max_length=12, choices=SpaceColor.choices, default=SpaceColor.LILAC)
    icon = models.CharField("значок", max_length=16, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "группа файлов"
        verbose_name_plural = "группы файлов"
        ordering = ["created_at", "id"]

    def __str__(self) -> str:
        return self.name


class VaultFile(models.Model):
    """Личный файл. На диске лежит только зашифрованный блоб со случайным именем, настоящее имя хранится здесь."""

    space = models.ForeignKey(Space, on_delete=models.CASCADE, related_name="vault_files")
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="vault_files")
    name = models.CharField("имя", max_length=200)
    size = models.BigIntegerField()
    mime = models.CharField(max_length=100, blank=True)
    storage_name = models.CharField(max_length=80, unique=True)
    wrapped_key = models.BinaryField()  # ключ этого файла, закрытый главным ключом
    group = models.ForeignKey(FileGroup, null=True, blank=True, on_delete=models.SET_NULL, related_name="files")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "файл"
        verbose_name_plural = "файлы"
        ordering = ["-created_at", "-id"]

    def __str__(self) -> str:
        return self.name


class Zone(models.Model):
    """Общая зона: место, куда участники по своему желанию добавляют свои файлы."""

    space = models.ForeignKey(Space, on_delete=models.CASCADE, related_name="zones")
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="owned_zones")
    name = models.CharField("название", max_length=80)
    color = models.CharField(max_length=12, choices=SpaceColor.choices, default=SpaceColor.LILAC)
    icon = models.CharField("значок", max_length=16, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "зона"
        verbose_name_plural = "зоны"
        ordering = ["created_at", "id"]

    def __str__(self) -> str:
        return self.name


class ZoneGroup(models.Model):
    """Группа файлов внутри зоны. Заводит создатель зоны, файлы по ним раскладывают владелец файла и создатель зоны."""

    zone = models.ForeignKey(Zone, on_delete=models.CASCADE, related_name="groups")
    name = models.CharField("название", max_length=60)
    color = models.CharField(max_length=12, choices=SpaceColor.choices, default=SpaceColor.LILAC)
    icon = models.CharField("значок", max_length=16, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "группа зоны"
        verbose_name_plural = "группы зоны"
        ordering = ["created_at", "id"]

    def __str__(self) -> str:
        return self.name


class ZoneMember(models.Model):
    """Участие в зоне. У создателя тоже есть строка, поэтому проверки доступа одинаковы для всех."""

    zone = models.ForeignKey(Zone, on_delete=models.CASCADE, related_name="members")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="zone_memberships")
    status = models.CharField(max_length=7, choices=ListStatus.choices, default=ListStatus.OK)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["zone", "user"], name="uniq_zone_user")]
        ordering = ["created_at", "id"]


class FileShare(models.Model):
    """Файл, которым его владелец поделился с зоной: насовсем (expires_at пуст) или до срока."""

    file = models.ForeignKey(VaultFile, on_delete=models.CASCADE, related_name="shares")
    zone = models.ForeignKey(Zone, on_delete=models.CASCADE, related_name="shares")
    expires_at = models.DateTimeField(null=True, blank=True)
    group = models.ForeignKey(ZoneGroup, null=True, blank=True, on_delete=models.SET_NULL, related_name="shares")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["file", "zone"], name="uniq_file_zone")]
