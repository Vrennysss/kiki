"""Группы файлов: личные («Мои файлы») и группы внутри общей зоны."""
from django.conf import settings
from django.db.models import Count
from rest_framework import serializers, status
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from core.icons import IconField
from core.models import SpaceColor
from core.services import ensure_personal_space

from .access import active_share_q, load_zone
from .models import FileGroup, ZoneGroup


class GroupWriteSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=60, required=False)
    color = serializers.ChoiceField(choices=SpaceColor.choices, required=False)
    icon = IconField(required=False)

    def validate_name(self, value: str) -> str:
        value = " ".join(value.split())
        if not value:
            raise serializers.ValidationError("Назовите группу")
        return value


class GroupCreateSerializer(GroupWriteSerializer):
    name = serializers.CharField(max_length=60)


def group_payload(group, count: int) -> dict:
    return {"id": group.pk, "name": group.name, "color": group.color, "icon": group.icon, "count": count}


def check_unique_name(queryset, name: str, exclude_pk=None) -> None:
    # Сравниваем в Python: SQLite не умеет регистронезависимо сравнивать кириллицу, а групп немного.
    if exclude_pk:
        queryset = queryset.exclude(pk=exclude_pk)
    wanted = name.casefold()
    if any(existing.casefold() == wanted for existing in queryset.values_list("name", flat=True)):
        raise ValidationError({"name": ["Такая группа уже есть"]})


def resolve_group(user, group_id) -> FileGroup | None:
    """Своя группа по id; пусто значит «без группы». Чужая группа «не существует»."""
    if group_id in (None, "", "null"):
        return None
    try:
        return FileGroup.objects.get(pk=int(group_id), owner=user)
    except (FileGroup.DoesNotExist, ValueError, TypeError):
        raise ValidationError({"group_id": ["Такой группы нет"]})


def resolve_zone_group(zone, group_id) -> ZoneGroup | None:
    if group_id is None:
        return None
    try:
        return ZoneGroup.objects.get(pk=int(group_id), zone=zone)
    except (ZoneGroup.DoesNotExist, ValueError, TypeError):
        raise ValidationError({"group_id": ["Такой группы нет в этой зоне"]})


# ---------------------------------------------------------------- мои группы

class GroupsView(APIView):
    def get(self, request):
        groups = FileGroup.objects.filter(owner=request.user).annotate(n=Count("files"))
        return Response([group_payload(g, g.n) for g in groups])

    def post(self, request):
        mine = FileGroup.objects.filter(owner=request.user)
        if mine.count() >= settings.MAX_FILE_GROUPS:
            raise ValidationError({"detail": f"Не больше {settings.MAX_FILE_GROUPS} групп"})
        ser = GroupCreateSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        data = ser.validated_data
        check_unique_name(mine, data["name"])
        group = FileGroup.objects.create(space=ensure_personal_space(request.user), owner=request.user, **data)
        return Response(group_payload(group, 0), status=status.HTTP_201_CREATED)


class GroupDetailView(APIView):
    def _group(self, request, group_id) -> FileGroup:
        try:
            return FileGroup.objects.get(pk=group_id, owner=request.user)
        except (FileGroup.DoesNotExist, ValueError):
            raise NotFound("Группа не найдена")

    def patch(self, request, group_id):
        group = self._group(request, group_id)
        ser = GroupWriteSerializer(data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        if "name" in ser.validated_data:
            check_unique_name(FileGroup.objects.filter(owner=request.user), ser.validated_data["name"], group.pk)
        for field, value in ser.validated_data.items():
            setattr(group, field, value)
        group.save()
        return Response(group_payload(group, group.files.count()))

    def delete(self, request, group_id):
        # Файлы остаются, просто выходят из группы (внешний ключ SET_NULL).
        self._group(request, group_id).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


# ---------------------------------------------------------------- группы зоны

def _zone_groups(zone):
    return ZoneGroup.objects.filter(zone=zone).annotate(n=Count("shares", filter=active_share_q("shares__"), distinct=True))


class ZoneGroupsView(APIView):
    def get(self, request, zone_id):
        zone = load_zone(request.user, zone_id).zone
        return Response([group_payload(g, g.n) for g in _zone_groups(zone)])

    def post(self, request, zone_id):
        zone = load_zone(request.user, zone_id, owner=True).zone
        if zone.groups.count() >= settings.MAX_ZONE_GROUPS:
            raise ValidationError({"detail": f"Не больше {settings.MAX_ZONE_GROUPS} групп в зоне"})
        ser = GroupCreateSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        data = ser.validated_data
        check_unique_name(zone.groups.all(), data["name"])
        group = ZoneGroup.objects.create(zone=zone, **data)
        return Response(group_payload(group, 0), status=status.HTTP_201_CREATED)


class ZoneGroupDetailView(APIView):
    def _group(self, request, group_id) -> ZoneGroup:
        try:
            group = ZoneGroup.objects.select_related("zone").get(pk=group_id)
        except (ZoneGroup.DoesNotExist, ValueError):
            raise NotFound("Группа не найдена")
        load_zone(request.user, group.zone_id, owner=True)  # не участнику зоны группа «не существует», не создателю нельзя менять
        return group

    def patch(self, request, group_id):
        group = self._group(request, group_id)
        ser = GroupWriteSerializer(data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        if "name" in ser.validated_data:
            check_unique_name(group.zone.groups.all(), ser.validated_data["name"], group.pk)
        for field, value in ser.validated_data.items():
            setattr(group, field, value)
        group.save()
        n = group.shares.filter(active_share_q()).count()
        return Response(group_payload(group, n))

    def delete(self, request, group_id):
        # Файлы остаются в зоне, просто без группы.
        self._group(request, group_id).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


