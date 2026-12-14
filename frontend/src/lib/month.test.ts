import { describe, expect, it } from 'vitest'
import type { Calendar, CalEvent, Deadlines } from '../api/types'
import { viewRange, shiftAnchor } from '../pages/Calendar'
import { addMonths, dayItems, daySpans, density, isSpan, eventDays, fmtDayTitle, fmtMonthTitle, monthWeeks, sameMonth } from './month'
import { isoLocal } from './dates'

const d = (y: number, m: number, day: number) => new Date(y, m - 1, day)
const ev = (id: number, title: string, from: Date, to: Date, extra: Partial<CalEvent> = {}): CalEvent => ({
  id,
  calendar_id: 1,
  title,
  note: '',
  location: '',
  lat: null,
  lon: null,
  mentions: [],
  attachments: [],
  starts_at: from.toISOString(),
  ends_at: to.toISOString(),
  all_day: false,
  created_by_id: null,
  created_by_name: null,
  ...extra,
})
const cal = { id: 1, color: 'mint', icon: 'cake' } as Calendar
const none: Deadlines = { lists: [], tasks: [] }

describe('monthWeeks', () => {
  it('октябрь 2026 начинается в четверг: сетка с 28 сентября по 1 ноября, пять рядов', () => {
    const w = monthWeeks(d(2026, 10, 15))
    expect(w).toHaveLength(5)
    expect(isoLocal(w[0][0])).toBe('2026-09-28')
    expect(isoLocal(w[4][6])).toBe('2026-11-01')
    expect(w.every((row) => row.length === 7)).toBe(true)
  })
  it('февраль 2027 ровно в четыре ряда, а август 2026 в шесть', () => {
    expect(monthWeeks(d(2027, 2, 10))).toHaveLength(4)
    expect(monthWeeks(d(2026, 8, 10))).toHaveLength(6)
  })
  it('в каждом ряду понедельник первый', () => {
    for (const row of monthWeeks(d(2026, 3, 1))) expect(row[0].getDay()).toBe(1)
  })
  it('содержит все дни месяца по одному разу', () => {
    const days = monthWeeks(d(2028, 2, 5)).flat().filter((x) => sameMonth(x, d(2028, 2, 1)))
    expect(days).toHaveLength(29) // високосный год
  })
})

describe('заголовки и сдвиги', () => {
  it('заголовок месяца с большой буквы и без «г.»', () => {
    expect(fmtMonthTitle(d(2026, 10, 15))).toBe('Октябрь 2026')
    expect(fmtDayTitle(d(2026, 10, 16))).toBe('Пятница, 16 октября')
  })
  it('месяц сдвигается от первого числа, без перескока через короткие месяцы', () => {
    expect(isoLocal(addMonths(d(2026, 1, 31), 1))).toBe('2026-02-01')
    expect(isoLocal(shiftAnchor('month', d(2026, 12, 20), 1))).toBe('2027-01-01')
    expect(isoLocal(shiftAnchor('month', d(2026, 1, 20), -1))).toBe('2025-12-01')
  })
  it('день, неделя и год', () => {
    expect(isoLocal(shiftAnchor('day', d(2026, 10, 31), 1))).toBe('2026-11-01')
    expect(isoLocal(shiftAnchor('week', d(2026, 10, 15), -1))).toBe('2026-10-08')
    expect(isoLocal(shiftAnchor('year', d(2026, 10, 15), 1))).toBe('2027-01-01')
  })
  it('диапазоны загрузки по видам', () => {
    expect(viewRange('day', d(2026, 10, 15))).toEqual({ start: d(2026, 10, 15), days: 1 })
    expect(isoLocal(viewRange('week', d(2026, 10, 15)).start)).toBe('2026-10-12')
    expect(viewRange('month', d(2026, 10, 15)).days).toBe(35)
    expect(viewRange('month', d(2026, 10, 15)).days).toBeLessThanOrEqual(62) // предел API событий
    expect(viewRange('year', d(2026, 5, 5)).days).toBe(365)
    expect(viewRange('year', d(2028, 5, 5)).days).toBe(366)
  })
})

describe('eventDays', () => {
  it('событие, заканчивающееся ровно в полночь, не захватывает следующий день', () => {
    const [a, b] = eventDays(ev(1, 'x', new Date(2026, 9, 15, 20), new Date(2026, 9, 16, 0, 0)))
    expect([isoLocal(a), isoLocal(b)]).toEqual(['2026-10-15', '2026-10-15'])
  })
  it('событие через полночь занимает два дня', () => {
    const [a, b] = eventDays(ev(1, 'x', new Date(2026, 9, 15, 22), new Date(2026, 9, 16, 1)))
    expect([isoLocal(a), isoLocal(b)]).toEqual(['2026-10-15', '2026-10-16'])
  })
  it('событие на весь день с исключённым концом', () => {
    const [a, b] = eventDays(ev(1, 'x', d(2026, 10, 14), d(2026, 10, 17), { all_day: true }))
    expect([isoLocal(a), isoLocal(b)]).toEqual(['2026-10-14', '2026-10-16'])
  })
})

