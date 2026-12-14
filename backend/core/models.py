import hashlib
import secrets
import uuid
from datetime import timedelta

from django.conf import settings
from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models
from django.utils import timezone


class UserManager(BaseUserManager):
    use_in_migrations = True

    def _create(self, email: str, password: str | None, **extra):
        if not email:
            raise ValueError("Нужна почта")
        user = self.model(email=self.normalize_email(email).lower(), **extra)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_user(self, email, password=None, **extra):
        extra.setdefault("is_staff", False)
        extra.setdefault("is_superuser", False)
        return self._create(email, password, **extra)

    def create_superuser(self, email, password=None, **extra):
        extra.setdefault("is_staff", True)
        extra.setdefault("is_superuser", True)
        return self._create(email, password, **extra)


class User(AbstractBaseUser, PermissionsMixin):
    email = models.EmailField("почта", unique=True)
    display_name = models.CharField("имя", max_length=60)
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    date_joined = models.DateTimeField(default=timezone.now)
    # Личные настройки: внешний вид KIKI, тема и т. п. Структуру определяет фронтенд.
    prefs = models.JSONField(default=dict, blank=True)
    avatar = models.CharField(max_length=120, blank=True, default="")
    avatar_version = models.PositiveIntegerField(default=0)

    objects = UserManager()
    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["display_name"]

    class Meta:
        verbose_name = "пользователь"
        verbose_name_plural = "пользователи"

    @property
    def avatar_url(self) -> str | None:
        return f"/api/users/{self.pk}/avatar/?v={self.avatar_version}" if self.avatar else None

    def save(self, *args, **kwargs):
        self.email = self.email.strip().lower()
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"{self.display_name} <{self.email}>"


class Role(models.TextChoices):
    OWNER = "owner", "Владелец"
    ADMIN = "admin", "Администратор"
    MEMBER = "member", "Участник"
    GUEST = "guest", "Гость"


ROLE_RANK = {Role.GUEST: 0, Role.MEMBER: 1, Role.ADMIN: 2, Role.OWNER: 3}


class SpaceColor(models.TextChoices):
    LILAC = "lilac", "Сирень"
    MINT = "mint", "Мята"
    PEACH = "peach", "Персик"
    SKY = "sky", "Небо"
    BUTTER = "butter", "Лимон"
    ROSE = "rose", "Роза"


class Space(models.Model):
    """Пространство: семья или компания друзей. Всё остальное принадлежит пространству."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField("название", max_length=80)
    color = models.CharField(max_length=12, choices=SpaceColor.choices, default=SpaceColor.LILAC)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name="+"
    )
    # Личное пространство человека: создаётся само, видно только ему, в него нельзя приглашать, его нельзя удалить.
    is_personal = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "пространство"
        verbose_name_plural = "пространства"
        ordering = ["created_at"]
        constraints = [
            models.UniqueConstraint(fields=["created_by"], condition=models.Q(is_personal=True), name="uniq_personal_space")
        ]

    def __str__(self) -> str:
        return self.name


class Membership(models.Model):
    space = models.ForeignKey(Space, on_delete=models.CASCADE, related_name="memberships")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="memberships")
    role = models.CharField(max_length=10, choices=Role.choices, default=Role.MEMBER)
    joined_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "участие"
        verbose_name_plural = "участники пространств"
        constraints = [models.UniqueConstraint(fields=["space", "user"], name="uniq_space_user")]
        ordering = ["joined_at"]

    @property
    def rank(self) -> int:
        return ROLE_RANK[self.role]

    def __str__(self) -> str:
        return f"{self.user} в {self.space} ({self.role})"


def new_invite_token() -> str:
    return secrets.token_urlsafe(32)


def default_invite_expiry():
    return timezone.now() + timedelta(days=settings.INVITE_TTL_DAYS)


class Invitation(models.Model):
    """Одноразовая ссылка-приглашение в пространство. Регистрация возможна только по приглашению."""

    # Пусто у приглашения в саму систему (его выдаёт администратор): человек получит только личное пространство.
    space = models.ForeignKey(Space, null=True, blank=True, on_delete=models.CASCADE, related_name="invitations")
    token = models.CharField(max_length=64, unique=True, default=new_invite_token, editable=False)
    email = models.EmailField("почта (необязательно)", blank=True)
    role = models.CharField(max_length=10, choices=Role.choices, default=Role.MEMBER)
    invited_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name="+"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField(default=default_invite_expiry)
    accepted_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    accepted_at = models.DateTimeField(null=True, blank=True)
    revoked_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        verbose_name = "приглашение"
        verbose_name_plural = "приглашения"
        ordering = ["-created_at"]

    @property
    def status(self) -> str:
        if self.accepted_at:
            return "accepted"
        if self.revoked_at:
            return "revoked"
        if self.expires_at <= timezone.now():
            return "expired"
        return "active"

    def __str__(self) -> str:
        return f"Приглашение в {self.space or 'систему'} ({self.status})"


def new_reset_token() -> str:
    return secrets.token_urlsafe(32)


class PasswordReset(models.Model):
    """Одноразовая ссылка сброса пароля, которую выдаёт администратор. Сам пароль администратор не знает и не задаёт."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="password_resets")
    token = models.CharField(max_length=64, unique=True, default=new_reset_token, editable=False)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name="+")
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()
    used_at = models.DateTimeField(null=True, blank=True)

    @property
    def status(self) -> str:
        if self.used_at:
            return "used"
        if self.expires_at <= timezone.now():
            return "expired"
        return "active"


class AuthToken(models.Model):
    """Bearer-токен для нативных мобильных клиентов. В БД хранится только SHA-256 хеш."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="auth_tokens")
    token_hash = models.CharField(max_length=64, unique=True)
    device_name = models.CharField(max_length=80, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    last_used_at = models.DateTimeField(null=True, blank=True)

    @staticmethod
    def hash_token(raw: str) -> str:
        return hashlib.sha256(raw.encode("utf-8")).hexdigest()

    @classmethod
    def issue(cls, user, device_name: str = "") -> tuple["AuthToken", str]:
        raw = secrets.token_urlsafe(32)
        obj = cls.objects.create(
            user=user,
            token_hash=cls.hash_token(raw),
            device_name=(device_name or "")[:80],
        )
        return obj, raw

    def __str__(self) -> str:
        label = self.device_name or "device"
        return f"Token({self.user_id}, {label})"
