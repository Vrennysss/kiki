import { describe, expect, it } from 'vitest'
import { personColor } from './colors'
import { fmtD, inSched, isoLocal, plural, schedText } from './dates'
import { progressWords } from '../pages/Today'

describe('dates', () => {
  it('isoLocal берёт местную дату, а не UTC', () => {
    expect(isoLocal(new Date(2026, 9, 5, 23, 59))).toBe('2026-10-05')
  })
  it('fmtD сокращает месяц без точки', () => {
    expect(fmtD('2026-10-15')).toBe('15 окт')
  })
  it('schedText показывает дату и период', () => {
    expect(schedText({ type: 'none', from: null, to: null })).toBe('')
    expect(schedText({ type: 'date', from: '2026-10-17', to: null })).toBe('17 окт')
    expect(schedText({ type: 'period', from: '2026-10-12', to: '2026-10-23' })).toBe('12–23 окт')
    expect(schedText({ type: 'period', from: '2026-10-28', to: '2026-11-03' })).toBe('28 окт – 3 нояб')
  })
  it('inSched включает обе границы периода', () => {
    const period = { type: 'period' as const, from: '2026-10-12', to: '2026-10-23' }
    expect(inSched(period, '2026-10-12')).toBe(true)
    expect(inSched(period, '2026-10-23')).toBe(true)
    expect(inSched(period, '2026-10-24')).toBe(false)
    expect(inSched({ type: 'date', from: '2026-10-17', to: null }, '2026-10-17')).toBe(true)
    expect(inSched({ type: 'none', from: null, to: null }, '2026-10-17')).toBe(false)
  })
  it('plural склоняет по-русски', () => {
    expect(plural(1, 'дело', 'дела', 'дел')).toBe('1 дело')
    expect(plural(3, 'дело', 'дела', 'дел')).toBe('3 дела')
    expect(plural(5, 'дело', 'дела', 'дел')).toBe('5 дел')
    expect(plural(11, 'дело', 'дела', 'дел')).toBe('11 дел')
    expect(plural(21, 'дело', 'дела', 'дел')).toBe('21 дело')
  })
})

describe('personColor', () => {
  it('берёт цвет KIKI, иначе стабильный цвет по id', () => {
    expect(personColor('mint', 1)).toBe('mint')
    expect(personColor('oled', 1)).toBe(personColor(null, 1))
    expect(personColor(null, 7)).toBe(personColor(undefined, 7))
  })
})

describe('progressWords', () => {
  it('меняется вместе с прогрессом', () => {
    expect(progressWords(0, 0)).toBe('Свободный день')
    expect(progressWords(0, 5)).toBe('Всё ещё впереди')
    expect(progressWords(1, 5)).toBe('Начало положено')
    expect(progressWords(3, 5)).toBe('Больше половины уже готово')
    expect(progressWords(5, 5)).toBe('Всё сделано. Можно выдохнуть')
  })
})
