import { describe, expect, it } from 'vitest'
import { BG_INTENSITIES, BG_STYLES, DEFAULT_BG, parseBgConfig } from './background'

describe('parseBgConfig', () => {
  it('возвращает значения по умолчанию для пустых и битых входов', () => {
    expect(parseBgConfig(undefined)).toEqual(DEFAULT_BG)
    expect(parseBgConfig(null)).toEqual(DEFAULT_BG)
    expect(parseBgConfig('')).toEqual(DEFAULT_BG)
    expect(parseBgConfig(42)).toEqual(DEFAULT_BG)
    expect(parseBgConfig([])).toEqual(DEFAULT_BG)
    expect(parseBgConfig({})).toEqual(DEFAULT_BG)
    expect(parseBgConfig({ style: 'unknown', intensity: 'extreme' })).toEqual(DEFAULT_BG)
  })

  it('принимает все валидные стили и интенсивности', () => {
    for (const s of BG_STYLES) {
      for (const [intensity] of BG_INTENSITIES) {
        expect(parseBgConfig({ style: s.id, intensity })).toEqual({ style: s.id, intensity })
      }
    }
  })

  it('сохраняет валидное поле, если второе поле битое или отсутствует', () => {
    expect(parseBgConfig({ style: 'stars' })).toEqual({ style: 'stars', intensity: DEFAULT_BG.intensity })
    expect(parseBgConfig({ style: 'orbits', intensity: 'bad' })).toEqual({
      style: 'orbits',
      intensity: DEFAULT_BG.intensity,
    })
    expect(parseBgConfig({ style: 123, intensity: 'high' })).toEqual({
      style: DEFAULT_BG.style,
      intensity: 'high',
    })
    expect(parseBgConfig({ intensity: 'low' })).toEqual({
      style: DEFAULT_BG.style,
      intensity: 'low',
    })
  })
})