import { plural } from './dates'

const DAY_MS = 24 * 60 * 60 * 1000

/** Сколько полных дней осталось до автоматического удаления заметки из корзины. */
export function trashDaysLeft(trashedAt: string, trashDays = 30, now = Date.now()): number {
  const start = Date.parse(trashedAt)
  if (Number.isNaN(start)) return trashDays
  const left = Math.floor((start + trashDays * DAY_MS - now) / DAY_MS)
  return Math.min(trashDays, Math.max(0, left))
}

/** Подпись на карточке в корзине: «осталось 29 дней», «остался 1 день» или «удалится сегодня». */
export function trashLeftText(trashedAt: string, trashDays = 30, now = Date.now()): string {
  const days = trashDaysLeft(trashedAt, trashDays, now)
  if (days <= 0) return 'удалится сегодня'
  const verb = days % 10 === 1 && days % 100 !== 11 ? 'остался' : 'осталось'
  return `${verb} ${plural(days, 'день', 'дня', 'дней')}`
}

/** Подсказка в окне заметки из корзины. */
export function trashDialogHint(trashedAt: string, trashDays = 30, now = Date.now()): string {
  const days = trashDaysLeft(trashedAt, trashDays, now)
  if (days <= 0) return 'Заметка в корзине · удалится сегодня'
  return `Заметка в корзине · удалится через ${plural(days, 'день', 'дня', 'дней')}`
}
