import type { KikiColor } from '../kiki'

export type BgStyle = 'none' | 'mesh' | 'stars' | 'orbits' | 'grain' | 'harmony'
export type BgIntensity = 'low' | 'mid' | 'high'

export interface BgConfig {
  style: BgStyle
  intensity: BgIntensity
}

export const DEFAULT_BG: BgConfig = { style: 'harmony', intensity: 'mid' }

export const BG_STORAGE_KEY = 'kiki-bg'

export const BG_STYLES: readonly { id: BgStyle; name: string; desc: string }[] = [
  { id: 'none', name: 'Без фона', desc: 'Спокойная пастельная подложка' },
  { id: 'mesh', name: 'Гравитационное свечение', desc: 'Дышащие пятна и ореол за KIKI' },
  { id: 'stars', name: 'Звёздная пыль', desc: 'Микро-звёзды, дрейф и параллакс' },
  { id: 'orbits', name: 'Орбитальные дуги', desc: 'Линии пространства от KIKI' },
  { id: 'grain', name: 'Градиент + зерно', desc: 'Спокойная глубина и плёнка' },
  { id: 'harmony', name: 'Гармония', desc: 'Свечение, орбиты и пыль вместе' },
]

export const BG_INTENSITIES: readonly (readonly [BgIntensity, string])[] = [
  ['low', 'Тонко'],
  ['mid', 'Средне'],
  ['high', 'Выразительно'],
]

export const BG_INTENSITY_FACTOR: Record<BgIntensity, number> = {
  low: 0.6,
  mid: 1,
  high: 1.5,
}

export type BgLayerName = 'grad' | 'mesh' | 'orbits' | 'stars' | 'grain'

export const BG_LAYERS: Record<BgStyle, Partial<Record<BgLayerName, number>>> = {
  none: {},
  mesh: { mesh: 1 },
  stars: { stars: 1 },
  orbits: { orbits: 1 },
  grain: { grad: 1, grain: 1 },
  harmony: { mesh: 0.62, orbits: 0.6, stars: 0.6, grain: 0.5 },
}

export const BG_PALETTES: Record<
  KikiColor,
  { c1: string; c2: string; kd: string; c1l: string; c2l: string }
> = {
  oled: { c1: '#D5C6FA', c2: '#9F85FF', kd: '#5D3AE8', c1l: '#7E57F2', c2l: '#5532CC' },
  led: { c1: '#FFF4E0', c2: '#FF9E57', kd: '#D8621E', c1l: '#C96A1B', c2l: '#9E470D' },
  cyber: { c1: '#7DF9FF', c2: '#C77DFF', kd: '#00A8CC', c1l: '#0093B5', c2l: '#8B3DFF' },
  gargantua: { c1: '#FFB86C', c2: '#FF6FB5', kd: '#FF5E3A', c1l: '#DC7619', c2l: '#D63384' },
  uv: { c1: '#B388FF', c2: '#FF5CA8', kd: '#7928E8', c1l: '#7B3FE4', c2l: '#D81B7A' },
}

const VALID_STYLES = new Set<string>(BG_STYLES.map((s) => s.id))
const VALID_INTENSITIES = new Set<string>(BG_INTENSITIES.map(([id]) => id))

/** Безопасно разбирает настройки фона; неизвестные или битые значения заменяет умолчаниями. */
export function parseBgConfig(raw: unknown): BgConfig {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  return {
    style: typeof r.style === 'string' && VALID_STYLES.has(r.style) ? (r.style as BgStyle) : DEFAULT_BG.style,
    intensity:
      typeof r.intensity === 'string' && VALID_INTENSITIES.has(r.intensity)
        ? (r.intensity as BgIntensity)
        : DEFAULT_BG.intensity,
  }
}

export function readSavedBg(): BgConfig {
  try {
    const raw = localStorage.getItem(BG_STORAGE_KEY)
    if (!raw) return DEFAULT_BG
    return parseBgConfig(JSON.parse(raw))
  } catch {
    return DEFAULT_BG
  }
}

export function saveBgToStorage(bg: BgConfig): void {
  try {
    localStorage.setItem(BG_STORAGE_KEY, JSON.stringify(bg))
  } catch {
    /* приватный режим: настройка просто не запомнится локально */
  }
}