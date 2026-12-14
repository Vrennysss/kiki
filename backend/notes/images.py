"""Проверка и подготовка картинок для заметок.

Тип определяется по содержимому, а не по тому, что назвал браузер. Картинку открывает Pillow, и тогда она
перекодируется: пропадают метаданные (в том числе координаты съёмки), учитывается поворот с телефона, большая сторона
сжимается до NOTE_IMAGE_SIDE. Анимированный GIF остаётся как есть, но тоже проверяется. SVG не принимается: это код.
"""
import io

from django.conf import settings
from PIL import Image, ImageOps, UnidentifiedImageError

MAX_PIXELS = 60_000_000

MIME = {"PNG": "image/png", "JPEG": "image/jpeg", "WEBP": "image/webp", "GIF": "image/gif"}


class BadImage(Exception):
    """Файл не картинка, слишком большой или повреждён."""


def prepare(raw: bytes) -> tuple[bytes, str]:
    """Возвращает (байты для хранения, mime). Бросает BadImage."""
    try:
        with Image.open(io.BytesIO(raw)) as probe:
            fmt = probe.format
            width, height = probe.size
            animated = getattr(probe, "is_animated", False)
        if fmt not in MIME:
            raise BadImage("Подходят PNG, JPEG, WebP и GIF")
        if width * height > MAX_PIXELS:
            raise BadImage("Слишком большая картинка")
        with Image.open(io.BytesIO(raw)) as img:
            img.load()  # битый файл падает здесь, а не при показе
            if fmt == "GIF" and (animated or max(width, height) <= settings.NOTE_IMAGE_SIDE):
                return raw, MIME[fmt]
            img = ImageOps.exif_transpose(img)
            img.thumbnail((settings.NOTE_IMAGE_SIDE, settings.NOTE_IMAGE_SIDE), Image.LANCZOS)
            out = io.BytesIO()
            if fmt == "JPEG":
                img.convert("RGB").save(out, "JPEG", quality=86, optimize=True)
            elif fmt == "WEBP":
                img.save(out, "WEBP", quality=86)
            else:  # PNG и крупный GIF без анимации
                fmt = "PNG"
                img.save(out, "PNG", optimize=True)
            return out.getvalue(), MIME[fmt]
    except BadImage:
        raise
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError, SyntaxError):
        raise BadImage("Это не картинка или файл повреждён")
