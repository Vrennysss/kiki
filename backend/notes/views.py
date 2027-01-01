import logging
import re
import secrets
from datetime import timedelta

from django.conf import settings
from django.db import transaction
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from core.models import SpaceColor
from core.services import ensure_personal_space
from core.sharing import check_invitees
from tasks.appearance import COVER_PRESETS
from tasks.models import ListRole, ListStatus
from tasks.serializers import InviteMembersSerializer, MemberRoleSerializer, RespondSerializer

from vault import crypto, storage

from . import images as imgs
from .models import Note, NoteImage, NoteMember, NoteTag

log = logging.getLogger(__name__)

BODY_MAX = 10000
IMG_RE = re.compile(r"!\[[^\]\n]*\]\(img:(\d+)\)")
MAX_ORPHANS = 30
ORPHAN_TTL = timedelta(hours=24)
MAX_TAGS = 10
TAG_MAX = 30


# ---------------------------------------------------------------- доступ

def load_note(user, note_id, *, edit=False, owner=False, pending_ok=False, trashed_ok=False) -> NoteMember:
    """Недоступная заметка «не существует»: 404, а не 403."""
    try:
        member = NoteMember.objects.select_related("note", "note__space").get(note_id=note_id, user=user)
    except (NoteMember.DoesNotExist, ValueError, TypeError):
        raise NotFound("Заметка не найдена")
    if member.status != ListStatus.OK and not pending_ok:
        raise NotFound("Заметка не найдена")
    if member.note.trashed_at is not None and (not trashed_ok or member.note.owner_id != user.id):
        raise NotFound("Заметка не найдена")
    if owner and member.note.owner_id != user.id:
        raise PermissionDenied("Это может сделать только владелец заметки")
    if edit and member.role != ListRole.EDIT:
        raise PermissionDenied("В этой заметке вы можете только читать")
    return member


# ---------------------------------------------------------------- представление

def normalize_tag(raw: str) -> str:
    return re.sub(r"\s+", " ", raw.strip().lstrip("#").strip()).lower()


def member_payload(m) -> dict:
    kiki = (m.user.prefs or {}).get("kiki")
    color = kiki.get("color") if isinstance(kiki, dict) else None
    return {
        "user_id": m.user_id,
        "display_name": m.user.display_name,
        "role": m.role,
        "status": m.status,
        "color": color if isinstance(color, str) else None,
        "avatar": m.user.avatar_url,
    }


def note_payload(note: Note, user) -> dict:
    """Ожидает prefetch members__user и tags. Приглашённый, но не согласившийся, видит только заголовок."""
    members = list(note.members.all())
    mine = next((m for m in members if m.user_id == user.id), None)
    pending = mine is not None and mine.status != ListStatus.OK
    return {
        "id": note.pk,
        "owner_id": note.owner_id,
        "is_owner": note.owner_id == user.id,
        "my_role": mine.role if mine else None,
        "my_status": mine.status if mine else None,
        "archived": bool(mine.archived) if (mine and not pending) else False,
        "trashed_at": note.trashed_at.isoformat() if note.trashed_at else None,
        "share_token": None if pending else note.share_token,
        "title": note.title,
        "body": "" if pending else note.body,
        "color": note.color,
        "cover_preset": "" if pending else note.cover_preset,
        "cover_layout": note.cover_layout,
        "tags": [] if pending else [t.name for t in note.tags.all()],
        "members": [member_payload(m) for m in members],
        "updated_at": note.updated_at.isoformat(),
        "updated_by_name": None if pending or not note.updated_by else note.updated_by.display_name,
        "created_at": note.created_at.isoformat(),
    }


def _notes():
    return Note.objects.select_related("updated_by").prefetch_related("members__user", "tags").order_by("-created_at", "-id")


def _payload(user, note_id) -> dict:
    return note_payload(_notes().get(pk=note_id), user)


# ---------------------------------------------------------------- сериализаторы

class NoteWriteSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=120, required=False, allow_blank=True)
    body = serializers.CharField(max_length=BODY_MAX, required=False, allow_blank=True, trim_whitespace=False)
    color = serializers.ChoiceField(choices=SpaceColor.choices, required=False)
    cover_preset = serializers.ChoiceField(choices=["", *COVER_PRESETS], required=False, allow_blank=True)
    cover_layout = serializers.ChoiceField(choices=["hdr", "bg"], required=False)
    tags = serializers.ListField(child=serializers.CharField(max_length=100, allow_blank=True), required=False, allow_empty=True, max_length=50)

    def validate_title(self, value: str) -> str:
        return value.strip()

    def validate_tags(self, value: list[str]) -> list[str]:
        out: list[str] = []
        for raw in value:
            tag = normalize_tag(raw)
            if not tag:
                continue
            if len(tag) > TAG_MAX:
                raise serializers.ValidationError(f"Тег не длиннее {TAG_MAX} символов")
            if tag not in out:
                out.append(tag)
        if len(out) > MAX_TAGS:
            raise serializers.ValidationError(f"Не больше {MAX_TAGS} тегов у одной заметки")
        return out


class NoteCreateSerializer(NoteWriteSerializer):
    invite_user_ids = serializers.ListField(child=serializers.IntegerField(), required=False, allow_empty=True, max_length=50)
    role = serializers.ChoiceField(choices=ListRole.choices, default=ListRole.EDIT)


class NoteArchiveSerializer(serializers.Serializer):
    archived = serializers.BooleanField()


def sync_images(note: Note, user, body: str) -> None:
    """Подхватывает картинки, упомянутые в тексте, и удаляет те, которых в тексте больше нет."""
    ids = {int(i) for i in IMG_RE.findall(body)}
    if len(ids) > settings.MAX_NOTE_IMAGES:
        raise ValidationError({"detail": f"Не больше {settings.MAX_NOTE_IMAGES} картинок в заметке"})
    if ids:
        found = {i.pk: i for i in NoteImage.objects.filter(pk__in=ids)}
        for pk in ids:
            img = found.get(pk)
            if img is None or not (img.note_id == note.pk or (img.note_id is None and img.owner_id == user.id)):
                raise ValidationError({"detail": "Картинка не найдена. Загрузите её заново"})
        NoteImage.objects.filter(pk__in=ids, note__isnull=True).update(note=note)
    for stale in note.images.exclude(pk__in=ids):
        stale.delete()  # по одной: так срабатывает удаление файла с диска


def _set_tags(note: Note, tags: list[str]) -> None:
    have = set(note.tags.values_list("name", flat=True))
    note.tags.exclude(name__in=tags).delete()
    NoteTag.objects.bulk_create([NoteTag(note=note, name=t) for t in tags if t not in have])


def _invite(note: Note, user_ids: list[int], role: str) -> None:
    taken = NoteMember.objects.filter(note=note).values_list("user_id", flat=True)
    ids = check_invitees(note.owner_id, user_ids, taken)
    NoteMember.objects.bulk_create([NoteMember(note=note, user_id=uid, role=role, status=ListStatus.PENDING) for uid in ids])


def _matches(note: Note, q: str) -> bool:
    hay = [note.title, note.body, *(t.name for t in note.tags.all())]
    return any(q in h.casefold() for h in hay)


# ---------------------------------------------------------------- заметки

