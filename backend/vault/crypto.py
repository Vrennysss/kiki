"""Шифрование файлов хранилища: AES-256-GCM, потоком, с отдельным ключом на каждый файл.

Формат файла на диске: «KVF1» + случайный префикс nonce (8 байт) + блоки по 64 КиБ. Каждый блок зашифрован отдельно,
nonce блока это префикс и его номер. В проверяемые данные (AAD) входят заголовок и признак «последний блок», поэтому
нельзя незаметно переставить, обрезать или подменить блоки: расшифровка тут же упадёт.

Ключ файла (DEK) случаен и хранится в базе, закрытый главным ключом (KEK) из окружения. Сменить главный ключ можно,
не перешифровывая файлы: достаточно заново закрыть ключи файлов (команда vault_rewrap).
"""
import base64
import hashlib
import os
from collections.abc import Iterable, Iterator
from typing import BinaryIO

from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from django.conf import settings

CHUNK = 64 * 1024
MAGIC = b"KVF1"
PREFIX_LEN = 8
HEADER_LEN = len(MAGIC) + PREFIX_LEN
TAG_LEN = 16
NONCE_LEN = 12
WRAP_AAD = b"kiki-vault-dek"


class VaultError(Exception):
    """Файл повреждён, подделан или закрыт другим ключом."""


def _decode_key(text: str) -> bytes:
    try:
        raw = base64.urlsafe_b64decode(text.strip() + "=" * (-len(text.strip()) % 4))
    except ValueError:
        raise VaultError("Ключ хранилища записан неверно")
    if len(raw) != 32:
        raise VaultError("Ключ хранилища должен быть 32 байта в base64url")
    return raw


def generate_master_key() -> str:
    return base64.urlsafe_b64encode(os.urandom(32)).rstrip(b"=").decode()


def master_keys() -> list[bytes]:
    """Текущий главный ключ первым, затем прежние (для чтения после смены)."""
    if settings.VAULT_MASTER_KEY:
        current = _decode_key(settings.VAULT_MASTER_KEY)
    else:  # только для разработки: в рабочем режиме без ключа проект не стартует
        current = hashlib.sha256(b"kiki-dev-vault|" + settings.SECRET_KEY.encode()).digest()
    return [current] + [_decode_key(k) for k in settings.VAULT_OLD_KEYS]


def new_data_key() -> bytes:
    return os.urandom(32)


def wrap_key(dek: bytes) -> bytes:
    nonce = os.urandom(NONCE_LEN)
    return nonce + AESGCM(master_keys()[0]).encrypt(nonce, dek, WRAP_AAD)


def unwrap_key(blob: bytes) -> bytes:
    blob = bytes(blob)
    for key in master_keys():
        try:
            return AESGCM(key).decrypt(blob[:NONCE_LEN], blob[NONCE_LEN:], WRAP_AAD)
        except InvalidTag:
            continue
    raise VaultError("Ключ файла не открывается главным ключом")


def is_current(blob: bytes) -> bool:
    """Закрыт ли ключ файла текущим главным ключом (а не прежним)."""
    blob = bytes(blob)
    try:
        AESGCM(master_keys()[0]).decrypt(blob[:NONCE_LEN], blob[NONCE_LEN:], WRAP_AAD)
        return True
    except InvalidTag:
        return False


def _blocks(chunks: Iterable[bytes]) -> Iterator[tuple[bytes, bool]]:
    """Режет поток на блоки по CHUNK. Блок из цикла никогда не последний: последний это остаток (в пустом потоке пустой)."""
    buf = bytearray()
    for piece in chunks:
        buf += piece
        while len(buf) > CHUNK:
            yield bytes(buf[:CHUNK]), False
            del buf[:CHUNK]
    yield bytes(buf), True


def encrypt_stream(chunks: Iterable[bytes], out: BinaryIO, dek: bytes) -> int:
    """Шифрует поток в out. Возвращает размер исходных данных."""
    prefix = os.urandom(PREFIX_LEN)
    header = MAGIC + prefix
    out.write(header)
    aes = AESGCM(dek)
    total = 0
    for i, (block, last) in enumerate(_blocks(chunks)):
        out.write(aes.encrypt(prefix + i.to_bytes(4, "big"), block, header + (b"\x01" if last else b"\x00")))
        total += len(block)
    return total


def decrypt_stream(src: BinaryIO, dek: bytes) -> Iterator[bytes]:
    """Расшифровывает файл блок за блоком. Любое повреждение это VaultError."""
    header = src.read(HEADER_LEN)
    if len(header) != HEADER_LEN or header[: len(MAGIC)] != MAGIC:
        raise VaultError("Это не файл хранилища")
    prefix = header[len(MAGIC):]
    aes = AESGCM(dek)
    size = CHUNK + TAG_LEN
    current = src.read(size)
    i = 0
    while True:
        following = src.read(size)
        last = not following
        try:
            yield aes.decrypt(prefix + i.to_bytes(4, "big"), current, header + (b"\x01" if last else b"\x00"))
        except (InvalidTag, ValueError):
            raise VaultError("Файл повреждён или изменён")
        if last:
            return
        current = following
        i += 1
