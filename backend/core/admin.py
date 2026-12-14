from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from django.core.exceptions import PermissionDenied

from .models import Invitation, User


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    """Только учётные записи. Пароль здесь не меняют (человек сам задаёт его по ссылке сброса), настройки и содержимое не показываются."""

    ordering = ("email",)
    list_display = ("email", "display_name", "is_active", "is_staff", "date_joined")
    search_fields = ("email", "display_name")
    fieldsets = (
        (None, {"fields": ("email",)}),
        ("Профиль", {"fields": ("display_name",)}),
        ("Права", {"fields": ("is_active", "is_staff", "is_superuser")}),
        ("Даты", {"fields": ("last_login", "date_joined")}),
    )
    readonly_fields = ("last_login", "date_joined")
    add_fieldsets = ()

    def has_add_permission(self, request):
        return False  # аккаунты создаются только по приглашению

    def user_change_password(self, request, id, form_url=""):
        raise PermissionDenied


@admin.register(Invitation)
class InvitationAdmin(admin.ModelAdmin):
    list_display = ("space", "email", "role", "status", "created_at", "expires_at")
    readonly_fields = ("token",)
