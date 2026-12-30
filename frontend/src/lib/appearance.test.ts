import { describe, expect, it } from 'vitest'
import serverKeys from '../../../backend/tasks/appearance.py?raw'
import { COVERS, COVER_KEYS, PATTERNS, PATTERN_KEYS, TASK_COVER_KEYS, coverAccent, coverSrc, patternVars, presetUri } from './appearance'

const fromServer = (name: string) => {
  const m = serverKeys.match(new RegExp(`${name} = \\[([^\\]]*)\\]`))!
  return [...m[1].matchAll(/"([a-z_]+)"/g)].map((x) => x[1])
}

const MINIMAL_NOTE_COVERS = [
  'orbits',
  'horizon',
  'eclipse',
  'saturn',
  'moon',
  'spiral',
  'comet',
  'pulsar',
  'gravity',
  'compass',
  'supernova',
  'wormhole',
  'observatory',
  'quasar',
  'meteor',
  'binary',
  'station',
  'sail',
  'phases',
  'deepspace',
]

const MINIMAL_CONSTELLATIONS = [
  'orion',
  'lyra',
  'cassiopeia',
  'ursa_major',
  'scorpius',
  'cygnus',
  'pegasus',
  'leo',
  'taurus',
  'andromeda',
  'draco',
  'aquila',
  'gemini',
  'corona',
  'phoenix',
  'perseus',
  'sagittarius',
  'aquarius',
  'libra',
  'crux',
]

describe('оформление плиток', () => {
  it('узоры и 40 минималистичных обложек на фронтенде совпадают с допустимыми на сервере', () => {
    const serverPatterns = fromServer('PATTERNS')
    const serverCovers = fromServer('COVER_PRESETS')
    expect(Object.keys(PATTERNS).sort()).toEqual([...serverPatterns].sort())
    expect(Object.keys(COVERS).sort()).toEqual([...serverCovers].sort())
    expect(PATTERN_KEYS).toEqual(['starfield', 'orbits', 'stargrid', 'nebula', 'gravwaves'])
    expect(COVER_KEYS).toHaveLength(20)
    expect(COVER_KEYS).toEqual(MINIMAL_NOTE_COVERS)
    expect(TASK_COVER_KEYS).toHaveLength(20)
    expect(TASK_COVER_KEYS).toEqual(MINIMAL_CONSTELLATIONS)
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
    const minimalKeys = new Set([...COVER_KEYS, ...TASK_COVER_KEYS])
    for (const k of Object.keys(COVERS)) {
      expect(COVERS[k][0].length).toBeGreaterThan(2)
      const uriDark = presetUri(k, 'dark')
      const uriLight = presetUri(k, 'light')
      expect(uriDark).toMatch(/^data:image\/svg\+xml,/)
      expect(uriLight).toMatch(/^data:image\/svg\+xml,/)
      const svgDark = decodeURIComponent(uriDark).replace(/^data:image\/svg\+xml,/, '')
      const svgLight = decodeURIComponent(uriLight).replace(/^data:image\/svg\+xml,/, '')
      expect(svgDark).toMatch(/^<svg[^>]*>.*<\/svg>$/)
      expect(svgLight).toMatch(/^<svg[^>]*>.*<\/svg>$/)
      expect(svgDark).not.toMatch(/feGaussianBlur|feTurbulence|mix-blend-mode|var\(--/)
      expect(svgLight).not.toMatch(/feGaussianBlur|feTurbulence|mix-blend-mode|var\(--/)
      const ids = [...svgDark.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1])
      expect(new Set(ids).size).toBe(ids.length)
      if (minimalKeys.has(k)) {
        expect(svgDark).toContain('viewBox="0 0 640 360"')
        expect(svgLight).toContain('viewBox="0 0 640 360"')
        expect(uriDark).not.toBe(uriLight)
        expect(coverAccent(k, 'dark')).toMatch(/^#[0-9a-f]{6}$/i)
        expect(coverAccent(k, 'light')).toMatch(/^#[0-9a-f]{6}$/i)
        for (const id of ids) {
          expect(seenIds.has(id)).toBe(false)
          seenIds.add(id)
        }
      }
    }
  })

  it('минималистичные обложки адаптируют палитру под OLED и Светлую тему', () => {
    const orionDark = decodeURIComponent(presetUri('orion', 'dark'))
    const orionLight = decodeURIComponent(presetUri('orion', 'light'))
    expect(orionDark).toContain('#8cc8ff')
    expect(orionLight).toContain('#276ec2')

    const eclipseDark = decodeURIComponent(presetUri('eclipse', 'dark'))
    const eclipseLight = decodeURIComponent(presetUri('eclipse', 'light'))
    expect(eclipseDark).toContain('#0c0d14')
    expect(eclipseLight).toContain('#f3f1f8')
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

  it('адрес обложки: готовая (созвездие, мотив заметки и старая) рисуется из SVG, своя берётся с сервера', () => {
    expect(coverSrc({ kind: 'preset', preset: 'orion', url: null }, 'dark')).toMatch(/^data:image\/svg\+xml,/)
    expect(coverSrc({ kind: 'preset', preset: 'crux', url: null }, 'light')).toMatch(/^data:image\/svg\+xml,/)
    expect(decodeURIComponent(presetUri('ursa_major', 'dark'))).toContain('viewBox="0 0 640 360"')
    expect(coverSrc({ kind: 'preset', preset: 'orbits', url: null }, 'dark')).toMatch(/^data:image\/svg\+xml,/)
    expect(coverSrc({ kind: 'preset', preset: 'blackhole', url: null })).toMatch(/^data:image\/svg\+xml,/)
    expect(coverSrc({ kind: 'preset', preset: 'sea', url: null })).toMatch(/^data:image\/svg\+xml,/)
    expect(coverSrc({ kind: 'upload', preset: '', url: '/api/lists/3/cover/?v=2' })).toBe('/api/lists/3/cover/?v=2')
  })
})
