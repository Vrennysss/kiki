"""Картинки желаний: проверка, уменьшение, хранение и отдача."""
import logging
import uuid
from io import BytesIO

from django.conf import settings
from django.core.files.base import ContentFile
from django.core.files.storage import FileSystemStorage
from PIL import Image, ImageOps
from rest_framework.exceptions import ValidationError

log = logging.getLogger(__name__)

ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP", "GIF"}
MAX_PIXELS = 50_000_000
MAX_SIDE = 1200
BAD_FILE = "Не удалось прочитать картинку. Нужны JPG, PNG, WebP или GIF"


def storage() -> FileSystemStorage:
    # Создаётся на каждый вызов, чтобы подхватывать MEDIA_ROOT, подменённый в тестах.
    return FileSystemStorage(location=settings.MEDIA_ROOT)


def process_image(upload) -> bytes:
    """Проверяет файл, убирает из него метаданные (в том числе место съёмки) и сжимает до WebP."""
    if upload.size > settings.WISH_IMAGE_MAX_BYTES:
        raise ValidationError({"detail": f"Файл больше {settings.WISH_IMAGE_MAX_BYTES // (1024 * 1024)} МБ"})
    try:
        img = Image.open(upload)
        if img.format not in ALLOWED_FORMATS:
            raise ValueError(img.format)
        if img.width * img.height > MAX_PIXELS:
            raise ValueError("слишком большая")
        img.verify()
        upload.seek(0)
        img = Image.open(upload)
        img.seek(0)  # у анимации берём первый кадр
        img = ImageOps.exif_transpose(img)
        has_alpha = img.mode in ("RGBA", "LA") or (img.mode == "P" and "transparency" in img.info)
        img = img.convert("RGBA" if has_alpha else "RGB")
        img.thumbnail((MAX_SIDE, MAX_SIDE))
        out = BytesIO()
        img.save(out, "WEBP", quality=82, method=4)  # новый файл без EXIF и прочих метаданных
    except ValidationError:
        raise
    except Exception:
        raise ValidationError({"detail": BAD_FILE})
    return out.getvalue()


def save_image(data: bytes, folder: str = "wishlists") -> str:
    return storage().save(f"{folder}/{uuid.uuid4().hex}.webp", ContentFile(data))


def delete_image(name: str) -> None:
    if not name:
        return
    try:
        storage().delete(name)
    except OSError:
        log.warning("Не удалось удалить файл картинки %s", name)
