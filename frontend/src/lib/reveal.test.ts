import { renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { needsReveal, useRevealOnOpen } from './reveal'

const readCss = async (name: string): Promise<string> => {
  const fs = 'node:fs'
  const { readFileSync } = await import(/* @vite-ignore */ fs)
  return readFileSync(`src/styles/${name}`, 'utf8')
}

describe('needsReveal', () => {
  it('only when the bottom edge is outside the usable viewport', () => {
    expect(needsReveal(500, 800)).toBe(false)
    expect(needsReveal(900, 800)).toBe(true)
    expect(needsReveal(750, 800, 96)).toBe(true)
  })
})

describe('useRevealOnOpen', () => {
  const scrollIntoView = vi.fn()
  const el = document.createElement('div')
  el.getBoundingClientRect = () => ({ bottom: 5000 }) as DOMRect
  el.scrollIntoView = scrollIntoView
  beforeEach(() => {
    vi.useFakeTimers()
    scrollIntoView.mockClear()
  })
  afterEach(() => vi.useRealTimers())

  it('scrolls smoothly to nearest after opening', () => {
    const ref = { current: el }
    const { rerender } = renderHook(({ o }) => useRevealOnOpen(o, ref), { initialProps: { o: false } })
    rerender({ o: true })
    vi.advanceTimersByTime(500)
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'nearest', behavior: 'smooth' })
  })

  it('does nothing on first render, on close, or when already open at mount', () => {
    const ref = { current: el }
    const { rerender } = renderHook(({ o }) => useRevealOnOpen(o, ref), { initialProps: { o: true } })
    rerender({ o: false })
    vi.advanceTimersByTime(500)
    expect(scrollIntoView).not.toHaveBeenCalled()
  })

  it('skips with prefers-reduced-motion', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    const ref = { current: el }
    const { rerender } = renderHook(({ o }) => useRevealOnOpen(o, ref), { initialProps: { o: false } })
    rerender({ o: true })
    vi.advanceTimersByTime(500)
    expect(scrollIntoView).not.toHaveBeenCalled()
    vi.unstubAllGlobals()
  })
})

describe('global scrollbar styles', () => {
  it('reserves the gutter and defines the scrollbar once', async () => {
    const global = await readCss('global.css')
    expect(global).toMatch(/html\s*{[^}]*scrollbar-gutter:\s*stable/)
    expect(global).toContain('::-webkit-scrollbar-thumb')
    expect(global).toContain('--sb-thumb')
  })
  it('has no local scrollbar styles in other stylesheets (except hidden chip row)', async () => {
    for (const f of ['tasks.css', 'calendar.css', 'notes.css', 'vault.css', 'wishlists.css', 'repeat.css', 'appearance.css']) {
      expect(await readCss(f)).not.toMatch(/scrollbar/)
    }
  })
})