import { describe, expect, it } from 'vitest'
import { plural } from './dates'

describe('plural', () => {
  it('11–14 всегда во множественном', () => {
    for (const n of [11, 12, 13, 14, 111, 112]) expect(plural(n, 'задача', 'задачи', 'задач')).toBe(`${n} задач`)
  })
  it('1, 2–4 и 5+ с учётом десятков', () => {
    expect(plural(1, 'задача', 'задачи', 'задач')).toBe('1 задача')
    expect(plural(21, 'задача', 'задачи', 'задач')).toBe('21 задача')
    expect(plural(3, 'задача', 'задачи', 'задач')).toBe('3 задачи')
    expect(plural(22, 'задача', 'задачи', 'задач')).toBe('22 задачи')
    expect(plural(5, 'задача', 'задачи', 'задач')).toBe('5 задач')
    expect(plural(0, 'задача', 'задачи', 'задач')).toBe('0 задач')
  })
})
