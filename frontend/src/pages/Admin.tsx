import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { api, errText, inviteUrl, resetUrl } from '../api/client'
import type { AdminInvite, AdminUser, AdminUsers, ResetLink } from '../api/types'
import { ConfirmButton } from '../components/ConfirmButton'
import { Dialog } from '../components/Dialog'
import { IconLink, IconPlus } from '../components/Icons'
import { Person } from '../components/Person'
import { kDenied, kReact } from '../kiki/runtime'
import { plural } from '../lib/dates'
import { fmtSize } from '../lib/vault'
import { useAuth } from '../store/auth'
import { getPageCache, setPageCache } from '../lib/pageCache'
import { useUi } from '../store/ui'

const STATUS: Record<string, string> = { active: 'Ждёт', accepted: 'Принято', revoked: 'Отозвано', expired: 'Истекло' }
const DAYS = [1, 3, 7, 14, 30]

const day = (iso: string) => new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/\s*г\.$/, '')

/** Раздел администратора системы: ссылки для регистрации, пользователи с занятым местом, сброс пароля. */
export function Admin() {
  const me = useAuth((s) => s.user)!
  const toast = useUi((s) => s.toast)
  const cachedAdmin = getPageCache<{ data: AdminUsers; invites: AdminInvite[] }>('admin')
  const [data, setData] = useState<AdminUsers | null>(() => cachedAdmin?.data ?? null)
  const [invites, setInvites] = useState<AdminInvite[]>(() => cachedAdmin?.invites ?? [])
  const [loaded, setLoaded] = useState(() => cachedAdmin !== undefined)
  const [inviting, setInviting] = useState(false)
  const [created, setCreated] = useState<AdminInvite | null>(null)
  const [reset, setReset] = useState<{ user: AdminUser; link: ResetLink } | null>(null)

  const load = useCallback(async () => {
    try {
      const [u, i] = await Promise.all([api.get<AdminUsers>('/admin/users/'), api.get<AdminInvite[]>('/admin/invitations/')])
      setPageCache('admin', { data: u.data, invites: i.data })
      setData(u.data)
      setInvites(i.data)
      setLoaded(true)
    } catch (e) {
      toast(errText(e))
    }
  }, [toast])

  useEffect(() => {
    if (me.is_admin) void load()
  }, [me.is_admin, load])

  async function copy(text: string, message = 'Ссылка скопирована') {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      /* без доступа к буферу ссылку можно выделить и скопировать вручную */
    }
    toast(message)
    kReact('nod')
  }

  async function revoke(inv: AdminInvite) {
    try {
      await api.delete(`/admin/invitations/${inv.id}/`)
      toast('Приглашение отозвано')
      kReact('deleted')
      await load()
    } catch (e) {
      toast(errText(e))
    }
  }

  async function issueReset(user: AdminUser) {
    try {
      const { data: link } = await api.post<ResetLink>(`/admin/users/${user.id}/reset-password/`)
      setReset({ user, link })
      kReact('nod')
    } catch (e) {
      toast(errText(e))
      kDenied()
    }
  }

  if (!me.is_admin) return <Navigate to="/" replace />

  const quota = data?.quota_bytes ?? 1
  return (
    <section>
      <h1>Пользователи</h1>
      <p className="sub">Кто есть в KIKI, сколько места занимает и кого позвать. Содержимое чужих файлов, списков и календарей здесь не видно.</p>

      {data && (
        <div className="chips" style={{ marginTop: 16 }}>
          <span className="chip">{plural(data.users.length, 'пользователь', 'пользователя', 'пользователей')}</span>
          <span className="chip">Занято файлами: {fmtSize(data.total_bytes)}</span>
          {data.disk && <span className="chip">Диск сервера: свободно {fmtSize(data.disk.free)} из {fmtSize(data.disk.total)}</span>}
        </div>
      )}

      <div className="sec-h">
        <h2>Приглашения в KIKI</h2>
        <button className="btn" onClick={() => setInviting(true)} aria-label="Создать ссылку">
          <IconPlus />
          <span className="lbl">Создать ссылку</span>
        </button>
      </div>
      <p className="sub" style={{ marginTop: 4 }}>По ссылке можно один раз создать аккаунт. После входа человек сможет делиться с вами и с другими своими списками, заметками, календарями и файлами.</p>
      <ul className="list">
        {loaded && invites.length === 0 && <li className="empty">Приглашений пока нет. Создайте ссылку и отправьте человеку.</li>}
        {invites.map((i) => (
          <li key={i.id} className="row">
            <div className="grow">
              {i.email || 'Любой, у кого есть ссылка'}
              <small>
                {STATUS[i.status]}
                {i.status === 'accepted' && i.accepted_by_name ? `: ${i.accepted_by_name}` : ''}
                {i.status === 'active' ? `, действует до ${day(i.expires_at)}` : ''}
              </small>
            </div>
            {i.status === 'active' && (
              <>
                <button className="mini go" onClick={() => copy(inviteUrl(i.token))} aria-label="Копировать ссылку"><span className="ib"><IconLink /></span><span className="lbl">Копировать ссылку</span></button>
                <ConfirmButton onConfirm={() => revoke(i)} confirmLabel="Точно?">Отозвать</ConfirmButton>
              </>
            )}
          </li>
        ))}
      </ul>

      <div className="sec-h"><h2>Люди</h2></div>
      <ul className="list">
        {data?.users.map((u) => {
          const share = Math.min(100, (u.total_bytes / quota) * 100)
          return (
            <li key={u.id} className="row urow">
              <Person name={u.display_name} id={u.id} size={42} />
              <div className="grow">
                {u.display_name}
                {u.id === me.id ? ' (вы)' : ''}
                {u.is_admin && <span className="chip" style={{ marginLeft: 8 }}>Администратор</span>}
                {!u.is_active && <span className="chip" style={{ marginLeft: 8 }}>Отключён</span>}
                <small>{u.email}</small>
                <small>
                  В KIKI с {day(u.date_joined)}. {u.last_login ? `Заходил ${day(u.last_login)}` : 'Ещё не заходил'}
                </small>
              </div>
              <div className="ustore" title={`Файлы хранилища: ${fmtSize(u.vault_bytes)}, картинки желаний: ${fmtSize(u.image_bytes)}`}>
                <b>{fmtSize(u.total_bytes)}</b>
                <small>{plural(u.files, 'файл', 'файла', 'файлов')}</small>
                <div className="bar"><i style={{ width: `${share}%` }} /></div>
                <small>из {fmtSize(quota)}</small>
              </div>
              <ConfirmButton className="mini" onConfirm={() => issueReset(u)} confirmLabel="Выдать ссылку?">
                Сбросить пароль
              </ConfirmButton>
            </li>
          )
        })}
      </ul>

      <InviteDialog
        open={inviting}
        onClose={() => setInviting(false)}
        onCreated={(inv) => {
          setCreated(inv)
          void load()
        }}
      />
      <LinkDialog
        open={created !== null}
        onClose={() => setCreated(null)}
        title="Ссылка для регистрации"
        text="Отправьте её человеку. По ссылке можно один раз создать аккаунт."
        url={created ? inviteUrl(created.token) : ''}
        note={created ? `Действует до ${day(created.expires_at)}.` : ''}
        onCopy={copy}
      />
      <LinkDialog
        open={reset !== null}
        onClose={() => setReset(null)}
        title={reset ? `Сброс пароля: ${reset.user.display_name}` : ''}
        text="Отправьте ссылку человеку: по ней он сам задаст новый пароль. Вы пароля не узнаете."
        url={reset ? resetUrl(reset.link.token) : ''}
        note={reset ? `Действует до ${day(reset.link.expires_at)} и только один раз. Пока ссылку не использовали, старый пароль работает. Прежние ссылки сброса для этого человека отключены.` : ''}
        onCopy={copy}
      />
    </section>
  )
}

