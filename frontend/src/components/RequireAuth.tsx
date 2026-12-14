import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../store/auth'

export function RequireAuth() {
  const status = useAuth((s) => s.status)
  const loc = useLocation()
  if (status === 'loading') return <div className="auth"><p className="sub">Загружаем…</p></div>
  if (status === 'anon') {
    const next = loc.pathname + loc.search
    return <Navigate to={next === '/' ? '/login' : `/login?next=${encodeURIComponent(next)}`} replace />
  }
  return <Outlet />
}
