import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Outlet, useLocation, useNavigationType } from 'react-router-dom'
import { Kiki } from '../kiki/Kiki'
import { COLORS } from '../kiki'
import { useMyKiki } from '../kiki/hooks'
import { kReact, startKikiRuntime } from '../kiki/runtime'
import { inViewTransition, pageCommitted, savedScroll, saveScroll } from '../lib/pageTransition'
import { useAuth } from '../store/auth'
import { useCalendars } from '../store/calendars'
import { useLists } from '../store/lists'
import { useUi } from '../store/ui'
import { IconCalendar, IconGift, IconLists, IconLock, IconMoon, IconNote, IconSun, IconToday, IconUser, IconUsers } from './Icons'
import { AppBackground } from './AppBackground'
import { Toasts } from './Toasts'
import { TransitionLink, TransitionNavLink } from './TransitionLink'

const NAV = [
  { to: '/', label: 'Сегодня', icon: <IconToday />, end: true },
  { to: '/lists', label: 'Списки задач', icon: <IconLists /> },
  { to: '/calendar', label: 'Календарь', icon: <IconCalendar /> },
  { to: '/notes', label: 'Заметки', icon: <IconNote /> },
  { to: '/wishlists', label: 'Вишлисты', icon: <IconGift /> },
  { to: '/vault', label: 'Хранилище', icon: <IconLock /> },
]

const ADMIN_NAV = { to: '/admin', label: 'Пользователи', icon: <IconUsers />, end: false }

const RAIL_W = 84
const RAIL_SL = 46
const RAIL_CHAMFER = 18

