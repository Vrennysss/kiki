import type { Calendar, SpaceColor } from '../api/types'
import { Mark } from './Mark'
import { DAY_NAMES, HOUR_PX, addDays, fmtTime, type Segment } from '../lib/week'

export interface AllDayItem {
  key: string
  kind: 'event' | 'list' | 'task' | 'birthday'
  jubilee?: boolean
  label: string
  color: SpaceColor
  icon?: string
  /** Первый и последний день недели, куда попадает элемент (0..6). */
  a: number
  b: number
  lane: number
  done?: boolean
  title?: string
  onClick: () => void
}

interface Props {
  /** Первый день сетки: понедельник недели или единственный день. */
  weekStart: Date
  /** Сколько дней показывать: 7 для недели, 1 для дня. */
  days?: number
  today: Date
  segments: Segment[]
  calendars: Calendar[]
  allDay: AllDayItem[]
  /** Первый и последний час сетки. */
  hours: [number, number]
  onCreate: (day: number, hour: number) => void
  onEdit: (id: number) => void
}

const pad = (n: number) => String(n).padStart(2, '0')

export function WeekGrid({ weekStart, days = 7, today, segments, calendars, allDay, hours, onCreate, onEdit }: Props) {
  const [h0, h1] = hours
  const rows = h1 - h0
  const todayIdx = Math.round((new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime() - weekStart.getTime()) / 86_400_000)
  const lanes = allDay.reduce((m, i) => Math.max(m, i.lane + 1), 0)
  const nowHour = today.getHours() + today.getMinutes() / 60

  return (
    <div className="cal">
      <div className={`calgrid${days === 1 ? ' one' : ''}`}>
        <div />
        {Array.from({ length: days }, (_, i) => DAY_NAMES[(weekStart.getDay() + 6 + i) % 7]).map((d, i) => (
          <div key={i} className={`dayh${i === todayIdx ? ' today' : ''}`}>
            {d}
            <b>{addDays(weekStart, i).getDate()}</b>
          </div>
        ))}

        {allDay.length > 0 && (
          <div className={`allday${days === 1 ? ' one' : ''}`} style={{ gridColumn: '1 / -1', gridTemplateRows: `repeat(${lanes}, auto)` }}>
            <span className="adl" style={{ gridRow: 1 }}>Сроки</span>
            {allDay.map((it) => (
              <button
                key={it.key}
                className={`ad ${it.kind}${it.done ? ' done' : ''}${it.jubilee ? ' jubilee' : ''} c-${it.color}`}
                style={{ gridColumn: `${it.a + 2} / ${it.b + 3}`, gridRow: it.lane + 1 }}
                title={it.title}
                onClick={it.onClick}
              >
                <Mark name={it.icon} />
                {it.label}
              </button>
            ))}
          </div>
        )}

        <div className="hours" style={{ height: rows * HOUR_PX }}>
          {Array.from({ length: rows }, (_, i) => (
            <span key={i} style={{ top: i * HOUR_PX }}>
              {i === 0 ? '' : `${pad(h0 + i)}:00`}
            </span>
          ))}
        </div>
        {Array.from({ length: days }, (_, day) => (
          <div
            key={day}
            className="col"
            style={{ height: rows * HOUR_PX }}
            onClick={(e) => {
              if (e.target !== e.currentTarget) return
              const y = e.clientY - e.currentTarget.getBoundingClientRect().top
              onCreate(day, Math.min(h1 - 1, h0 + Math.floor(y / HOUR_PX)))
            }}
          >
            {day === todayIdx && nowHour >= h0 && nowHour <= h1 && <div className="now" style={{ top: (nowHour - h0) * HOUR_PX }} />}
            {segments
              .filter((s) => s.day === day)
              .map((s) => {
                const cal = calendars.find((c) => c.id === s.ev.calendar_id)
                const top = (Math.max(s.start, h0) - h0) * HOUR_PX + 2
                const height = Math.max((Math.min(s.end, h1) - Math.max(s.start, h0)) * HOUR_PX - 4, 22)
                return (
                  <button
                    key={`${s.ev.id}-${day}`}
                    className={`ev tint c-${cal?.color ?? 'lilac'}${s.cols > 1 ? ' evc' : ''}`}
                    style={{ top, height, left: `calc(${(s.col / s.cols) * 100}% + 4px)`, width: `calc(${100 / s.cols}% - 8px)` }}
                    title={`${s.ev.title}. ${cal?.name ?? ''}`}
                    onClick={() => onEdit(s.ev.id)}
                  >
                    <b>
                      <Mark name={cal?.icon} />
                      {s.ev.title}
                    </b>
                    {s.ev.created_by_name}
                    <small>
                      {fmtTime(new Date(s.ev.starts_at))}–{fmtTime(new Date(s.ev.ends_at))}
                    </small>
                  </button>
                )
              })}
          </div>
        ))}
      </div>
    </div>
  )
}
