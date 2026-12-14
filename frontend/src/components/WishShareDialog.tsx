import { useCallback, useEffect, useState } from 'react'
import { api, errText } from '../api/client'
import type { Person, Wishlist, WishLink } from '../api/types'
import { kDenied, kReact } from '../kiki/runtime'
import { plural } from '../lib/dates'
import { publicUrl, untilText } from '../lib/wish'
import { useAuth } from '../store/auth'
import { usePeople } from '../store/people'
import { useUi } from '../store/ui'
import { useWishlists } from '../store/wishlists'
import { ConfirmButton } from './ConfirmButton'
import { Dialog } from './Dialog'
import { Seg, Switch } from './controls'
import { IconCheck, IconCross } from './Icons'
import { MemberAvatar } from './Person'

interface Props {
  open: boolean
  onClose: () => void
  wishlist: Wishlist
}

const EXPIRY = [['7', '7 дней'], ['30', '30 дней'], ['0', 'Без срока']] as const
type Expiry = (typeof EXPIRY)[number][0]

/** Поделиться вишлистом: пригласить людей и управлять публичной ссылкой. */
export function WishShareDialog({ open, onClose, wishlist }: Props) {
  const me = useAuth((s) => s.user)!
  const toast = useUi((s) => s.toast)
  const upsert = useWishlists((s) => s.upsert)
  const [space, setSpace] = useState<Person[]>([])
  const [picked, setPicked] = useState<number[]>([])
  const [pwOn, setPwOn] = useState(false)
  const [pw, setPw] = useState('')
  const [copied, setCopied] = useState(false)
  const link = wishlist.link

  const reload = useCallback(async () => {
    const { data } = await api.get<Wishlist>(`/wishlists/${wishlist.id}/`)
    upsert(data)
  }, [wishlist.id, upsert])

  useEffect(() => {
    if (!open) return
    setPicked([])
    setPw('')
    setCopied(false)
    usePeople
      .getState()
      .load()
      .then((all) => setSpace(all.filter((m) => m.user_id !== me.id)))
      .catch(() => setSpace([]))
  }, [open, me.id])

  useEffect(() => setPwOn(!!link?.has_password), [link?.has_password, link?.token])

  async function guard<T>(action: () => Promise<T>): Promise<T | undefined> {
    try {
      return await action()
    } catch (e) {
      toast(errText(e))
      kDenied()
      return undefined
    }
  }

  const inList = new Set(wishlist.members.map((m) => m.user_id))
  const candidates = space.filter((m) => !inList.has(m.user_id))
  const others = wishlist.members.filter((m) => m.user_id !== wishlist.owner_id)

  async function invite() {
    if ((await guard(() => api.post(`/wishlists/${wishlist.id}/members/`, { user_ids: picked }))) === undefined) return
    setPicked([])
    toast('Приглашения отправлены')
    kReact('invite')
    await reload()
  }

  async function removeMember(id: number) {
    if ((await guard(() => api.delete(`/wishlists/${wishlist.id}/members/${id}/`))) === undefined) return
    toast('Готово')
    await reload()
  }

  async function putLink(body: Record<string, unknown>, message?: string) {
    const res = await guard(() => api.put<WishLink>(`/wishlists/${wishlist.id}/link/`, body))
    if (!res) return
    upsert({ ...wishlist, link: res.data })
    if (message) toast(message)
    return res.data
  }

  async function toggleLink(on: boolean) {
    if (on) {
      if (await putLink({}, 'Ссылка включена')) kReact('nod')
    } else {
      await revoke('Ссылка выключена. Гости её больше не увидят')
    }
  }

  async function revoke(message = 'Ссылка отозвана. Гости её больше не откроют') {
    if ((await guard(() => api.delete(`/wishlists/${wishlist.id}/link/`))) === undefined) return
    upsert({ ...wishlist, link: null })
    kReact('deleted')
    toast(message)
  }

  async function copy() {
    if (!link) return
    try {
      await navigator.clipboard.writeText(publicUrl(link.token))
    } catch {
      /* без доступа к буферу ссылку можно выделить и скопировать вручную */
    }
    kReact('nod')
    toast('Ссылка скопирована')
    setCopied(true)
    setTimeout(() => setCopied(false), 1600)
  }

  async function savePassword() {
    if (pw.length < 4) return toast('Пароль не короче 4 символов')
    if (await putLink({ password: pw }, 'Пароль установлен. Передайте его отдельно от ссылки')) setPw('')
  }

  return (
    <Dialog open={open} onClose={onClose} title={`Поделиться: ${wishlist.name}`}>
      <div className="dh">
        <div>
          <h2>Поделиться: {wishlist.name}</h2>
          <p className="sub" style={{ marginTop: 4 }}>Решите, кто увидит желания. Вы не узнаете, кто что выбрал.</p>
        </div>
        <button className="btn ghost" onClick={onClose} style={{ height: 40, padding: '0 16px' }}>
          Готово
        </button>
      </div>

      <h3>Близкие</h3>
      {others.map((m) => (
        <div className="srow" key={m.user_id}>
          <div>
            <MemberAvatar m={m} size={38} />
            <div>
              {m.display_name}
              <small>{m.status === 'ok' ? 'Видит список и может выбирать подарки' : 'Ждёт ответа на приглашение'}</small>
            </div>
          </div>
          <ConfirmButton onConfirm={() => removeMember(m.user_id)} confirmLabel="Точно?">
            {m.status === 'ok' ? 'Убрать' : 'Отозвать'}
          </ConfirmButton>
        </div>
      ))}
      {candidates.length > 0 ? (
        <div className="fld" style={{ marginTop: 10 }}>
          Позвать людей
          <div className="pick">
            {candidates.map((m) => (
              <button
                key={m.user_id}
                type="button"
                className={`mini${picked.includes(m.user_id) ? ' go' : ''}`}
                aria-pressed={picked.includes(m.user_id)}
                onClick={() => setPicked((p) => (p.includes(m.user_id) ? p.filter((x) => x !== m.user_id) : [...p, m.user_id]))}
              >
                {m.display_name}
              </button>
            ))}
          </div>
          {picked.length > 0 && (
            <div className="fbtns" style={{ marginTop: 10 }}>
              <button className="btn" onClick={invite}>Отправить приглашения</button>
            </div>
          )}
        </div>
      ) : (
        others.length === 0 && <p className="hint-text">Других пользователей пока нет. Можно поделиться ссылкой.</p>
      )}

      <h3>Ссылка для друзей</h3>
      <div className="srow">
        <div>
          <div>
            Открывать по ссылке
            <small>Входить в KIKI гостям не нужно</small>
          </div>
        </div>
        <Switch checked={!!link} onChange={toggleLink} label="Доступ по ссылке" />
      </div>
      <div className={`linkbox${link ? '' : ' off'}`} aria-hidden={!link}>
        <div>
          {link && (
            <>
              <div className="copyrow">
                <code>{publicUrl(link.token)}</code>
                <button className="btn" style={{ height: 46 }} onClick={copy}>
                  {copied ? 'Скопировано' : 'Скопировать'}
                </button>
              </div>
              <div className="opts">
                <span>Действует</span>
                <Seg
                  value={(link.expires_at ? (Math.round((new Date(link.expires_at).getTime() - Date.now()) / 86_400_000) > 8 ? '30' : '7') : '0') as Expiry}
                  options={EXPIRY}
                  onChange={(v) => void putLink({ expires_days: Number(v) }, 'Срок обновлён')}
                  label="Срок ссылки"
                />
              </div>
              <p className="safe">{untilText(link.expires_at)}</p>
              <div className="srow" style={{ marginTop: 6 }}>
                <div>
                  <div>
                    Защитить паролем
                    <small>Пароль вы передадите отдельно</small>
                  </div>
                </div>
                <Switch
                  checked={pwOn}
                  onChange={(on) => {
                    setPwOn(on)
                    if (!on && link.has_password) void putLink({ password: '' }, 'Пароль убран')
                  }}
                  label="Пароль на ссылку"
                />
              </div>
              {pwOn && (
                <div className="opts">
                  <input type="text" value={pw} onChange={(e) => setPw(e.target.value)} placeholder={link.has_password ? 'Новый пароль' : 'Придумайте пароль'} aria-label="Пароль" maxLength={64} autoComplete="off" />
                  <button className="mini go" onClick={savePassword}>Сохранить пароль</button>
                  {link.has_password && <span className="hint">Сейчас пароль установлен</span>}
                </div>
              )}
              <div className="seen">
                <span><IconCheck />Названия, фото и цены</span>
                <span><IconCheck />Ссылки на магазины</span>
                <span className="danger"><IconCross />Ваши другие списки</span>
                <span className="danger"><IconCross />Семья, задачи и календарь</span>
              </div>
              <p className="safe">
                Ссылка длинная и случайная, подобрать её нельзя. Поисковики её не индексируют. Автор не видит, кто что выбрал.{' '}
                {link.views > 0
                  ? `Открывали ${plural(link.views, 'раз', 'раза', 'раз')}${link.last_view_at ? `, последний раз ${new Date(link.last_view_at).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}` : ''}.`
                  : 'Пока никто не открывал.'}
              </p>
              <div className="opts">
                <a className="mini" href={`/w/${link.token}`} target="_blank" rel="noopener noreferrer">Открыть страницу гостя</a>
                <button className="mini" onClick={() => void putLink({ regenerate: true }, 'Новая ссылка готова. Старая больше не открывается')}>
                  Создать новую ссылку
                </button>
                <ConfirmButton onConfirm={() => revoke()} confirmLabel="Точно отозвать?">
                  Отозвать ссылку
                </ConfirmButton>
              </div>
            </>
          )}
        </div>
      </div>
    </Dialog>
  )
}
