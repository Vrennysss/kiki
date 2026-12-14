import { useCallback } from 'react'
import { useNavigate, type NavigateOptions, type To } from 'react-router-dom'
import { withPageTransition } from './pageTransition'

/** navigate с плавной сменой страницы. `restoreScroll` — вернуть прокрутку, с которой со страницы ушли. */
export function useViewNav() {
  const nav = useNavigate()
  return useCallback((to: To, opts: NavigateOptions & { restoreScroll?: boolean } = {}) => {
    const { restoreScroll, ...rest } = opts
    withPageTransition(() => nav(to, restoreScroll ? { ...rest, state: { restoreScroll: true } } : rest))
  }, [nav])
}
