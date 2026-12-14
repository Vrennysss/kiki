import logging
import re
from datetime import timedelta

from django.conf import settings
from django.db import transaction
from django.db.models import Count, Sum
from django.http import StreamingHttpResponse
from django.utils import timezone
from django.utils.http import content_disposition_header
from rest_framework import serializers, status
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from core.icons import IconField
from core.models import SpaceColor
from core.services import ensure_personal_space
from core.sharing import check_invitees
from tasks.models import ListStatus

from . import crypto, storage
from .access import active_share_q, load_own_file, load_readable_file, load_zone
from .groups import resolve_group, resolve_zone_group
from .models import FileShare, VaultFile, Zone, ZoneMember

log = logging.getLogger(__name__)

_CONTROL = re.compile(r"[\x00-\x1f\x7f]")


def clean_name(raw: str) -> str:
    """Имя файла без путей и управляющих символов; расширение сохраняется при обрезке."""
    name = _CONTROL.sub("", raw or "").replace("\\", "/").rsplit("/", 1)[-1]
    name = " ".join(name.split()).strip(". ")
    if not name:
        return "Файл"
    if len(name) > 200:
        stem, dot, ext = name.rpartition(".")
        ext = ("." + ext) if dot and len(ext) <= 12 else ""
        name = (name[: 200 - len(ext)] + ext) if ext else name[:200]
    return name


# ---------------------------------------------------------------- сериализаторы

class FilePatchSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=200, required=False)
    # id личной группы или null, чтобы вынуть файл из группы
    group_id = serializers.IntegerField(required=False, allow_null=True)


class ShareSerializer(serializers.Serializer):
    # 0 это постоянный доступ, остальное срок в днях
    expires_days = serializers.ChoiceField(choices=[0, 1, 7, 30], default=7)
    # группа зоны, в которую попадёт файл; не указано значит оставить как есть
    group_id = serializers.IntegerField(required=False, allow_null=True)


class ShareGroupSerializer(serializers.Serializer):
    group_id = serializers.IntegerField(allow_null=True)


class ZoneWriteSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=80, required=False)
    color = serializers.ChoiceField(choices=SpaceColor.choices, required=False)
    icon = IconField(required=False)

    def validate_name(self, value: str) -> str:
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Назовите зону")
        return value


class ZoneCreateSerializer(ZoneWriteSerializer):
    name = serializers.CharField(max_length=80)
    invite_user_ids = serializers.ListField(child=serializers.IntegerField(), required=False, allow_empty=True, max_length=50)


class InviteSerializer(serializers.Serializer):
    user_ids = serializers.ListField(child=serializers.IntegerField(), allow_empty=False, max_length=50)


class RespondSerializer(serializers.Serializer):
    accept = serializers.BooleanField()


# ---------------------------------------------------------------- представление

def share_payload(share: FileShare) -> dict:
    expires = share.expires_at
    return {
        "zone_id": share.zone_id,
        "zone_name": share.zone.name,
        "color": share.zone.color,
        "icon": share.zone.icon,
        "expires_at": expires.isoformat() if expires else None,
        "expired": bool(expires and expires <= timezone.now()),
        "group_id": share.group_id,
    }


def file_payload(file: VaultFile) -> dict:
    """Файл для его владельца: со списком зон, в которые он добавлен."""
    return {
        "id": file.pk,
        "name": file.name,
        "size": file.size,
        "mime": file.mime,
        "created_at": file.created_at.isoformat(),
        "group_id": file.group_id,
        "shares": [share_payload(s) for s in file.shares.all()],
    }


def zone_file_payload(share: FileShare, user) -> dict:
    file = share.file
    return {
        "id": file.pk,
        "name": file.name,
        "size": file.size,
        "mime": file.mime,
        "created_at": file.created_at.isoformat(),
        "owner_id": file.owner_id,
        "owner_name": file.owner.display_name,
        "mine": file.owner_id == user.id,
        "expires_at": share.expires_at.isoformat() if share.expires_at else None,
        "group_id": share.group_id,
    }


def member_payload(m) -> dict:
    kiki = (m.user.prefs or {}).get("kiki")
    color = kiki.get("color") if isinstance(kiki, dict) else None
    return {
        "user_id": m.user_id,
        "display_name": m.user.display_name,
        "role": "view",
        "status": m.status,
        "color": color if isinstance(color, str) else None,
        "avatar": m.user.avatar_url,
    }


