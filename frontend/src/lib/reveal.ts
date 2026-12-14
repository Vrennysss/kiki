import { useEffect, useRef, type RefObject } from 'react'

/** Нижний край блока ушёл за видимую область (с учётом отступа под нижнее меню)? */
export function needsReveal(bottom: number, viewport: number, margin = 0): boolean {
  return bottom > viewport - margin
}

const reduced = () => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** После раскрытия блока плавно доскролливает так, чтобы он был виден; только если нужно и не при reduced-motion. */
export function useRevealOnOpen(open: boolean, ref: RefObject<HTMLElement | null>, delay = 380) {
  const prev = useRef(open)
  useEffect(() => {
    if (prev.current === open) return
    prev.current = open
    if (!open || reduced()) return
    // ждём конца анимации высоты: к тому времени известен итоговый размер блока
    const t = window.setTimeout(() => {
      const el = ref.current
      if (!el) return
      const margin = parseFloat(getComputedStyle(el).scrollMarginBottom) || 0
      if (needsReveal(el.getBoundingClientRect().bottom, window.innerHeight, margin)) {
        el.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
      }
    }, delay)
    return () => window.clearTimeout(t)
  }, [open, ref, delay])
}