import secrets
from datetime import timedelta

from django.conf import settings
from django.contrib.auth.hashers import make_password
from django.db import transaction
from django.db.models import Count, Q
from django.http import FileResponse
from django.utils import timezone
from rest_framework import status
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from core.services import ensure_personal_space
from core.sharing import check_invitees
from tasks.models import ListStatus
from tasks.serializers import APPEARANCE_FIELDS

from .access import load_item, load_wishlist
from .images import delete_image, process_image, save_image, storage
from .models import WishItem, WishMember, Wishlist
from .serializers import (
    InviteSerializer,
    ItemWriteSerializer,
    LinkSerializer,
    RespondSerializer,
    WishlistCreateSerializer,
    WishlistWriteSerializer,
    item_payload,
    link_payload,
    wishlist_payload,
)


def new_token() -> str:
    return secrets.token_urlsafe(18)  # 144 бита случайности: подобрать нельзя


def _queryset():
    return Wishlist.objects.annotate(
        total=Count("items", distinct=True),
        reserved_count=Count("items", filter=Q(items__reserved_at__isnull=False), distinct=True),
    ).prefetch_related("members__user")


def _payload(user, wishlist_id) -> dict:
    return wishlist_payload(_queryset().get(pk=wishlist_id), user)


def _invite(wishlist: Wishlist, user_ids: list[int]) -> None:
    taken = WishMember.objects.filter(wishlist=wishlist).values_list("user_id", flat=True)
    ids = check_invitees(wishlist.owner_id, user_ids, taken)
    WishMember.objects.bulk_create([WishMember(wishlist=wishlist, user_id=uid, status=ListStatus.PENDING) for uid in ids])


# ---------------------------------------------------------------- вишлисты

class WishlistsView(APIView):
    """Все вишлисты, в которых я участвую: мои и те, которыми со мной поделились."""

    def get(self, request):
        qs = _queryset().filter(members__user=request.user)
        return Response([wishlist_payload(wl, request.user) for wl in qs])

    @transaction.atomic
    def post(self, request):
        if Wishlist.objects.filter(owner=request.user).count() >= settings.MAX_WISHLISTS_PER_USER:
            raise ValidationError({"detail": f"Не больше {settings.MAX_WISHLISTS_PER_USER} вишлистов"})
        ser = WishlistCreateSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        data = ser.validated_data
        wishlist = Wishlist.objects.create(
            space=ensure_personal_space(request.user),
            owner=request.user,
            name=data["name"],
            note=data.get("note", "").strip(),
            **({"color": data["color"]} if "color" in data else {}),
            **({"icon": data["icon"]} if "icon" in data else {}),
            **{k: data[k] for k in APPEARANCE_FIELDS if k in data},
        )
        WishMember.objects.create(wishlist=wishlist, user=request.user, status=ListStatus.OK)
        if data.get("invite_user_ids"):
            _invite(wishlist, data["invite_user_ids"])
        return Response(_payload(request.user, wishlist.pk), status=status.HTTP_201_CREATED)


