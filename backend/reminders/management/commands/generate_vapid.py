from django.core.management.base import BaseCommand

from reminders.push import generate_vapid


class Command(BaseCommand):
    help = "Печатает новую пару ключей VAPID для .env (необязательно: без них приложение создаёт ключи само)."

    def handle(self, *args, **options):
        public, private = generate_vapid()
        self.stdout.write(f"VAPID_PUBLIC_KEY={public}\nVAPID_PRIVATE_KEY={private}")