describe('dayItems', () => {
  it('кладёт события, списки и задачи по дням и сортирует внутри дня', () => {
    const deadlines: Deadlines = {
      lists: [{ id: 7, name: 'Школа', color: 'sky', icon: 'school', sched: { type: 'period', from: '2026-10-14', to: '2026-10-15' } }],
      tasks: [{ id: 9, list_id: 7, title: 'Сдать форму', date: '2026-10-15', done: false, color: 'sky', icon: 'school' }],
    }
    const events = [
      ev(1, 'Врач', new Date(2026, 9, 15, 15), new Date(2026, 9, 15, 16)),
      ev(2, 'Завтрак', new Date(2026, 9, 15, 9), new Date(2026, 9, 15, 10)),
      ev(3, 'Праздник', d(2026, 10, 15), d(2026, 10, 16), { all_day: true }),
    ]
    const map = dayItems(events, [cal], deadlines, d(2026, 10, 12), d(2026, 10, 18))
    expect(map.get('2026-10-15')!.map((i) => i.label)).toEqual(['Праздник', 'Завтрак', 'Врач', 'Школа', 'Сдать форму'])
    expect(map.get('2026-10-14')!.map((i) => i.kind)).toEqual(['list'])
    expect(map.has('2026-10-13')).toBe(false)
    expect(map.get('2026-10-15')![1].time).toBe('09:00')
    expect(map.get('2026-10-15')![0].time).toBeUndefined()
  })
  it('многодневное событие видно в каждом дне, а время только в первом', () => {
    const map = dayItems([ev(1, 'Поездка', new Date(2026, 9, 14, 18), new Date(2026, 9, 16, 12))], [cal], none, d(2026, 10, 12), d(2026, 10, 18))
    expect([...map.keys()]).toEqual(['2026-10-14', '2026-10-15', '2026-10-16'])
    expect(map.get('2026-10-14')![0].time).toBe('18:00')
    expect(map.get('2026-10-15')![0].time).toBeUndefined()
  })
  it('отбрасывает то, что вне периода', () => {
    const map = dayItems([ev(1, 'Давно', new Date(2026, 8, 1, 10), new Date(2026, 8, 1, 11))], [cal], none, d(2026, 10, 12), d(2026, 10, 18))
    expect(map.size).toBe(0)
  })
  it('цвет и значок берутся из календаря, у сроков из списка', () => {
    const deadlines: Deadlines = { lists: [{ id: 7, name: 'Школа', color: 'sky', icon: 'school', sched: { type: 'date', from: '2026-10-15', to: null } }], tasks: [] }
    const map = dayItems([ev(1, 'А', new Date(2026, 9, 15, 10), new Date(2026, 9, 15, 11))], [cal], deadlines, d(2026, 10, 12), d(2026, 10, 18))
    const [event, list] = map.get('2026-10-15')!
    expect([event.color, event.icon, list.icon]).toEqual(['mint', 'cake', 'school'])
  })
})

describe('растянутые события', () => {
  const trip = ev(5, 'Отпуск', d(2026, 10, 14), d(2026, 10, 17), { all_day: true })
  it('весь день на несколько дней это растянутое событие', () => {
    expect(isSpan(trip)).toBe(true)
    expect(isSpan(ev(1, 'x', d(2026, 10, 15), d(2026, 10, 16), { all_day: true }))).toBe(false)
    expect(isSpan(ev(1, 'x', new Date(2026, 9, 15, 20), new Date(2026, 9, 16, 1)))).toBe(false)
  })
  it('в плашки не попадает, а штриховка есть в каждом дне с краями', () => {
    expect(dayItems([trip], [cal], none, d(2026, 10, 12), d(2026, 10, 18)).size).toBe(0)
    const spans = daySpans([trip], [cal], d(2026, 10, 12), d(2026, 10, 18))
    expect([...spans.keys()]).toEqual(['2026-10-14', '2026-10-15', '2026-10-16'])
    expect(spans.get('2026-10-14')![0]).toMatchObject({ start: true, end: false, color: 'mint' })
    expect(spans.get('2026-10-16')![0]).toMatchObject({ start: false, end: true })
  })
  it('обрезается периодом', () => {
    const spans = daySpans([trip], [cal], d(2026, 10, 15), d(2026, 10, 15))
    expect([...spans.keys()]).toEqual(['2026-10-15'])
  })
})

describe('density', () => {
  it('уровни насыщенности дня', () => {
    expect(density(undefined)).toBe(0)
    expect(density({ events: 0, deadlines: 0 })).toBe(0)
    expect(density({ events: 1, deadlines: 0 })).toBe(1)
    expect(density({ events: 1, deadlines: 1 })).toBe(2)
    expect(density({ events: 2, deadlines: 2 })).toBe(3)
  })
})