def zone_payload(zone: Zone, user) -> dict:
    members = list(zone.members.all())
    mine = next((m for m in members if m.user_id == user.id), None)
    pending = mine is not None and mine.status != ListStatus.OK
    return {
        "id": zone.pk,
        "name": zone.name,
        "color": zone.color,
        "icon": zone.icon,
        "owner_id": zone.owner_id,
        "is_owner": zone.owner_id == user.id,
        "my_status": mine.status if mine else None,
        # Приглашённый, но не согласившийся, видит только карточку: без количества файлов.
        "files": 0 if pending else getattr(zone, "files_count", 0),
        "members": [member_payload(m) for m in members],
        "created_at": zone.created_at.isoformat(),
    }


def _zones():
    return Zone.objects.annotate(
        files_count=Count("shares", filter=active_share_q("shares__"), distinct=True)
    ).prefetch_related("members__user")


def _zone_payload(user, zone_id) -> dict:
    return zone_payload(_zones().get(pk=zone_id), user)


def used_bytes(user) -> int:
    """Занятое место: файлы хранилища и картинки из заметок делят одну квоту."""
    from notes.models import NoteImage

    files = VaultFile.objects.filter(owner=user).aggregate(s=Sum("size"))["s"] or 0
    images = NoteImage.objects.filter(owner=user).aggregate(s=Sum("size"))["s"] or 0
    return files + images


def quota_payload(user) -> dict:
    used = used_bytes(user)
    return {"used": used, "limit": settings.VAULT_USER_QUOTA_BYTES, "max_file": settings.VAULT_MAX_FILE_BYTES}


# ---------------------------------------------------------------- мои файлы

class FilesView(APIView):
    def get(self, request):
        files = VaultFile.objects.filter(owner=request.user).prefetch_related("shares__zone")
        return Response({"files": [file_payload(f) for f in files], "quota": quota_payload(request.user)})

    def post(self, request):
        upload = request.FILES.get("file")
        if upload is None:
            raise ValidationError({"detail": "Приложите файл"})
        if upload.size > settings.VAULT_MAX_FILE_BYTES:
            raise ValidationError({"detail": f"Файл больше {settings.VAULT_MAX_FILE_BYTES // (1024 * 1024)} МБ"})
        mine = VaultFile.objects.filter(owner=request.user)
        if mine.count() >= settings.MAX_VAULT_FILES_PER_USER:
            raise ValidationError({"detail": f"Не больше {settings.MAX_VAULT_FILES_PER_USER} файлов"})
        if used_bytes(request.user) + upload.size > settings.VAULT_USER_QUOTA_BYTES:
            raise ValidationError({"detail": "Не хватает места в вашем хранилище. Удалите ненужные файлы"})

        group = resolve_group(request.user, request.data.get("group_id"))
        dek = crypto.new_data_key()
        blob = storage.new_name()
        try:
            path = storage.path_of(blob)
            with open(path, "wb") as out:
                size = crypto.encrypt_stream(upload.chunks(crypto.CHUNK), out, dek)
            file = VaultFile.objects.create(
                space=ensure_personal_space(request.user),
                owner=request.user,
                name=clean_name(request.data.get("name") or upload.name),
                size=size,
                mime=(upload.content_type or "")[:100],
                storage_name=blob,
                wrapped_key=crypto.wrap_key(dek),
                group=group,
            )
        except OSError:
            storage.delete_blob(blob)
            log.exception("Не удалось записать файл хранилища (каталог данных недоступен для записи или нет места)")
            return Response(
                {"detail": "Не удалось сохранить файл на сервере: нет места или каталог данных недоступен для записи. Сообщите администратору"},
                status=status.HTTP_507_INSUFFICIENT_STORAGE,
            )
        except Exception:
            storage.delete_blob(blob)  # недописанный файл не оставляем
            raise
        return Response(file_payload(file), status=status.HTTP_201_CREATED)


