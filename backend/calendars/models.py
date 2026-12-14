from django.conf import settings
from django.db import models

from core.models import Space, SpaceColor
from tasks.models import ListRole, ListStatus


class Calendar(models.Model):
    """Календарь событий. Личный, пока в нём один человек, общий, когда приглашённые согласились."""

    space = models.ForeignKey(Space, on_delete=models.CASCADE, related_name="calendars")
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="owned_calendars")
    name = models.CharField("название", max_length=80)
    color = models.CharField(max_length=12, choices=SpaceColor.choices, default=SpaceColor.LILAC)
    icon = models.CharField("значок", max_length=16, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "календарь"
        verbose_name_plural = "календари"
        ordering = ["created_at", "id"]

    def __str__(self) -> str:
        return self.name


class CalendarMember(models.Model):
    """Участие в календаре. У владельца тоже есть строка, поэтому проверки доступа одинаковы для всех."""

    calendar = models.ForeignKey(Calendar, on_delete=models.CASCADE, related_name="members")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="calendar_memberships")
    role = models.CharField(max_length=4, choices=ListRole.choices, default=ListRole.EDIT)
    status = models.CharField(max_length=7, choices=ListStatus.choices, default=ListStatus.OK)
    # Личная настройка: показывать ли события этого календаря на сетке. Другим участникам она не видна.
    visible = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["calendar", "user"], name="uniq_calendar_user")]
        ordering = ["created_at", "id"]


class Event(models.Model):
    calendar = models.ForeignKey(Calendar, on_delete=models.CASCADE, related_name="events")
    title = models.CharField("событие", max_length=200)
    note = models.CharField("заметка", max_length=200, blank=True)
    # Время хранится в UTC, показывается в часовом поясе человека. У события на весь день starts_at это начало
    # первого дня, ends_at начало дня после последнего (как у iCalendar).
    starts_at = models.DateTimeField()
    ends_at = models.DateTimeField()
    all_day = models.BooleanField(default=False)
    # Место: подпись (адрес или название) и, если выбрано на карте или из подсказок, координаты.
    location = models.CharField("место", max_length=300, blank=True, default="")
    lat = models.FloatField(null=True, blank=True)
    lon = models.FloatField(null=True, blank=True)
    # Отмеченные участники календаря.
    mentions = models.ManyToManyField(settings.AUTH_USER_MODEL, blank=True, related_name="mentioned_in_events")
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name="+")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "событие"
        verbose_name_plural = "события"
        ordering = ["starts_at", "id"]
        indexes = [models.Index(fields=["calendar", "starts_at"])]

    def __str__(self) -> str:
        return self.title


class EventAttachment(models.Model):
    """Файл из хранилища, приложенный к событию: его скачивают все, кто видит календарь, пока вложение на месте."""

    event = models.ForeignKey(Event, on_delete=models.CASCADE, related_name="attachments")
    file = models.ForeignKey("vault.VaultFile", on_delete=models.CASCADE, related_name="event_attachments")
    added_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name="+")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["event", "file"], name="uniq_event_file")]
        ordering = ["created_at", "id"]

class Birthday(models.Model):
    """Человек в личном списке дней рождения. Год необязателен: без него в календаре только само число."""

    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="birthdays")
    name = models.CharField("имя", max_length=80)
    month = models.PositiveSmallIntegerField("месяц")
    day = models.PositiveSmallIntegerField("день")
    year = models.PositiveSmallIntegerField("год рождения", null=True, blank=True)
    note = models.CharField("заметка", max_length=200, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "день рождения"
        verbose_name_plural = "дни рождения"
        ordering = ["month", "day", "name", "id"]

    def __str__(self) -> str:
        return self.name
