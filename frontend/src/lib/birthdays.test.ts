import { describe, expect, it } from 'vitest'
import type { Birthday } from '../api/types'
import { ageText, birthdayLabel, birthdaysByDay, isJubilee, nextBirthday, occurrence } from './birthdays'

const b = (over: Partial<Birthday> = {}): Birthday => ({ id: 1, name: 'Анна', month: 3, day: 12, year: 1990, note: '', ...over })

describe('isJubilee', () => {
  it('круглые десятки и пятилетия после 50', () => {
    expect([10, 30, 50, 55, 75].map(isJubilee)).toEqual([true, true, true, true, true])
    expect([null, 5, 25, 31, 49, 52].map(isJubilee)).toEqual([false, false, false, false, false, false])
  })
})

describe('occurrence', () => {
  it('29 февраля в невисокосный год переезжает на 28-е', () => {
    expect(occurrence({ month: 2, day: 29 }, 2025).getDate()).toBe(28)
    expect(occurrence({ month: 2, day: 29 }, 2024).getDate()).toBe(29)
  })
})

describe('birthdaysByDay', () => {
  it('считает возраст и юбилей', () => {
    const map = birthdaysByDay([b()], new Date(2026, 2, 1), new Date(2026, 2, 31))
    const hit = map.get('2026-03-12')![0]
    expect(hit.age).toBe(36)
    expect(hit.jubilee).toBe(false)
    expect(birthdayLabel(hit)).toBe('Анна · 36')
    expect(birthdaysByDay([b({ year: 1996 })], new Date(2026, 2, 1), new Date(2026, 2, 31)).get('2026-03-12')![0].jubilee).toBe(true)
  })
  it('без года возраста нет, а период через Новый год даёт оба года', () => {
    const map = birthdaysByDay([b({ year: null, month: 12, day: 31 }), b({ id: 2, year: null, month: 1, day: 1 })], new Date(2026, 11, 28), new Date(2027, 0, 3))
    expect(map.get('2026-12-31')![0].age).toBeNull()
    expect(map.has('2027-01-01')).toBe(true)
  })
  it('не показывает до года рождения', () => {
    expect(birthdaysByDay([b({ year: 2030 })], new Date(2026, 0, 1), new Date(2026, 11, 31)).size).toBe(0)
  })
})

describe('nextBirthday', () => {
  it('сегодня это ноль дней, прошедший переезжает на следующий год', () => {
    expect(nextBirthday(b(), new Date(2026, 2, 12)).days).toBe(0)
    const n = nextBirthday(b(), new Date(2026, 2, 13))
    expect(n.date.getFullYear()).toBe(2027)
    expect(n.age).toBe(37)
  })
})

describe('ageText', () => {
  it('склоняет', () => {
    expect([1, 2, 5, 11, 21].map(ageText)).toEqual(['1 год', '2 года', '5 лет', '11 лет', '21 год'])
  })
})