class FileDetailView(APIView):
    def patch(self, request, file_id):
        file = load_own_file(request.user, file_id)
        ser = FilePatchSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        data = ser.validated_data
        if "name" in data:
            file.name = clean_name(data["name"])
        if "group_id" in data:
            file.group = resolve_group(request.user, data["group_id"])
        file.save(update_fields=["name", "group"])
        file = VaultFile.objects.prefetch_related("shares__zone").get(pk=file.pk)
        return Response(file_payload(file))

    def delete(self, request, file_id):
        load_own_file(request.user, file_id).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


def stream_file(file, *, inline_mime: str | None = None) -> StreamingHttpResponse:
    """Расшифрованный файл потоком. Доступ проверяет вызывающий. inline_mime показывает проверенную картинку на странице, иначе только скачивание."""
    try:
        dek = crypto.unwrap_key(file.wrapped_key)
        src = open(storage.path_of(file.storage_name), "rb")
    except (crypto.VaultError, OSError):
        log.exception("Файл хранилища %s не открывается", file.pk)
        raise NotFound("Файл недоступен. Сообщите администратору")
    stream = crypto.decrypt_stream(src, dek)
    try:
        first = next(stream)  # повреждение видно ещё до отправки заголовков
    except (crypto.VaultError, StopIteration) as exc:
        src.close()
        log.error("Файл хранилища %s повреждён: %s", file.pk, exc)
        raise NotFound("Файл повреждён. Сообщите администратору")

    def body():
        try:
            yield first
            yield from stream
        except crypto.VaultError:
            log.error("Файл хранилища %s оборвался при чтении", file.pk)
        finally:
            src.close()

    response = StreamingHttpResponse(body(), content_type=inline_mime or "application/octet-stream")
    response["Content-Length"] = str(file.size)
    # Только скачивание и никаких догадок браузера о типе: файл не должен выполниться как страница.
    response["Content-Disposition"] = content_disposition_header(not inline_mime, file.name)
    response["X-Content-Type-Options"] = "nosniff"
    response["Content-Security-Policy"] = "default-src 'none'; sandbox"
    response["Cache-Control"] = "private, no-store"
    return response


class FileDownloadView(APIView):
    def get(self, request, file_id):
        return stream_file(load_readable_file(request.user, file_id))


class FileShareView(APIView):
    """Добавить свой файл в зону (насовсем или до срока), поменять срок, убрать."""

    def _load(self, request, file_id, zone_id):
        file = load_own_file(request.user, file_id)
        zone = load_zone(request.user, zone_id).zone
        return file, zone

    def put(self, request, file_id, zone_id):
        file, zone = self._load(request, file_id, zone_id)
        ser = ShareSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        days = ser.validated_data["expires_days"]
        defaults = {"expires_at": timezone.now() + timedelta(days=days) if days else None}
        if "group_id" in ser.validated_data:
            defaults["group"] = resolve_zone_group(zone, ser.validated_data["group_id"])
        FileShare.objects.update_or_create(file=file, zone=zone, defaults=defaults)
        file = VaultFile.objects.prefetch_related("shares__zone").get(pk=file.pk)
        return Response(file_payload(file))

    def delete(self, request, file_id, zone_id):
        file, zone = self._load(request, file_id, zone_id)
        FileShare.objects.filter(file=file, zone=zone).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


# ---------------------------------------------------------------- зоны

def _invite(zone: Zone, user_ids: list[int]) -> None:
    taken = ZoneMember.objects.filter(zone=zone).values_list("user_id", flat=True)
    ids = check_invitees(zone.owner_id, user_ids, taken)
    ZoneMember.objects.bulk_create([ZoneMember(zone=zone, user_id=uid, status=ListStatus.PENDING) for uid in ids])


class ZonesView(APIView):
    def get(self, request):
        zones = _zones().filter(members__user=request.user)
        return Response([zone_payload(z, request.user) for z in zones])

    @transaction.atomic
    def post(self, request):
        if Zone.objects.filter(owner=request.user).count() >= settings.MAX_ZONES_PER_USER:
            raise ValidationError({"detail": f"Не больше {settings.MAX_ZONES_PER_USER} зон"})
        ser = ZoneCreateSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        data = ser.validated_data
        zone = Zone.objects.create(
            space=ensure_personal_space(request.user), owner=request.user, name=data["name"],
            **({"color": data["color"]} if "color" in data else {}),
            **({"icon": data["icon"]} if "icon" in data else {}),
        )
        ZoneMember.objects.create(zone=zone, user=request.user, status=ListStatus.OK)
        if data.get("invite_user_ids"):
            _invite(zone, data["invite_user_ids"])
        return Response(_zone_payload(request.user, zone.pk), status=status.HTTP_201_CREATED)


