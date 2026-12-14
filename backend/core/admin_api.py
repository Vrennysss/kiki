"""Раздел администратора системы: приглашения в KIKI, список пользователей с занятым местом, сброс пароля.

Администратор системы это суперпользователь (его создаёт ADMIN_EMAIL при первом запуске). Он видит только сведения об
учётных записях и занятом месте, но не содержимое чужих файлов, списков и календарей.
"""
import logging
import os
import shutil
from datetime import timedelta
from pathlib import Path

from django.conf import settings
from django.db import transaction
from django.db.models import Count, Sum
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.permissions import AllowAny, BasePermission
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from .models import Invitation, PasswordReset, User
from .serializers import InvitationSerializer, PasswordField, check_password_strength, mask_email

log = logging.getLogger(__name__)

RESET_TTL_DAYS = 3


class IsSystemAdmin(BasePermission):
    message = "Этот раздел только для администратора"

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.is_superuser)


class AdminView(APIView):
    permission_classes = [IsSystemAdmin]


# ---------------------------------------------------------------- пользователи и занятое место

def _image_bytes_by_owner() -> dict[int, int]:
    """Сколько места занимают картинки желаний у каждого человека (размер берётся с диска)."""
    from wishlists.models import WishItem

    root = Path(settings.MEDIA_ROOT)
    totals: dict[int, int] = {}
    for owner_id, name in WishItem.objects.exclude(image="").values_list("wishlist__owner_id", "image"):
        try:
            totals[owner_id] = totals.get(owner_id, 0) + os.path.getsize(root / name)
        except OSError:
            continue
    return totals


def user_rows() -> list[dict]:
    from vault.models import VaultFile

    vault = {
        row["owner_id"]: row
        for row in VaultFile.objects.values("owner_id").annotate(n=Count("id"), size=Sum("size"))
    }
    images = _image_bytes_by_owner()
    rows = []
    for u in User.objects.order_by("date_joined", "id"):
        v = vault.get(u.pk, {})
        vault_bytes = v.get("size") or 0
        image_bytes = images.get(u.pk, 0)
        rows.append(
            {
                "id": u.pk,
                "email": u.email,
                "display_name": u.display_name,
                "is_admin": u.is_superuser,
                "is_active": u.is_active,
                "date_joined": u.date_joined.isoformat(),
                "last_login": u.last_login.isoformat() if u.last_login else None,
                "files": v.get("n", 0),
                "vault_bytes": vault_bytes,
                "image_bytes": image_bytes,
                "total_bytes": vault_bytes + image_bytes,
            }
        )
    return rows


class AdminUsersView(AdminView):
    def get(self, request):
        rows = user_rows()
        media = Path(settings.MEDIA_ROOT)
        try:
            disk = shutil.disk_usage(media if media.exists() else media.parent)
            disk_info = {"total": disk.total, "used": disk.used, "free": disk.free}
        except OSError:
            disk_info = None
        return Response(
            {
                "users": rows,
                "total_bytes": sum(r["total_bytes"] for r in rows),
                "quota_bytes": settings.VAULT_USER_QUOTA_BYTES,
                "disk": disk_info,
            }
        )


# ---------------------------------------------------------------- приглашения в систему

class AdminInviteCreateSerializer(serializers.Serializer):
    email = serializers.EmailField(required=False, allow_blank=True, default="")
    days = serializers.IntegerField(min_value=1, max_value=60, required=False)


class AdminInvitationsView(AdminView):
    """Одноразовые ссылки, по которым можно создать аккаунт. Человек получает только личное пространство."""

    def get(self, request):
        invites = Invitation.objects.filter(space__isnull=True).select_related("invited_by", "accepted_by")[:100]
        data = InvitationSerializer(invites, many=True).data
        for row, inv in zip(data, invites):
            row["accepted_by_name"] = inv.accepted_by.display_name if inv.accepted_by else None
        return Response(data)

    def post(self, request):
        ser = AdminInviteCreateSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        data = ser.validated_data
        email = data["email"].lower()
        if email and User.objects.filter(email=email).exists():
            raise ValidationError({"email": ["Аккаунт с такой почтой уже есть"]})
        kwargs = {"space": None, "email": email, "invited_by": request.user}
        if "days" in data:
            kwargs["expires_at"] = timezone.now() + timedelta(days=data["days"])
        invite = Invitation.objects.create(**kwargs)
        return Response(InvitationSerializer(invite).data, status=status.HTTP_201_CREATED)


class AdminInvitationDetailView(AdminView):
    def delete(self, request, invite_id):
        try:
            invite = Invitation.objects.get(pk=invite_id, space__isnull=True)
        except (Invitation.DoesNotExist, ValueError):
            raise NotFound("Приглашение не найдено")
        if invite.status == "active":
            invite.revoked_at = timezone.now()
            invite.save(update_fields=["revoked_at"])
        return Response(status=status.HTTP_204_NO_CONTENT)


# ---------------------------------------------------------------- сброс пароля

class AdminResetPasswordView(AdminView):
    """Выдаёт одноразовую ссылку, по которой человек сам задаёт новый пароль. Старый пароль работает, пока ссылку не использовали."""

    def post(self, request, user_id):
        try:
            target = User.objects.get(pk=user_id)
        except (User.DoesNotExist, ValueError):
            raise NotFound("Пользователь не найден")
        if not target.is_active:
            raise ValidationError({"detail": "Аккаунт отключён"})
        # Прежние неиспользованные ссылки перестают работать.
        PasswordReset.objects.filter(user=target, used_at__isnull=True).update(used_at=timezone.now())
        reset = PasswordReset.objects.create(user=target, created_by=request.user, expires_at=timezone.now() + timedelta(days=RESET_TTL_DAYS))
        log.info("Администратор %s выдал ссылку сброса пароля для %s", request.user.email, target.email)
        return Response({"token": reset.token, "expires_at": reset.expires_at.isoformat(), "email": target.email}, status=status.HTTP_201_CREATED)


class PasswordResetPreviewView(APIView):
    permission_classes = [AllowAny]
    authentication_classes: list = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "invite"

    def get(self, request, token):
        reset = PasswordReset.objects.select_related("user").filter(token=token).first()
        if reset is None:
            raise NotFound("Ссылка не найдена")
        return Response({"status": reset.status, "display_name": reset.user.display_name, "email_hint": mask_email(reset.user.email)})


class PasswordResetConfirmSerializer(serializers.Serializer):
    password = PasswordField()


class PasswordResetConfirmView(APIView):
    permission_classes = [AllowAny]
    authentication_classes: list = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "invite"

    @transaction.atomic
    def post(self, request, token):
        # Блокировка строки: по одной ссылке пароль можно задать только один раз, даже при одновременных запросах.
        reset = PasswordReset.objects.select_related("user").select_for_update(of=("self",)).filter(token=token).first()
        if reset is None:
            raise NotFound("Ссылка не найдена")
        if reset.status != "active":
            raise ValidationError({"detail": "Ссылка больше не действует. Попросите администратора выдать новую", "code": reset.status})
        ser = PasswordResetConfirmSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        user = reset.user
        check_password_strength(ser.validated_data["password"], user)
        user.set_password(ser.validated_data["password"])  # старые сессии перестают действовать: хеш пароля входит в их проверку
        user.save(update_fields=["password"])
        reset.used_at = timezone.now()
        reset.save(update_fields=["used_at"])
        return Response(status=status.HTTP_204_NO_CONTENT)


