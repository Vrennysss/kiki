import type { CalEvent, Calendar, Deadlines, SpaceColor } from '../api/types'
import { birthdayLabel, type BirthdayHit } from './birthdays'
import { isoLocal, parseIso } from './dates'
import { addDays, startOfDay, startOfWeek } from './week'

export type CalView = 'day' | 'week' | 'month' | 'year'

export const startOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1)
export const addMonths = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth() + n, 1)
export const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
export const sameMonth = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth()

/** Недели месяца целиком, с понедельника: 4–6 рядов по 7 дней, включая хвосты соседних месяцев. */
export function monthWeeks(anchor: Date): Date[][] {
  const first = startOfMonth(anchor)
  const last = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0)
  const weeks: Date[][] = []
  for (let w = startOfWeek(first); w <= last; w = addDays(w, 7)) weeks.push(Array.from({ length: 7 }, (_, i) => addDays(w, i)))
  return weeks
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** «Октябрь 2026». */
export function fmtMonthTitle(d: Date): string {
  return cap(d.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' }).replace(/\s*г\.$/, ''))
}

/** «Пятница, 16 октября». */
export function fmtDayTitle(d: Date): string {
  return cap(d.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' }))
}

/** «Октябрь» без года, для заголовков мини-месяцев. */
export const monthName = (d: Date) => cap(d.toLocaleDateString('ru-RU', { month: 'long' }))

/** Первый и последний день события (включительно) в часовом поясе браузера. Конец события не включается. */
export function eventDays(ev: Pick<CalEvent, 'starts_at' | 'ends_at'>): [Date, Date] {
  const first = startOfDay(new Date(ev.starts_at))
  const end = new Date(ev.ends_at)
  const lastMs = end.getTime() - 1
  const last = startOfDay(new Date(Math.max(lastMs, new Date(ev.starts_at).getTime())))
  return [first, last]
}

/** Событие на несколько дней подряд (весь день): в месяце его рисуют штриховкой на фоне клеток, а не плашкой. */
export function isSpan(ev: Pick<CalEvent, 'starts_at' | 'ends_at' | 'all_day'>): boolean {
  if (!ev.all_day) return false
  const [first, last] = eventDays(ev)
  return last > first
}

export interface SpanMark {
  key: string
  id: number
  label: string
  color: SpaceColor
  /** Первый и последний день события: у них скруглённые края. */
  start: boolean
  end: boolean
  /** Номер штриховки 0–2, чтобы пересекающиеся события не сливались. */
  lane: number
}

/** Растянутые события по дням периода [from, to]: ключ ГГГГ-ММ-ДД. */
export function daySpans(events: CalEvent[], calendars: Calendar[], from: Date, to: Date): Map<string, SpanMark[]> {
  const out = new Map<string, SpanMark[]>()
  const spans = events.filter(isSpan).sort((a, b) => a.starts_at.localeCompare(b.starts_at) || a.id - b.id)
  spans.forEach((ev, idx) => {
    const [first, last] = eventDays(ev)
    const color = calendars.find((c) => c.id === ev.calendar_id)?.color ?? 'lilac'
    for (let d = first < from ? from : first; d <= last && d <= to; d = addDays(d, 1)) {
      const key = isoLocal(d)
      const mark: SpanMark = { key: `s${ev.id}-${key}`, id: ev.id, label: ev.title, color, start: sameDay(d, first), end: sameDay(d, last), lane: idx % 3 }
      const list = out.get(key)
      if (list) list.push(mark)
      else out.set(key, [mark])
    }
  })
  return out
}

export interface DayItem {
  key: string
  kind: 'event' | 'list' | 'task' | 'birthday'
  label: string
  color: SpaceColor
  /** Время начала для обычных событий, «весь день» не показывается. */
  time?: string
  allDay?: boolean
  done?: boolean
  /** Значок календаря или списка. */
  icon?: string
  /** id события, списка или задачи, чтобы вызывающий мог открыть нужное. */
  id: number
  listId?: number
  /** День рождения: сколько исполняется (если известен год) и юбилей ли. */
  age?: number | null
  jubilee?: boolean
  hit?: BirthdayHit
  sortKey: number
}

const KIND_ORDER = { birthday: -1, event: 0, list: 1, task: 2 } as const

/**
 * Раскладывает события и сроки по дням периода [from, to] (включительно): ключ это дата ГГГГ-ММ-ДД.
 * Внутри дня сначала события на весь день, затем по времени, затем сроки списков и задач.
 */
export function dayItems(events: CalEvent[], calendars: Calendar[], deadlines: Deadlines, from: Date, to: Date, birthdays?: Map<string, BirthdayHit[]>): Map<string, DayItem[]> {
  const out = new Map<string, DayItem[]>()
  const push = (day: Date, item: DayItem) => {
    if (day < from || day > to) return
    const key = isoLocal(day)
    const list = out.get(key)
    if (list) list.push(item)
    else out.set(key, [item])
  }
  const colorOf = (id: number): SpaceColor => calendars.find((c) => c.id === id)?.color ?? 'lilac'
  const iconOf = (id: number): string => calendars.find((c) => c.id === id)?.icon ?? ''

  for (const ev of events) {
    if (isSpan(ev)) continue
    const [first, last] = eventDays(ev)
    const start = new Date(ev.starts_at)
    const hh = String(start.getHours()).padStart(2, '0')
    const mm = String(start.getMinutes()).padStart(2, '0')
    for (let d = first; d <= last; d = addDays(d, 1)) {
      push(d, {
        key: `e${ev.id}-${isoLocal(d)}`,
        kind: 'event',
        label: ev.title,
        color: colorOf(ev.calendar_id),
        icon: iconOf(ev.calendar_id),
        time: ev.all_day ? undefined : sameDay(d, first) ? `${hh}:${mm}` : undefined,
        allDay: ev.all_day,
        id: ev.id,
        sortKey: ev.all_day ? -1 : sameDay(d, first) ? start.getHours() * 60 + start.getMinutes() : 0,
      })
    }
  }
  for (const l of deadlines.lists) {
    const from0 = parseIso(l.sched.from!)
    const to0 = l.sched.type === 'period' ? parseIso(l.sched.to!) : from0
    for (let d = from0; d <= to0; d = addDays(d, 1)) {
      push(d, { key: `l${l.id}-${isoLocal(d)}`, kind: 'list', label: l.name, color: l.color, icon: l.icon, id: l.id, sortKey: 0 })
    }
  }
  for (const t of deadlines.tasks) {
    push(parseIso(t.date), { key: `t${t.id}-${t.date}`, kind: 'task', label: t.title, color: t.color, icon: t.icon, done: t.done, id: t.id, listId: t.list_id, sortKey: 0 })
  }
  for (const [key, hits] of birthdays ?? []) {
    for (const h of hits) {
      push(parseIso(key), { key: `b-`, kind: 'birthday', label: birthdayLabel(h), color: 'rose', id: h.birthday.id, age: h.age, jubilee: h.jubilee, hit: h, sortKey: 0 })
    }
  }
  for (const list of out.values()) list.sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || a.sortKey - b.sortKey || a.label.localeCompare(b.label, 'ru'))
  return out
}

export interface DaySummary {
  events: number
  deadlines: number
  /** id календарей, в которых в этот день есть события. */
  calendars?: number[]
}

/** Насыщенность дня для вида «Год»: 0 пусто, 1 мало, 2 средне, 3 много. */
export function density(s: DaySummary | undefined): 0 | 1 | 2 | 3 {
  const n = (s?.events ?? 0) + (s?.deadlines ?? 0)
  return n === 0 ? 0 : n === 1 ? 1 : n <= 3 ? 2 : 3
}
