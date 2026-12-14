import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { api, errText } from '../api/client'
import type { Task } from '../api/types'
import { kDenied, kReact } from '../kiki/runtime'
import { isoLocal } from '../lib/dates'
import { useRevealOnOpen } from '../lib/reveal'
import { dayLabel, nextRegular, regularInWindow, shortDate, untilLabel, upcomingRegular } from '../lib/regular'
import { useLists } from '../store/lists'
import { useUi } from '../store/ui'
import { IconChevron, IconLists, IconPlus, IconRepeat } from './Icons'
import { Check } from './RegularCheck'
import { TransitionLink } from './TransitionLink'

/** Регулярные задачи и их ближайшие повторения. Список «Регулярные» не создаём: его нет, пока им не пользовались. */
function useRegular(days: number, limit: number, day?: string) {
  const list = useLists((s) => s.lists.find((l) => l.is_regular))
  const [tasks, setTasks] = useState<Task[]>([])
  const today = day ?? isoLocal()

  useEffect(() => {
    if (!list || list.my_status !== 'ok') return
    let alive = true
    api
      .get<Task[]>(`/lists/${list.id}/tasks/`, { params: { date: today } })
      .then((r) => alive && setTasks(r.data))
      .catch(() => alive && setTasks([]))
    return () => {
      alive = false
    }
  }, [list?.id, list?.my_status, list?.repeating, today]) // eslint-disable-line react-hooks/exhaustive-deps

  const repeating = tasks.filter((t) => t.repeat)
  const hits = useMemo(() => upcomingRegular(repeating, today, days, limit), [tasks, today, days, limit]) // eslint-disable-line react-hooks/exhaustive-deps
  return { list, hits, count: repeating.length, today, setTasks, tasks }
}

const OPEN_KEY = 'kiki-regular-open'

function readOpen(): boolean {
  try {
    return localStorage.getItem(OPEN_KEY) !== '0'
  } catch {
    return true
  }
}

/** Длинное название не режем, а чуть уменьшаем шрифт, чтобы плитка не вытягивалась. */
const titleSize = (t: string) => (t.length > 60 ? ' xl' : t.length > 32 ? ' lg' : '')

