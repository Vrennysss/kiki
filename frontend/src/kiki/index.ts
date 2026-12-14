import './kiki.css'
import { Kiki as Engine, KS, COLORS, VARIANTS, confettiFrom, syncKikiDotMatrix } from './engine'

export { COLORS, VARIANTS, syncKikiDotMatrix }

export type KikiVariant = 'horizon' | 'gargantua' | 'singularity'
export type KikiColor = 'oled' | 'led' | 'cyber' | 'gargantua' | 'uv'

export interface KikiConfig {
  variant: KikiVariant
  color: KikiColor
}
export type KikiMotion = 'full' | 'calm' | 'off'

export const DEFAULT_KIKI: KikiConfig = { variant: 'horizon', color: 'oled' }

/** Публичный интерфейс движка: всё, чем пользуются реакции и компоненты. */
export interface KikiInstance {
  host: HTMLElement
  busy: boolean
  lastMove: number
  svg: SVGSVGElement
  play(fn: (k: KikiInstance) => Promise<void>): Promise<void>
  stop(): void
  destroy(): void
  setCfg(c: KikiConfig): void
  setMotion(m: KikiMotion): void
  look(x: number, y: number): void
  emo(name: string): void
  shape(name: string): void
  bell(on: boolean): void
  cls(name: string, on: boolean): void
  blinkNow(): void
  sleep(ms: number): Promise<void>
  fx(name: string, ms: number): Promise<void>
  kick(type: string, amp: number, hz: number, decay: number, tag?: string): void
  clearOsc(keepAmbient?: boolean): void
  confetti(n: number): void
}

export function createKiki(host: HTMLElement, cfg: KikiConfig): KikiInstance {
  return new Engine(host, cfg) as unknown as KikiInstance
}

export function setKikiGlobals(g: { motion?: KikiMotion; follow?: boolean; life?: boolean }) {
  if (g.motion !== undefined) KS.motion = g.motion
  if (g.follow !== undefined) KS.follow = g.follow
  if (g.life !== undefined) KS.life = g.life
}

export { confettiFrom }

export const VARIANT_OPTIONS: [KikiVariant, string][] = VARIANTS as [KikiVariant, string][]

export const COLOR_LIST: { id: KikiColor; name: string; c1: string; c2: string; body: string }[] = (
  Object.entries(COLORS) as [KikiColor, { n: string; c1: string; c2: string; body: string }][]
).map(([id, c]) => ({
  id,
  name: c.n,
  c1: c.c1,
  c2: c.c2,
  body: c.body,
}))

const VALID_VARIANTS = new Set<string>(VARIANT_OPTIONS.map(([v]) => v))
const VALID_COLORS = new Set<string>(Object.keys(COLORS))

/** Разбирает настройки пользователя; старые или битые значения мягко заменяет умолчаниями. */
export function parseKikiConfig(raw: unknown): KikiConfig {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  return {
    variant: typeof r.variant === 'string' && VALID_VARIANTS.has(r.variant) ? (r.variant as KikiVariant) : DEFAULT_KIKI.variant,
    color: typeof r.color === 'string' && VALID_COLORS.has(r.color) ? (r.color as KikiColor) : DEFAULT_KIKI.color,
  }
}