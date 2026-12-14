import { describe, expect, it } from 'vitest'
import { durationLabel, parseTime, timeSlots, toMinutes } from './time'

describe('parseTime', () => {
  it('понимает привычные записи', () => {
    expect(parseTime('9')).toBe('09:00')
    expect(parseTime('930')).toBe('09:30')
    expect(parseTime('9:30')).toBe('09:30')
    expect(parseTime('9.30')).toBe('09:30')
    expect(parseTime(' 18:05 ')).toBe('18:05')
    expect(parseTime('1730')).toBe('17:30')
    expect(parseTime('9:3')).toBe('09:30')
  })
  it('не принимает лишнее', () => {
    for (const bad of ['', '24:00', '12:60', 'abc', '99', '12345', '1:2:3']) expect(parseTime(bad)).toBeNull()
  })
})

describe('timeSlots и длительность', () => {
  it('шаг и границы', () => {
    const s = timeSlots(30)
    expect(s).toHaveLength(48)
    expect(s[0]).toBe('00:00')
    expect(s[47]).toBe('23:30')
    expect(timeSlots(15)).toHaveLength(96)
  })
  it('минуты и подписи', () => {
    expect(toMinutes('10:15')).toBe(615)
    expect(durationLabel(30)).toBe('30 мин')
    expect(durationLabel(60)).toBe('1 ч')
    expect(durationLabel(90)).toBe('1,5 ч')
    expect(durationLabel(135)).toBe('2 ч 15 мин')
  })
})
