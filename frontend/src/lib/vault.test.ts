import { describe, expect, it } from 'vitest'
import { daysLeft, fmtSize, isImageName, nearestPreset, untilShort } from './vault'

describe('fmtSize', () => {
  it('пишет размер по-русски', () => {
    expect(fmtSize(0)).toBe('0 Б')
    expect(fmtSize(900)).toBe('900 Б')
    expect(fmtSize(96 * 1024)).toBe('96 КБ')
    expect(fmtSize(2.4 * 1024 * 1024)).toBe('2,4 МБ')
    expect(fmtSize(1024 ** 3)).toBe('1,0 ГБ')
  })
})

describe('сроки доступа', () => {
  const now = new Date('2026-10-15T10:00:00Z').getTime()
  const inDays = (n: number) => new Date(now + n * 86_400_000 - 1000).toISOString()
  it('бессрочный доступ', () => {
    expect(untilShort(null)).toBe('постоянно')
    expect(nearestPreset(null, now)).toBe('0')
  })
  it('подбирает ближайший вариант срока', () => {
    expect(nearestPreset(inDays(1), now)).toBe('1')
    expect(nearestPreset(inDays(6), now)).toBe('7')
    expect(nearestPreset(inDays(7), now)).toBe('7')
    expect(nearestPreset(inDays(20), now)).toBe('30')
  })
  it('остаток дней не меньше одного', () => {
    expect(daysLeft(new Date(now + 1000).toISOString(), now)).toBe(1)
    expect(daysLeft(new Date(now + 3 * 86_400_000).toISOString(), now)).toBe(3)
  })
  it('срок словами', () => {
    expect(untilShort('2026-11-14T10:00:00Z')).toBe('до 14 ноября')
  })
})

describe('isImageName', () => {
  it('узнаёт картинки по расширению', () => {
    expect(isImageName('Билеты.PNG')).toBe(true)
    expect(isImageName('scan.jpeg')).toBe(true)
    expect(isImageName('Паспорт.pdf')).toBe(false)
  })
})
