import { useCallback, useEffect, useMemo, useState } from 'react'
import { TransitionLink } from '../components/TransitionLink'
import { Mark } from '../components/Mark'
import { Navigate, useParams } from 'react-router-dom'
import { getPageCache, setPageCache } from '../lib/pageCache'
import { useViewNav } from '../lib/useViewNav'
import { api, errText } from '../api/client'
import type { WishItem, Wishlist } from '../api/types'
import { ConfirmButton } from '../components/ConfirmButton'
import { IconArchive, IconBack, IconCheck, IconCross, IconEdit, IconEye, IconGift, IconLink, IconLock, IconPlus, IconShare, IconUsers } from '../components/Icons'
import { MemberAvatar } from '../components/Person'
import { WishImg } from '../components/WishImg'
import { WishItemDialog } from '../components/WishItemDialog'
import { WishlistFormDialog } from '../components/WishlistFormDialog'
import { WishShareDialog } from '../components/WishShareDialog'
import { kDenied, kReact } from '../kiki/runtime'
import { plural } from '../lib/dates'
import { imageFrom, PRIORITY_TEXT } from '../lib/wish'
import { useAuth } from '../store/auth'
import { useUi } from '../store/ui'
import { useWishlists } from '../store/wishlists'

type WishFilter = 'all' | 'p3' | 'p2' | 'p1' | 'free' | 'archive'

const LED_SEGS = 20

