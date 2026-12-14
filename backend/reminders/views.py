from datetime import time
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from django.conf import settings
from rest_framework import serializers, status
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from .models import PushDevice, ReminderPrefs
from .push import endpoint_allowed, get_vapid, send_to_device

EVENT_LEADS = (0, 5, 10, 15, 30, 60, 120, 1440)


def get_prefs(user) -> ReminderPrefs:
    return ReminderPrefs.objects.get_or_create(user=user)[0]


def prefs_payload(prefs: ReminderPrefs) -> dict:
    return {
        "event_lead": prefs.event_lead,
        "digest_on": prefs.digest_on,
        "digest_time": prefs.digest_time.strftime("%H:%M"),
        "timezone": prefs.timezone,
    }


def device_payload(device: PushDevice) -> dict:
    return {"id": device.pk, "name": device.name, "created_at": device.created_at, "last_ok_at": device.last_ok_at}


def check_timezone(value: str) -> str:
    try:
        ZoneInfo(value)
    except (ZoneInfoNotFoundError, ValueError, OSError):
        raise serializers.ValidationError("Неизвестный часовой пояс")
    return value


class PrefsSerializer(serializers.Serializer):
    event_lead = serializers.ChoiceField(choices=EVENT_LEADS, required=False)
    digest_on = serializers.BooleanField(required=False)
    digest_time = serializers.TimeField(required=False, input_formats=["%H:%M"])
    timezone = serializers.CharField(required=False, max_length=64, validators=[check_timezone])


class DeviceSerializer(serializers.Serializer):
    endpoint = serializers.CharField(max_length=1000)
    p256dh = serializers.CharField(max_length=200)
    auth = serializers.CharField(max_length=100)
    name = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")
    timezone = serializers.CharField(required=False, max_length=64, validators=[check_timezone])

    def validate_endpoint(self, value):
        if not endpoint_allowed(value):
            raise serializers.ValidationError("Этот адрес не похож на push-сервис браузера")
        return value


class RemindersView(APIView):
    """Всё для экрана настроек: доступно ли это на сервере, настройки и устройства."""

    def get(self, request):
        return Response(
            {
                "public_key": get_vapid()[0],
                "prefs": prefs_payload(get_prefs(request.user)),
                "devices": [device_payload(d) for d in request.user.push_devices.all()],
            }
        )


class PrefsView(APIView):
    def patch(self, request):
        ser = PrefsSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        prefs = get_prefs(request.user)
        for field, value in ser.validated_data.items():
            setattr(prefs, field, value if field != "digest_time" else time(value.hour, value.minute))
        prefs.save()
        return Response(prefs_payload(prefs))


class DevicesView(APIView):
    def post(self, request):
        ser = DeviceSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        data = ser.validated_data
        user = request.user
        existing = PushDevice.objects.filter(endpoint=data["endpoint"]).first()
        if existing is None and user.push_devices.count() >= settings.MAX_DEVICES_PER_USER:
            raise ValidationError({"detail": f"Не больше {settings.MAX_DEVICES_PER_USER} устройств. Удалите ненужные."})
        # Тот же браузер мог быть подписан другим человеком: подписка переходит к тому, кто вошёл сейчас.
        device, _ = PushDevice.objects.update_or_create(
            endpoint=data["endpoint"],
            defaults={"user": user, "p256dh": data["p256dh"], "auth": data["auth"], "name": data["name"], "failures": 0},
        )
        prefs = get_prefs(user)
        if "timezone" in data:
            prefs.timezone = data["timezone"]
            prefs.save(update_fields=["timezone"])
        return Response(device_payload(device), status=status.HTTP_201_CREATED)


class DeviceDetailView(APIView):
    def _device(self, request, device_id) -> PushDevice:
        device = request.user.push_devices.filter(pk=device_id).first()
        if device is None:
            raise NotFound("Устройство не найдено")
        return device

    def delete(self, request, device_id):
        self._device(request, device_id).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class DeviceTestView(DeviceDetailView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "push_test"

    def post(self, request, device_id):
        device = self._device(request, device_id)
        payload = {"title": "KIKI на связи", "body": "Напоминания работают. Теперь вы ничего не забудете.", "url": "/", "tag": "test"}
        return Response({"sent": send_to_device(device, payload)})
