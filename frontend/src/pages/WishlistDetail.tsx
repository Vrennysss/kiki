import { useCallback, useEffect, useState } from 'react'
import { TransitionLink } from '../components/TransitionLink'
import { Mark } from '../components/Mark'
import { Navigate, useParams } from 'react-router-dom'
import { getPageCache, setPageCache } from '../lib/pageCache'
import { useViewNav } from '../lib/useViewNav'
import { api, errText } from '../api/client'
import type { WishItem, Wishlist } from '../api/types'
import { ConfirmButton } from '../components/ConfirmButton'
import { IconBack, IconCheck, IconCross, IconEdit, IconEye, IconGift, IconLink, IconLock, IconPlus, IconShare, IconUsers } from '../components/Icons'
import { MemberAvatar } from '../components/Person'
import { WishItemDialog } from '../components/WishItemDialog'
import { WishlistFormDialog } from '../components/WishlistFormDialog'
import { WishRow } from '../components/WishRow'
import { WishShareDialog } from '../components/WishShareDialog'
import { kDenied, kReact } from '../kiki/runtime'
import { imageFrom } from '../lib/wish'
import { useAuth } from '../store/auth'
import { useUi } from '../store/ui'
import { useWishlists } from '../store/wishlists'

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

  /** Владелец отмечает подарок подаренным: он уходит в свёрнутый раздел внизу. */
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

  if (missing || Number.isNaN(id)) return <Navigate to="/wishlists" replace />
  if (!wishlist) return null
  const owner = wishlist.members.find((m) => m.user_id === wishlist.owner_id)

  if (wishlist.my_status === 'pending') {
    return (
      <section>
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

  const active = items.filter((i) => !i.given)
  const givenItems = items.filter((i) => i.given)
  const accepted = wishlist.members.filter((m) => m.status === 'ok' && m.user_id !== wishlist.owner_id)

  return (
    <section>
      <TransitionLink to="/wishlists" className="back" restoreScroll><IconBack />Все вишлисты</TransitionLink>
      <div className="whead">
        <div>
          <h1><Mark name={wishlist.icon} color={wishlist.color} className="mrk-h" />{wishlist.name}</h1>
          <p className="sub">
            {wishlist.note}
            {!isOwner && owner ? `${wishlist.note ? '. ' : ''}Список ${owner.display_name}` : ''}
          </p>
          {isOwner && (
            <div className="chips">
              {wishlist.link ? (
                <span className="chip"><IconLink />По ссылке</span>
              ) : wishlist.members.length > 1 ? (
                <span className="chip"><IconUsers />Близкие</span>
              ) : (
                <span className="chip"><IconLock />Только я</span>
              )}
              {accepted.length > 0 && <span className="stack" style={{ paddingTop: 0 }}>{accepted.map((m) => <MemberAvatar key={m.user_id} m={m} size={26} />)}</span>}
            </div>
          )}
        </div>
        {isOwner && (
          <div className="acts">
            <button className="btn ghost" onClick={() => setItemDialog({ item: null, file: null })} aria-label="Добавить желание">
              <IconPlus />
              <span className="lbl">Добавить желание</span>
            </button>
            <button className="btn" onClick={() => setDialog('share')} aria-label="Поделиться">
              <IconShare />
              <span className="lbl">Поделиться</span>
            </button>
          </div>
        )}
      </div>

      {isOwner ? (
        <div className="note tint c-lilac">
          <IconLock />
          <span>Сюрприз сохранён. Вы не видите, кто и что уже выбрал. Картинку можно вставить прямо сюда через Ctrl+V.</span>
        </div>
      ) : (
        <div className="note tint c-sky">
          <IconEye />
          <span>Выберите подарок, чтобы никто не купил то же самое. {owner?.display_name} не узнает, что именно вы выбрали.</span>
        </div>
      )}

      <ul className="wl-list">
        {loaded && active.length === 0 && givenItems.length === 0 && <li className="empty">{isOwner ? 'Желаний пока нет. Добавьте первое или вставьте картинку через Ctrl+V.' : 'Автор пока ничего не добавил.'}</li>}
        {active.map((it, i) => {
          const r = it.reserved
          const takenByOther = !isOwner && !!r && !r.by_me
          return (
            <WishRow key={it.id} item={it} index={i} color={wishlist.color} taken={takenByOther}>
              {isOwner ? (
                <>
                  <button className="mini go" onClick={() => setGiven(it, true)} aria-label="Подарено"><span className="ib"><IconCheck /></span><span className="lbl">Подарено</span></button>
                  <button className="mini" onClick={() => setItemDialog({ item: it, file: null })} aria-label="Изменить"><span className="ib"><IconEdit /></span><span className="lbl">Изменить</span></button>
                </>
              ) : !r ? (
                <button className="mini go" onClick={() => reserve(it, true)} aria-label="Я подарю"><span className="ib"><IconGift /></span><span className="lbl">Я подарю</span></button>
              ) : r.by_me ? (
                <>
                  <span className="st tint c-mint">Вы дарите это</span>
                  <button className="mini" onClick={() => reserve(it, false)} aria-label="Передумать"><span className="ib"><IconCross /></span><span className="lbl">Передумать</span></button>
                </>
              ) : (
                <span className="st tint c-peach">Выбрал(а) {r.name}{r.via_link ? ', по ссылке' : ''}</span>
              )}
            </WishRow>
          )
        })}
      </ul>

      {givenItems.length > 0 && (
        <details className="wl-given">
          <summary>Подарено: {givenItems.length}</summary>
          <ul className="wl-list">
            {givenItems.map((it, i) => (
              <WishRow key={it.id} item={it} index={i} color={wishlist.color} taken>
                {isOwner ? (
                  <button className="mini" onClick={() => setGiven(it, false)} aria-label="Вернуть в список"><span className="ib"><IconCross /></span><span className="lbl">Вернуть в список</span></button>
                ) : (
                  <span className="st tint c-mint">Подарено</span>
                )}
              </WishRow>
            ))}
          </ul>
        </details>
      )}

      <div className="fbtns" style={{ marginTop: 28 }}>
        {isOwner && <button className="btn ghost" onClick={() => setDialog('edit')} aria-label="Переименовать"><span className="ib"><IconEdit /></span><span className="lbl">Переименовать</span></button>}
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
