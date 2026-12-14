from django.core.management.base import BaseCommand

from vault.crypto import generate_master_key


class Command(BaseCommand):
    help = "Печатает новый главный ключ хранилища для VAULT_MASTER_KEY."

    def handle(self, *args, **options):
        self.stdout.write(f"VAULT_MASTER_KEY={generate_master_key()}")
