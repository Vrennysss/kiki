from django.conf import settings
from django.db import models

from core.models import Space, SpaceColor
from tasks.models import ListRole, ListStatus


class Note(models.Model):
    """Заметка-«бумажка». Принадлежит владельцу; чужие видят её, только если приняли приглашение именно в эту заметку."""

    space = models.ForeignKey(Space, on_delete=models.CASCADE, related_name="notes")
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="owned_notes")
    title = models.CharField("заголовок", max_length=120, blank=True, default="")
    body = models.TextField("текст", blank=True, default="")
    color = models.CharField(max_length=12, choices=SpaceColor.choices, default=SpaceColor.BUTTER)
    cover_preset = models.CharField(max_length=24, blank=True, default="")
    cover_layout = models.CharField(max_length=4, default="hdr")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    updated_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    trashed_at = models.DateTimeField(null=True, blank=True, db_index=True)
    share_token = models.CharField(max_length=32, null=True, blank=True, unique=True, db_index=True)

    class Meta:
        verbose_name = "заметка"
        verbose_name_plural = "заметки"
        ordering = ["-created_at", "-id"]

    def __str__(self) -> str:
        return self.title or self.body[:40]


class NoteMember(models.Model):
    """Участие в заметке. У владельца тоже есть строка, поэтому проверки доступа одинаковы для всех."""

    note = models.ForeignKey(Note, on_delete=models.CASCADE, related_name="members")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="note_memberships")
    role = models.CharField(max_length=4, choices=ListRole.choices, default=ListRole.EDIT)
    status = models.CharField(max_length=7, choices=ListStatus.choices, default=ListStatus.OK)
    archived = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["note", "user"], name="uniq_note_user")]
        ordering = ["created_at", "id"]


class NoteTag(models.Model):
    """Тег заметки: общий для всех, кто её видит. Хранится в нижнем регистре."""

    note = models.ForeignKey(Note, on_delete=models.CASCADE, related_name="tags")
    name = models.CharField(max_length=30)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["note", "name"], name="uniq_note_tag")]
        ordering = ["name"]


class NoteImage(models.Model):
    """Картинка в тексте заметки. На диске лежит зашифрованный блоб (как файлы хранилища), доступ даёт участие в заметке.

    Сначала картинку загружают «сиротой» (note пуст), потом заметка при сохранении подхватывает те, что упомянуты в тексте.
    """

    note = models.ForeignKey(Note, null=True, blank=True, on_delete=models.CASCADE, related_name="images")
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="note_images")
    mime = models.CharField(max_length=30)
    size = models.BigIntegerField()
    storage_name = models.CharField(max_length=80, unique=True)
    wrapped_key = models.BinaryField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "картинка заметки"
        verbose_name_plural = "картинки заметок"
        ordering = ["id"]

    @property
    def name(self) -> str:
        return f"image-{self.pk}"
