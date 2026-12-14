/** Смена страниц. Навигация идёт сразу, а новая страница приподнимается CSS-анимацией `.page-in` (только transform).
 *
 * View Transitions для страниц отключены сознательно: элемент с `view-transition-name` (раньше — `.page`) по спецификации
 * становится Backdrop Root. На всё время перехода (до 400 мс ожидания + 220 мс анимации) всё стекло внутри страницы
 * (`backdrop-filter: blur`) переставало размывать фон и показывало его резким, а в конце размытие резко возвращалось —
 * это и было моргание карточек при каждом переходе по меню. Кроме того, пока ждали отрисовки новой страницы, экран
 * замирал на снимке (KIKI и фон стояли) и потом дёргался. Переход по теме (store/ui.ts) использует корневой снимок
 * и стекла не ломает — он остаётся. */

type VT = { finished: Promise<void> }
type Doc = { documentElement: HTMLElement; startViewTransition?: (update: () => Promise<void> | void) => VT }

const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

let committed: (() => void) | null = null

/** AppShell сообщает, что новая страница отрисована: снимок «после» можно делать. */
export function pageCommitted() {
  committed?.()
  committed = null
}

/** Ждём отрисовки новой страницы, но не дольше `ms`: если адрес не сменился, переход не повиснет. */
function nextCommit(ms: number) {
  return new Promise<void>((resolve) => {
    const t = window.setTimeout(resolve, ms)
    committed = () => {
      window.clearTimeout(t)
      resolve()
    }
  })
}

/** Выполнить смену страницы (обычно navigate) внутри view transition, если он доступен; возвращает, была ли анимация. */
export const PAGE_VIEW_TRANSITIONS = false

export function withPageTransition(update: () => void, doc: Doc = document as Doc): boolean {
  if (!PAGE_VIEW_TRANSITIONS || !doc.startViewTransition || reduced() || (typeof document !== 'undefined' && document.hidden)) {
    update()
    return false
  }
  const root = doc.documentElement
  root.classList.add('vt')
  try {
    const vt = doc.startViewTransition(() => {
      const ready = nextCommit(400)
      update()
      return ready
    })
    void vt.finished.finally(() => root.classList.remove('vt'))
    return true
  } catch {
    root.classList.remove('vt')
    update()
    return false
  }
}

/** Идёт ли сейчас view transition: тогда CSS-проявление страницы не нужно, чтобы анимации не наложились. */
export const inViewTransition = () => document.documentElement.classList.contains('vt')

/** Позиции прокрутки страниц: при возврате на страницу (кнопка «назад» браузера или ссылка с `restoreScroll`) она открывается там, где её оставили. */
const scrolls = new Map<string, number>()
export const saveScroll = (path: string, y: number) => scrolls.set(path, y)
export const savedScroll = (path: string) => scrolls.get(path)
