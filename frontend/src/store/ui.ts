import { create } from 'zustand'
import type { DotMatrixMode } from '../api/types'
import { syncKikiDotMatrix } from '../kiki'
import { kReact } from '../kiki/runtime'
import { readSavedBg, saveBgToStorage, type BgConfig } from '../lib/background'

export type Theme = 'light' | 'dark'
export type { DotMatrixMode }

export const BG_ANIM_STORAGE_KEY = 'kiki-bg-anim'
export const DEFAULT_BG_ANIM = false
export const BG_ANIM_OPTIONS: readonly (readonly ['off' | 'on', string])[] = [
  ['off', 'Выкл'],
  ['on', 'Вкл'],
]

export function parseBgAnim(raw: unknown): boolean {
  return raw === true || raw === 'on' || raw === 'true'
}

export const DOT_MATRIX_STORAGE_KEY = 'kiki-dm'
export const DEFAULT_DOT_MATRIX: DotMatrixMode = 'high'
export const DOT_MATRIX_OPTIONS: readonly (readonly [DotMatrixMode, string])[] = [
  ['off', 'Выкл'],
  ['low', 'Тонко'],
  ['high', 'Выразительно'],
]

export function parseDotMatrix(raw: unknown): DotMatrixMode {
  return raw === 'off' || raw === 'low' || raw === 'high' ? raw : DEFAULT_DOT_MATRIX
}

export interface Toast {
  id: number
  text: string
}

interface UiState {
  theme: Theme
  bg: BgConfig
  bgAnim: boolean
  dotMatrix: DotMatrixMode
  toasts: Toast[]
  /** Меняет тему. С точкой отсчёта показывает круговое раскрытие. */
  setTheme: (t: Theme, from?: { x: number; y: number }, silent?: boolean) => void
  setBg: (bg: BgConfig) => void
  setBgAnim: (anim: boolean) => void
  setDotMatrix: (mode: DotMatrixMode) => void
  toast: (text: string) => void
}

function readTheme(): Theme {
  const attr = document.documentElement.dataset.theme
  return attr === 'dark' ? 'dark' : 'light'
}

function readBgAnim(): boolean {
  const attr = document.documentElement.dataset.bgAnim
  if (attr === 'on' || attr === 'off') return attr === 'on'
  let anim = DEFAULT_BG_ANIM
  try {
    const saved = localStorage.getItem(BG_ANIM_STORAGE_KEY)
    if (saved === 'on' || saved === 'true') anim = true
    else if (saved === 'off' || saved === 'false') anim = false
  } catch {
    /* приватный режим */
  }
  document.documentElement.dataset.bgAnim = anim ? 'on' : 'off'
  return anim
}

function readDotMatrix(): DotMatrixMode {
  const attr = document.documentElement.dataset.dm
  if (attr === 'off' || attr === 'low' || attr === 'high') return attr
  let mode: DotMatrixMode = DEFAULT_DOT_MATRIX
  try {
    const saved = localStorage.getItem(DOT_MATRIX_STORAGE_KEY)
    if (saved === 'off' || saved === 'low' || saved === 'high') mode = saved
  } catch {
    /* приватный режим */
  }
  document.documentElement.dataset.dm = mode
  return mode
}

let toastId = 0

export const useUi = create<UiState>((set, get) => ({
  theme: readTheme(),
  bg: readSavedBg(),
  bgAnim: readBgAnim(),
  dotMatrix: readDotMatrix(),
  toasts: [],

  setTheme(theme, from, silent) {
    if (get().theme === theme) return
    const root = document.documentElement
    const apply = () => {
      root.dataset.theme = theme
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#000000' : '#F5F2FC')
      try {
        localStorage.setItem('kiki-theme', theme)
      } catch {
        /* приватный режим: тема просто не запомнится */
      }
      set({ theme })
    }
    if (!silent) kReact(theme === 'dark' ? 'night' : 'morning')
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!from || reduced || !document.startViewTransition) {
      apply()
      return
    }
    const rad = Math.hypot(Math.max(from.x, innerWidth - from.x), Math.max(from.y, innerHeight - from.y))
    root.classList.remove('vt-page')
    void document.startViewTransition(apply).ready.then(() =>
      root.animate(
        { clipPath: [`circle(0 at ${from.x}px ${from.y}px)`, `circle(${rad}px at ${from.x}px ${from.y}px)`] },
        { duration: 650, easing: 'cubic-bezier(.4,0,.2,1)', pseudoElement: '::view-transition-new(root)' },
      ),
    )
  },

  setBg(bg) {
    saveBgToStorage(bg)
    set({ bg })
  },

  setBgAnim(anim) {
    const next = Boolean(anim)
    document.documentElement.dataset.bgAnim = next ? 'on' : 'off'
    try {
      localStorage.setItem(BG_ANIM_STORAGE_KEY, next ? 'on' : 'off')
    } catch {
      /* приватный режим */
    }
    set({ bgAnim: next })
  },

  setDotMatrix(mode) {
    const next = parseDotMatrix(mode)
    document.documentElement.dataset.dm = next
    try {
      localStorage.setItem(DOT_MATRIX_STORAGE_KEY, next)
    } catch {
      /* приватный режим */
    }
    syncKikiDotMatrix()
    set({ dotMatrix: next })
  },

  toast(text) {
    const id = ++toastId
    set((s) => ({ toasts: [...s.toasts, { id, text }] }))
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 3200)
  },
}))
