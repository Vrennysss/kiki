from django.core.management.base import BaseCommand

from notes.services import purge_trashed_notes


class Command(BaseCommand):
    help = "Удаляет заметки, которые находятся в корзине дольше NOTE_TRASH_DAYS дней."

    def handle(self, *args, **options):
        deleted = purge_trashed_notes()
        self.stdout.write(f"Удалено заметок из корзины: {deleted}")
