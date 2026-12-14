import type { MouseEvent } from 'react'
import { Link, useLocation, useResolvedPath, type LinkProps } from 'react-router-dom'
import { useViewNav } from '../lib/useViewNav'

/** Ссылка внутри приложения с плавной сменой страницы. Клики с модификаторами (новая вкладка) не перехватываем. */
export function TransitionLink({ restoreScroll, onClick, ...props }: LinkProps & { restoreScroll?: boolean }) {
  const go = useViewNav()
  const loc = useLocation()
  const resolved = useResolvedPath(props.to)
  function click(e: MouseEvent<HTMLAnchorElement>) {
    onClick?.(e)
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || (props.target && props.target !== '_self')) return
    e.preventDefault()
    if (resolved.pathname === loc.pathname && resolved.search === loc.search && resolved.hash === loc.hash) return
    go(props.to, { replace: props.replace, state: props.state, restoreScroll })
  }
  return <Link {...props} state={restoreScroll ? { restoreScroll: true } : props.state} onClick={click} />
}
