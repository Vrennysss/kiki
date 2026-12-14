from datetime import timedelta

from django.utils import timezone
from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import AuthenticationFailed

from .models import AuthToken

LAST_USED_UPDATE_INTERVAL = timedelta(minutes=5)


class BearerTokenAuthentication(BaseAuthentication):
    """Аутентификация по заголовку `Authorization: Bearer <token>` для мобильных клиентов."""

    keyword = "Bearer"

    def authenticate(self, request):
        auth = request.META.get("HTTP_AUTHORIZATION", "")
        if not auth:
            return None
        parts = auth.split()
        if not parts or parts[0] != self.keyword:
            return None
        if len(parts) != 2 or not parts[1]:
            raise AuthenticationFailed("Недействительный токен")

        raw_token = parts[1]
        token_hash = AuthToken.hash_token(raw_token)
        try:
            token = AuthToken.objects.select_related("user").get(token_hash=token_hash)
        except AuthToken.DoesNotExist:
            raise AuthenticationFailed("Недействительный токен")

        if not token.user.is_active:
            raise AuthenticationFailed("Недействительный токен")

        now = timezone.now()
        if token.last_used_at is None or (now - token.last_used_at) >= LAST_USED_UPDATE_INTERVAL:
            AuthToken.objects.filter(pk=token.pk).update(last_used_at=now)
            token.last_used_at = now

        return (token.user, token)

    def authenticate_header(self, request):
        auth = request.META.get("HTTP_AUTHORIZATION", "")
        if auth.split()[:1] == [self.keyword]:
            return self.keyword
        return None
