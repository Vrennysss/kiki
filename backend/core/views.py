from django.contrib.auth import authenticate, get_user_model, login, logout
from django.db import transaction
from django.http import FileResponse
from django.middleware.csrf import get_token
from django.utils import timezone
from rest_framework import status
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from .avatars import delete_avatar, open_avatar, process_avatar, save_avatar
from .models import AuthToken, Invitation
from .services import ensure_personal_space
from .serializers import (
    AcceptInviteSerializer,
    LoginSerializer,
    PasswordChangeSerializer,
    UserSerializer,
    check_password_strength,
    mask_email,
)

User = get_user_model()


# ---------------------------------------------------------------- auth

class CsrfView(APIView):
    """Выдаёт CSRF-cookie; фронтенд вызывает при старте."""

    permission_classes = [AllowAny]

    def get(self, request):
        return Response({"csrf": get_token(request)})


class LoginView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "login"

    def post(self, request):
        ser = LoginSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        user = authenticate(request, username=ser.validated_data["email"].lower(), password=ser.validated_data["password"])
        if user is None or not user.is_active:
            # Одинаковый ответ для неверной почты и неверного пароля.
            raise ValidationError({"detail": "Неверная почта или пароль"})
        login(request, user)
        return Response(UserSerializer(user).data)


class LogoutView(APIView):
    def post(self, request):
        logout(request)
        return Response(status=status.HTTP_204_NO_CONTENT)


class TokenAuthView(APIView):
    """Выдача и отзыв Bearer-токенов для нативных мобильных клиентов."""

    throttle_scope = "login"

    def get_permissions(self):
        if self.request.method == "POST":
            return [AllowAny()]
        return [IsAuthenticated()]

    def get_throttles(self):
        if self.request.method == "POST":
            return [ScopedRateThrottle()]
        return []

    def post(self, request):
        ser = LoginSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        user = authenticate(
            request,
            username=ser.validated_data["email"].lower(),
            password=ser.validated_data["password"],
        )
        if user is None or not user.is_active:
            raise ValidationError({"detail": "Неверная почта или пароль"})
        raw_device = request.data.get("device_name", "")
        device_name = raw_device.strip()[:80] if isinstance(raw_device, str) else ""
        _, raw_token = AuthToken.issue(user, device_name)
        return Response(
            {"token": raw_token, "user": UserSerializer(user).data},
            status=status.HTTP_201_CREATED,
        )

    def delete(self, request):
        if isinstance(request.auth, AuthToken):
            request.auth.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class MeView(APIView):
    def get(self, request):
        return Response(UserSerializer(request.user).data)

    def patch(self, request):
        ser = UserSerializer(request.user, data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        ser.save()
        return Response(ser.data)


class MeAvatarView(APIView):
    def post(self, request):
        upload = request.FILES.get("file") or request.FILES.get("image")
        if upload is None:
            raise ValidationError({"detail": "Приложите картинку"})
        name = save_avatar(process_avatar(upload))
        user = request.user
        old = user.avatar
        user.avatar = name
        user.avatar_version += 1
        user.save(update_fields=["avatar", "avatar_version"])
        if old:
            delete_avatar(old)
        return Response(UserSerializer(user).data)

    def delete(self, request):
        user = request.user
        old = user.avatar
        if old:
            user.avatar = ""
            user.save(update_fields=["avatar"])
            delete_avatar(old)
        return Response(UserSerializer(user).data)


class UserAvatarView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, user_id):
        try:
            user = User.objects.only("avatar").get(pk=user_id)
        except User.DoesNotExist:
            raise NotFound("Аватар не найден")
        if not user.avatar:
            raise NotFound("Аватар не найден")
        try:
            response = FileResponse(open_avatar(user.avatar), content_type="image/webp")
        except OSError:
            raise NotFound("Аватар не найден")
        response["Cache-Control"] = "private, max-age=31536000, immutable"
        response["X-Content-Type-Options"] = "nosniff"
        response["Content-Security-Policy"] = "default-src 'none'; sandbox"
        return response


