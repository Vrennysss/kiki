import type { TaskList } from '../api/types'
import { coverSrc } from '../lib/appearance'
import { plural, schedText } from '../lib/dates'
import { useUi } from '../store/ui'
import { IconCalendar, IconEdit, IconLock, IconUsers } from './Icons'
import { Mark } from './Mark'
import { MemberAvatar } from './Person'
import { TransitionLink } from './TransitionLink'

const MAX_LED_SEGS = 12

function ledProgress(done: number, total: number): { count: number; filled: number } {
  const safeTotal = Math.max(0, total)
  if (safeTotal === 0) return { count: 0, filled: 0 }
  const count = Math.min(safeTotal, MAX_LED_SEGS)
  if (done <= 0) return { count, filled: 0 }
  if (done >= safeTotal) return { count, filled: count }
  if (safeTotal <= MAX_LED_SEGS) return { count, filled: done }
  const scaled = Math.round((done / safeTotal) * count)
  return { count, filled: Math.max(1, Math.min(count - 1, scaled)) }
}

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
 * Плитка списка задач в стиле «Спокойный космос»: матовая поверхность, минималистичное созвездие
 * и пиксельная сегментная LED-шкала прогресса.
 */
export function ListTile({ list: l, preview, leaving, onEdit }: Props) {
  const theme = useUi((s) => s.theme)
  const open = l.total - l.done
  const sched = schedText(l.sched)
  const owner = l.members.find((m) => m.user_id === l.owner_id)
  const shared = l.members.length > 1
  const cover = l.cover
  const cls = ['tile', 'tint', `c-${l.color}`, 'nopat', cover ? 'cv cv-bg' : '', preview ? 'pv' : ''].filter(Boolean).join(' ')
  const { count: segCount, filled } = ledProgress(l.done, l.total)

  const img = cover ? (
    <img
      src={coverSrc(cover, theme)}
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
      <span
        className="list-led"
        style={segCount > 0 ? { gridTemplateColumns: `repeat(${segCount}, minmax(0, 1fr))` } : undefined}
        aria-label={`${plural(l.done, 'задача выполнена', 'задачи выполнено', 'задач выполнено')} из ${l.total}`}
      >
        {Array.from({ length: segCount }, (_, k) => <i key={k} className={k < filled ? 'list-led-seg on' : 'list-led-seg'} />)}
      </span>
      {shared && (
        <span className="stack">
          {l.members.map((m) => <MemberAvatar key={m.user_id} m={m} size={26} />)}
        </span>
      )}
    </>
  )

  const body = cover ? <><div className="cvr cvr-bg">{img}</div>{head}{rest}</> : <>{head}{rest}</>

  const wrapCls = `tw${l.tile_size ? ` sz-${l.tile_size}` : ''}${leaving ? ' leaving' : ''}`
  if (preview) return <div className={wrapCls}><div className={cls}>{body}</div></div>
  return (
    <div className={wrapCls} data-tid={l.id} inert={leaving || undefined}>
      <TransitionLink to={`/lists/${l.id}`} className={cls}>{body}</TransitionLink>
      {onEdit && (
        <button type="button" className="tile-edit" onClick={onEdit} aria-label={`Оформить список «${l.name}»`} title="Оформление">
          <IconEdit />
        </button>
      )}
    </div>
  )
}
