import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { errText } from '../api/client'
import type { Task } from '../api/types'
import { fmtD, isoLocal } from '../lib/dates'
import { WEEKDAYS, WEEKDAYS_LONG, repeatError, repeatText, upcoming, type Repeat, type RepeatKind } from '../lib/repeat'
import { Dialog } from './Dialog'
import { Seg, Switch } from './controls'

interface Props {
  open: boolean
  onClose: () => void
  task: Task | null
  /** rule null снимает повтор. start это день начала. */
  onSave: (rule: Repeat | null, start: string) => Promise<boolean | void> | boolean | void
}

type Mode = 'none' | RepeatKind

const EVERY = [2, 3, 7, 14, 30]

/** Повтор задачи: по дням недели, по числам месяца или каждые N дней. */
export function RepeatDialog({ open, onClose, task, onSave }: Props) {
  const [mode, setMode] = useState<Mode>('none')
  const [weekdays, setWeekdays] = useState<number[]>([])
  const [monthDays, setMonthDays] = useState<number[]>([])
  const [every, setEvery] = useState(2)
  const [start, setStart] = useState(isoLocal())
  const [untilOn, setUntilOn] = useState(false)
  const [until, setUntil] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open || !task) return
    const r = task.repeat
    setMode(r?.type ?? 'none')
    setWeekdays(r?.type === 'weekly' ? r.days : [])
    setMonthDays(r?.type === 'monthly' ? r.days : [])
    setEvery(r?.type === 'interval' ? r.every : 2)
    setStart(task.date ?? isoLocal())
    setUntilOn(Boolean(r?.until))
    setUntil(r?.until ?? '')
    setError('')
  }, [open, task])

  const rule: Repeat | null = useMemo(() => {
    if (mode === 'none') return null
    return {
      type: mode,
      days: mode === 'weekly' ? weekdays : mode === 'monthly' ? monthDays : [],
      every: mode === 'interval' ? every : 1,
      until: untilOn && until ? until : null,
    }
  }, [mode, weekdays, monthDays, every, untilOn, until])

  const problem = rule ? repeatError(rule, start) : ''
  const today = isoLocal()
  const next = rule && !problem ? upcoming(rule, start, today > start ? today : start, 4) : []

  const toggle = (list: number[], set: (v: number[]) => void, n: number) => set(list.includes(n) ? list.filter((x) => x !== n) : [...list, n])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (problem) return setError(problem)
    setError('')
    setBusy(true)
    try {
      const ok = await onSave(rule, start)
      if (ok !== false) onClose()
    } catch (err) {
      setError(errText(err))
    } finally {
      setBusy(false)
    }
  }

  const options: [Mode, string][] = [
    ['none', 'Не повторять'],
    ['weekly', 'По дням недели'],
    ['monthly', 'По числам месяца'],
    ['interval', 'Каждые N дней'],
  ]

  return (
    <Dialog open={open} onClose={onClose} title="Повтор задачи">
      <form onSubmit={submit}>
        <h2>Повтор задачи</h2>
        {task && <p className="sub">{task.title}</p>}
        <div style={{ marginTop: 16 }}>
          <Seg value={mode} options={options} onChange={setMode} label="Как повторять" />
        </div>

        {mode === 'weekly' && (
          <div className="fld">
            Дни недели
            <div className="rep-week" role="group" aria-label="Дни недели">
              {WEEKDAYS.map((d, i) => (
                <button key={d} type="button" className={`rep-d${weekdays.includes(i) ? ' on' : ''}`} aria-pressed={weekdays.includes(i)} aria-label={WEEKDAYS_LONG[i]} onClick={() => toggle(weekdays, setWeekdays, i)}>
                  {d}
                </button>
              ))}
            </div>
            <div className="pick">
              <button type="button" className="mini" onClick={() => setWeekdays([0, 1, 2, 3, 4])}>Будни</button>
              <button type="button" className="mini" onClick={() => setWeekdays([5, 6])}>Выходные</button>
              <button type="button" className="mini" onClick={() => setWeekdays([0, 1, 2, 3, 4, 5, 6])}>Каждый день</button>
            </div>
          </div>
        )}

        {mode === 'monthly' && (
          <div className="fld">
            Числа месяца
            <div className="rep-month" role="group" aria-label="Числа месяца">
              {Array.from({ length: 31 }, (_, i) => i + 1).map((n) => (
                <button key={n} type="button" className={`rep-d${monthDays.includes(n) ? ' on' : ''}`} aria-pressed={monthDays.includes(n)} onClick={() => toggle(monthDays, setMonthDays, n)}>
                  {n}
                </button>
              ))}
            </div>
            <div className="pick">
              <button type="button" className={`mini${monthDays.includes(-1) ? ' go' : ''}`} aria-pressed={monthDays.includes(-1)} onClick={() => toggle(monthDays, setMonthDays, -1)}>
                Последний день месяца
              </button>
            </div>
            <span className="hint">Если числа нет в месяце (31 в апреле), задача выпадет на последний день.</span>
          </div>
        )}

        {mode === 'interval' && (
          <div className="fld">
            Каждые сколько дней
            <div className="rep-every">
              <button type="button" className="mini" aria-label="Меньше" onClick={() => setEvery((v) => Math.max(1, v - 1))}>−</button>
              <input type="number" inputMode="numeric" min={1} max={365} value={every} aria-label="Число дней" onChange={(e) => setEvery(Number(e.target.value))} />
              <button type="button" className="mini" aria-label="Больше" onClick={() => setEvery((v) => Math.min(365, v + 1))}>+</button>
              <span>дн.</span>
            </div>
            <div className="pick">
              {EVERY.map((n) => (
                <button key={n} type="button" className={`mini${every === n ? ' go' : ''}`} onClick={() => setEvery(n)}>{n}</button>
              ))}
            </div>
          </div>
        )}

        {mode !== 'none' && (
          <>
            <label className="fld">
              {mode === 'interval' ? 'Первый раз (от него считаются дни)' : 'Начиная с'}
              <input type="date" value={start} onChange={(e) => setStart(e.target.value)} required />
            </label>
            <div className="trow" style={{ marginTop: 14 }}>
              <div>Закончить повтор</div>
              <Switch
                checked={untilOn}
                onChange={(on) => {
                  setUntilOn(on)
                  if (on && !until) setUntil(start)
                }}
                label="Закончить повтор"
              />
            </div>
            {untilOn && (
              <label className="fld">
                Последний день
                <input type="date" value={until} min={start} onChange={(e) => setUntil(e.target.value)} required />
              </label>
            )}
            <div className="rep-prev" aria-live="polite">
              {problem ? (
                <span className="bad">{problem}</span>
              ) : (
                <>
                  <b>{rule && repeatText(rule)}</b>
                  {next.length > 0 && <small>Ближайшие: {next.map(fmtD).join(', ')}</small>}
                </>
              )}
            </div>
          </>
        )}
        {mode === 'none' && task?.repeat && <p className="hint-text">Повтор будет снят: задача станет обычной, со сроком {task.date ? fmtD(task.date) : 'без даты'}.</p>}

        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="fbtns">
          <button className="btn" disabled={busy || (mode !== 'none' && Boolean(problem))}>Сохранить</button>
          <button type="button" className="btn ghost" onClick={onClose}>Отмена</button>
        </div>
      </form>
    </Dialog>
  )
}
