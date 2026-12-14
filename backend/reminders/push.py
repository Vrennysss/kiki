"""Ключи VAPID и отправка Web Push."""
import base64
import json
import logging
from urllib.parse import urlsplit

from cryptography.hazmat.primitives import serialization
from django.conf import settings
from django.db import IntegrityError, transaction
from django.utils import timezone
from py_vapid import Vapid
from pywebpush import WebPushException, webpush

from .models import PushDevice, VapidKey

log = logging.getLogger(__name__)

# После стольких неудач подряд подписку считаем мёртвой.
MAX_FAILURES = 5


def _b64(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def generate_vapid() -> tuple[str, str]:
    """Новая пара ключей: (публичный для браузера, приватный)."""
    vapid = Vapid()
    vapid.generate_keys()
    public = vapid.public_key.public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)
    private = vapid.private_key.private_numbers().private_value.to_bytes(32, "big")
    return _b64(public), _b64(private)


def get_vapid() -> tuple[str, str]:
    """Ключи из окружения, а если их там нет, созданные приложением и сохранённые в базе."""
    if settings.VAPID_PUBLIC_KEY and settings.VAPID_PRIVATE_KEY:
        return settings.VAPID_PUBLIC_KEY, settings.VAPID_PRIVATE_KEY
    row = VapidKey.objects.first()
    if row is None:
        public, private = generate_vapid()
        try:
            with transaction.atomic():
                row = VapidKey.objects.create(pk=1, public_key=public, private_key=private)
        except IntegrityError:  # параллельный процесс успел раньше
            row = VapidKey.objects.get(pk=1)
    return row.public_key, row.private_key


def endpoint_allowed(endpoint: str) -> bool:
    """Только https и только адреса известных push-сервисов: иначе сервер можно заставить ходить в свою сеть."""
    try:
        parts = urlsplit(endpoint)
        host = (parts.hostname or "").lower()
        port = parts.port
    except ValueError:
        return False
    if parts.scheme != "https" or port not in (None, 443) or parts.username or parts.password:
        return False
    return any(host == allowed or host.endswith("." + allowed) for allowed in settings.PUSH_ALLOWED_HOSTS)


def send_to_device(device: PushDevice, payload: dict) -> bool:
    """Отправляет одно уведомление. Мёртвые подписки удаляет. True, если сервис принял сообщение."""
    _, private = get_vapid()
    try:
        webpush(
            subscription_info={"endpoint": device.endpoint, "keys": {"p256dh": device.p256dh, "auth": device.auth}},
            data=json.dumps(payload, ensure_ascii=False),
            vapid_private_key=Vapid.from_raw(private.encode()),
            vapid_claims={"sub": settings.VAPID_SUBJECT},
            ttl=60 * 60,
            timeout=10,
        )
    except WebPushException as exc:
        status = getattr(exc.response, "status_code", None)
        if status in (404, 410):  # подписку отозвали в браузере
            device.delete()
            return False
        log.warning("Push не доставлен (устройство %s, код %s): %s", device.pk, status, exc)
    except Exception:  # сеть, битые ключи: одно устройство не должно ронять рассылку
        log.exception("Push не отправлен (устройство %s)", device.pk)
    else:
        PushDevice.objects.filter(pk=device.pk).update(last_ok_at=timezone.now(), failures=0)
        return True
    device.failures += 1
    if device.failures >= MAX_FAILURES:
        device.delete()
    else:
        PushDevice.objects.filter(pk=device.pk).update(failures=device.failures)
    return False


def send_to_user(user, payload: dict) -> int:
    """Шлёт на все устройства человека, возвращает, на сколько удалось."""
    return sum(send_to_device(device, payload) for device in list(user.push_devices.all()))
