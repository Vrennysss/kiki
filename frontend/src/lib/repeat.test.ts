import { describe, expect, it } from 'vitest'
import { occursOn, repeatError, repeatText, upcoming, type Repeat } from './repeat'

const weekly = (days: number[], until: string | null = null): Repeat => ({ type: 'weekly', days, every: 1, until })
const monthly = (days: number[]): Repeat => ({ type: 'monthly', days, every: 1, until: null })
const every = (n: number): Repeat => ({ type: 'interval', days: [], every: n, until: null })

describe('repeatText', () => {
  it('по дням недели', () => {
    expect(repeatText(weekly([0, 2, 4]))).toBe('по пн, ср, пт')
    expect(repeatText(weekly([4, 0, 2]))).toBe('по пн, ср, пт')
    expect(repeatText(weekly([0, 1, 2, 3, 4]))).toBe('по будням')
    expect(repeatText(weekly([5, 6]))).toBe('по выходным')
    expect(repeatText(weekly([0, 1, 2, 3, 4, 5, 6]))).toBe('каждый день')
  })
  it('по числам месяца', () => {
    expect(repeatText(monthly([1, 15]))).toBe('1, 15 числа каждого месяца')
    expect(repeatText(monthly([-1]))).toBe('в последний день месяца')
    expect(repeatText(monthly([5, -1]))).toBe('5 числа и в последний день месяца')
  })
  it('каждые сколько-то дней', () => {
    expect(repeatText(every(1))).toBe('каждый день')
    expect(repeatText(every(2))).toBe('каждые 2 дня')
    expect(repeatText(every(5))).toBe('каждые 5 дней')
    expect(repeatText(every(21))).toBe('каждые 21 день')
  })
  it('конец повтора', () => {
    expect(repeatText(weekly([0], '2026-12-31'))).toMatch(/^по пн до 31 дек/)
  })
})

describe('occursOn и upcoming (как на сервере)', () => {
  it('по дням недели: не раньше начала', () => {
    const r = weekly([0, 3])
    expect(occursOn(r, '2026-10-01', '2026-10-12')).toBe(true) // понедельник
    expect(occursOn(r, '2026-10-01', '2026-10-13')).toBe(false)
    expect(occursOn(r, '2026-10-14', '2026-10-12')).toBe(false) // до начала
  })
  it('по числам, короткие месяцы и последний день', () => {
    const r = monthly([31])
    expect(occursOn(r, '2026-01-01', '2026-04-30')).toBe(true) // 31 падает на 30-е
    expect(occursOn(r, '2026-01-01', '2026-04-29')).toBe(false)
    expect(occursOn(monthly([-1]), '2026-01-01', '2028-02-29')).toBe(true)
    expect(occursOn(monthly([-1]), '2026-01-01', '2026-02-27')).toBe(false)
  })
  it('через N дней от начала', () => {
    expect(upcoming(every(3), '2026-10-01', '2026-10-01', 4)).toEqual(['2026-10-01', '2026-10-04', '2026-10-07', '2026-10-10'])
    expect(upcoming(every(3), '2026-10-01', '2026-10-05', 2)).toEqual(['2026-10-07', '2026-10-10'])
  })
  it('конец включительно', () => {
    expect(upcoming(every(1), '2026-10-01', '2026-10-05', 10)).toHaveLength(10)
    expect(upcoming({ ...every(2), until: '2026-10-07' }, '2026-10-01', '2026-10-01', 10)).toEqual(['2026-10-01', '2026-10-03', '2026-10-05', '2026-10-07'])
  })
})

describe('repeatError', () => {
  it('ловит пустые правила', () => {
    expect(repeatError(weekly([]), '2026-10-01')).toMatch(/день недели/)
    expect(repeatError(monthly([]), '2026-10-01')).toMatch(/число/)
    expect(repeatError(every(0), '2026-10-01')).toMatch(/1–365/)
    expect(repeatError(weekly([1], '2026-09-01'), '2026-10-01')).toMatch(/раньше/)
    expect(repeatError(weekly([1]), '2026-10-01')).toBe('')
  })
})
