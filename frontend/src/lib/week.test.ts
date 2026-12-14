import { describe, expect, it } from 'vitest'
import type { CalEvent } from '../api/types'
import { conflictPairs, dayIndex, fmtWeek, layoutSegments, localToIso, segmentsForWeek, startOfWeek } from './week'

const MON = new Date(2026, 9, 12) // понедельник 12 октября 2026

function ev(id: number, start: Date, end: Date, extra: Partial<CalEvent> = {}): CalEvent {
  return {
    id,
    calendar_id: 1,
    title: `e${id}`,
    note: '',
    location: '',
    lat: null,
    lon: null,
    mentions: [],
    attachments: [],
    starts_at: start.toISOString(),
    ends_at: end.toISOString(),
    all_day: false,
    created_by_id: 1,
    created_by_name: 'Аня',
    ...extra,
  }
}

describe('startOfWeek', () => {
  it('возвращает понедельник для любого дня недели', () => {
    expect(startOfWeek(new Date(2026, 9, 15, 13)).getDate()).toBe(12) // четверг
    expect(startOfWeek(new Date(2026, 9, 18)).getDate()).toBe(12) // воскресенье
    expect(startOfWeek(new Date(2026, 9, 12)).getDate()).toBe(12) // сам понедельник
    expect(startOfWeek(new Date(2026, 9, 19)).getDate()).toBe(19) // следующий понедельник
  })
})

describe('fmtWeek', () => {
  it('пишет неделю в пределах месяца и через границу месяцев', () => {
    expect(fmtWeek(MON)).toBe('12–18 октября')
    expect(fmtWeek(new Date(2026, 9, 26))).toBe('26 октября – 1 ноября')
  })
})

describe('segmentsForWeek', () => {
  it('переводит время в часы дня', () => {
    const [seg] = segmentsForWeek([ev(1, new Date(2026, 9, 15, 14, 30), new Date(2026, 9, 15, 15, 45))], MON)
    expect(seg).toMatchObject({ day: 3, start: 14.5, end: 15.75 })
  })
  it('режет ночное событие на два дня', () => {
    const segs = segmentsForWeek([ev(1, new Date(2026, 9, 16, 22), new Date(2026, 9, 17, 2))], MON)
    expect(segs.map((s) => [s.day, s.start, s.end])).toEqual([[4, 22, 24], [5, 0, 2]])
  })
  it('обрезает событие границами недели и пропускает чужие недели', () => {
    const edge = segmentsForWeek([ev(1, new Date(2026, 9, 11, 22), new Date(2026, 9, 12, 1))], MON)
    expect(edge.map((s) => [s.day, s.start, s.end])).toEqual([[0, 0, 1]])
    expect(segmentsForWeek([ev(2, new Date(2026, 9, 25, 10), new Date(2026, 9, 25, 11))], MON)).toEqual([])
  })
  it('события на весь день уходят в отдельную строку', () => {
    expect(segmentsForWeek([ev(1, new Date(2026, 9, 17), new Date(2026, 9, 18), { all_day: true })], MON)).toEqual([])
  })
})

describe('layoutSegments', () => {
  it('ставит пересекающиеся события в соседние колонки, а подряд идущие не трогает', () => {
    const segs = layoutSegments(
      segmentsForWeek(
        [
          ev(1, new Date(2026, 9, 15, 14), new Date(2026, 9, 15, 15)),
          ev(2, new Date(2026, 9, 15, 14, 30), new Date(2026, 9, 15, 15, 30)),
          ev(3, new Date(2026, 9, 15, 15, 30), new Date(2026, 9, 15, 16)),
        ],
        MON,
      ),
    )
    const by = Object.fromEntries(segs.map((s) => [s.ev.id, s]))
    expect([by[1].col, by[1].cols, by[2].col, by[2].cols]).toEqual([0, 2, 1, 2])
    expect([by[3].col, by[3].cols]).toEqual([0, 1])
  })
  it('считает пары пересечений', () => {
    const segs = layoutSegments(
      segmentsForWeek(
        [
          ev(1, new Date(2026, 9, 15, 14), new Date(2026, 9, 15, 15)),
          ev(2, new Date(2026, 9, 15, 14, 30), new Date(2026, 9, 15, 15, 30)),
          ev(3, new Date(2026, 9, 16, 14), new Date(2026, 9, 16, 15)),
        ],
        MON,
      ),
    )
    expect(conflictPairs(segs)).toHaveLength(1)
  })
})

describe('dayIndex и localToIso', () => {
  it('находит номер дня внутри недели', () => {
    expect(dayIndex(new Date(2026, 9, 15, 23), MON)).toBe(3)
    expect(dayIndex(new Date(2026, 9, 19), MON)).toBeNull()
  })
  it('собирает ISO из полей формы по местному времени', () => {
    expect(new Date(localToIso('2026-10-15', '14:30')).getHours()).toBe(14)
    expect(new Date(localToIso('2026-10-15', '14:30')).getMinutes()).toBe(30)
  })
})
