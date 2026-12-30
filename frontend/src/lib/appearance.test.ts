import { describe, expect, it } from 'vitest'
import serverKeys from '../../../backend/tasks/appearance.py?raw'
import { COVERS, COVER_KEYS, PATTERNS, PATTERN_KEYS, TASK_COVER_KEYS, coverSrc, patternVars, presetUri } from './appearance'

const fromServer = (name: string) => {
  const m = serverKeys.match(new RegExp(`${name} = \\[([^\\]]*)\\]`))!
  return [...m[1].matchAll(/"([a-z_]+)"/g)].map((x) => x[1])
}

const COSMIC_COVERS = [
  'blackhole',
  'nebula',
  'saturn',
  'constellation',
  'moon',
  'station',
  'galaxy',
  'comet',
  'eclipse',
  'aurora',
  'pulsar',
  'asteroids',
  'supernova',
  'wormhole',
  'observatory',
  'shuttle',
  'crystals',
  'quasar',
  'binary',
  'rings',
  'meteor',
]

const CONSTELLATION_COVERS = [
  'orion',
  'cassiopeia',
  'ursa_major',
  'scorpius',
  'cygnus',
  'lyra',
  'draco',
  'pegasus',
  'leo',
  'taurus',
  'aquila',
  'gemini',
  'andromeda',
  'corona',
  'phoenix',
]

describe('оформление плиток', () => {
  it('узоры и обложки на фронтенде совпадают с допустимыми на сервере', () => {
    const serverPatterns = fromServer('PATTERNS')
    const serverCovers = fromServer('COVER_PRESETS')
    expect(Object.keys(PATTERNS).sort()).toEqual([...serverPatterns].sort())
    expect(Object.keys(COVERS).sort()).toEqual([...serverCovers].sort())
    expect(PATTERN_KEYS).toEqual(['starfield', 'orbits', 'stargrid', 'nebula', 'gravwaves'])
    expect(COVER_KEYS).toHaveLength(21)
    expect(COVER_KEYS).toEqual(COSMIC_COVERS)
    expect(TASK_COVER_KEYS).toHaveLength(15)
    expect(TASK_COVER_KEYS).toEqual(CONSTELLATION_COVERS)
    for (const k of PATTERN_KEYS) expect(serverPatterns).toContain(k)
    for (const k of COVER_KEYS) expect(serverCovers).toContain(k)
    for (const k of TASK_COVER_KEYS) expect(serverCovers).toContain(k)
  })

  it('у каждого узора и обложки есть название, валидный SVG, уникальные id и нет тяжёлых фильтров', () => {
    for (const k of Object.keys(PATTERNS)) {
      expect(PATTERNS[k][0].length).toBeGreaterThan(2)
      expect(PATTERNS[k][3]).toMatch(/<(circle|path|ellipse|rect|g)/)
      expect(PATTERNS[k][3]).not.toMatch(/feGaussianBlur|feTurbulence|mix-blend-mode/)
    }
    const seenIds = new Set<string>()
    const hdKeys = new Set([...COVER_KEYS, ...TASK_COVER_KEYS])
    for (const k of Object.keys(COVERS)) {
      expect(COVERS[k][0].length).toBeGreaterThan(2)
      const uri = presetUri(k)
      expect(uri).toMatch(/^data:image\/svg\+xml,/)
      const svg = decodeURIComponent(uri).replace(/^data:image\/svg\+xml,/, '')
      expect(svg).toMatch(/^<svg[^>]*>.*<\/svg>$/)
      expect(svg).not.toMatch(/feGaussianBlur|feTurbulence|mix-blend-mode/)
      const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1])
      expect(new Set(ids).size).toBe(ids.length)
      if (hdKeys.has(k)) {
        expect(svg).toContain('viewBox="0 0 640 360"')
        for (const id of ids) {
          expect(seenIds.has(id)).toBe(false)
          seenIds.add(id)
        }
      }
    }
  })

  it('узор отдаёт маску, размер ячейки и силу (включая фолбэк старых ключей)', () => {
    const v = patternVars('orbits', 1.4) as Record<string, unknown>
    expect(String(v['--pat'])).toMatch(/^url\("data:image\/svg\+xml,/)
    expect(v['--ps']).toBe('120px')
    expect(v['--pi']).toBe(1.4)

    const legacy = patternVars('dots', 1) as Record<string, unknown>
    expect(String(legacy['--pat'])).toMatch(/^url\("data:image\/svg\+xml,/)
    expect(legacy['--ps']).toBe('24px')

    expect(patternVars('нет', 1)).toEqual({})
  })

  it('адрес обложки: готовая (созвездие, космическая и старая) рисуется из SVG, своя берётся с сервера', () => {
    expect(coverSrc({ kind: 'preset', preset: 'orion', url: null })).toMatch(/^data:image\/svg\+xml,/)
    expect(decodeURIComponent(presetUri('ursa_major'))).toContain('viewBox="0 0 640 360"')
    expect(coverSrc({ kind: 'preset', preset: 'blackhole', url: null })).toMatch(/^data:image\/svg\+xml,/)
    expect(decodeURIComponent(presetUri('blackhole'))).toContain('viewBox="0 0 640 360"')
    expect(coverSrc({ kind: 'preset', preset: 'sea', url: null })).toMatch(/^data:image\/svg\+xml,/)
    expect(coverSrc({ kind: 'upload', preset: '', url: '/api/lists/3/cover/?v=2' })).toBe('/api/lists/3/cover/?v=2')
  })
})