export function WishlistDetail() {
  const id = Number(useParams().id)
  const nav = useViewNav()
  const me = useAuth((s) => s.user)!
  const toast = useUi((s) => s.toast)
  const upsert = useWishlists((s) => s.upsert)
  const removeFromStore = useWishlists((s) => s.remove)
  const wishlist = useWishlists((s) => s.wishlists.find((w) => w.id === id))
  const cachedItems = getPageCache<WishItem[]>(`wishlist:${id}:items`)
  const [items, setItems] = useState<WishItem[]>(() => cachedItems ?? [])
  const [loaded, setLoaded] = useState(() => cachedItems !== undefined)
  const [missing, setMissing] = useState(false)
  const [filter, setFilter] = useState<WishFilter>('all')
  const [dialog, setDialog] = useState<'share' | 'edit' | null>(null)
  const [itemDialog, setItemDialog] = useState<{ item: WishItem | null; file: File | null } | null>(null)

  const load = useCallback(async () => {
    try {
      const { data } = await api.get<Wishlist>(`/wishlists/${id}/`)
      upsert(data)
      if (data.my_status === 'ok') {
        const next = (await api.get<WishItem[]>(`/wishlists/${id}/items/`)).data
        setPageCache(`wishlist:${id}:items`, next)
        setItems(next)
      }
      setLoaded(true)
    } catch {
      setMissing(true)
    }
  }, [id, upsert])

  useEffect(() => {
    void load()
  }, [load])

  const isOwner = wishlist?.is_owner ?? false
  const dialogOpen = itemDialog !== null || dialog !== null

  // Ctrl+V на странице своего вишлиста: картинка из буфера сразу становится новым желанием.
  useEffect(() => {
    if (!isOwner || dialogOpen) return
    const onPaste = (e: ClipboardEvent) => {
      const file = imageFrom(e.clipboardData)
      if (!file || (e.target instanceof HTMLElement && /^(input|textarea|select)$/i.test(e.target.tagName))) return
      e.preventDefault()
      setItemDialog({ item: null, file })
    }
    document.addEventListener('paste', onPaste)
    return () => document.removeEventListener('paste', onPaste)
  }, [isOwner, dialogOpen])

  async function guard<T>(action: () => Promise<T>): Promise<T | undefined> {
    try {
      return await action()
    } catch (e) {
      toast(errText(e))
      kDenied()
      void load()
      return undefined
    }
  }

  const replaceItem = (item: WishItem) => setItems((l) => (l.some((i) => i.id === item.id) ? l.map((i) => (i.id === item.id ? item : i)) : [...l, item]))

  async function reserve(item: WishItem, on: boolean) {
    const res = await guard(() => (on ? api.post<WishItem>(`/wishlist-items/${item.id}/reserve/`) : api.delete<WishItem>(`/wishlist-items/${item.id}/reserve/`)))
    if (!res) return
    replaceItem(res.data)
    if (on) {
      kReact('gift')
      toast('Готово. Автор списка об этом не узнает')
    }
    void api.get<Wishlist>(`/wishlists/${id}/`).then((r) => upsert(r.data))
  }

  async function setGiven(item: WishItem, given: boolean) {
    const res = await guard(() => api.patch<WishItem>(`/wishlist-items/${item.id}/`, { given }))
    if (!res) return
    replaceItem(res.data)
    if (given) {
      kReact('cheer')
      toast('Отмечено подаренным')
    } else {
      kReact('nod')
    }
  }

  async function respond(accept: boolean) {
    const res = await guard(() => api.post<Wishlist | undefined>(`/wishlists/${id}/respond/`, { accept }))
    if (!res) return
    if (accept && res.data) {
      upsert(res.data)
      kReact('cheer')
      await load()
    } else {
      removeFromStore(id)
      nav('/wishlists', { replace: true })
    }
  }

  async function leave(userId: number) {
    if ((await guard(() => api.delete(`/wishlists/${id}/members/${userId}/`))) === undefined) return
    removeFromStore(id)
    toast('Вы больше не видите этот вишлист')
    nav('/wishlists', { replace: true })
  }

  async function removeWishlist() {
    if ((await guard(() => api.delete(`/wishlists/${id}/`))) === undefined) return
    removeFromStore(id)
    kReact('deleted')
    toast('Вишлист удалён')
    nav('/wishlists', { replace: true })
  }

  const active = useMemo(() => items.filter((i) => !i.given), [items])
  const givenItems = useMemo(() => items.filter((i) => i.given), [items])
  const freeCount = useMemo(() => active.filter((i) => !i.reserved).length, [active])
  const takenCount = active.length - freeCount
  const ledLit = active.length > 0 ? Math.min(LED_SEGS, Math.round((takenCount / active.length) * LED_SEGS)) : 0

  const shown = useMemo(() => {
    if (filter === 'archive') return givenItems
    if (filter === 'p3') return active.filter((i) => i.priority === 3)
    if (filter === 'p2') return active.filter((i) => i.priority === 2)
    if (filter === 'p1') return active.filter((i) => i.priority === 1)
    if (filter === 'free') return active.filter((i) => !i.reserved)
    return active
  }, [active, givenItems, filter])

  if (missing || Number.isNaN(id)) return <Navigate to="/wishlists" replace />
  if (!wishlist) return null
  const owner = wishlist.members.find((m) => m.user_id === wishlist.owner_id)

  if (wishlist.my_status === 'pending') {
    return (
      <section className="wl-page">
        <TransitionLink to="/wishlists" className="back" restoreScroll><IconBack />Все вишлисты</TransitionLink>
        <h1><Mark name={wishlist.icon} color={wishlist.color} className="mrk-h" />{wishlist.name}</h1>
        <div className={`inv tint c-${wishlist.color}`}>
          <div>
            <b>{owner?.display_name} делится этим вишлистом</b>
            <br />
            <span className="inv-sub">Пока вы не согласитесь, список для вас закрыт.</span>
          </div>
          <div className="bt">
            <button className="mini go" onClick={() => respond(true)} aria-label="Принять"><span className="ib"><IconCheck /></span><span className="lbl">Принять</span></button>
            <button className="mini" onClick={() => respond(false)} aria-label="Отклонить"><span className="ib"><IconCross /></span><span className="lbl">Отклонить</span></button>
          </div>
        </div>
      </section>
    )
  }

  const accepted = wishlist.members.filter((m) => m.status === 'ok' && m.user_id !== wishlist.owner_id)
  const filterOptions: { key: WishFilter; label: string; count: number }[] = [
    { key: 'all', label: 'Все', count: active.length },
    ...(!isOwner ? [{ key: 'free' as const, label: 'Свободные', count: freeCount }] : []),
    { key: 'p3', label: 'Очень хочется', count: active.filter((i) => i.priority === 3).length },
    { key: 'p2', label: 'Хочется', count: active.filter((i) => i.priority === 2).length },
    { key: 'p1', label: 'Если попадётся', count: active.filter((i) => i.priority === 1).length },
  ]

  const renderCard = (it: WishItem, isGiven = false) => {
    const r = it.reserved
    const takenByOther = !isOwner && !!r && !r.by_me
    const takenByMe = !isOwner && !!r && r.by_me
    return (
      <article key={it.id} className={`wv-card c-${wishlist.color}${takenByOther || isGiven ? ' is-dim' : ''}${takenByMe ? ' is-mine' : ''}`}>
        <div className="wv-media">
          <WishImg src={it.image} />
          <span className={`wv-pr p${it.priority}`} title={PRIORITY_TEXT[it.priority]} aria-label={`Приоритет: ${PRIORITY_TEXT[it.priority]}`}>
            {[1, 2, 3].map((k) => (
              <i key={k} className={k <= it.priority ? 'on' : ''} />
            ))}
          </span>
          {takenByMe && <span className="wv-badge mine">Вы дарите</span>}
          {takenByOther && <span className="wv-badge taken">Выбрал(а) {r.name}{r.via_link ? ' · ссылка' : ''}</span>}
          {isGiven && <span className="wv-badge given">Подарено</span>}
        </div>

        <div className="wv-body">
          <h3 className="wv-title">{it.title}</h3>
          <div className="wv-meta">
            {it.shop &&
              (it.shop_url ? (
                <a className="wv-shop" href={it.shop_url} target="_blank" rel="noopener noreferrer nofollow">
                  {it.shop.replace(/^https?:\/\//i, '')} ↗
                </a>
              ) : (
                <span className="wv-shop">{it.shop}</span>
              ))}
            <span className="wv-pr-txt">{PRIORITY_TEXT[it.priority]}</span>
          </div>
        </div>

        <div className="wv-foot">
          <span className="wv-price">{it.price || 'Без цены'}</span>
          <div className="wv-acts">
            {isGiven ? (
              isOwner ? (
                <button className="wv-btn" onClick={() => setGiven(it, false)} aria-label="Вернуть в список">
                  <IconCross />
                  <span>Вернуть</span>
                </button>
              ) : (
                <span className="wv-status">Подарено</span>
              )
            ) : isOwner ? (
              <>
                <button className="wv-ico" onClick={() => setGiven(it, true)} aria-label="Подарено" title="Отметить подаренным">
                  <IconCheck />
                </button>
                <button className="wv-ico" onClick={() => setItemDialog({ item: it, file: null })} aria-label="Изменить" title="Изменить">
                  <IconEdit />
                </button>
              </>
            ) : !r ? (
              <button className="wv-btn go" onClick={() => reserve(it, true)} aria-label="Я подарю">
                <IconGift />
                <span>Я подарю</span>
              </button>
            ) : r.by_me ? (
              <button className="wv-btn" onClick={() => reserve(it, false)} aria-label="Передумать">
                <IconCross />
                <span>Передумать</span>
              </button>
            ) : (
              <span className="wv-status">Занято</span>
            )}
          </div>
        </div>
      </article>
    )
  }

  return (
    <section className={`wl-page c-${wishlist.color}`}>
      <TransitionLink to="/wishlists" className="back" restoreScroll><IconBack />Все вишлисты</TransitionLink>

      <header className="wv-hud">
        <div className="wv-hud-top">
          <div className="wv-hud-info">
            <h1><Mark name={wishlist.icon} color={wishlist.color} className="mrk-h" />{wishlist.name}</h1>
            {(wishlist.note || (!isOwner && owner)) && (
              <p className="wv-sub">
                {wishlist.note}
                {!isOwner && owner ? `${wishlist.note ? ' · ' : ''}Список ${owner.display_name}` : ''}
              </p>
            )}
            <div className="wv-pills">
              {isOwner && (
                <span className="wv-pill">
                  {wishlist.link ? <><IconLink />По ссылке</> : wishlist.members.length > 1 ? <><IconUsers />Близкие</> : <><IconLock />Только я</>}
                </span>
              )}
              <span className="wv-pill mono">
                {plural(active.length, 'желание', 'желания', 'желаний')}
              </span>
              {!isOwner && active.length > 0 && (
                <span className="wv-pill accent mono">
                  {freeCount > 0 ? `Свободно: ${freeCount}` : 'Всё выбрано'}
                </span>
              )}
              {accepted.length > 0 && (
                <span className="stack" style={{ paddingTop: 0 }}>
                  {accepted.map((m) => <MemberAvatar key={m.user_id} m={m} size={24} />)}
                </span>
              )}
            </div>
          </div>

          {isOwner && (
            <div className="wv-hud-acts">
              <button className="btn" onClick={() => setItemDialog({ item: null, file: null })} aria-label="Добавить желание">
                <IconPlus />
                <span className="lbl">Добавить желание</span>
              </button>
              <button className="btn ghost" onClick={() => setDialog('share')} aria-label="Поделиться">
                <IconShare />
                <span className="lbl">Поделиться</span>
              </button>
            </div>
          )}
        </div>

        {!isOwner && active.length > 0 && (
          <div className="wv-led-row">
            <div className="wv-led" aria-label={`Выбрано ${takenCount} из ${active.length}`}>
              {Array.from({ length: LED_SEGS }, (_, k) => (
                <span key={k} className={`wv-led-seg${k < ledLit ? ' on' : ''}`} />
              ))}
            </div>
            <span className="wv-led-meta">{takenCount} / {active.length} выбрано</span>
          </div>
        )}

        <div className="wv-hud-bot">
          <div className="wv-filters" role="group" aria-label="Фильтр желаний">
            {filterOptions.map((o) => (
              <button
                key={o.key}
                type="button"
                className={`wv-fchip${o.key === 'archive' ? ' arch' : ''}${filter === o.key ? ' on' : ''}`}
                aria-pressed={filter === o.key}
                onClick={() => setFilter(o.key)}
              >
                {o.key === 'archive' && <IconArchive />}
                <span>{o.label}</span>
                <b>{o.count}</b>
              </button>
            ))}
          </div>
          <p className="wv-hint">
            {isOwner ? (
              <><IconLock />Сюрприз сохранён · Ctrl+V вставит картинку</>
            ) : (
              <><IconEye />{owner?.display_name} не узнает, кто что выбрал</>
            )}
          </p>
        </div>
      </header>

      {loaded && active.length === 0 && givenItems.length === 0 ? (
        <div className="wv-empty">
          {isOwner ? 'Желаний пока нет. Добавьте первое или вставьте картинку через Ctrl+V.' : 'Автор пока ничего не добавил.'}
        </div>
      ) : shown.length === 0 && active.length > 0 ? (
        <div className="wv-empty">По выбранному фильтру желаний нет.</div>
      ) : (
        <div className="wv-grid">
          {shown.map((it) => renderCard(it, false))}
        </div>
      )}

      {givenItems.length > 0 && (
        <details className="wl-given">
          <summary>Подарено: {givenItems.length}</summary>
          <div className="wv-grid wv-grid-given">
            {givenItems.map((it) => renderCard(it, true))}
          </div>
        </details>
      )}

      <div className="fbtns" style={{ marginTop: 28 }}>
        {isOwner && (
          <button className="btn ghost" onClick={() => setDialog('edit')} aria-label="Переименовать">
            <span className="ib"><IconEdit /></span>
            <span className="lbl">Переименовать</span>
          </button>
        )}
        <span className="sp" />
        {isOwner ? (
          <ConfirmButton onConfirm={removeWishlist} confirmLabel="Удалить навсегда?">Удалить вишлист</ConfirmButton>
        ) : (
          <ConfirmButton onConfirm={() => leave(me.id)} confirmLabel="Точно?">Не показывать мне этот список</ConfirmButton>
        )}
      </div>

      <WishItemDialog
        open={itemDialog !== null}
        onClose={() => setItemDialog(null)}
        wishlistId={id}
        item={itemDialog?.item}
        initialFile={itemDialog?.file}
        onSaved={(it) => {
          replaceItem(it)
          toast('Сохранено')
          kReact('nod')
          void api.get<Wishlist>(`/wishlists/${id}/`).then((r) => upsert(r.data))
        }}
        onDeleted={(itemId) => {
          setItems((l) => l.filter((i) => i.id !== itemId))
          toast('Желание удалено')
          kReact('deleted')
          void api.get<Wishlist>(`/wishlists/${id}/`).then((r) => upsert(r.data))
        }}
      />
      {isOwner && <WishShareDialog open={dialog === 'share'} onClose={() => setDialog(null)} wishlist={wishlist} />}
      <WishlistFormDialog open={dialog === 'edit'} onClose={() => setDialog(null)} mode="edit" wishlist={wishlist} />
    </section>
  )
}
