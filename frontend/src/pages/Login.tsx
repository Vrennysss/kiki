import { useRef, useState, type FormEvent } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { errText } from '../api/client'
import { DEFAULT_KIKI } from '../kiki'
import { Kiki, type KikiHandle } from '../kiki/Kiki'
import { useAuth } from '../store/auth'

/** Только безопасные внутренние пути: не даём подсунуть ссылку на чужой сайт. */
export function safeNext(next: string | null): string {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/'
}

export function Login() {
  const status = useAuth((s) => s.status)
  const login = useAuth((s) => s.login)
  const nav = useNavigate()
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))
  const kiki = useRef<KikiHandle>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (status === 'authed') return <Navigate to={next} replace />

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await login(email.trim(), password)
      nav(next, { replace: true })
    } catch (err) {
      setError(errText(err))
      kiki.current?.play('denied')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth">
      <div className="auth-card">
        <Kiki ref={kiki} className="auth-k" config={DEFAULT_KIKI} follows pokeable />
        <div className="panel">
          <h1>Войти в KIKI</h1>
          <p className="sub">Дела, календарь и документы для семьи и друзей.</p>
          <form onSubmit={submit}>
            <label className="fld">
              Почта
              <input
                type="email"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoFocus
              />
            </label>
            <label className="fld">
              Пароль
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onFocus={() => kiki.current?.closeEyes(true)}
                onBlur={() => kiki.current?.closeEyes(false)}
                required
              />
            </label>
            {error && <p className="form-error" role="alert">{error}</p>}
            <div className="fbtns">
              <button className="btn block" disabled={busy}>
                {busy ? 'Входим…' : 'Войти'}
              </button>
            </div>
          </form>
        </div>
        <p className="auth-foot">Регистрация только по приглашению. Попросите ссылку у того, кто уже в KIKI.</p>
      </div>
    </div>
  )
}
