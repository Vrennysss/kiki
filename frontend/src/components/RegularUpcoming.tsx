import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { api, errText } from '../api/client'
import type { Task } from '../api/types'
import { kDenied, kReact } from '../kiki/runtime'
import { isoLocal, parseIso } from '../lib/dates'
import { getPageCache, setPageCache } from '../lib/pageCache'
import { daysUntil, nextRegular, regularInWindow, repeatCompact, ruleColor, untilCompact, upcomingRegular } from '../lib/regular'
import { useLists } from '../store/lists'
import { useUi } from '../store/ui'
import { IconPlus, IconRepeat } from './Icons'
import { TransitionLink } from './TransitionLink'

const OrbCheck = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
)

const OrbArrow = () => (
  <svg className="ico" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 12h14" />
    <path d="m13 6 6 6-6 6" />
  </svg>
)

const ChipRepeatIcon = () => (
  <svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true">
    <path d="M12.5 5A4.8 4.8 0 0 0 3.7 5.5" />
    <path d="M12.5 2.5V5H10" />
    <path d="M3.5 11a4.8 4.8 0 0 0 8.8-.5" />
    <path d="M3.5 13.5V11H6" />
  </svg>
)

const ChipTimerIcon = () => (
  <svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true">
    <circle cx="8" cy="8.5" r="5.5" />
    <path d="M8 5.8v2.9l2 1.2" />
    <path d="M6.3 1.5h3.4" />
  </svg>
)

const ChipDoneIcon = () => (
  <svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true">
    <path d="m3.5 8.5 3 3 6-6.5" />
  </svg>
)

const ChipTodayIcon = () => (
  <svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true">
    <path d="M8 2.2 9.4 6.6 13.8 8 9.4 9.4 8 13.8 6.6 9.4 2.2 8 6.6 6.6Z" />
  </svg>
)

/** «15 дек» без точки сокращения. */
function dayMonth(iso: string): string {
  return parseIso(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }).replace(/\.$/, '')
}

/** Верхняя подпись даты узла орбиты: «Сегодня · 15 дек», «Завтра · 16 дек» или «Чт · 17 дек». */
function nodeDateLabel(iso: string, todayIso: string, done: boolean): string {
  const n = daysUntil(iso, todayIso)
  if (n <= 0) return done ? 'Сегодня · готово' : `Сегодня · ${dayMonth(iso)}`
  if (n === 1) return `Завтра · ${dayMonth(iso)}`
  const wd = parseIso(iso).toLocaleDateString('ru-RU', { weekday: 'short' }).replace(/\.$/, '')
  const wdCap = wd ? wd[0].toUpperCase() + wd.slice(1) : ''
  return `${wdCap} · ${dayMonth(iso)}`
}

/** Компактная строка из 2 пиктограмм-чипов (периодичность + отсчёт) с HUD-тултипами при наведении. */
function OrbNodeMeta({
  task,
  date,
  today,
  done = false,
  canEdit = true,
  inButton = false,
}: {
  task: Task
  date: string
  today: string
  done?: boolean
  canEdit?: boolean
  inButton?: boolean
}) {
  const rep = task.repeat ? repeatCompact(task.repeat) : null
  const until = untilCompact(date, today, done, canEdit)
  const isToday = date === today
  const chipTab = inButton ? undefined : 0

  return (
    <span className="orb-meta">
      {rep && (
        <span className="orb-chip orb-chip-rep" title={rep.full} tabIndex={chipTab}>
          <ChipRepeatIcon />
          <span className="orb-chip-txt">{rep.short}</span>
          <span className="orb-tip" role="tooltip">{rep.full}</span>
        </span>
      )}
      <span
        className={`orb-chip orb-chip-until${done ? ' is-done' : isToday ? ' is-now' : ''}`}
        title={until.full}
        tabIndex={chipTab}
      >
        {done ? <ChipDoneIcon /> : isToday ? <ChipTodayIcon /> : <ChipTimerIcon />}
        <span className="orb-chip-txt">{until.short}</span>
        <span className="orb-tip" role="tooltip">{until.full}</span>
      </span>
    </span>
  )
}

