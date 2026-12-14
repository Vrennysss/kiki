"""Воркер напоминаний: раз в несколько секунд проверяет события и сводки и шлёт Web Push."""
import logging
import time

from django.conf import settings
from django.core.management.base import BaseCommand

from notes.services import purge_trashed_notes
from reminders.push import get_vapid
from reminders.services import run_tick

log = logging.getLogger(__name__)
TRASH_PURGE_INTERVAL = 3600


class Command(BaseCommand):
    help = "Рассылает напоминания. Работает постоянно; --once делает один проход и выходит."

    def add_arguments(self, parser):
        parser.add_argument("--once", action="store_true", help="один проход и выход")
        parser.add_argument("--interval", type=int, default=settings.REMINDER_INTERVAL, help="пауза между проходами, секунд")

    def handle(self, *args, once, interval, **options):
        get_vapid()  # ключи появятся сразу, ещё до первой подписки
        if once:
            self.stdout.write(f"Отправлено: {run_tick()}")
            return
        log.info("Воркер напоминаний запущен, проверка каждые %s с", interval)
        last_trash_purge: float | None = None
        while True:
            try:
                run_tick()
            except Exception:  # временная ошибка базы не должна останавливать воркер
                log.exception("Ошибка прохода воркера")
            now_mono = time.monotonic()
            if last_trash_purge is None or now_mono - last_trash_purge >= TRASH_PURGE_INTERVAL:
                try:
                    purged = purge_trashed_notes()
                    if purged:
                        log.info("Очищена корзина заметок: удалено %s", purged)
                except Exception:
                    log.exception("Ошибка очистки корзины заметок")
                last_trash_purge = now_mono
            time.sleep(interval)