class PasswordChangeView(APIView):
    def post(self, request):
        ser = PasswordChangeSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        if not request.user.check_password(ser.validated_data["old_password"]):
            raise ValidationError({"old_password": ["Текущий пароль неверный"]})
        check_password_strength(ser.validated_data["new_password"], request.user)
        request.user.set_password(ser.validated_data["new_password"])
        request.user.save(update_fields=["password"])
        login(request, request.user)  # сессия остаётся живой после смены пароля
        return Response(status=status.HTTP_204_NO_CONTENT)


# ---------------------------------------------------------------- люди

class PeopleView(APIView):
    """Все действующие пользователи, кроме меня: из них выбирают, с кем делиться. Почта видна только в маске, чтобы различать тёзок."""

    def get(self, request):
        users = User.objects.filter(is_active=True).exclude(pk=request.user.pk).order_by("display_name", "id")
        out = []
        for u in users:
            kiki = (u.prefs or {}).get("kiki")
            color = kiki.get("color") if isinstance(kiki, dict) else None
            out.append(
                {
                    "user_id": u.pk,
                    "display_name": u.display_name,
                    "email_hint": mask_email(u.email),
                    "color": color if isinstance(color, str) else None,
                    "avatar": u.avatar_url,
                }
            )
        return Response(out)


# ---------------------------------------------------------------- приглашения в систему

def _active_invite_or_404(token: str, *, lock: bool = False) -> Invitation:
    qs = Invitation.objects.select_related("invited_by")
    if lock:  # два одновременных запроса по одной ссылке не должны создать два аккаунта
        qs = qs.select_for_update(of=("self",))
    try:
        return qs.get(token=token, space__isnull=True)
    except Invitation.DoesNotExist:
        raise NotFound("Приглашение не найдено")


class InvitationPreviewView(APIView):
    """Что человек видит, открыв ссылку, до входа."""

    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "invite"

    def get(self, request, token):
        invite = _active_invite_or_404(token)
        return Response(
            {
                "status": invite.status,
                "inviter_name": invite.invited_by.display_name if invite.invited_by else None,
                "email_hint": mask_email(invite.email) if invite.email else None,
                "account_exists": bool(invite.email) and User.objects.filter(email=invite.email).exists(),
            }
        )


class InvitationAcceptView(APIView):
    """Одноразовая ссылка администратора: по ней создают аккаунт."""

    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "invite"

    @transaction.atomic
    def post(self, request, token):
        invite = _active_invite_or_404(token, lock=True)
        if request.user.is_authenticated:
            raise ValidationError({"detail": "Это приглашение создать новый аккаунт, а он у вас уже есть"})
        if invite.status != "active":
            raise ValidationError({"detail": "Приглашение больше не действует", "code": invite.status})
        ser = AcceptInviteSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        data = ser.validated_data
        email = (invite.email or data.get("email") or "").lower()
        if not email or not data.get("password") or not (data.get("display_name") or "").strip():
            raise ValidationError({"detail": "Укажите почту, имя и пароль"})
        if invite.email and data.get("email") and data["email"].lower() != invite.email:
            raise ValidationError({"email": ["Приглашение выписано на другую почту"]})
        if User.objects.filter(email=email).exists():
            return Response(
                {"code": "account_exists", "detail": "Такой аккаунт уже есть. Войдите в него"},
                status=status.HTTP_409_CONFLICT,
            )
        probe = User(email=email, display_name=data["display_name"].strip())
        check_password_strength(data["password"], probe)
        user = User.objects.create_user(email=email, password=data["password"], display_name=probe.display_name)
        login(request, user)
        ensure_personal_space(user)
        invite.accepted_by = user
        invite.accepted_at = timezone.now()
        invite.save(update_fields=["accepted_by", "accepted_at"])
        return Response(UserSerializer(user).data, status=status.HTTP_201_CREATED)
