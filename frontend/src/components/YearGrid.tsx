import type { Calendar } from '../api/types'
import { DAY_NAMES } from '../lib/week'
import { isoLocal } from '../lib/dates'
import { density, monthName, monthWeeks, sameDay, sameMonth, type DaySummary } from '../lib/month'
import { CalMarker } from './CalMarker'
import { Mark } from './Mark'

const MAX_MARKS = 2

interface Props {
  year: number
  today: Date
  summary: Record<string, DaySummary>
  /** Мои календари: по ним рисуются значки в клетках дней. */
  calendars: Calendar[]
  onOpenDay: (day: Date) => void
  onOpenMonth: (month: Date) => void
}

/** Год целиком: двенадцать компактных мини-месяцев; в клетке дня значки календарей, в которых есть события. */
export function YearGrid({ year, today, summary, calendars, onOpenDay, onOpenMonth }: Props) {
  const byId = new Map(calendars.map((c) => [c.id, c]))
  return (
    <>
      <div className="year">
        {Array.from({ length: 12 }, (_, m) => {
          const month = new Date(year, m, 1)
          return (
            <div key={m} className="ym">
              <button className="yt" onClick={() => onOpenMonth(month)}>
                {monthName(month)}
              </button>
              <div className="yg">
                {DAY_NAMES.map((d) => (
                  <span key={d} className="yh">
                    {d}
                  </span>
                ))}
                {monthWeeks(month)
                  .flat()
                  .map((day) => {
                    if (!sameMonth(day, month)) return <span key={day.getTime()} className="yd out" aria-hidden="true" />
                    const s = summary[isoLocal(day)]
                    const level = density(s)
                    const cals = (s?.calendars ?? []).map((id) => byId.get(id)).filter((c): c is Calendar => !!c)
                    const text = s ? [s.events ? `событий: ${s.events}` : '', s.deadlines ? `сроков: ${s.deadlines}` : ''].filter(Boolean).join(', ') : 'ничего нет'
                    const label = `${day.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}: ${text}`
                    return (
                      <button
                        key={day.getTime()}
                        className={`yd${level ? ` l${level}` : ''}${sameDay(day, today) ? ' today' : ''}${s?.deadlines ? ' has-d' : ''}`}
                        title={label}
                        aria-label={label}
                        onClick={() => onOpenDay(day)}
                      >
                        <span className="n">{day.getDate()}</span>
                        {cals.length > 0 && (
                          <span className="ymk">
                            {cals.slice(0, MAX_MARKS).map((c) => (c.icon ? <Mark key={c.id} name={c.icon} color={c.color} /> : <span key={c.id} className={`ymk-c c-${c.color}`}><CalMarker color={c.color} size={8} /></span>))}
                            {cals.length > MAX_MARKS && <b>+{cals.length - MAX_MARKS}</b>}
                          </span>
                        )}
                      </button>
                    )
                  })}
              </div>
            </div>
          )
        })}
      </div>
      <div className="ylegend">
        <span>Меньше</span>
        <i style={{ background: 'color-mix(in srgb, var(--lilac) 30%, transparent)' }} />
        <i style={{ background: 'color-mix(in srgb, var(--lilac) 58%, transparent)' }} />
        <i style={{ background: 'var(--lilac)' }} />
        <span>больше дел в день. Значки показывают календари, в которых есть события, точка сверху справа означает срок списка или задачи.</span>
      </div>
    </>
  )
}
