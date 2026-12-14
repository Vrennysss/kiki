import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import axios from 'axios'
import type { PublicWishlist as PublicData } from '../api/types'
import { IconCross, IconGift, IconLock } from '../components/Icons'
import { WishRow } from '../components/WishRow'

/** Страница по ссылке: без входа, без KIKI-оболочки. Свои запросы мимо общего клиента, чтобы не слать cookie сессии. */
const http = axios.create({ baseURL: '/api/public', withCredentials: false })

interface Mine {
  name: string
  /** id желания → секретный ключ, по которому гость может передумать */
  keys: Record<string, string>
}

const storeKey = (token: string) => `kiki-wish-${token}`
const pwKey = (token: string) => `kiki-wish-pw-${token}`

function readMine(token: string): Mine {
  try {
    const raw = JSON.parse(localStorage.getItem(storeKey(token)) ?? '{}') as Partial<Mine>
    return { name: typeof raw.name === 'string' ? raw.name : '', keys: raw.keys && typeof raw.keys === 'object' ? raw.keys : {} }
  } catch {
    return { name: '', keys: {} }
  }
}

function saveMine(token: string, mine: Mine) {
  try {
    localStorage.setItem(storeKey(token), JSON.stringify(mine))
  } catch {
    /* без хранилища гость не сможет передумать, но выбор сохранится */
  }
}

function apiMessage(e: unknown): string {
  if (axios.isAxiosError(e)) {
    if (!e.response) return 'Нет связи с сервером'
    if (e.response.status === 429) return 'Слишком много попыток. Подождите немного'
    const d = e.response.data as { detail?: string } | undefined
    if (typeof d?.detail === 'string') return d.detail
  }
  return 'Что-то пошло не так. Попробуйте ещё раз'
}

type State = { kind: 'loading' } | { kind: 'gone' } | { kind: 'password'; wrong: boolean } | { kind: 'error'; text: string } | { kind: 'ok'; data: PublicData }

