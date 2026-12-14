import type { Task } from '../api/types'
import { fmtD, isoLocal, parseIso } from './dates'
import { addDays } from './week'

/** День выполнения по местному времени (ГГГГ-ММ-ДД). null, если дата неизвестна: задачу отметили до появления done_at. */
export function doneDay(t: Task): string | null {
  return t.done_at ? isoLocal(new Date(t.done_at)) : null
}

/** Выполненная обычная задача уходит в свёрнутый блок со следующего дня. Сегодняшние остаются на месте. */
export function isFolded(t: Task, today: string): boolean {
  if (t.repeat || !t.done) return false
  const day = doneDay(t)
  return day === null || day < today
}

/** Делит задачи на основной список и блок «Выполненные»: в блоке новые сверху, без даты в конце. */
export function splitDone(tasks: Task[], today: string): { active: Task[]; folded: Task[] } {
  const active: Task[] = []
  const folded: Task[] = []
  for (const t of tasks) (isFolded(t, today) ? folded : active).push(t)
  folded.sort((a, b) => (b.done_at ? Date.parse(b.done_at) : -Infinity) - (a.done_at ? Date.parse(a.done_at) : -Infinity) || b.id - a.id)
  return { active, folded }
}

/** «вчера», «5 дек» или «давно», если дата выполнения неизвестна. */
export function doneLabel(t: Task, today: string): string {
  const day = doneDay(t)
  if (day === null) return 'давно'
  if (day === isoLocal(addDays(parseIso(today), -1))) return 'вчера'
  return fmtD(day)
}