/** Карточка на экране «Списки задач»: ряд из 5 ближайших повторов и узкая кнопка к полному списку. Сворачивается; сегодняшние отмечаются прямо здесь. */
export function RegularCard({ onOpen }: { onOpen: () => void }) {
  const { list, count, today, setTasks, tasks } = useRegular(1, Infinity)
  const toast = useUi((s) => s.toast)
  const busy = useRef(new Set<number>())
  const [open, setOpen] = useState(readOpen)
  const [just, setJust] = useState<string | null>(null)
  const timer = useRef<number>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const bodyId = useId()
  const root = useRef<HTMLDivElement>(null)
  useRevealOnOpen(open, root)
  const canEdit = list?.my_role === 'edit'
  const repeating = useMemo(() => tasks.filter((t) => t.repeat), [tasks])
  const next = useMemo(() => nextRegular(repeating, today, 5), [repeating, today])
  // Бейдж считает все сегодняшние повторы, даже если в ряд попали не все.
  const todayHits = useMemo(() => regularInWindow(repeating, today, 1), [repeating, today])
  const isDone = (t: Task) => t.occurrence === today && t.done
  const todayDone = todayHits.filter((h) => isDone(h.task)).length
  const left = todayHits.length - todayDone
  const badge = todayHits.length === 0 ? 'сегодня: нет' : left === 0 ? 'сегодня: всё сделано' : `сегодня: ${left}`

  function flip() {
    const v = !open
    setOpen(v)
    try {
      if (v) localStorage.removeItem(OPEN_KEY)
      else localStorage.setItem(OPEN_KEY, '0')
    } catch {
      // Приватный режим без хранилища: просто не запоминаем.
    }
  }

  async function toggle(task: Task) {
    if (!canEdit) {
      toast('В этом списке вы можете только смотреть')
      kDenied()
      return
    }
    if (busy.current.has(task.id)) return
    busy.current.add(task.id)
    const before = { done: task.done, occurrence: task.occurrence }
    const mark = !isDone(task)
    if (mark) {
      const key = `${task.id}-${today}`
      setJust(key)
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setJust((j) => (j === key ? null : j)), 900)
    }
    setTasks((ts) => ts.map((t) => (t.id === task.id ? { ...t, done: mark, occurrence: today } : t)))
    try {
      await api.patch(`/tasks/${task.id}/`, { done: mark, occurrence: today }, { params: { date: today } })
      if (mark) kReact(todayDone + 1 === todayHits.length ? 'alldone' : 'done')
    } catch (e) {
      // Отмеченное откатываем: сервер не принял, оставлять птичку нельзя.
      setTasks((ts) => ts.map((t) => (t.id === task.id ? { ...t, ...before } : t)))
      toast(errText(e))
      kDenied()
    } finally {
      busy.current.delete(task.id)
    }
  }

  if (count === 0) {
    return (
      <div className="rg-card tint c-butter">
        <h2 className="rg-ttl">
          <IconRepeat /> Регулярные задачи
        </h2>
        <div className="rg-empty">
          <p>Пока нет регулярных задач</p>
          <button className="btn" onClick={onOpen} aria-label="Открыть список регулярных">
            <IconPlus />
            <span className="lbl">Добавить</span>
          </button>
        </div>
      </div>
    )
  }

  return (
    <div ref={root} className={`rg-card tint c-butter rg-fold${open ? ' open' : ''}`}>
      <h2 className="rg-ttl">
        <button className="rg-fold-h" aria-expanded={open} aria-controls={bodyId} onClick={flip}>
          <IconRepeat />
          <span className="rg-fold-t">Регулярные задачи</span>
          <span className={`rg-badge${left > 0 ? ' on' : ''}`}>{badge}</span>
          <span className="rg-fold-c"><IconChevron /></span>
        </button>
      </h2>
      <div className="rg-fold-b" id={bodyId} inert={!open} aria-hidden={!open}>
        <div className="rg-fold-in">
          <div className="rg-row">
            <ul className="rg-strip" aria-label="Ближайшие регулярные задачи">
              {next.map((h) => {
                const now = h.date === today
                const done = now && isDone(h.task)
                const key = `${h.task.id}-${h.date}`
                return (
                  <li key={key} className={`rgt${now ? ' now' : ''}${done ? ' done' : ''}${just === key && now ? ' just' : ''}`}>
                    <span className="rgt-top">
                      {now ? (
                        <button className="chk" disabled={!canEdit} aria-pressed={done} aria-label={done ? `Вернуть в работу: ${h.task.title}` : `Отметить выполнение: ${h.task.title}`} onClick={() => toggle(h.task)}>
                          <Check />
                        </button>
                      ) : (
                        <span className="chk off" aria-hidden="true" />
                      )}
                      <span className="rgt-when">{untilLabel(h.date, today)}</span>
                    </span>
                    <span className={`rgt-title${titleSize(h.task.title)}`}>{h.task.title}</span>
                    <span className="rgt-date">{shortDate(h.date)}</span>
                  </li>
                )
              })}
            </ul>
            <button className="rg-open" onClick={onOpen} aria-label="Открыть список регулярных задач" title="Открыть список регулярных задач">
              <IconLists />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

/** Блок главного экрана: что повторится в ближайшие дни, кроме сегодняшнего (оно и так в списках дел). */
export function RegularSoon({ today: day }: { today?: string } = {}) {
  const { list, hits, today } = useRegular(7, 12, day)
  const soon = hits.filter((h) => h.date !== today).slice(0, 5)
  if (!list || soon.length === 0) return null
  return (
    <div className="rg-card tint c-butter rg-soon">
      <div className="rg-head">
        <h2>
          <IconRepeat /> Ближайшие регулярные
        </h2>
        <TransitionLink className="mini" to={`/lists/${list.id}`}>Все</TransitionLink>
      </div>
      <ul className="rg-next">
        {soon.map((h) => (
          <li key={`${h.task.id}-${h.date}`}>
            <span className="rg-day">{dayLabel(h.date, today)}</span>
            <span className="rg-title">{h.task.title}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}