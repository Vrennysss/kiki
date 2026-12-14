import { fmtDayTitle, type DayItem, type SpanMark } from '../lib/month'
import { ageText } from '../lib/birthdays'
import { IconGift, IconPlus } from './Icons'
import { Mark } from './Mark'

interface Props {
  day: Date
  items: DayItem[]
  spans: SpanMark[]
  onOpenItem: (item: DayItem) => void
  onOpenSpan: (id: number) => void
  onOpenDay: (day: Date) => void
  onCreate: (day: Date) => void
}

/** Дела выбранного дня под месяцем на телефоне: в клетках места мало, поэтому подробности здесь. */
export function DayAgenda({ day, items, spans, onOpenItem, onOpenSpan, onOpenDay, onCreate }: Props) {
  const empty = items.length === 0 && spans.length === 0
  return (
    <section className="agenda glass" aria-label="Дела выбранного дня">
      <div className="ag-h">
        <h2>{fmtDayTitle(day)}</h2>
        <button className="mini" onClick={() => onOpenDay(day)}>
          По часам
        </button>
      </div>
      {empty && <p className="empty">В этот день пусто</p>}
      <ul className="ag-l">
        {spans.map((m) => (
          <li key={m.key}>
            <button className={`ag-i c-${m.color}`} onClick={() => onOpenSpan(m.id)}>
              <i className="ag-bar hatch" />
              <span className="ag-t">
                {m.label}
                <small>Несколько дней</small>
              </span>
            </button>
          </li>
        ))}
        {items.map((it) => (
          <li key={it.key}>
            <button className={`ag-i c-${it.color} ${it.kind}${it.done ? ' done' : ''}${it.jubilee ? ' jubilee' : ''}`} onClick={() => onOpenItem(it)}>
              <i className="ag-bar" />
              <span className="ag-time">{it.time ?? (it.kind === 'event' ? 'весь день' : it.kind === 'list' ? 'список' : it.kind === 'birthday' ? 'день рожд.' : 'задача')}</span>
              <span className="ag-t">
                {it.kind === 'birthday' ? <span className="bd-ico"><IconGift /></span> : <Mark name={it.icon} />}
                {it.label}
                {it.hit && <small>{it.hit.age === null ? 'день рождения' : `исполняется ${ageText(it.hit.age)}${it.jubilee ? ', юбилей!' : ''}`}</small>}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <button className="btn block ag-add" onClick={() => onCreate(day)}>
        <IconPlus />
        Добавить событие
      </button>
    </section>
  )
}
