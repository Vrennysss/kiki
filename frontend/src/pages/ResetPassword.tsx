import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api, errText } from '../api/client'
import { DEFAULT_KIKI } from '../kiki'
import { Kiki, type KikiHandle } from '../kiki/Kiki'

interface Preview {
  status: 'active' | 'used' | 'expired'
  display_name: string
  email_hint: string
}

const WHY = { used: 'Эта ссылка уже использована.', expired: 'Срок ссылки истёк.' }

/** Страница по ссылке сброса пароля: открывается без входа, человек сам задаёт новый пароль. */
export function ResetPassword() {
  const { token = '' } = useParams()
  const kiki = useRef<KikiHandle>(null)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [missing, setMissing] = useState(false)
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api
      .get<Preview>(`/password-reset/${token}`)
      .then((r) => setPreview(r.data))
      .catch(() => setMissing(true))
  }, [token])

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (password !== again) return setError('Пароли не совпадают')
    setBusy(true)
    try {
      await api.post(`/password-reset/${token}/confirm`, { password })
      setDone(true)
      kiki.current?.play('cheer')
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
          {missing && (
            <>
              <h1>Ссылка не работает</h1>
              <p className="sub">Такой ссылки нет. Проверьте адрес или попросите администратора прислать новую.</p>
            </>
          )}
          {!preview && !missing && <p className="sub">Загружаем…</p>}
          {preview && preview.status !== 'active' && !done && (
            <>
              <h1>Ссылка не действует</h1>
              <p className="sub">{WHY[preview.status]} Попросите администратора выдать новую.</p>
            </>
          )}
          {done && (
            <>
              <h1>Пароль изменён</h1>
              <p className="sub">Теперь можно войти с новым паролем.</p>
              <div className="fbtns">
                <Link className="btn block" to="/login">
                  Войти
                </Link>
              </div>
            </>
          )}
          {preview && preview.status === 'active' && !done && (
            <form onSubmit={submit}>
              <h1>Новый пароль</h1>
              <p className="sub">
                {preview.display_name}, придумайте новый пароль для {preview.email_hint}.
              </p>
              <label className="fld">
                Новый пароль
                <input
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onFocus={() => kiki.current?.closeEyes(true)}
                  onBlur={() => kiki.current?.closeEyes(false)}
                  minLength={8}
                  required
                  autoFocus
                />
                <span className="hint">Не короче 8 символов, не только цифры.</span>
              </label>
              <label className="fld">
                Ещё раз
                <input type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} minLength={8} required />
              </label>
              {error && <p className="form-error" role="alert">{error}</p>}
              <div className="fbtns">
                <button className="btn block" disabled={busy}>
                  {busy ? 'Сохраняем…' : 'Сохранить пароль'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