function InviteDialog({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (inv: AdminInvite) => void }) {
  const [email, setEmail] = useState('')
  const [days, setDays] = useState(7)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (open) {
      setEmail('')
      setDays(7)
      setError('')
    }
  }, [open])

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const { data } = await api.post<AdminInvite>('/admin/invitations/', { email: email.trim(), days })
      onCreated(data)
      onClose()
    } catch (err) {
      setError(errText(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title="Новое приглашение">
      <form onSubmit={submit}>
        <h2>Новое приглашение</h2>
        <p className="sub">Одноразовая ссылка для создания аккаунта. Почту можно не указывать: тогда человек введёт свою сам.</p>
        <label className="fld">
          Почта (необязательно)
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="lyova@example.com" autoFocus />
        </label>
        <label className="fld">
          Сколько дней действует
          <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
            {DAYS.map((d) => (
              <option key={d} value={d}>
                {plural(d, 'день', 'дня', 'дней')}
              </option>
            ))}
          </select>
        </label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="fbtns">
          <button className="btn" disabled={busy}>Создать ссылку</button>
          <button type="button" className="btn ghost" onClick={onClose}>Отмена</button>
        </div>
      </form>
    </Dialog>
  )
}

function LinkDialog({ open, onClose, title, text, url, note, onCopy }: { open: boolean; onClose: () => void; title: string; text: string; url: string; note: string; onCopy: (url: string) => void }) {
  return (
    <Dialog open={open} onClose={onClose} title={title || 'Ссылка'}>
      <div className="dh">
        <div>
          <h2>{title}</h2>
          <p className="sub" style={{ marginTop: 4 }}>{text}</p>
        </div>
        <button className="btn ghost" onClick={onClose} style={{ height: 40, padding: '0 16px' }}>Готово</button>
      </div>
      <div className="copyrow">
        <code>{url}</code>
        <button className="btn" style={{ height: 46 }} onClick={() => onCopy(url)} aria-label="Скопировать"><span className="ib"><IconLink /></span><span className="lbl">Скопировать</span></button>
      </div>
      <p className="safe">{note}</p>
    </Dialog>
  )
}
