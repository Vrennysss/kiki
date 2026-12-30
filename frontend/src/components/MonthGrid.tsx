import { DAY_NAMES } from '../lib/week'
import { isoLocal, plural } from '../lib/dates'
import { monthWeeks, sameDay, sameMonth, type DayItem, type SpanMark } from '../lib/month'
import { birthdayTitle, type BirthdayHit } from '../lib/birthdays'
import { useState } from 'react'
import { BirthdayTip } from './BirthdayTip'
import { CalendarItemTip } from './CalendarItemTip'
import { IconGift, IconPlus } from './Icons'
import { Mark } from './Mark'

const MAX_SHOWN = 3

interface Props {
  /** Любой день нужного месяца. */
  anchor: Date
  today: Date
  items: Map<string, DayItem[]>
  /** Растянутые на несколько дней события: штриховка на фоне клеток. */
  spans?: Map<string, SpanMark[]>
  onOpenSpan?: (id: number) => void
  /** Телефон: в клетках только точки, подробности под сеткой. */
  compact?: boolean
  selected?: Date
  onSelect?: (day: Date) => void
  onOpenDay: (day: Date) => void
  onCreate: (day: Date) => void
  onOpenItem: (item: DayItem) => void
}

/** Классическая сетка месяца: недели с понедельника, в клетке до трёх событий и «ещё N». */
export function MonthGrid({ anchor, today, items, spans, onOpenDay, onCreate, onOpenItem, onOpenSpan, compact, selected, onSelect }: Props) {
  const weeks = monthWeeks(anchor)
  const [tip, setTip] = useState<{ hit: BirthdayHit; rect: DOMRect; days: number } | null>(null)
  const [itemTip, setItemTip] = useState<{ item: DayItem; day: Date; rect: DOMRect } | null>(null)
  const showTip = (it: DayItem, day: Date, el: HTMLElement) => {
    if (!it.hit) return
    setItemTip(null)
    const t0 = new Date(today.getFullYear(), today.getMonth(), today.getDate())
    setTip({ hit: it.hit, rect: el.getBoundingClientRect(), days: Math.round((day.getTime() - t0.getTime()) / 86_400_000) })
  }
  const showItemTip = (item: DayItem, day: Date, el: HTMLElement) => {
    setTip(null)
    setItemTip({ item, day, rect: el.getBoundingClientRect() })
  }
  return (
    <div className={`month${compact ? ' compact' : ''}`}>
      <div className="mgrid" role="grid" aria-label="Календарь на месяц" style={{ ['--rows' as string]: weeks.length }}>
        {DAY_NAMES.map((d) => (
          <div key={d} className="mh" role="columnheader">
            {d}
          </div>
        ))}
        {weeks.flat().map((day, idx) => {
          const all = items.get(isoLocal(day)) ?? []
          // дни рождения показываются значками рядом с числом, остальное делами в клетке
          const bdays = all.filter((it) => it.kind === 'birthday')
          const list = all.filter((it) => it.kind !== 'birthday')
          const marks = spans?.get(isoLocal(day)) ?? []
          // подпись у первого дня события и у понедельника, чтобы не повторять её в каждой клетке
          const labels = marks.filter((m) => m.start || day.getDay() === 1 || day.getDate() === 1)
          const shown = list.slice(0, list.length > MAX_SHOWN ? MAX_SHOWN - 1 : MAX_SHOWN)
          const more = list.length - shown.length
          const weekend = day.getDay() === 0 || day.getDay() === 6
          const label = day.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' })
          return (
            <div
              key={day.getTime()}
              role="gridcell"
              className={`mc${sameMonth(day, anchor) ? '' : ' out'}${sameDay(day, today) ? ' today' : ''}${weekend ? ' we' : ''}${selected && sameDay(day, selected) ? ' sel' : ''}${marks.length ? ' has-sp' : ''}`}
              onClick={() => (compact && onSelect ? onSelect(day) : onOpenDay(day))}
            >
              {marks.map((m) => (
                <span key={m.key} className={`msp c-${m.color} l${m.lane}${m.start ? ' st' : ''}${m.end ? ' en' : ''}`} style={{ ['--col' as string]: idx % 7, ['--row' as string]: Math.floor(idx / 7) }} aria-hidden="true" />
              ))}
              <div className="mhead">
                <button className="md" aria-label={`${label}: ${list.length === 0 ? 'пусто' : plural(list.length, 'дело', 'дела', 'дел')}`} onClick={(e) => (e.stopPropagation(), compact && onSelect ? onSelect(day) : onOpenDay(day))}>
                  {day.getDate()}
                </button>
                {bdays.length > 0 && (
                  <span className="mbds">
                    {bdays.map((it) => (
                      <button key={it.key} className={`mbd${it.jubilee ? ' jubilee' : ''}`} aria-label={it.hit ? birthdayTitle(it.hit) : it.label} onMouseEnter={(e) => showTip(it, day, e.currentTarget)} onFocus={(e) => showTip(it, day, e.currentTarget)} onMouseLeave={() => setTip(null)} onBlur={() => setTip(null)} onClick={(e) => (e.stopPropagation(), onOpenItem(it))}>
                        <IconGift />
                      </button>
                    ))}
                  </span>
                )}
                {labels.slice(0, 2).map((m) => (
                  <button key={m.key} className={`mspl c-${m.color}`} title={`${m.label}: несколько дней`} onClick={(e) => (e.stopPropagation(), onOpenSpan?.(m.id))}>
                    {m.label}
                  </button>
                ))}
              </div>
              <button className="madd" aria-label={`Добавить событие на ${label}`} title="Добавить событие" onClick={(e) => (e.stopPropagation(), onCreate(day))}>
                <IconPlus />
              </button>
              {compact && list.length > 0 && (
                <span className="mdots" aria-hidden="true">
                  {list.slice(0, 4).map((it) => (
                    <i key={it.key} className={`dot c-${it.color}`} />
                  ))}
                  {list.length > 4 && <b>+</b>}
                </span>
              )}
              {!compact && shown.map((it) => (
                <button
                  key={it.key}
                  className={`mi tint c-${it.color} ${it.kind}${it.done ? ' done' : ''}${it.jubilee ? ' jubilee' : ''}`}
                  onMouseEnter={(e) => showItemTip(it, day, e.currentTarget)}
                  onFocus={(e) => showItemTip(it, day, e.currentTarget)}
                  onMouseLeave={() => setItemTip(null)}
                  onBlur={() => setItemTip(null)}
                  onClick={(e) => (e.stopPropagation(), setItemTip(null), onOpenItem(it))}
                >
                  {it.kind === 'birthday' ? <span className="bd-ico"><IconGift /></span> : <Mark name={it.icon} />}
                  {it.time && <span className="t">{it.time}</span>}
                  {it.label}
                </button>
              ))}
              {!compact && more > 0 && (
                <button className="mmore" onClick={(e) => (e.stopPropagation(), onOpenDay(day))}>
                  ещё {more}
                </button>
              )}
            </div>
          )
        })}
      </div>
      {tip && <BirthdayTip hit={tip.hit} anchor={tip.rect} days={tip.days} />}
      {itemTip && <CalendarItemTip item={itemTip.item} day={itemTip.day} anchor={itemTip.rect} />}
    </div>
  )
}

