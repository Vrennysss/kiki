import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { TransitionLink } from '../components/TransitionLink'

import { api, errText } from '../api/client'
import type { Wishlist } from '../api/types'
import { AppearanceDialog } from '../components/AppearanceDialog'
import { IconCheck, IconCross, IconEdit, IconLink, IconLock, IconPlus, IconUsers } from '../components/Icons'
import { Mark } from '../components/Mark'
import { MemberAvatar } from '../components/Person'
import { WishlistFormDialog } from '../components/WishlistFormDialog'
import { SHAPES } from '../components/WishRow'
import { kDenied, kReact } from '../kiki/runtime'
import { COVER_KEYS, coverSrc, patternVars } from '../lib/appearance'
import { plural } from '../lib/dates'
import { useUi } from '../store/ui'
import { useWishlists } from '../store/wishlists'

const LED_SEGS = 12

interface WishlistTileProps {
  wishlist: Wishlist
  index?: number
  kind?: 'own' | 'other'
  preview?: boolean
  onEdit?: () => void
}

export function WishlistTile({ wishlist: w, index = 0, kind = 'own', preview, onEdit }: WishlistTileProps) {
  const theme = useUi((s) => s.theme)
  const cover = w.cover
  const layout = cover?.layout
  const shapeIdx = (index + (kind === 'other' ? 2 : 0)) % 4
  const style: CSSProperties = { borderRadius: SHAPES[shapeIdx], ...(w.pattern ? patternVars(w.pattern, w.pattern_level) : {}) }
  const cls = ['tile', 'tint', `c-${w.color}`, w.pattern ? '' : 'nopat', cover ? `cv cv-${layout}` : '', preview ? 'pv' : ''].filter(Boolean).join(' ')

  const img = cover ? (
    <img
      src={coverSrc(cover, theme)}
      alt=""
      draggable={false}
      style={{ objectPosition: `${cover.x}% ${cover.y}%`, transform: `scale(${cover.zoom})`, transformOrigin: `${cover.x}% ${cover.y}%` }}
    />
  ) : null

  const owner = w.members.find((m) => m.user_id === w.owner_id)
  const accepted = w.members.filter((m) => m.status === 'ok' && m.user_id !== w.owner_id)
  const free = w.free ?? 0
  const taken = Math.max(0, w.total - free)
  const lit = w.total > 0 ? Math.min(LED_SEGS, Math.round((taken / w.total) * LED_SEGS)) : 0

  const head = (
    <>
      <h2><Mark name={w.icon} color={w.color} className="mrk-t" />{w.name}</h2>
      <small>
        {kind === 'own' ? (
          <>
            {w.note ? `${w.note}. ` : ''}
            {w.total === 0 ? 'Желаний пока нет' : plural(w.total, 'желание', 'желания', 'желаний')}.
          </>
        ) : (
          <>
            {w.note ? `${w.note}. ` : ''}Список {owner?.display_name}.
          </>
        )}
      </small>
    </>
  )

  const rest = kind === 'own' ? (
    <>
      <div className="chips">
        {w.link ? (
          <span className="chip"><IconLink />По ссылке</span>
        ) : w.members.length > 1 ? (
          <span className="chip"><IconUsers />Близкие</span>
        ) : (
          <span className="chip"><IconLock />Только я</span>
        )}
      </div>
      {accepted.length > 0 && (
        <span className="stack">
          {accepted.map((m) => <MemberAvatar key={m.user_id} m={m} size={26} />)}
        </span>
      )}
    </>
  ) : (
    <>
      <div className="chips">
        <span className="chip">
          {w.total === 0 ? 'Пока пусто' : free ? plural(free, 'свободный подарок', 'свободных подарка', 'свободных подарков') : 'Всё выбрано'}
        </span>
      </div>
      {w.total > 0 && (
        <div className="list-led wl-tile-led" aria-label={`Выбрано ${taken} из ${w.total}`}>
          {Array.from({ length: LED_SEGS }, (_, k) => (
            <span key={k} className={`list-led-seg${k < lit ? ' on' : ''}`} />
          ))}
        </div>
      )}
      {owner && <span className="stack"><MemberAvatar m={owner} size={26} /></span>}
    </>
  )

  let body
  if (cover && layout === 'hdr') body = <><div className="cvr cvr-hdr">{img}</div>{head}{rest}</>
  else if (cover && layout === 'mark') body = <><div className="hrow"><div className="cvr cvr-mark">{img}</div><div>{head}</div></div>{rest}</>
  else if (cover) body = <><div className="cvr cvr-bg">{img}</div>{head}{rest}</>
  else body = <>{head}{rest}</>

  const wrapCls = `tw${w.tile_size ? ` sz-${w.tile_size}` : ''}`
  if (preview) return <div className={wrapCls}><div className={cls} style={style}>{body}</div></div>
  return (
    <div className={wrapCls} data-tid={w.id}>
      <TransitionLink to={`/wishlists/${w.id}`} className={cls} style={style}>{body}</TransitionLink>
      {onEdit && (
        <button type="button" className="tile-edit" onClick={onEdit} aria-label={`Оформить вишлист «${w.name}»`} title="Оформление">
          <IconEdit />
        </button>
      )}
    </div>
  )
}

