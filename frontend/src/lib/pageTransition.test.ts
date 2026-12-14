import { afterEach, describe, expect, it, vi } from 'vitest'
import { PAGE_VIEW_TRANSITIONS, pageCommitted, withPageTransition } from './pageTransition'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const docWith = (startViewTransition?: any) => ({ documentElement: document.documentElement, startViewTransition })

describe('withPageTransition', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    document.documentElement.classList.remove('vt')
  })
  it('без View Transitions API выполняет навигацию сразу', () => {
    const update = vi.fn()
    expect(withPageTransition(update, docWith())).toBe(false)
    expect(update).toHaveBeenCalledTimes(1)
  })
  it('при prefers-reduced-motion анимацию не запускает', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce') }))
    const start = vi.fn()
    const update = vi.fn()
    expect(withPageTransition(update, docWith(start))).toBe(false)
    expect(start).not.toHaveBeenCalled()
    expect(update).toHaveBeenCalledTimes(1)
  })
  it('даже с API страницы меняются без view transition (иначе стекло .page теряет размытие — моргание)', () => {
    const start = vi.fn()
    const update = vi.fn()
    expect(PAGE_VIEW_TRANSITIONS).toBe(false)
    expect(withPageTransition(update, docWith(start))).toBe(false)
    expect(start).not.toHaveBeenCalled()
    expect(update).toHaveBeenCalledTimes(1)
    expect(document.documentElement).not.toHaveClass('vt')
  })
  it.skipIf(!PAGE_VIEW_TRANSITIONS)('с включённым флагом ведёт навигацию внутри startViewTransition и ждёт отрисовки страницы', async () => {
    let finish!: () => void
    let ready: Promise<void> | void = undefined
    const start = vi.fn((cb: () => Promise<void> | void) => {
      ready = cb()
      return { finished: new Promise<void>((r) => (finish = r)) }
    })
    const update = vi.fn()
    expect(withPageTransition(update, docWith(start))).toBe(true)
    expect(update).toHaveBeenCalledTimes(1)
    expect(document.documentElement).toHaveClass('vt')
    pageCommitted()
    await ready
    finish()
    await Promise.resolve()
    await Promise.resolve()
    expect(document.documentElement).not.toHaveClass('vt')
  })
  it('если startViewTransition падает, навигация всё равно проходит', () => {
    const update = vi.fn()
    expect(withPageTransition(update, docWith(() => { throw new Error('x') }))).toBe(false)
    expect(update).toHaveBeenCalledTimes(1)
    expect(document.documentElement).not.toHaveClass('vt')
  })
})
