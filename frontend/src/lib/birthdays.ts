import type { Birthday } from '../api/types'
import { isoLocal, plural } from './dates'

export interface BirthdayHit {
  birthday: Birthday
  /** Сколько исполняется; null, если год рождения не указан. */
  age: number | null
  jubilee: boolean
}

/** Юбилей: круглые десятки, а с 50 лет ещё и круглые пятилетия. */
export const isJubilee = (age: number | null): boolean => age !== null && age >= 10 && (age % 10 === 0 || (age >= 50 && age % 5 === 0))

const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0

/** День рождения в нужном году; 29 февраля в невисокосный год празднуется 28-го. */
export function occurrence(b: Pick<Birthday, 'month' | 'day'>, year: number): Date {
  const day = b.month === 2 && b.day === 29 && !isLeap(year) ? 28 : b.day
  return new Date(year, b.month - 1, day)
}

/** «30 лет», «21 год». */
export const ageText = (age: number) => plural(age, 'год', 'года', 'лет')

/** Дни рождения по дням периода [from, to] (включительно): ключ день в формате ГГГГ-ММ-ДД. */
export function birthdaysByDay(list: Birthday[], from: Date, to: Date): Map<string, BirthdayHit[]> {
  const out = new Map<string, BirthdayHit[]>()
  for (let y = from.getFullYear(); y <= to.getFullYear(); y++) {
    for (const b of list) {
      const d = occurrence(b, y)
      if (d < from || d > to) continue
      const age = b.year === null ? null : y - b.year
      if (age !== null && age <= 0) continue
      const key = isoLocal(d)
      const hit: BirthdayHit = { birthday: b, age, jubilee: isJubilee(age) }
      const cur = out.get(key)
      if (cur) cur.push(hit)
      else out.set(key, [hit])
    }
  }
  for (const hits of out.values()) hits.sort((p, q) => p.birthday.name.localeCompare(q.birthday.name, 'ru'))
  return out
}

export interface NextBirthday {
  date: Date
  age: number | null
  /** Через сколько дней: 0 значит сегодня. */
  days: number
}

/** Ближайший день рождения, считая сегодняшний. */
export function nextBirthday(b: Birthday, today: Date): NextBirthday {
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  let date = occurrence(b, t.getFullYear())
  if (date < t) date = occurrence(b, t.getFullYear() + 1)
  const days = Math.round((date.getTime() - t.getTime()) / 86_400_000)
  return { date, age: b.year === null ? null : date.getFullYear() - b.year, days }
}

/** Подпись подсказки: «Анна исполняется 30 лет, юбилей». */
export function birthdayTitle(h: BirthdayHit): string {
  const base = h.age === null ? `День рождения: ${h.birthday.name}` : `День рождения: ${h.birthday.name}, исполняется ${ageText(h.age)}`
  return h.jubilee ? `${base}. Юбилей!` : base
}

/** Подпись в клетке: «Анна · 30». */
export const birthdayLabel = (h: BirthdayHit) => (h.age === null ? h.birthday.name : `${h.birthday.name} · ${h.age}`)