export function Wishlists() {
  const { wishlists, loaded, load, upsert, remove } = useWishlists()
  const toast = useUi((s) => s.toast)
  const [creating, setCreating] = useState(false)
  const [styling, setStyling] = useState<Wishlist | null>(null)
  const announced = useRef(false)

  useEffect(() => {
    void load()
  }, [load])

  const invites = wishlists.filter((w) => w.my_status === 'pending')
  const own = wishlists.filter((w) => w.is_owner)
  const others = wishlists.filter((w) => !w.is_owner && w.my_status === 'ok')

  useEffect(() => {
    if (invites.length > 0 && !announced.current) {
      announced.current = true
      const t = setTimeout(() => kReact('invite'), 350)
      return () => clearTimeout(t)
    }
  }, [invites.length])

  async function respond(w: Wishlist, accept: boolean) {
    try {
      const { data } = await api.post<Wishlist | undefined>(`/wishlists/${w.id}/respond/`, { accept })
      if (accept && data) {
        upsert(data)
        kReact('cheer')
        toast(`Вишлист «${w.name}» теперь у вас`)
      } else {
        remove(w.id)
        kReact('shy')
        toast('Приглашение отклонено')
      }
    } catch (e) {
      toast(errText(e))
      kDenied()
    }
  }

  return (
    <section className="wl-page">
      <div className="whead wl-head">
        <div>
          <h1>Вишлисты</h1>
          <p className="sub">Списки желаний для семьи и друзей. Выбранное скрыто от автора.</p>
        </div>
        {loaded && (
          <button type="button" className="btn" onClick={() => setCreating(true)}>
            <IconPlus />
            <span>Новый вишлист</span>
          </button>
        )}
      </div>

      {invites.map((w) => {
        const owner = w.members.find((m) => m.user_id === w.owner_id)
        return (
          <div key={w.id} className={`inv tint c-${w.color}`}>
            <div>
              <b>{owner?.display_name ?? 'Кто-то'} делится вишлистом «{w.name}»</b>
              <br />
              <span className="inv-sub">Если согласитесь, увидите желания и сможете выбрать подарок. Автор не узнает, что именно.</span>
            </div>
            <div className="bt">
              <button className="mini go" onClick={() => respond(w, true)} aria-label="Принять"><span className="ib"><IconCheck /></span><span className="lbl">Принять</span></button>
              <button className="mini" onClick={() => respond(w, false)} aria-label="Отклонить"><span className="ib"><IconCross /></span><span className="lbl">Отклонить</span></button>
            </div>
          </div>
        )
      })}

      <div className="sec-h wl-sec-h">
        <h2>Мои желания</h2>
        <span className="wl-sec-cnt">{own.length}</span>
      </div>
      <div className="tiles">
        {own.map((w, i) => (
          <WishlistTile key={w.id} wishlist={w} index={i} kind="own" onEdit={() => setStyling(w)} />
        ))}
        {loaded && <button className="newtile" onClick={() => setCreating(true)}>Новый вишлист</button>}
      </div>

      {others.length > 0 && (
        <>
          <div className="sec-h wl-sec-h">
            <h2>Идеи для подарков</h2>
            <span className="wl-sec-cnt">{others.length}</span>
          </div>
          <div className="tiles">
            {others.map((w, i) => (
              <WishlistTile key={w.id} wishlist={w} index={i} kind="other" />
            ))}
          </div>
        </>
      )}

      {loaded && wishlists.length === 0 && <p className="empty">Здесь пока пусто. Создайте первый вишлист: например, «День рождения».</p>}

      <AppearanceDialog
        open={styling !== null}
        onClose={() => setStyling(null)}
        list={styling}
        baseUrl="/wishlists"
        title="Оформление вишлиста"
        coverKeys={COVER_KEYS}
        bgOnly={false}
        onUpdated={(updated) => upsert(updated)}
        renderPreview={(w) => <WishlistTile wishlist={w} preview />}
      />
      <WishlistFormDialog open={creating} onClose={() => setCreating(false)} mode="create" onDone={() => kReact('gift')} />
    </section>
  )
}
