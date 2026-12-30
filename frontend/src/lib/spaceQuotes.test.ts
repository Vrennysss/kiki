import { describe, expect, it } from 'vitest'
import { dailySpaceQuote, SPACE_QUOTES } from './spaceQuotes'

describe('spaceQuotes', () => {
  it('содержит ровно 50 уникальных цитат', () => {
    expect(SPACE_QUOTES).toHaveLength(50)
    const ids = new Set(SPACE_QUOTES.map((q) => q.id))
    expect(ids.size).toBe(50)
    for (const q of SPACE_QUOTES) {
      expect(q.text.trim().length).toBeGreaterThan(0)
      expect(q.author.trim().length).toBeGreaterThan(0)
    }
  })

  it('детерминированно возвращает одну цитату для одной даты и меняет её на следующий день', () => {
    const d1a = dailySpaceQuote('2026-12-30')
    const d1b = dailySpaceQuote('2026-12-30')
    const d2 = dailySpaceQuote('2026-12-31')
    const d3 = dailySpaceQuote('2027-01-01')
    expect(d1a).toEqual(d1b)
    expect(d2.id).not.toBe(d1a.id)
    expect(d3.id).not.toBe(d2.id)
  })

  it('за 50 последовательных дней проходит все 50 цитат без повторов', () => {
    const seen = new Set<number>()
    const base = Date.UTC(2026, 0, 1)
    for (let i = 0; i < 50; i++) {
      const dt = new Date(base + i * 86_400_000)
      const iso = dt.toISOString().slice(0, 10)
      seen.add(dailySpaceQuote(iso).id)
    }
    expect(seen.size).toBe(50)
  })
})
