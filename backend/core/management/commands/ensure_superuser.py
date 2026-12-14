import os

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand


class Command(BaseCommand):
    help = "Создаёт первого администратора из ADMIN_EMAIL / ADMIN_PASSWORD / ADMIN_NAME, если его ещё нет."

    def handle(self, *args, **options):
        email = os.environ.get("ADMIN_EMAIL", "").strip().lower()
        password = os.environ.get("ADMIN_PASSWORD", "")
        name = os.environ.get("ADMIN_NAME", "").strip() or "Администратор"
        if not email or not password:
            self.stdout.write("ADMIN_EMAIL/ADMIN_PASSWORD не заданы, администратор не создаётся")
            return
        from core.services import ensure_personal_space

        User = get_user_model()
        if User.objects.filter(email=email).exists():
            self.stdout.write(f"Администратор {email} уже существует")
            return
        ensure_personal_space(User.objects.create_superuser(email=email, password=password, display_name=name))
        self.stdout.write(self.style.SUCCESS(f"Создан администратор {email}"))
