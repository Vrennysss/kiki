"""Аватары пользователей: проверка, кроп 256x256, хранение в WebP и безопасное удаление."""
import logging
import uuid
from io import BytesIO
from pathlib import Path

from django.conf import settings
from django.core.files.base import ContentFile
from django.core.files.storage import FileSystemStorage
from PIL import Image, ImageOps
from rest_framework.exceptions import ValidationError

log = logging.getLogger(__name__)

MAX_AVATAR_BYTES = 5 * 1024 * 1024
ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP"}
MAX_PIXELS = 50_000_000
AVATAR_SIZE = (256, 256)
BAD_FILE = "Не удалось прочитать картинку. Нужны JPG, PNG или WebP"


def storage() -> FileSystemStorage:
    return FileSystemStorage(location=settings.MEDIA_ROOT)


def _safe_path(rel_path: str) -> Path | None:
    if not rel_path:
        return None
    root = Path(settings.MEDIA_ROOT).resolve()
    target = (root / rel_path).resolve()
    try:
        target.relative_to(root)
    except ValueError:
        return None
    return target


def process_avatar(upload) -> bytes:
    """Проверяет файл, поворачивает по EXIF, обрезает до квадрата 256x256 и кодирует в WebP."""
    if upload.size > MAX_AVATAR_BYTES:
        raise ValidationError({"detail": f"Файл больше {MAX_AVATAR_BYTES // (1024 * 1024)} МБ"})
    try:
        img = Image.open(upload)
        if img.format not in ALLOWED_FORMATS:
            raise ValueError(img.format)
        if img.width * img.height > MAX_PIXELS:
            raise ValueError("слишком большая")
        img.verify()
        upload.seek(0)
        img = Image.open(upload)
        img = ImageOps.exif_transpose(img)
        has_alpha = img.mode in ("RGBA", "LA") or (img.mode == "P" and "transparency" in img.info)
        img = img.convert("RGBA" if has_alpha else "RGB")
        img = ImageOps.fit(img, AVATAR_SIZE, Image.LANCZOS)
        out = BytesIO()
        img.save(out, "WEBP", quality=85, method=4)
    except ValidationError:
        raise
    except Exception:
        raise ValidationError({"detail": BAD_FILE})
    return out.getvalue()


def save_avatar(data: bytes) -> str:
    return storage().save(f"avatars/{uuid.uuid4().hex}.webp", ContentFile(data))


def delete_avatar(rel_path: str) -> None:
    target = _safe_path(rel_path)
    if target is None:
        return
    try:
        if target.is_file():
            target.unlink()
    except OSError:
        log.warning("Не удалось удалить файл аватара %s", rel_path)


def open_avatar(rel_path: str):
    target = _safe_path(rel_path)
    if target is None or not target.is_file():
        raise FileNotFoundError(rel_path)
    return target.open("rb")
