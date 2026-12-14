import { describe, expect, it } from 'vitest'
import type { Task } from '../api/types'
import { doneLabel, isFolded, splitDone } from './doneFold'

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).toISOString()
const mk = (id: number, done: boolean, done_at: string | null, repeat: Task['repeat'] = null): Task => ({
  id, list_id: 1, title: `Задача ${id}`, note: '', done, done_at, assignee_id: null, date: null, repeat, occurrence: null, created_at: '',
})

describe('splitDone', () => {
  const today = '2026-12-07'

  it('выполненная сегодня остаётся в списке, вчерашняя и без даты уходят в блок', () => {
    const tasks = [mk(1, false, null), mk(2, true, at(2026, 12, 7, 0)), mk(3, true, at(2026, 12, 6, 23)), mk(4, true, null)]
    const { active, folded } = splitDone(tasks, today)
    expect(active.map((t) => t.id)).toEqual([1, 2])
    expect(folded.map((t) => t.id)).toEqual([3, 4])
  })

  it('в блоке новые сверху, без даты в конце', () => {
    const tasks = [mk(1, true, null), mk(2, true, at(2026, 12, 1)), mk(3, true, at(2026, 12, 5)), mk(4, true, null)]
    expect(splitDone(tasks, today).folded.map((t) => t.id)).toEqual([3, 2, 4, 1])
  })

  it('повторяющиеся не сворачиваются', () => {
    expect(isFolded(mk(1, true, null, { type: 'weekly', days: [1], every: 1, until: null }), today)).toBe(false)
  })

  it('со сменой суток сегодняшние уходят вниз', () => {
    const t = mk(1, true, at(2026, 12, 7, 23))
    expect(isFolded(t, '2026-12-07')).toBe(false)
    expect(isFolded(t, '2026-12-08')).toBe(true)
  })

  it('граница по местной дате, а не по UTC', () => {
    // 00:30 по местному времени это сегодня, даже если в UTC ещё вчера.
    expect(isFolded(mk(1, true, new Date(2026, 11, 7, 0, 30).toISOString()), today)).toBe(false)
    expect(isFolded(mk(1, true, new Date(2026, 11, 6, 23, 59).toISOString()), today)).toBe(true)
  })
})

describe('doneLabel', () => {
  it('вчера, дата или давно', () => {
    expect(doneLabel(mk(1, true, at(2026, 12, 6)), '2026-12-07')).toBe('вчера')
    expect(doneLabel(mk(1, true, at(2026, 12, 5)), '2026-12-07')).toBe('5 дек')
    expect(doneLabel(mk(1, true, at(2026, 12, 31)), '2027-01-01')).toBe('вчера')
    expect(doneLabel(mk(1, true, null), '2026-12-07')).toBe('давно')
  })
})
