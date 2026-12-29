import { afterEach, describe, expect, it, vi } from 'vitest'
import { PAGE_VIEW_TRANSITIONS, pageCommitted, withPageTransition } from './pageTransition'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const docWith = (startViewTransition?: any) => ({ documentElement: document.documentElement, startViewTransition })

describe('withPageTransition', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    document.documentElement.classList.remove('vt-page')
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
  it('ведёт навигацию внутри startViewTransition с классом vt-page и ждёт отрисовки страницы', async () => {
    expect(PAGE_VIEW_TRANSITIONS).toBe(true)
    let finish!: () => void
    let ready: Promise<void> | void = undefined
    const start = vi.fn((cb: () => Promise<void> | void) => {
      ready = cb()
      return { finished: new Promise<void>((r) => (finish = r)) }
    })
    const update = vi.fn()
    expect(withPageTransition(update, docWith(start))).toBe(true)
    expect(update).toHaveBeenCalledTimes(1)
    expect(document.documentElement).toHaveClass('vt-page')
    pageCommitted()
    await ready
    finish()
    await Promise.resolve()
    await Promise.resolve()
    expect(document.documentElement).not.toHaveClass('vt-page')
  })
  it('при быстром повторном клике завершение первого перехода не снимает vt-page у второго', async () => {
    const finishes: Array<() => void> = []
    const start = vi.fn((cb: () => Promise<void> | void) => {
      void cb()
      return { finished: new Promise<void>((r) => finishes.push(r)) }
    })
    expect(withPageTransition(vi.fn(), docWith(start))).toBe(true)
    expect(withPageTransition(vi.fn(), docWith(start))).toBe(true)
    expect(document.documentElement).toHaveClass('vt-page')
    finishes[0]()
    await Promise.resolve()
    await Promise.resolve()
    expect(document.documentElement).toHaveClass('vt-page')
    finishes[1]()
    await Promise.resolve()
    await Promise.resolve()
    expect(document.documentElement).not.toHaveClass('vt-page')
  })
  it('если startViewTransition падает, навигация всё равно проходит', () => {
    const update = vi.fn()
    expect(withPageTransition(update, docWith(() => { throw new Error('x') }))).toBe(false)
    expect(update).toHaveBeenCalledTimes(1)
    expect(document.documentElement).not.toHaveClass('vt-page')
  })
})
