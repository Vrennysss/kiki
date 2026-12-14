import { describe, expect, it } from 'vitest'
import type { BirthdayHit } from './birthdays'
import { tipText } from './birthdayTip'

const hit = (over: Partial<BirthdayHit> = {}): BirthdayHit => ({
  birthday: { id: 1, name: 'Анна', month: 3, day: 12, year: 1990, note: 'торт' },
  age: 36,
  jubilee: false,
  ...over,
})

describe('tipText', () => {
  it('сегодня, завтра, через N дней и уже был', () => {
    expect(tipText(hit(), 0).heading).toBe('Анна: сегодня день рождения!')
    expect(tipText(hit(), 1).heading).toBe('Анна: день рождения завтра')
    expect(tipText(hit(), 5).heading).toBe('Анна: день рождения через 5 дней')
    expect(tipText(hit(), -2).heading).toBe('Анна: день рождения был 2 дня назад')
  })
  it('возраст, дата, заметка и юбилей', () => {
    const t = tipText(hit({ age: 60, jubilee: true }), 3)
    expect(t).toMatchObject({ age: 'Исполняется 60 лет', date: '12 марта', note: 'торт', jubilee: true })
    expect(tipText(hit({ age: 36 }), -1).age).toBe('Исполнилось 36 лет')
    expect(tipText(hit({ age: null }), 0).age).toBe('')
  })
})