export function PublicWishlist() {
  const token = useParams().token ?? ''
  const [state, setState] = useState<State>({ kind: 'loading' })
  const [password, setPassword] = useState<string>(() => {
    try {
      return sessionStorage.getItem(pwKey(token)) ?? ''
    } catch {
      return ''
    }
  })
  const [mine, setMine] = useState<Mine>(() => readMine(token))
  const [asking, setAsking] = useState<number | null>(null)
  const [message, setMessage] = useState('')

  useEffect(() => {
    // Страница с секретным адресом: просим поисковики её не индексировать.
    const meta = document.createElement('meta')
    meta.name = 'robots'
    meta.content = 'noindex, nofollow'
    document.head.appendChild(meta)
    const prev = document.title
    document.title = 'Вишлист'
    return () => {
      meta.remove()
      document.title = prev
    }
  }, [])

  const headers = useCallback(() => (password ? { 'X-Wishlist-Password': password } : {}), [password])

  const load = useCallback(async () => {
    try {
      const { data } = await http.get<PublicData>(`/wishlists/${encodeURIComponent(token)}/`, { headers: headers() })
      setState({ kind: 'ok', data })
    } catch (e) {
      if (axios.isAxiosError(e) && e.response?.status === 401) {
        const code = (e.response.data as { code?: string })?.code
        if (code === 'password_wrong') {
          try {
            sessionStorage.removeItem(pwKey(token))
          } catch {
            /* ничего */
          }
        }
        setState({ kind: 'password', wrong: code === 'password_wrong' })
      } else if (axios.isAxiosError(e) && e.response?.status === 404) {
        setState({ kind: 'gone' })
      } else {
        setState({ kind: 'error', text: apiMessage(e) })
      }
    }
  }, [token, headers])

  useEffect(() => {
    void load()
  }, [load])

  function submitPassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const value = String(new FormData(e.currentTarget).get('pw') ?? '')
    try {
      sessionStorage.setItem(pwKey(token), value)
    } catch {
      /* пароль останется только в памяти страницы */
    }
    setPassword(value)
  }

  async function reserve(e: FormEvent<HTMLFormElement>, itemId: number) {
    e.preventDefault()
    const name = String(new FormData(e.currentTarget).get('name') ?? '').trim() || mine.name
    if (!name) return
    try {
      const { data } = await http.post<{ key: string }>(`/wishlists/${encodeURIComponent(token)}/items/${itemId}/reserve/`, { name }, { headers: headers() })
      const next = { name, keys: { ...mine.keys, [itemId]: data.key } }
      setMine(next)
      saveMine(token, next)
      setAsking(null)
      setMessage('Спасибо! Подарок за вами.')
    } catch (err) {
      setMessage(apiMessage(err))
      setAsking(null)
    }
    await load()
  }

  async function cancel(itemId: number) {
    const key = mine.keys[itemId]
    try {
      await http.delete(`/wishlists/${encodeURIComponent(token)}/items/${itemId}/reserve/`, { headers: { ...headers(), 'X-Guest-Key': key } })
      const keys = { ...mine.keys }
      delete keys[itemId]
      const next = { ...mine, keys }
      setMine(next)
      saveMine(token, next)
      setMessage('Хорошо, подарок снова свободен.')
    } catch (err) {
      setMessage(apiMessage(err))
    }
    await load()
  }

  let body
  if (state.kind === 'loading') {
    body = <p className="empty">Загружаем…</p>
  } else if (state.kind === 'gone') {
    body = (
      <div className="pw-card">
        <h1>Ссылка не работает</h1>
        <p className="sub">Возможно, автор её отозвал или срок действия закончился. Попросите прислать новую.</p>
      </div>
    )
  } else if (state.kind === 'error') {
    body = (
      <div className="pw-card">
        <h1>Не получилось открыть</h1>
        <p className="sub">{state.text}</p>
        <div className="fbtns"><button className="btn" onClick={() => void load()}>Попробовать снова</button></div>
      </div>
    )
  } else if (state.kind === 'password') {
    body = (
      <form className="pw-card" onSubmit={submitPassword}>
        <h1>Вишлист под паролем</h1>
        <p className="sub">Пароль вам должен был передать автор.</p>
        <label className="fld">
          Пароль
          <input name="pw" type="password" autoComplete="off" autoFocus required />
        </label>
        {state.wrong && <p className="form-error" role="alert">Пароль не подошёл</p>}
        <div className="fbtns"><button className="btn">Открыть</button></div>
      </form>
    )
  } else {
    const { data } = state
    body = (
      <>
        <div className="gpage">
          <div className="gh">
            <h1>{data.owner_name} собрал(а) желания: {data.name}</h1>
            <p className="sub">
              {data.note ? `${data.note}. ` : ''}Выберите подарок, чтобы никто не купил то же самое.
            </p>
          </div>
          {message && <p className="hint-text" role="status" style={{ padding: '0 14px' }}>{message}</p>}
          <ul className="wl-list" style={{ boxShadow: 'none', background: 'transparent' }}>
            {data.items.filter((it) => !it.given).length === 0 && data.items.length === 0 && <li className="empty">Автор пока ничего не добавил.</li>}
            {data.items.filter((it) => !it.given).map((it, i) => {
              const mineHere = !!mine.keys[it.id]
              return (
                <WishRow key={it.id} item={it} index={i} color={data.color} taken={it.taken && !mineHere} password={password || undefined}>
                  {asking === it.id ? (
                    <form className="ask" onSubmit={(e) => void reserve(e, it.id)}>
                      <input name="name" defaultValue={mine.name} placeholder="Ваше имя" required maxLength={40} aria-label="Ваше имя" autoFocus />
                      <button className="mini go">Готово</button>
                    </form>
                  ) : mineHere ? (
                    <>
                      <span className="st tint c-mint">Вы выбрали</span>
                      <button className="mini" onClick={() => void cancel(it.id)} aria-label="Передумать"><span className="ib"><IconCross /></span><span className="lbl">Передумать</span></button>
                    </>
                  ) : it.taken ? (
                    <span className="st tint c-peach">Уже выбрано</span>
                  ) : (
                    <button className="mini go" onClick={() => setAsking(it.id)} aria-label="Я подарю"><span className="ib"><IconGift /></span><span className="lbl">Я подарю</span></button>
                  )}
                </WishRow>
              )
            })}
          </ul>
          {data.items.some((it) => it.given) && (
            <details className="wl-given">
              <summary>Подарено: {data.items.filter((it) => it.given).length}</summary>
              <ul className="wl-list" style={{ boxShadow: 'none', background: 'transparent' }}>
                {data.items.filter((it) => it.given).map((it, i) => (
                  <WishRow key={it.id} item={it} index={i} color={data.color} taken password={password || undefined}>
                    <span className="st tint c-mint">Подарено</span>
                  </WishRow>
                ))}
              </ul>
            </details>
          )}
        </div>
        <p className="gfoot">
          <IconLock />
          {data.owner_name} не увидит, кто что выбрал. Ваше имя видят только близкие автора, которые тоже выбирают подарки.
        </p>
      </>
    )
  }

  return (
    <main className="public">
      <div className="brand"><b>KIKI</b> · вишлист</div>
      <div className="frame">{body}</div>
    </main>
  )
}