class NotesView(APIView):
    """GET ?view=active|archive|trash&q=текст&tag=тег: поиск по заголовку, тексту и тегам среди заметок, которые я вижу."""

    def get(self, request):
        view = request.query_params.get("view") or "active"
        if view not in {"active", "archive", "trash"}:
            view = "active"

        mine = list(_notes().filter(members__user=request.user))
        my_mem = {n.pk: next(m for m in n.members.all() if m.user_id == request.user.id) for n in mine}

        active_ok = [n for n in mine if n.trashed_at is None and my_mem[n.pk].status == ListStatus.OK and not my_mem[n.pk].archived]
        archived = [n for n in mine if n.trashed_at is None and my_mem[n.pk].status == ListStatus.OK and my_mem[n.pk].archived]
        trashed = sorted(
            (n for n in mine if n.trashed_at is not None and n.owner_id == request.user.id),
            key=lambda n: (n.trashed_at, n.pk),
            reverse=True,
        )
        counts = {"active": len(active_ok), "archive": len(archived), "trash": len(trashed)}

        pool = archived if view == "archive" else trashed if view == "trash" else active_ok
        tag_counts: dict[str, int] = {}
        for n in pool:
            for t in n.tags.all():
                tag_counts[t.name] = tag_counts.get(t.name, 0) + 1
        tags = [{"name": k, "count": v} for k, v in sorted(tag_counts.items())]

        q = " ".join((request.query_params.get("q") or "").split()).casefold()
        tag = normalize_tag(request.query_params.get("tag") or "")
        filtered = bool(q or tag)

        def _keep(n: Note) -> bool:
            return (not tag or any(t.name == tag for t in n.tags.all())) and (not q or _matches(n, q))

        if view == "active":
            active_ok_ids = {n.pk for n in active_ok}
            shown = [
                n
                for n in mine
                if n.trashed_at is None
                and (
                    (my_mem[n.pk].status != ListStatus.OK and not filtered)  # приглашения видны, пока ничего не ищут
                    or (n.pk in active_ok_ids and _keep(n))
                )
            ]
        else:
            shown = [n for n in pool if _keep(n)]

        return Response(
            {
                "notes": [note_payload(n, request.user) for n in shown],
                "tags": tags,
                "counts": counts,
                "trash_days": settings.NOTE_TRASH_DAYS,
            }
        )

    @transaction.atomic
    def post(self, request):
        ser = NoteCreateSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        data = ser.validated_data
        if not (data.get("title") or (data.get("body") or "").strip() or data.get("tags")):
            raise ValidationError({"detail": "Напишите хоть что-нибудь"})
        if Note.objects.filter(owner=request.user, trashed_at__isnull=True).count() >= settings.MAX_NOTES_PER_USER:
            raise ValidationError({"detail": f"Не больше {settings.MAX_NOTES_PER_USER} заметок"})
        note = Note.objects.create(
            space=ensure_personal_space(request.user),
            owner=request.user,
            updated_by=request.user,
            title=data.get("title", ""),
            body=data.get("body", ""),
            **({"color": data["color"]} if "color" in data else {}),
            **({"cover_preset": data["cover_preset"]} if "cover_preset" in data else {}),
            **({"cover_layout": data["cover_layout"]} if "cover_layout" in data else {}),
        )
        NoteMember.objects.create(note=note, user=request.user, role=ListRole.EDIT, status=ListStatus.OK)
        sync_images(note, request.user, note.body)
        _set_tags(note, data.get("tags", []))
        if data.get("invite_user_ids"):
            _invite(note, data["invite_user_ids"], data["role"])
        return Response(_payload(request.user, note.pk), status=status.HTTP_201_CREATED)