/** Регулярные задачи и их ближайшие повторения с in-memory кэшированием (без скачка при возврате на страницу). */
function useRegular(days: number, limit: number, day?: string) {
  const list = useLists((s) => s.lists.find((l) => l.is_regular))
  const listsLoaded = useLists((s) => s.loaded)
  const today = day ?? isoLocal()
  const cacheKey = list && list.my_status === 'ok' ? `regular:${list.id}:${today}` : null
  const cached = cacheKey ? getPageCache<Task[]>(cacheKey) : undefined

  const [state, setState] = useState<{ key: string | null; tasks: Task[] }>(() =>
    cached !== undefined ? { key: cacheKey, tasks: cached } : { key: null, tasks: [] },
  )

  const tasks = state.key === cacheKey ? state.tasks : (cached ?? [])
  const loaded = cacheKey !== null ? state.key === cacheKey || cached !== undefined : listsLoaded

  useEffect(() => {
    if (!list || list.my_status !== 'ok' || !cacheKey) return
    let alive = true
    const hit = getPageCache<Task[]>(cacheKey)
    if (hit !== undefined) {
      setState((prev) => (prev.key === cacheKey && prev.tasks === hit ? prev : { key: cacheKey, tasks: hit }))
    }
    api
      .get<Task[]>(`/lists/${list.id}/tasks/`, { params: { date: today } })
      .then((r) => {
        if (!alive) return
        setPageCache(cacheKey, r.data)
        setState({ key: cacheKey, tasks: r.data })
      })
      .catch(() => {
        if (!alive) return
        setState((prev) => (prev.key === cacheKey ? prev : { key: cacheKey, tasks: hit ?? [] }))
      })
    return () => {
      alive = false
    }
  }, [list?.id, list?.my_status, list?.repeating, today, cacheKey]) // eslint-disable-line react-hooks/exhaustive-deps

  function updateTasks(updater: (prev: Task[]) => Task[]) {
    setState((prev) => {
      const base = prev.key === cacheKey ? prev.tasks : ((cacheKey ? getPageCache<Task[]>(cacheKey) : undefined) ?? [])
      const next = updater(base)
      if (cacheKey) setPageCache(cacheKey, next)
      return { key: cacheKey, tasks: next }
    })
  }

  const repeating = useMemo(() => tasks.filter((t) => t.repeat), [tasks])
  const hits = useMemo(() => upcomingRegular(repeating, today, days, limit), [repeating, today, days, limit])
  return { list, listsLoaded, loaded, hits, count: repeating.length, today, updateTasks, tasks, repeating }
}

