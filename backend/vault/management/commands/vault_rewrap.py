"""После смены главного ключа: закрывает ключи всех файлов новым ключом. Сами файлы не перешифровываются."""
from django.core.management.base import BaseCommand

from vault.crypto import is_current, unwrap_key, wrap_key
from vault.models import VaultFile


class Command(BaseCommand):
    help = (
        "Закрывает ключи файлов текущим VAULT_MASTER_KEY. Порядок смены: поставьте новый ключ в VAULT_MASTER_KEY, "
        "старый перенесите в VAULT_OLD_KEYS, запустите команду, затем уберите старый ключ."
    )

    def handle(self, *args, **options):
        done = skipped = 0
        for file in VaultFile.objects.only("id", "wrapped_key").iterator():
            if is_current(file.wrapped_key):
                skipped += 1
                continue
            VaultFile.objects.filter(pk=file.pk).update(wrapped_key=wrap_key(unwrap_key(file.wrapped_key)))
            done += 1
        self.stdout.write(f"Переписано ключей: {done}, уже текущих: {skipped}")
