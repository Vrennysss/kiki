from django.conf import settings
from django.db import models

from core.models import Space, SpaceColor


class SchedType(models.TextChoices):
    NONE = "none", "Без срока"
    DATE = "date", "На дату"
    PERIOD = "period", "Период"


class ListRole(models.TextChoices):
    EDIT = "edit", "Меняет список"
    VIEW = "view", "Только смотрит"


class ListStatus(models.TextChoices):
    OK = "ok", "В списке"
    PENDING = "pending", "Ждёт ответа"


def empty_list() -> list:
    return []


class RepeatType(models.TextChoices):
    NONE = "none", "Не повторяется"
    WEEKLY = "weekly", "По дням недели"
    MONTHLY = "monthly", "По числам месяца"
    INTERVAL = "interval", "Каждые несколько дней"


class TaskList(models.Model):
    """Список дел. Личный, пока в нём один человек, общий, когда приглашённые согласились."""

    space = models.ForeignKey(Space, on_delete=models.CASCADE, related_name="task_lists")
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="owned_lists")
    name = models.CharField("название", max_length=80)
    color = models.CharField(max_length=12, choices=SpaceColor.choices, default=SpaceColor.LILAC)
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
    # Срок списка: дата или период, на который он намечен.
    sched_type = models.CharField(max_length=8, choices=SchedType.choices, default=SchedType.NONE)
    sched_from = models.DateField(null=True, blank=True)
    sched_to = models.DateField(null=True, blank=True)
    # Служебный личный список «Регулярные»: в нём живут повторяющиеся задачи, чтобы не заводить их в обычных списках.
    is_regular = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "список"
        verbose_name_plural = "списки"
        ordering = ["created_at", "id"]
        constraints = [
            models.UniqueConstraint(fields=["owner"], condition=models.Q(is_regular=True), name="uniq_regular_list_per_owner")
        ]

    def __str__(self) -> str:
        return self.name


class ListMember(models.Model):
    """Участие в списке. У владельца тоже есть строка, поэтому проверки доступа одинаковы для всех."""

    list = models.ForeignKey(TaskList, on_delete=models.CASCADE, related_name="members")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="list_memberships")
    role = models.CharField(max_length=4, choices=ListRole.choices, default=ListRole.EDIT)
    status = models.CharField(max_length=7, choices=ListStatus.choices, default=ListStatus.OK)
    archived = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["list", "user"], name="uniq_list_user")]
        ordering = ["created_at", "id"]


class Task(models.Model):
    list = models.ForeignKey(TaskList, on_delete=models.CASCADE, related_name="tasks")
    title = models.CharField("задача", max_length=200)
    note = models.CharField("заметка", max_length=200, blank=True)
    done = models.BooleanField(default=False)
    done_at = models.DateTimeField(null=True, blank=True)
    done_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    assignee = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="assigned_tasks")
    # Свой срок задачи важнее срока списка.
    date = models.DateField(null=True, blank=True)
    # Повтор: правило и его границы (см. tasks/repeat.py). У повторяющейся задачи date это день начала.
    repeat_type = models.CharField(max_length=8, choices=RepeatType.choices, default=RepeatType.NONE)
    repeat_days = models.JSONField(default=empty_list, blank=True)
    repeat_every = models.PositiveSmallIntegerField(default=1)
    repeat_until = models.DateField(null=True, blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name="+")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "задача"
        verbose_name_plural = "задачи"
        ordering = ["id"]

    def __str__(self) -> str:
        return self.title


class TaskCompletion(models.Model):
    """Отметка «сделано» для одного повтора повторяющейся задачи."""

    task = models.ForeignKey(Task, on_delete=models.CASCADE, related_name="completions")
    date = models.DateField()
    done_at = models.DateTimeField(auto_now_add=True)
    done_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")

    class Meta:
        constraints = [models.UniqueConstraint(fields=["task", "date"], name="uniq_task_completion_day")]
        ordering = ["date"]
