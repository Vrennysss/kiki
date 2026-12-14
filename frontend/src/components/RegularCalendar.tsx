import { useEffect, useMemo, useRef, useState } from 'react'
import type { Task } from '../api/types'
import { isoLocal, parseIso, plural } from '../lib/dates'
import { addMonths, fmtDayTitle, fmtMonthTitle, monthWeeks, startOfMonth } from '../lib/month'
import { WEEKDAYS, occursOn } from '../lib/repeat'
import { ruleColor, ruleEnded, rulesOn } from '../lib/regular'
import { IconBack, IconCross, IconForward } from './Icons'
import { Check } from './RegularCheck'

const isDoneToday = (t: Task, today: string) => t.occurrence === today && t.done
const count = (n: number) => (n ? plural(n, 'повтор', 'повтора', 'повторов') : 'нет повторов')

/**
 * Компактный месяц регулярных задач: в клетке цветные точки правил и число повторов, сегодня подсвечен.
 * Клик по дню — его повторы под календарём; отмечать можно только сегодняшние, прошлые и будущие дни только для просмотра.
 * Чипы над сеткой прячут и показывают правила, `highlight` подсвечивает дни одного правила.
 */
export function RegularCalendar({ tasks, today, canEdit, onToggle, hidden, onHide, highlight, onHighlight }: {
  tasks: Task[]
  today: string
  canEdit: boolean
  onToggle: (task: Task) => void
  hidden: ReadonlySet<number>
  onHide: (id: number) => void
  highlight: number | null
  onHighlight: (id: number | null) => void
}) {
  const rules = useMemo(() => tasks.filter((t) => t.repeat && t.date), [tasks])
  const visible = useMemo(() => rules.filter((t) => !hidden.has(t.id)), [rules, hidden])
  const [month, setMonth] = useState(() => startOfMonth(parseIso(today)))
  const [sel, setSel] = useState(today)
  const [just, setJust] = useState<number | null>(null)
  const timer = useRef<number>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const weeks = useMemo(() => monthWeeks(month), [month])
  const hl = rules.find((t) => t.id === highlight) ?? null
  const dayRules = rulesOn(visible, sel)

  function pick(iso: string) {
    setSel(iso)
    const d = parseIso(iso)
    if (d.getMonth() !== month.getMonth() || d.getFullYear() !== month.getFullYear()) setMonth(startOfMonth(d))
  }

  function toggle(t: Task) {
    if (!isDoneToday(t, today)) {
      setJust(t.id)
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setJust((j) => (j === t.id ? null : j)), 900)
    }
    onToggle(t)
  }

  return (
    <section className="rc-card glass" aria-label="Календарь повторов">
      <div className="rc-head">
        <div className="rc-nav">
          <button className="rc-ib" onClick={() => setMonth((m) => addMonths(m, -1))} aria-label="Предыдущий месяц"><IconBack /></button>
          <b aria-live="polite">{fmtMonthTitle(month)}</b>
          <button className="rc-ib" onClick={() => setMonth((m) => addMonths(m, 1))} aria-label="Следующий месяц"><IconForward /></button>
        </div>
        <button className="mini" onClick={() => { setMonth(startOfMonth(parseIso(today))); setSel(today) }}>Сегодня</button>
      </div>

      {rules.length > 0 && (
        <div className="rc-chips" role="group" aria-label="Показывать правила">
          {rules.map((t) => (
            <button key={t.id} className={`rc-chip c-${ruleColor(t.id)}${ruleEnded(t, today) ? ' ended' : ''}`} aria-pressed={!hidden.has(t.id)} title={t.title} onClick={() => onHide(t.id)}>
              <i className="rc-dot" />
              <span>{t.title}</span>
            </button>
          ))}
        </div>
      )}

      {hl && (
        <div className={`rc-hl c-${ruleColor(hl.id)}`}>
          <i className="rc-dot" />
          <span>Дни правила «{hl.title}»</span>
          <button className="rc-ib" onClick={() => onHighlight(null)} aria-label="Снять подсветку"><IconCross /></button>
        </div>
      )}

      <div className="rc-wd" aria-hidden="true">{WEEKDAYS.map((w) => <span key={w}>{w}</span>)}</div>
      <div className={`rc-grid${hl ? ' hl' : ''}`} style={hl ? { ['--hc' as string]: `var(--${ruleColor(hl.id)})` } : undefined}>
        {weeks.flat().map((d) => {
          const iso = isoLocal(d)
          const on = rulesOn(visible, iso)
          const cls = [
            'rc-day',
            d.getMonth() !== month.getMonth() && 'out',
            iso === today && 'today',
            iso === sel && 'sel',
            iso < today && 'past',
            hl && occursOn(hl.repeat!, hl.date!, iso) && 'hit',
          ].filter(Boolean).join(' ')
          return (
            <button key={iso} className={cls} onClick={() => pick(iso)} aria-pressed={iso === sel} aria-current={iso === today ? 'date' : undefined} aria-label={`${fmtDayTitle(d)}: ${count(on.length)}`}>
              <span className="n">{d.getDate()}</span>
              {on.length > 1 && <span className="cnt">{on.length}</span>}
              <span className="dots">{on.slice(0, 4).map((t) => <i key={t.id} className={`c-${ruleColor(t.id)}`} />)}</span>
            </button>
          )
        })}
      </div>

      <div className="rc-agenda" key={sel}>
        <h3>
          {sel === today ? 'Сегодня' : fmtDayTitle(parseIso(sel))}
          <small>{sel === today ? `${fmtDayTitle(parseIso(sel)).toLowerCase()} · ` : ''}{count(dayRules.length)}</small>
        </h3>
        {dayRules.length === 0 && <p className="rc-none">В этот день повторов нет — можно выдохнуть.</p>}
        {dayRules.map((t) => {
          const now = sel === today
          const done = now && isDoneToday(t, today)
          const state = now ? (done ? 'сделано' : 'отметить') : sel < today ? 'прошло' : 'запланировано'
          return (
            <button
              key={t.id}
              className={`rc-occ c-${ruleColor(t.id)}${now && just === t.id ? ' pop' : ''}`}
              aria-pressed={done}
              disabled={!now || !canEdit}
              title={now ? undefined : 'Отмечать можно только сегодняшний повтор'}
              aria-label={now ? `${done ? 'Вернуть в работу' : 'Отметить выполнение'}: ${t.title}` : `${t.title}: ${state}`}
              onClick={() => toggle(t)}
            >
              <span className="chk"><Check /></span>
              <span className="t">{t.title}</span>
              <span className="st">{state}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
