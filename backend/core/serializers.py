import json

from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from .models import Invitation

User = get_user_model()

MAX_PREFS_BYTES = 8 * 1024


class UserSerializer(serializers.ModelSerializer):
    is_admin = serializers.SerializerMethodField()
    avatar = serializers.CharField(source="avatar_url", read_only=True)

    def get_is_admin(self, obj: User) -> bool:
        return obj.is_superuser

    class Meta:
        model = User
        fields = ["id", "email", "display_name", "prefs", "date_joined", "is_admin", "avatar"]
        read_only_fields = ["id", "email", "date_joined", "is_admin", "avatar"]

    def validate_display_name(self, value: str) -> str:
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Введите имя")
        return value

    def validate_prefs(self, value):
        if not isinstance(value, dict):
            raise serializers.ValidationError("Настройки должны быть объектом")
        if len(json.dumps(value, ensure_ascii=False).encode()) > MAX_PREFS_BYTES:
            raise serializers.ValidationError("Слишком много настроек")
        return value


class PasswordField(serializers.CharField):
    def __init__(self, **kwargs):
        kwargs.setdefault("write_only", True)
        kwargs.setdefault("trim_whitespace", False)
        kwargs.setdefault("max_length", 128)
        super().__init__(**kwargs)


def check_password_strength(password: str, user=None) -> str:
    try:
        validate_password(password, user=user)
    except DjangoValidationError as exc:
        raise serializers.ValidationError(list(exc.messages))
    return password


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = PasswordField()


class PasswordChangeSerializer(serializers.Serializer):
    old_password = PasswordField()
    new_password = PasswordField()


class AcceptInviteSerializer(serializers.Serializer):
    """Поля нужны только тому, у кого ещё нет аккаунта."""

    email = serializers.EmailField(required=False)
    display_name = serializers.CharField(max_length=60, required=False, allow_blank=True)
    password = PasswordField(required=False)


class InvitationSerializer(serializers.ModelSerializer):
    status = serializers.CharField(read_only=True)
    invited_by_name = serializers.CharField(source="invited_by.display_name", read_only=True, default=None)

    class Meta:
        model = Invitation
        fields = ["id", "token", "email", "status", "invited_by_name", "created_at", "expires_at"]
        read_only_fields = ["id", "token", "status", "created_at", "expires_at"]


def mask_email(email: str) -> str:
    name, _, domain = email.partition("@")
    return f"{name[:1]}{'*' * max(len(name) - 1, 1)}@{domain}" if domain else email