class NoteDetailView(APIView):
    def get(self, request, note_id):
        load_note(request.user, note_id, pending_ok=True, trashed_ok=True)
        return Response(_payload(request.user, note_id))

    @transaction.atomic
    def patch(self, request, note_id):
        member = load_note(request.user, note_id, edit=True)
        ser = NoteWriteSerializer(data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        data = ser.validated_data
        note = member.note
        for field in ("title", "body", "color", "cover_preset", "cover_layout"):
            if field in data:
                setattr(note, field, data[field])
        if "tags" in data:
            _set_tags(note, data["tags"])
        if not (note.title or note.body.strip() or note.tags.exists()):
            raise ValidationError({"detail": "Заметка не может быть пустой. Если она не нужна, удалите её"})
        note.updated_by = request.user
        note.save()
        if "body" in data:
            sync_images(note, request.user, note.body)
        return Response(_payload(request.user, note_id))

    def delete(self, request, note_id):
        """Первый delete переносит в корзину (для всех участников), повторный или ?permanent=1 удаляет навсегда."""
        member = load_note(request.user, note_id, owner=True, trashed_ok=True)
        permanent = (request.query_params.get("permanent") or "").strip().lower() in {"1", "true"}
        if member.note.trashed_at is None and not permanent:
            member.note.trashed_at = timezone.now()
            member.note.save(update_fields=["trashed_at"])
        else:
            member.note.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class NoteArchiveView(APIView):
    def post(self, request, note_id):
        member = load_note(request.user, note_id)
        ser = NoteArchiveSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        member.archived = ser.validated_data["archived"]
        member.save(update_fields=["archived"])
        return Response(_payload(request.user, note_id))


class NoteRestoreView(APIView):
    def post(self, request, note_id):
        member = load_note(request.user, note_id, owner=True, trashed_ok=True)
        if member.note.trashed_at is None:
            raise ValidationError({"detail": "Заметка не в корзине"})
        member.note.trashed_at = None
        member.note.save(update_fields=["trashed_at"])
        return Response(_payload(request.user, note_id))


class NoteTrashEmptyView(APIView):
    def post(self, request):
        deleted = 0
        for note in list(Note.objects.filter(owner=request.user, trashed_at__isnull=False)):
            note.delete()
            deleted += 1
        return Response({"deleted": deleted})


# ---------------------------------------------------------------- участники

class NoteMembersView(APIView):
    def post(self, request, note_id):
        member = load_note(request.user, note_id, owner=True)
        ser = InviteMembersSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        with transaction.atomic():
            _invite(member.note, ser.validated_data["user_ids"], ser.validated_data["role"])
        return Response(_payload(request.user, note_id), status=status.HTTP_201_CREATED)


class NoteMemberDetailView(APIView):
    def _target(self, note, user_id) -> NoteMember:
        try:
            return NoteMember.objects.get(note=note, user_id=user_id)
        except (NoteMember.DoesNotExist, ValueError):
            raise NotFound("Участник не найден")

    def patch(self, request, note_id, user_id):
        me = load_note(request.user, note_id, owner=True)
        target = self._target(me.note, user_id)
        if target.user_id == me.note.owner_id:
            raise ValidationError({"detail": "Права владельца менять нельзя"})
        ser = MemberRoleSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        target.role = ser.validated_data["role"]
        target.save(update_fields=["role"])
        return Response(_payload(request.user, note_id))

    def delete(self, request, note_id, user_id):
        me = load_note(request.user, note_id, pending_ok=True)
        target = self._target(me.note, user_id)
        if target.user_id == me.note.owner_id:
            raise ValidationError({"detail": "Владелец не может выйти из заметки. Удалите её"})
        if target.user_id != request.user.id and me.note.owner_id != request.user.id:
            raise PermissionDenied("Участников убирает только владелец")
        target.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class NoteRespondView(APIView):
    def post(self, request, note_id):
        member = load_note(request.user, note_id, pending_ok=True)
        if member.status != ListStatus.PENDING:
            raise ValidationError({"detail": "Вы уже в этой заметке"})
        ser = RespondSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        if ser.validated_data["accept"]:
            member.status = ListStatus.OK
            member.save(update_fields=["status"])
            return Response(_payload(request.user, note_id))
        member.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


# ---------------------------------------------------------------- картинки

class NoteImagesView(APIView):
    """Загрузка картинки. Она ничья, пока заметка не сохранена со ссылкой на неё; брошенные удаляются через сутки."""

    def post(self, request):
        upload = request.FILES.get("file")
        if upload is None:
            raise ValidationError({"detail": "Приложите картинку"})
        if upload.size > settings.NOTE_IMAGE_MAX_BYTES:
            raise ValidationError({"detail": f"Картинка больше {settings.NOTE_IMAGE_MAX_BYTES // (1024 * 1024)} МБ"})

        for stale in NoteImage.objects.filter(owner=request.user, note__isnull=True, created_at__lt=timezone.now() - ORPHAN_TTL):
            stale.delete()
        if NoteImage.objects.filter(owner=request.user, note__isnull=True).count() >= MAX_ORPHANS:
            raise ValidationError({"detail": "Слишком много несохранённых картинок. Сохраните заметку"})
        try:
            data, mime = imgs.prepare(upload.read())
        except imgs.BadImage as exc:
            raise ValidationError({"detail": str(exc)})

        from vault.views import used_bytes

        if used_bytes(request.user) + len(data) > settings.VAULT_USER_QUOTA_BYTES:
            raise ValidationError({"detail": "Не хватает места в вашем хранилище. Удалите ненужные файлы"})

        dek = crypto.new_data_key()
        blob = storage.new_name()
        try:
            with open(storage.path_of(blob), "wb") as out:
                size = crypto.encrypt_stream(iter([data]), out, dek)
            image = NoteImage.objects.create(owner=request.user, mime=mime, size=size, storage_name=blob, wrapped_key=crypto.wrap_key(dek))
        except OSError:
            storage.delete_blob(blob)
            log.exception("Не удалось записать картинку заметки")
            return Response(
                {"detail": "Не удалось сохранить картинку на сервере: нет места или каталог данных недоступен для записи"},
                status=status.HTTP_507_INSUFFICIENT_STORAGE,
            )
        except Exception:
            storage.delete_blob(blob)
            raise
        return Response({"id": image.pk, "url": f"/api/notes/images/{image.pk}/", "mime": mime, "size": size}, status=status.HTTP_201_CREATED)


class NoteImageView(APIView):
    def get(self, request, image_id):
        """Картинку видит тот, кто видит заметку (принял приглашение), а до сохранения заметки только загрузивший."""
        try:
            image = NoteImage.objects.get(pk=image_id)
        except NoteImage.DoesNotExist:
            raise NotFound("Картинка не найдена")
        if image.note_id is None:
            if image.owner_id != request.user.id:
                raise NotFound("Картинка не найдена")
        else:
            load_note(request.user, image.note_id, trashed_ok=True)
        from vault.views import stream_file

        response = stream_file(image, inline_mime=image.mime)
        response["Cache-Control"] = "private, max-age=3600"
        return response


# ---------------------------------------------------------------- публичный доступ по ссылке

def _new_share_token() -> str:
    return secrets.token_urlsafe(18)[:24]


class NoteShareView(APIView):
    """Включить/перевыпустить (POST) или отозвать (DELETE) публичную ссылку на заметку."""

    def post(self, request, note_id):
        member = load_note(request.user, note_id, owner=True)
        note = member.note
        regenerate = bool(request.data.get("regenerate"))
        if not note.share_token or regenerate:
            note.share_token = _new_share_token()
            note.save(update_fields=["share_token"])
        return Response(_payload(request.user, note.pk))

    def delete(self, request, note_id):
        member = load_note(request.user, note_id, owner=True)
        note = member.note
        if note.share_token:
            note.share_token = None
            note.save(update_fields=["share_token"])
        return Response(_payload(request.user, note.pk))


class PublicNoteView(APIView):
    """Публичный просмотр заметки по ссылке без авторизации."""

    permission_classes = [AllowAny]

    def get(self, request, token):
        try:
            note = (
                Note.objects.select_related("owner")
                .prefetch_related("tags")
                .get(share_token=token, trashed_at__isnull=True)
            )
        except Note.DoesNotExist:
            raise NotFound("Заметка не найдена или ссылка отозвана")
        return Response(
            {
                "id": note.pk,
                "title": note.title,
                "body": note.body,
                "color": note.color,
                "cover_preset": note.cover_preset,
                "cover_layout": note.cover_layout,
                "tags": [t.name for t in note.tags.all()],
                "author_name": note.owner.display_name,
                "updated_at": note.updated_at.isoformat(),
            }
        )


class PublicNoteImageView(APIView):
    """Отдача картинки внутри публичной заметки при совпадении share_token."""

    permission_classes = [AllowAny]

    def get(self, request, token, image_id):
        try:
            img = NoteImage.objects.select_related("note").get(
                pk=image_id,
                note__share_token=token,
                note__trashed_at__isnull=True,
            )
        except NoteImage.DoesNotExist:
            raise NotFound("Картинка не найдена")
        key = crypto.unwrap_key(bytes(img.wrapped_key))
        data = crypto.decrypt(key, storage.read_blob(img.storage_name))
        from django.http import HttpResponse
        resp = HttpResponse(data, content_type=img.mime)
        resp["Cache-Control"] = "public, max-age=3600"
        return resp