class WishlistDetailView(APIView):
    def get(self, request, wishlist_id):
        load_wishlist(request.user, wishlist_id, pending_ok=True)
        return Response(_payload(request.user, wishlist_id))

    def patch(self, request, wishlist_id):
        wishlist = load_wishlist(request.user, wishlist_id, owner=True).wishlist
        ser = WishlistWriteSerializer(data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        data = ser.validated_data
        for field, value in data.items():
            setattr(wishlist, field, value.strip() if field == "note" else value)
        if data.get("cover_preset"):  # готовая обложка заменяет свою картинку
            old, wishlist.cover = wishlist.cover, ""
            wishlist.cover_version += 1
            delete_image(old)
        wishlist.save()
        return Response(_payload(request.user, wishlist_id))

    def delete(self, request, wishlist_id):
        load_wishlist(request.user, wishlist_id, owner=True).wishlist.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class WishlistCoverView(APIView):
    """Своя обложка вишлиста. Смотрят участники, менять и убирать может только владелец."""

    def get(self, request, wishlist_id):
        wishlist = load_wishlist(request.user, wishlist_id).wishlist
        if not wishlist.cover:
            raise NotFound("У вишлиста нет обложки")
        try:
            response = FileResponse(storage().open(wishlist.cover), content_type="image/webp")
        except OSError:
            raise NotFound("Картинка не найдена")
        response["Cache-Control"] = "private, max-age=31536000, immutable"
        response["X-Content-Type-Options"] = "nosniff"
        response["Content-Security-Policy"] = "default-src 'none'; sandbox"
        return response

    def post(self, request, wishlist_id):
        wishlist = load_wishlist(request.user, wishlist_id, owner=True).wishlist
        upload = request.FILES.get("image") or request.FILES.get("file")
        if upload is None:
            raise ValidationError({"detail": "Приложите картинку"})
        name = save_image(process_image(upload), folder="wishlists")
        old, wishlist.cover = wishlist.cover, name
        wishlist.cover_preset = ""
        wishlist.cover_version += 1
        wishlist.save(update_fields=["cover", "cover_preset", "cover_version"])
        delete_image(old)
        return Response(_payload(request.user, wishlist_id))

    def delete(self, request, wishlist_id):
        wishlist = load_wishlist(request.user, wishlist_id, owner=True).wishlist
        old, wishlist.cover = wishlist.cover, ""
        wishlist.cover_preset = ""
        wishlist.cover_version += 1
        wishlist.save(update_fields=["cover", "cover_preset", "cover_version"])
        delete_image(old)
        return Response(_payload(request.user, wishlist_id))


class WishlistMembersView(APIView):
    def post(self, request, wishlist_id):
        wishlist = load_wishlist(request.user, wishlist_id, owner=True).wishlist
        ser = InviteSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        with transaction.atomic():
            _invite(wishlist, ser.validated_data["user_ids"])
        return Response(_payload(request.user, wishlist_id), status=status.HTTP_201_CREATED)


class WishlistMemberDetailView(APIView):
    def delete(self, request, wishlist_id, user_id):
        me = load_wishlist(request.user, wishlist_id, pending_ok=True)
        try:
            target = WishMember.objects.get(wishlist=me.wishlist, user_id=user_id)
        except (WishMember.DoesNotExist, ValueError):
            raise NotFound("Участник не найден")
        if target.user_id == me.wishlist.owner_id:
            raise ValidationError({"detail": "Автор не может выйти из своего вишлиста. Удалите его"})
        if target.user_id != request.user.id and me.wishlist.owner_id != request.user.id:
            raise PermissionDenied("Убирать людей может только автор")
        # Ушедший больше не держит за собой подарки: они снова свободны.
        WishItem.objects.filter(wishlist=me.wishlist, reserved_by_id=target.user_id).update(
            reserved_by=None, reserved_at=None, reserved_name="", reserved_key=""
        )
        target.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class WishlistRespondView(APIView):
    def post(self, request, wishlist_id):
        member = load_wishlist(request.user, wishlist_id, pending_ok=True)
        if member.status != ListStatus.PENDING:
            raise ValidationError({"detail": "Вы уже видите этот вишлист"})
        ser = RespondSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        if ser.validated_data["accept"]:
            member.status = ListStatus.OK
            member.save(update_fields=["status"])
            return Response(_payload(request.user, wishlist_id))
        member.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class WishlistLinkView(APIView):
    """Доступ по ссылке: включить, поменять срок и пароль, выпустить новую ссылку, отозвать."""

    def put(self, request, wishlist_id):
        wishlist = load_wishlist(request.user, wishlist_id, owner=True).wishlist
        ser = LinkSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        data = ser.validated_data
        creating = not wishlist.link_token
        if creating or data["regenerate"]:
            wishlist.link_token = new_token()
            wishlist.link_views = 0
            wishlist.link_last_view = None
        if creating or "expires_days" in data:
            days = data.get("expires_days", 30)
            wishlist.link_expires_at = timezone.now() + timedelta(days=days) if days else None
        if "password" in data:
            wishlist.link_password = make_password(data["password"]) if data["password"] else ""
        elif creating:
            wishlist.link_password = ""
        wishlist.save()
        return Response(link_payload(wishlist))

    def delete(self, request, wishlist_id):
        wishlist = load_wishlist(request.user, wishlist_id, owner=True).wishlist
        wishlist.link_token = None
        wishlist.link_expires_at = None
        wishlist.link_password = ""
        wishlist.save()
        return Response(status=status.HTTP_204_NO_CONTENT)


# ---------------------------------------------------------------- желания

class WishlistItemsView(APIView):
    def get(self, request, wishlist_id):
        member = load_wishlist(request.user, wishlist_id)
        owner = member.wishlist.owner_id == request.user.id
        items = member.wishlist.items.select_related("reserved_by")
        return Response([item_payload(i, request.user, owner=owner) for i in items])

    def post(self, request, wishlist_id):
        wishlist = load_wishlist(request.user, wishlist_id, owner=True).wishlist
        if wishlist.items.count() >= settings.MAX_WISHES_PER_LIST:
            raise ValidationError({"detail": f"Не больше {settings.MAX_WISHES_PER_LIST} желаний в одном вишлисте"})
        ser = ItemWriteSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        if not ser.validated_data.get("title"):
            raise ValidationError({"title": ["Назовите желание"]})
        item = WishItem.objects.create(wishlist=wishlist, **{k: v for k, v in ser.validated_data.items() if k != "given"})
        return Response(item_payload(item, request.user, owner=True), status=status.HTTP_201_CREATED)


class WishItemDetailView(APIView):
    def patch(self, request, item_id):
        item, _ = load_item(request.user, item_id, owner=True)
        ser = ItemWriteSerializer(data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        data = dict(ser.validated_data)
        if "given" in data:
            item.given_at = (item.given_at or timezone.now()) if data.pop("given") else None
        for field, value in data.items():
            setattr(item, field, value)
        item.save()
        return Response(item_payload(item, request.user, owner=True))

    def delete(self, request, item_id):
        item, _ = load_item(request.user, item_id, owner=True)
        item.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


def image_response(item: WishItem) -> FileResponse:
    if not item.image:
        raise NotFound("У желания нет картинки")
    try:
        response = FileResponse(storage().open(item.image), content_type="image/webp")
    except OSError:
        raise NotFound("Картинка не найдена")
    response["Cache-Control"] = "private, max-age=3600"  # версия в адресе, поэтому после замены придёт новая
    response["X-Content-Type-Options"] = "nosniff"
    response["Content-Security-Policy"] = "default-src 'none'; sandbox"
    return response


class WishItemImageView(APIView):
    def get(self, request, item_id):
        item, _ = load_item(request.user, item_id)
        return image_response(item)

    def post(self, request, item_id):
        item, _ = load_item(request.user, item_id, owner=True)
        upload = request.FILES.get("image")
        if upload is None:
            raise ValidationError({"detail": "Приложите картинку"})
        name = save_image(process_image(upload))
        old, item.image = item.image, name
        item.image_version += 1
        item.save(update_fields=["image", "image_version"])
        delete_image(old)
        return Response(item_payload(item, request.user, owner=True))

    def delete(self, request, item_id):
        item, _ = load_item(request.user, item_id, owner=True)
        old, item.image = item.image, ""
        item.image_version += 1
        item.save(update_fields=["image", "image_version"])
        delete_image(old)
        return Response(item_payload(item, request.user, owner=True))


class WishItemReserveView(APIView):
    """«Я подарю»: участник списка выбирает подарок. Автору об этом знать не нужно, он сюрприз не видит."""

    def _item(self, request, item_id) -> WishItem:
        item, member = load_item(request.user, item_id)
        if member.wishlist.owner_id == request.user.id:
            raise PermissionDenied("Свои желания выбирать нельзя")
        return item

    def post(self, request, item_id):
        item = self._item(request, item_id)
        if item.given_at:
            raise ValidationError({"detail": "Этот подарок уже подарен"})
        taken = WishItem.objects.filter(pk=item.pk, reserved_at__isnull=True).update(
            reserved_by=request.user, reserved_at=timezone.now(), reserved_name="", reserved_key=""
        )
        if not taken:
            raise ValidationError({"detail": "Этот подарок уже выбрали"})
        item.refresh_from_db()
        return Response(item_payload(item, request.user, owner=False))

    def delete(self, request, item_id):
        item = self._item(request, item_id)
        WishItem.objects.filter(pk=item.pk, reserved_by=request.user).update(reserved_by=None, reserved_at=None)
        item.refresh_from_db()
        return Response(item_payload(item, request.user, owner=False))