/** Блок на экране «Списки задач»: Вариант C «Космический таймлайн» (орбита ближайших повторов, отметка сегодняшних в 1 клик). */
export function RegularCard({ onOpen }: { onOpen: () => void }) {
  const { list, listsLoaded, loaded, count, today, updateTasks, repeating } = useRegular(1, Infinity)
  const toast = useUi((s) => s.toast)
  const busy = useRef(new Set<number>())
  const canEdit = list?.my_role === 'edit'

  const next = useMemo(() => nextRegular(repeating, today, 5), [repeating, today])
  // Бейдж считает все сегодняшние повторы, даже если в орбиту попали не все.
  const todayHits = useMemo(() => regularInWindow(repeating, today, 1), [repeating, today])
  const isDone = (t: Task) => t.occurrence === today && t.done
  const todayDone = todayHits.filter((h) => isDone(h.task)).length
  const left = todayHits.length - todayDone
  const badge = todayHits.length === 0 ? 'сегодня: нет' : left === 0 ? 'сегодня: всё сделано' : `сегодня: ${left}`
  const badgeCls = todayHits.length === 0 ? '' : left === 0 ? ' st-done' : ' st-active'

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
    updateTasks((ts) => ts.map((t) => (t.id === task.id ? { ...t, done: mark, occurrence: today } : t)))
    try {
      await api.patch(`/tasks/${task.id}/`, { done: mark, occurrence: today }, { params: { date: today } })
      if (mark) kReact(todayDone + 1 === todayHits.length ? 'alldone' : 'done')
    } catch (e) {
      // Отмеченное откатываем: сервер не принял, оставлять галочку нельзя.
      updateTasks((ts) => ts.map((t) => (t.id === task.id ? { ...t, ...before } : t)))
      toast(errText(e))
      kDenied()
    } finally {
      busy.current.delete(task.id)
    }
  }

  // Первая загрузка без кэша: не показываем заглушку «Пусто», пока запрос в полёте, чтобы избежать скачка.
  const waitingFirstLoad = !loaded && (!listsLoaded || (!!list && list.my_status === 'ok' && list.repeating > 0))
  if (waitingFirstLoad) {
    const skelCols = Math.min(5, Math.max(3, list?.repeating ?? 3))
    return (
      <div className="orb-panel is-loading" aria-busy="true" aria-label="Загрузка регулярных задач">
        <div className="orb-dm" aria-hidden="true" />
        <div className="orb-head">
          <div className="orb-head-left">
            <h2><IconRepeat /><span>Регулярные задачи</span></h2>
            <span className="orb-pill orb-skel-pill" aria-hidden="true" />
          </div>
          <button type="button" className="orb-action" onClick={onOpen} aria-label="Открыть список регулярных задач" title="Открыть список регулярных задач">
            <span>Все правила</span>
            <OrbArrow />
          </button>
        </div>
        <div className="orb-track no-today" style={{ '--orb-cols': skelCols } as CSSProperties} aria-hidden="true">
          <span className="orb-line" />
          {Array.from({ length: skelCols }, (_, idx) => (
            <div key={idx} className="orb-node is-skel">
              <span className="orb-skel-line w-date" />
              <div className="orb-marker-row">
                <span className="orb-pip-idle" />
              </div>
              <span className="orb-skel-line w-title" />
              <span className="orb-skel-line w-sub" />
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (count === 0) {
    return (
      <div className="orb-panel">
        <div className="orb-dm" aria-hidden="true" />
        <div className="orb-empty">
          <div className="orb-empty-rail">
            <span className="orb-empty-star" aria-hidden="true">✦</span>
            <span className="orb-empty-line" aria-hidden="true" />
            <div className="orb-empty-txt">
              <b>Пока нет регулярных задач</b>
              <span>Добавьте повторяющееся дело — узлы появятся на орбите по датам</span>
            </div>
          </div>
          <button type="button" className="orb-action primary" onClick={onOpen} aria-label="Открыть список регулярных">
            <IconPlus />
            <span>Добавить</span>
          </button>
        </div>
      </div>
    )
  }

  const hasToday = todayHits.length > 0
  const visible = hasToday ? next : next.slice(0, 4)
  const cols = visible.length + (hasToday ? 0 : 1)

  return (
    <div className="orb-panel">
      <div className="orb-dm" aria-hidden="true" />
      <div className="orb-head">
        <div className="orb-head-left">
          <h2><IconRepeat /><span>Регулярные задачи</span></h2>
          <span className={`orb-pill${badgeCls}`}>
            <i className="orb-dot" aria-hidden="true" />
            {badge}
          </span>
        </div>
        <button type="button" className="orb-action" onClick={onOpen} aria-label="Открыть список регулярных задач" title="Открыть список регулярных задач">
          <span>Все правила</span>
          <OrbArrow />
        </button>
      </div>

      <div
        className={`orb-track${hasToday ? '' : ' no-today'}`}
        style={{ '--orb-cols': cols } as CSSProperties}
        role="list"
        aria-label="Ближайшие регулярные задачи"
      >
        <span className="orb-line" aria-hidden="true" />

        {!hasToday && (
          <div className="orb-node is-idle" role="listitem">
            <span className="orb-node-date">{`Сегодня · ${dayMonth(today)}`}</span>
            <div className="orb-marker-row">
              <span className="orb-pip-idle" aria-hidden="true" />
            </div>
            <div className="orb-node-title">На сегодня повторов нет</div>
            <div className="orb-node-sub">орбита свободна</div>
          </div>
        )}

        {visible.map((h) => {
          const now = h.date === today
          const done = now && isDone(h.task)
          const key = `${h.task.id}-${h.date}`
          const color = ruleColor(h.task.id)

          if (now) {
            return (
              <button
                key={key}
                type="button"
                className={`orb-node is-today c-${color}${done ? ' is-done' : ''}${!canEdit ? ' is-ro' : ''}`}
                aria-pressed={done}
                aria-disabled={!canEdit || undefined}
                aria-label={done ? `Вернуть в работу: ${h.task.title}` : `Отметить выполнение: ${h.task.title}`}
                onClick={() => toggle(h.task)}
              >
                <span className="orb-node-date">{nodeDateLabel(h.date, today, done)}</span>
                <span className="orb-marker-row">
                  <span className="orb-pip-btn" aria-hidden="true">
                    <OrbCheck />
                  </span>
                </span>
                <span className="orb-node-title">{h.task.title}</span>
                <OrbNodeMeta task={h.task} date={h.date} today={today} done={done} canEdit={canEdit} inButton />
              </button>
            )
          }

          return (
            <div key={key} className={`orb-node c-${color}`} role="listitem">
              <span className="orb-node-date">{nodeDateLabel(h.date, today, false)}</span>
              <div className="orb-marker-row">
                <span className="orb-pip-future" aria-hidden="true" />
              </div>
              <div className="orb-node-title">{h.task.title}</div>
              <OrbNodeMeta task={h.task} date={h.date} today={today} />
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** Блок главного экрана («Сегодня»): ближайшие повторы (кроме сегодняшних) в стиле космического таймлайна. */
export function RegularSoon({ today: day }: { today?: string } = {}) {
  const { list, repeating, today } = useRegular(1, Infinity, day)
  const soon = useMemo(
    () => nextRegular(repeating, today, 10).filter((h) => h.date !== today).slice(0, 5),
    [repeating, today],
  )
  if (!list || soon.length === 0) return null

  return (
    <div className="orb-panel orb-soon">
      <div className="orb-dm" aria-hidden="true" />
      <div className="orb-head">
        <div className="orb-head-left">
          <h2><IconRepeat /><span>Ближайшие регулярные</span></h2>
        </div>
        <TransitionLink className="orb-action" to={`/lists/${list.id}`} aria-label="Все регулярные задачи">
          <span>Все</span>
          <OrbArrow />
        </TransitionLink>
      </div>
      <div
        className="orb-track no-today"
        style={{ '--orb-cols': soon.length } as CSSProperties}
        role="list"
        aria-label="Ближайшие регулярные задачи"
      >
        <span className="orb-line" aria-hidden="true" />
        {soon.map((h) => {
          const key = `${h.task.id}-${h.date}`
          const color = ruleColor(h.task.id)
          return (
            <div key={key} className={`orb-node c-${color}`} role="listitem">
              <span className="orb-node-date">{nodeDateLabel(h.date, today, false)}</span>
              <div className="orb-marker-row">
                <span className="orb-pip-future" aria-hidden="true" />
              </div>
              <div className="orb-node-title">{h.task.title}</div>
              <OrbNodeMeta task={h.task} date={h.date} today={today} />
            </div>
          )
        })}
      </div>
    </div>
  )
}
