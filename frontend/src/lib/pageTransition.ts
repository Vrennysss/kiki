/** Единый плавный переход между страницами: View Transitions API («Кросс-фейд + лёгкое дыхание», 200–220 мс)
 * с фолбэком на CSS-анимацию `.page-in` для браузеров без `startViewTransition`.
 * Класс `vt-page` на `html` изолирует переход страниц от кругового перехода темы в `store/ui.ts`. */

import { flushSync } from 'react-dom'

type VT = { finished: Promise<void> }
type Doc = { documentElement: HTMLElement; startViewTransition?: (update: () => Promise<void> | void) => VT }

const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

let committed: (() => void) | null = null
let activeSeq = 0

/** AppShell сообщает, что новая страница отрисована: снимок «после» можно делать. */
export function pageCommitted() {
  const fn = committed
  committed = null
  fn?.()
}

/** Ждём отрисовки новой страницы, но не дольше `ms`: если адрес не сменился, переход не повиснет. */
function nextCommit(ms: number) {
  pageCommitted()
  return new Promise<void>((resolve) => {
    const t = window.setTimeout(() => {
      committed = null
      resolve()
    }, ms)
    committed = () => {
      window.clearTimeout(t)
      resolve()
    }
  })
}

/** Выполнить смену страницы (обычно navigate) внутри view transition, если он доступен; возвращает, была ли анимация. */
export const PAGE_VIEW_TRANSITIONS = true

export function withPageTransition(update: () => void, doc: Doc = document as Doc): boolean {
  if (!PAGE_VIEW_TRANSITIONS || !doc.startViewTransition || reduced() || (typeof document !== 'undefined' && document.hidden)) {
    update()
    return false
  }
  const root = doc.documentElement
  const seq = ++activeSeq
  root.classList.add('vt-page')
  try {
    const vt = doc.startViewTransition(() => {
      const ready = nextCommit(50)
      try {
        flushSync(update)
      } catch {
        update()
      }
      return ready
    })
    void vt.finished.finally(() => {
      if (activeSeq === seq) root.classList.remove('vt-page')
    })
    return true
  } catch {
    if (activeSeq === seq) root.classList.remove('vt-page')
    update()
    return false
  }
}

/** Идёт ли сейчас view transition страницы: тогда CSS-проявление `.page-in` не нужно, чтобы анимации не наложились. */
export const inViewTransition = () => document.documentElement.classList.contains('vt-page')

/** Позиции прокрутки страниц: при возврате на страницу (кнопка «назад» браузера или ссылка с `restoreScroll`) она открывается там, где её оставили. */
const scrolls = new Map<string, number>()
export const saveScroll = (path: string, y: number) => scrolls.set(path, y)
export const savedScroll = (path: string) => scrolls.get(path)
