"""Страница по ссылке: открывается без входа. Знание токена и есть доступ, поэтому всё здесь настороже."""
import secrets

from django.contrib.auth.hashers import check_password
from django.core.cache import cache
from django.db.models import F
from django.utils import timezone
from rest_framework import status
from rest_framework.exceptions import APIException, NotFound, Throttled, ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import BaseThrottle, ScopedRateThrottle
from rest_framework.views import APIView

from .models import WishItem, Wishlist
from .serializers import GuestReserveSerializer, public_item_payload
from .views import image_response

PASSWORD_HEADER = "HTTP_X_WISHLIST_PASSWORD"
GUEST_KEY_HEADER = "HTTP_X_GUEST_KEY"
MAX_PASSWORD_FAILURES = 10
FAILURE_WINDOW = 10 * 60


class PasswordRequired(APIException):
    status_code = status.HTTP_401_UNAUTHORIZED
    default_detail = "Вишлист защищён паролем"
    default_code = "password_required"

    def __init__(self, detail=None, code=None):
        # Словарь попадает в ответ как есть: фронтенду нужен код, чтобы отличить «нужен пароль» от «пароль неверный».
        super().__init__({"detail": detail or self.default_detail, "code": self.default_code})


class PasswordWrong(PasswordRequired):
    default_detail = "Пароль не подошёл"
    default_code = "password_wrong"


def _client_ip(request) -> str:
    return BaseThrottle().get_ident(request)


def load_public(request, token: str) -> Wishlist:
    """Находит вишлист по токену и проверяет срок и пароль. Любая неудача с токеном это 404: ничего не раскрываем."""
    wishlist = Wishlist.objects.select_related("owner").filter(link_token=token).first() if token else None
    if wishlist is None or (wishlist.link_expires_at and wishlist.link_expires_at <= timezone.now()):
        raise NotFound("Ссылка не работает. Возможно, автор её отозвал или срок вышел")
    if wishlist.link_password:
        given = request.META.get(PASSWORD_HEADER, "")
        if not given:
            raise PasswordRequired()
        key = f"wishpw:{_client_ip(request)}:{wishlist.pk}"
        failures = cache.get(key, 0)
        if failures >= MAX_PASSWORD_FAILURES:
            raise Throttled(wait=FAILURE_WINDOW, detail="Слишком много неверных паролей. Подождите несколько минут")
        if not check_password(given, wishlist.link_password):
            cache.set(key, failures + 1, FAILURE_WINDOW)
            raise PasswordWrong()
        cache.delete(key)
    return wishlist


class PublicView(APIView):
    authentication_classes: list = []
    permission_classes = [AllowAny]

    def finalize_response(self, request, response, *args, **kwargs):
        response = super().finalize_response(request, response, *args, **kwargs)
        # Страницу с токеном не индексируют и не кешируют общими кешами; из адреса токен нигде не утекает.
        response["X-Robots-Tag"] = "noindex, nofollow, noarchive"
        response["Referrer-Policy"] = "no-referrer"
        if "Cache-Control" not in response:
            response["Cache-Control"] = "private, no-store"
        return response


class PublicWishlistView(PublicView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "public"

    def get(self, request, token):
        wishlist = load_public(request, token)
        Wishlist.objects.filter(pk=wishlist.pk).update(link_views=F("link_views") + 1, link_last_view=timezone.now())
        return Response(
            {
                "name": wishlist.name,
                "note": wishlist.note,
                "color": wishlist.color,
                "owner_name": wishlist.owner.display_name,
                "items": [public_item_payload(i, token) for i in wishlist.items.all()],
            }
        )


class PublicImageView(PublicView):
    def get(self, request, token, item_id):
        wishlist = load_public(request, token)
        item = WishItem.objects.filter(pk=item_id, wishlist=wishlist).first()
        if item is None:
            raise NotFound("Желание не найдено")
        return image_response(item)


class PublicReserveView(PublicView):
    """Гость выбирает подарок. Автор списка этого не видит, имя гостя видят только участники списка."""

    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "public_reserve"

    def _item(self, request, token, item_id) -> WishItem:
        wishlist = load_public(request, token)
        item = WishItem.objects.filter(pk=item_id, wishlist=wishlist).first()
        if item is None:
            raise NotFound("Желание не найдено")
        return item

    def post(self, request, token, item_id):
        item = self._item(request, token, item_id)
        if item.given_at:
            raise ValidationError({"detail": "Этот подарок уже подарен"})
        ser = GuestReserveSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        key = secrets.token_hex(16)
        taken = WishItem.objects.filter(pk=item.pk, reserved_at__isnull=True).update(
            reserved_at=timezone.now(), reserved_by=None, reserved_name=ser.validated_data["name"], reserved_key=key
        )
        if not taken:
            raise ValidationError({"detail": "Этот подарок уже выбрали"})
        return Response({"key": key}, status=status.HTTP_201_CREATED)

    def delete(self, request, token, item_id):
        item = self._item(request, token, item_id)
        key = request.META.get(GUEST_KEY_HEADER, "")
        if key:  # без ключа отменить чужой выбор нельзя
            WishItem.objects.filter(pk=item.pk, reserved_key=key).update(
                reserved_at=None, reserved_name="", reserved_key=""
            )
        return Response(status=status.HTTP_204_NO_CONTENT)
