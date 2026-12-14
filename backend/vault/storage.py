"""Где лежат зашифрованные файлы: MEDIA_ROOT/vault/<случайное имя>.bin. Имя файла на диске ничего не говорит о содержимом."""
import logging
import os
import uuid
from pathlib import Path

from django.conf import settings

log = logging.getLogger(__name__)


def vault_dir() -> Path:
    path = Path(settings.MEDIA_ROOT) / "vault"
    path.mkdir(parents=True, exist_ok=True)
    return path


def new_name() -> str:
    return f"{uuid.uuid4().hex}.bin"


def path_of(name: str) -> Path:
    # Имя берётся из базы, но на всякий случай не даём выйти из каталога хранилища.
    return vault_dir() / os.path.basename(name)


def delete_blob(name: str) -> None:
    if not name:
        return
    try:
        path_of(name).unlink(missing_ok=True)
    except OSError:
        log.warning("Не удалось удалить файл хранилища %s", name)
