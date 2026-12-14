import io
import os
from io import StringIO

from django.core.management import call_command
from django.test import SimpleTestCase, TestCase, override_settings

from vault import crypto
from vault.crypto import CHUNK, TAG_LEN, VaultError

KEY_A = crypto.generate_master_key()
KEY_B = crypto.generate_master_key()


def encrypt(data: bytes, dek=None, split=7777) -> tuple[bytes, bytes]:
    dek = dek or crypto.new_data_key()
    out = io.BytesIO()
    pieces = (data[i : i + split] for i in range(0, len(data), split))
    size = crypto.encrypt_stream(pieces, out, dek)
    assert size == len(data)
    return out.getvalue(), dek


def decrypt(blob: bytes, dek: bytes) -> bytes:
    return b"".join(crypto.decrypt_stream(io.BytesIO(blob), dek))


class StreamTests(SimpleTestCase):
    def test_roundtrip_sizes(self):
        for n in (0, 1, 100, CHUNK - 1, CHUNK, CHUNK + 1, 3 * CHUNK, 3 * CHUNK + 5):
            data = os.urandom(n)
            blob, dek = encrypt(data)
            self.assertEqual(decrypt(blob, dek), data, n)

    def test_independent_of_input_chunking(self):
        data = os.urandom(CHUNK * 2 + 123)
        dek = crypto.new_data_key()
        for split in (1000, CHUNK, CHUNK * 3):
            blob, _ = encrypt(data, dek, split)
            self.assertEqual(decrypt(blob, dek), data)

    def test_plaintext_not_in_blob(self):
        data = b"TOP-SECRET-PASSPORT-1234567890" * 100
        blob, _ = encrypt(data)
        self.assertNotIn(b"PASSPORT", blob)
        self.assertEqual(len(blob), crypto.HEADER_LEN + len(data) + TAG_LEN)

    def test_same_data_gives_different_blobs(self):
        data = b"x" * 1000
        dek = crypto.new_data_key()
        self.assertNotEqual(encrypt(data, dek)[0], encrypt(data, dek)[0])

    def test_wrong_key(self):
        blob, _ = encrypt(b"hello")
        with self.assertRaises(VaultError):
            decrypt(blob, crypto.new_data_key())

    def test_flipped_byte_is_detected_anywhere(self):
        data = os.urandom(CHUNK + 500)
        blob, dek = encrypt(data)
        for pos in (0, 5, crypto.HEADER_LEN, crypto.HEADER_LEN + 100, len(blob) // 2, len(blob) - 1):
            bad = bytearray(blob)
            bad[pos] ^= 1
            with self.assertRaises(VaultError, msg=pos):
                decrypt(bytes(bad), dek)

    def test_truncation_is_detected(self):
        data = os.urandom(CHUNK * 3 + 10)
        blob, dek = encrypt(data)
        full = CHUNK + TAG_LEN
        for cut in (len(blob) - 1, crypto.HEADER_LEN + full * 3, crypto.HEADER_LEN + full * 2, crypto.HEADER_LEN + full, crypto.HEADER_LEN, 5, 0):
            with self.assertRaises(VaultError, msg=cut):
                decrypt(blob[:cut], dek)

    def test_chunk_reorder_and_duplicate_are_detected(self):
        data = os.urandom(CHUNK * 3)
        blob, dek = encrypt(data)
        full = CHUNK + TAG_LEN
        head, body = blob[: crypto.HEADER_LEN], blob[crypto.HEADER_LEN :]
        c = [body[i * full : (i + 1) * full] for i in range(len(body) // full)]
        self.assertGreaterEqual(len(c), 3)
        for order in ([1, 0] + list(range(2, len(c))), [0, 0] + list(range(1, len(c)))):
            with self.assertRaises(VaultError):
                decrypt(head + b"".join(c[i] for i in order), dek)

    def test_appended_data_is_detected(self):
        blob, dek = encrypt(os.urandom(CHUNK))
        with self.assertRaises(VaultError):
            decrypt(blob + os.urandom(40), dek)

    def test_not_a_vault_file(self):
        with self.assertRaises(VaultError):
            decrypt(b"PK\x03\x04 not ours at all, plain zip maybe", crypto.new_data_key())

    def test_blocks_of_one_file_cannot_be_moved_to_another(self):
        dek = crypto.new_data_key()
        a, _ = encrypt(os.urandom(CHUNK * 2), dek)
        b, _ = encrypt(os.urandom(CHUNK * 2), dek)
        franken = a[: crypto.HEADER_LEN] + b[crypto.HEADER_LEN :]
        with self.assertRaises(VaultError):
            decrypt(franken, dek)


@override_settings(VAULT_MASTER_KEY=KEY_A, VAULT_OLD_KEYS=[])
class KeyWrapTests(SimpleTestCase):
    def test_wrap_unwrap(self):
        dek = crypto.new_data_key()
        wrapped = crypto.wrap_key(dek)
        self.assertNotIn(dek, wrapped)
        self.assertEqual(crypto.unwrap_key(wrapped), dek)
        self.assertNotEqual(crypto.wrap_key(dek), wrapped)

    def test_other_master_key_cannot_open(self):
        wrapped = crypto.wrap_key(crypto.new_data_key())
        with override_settings(VAULT_MASTER_KEY=KEY_B):
            with self.assertRaises(VaultError):
                crypto.unwrap_key(wrapped)

    def test_old_key_still_opens_until_rewrap(self):
        dek = crypto.new_data_key()
        wrapped = crypto.wrap_key(dek)
        with override_settings(VAULT_MASTER_KEY=KEY_B, VAULT_OLD_KEYS=[KEY_A]):
            self.assertEqual(crypto.unwrap_key(wrapped), dek)
            self.assertFalse(crypto.is_current(wrapped))
            self.assertTrue(crypto.is_current(crypto.wrap_key(dek)))

    def test_tampered_wrapped_key(self):
        wrapped = bytearray(crypto.wrap_key(crypto.new_data_key()))
        wrapped[20] ^= 1
        with self.assertRaises(VaultError):
            crypto.unwrap_key(bytes(wrapped))

    def test_bad_key_format(self):
        for bad in ("short", "!!!!", crypto.generate_master_key()[:-4]):
            with override_settings(VAULT_MASTER_KEY=bad):
                with self.assertRaises(VaultError):
                    crypto.master_keys()

    def test_generated_key_is_32_bytes(self):
        self.assertEqual(len(crypto._decode_key(crypto.generate_master_key())), 32)


class RewrapCommandTests(TestCase):
    def test_rewrap_after_key_change(self):
        from core.models import Space, User
        from vault.models import VaultFile

        user = User.objects.create_user(email="a@example.com", password="correct-horse-42", display_name="А")
        space = Space.objects.create(name="С", created_by=user)
        dek = crypto.new_data_key()
        with override_settings(VAULT_MASTER_KEY=KEY_A, VAULT_OLD_KEYS=[]):
            f = VaultFile.objects.create(space=space, owner=user, name="x", size=1, storage_name="a.bin", wrapped_key=crypto.wrap_key(dek))
        with override_settings(VAULT_MASTER_KEY=KEY_B, VAULT_OLD_KEYS=[KEY_A]):
            out = StringIO()
            call_command("vault_rewrap", stdout=out)
            self.assertIn("Переписано ключей: 1", out.getvalue())
            out = StringIO()
            call_command("vault_rewrap", stdout=out)
            self.assertIn("Переписано ключей: 0", out.getvalue())
        f.refresh_from_db()
        with override_settings(VAULT_MASTER_KEY=KEY_B, VAULT_OLD_KEYS=[]):  # старый ключ уже не нужен
            self.assertEqual(crypto.unwrap_key(f.wrapped_key), dek)

    def test_generate_command(self):
        out = StringIO()
        call_command("generate_vault_key", stdout=out)
        self.assertTrue(out.getvalue().startswith("VAULT_MASTER_KEY="))
