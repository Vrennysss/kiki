"""Поиск адресов и точка на карте. Запросы к геокодеру (по умолчанию Nominatim) идут через сервер: адрес и IP человека
третьей стороне не передаются, а повторные запросы берутся из кеша."""
import hashlib
import logging

import requests
from django.conf import settings
from django.core.cache import cache
from rest_framework.exceptions import APIException, ValidationError
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

log = logging.getLogger(__name__)

CACHE_SECONDS = 24 * 3600
TIMEOUT = 5
MAX_QUERY = 200


class GeoUnavailable(APIException):
    status_code = 503
    default_detail = "Поиск адресов недоступен. Место можно ввести текстом"
    default_code = "geo_unavailable"


class GeoBusy(APIException):
    status_code = 429
    default_detail = "Поиск занят, повторите через секунду"
    default_code = "geo_busy"


def _enabled() -> bool:
    return bool(settings.GEOCODER_URL)


def _get(path: str, params: dict):
    """Один запрос к геокодеру. Правила Nominatim: не чаще раза в секунду и со своим User-Agent."""
    if not _enabled():
        raise GeoUnavailable()
    if not cache.add("geo:lock", 1, 1):
        raise GeoBusy()
    contact = f" ({settings.GEOCODER_CONTACT})" if settings.GEOCODER_CONTACT else ""
    try:
        resp = requests.get(
            settings.GEOCODER_URL.rstrip("/") + path,
            params={**params, "format": "jsonv2", "accept-language": "ru"},
            headers={"User-Agent": f"KIKI-family-manager/1.0{contact}"},
            timeout=TIMEOUT,
        )
        resp.raise_for_status()
        return resp.json()
    except (requests.RequestException, ValueError):
        log.warning("Геокодер не ответил", exc_info=True)
        raise GeoUnavailable()


def short_label(row: dict) -> str:
    """Адрес покороче, чем display_name геокодера: «Название, улица дом, город». Без округов и индекса."""
    addr = row.get("address") if isinstance(row.get("address"), dict) else {}
    road = addr.get("road") or addr.get("pedestrian") or addr.get("footway") or ""
    street = ", ".join(x for x in [road, addr.get("house_number") or ""] if x) if road else ""
    town = addr.get("city") or addr.get("town") or addr.get("village") or addr.get("municipality") or addr.get("hamlet") or ""
    name = str(row.get("name") or "")
    parts = [name if name and name != road and name != town else "", street, town]
    if town == "" and addr.get("state"):
        parts.append(addr["state"])
    label = ", ".join(p for p in parts if p)
    return (label or str(row.get("display_name") or ""))[:300]


def _cached(key: str, fetch):
    key = "geo:" + hashlib.sha1(key.encode()).hexdigest()
    hit = cache.get(key)
    if hit is not None:
        return hit
    value = fetch()
    cache.set(key, value, CACHE_SECONDS)
    return value


def _float(raw, name: str, low: float, high: float) -> float:
    try:
        value = float(raw)
    except (TypeError, ValueError):
        raise ValidationError({name: ["Нужно число"]})
    if not low <= value <= high:
        raise ValidationError({name: ["Координата вне допустимых границ"]})
    return value


class GeoView(APIView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "geo"


class GeoConfigView(GeoView):
    def get(self, request):
        return Response({"search": _enabled(), "tile_url": settings.MAP_TILE_URL})


class GeoSearchView(GeoView):
    def get(self, request):
        q = " ".join((request.query_params.get("q") or "").split())
        if len(q) < 3:
            return Response([])
        if len(q) > MAX_QUERY:
            raise ValidationError({"q": ["Слишком длинный запрос"]})

        def fetch():
            rows = _get("/search", {"q": q, "limit": 6, "addressdetails": 1})
            out = []
            for r in rows if isinstance(rows, list) else []:
                try:
                    out.append({"label": short_label(r), "lat": round(float(r["lat"]), 6), "lon": round(float(r["lon"]), 6)})
                except (KeyError, TypeError, ValueError):
                    continue
            return out

        return Response(_cached("s:" + q.casefold(), fetch))


class GeoReverseView(GeoView):
    def get(self, request):
        lat = _float(request.query_params.get("lat"), "lat", -90, 90)
        lon = _float(request.query_params.get("lon"), "lon", -180, 180)

        def fetch():
            row = _get("/reverse", {"lat": lat, "lon": lon, "zoom": 18, "addressdetails": 1})
            return {"label": short_label(row) if isinstance(row, dict) else ""}

        return Response(_cached(f"r:{lat:.5f},{lon:.5f}", fetch))