class ZoneDetailView(APIView):
    def get(self, request, zone_id):
        load_zone(request.user, zone_id, pending_ok=True)
        return Response(_zone_payload(request.user, zone_id))

    def patch(self, request, zone_id):
        zone = load_zone(request.user, zone_id, owner=True).zone
        ser = ZoneWriteSerializer(data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        for field, value in ser.validated_data.items():
            setattr(zone, field, value)
        zone.save()
        return Response(_zone_payload(request.user, zone_id))

    def delete(self, request, zone_id):
        # Файлы остаются у своих владельцев: удаляются только записи о том, что они были в зоне.
        load_zone(request.user, zone_id, owner=True).zone.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class ZoneMembersView(APIView):
    def post(self, request, zone_id):
        zone = load_zone(request.user, zone_id, owner=True).zone
        ser = InviteSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        with transaction.atomic():
            _invite(zone, ser.validated_data["user_ids"])
        return Response(_zone_payload(request.user, zone_id), status=status.HTTP_201_CREATED)


class ZoneMemberDetailView(APIView):
    def delete(self, request, zone_id, user_id):
        me = load_zone(request.user, zone_id, pending_ok=True)
        try:
            target = ZoneMember.objects.get(zone=me.zone, user_id=user_id)
        except (ZoneMember.DoesNotExist, ValueError):
            raise NotFound("Участник не найден")
        if target.user_id == me.zone.owner_id:
            raise ValidationError({"detail": "Создатель не может выйти из своей зоны. Удалите её"})
        if target.user_id != request.user.id and me.zone.owner_id != request.user.id:
            raise PermissionDenied("Убирать людей может только создатель зоны")
        # Ушедший или убранный забирает свои файлы из зоны: у них остаётся только владелец.
        FileShare.objects.filter(zone=me.zone, file__owner_id=target.user_id).delete()
        target.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class ZoneRespondView(APIView):
    def post(self, request, zone_id):
        member = load_zone(request.user, zone_id, pending_ok=True)
        if member.status != ListStatus.PENDING:
            raise ValidationError({"detail": "Вы уже в этой зоне"})
        ser = RespondSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        if ser.validated_data["accept"]:
            member.status = ListStatus.OK
            member.save(update_fields=["status"])
            return Response(_zone_payload(request.user, zone_id))
        member.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class ZoneFilesView(APIView):
    """Файлы зоны: только те, у которых доступ действует."""

    def get(self, request, zone_id):
        zone = load_zone(request.user, zone_id).zone
        shares = (
            FileShare.objects.filter(zone=zone)
            .filter(active_share_q())
            .select_related("file", "file__owner")
            .order_by("-created_at", "-id")
        )
        return Response([zone_file_payload(s, request.user) for s in shares])


class ZoneFileDetailView(APIView):
    """Убрать файл из зоны: может его владелец или создатель зоны. Сам файл остаётся у владельца."""

    def delete(self, request, zone_id, file_id):
        member = load_zone(request.user, zone_id)
        share = FileShare.objects.select_related("file").filter(zone=member.zone, file_id=file_id).first()
        if share is None:
            raise NotFound("Файл в зоне не найден")
        if share.file.owner_id != request.user.id and member.zone.owner_id != request.user.id:
            raise PermissionDenied("Убрать файл может его владелец или создатель зоны")
        share.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    def patch(self, request, zone_id, file_id):
        """Переложить файл в другую группу зоны или вынуть из группы: может владелец файла или создатель зоны."""
        member = load_zone(request.user, zone_id)
        share = FileShare.objects.select_related("file", "file__owner", "group").filter(zone=member.zone, file_id=file_id).filter(active_share_q()).first()
        if share is None:
            raise NotFound("Файл в зоне не найден")
        if share.file.owner_id != request.user.id and member.zone.owner_id != request.user.id:
            raise PermissionDenied("Переложить файл может его владелец или создатель зоны")
        ser = ShareGroupSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        share.group = resolve_zone_group(member.zone, ser.validated_data["group_id"])
        share.save(update_fields=["group"])
        return Response(zone_file_payload(share, request.user))

