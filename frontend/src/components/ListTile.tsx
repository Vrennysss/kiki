import type { CSSProperties } from 'react'
import type { TaskList } from '../api/types'
import { coverSrc, patternVars } from '../lib/appearance'
import { plural, schedText } from '../lib/dates'
import { IconCalendar, IconEdit, IconLock, IconUsers } from './Icons'
import { Mark } from './Mark'
import { MemberAvatar } from './Person'
import { TransitionLink } from './TransitionLink'

const SHAPES = ['38px 30px 42px 32px', '30px 42px 32px 38px', '42px 32px 36px 30px', '32px 38px 30px 42px']

interface Props {
  list: TaskList
  index?: number
  /** Показ в диалоге оформления: не ссылка, без кнопки и без анимации. */
  preview?: boolean
  /** Плитка выпадает из фильтра: тает, а потом исчезает. */
  leaving?: boolean
  /** Есть только у владельца. */
  onEdit?: () => void
}

/**
 * Плитка списка: цвет, необязательный узор фоном и необязательная обложка в одной из трёх раскладок.
 * Поверх картинки текст всегда лежит на однотонной плитке или на стеклянной подложке, а не на самом снимке.
 */
export function ListTile({ list: l, index = 0, preview, leaving, onEdit }: Props) {
  const open = l.total - l.done
  const sched = schedText(l.sched)
  const owner = l.members.find((m) => m.user_id === l.owner_id)
  const shared = l.members.length > 1
  const cover = l.cover
  const layout = cover?.layout
  const style: CSSProperties = { borderRadius: SHAPES[index % 4], ...(l.pattern ? patternVars(l.pattern, l.pattern_level) : {}) }
  const cls = ['tile', 'tint', `c-${l.color}`, l.pattern ? '' : 'nopat', cover ? `cv cv-${layout}` : '', preview ? 'pv' : ''].filter(Boolean).join(' ')

  const img = cover ? (
    <img
      src={coverSrc(cover)}
      alt=""
      draggable={false}
      style={{ objectPosition: `${cover.x}% ${cover.y}%`, transform: `scale(${cover.zoom})`, transformOrigin: `${cover.x}% ${cover.y}%` }}
    />
  ) : null

  const head = (
    <>
      <h2><Mark name={l.icon} color={l.color} className="mrk-t" />{l.name}</h2>
      <small>
        {l.total === 0 ? (l.repeating > 0 ? `Повторяющихся: ${l.repeating}` : 'Задач пока нет') : open === 0 ? 'Всё сделано' : `Осталось ${open} из ${plural(l.total, 'задачи', 'задач', 'задач')}`}.
        {!l.is_owner && owner ? ` Список ${owner.display_name}.` : ''}
      </small>
    </>
  )
  const rest = (
    <>
      <div className="chips">
        <span className="chip">{shared ? <IconUsers /> : <IconLock />}{shared ? 'Общий' : 'Личный'}</span>
        {l.my_role === 'view' && <span className="chip">Только просмотр</span>}
        {sched && <span className="chip"><IconCalendar />{sched}</span>}
      </div>
      <span className="pebbles" aria-label={`${plural(l.done, 'задача выполнена', 'задачи выполнено', 'задач выполнено')} из ${l.total}`}>
        {Array.from({ length: Math.min(l.total, 24) }, (_, k) => <i key={k} className={k < l.done ? 'd' : ''} />)}
      </span>
      {shared && (
        <span className="stack">
          {l.members.map((m) => <MemberAvatar key={m.user_id} m={m} size={26} />)}
        </span>
      )}
    </>
  )

  let body
  if (cover && layout === 'hdr') body = <><div className="cvr cvr-hdr">{img}</div>{head}{rest}</>
  else if (cover && layout === 'mark') body = <><div className="hrow"><div className="cvr cvr-mark">{img}</div><div>{head}</div></div>{rest}</>
  else if (cover) body = <><div className="cvr cvr-bg">{img}</div><div className="scrim" /><div className="pane">{head}{rest}</div></>
  else body = <>{head}{rest}</>

  const wrapCls = `tw${l.tile_size ? ` sz-${l.tile_size}` : ''}${leaving ? ' leaving' : ''}`
  if (preview) return <div className={wrapCls}><div className={cls} style={style}>{body}</div></div>
  return (
    <div className={wrapCls} data-tid={l.id} inert={leaving || undefined}>
      <TransitionLink to={`/lists/${l.id}`} className={cls} style={style}>{body}</TransitionLink>
      {onEdit && (
        <button type="button" className="tile-edit" onClick={onEdit} aria-label={`Оформить список «${l.name}»`} title="Оформление">
          <IconEdit />
        </button>
      )}
    </div>
  )
}
