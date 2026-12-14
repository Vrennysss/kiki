from datetime import time

from django.conf import settings
from django.db import models


class ReminderPrefs(models.Model):
    """Личные настройки напоминаний. Одни на все устройства человека."""

    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="reminder_prefs")
    # За сколько минут напомнить о событии, 0 это не напоминать.
    event_lead = models.PositiveSmallIntegerField(default=15)
    # Утренняя сводка: сколько сегодня событий и дел.
    digest_on = models.BooleanField(default=True)
    digest_time = models.TimeField(default=time(8, 0))
    # Часовой пояс человека (из браузера): по нему считаются «сегодня» и время сводки.
    timezone = models.CharField(max_length=64, default=settings.TIME_ZONE)

    class Meta:
        verbose_name = "настройки напоминаний"
        verbose_name_plural = "настройки напоминаний"

    def __str__(self) -> str:
        return f"Напоминания: {self.user}"


class PushDevice(models.Model):
    """Браузер или телефон, подписанный на уведомления."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="push_devices")
    endpoint = models.TextField(unique=True)
    p256dh = models.CharField(max_length=200)
    auth = models.CharField(max_length=100)
    name = models.CharField(max_length=120, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    last_ok_at = models.DateTimeField(null=True, blank=True)
    # Подряд неудачных отправок. Подписка, которая давно не отвечает, удаляется.
    failures = models.PositiveSmallIntegerField(default=0)

    class Meta:
        verbose_name = "устройство"
        verbose_name_plural = "устройства"
        ordering = ["created_at", "id"]

    def __str__(self) -> str:
        return f"{self.user}: {self.name or self.endpoint[:40]}"


class SentReminder(models.Model):
    """Что уже отправлено, чтобы воркер не напоминал о том же дважды."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    kind = models.CharField(max_length=10)
    ref = models.CharField(max_length=80)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["user", "kind", "ref"], name="uniq_sent_reminder")]


class VapidKey(models.Model):
    """Ключи VAPID, созданные приложением, если они не заданы переменными окружения. Строка одна."""

    public_key = models.CharField(max_length=200)
    private_key = models.CharField(max_length=200)
    created_at = models.DateTimeField(auto_now_add=True)
