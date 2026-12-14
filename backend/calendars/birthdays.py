import calendar as pycal

from django.db import transaction
from django.http import Http404
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Birthday

MIN_YEAR = 1900


class BirthdaySerializer(serializers.ModelSerializer):
    name = serializers.CharField(max_length=80)
    note = serializers.CharField(max_length=200, required=False, allow_blank=True)
    year = serializers.IntegerField(required=False, allow_null=True)

    class Meta:
        model = Birthday
        fields = ["id", "name", "month", "day", "year", "note"]
        read_only_fields = ["id"]

    def validate_name(self, value: str) -> str:
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Имя пустое")
        return value

    def validate(self, attrs):
        inst = self.instance
        month = attrs.get("month", inst.month if inst else None)
        day = attrs.get("day", inst.day if inst else None)
        year = attrs["year"] if "year" in attrs else (inst.year if inst else None)
        if month is None or day is None:
            raise serializers.ValidationError({"day": ["Укажите число и месяц"]})
        if not 1 <= month <= 12:
            raise serializers.ValidationError({"month": ["Месяц от 1 до 12"]})
        # 29 февраля допустимо без года и в високосный год; год 2000 високосный
        if not 1 <= day <= pycal.monthrange(year or 2000, month)[1]:
            raise serializers.ValidationError({"day": ["В этом месяце нет такого числа"]})
        if year is not None:
            today = timezone.localdate()
            if year < MIN_YEAR or (year, month, day) > (today.year, today.month, today.day):
                raise serializers.ValidationError({"year": ["Год рождения не может быть в будущем"]})
        return attrs


def _mine(user, birthday_id: int) -> Birthday:
    try:
        return Birthday.objects.get(pk=birthday_id, owner=user)
    except Birthday.DoesNotExist:
        raise Http404


class BirthdaysView(APIView):
    """Личный список дней рождения: видит и меняет только владелец."""

    def get(self, request):
        return Response(BirthdaySerializer(Birthday.objects.filter(owner=request.user), many=True).data)

    @transaction.atomic
    def post(self, request):
        ser = BirthdaySerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        ser.save(owner=request.user)
        return Response(ser.data, status=status.HTTP_201_CREATED)


class BirthdayDetailView(APIView):
    def patch(self, request, birthday_id):
        ser = BirthdaySerializer(_mine(request.user, birthday_id), data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        ser.save()
        return Response(ser.data)

    def delete(self, request, birthday_id):
        _mine(request.user, birthday_id).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)