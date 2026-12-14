import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, errCode, errText } from '../api/client'
import type { InvitePreview, User } from '../api/types'
import { DEFAULT_KIKI } from '../kiki'
import { Kiki, type KikiHandle } from '../kiki/Kiki'
import { useAuth } from '../store/auth'
import { useUi } from '../store/ui'

const WHY: Record<string, string> = {
  accepted: 'Это приглашение уже использовано.',
  revoked: 'Приглашение отозвали.',
  expired: 'Срок приглашения истёк.',
}

export function AcceptInvite() {
  const { token = '' } = useParams()
  const nav = useNavigate()
  const kiki = useRef<KikiHandle>(null)
  const user = useAuth((s) => s.user)
  const status = useAuth((s) => s.status)
  const setUser = useAuth((s) => s.setUser)
  const toast = useUi((s) => s.toast)
  const [preview, setPreview] = useState<InvitePreview | null>(null)
  const [missing, setMissing] = useState(false)
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [exists, setExists] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api
      .get<InvitePreview>(`/invitations/${token}`)
      .then((r) => {
        setPreview(r.data)
        setExists(r.data.account_exists)
        window.setTimeout(() => kiki.current?.play(r.data.status === 'active' ? 'invite' : 'denied'), 400)
      })
      .catch(() => {
        setMissing(true)
        window.setTimeout(() => kiki.current?.play('denied'), 400)
      })
  }, [token])

  async function accept(e?: FormEvent) {
    e?.preventDefault()
    setBusy(true)
    setError('')
    try {
      const body = { email: email.trim() || undefined, display_name: name.trim(), password }
      const { data } = await api.post<User>(`/invitations/${token}/accept`, body)
      setUser(data)
      toast('Аккаунт создан. Добро пожаловать в KIKI')
      nav('/', { replace: true })
    } catch (err) {
      if (errCode(err) === 'account_exists') setExists(true)
      else setError(errText(err))
      kiki.current?.play('denied')
    } finally {
      setBusy(false)
    }
  }

  const loginLink = '/login'

  return (
    <div className="auth">
      <div className="auth-card">
        <Kiki ref={kiki} className="auth-k" config={DEFAULT_KIKI} follows pokeable />
        <div className="panel">
          {missing && (
            <>
              <h1>Ссылка не работает</h1>
              <p className="sub">Такого приглашения нет. Проверьте ссылку или попросите прислать новую.</p>
            </>
          )}
          {!preview && !missing && <p className="sub">Загружаем приглашение…</p>}
          {preview && preview.status !== 'active' && (
            <>
              <h1>Приглашение не действует</h1>
              <p className="sub">{WHY[preview.status]} Попросите прислать новую ссылку.</p>
            </>
          )}
          {preview && preview.status === 'active' && (
            <>
              <h1>{preview.inviter_name ? `${preview.inviter_name} зовёт вас` : 'Вас зовут'} в KIKI</h1>
              <p className="sub">Создайте аккаунт: у вас будут свои дела, календарь, заметки, вишлисты и файлы, а делиться ими можно с кем захотите.</p>

              {status === 'authed' ? (
                <div>
                  <p className="sub">Вы уже вошли как {user?.display_name}: это приглашение для нового аккаунта. Выйдите, если хотите создать другой.</p>
                  <div className="fbtns">
                    <Link className="btn block" to="/">
                      В KIKI
                    </Link>
                  </div>
                </div>
              ) : exists ? (
                <div>
                  <p className="sub">Для этой почты аккаунт уже есть. Войдите в него.</p>
                  <div className="fbtns">
                    <Link className="btn block" to={loginLink}>
                      Войти
                    </Link>
                  </div>
                </div>
              ) : (
                <form onSubmit={accept}>
                  {preview.email_hint ? (
                    <p className="sub">Приглашение выписано на {preview.email_hint}.</p>
                  ) : (
                    <label className="fld">
                      Почта
                      <input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
                    </label>
                  )}
                  <label className="fld">
                    Как вас зовут
                    <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required autoComplete="name" />
                  </label>
                  <label className="fld">
                    Пароль
                    <input
                      type="password"
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      onFocus={() => kiki.current?.closeEyes(true)}
                      onBlur={() => kiki.current?.closeEyes(false)}
                      minLength={8}
                      required
                    />
                    <span className="hint">Не короче 8 символов, не только цифры.</span>
                  </label>
                  {error && <p className="form-error" role="alert">{error}</p>}
                  <div className="fbtns">
                    <button className="btn block" disabled={busy}>
                      {busy ? 'Создаём аккаунт…' : 'Создать аккаунт и войти'}
                    </button>
                  </div>
                  <p className="auth-foot">
                    Уже есть аккаунт? <Link to={loginLink}>Войти</Link>
                  </p>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