export function AppShell() {
  const user = useAuth((s) => s.user)!
  const kiki = useMyKiki()
  const theme = useUi((s) => s.theme)
  const setTheme = useUi((s) => s.setTheme)
  const toast = useUi((s) => s.toast)
  const loadLists = useLists((s) => s.load)
  const loadCalendars = useCalendars((s) => s.load)

  useEffect(() => {
    startKikiRuntime()
    const t = setTimeout(() => kReact('morning'), 700)
    return () => clearTimeout(t)
  }, [])

  useEffect(() => {
    loadLists().catch(() => toast('Не удалось загрузить списки'))
    loadCalendars().catch(() => toast('Не удалось загрузить календари'))
  }, [loadLists, loadCalendars, toast])

  const col = (COLORS as Record<string, { c1?: string; stroke?: string; body: string }>)[kiki.color]
  const avatarColor = col?.c1 ?? col?.stroke ?? col?.body ?? '#D5C6FA'

  function toggleTheme(e: React.MouseEvent<HTMLButtonElement>) {
    const r = e.currentTarget.getBoundingClientRect()
    const next = theme === 'dark' ? 'light' : 'dark'
    setTheme(next, { x: r.left + r.width / 2, y: r.top + r.height / 2 })
    void useAuth.getState().savePrefs({ theme: next })
  }

  const loc = useLocation()
  const navType = useNavigationType()
  // Календарю нужна почти вся ширина экрана, остальным страницам достаточно центрированного контейнера
  const wide = loc.pathname === '/' || loc.pathname === '/lists' || loc.pathname === '/notes' || loc.pathname === '/calendar' || loc.pathname === '/wishlists' || loc.pathname.startsWith('/wishlists/') || loc.pathname === '/vault'

  /** Прокрутка: новая страница открывается сверху, а при возврате (назад в браузере или ссылкой с restoreScroll) — там, где её оставили. */
  const path = useRef(loc.pathname)
  const [pageIn, setPageIn] = useState(false)
  useEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
    const onScroll = () => saveScroll(path.current, window.scrollY)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  useLayoutEffect(() => {
    if (path.current !== loc.pathname) {
      path.current = loc.pathname
      const back = navType === 'POP' || (loc.state as { restoreScroll?: boolean } | null)?.restoreScroll
      window.scrollTo(0, back ? savedScroll(loc.pathname) ?? 0 : 0)
      setPageIn(!inViewTransition())
    }
    pageCommitted()
  }, [loc.pathname, loc.key, loc.state, navType])
  useEffect(() => {
    if (!pageIn) return
    const t = window.setTimeout(() => setPageIn(false), 260)
    return () => window.clearTimeout(t)
  }, [pageIn, loc.pathname])

  const railRef = useRef<HTMLElement>(null)
  const [railSize, setRailSize] = useState({ w: RAIL_W, h: 900 })
  useLayoutEffect(() => {
    const el = railRef.current
    if (!el) return
    const measure = () => {
      const w = el.clientWidth || RAIL_W
      const h = el.clientHeight || window.innerHeight || 900
      setRailSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }))
    }
    measure()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    ro?.observe(el)
    window.addEventListener('resize', measure, { passive: true })
    return () => {
      ro?.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [])

  const isAdmin = Boolean(user.is_admin)
  const navItems = isAdmin ? [...NAV, ADMIN_NAV] : NAV
  const slotS = isAdmin ? 50 : 56
  const slotH = slotS + RAIL_SL

  const { w: rw, h: rh } = railSize
  const frameD = `M0 0.75 L${rw - RAIL_CHAMFER} 0.75 L${rw - 0.75} ${RAIL_CHAMFER} L${rw - 0.75} ${rh - RAIL_CHAMFER} L${rw - RAIL_CHAMFER} ${rh - 0.75} L0 ${rh - 0.75}`
  const glowD = `M${rw - RAIL_CHAMFER} 0.75 L${rw - 0.75} ${RAIL_CHAMFER} L${rw - 0.75} ${rh - RAIL_CHAMFER} L${rw - RAIL_CHAMFER} ${rh - 0.75}`

  return (
    <>
      <AppBackground />
      <div className="app">
        <aside className={isAdmin ? 'rail is-admin' : 'rail'} ref={railRef} aria-label="Разделы">
          <div className="rail-bg-plate" aria-hidden="true" />
          <div className="rail-dm" aria-hidden="true" />
          <svg className="rail-frame" viewBox={`0 0 ${rw} ${rh}`} aria-hidden="true">
            <path d={frameD} />
            <path className="rf-glow" d={glowD} />
          </svg>

          <div className="rail-head">
            <Kiki className="kiki-host" config={kiki} companion follows pokeable />
          </div>

          <div className="rail-diag rail-diag-top" aria-hidden="true">
            <svg viewBox="0 0 84 46" preserveAspectRatio="none">
              <line className="rd-main" x1="0" y1="45" x2="84" y2="1" />
              <line className="rd-acc" x1="56" y1="15.7" x2="84" y2="1" />
            </svg>
          </div>

          <div className="rail-mid">
            <nav className="nav" aria-label="Основная навигация">
              {navItems.map((n) => (
                <div className="nav-slot" key={n.to}>
                  <TransitionNavLink
                    to={n.to}
                    end={n.end}
                    className={({ isActive }) => (isActive ? 'nav-item active' : 'nav-item')}
                    aria-label={n.label}
                  >
                    <svg
                      className="slot-svg"
                      viewBox={`0 0 ${RAIL_W} ${slotH}`}
                      preserveAspectRatio="none"
                      aria-hidden="true"
                    >
                      <line className="sl-div sl-top" x1="0" y1={RAIL_SL} x2={RAIL_W} y2="0" />
                      <line className="sl-div sl-bot" x1="0" y1={slotH} x2={RAIL_W} y2={slotS} />
                      <line className="sl-hi" x1="0" y1={RAIL_SL} x2={RAIL_W} y2="0" />
                      <line className="sl-hi" x1="0" y1={slotH} x2={RAIL_W} y2={slotS} />
                      <line className="sl-edge" x1={RAIL_W - 1.75} y1="0.8" x2={RAIL_W - 1.75} y2={slotS - 0.8} />
                    </svg>
                    {n.icon}
                  </TransitionNavLink>
                  <span className="rail-tip" role="tooltip">{n.label}</span>
                </div>
              ))}
            </nav>
          </div>

          <div className="rail-diag rail-diag-bot" aria-hidden="true">
            <svg viewBox="0 0 84 46" preserveAspectRatio="none">
              <line className="rd-main" x1="0" y1="45" x2="84" y2="1" />
              <line className="rd-acc" x1="56" y1="15.7" x2="84" y2="1" />
            </svg>
          </div>

          <div className="rail-foot">
            <button className="rail-btn" type="button" onClick={toggleTheme} aria-label="Сменить тему" title="Сменить тему">
              <IconMoon />
              <IconSun />
            </button>
            <TransitionLink className="me" to="/settings" aria-label="Настройки" title="Настройки">
              <span className="av-wrap">
                <span className="av" style={{ ['--c' as string]: avatarColor }}>
                  {user.avatar ? <img src={user.avatar} alt="" className="av-img" /> : user.display_name.charAt(0).toUpperCase()}
                </span>
              </span>
            </TransitionLink>
          </div>
        </aside>

        <main className={wide ? 'wide' : undefined}>
          <div className="top">
            <div className="left">
              <Kiki className="kiki-host top-k" config={kiki} companion follows pokeable />
            </div>
            <div className="right">
              <TransitionLink className="icon-btn set-btn" to="/settings" aria-label="Настройки">
                <IconUser />
              </TransitionLink>
              <button className="icon-btn" onClick={toggleTheme} aria-label="Сменить тему">
                <IconMoon />
                <IconSun />
              </button>
            </div>
          </div>
          <div className="page-stage">
            <div
              key={loc.pathname}
              className={pageIn ? 'page page-in' : 'page'}
              onAnimationEnd={(e) => {
                if (e.animationName === 'page-in') setPageIn(false)
              }}
            >
              <Outlet />
            </div>
          </div>
        </main>
        <Toasts />
      </div>
    </>
  )
}