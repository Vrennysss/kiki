import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { api, errText } from '../api/client'
import type { Deadlines, Task } from '../api/types'
import { kDenied, kReact } from '../kiki/runtime'
import { isoLocal, parseIso } from '../lib/dates'
import { getPageCache, setPageCache } from '../lib/pageCache'
import {
  daysUntil,
  nextRegular,
  overdueRegular,
  pluralOverdue,
  regularInWindow,
  repeatCompact,
  ruleColor,
  untilCompact,
  upcomingRegular,
  type OverdueRegularHit,
  type PastDeadlineOccurrence,
} from '../lib/regular'
import { addDays } from '../lib/week'
import { useLists } from '../store/lists'
import { useUi } from '../store/ui'
import { IconPlus, IconRepeat } from './Icons'
import { TransitionLink } from './TransitionLink'

const OVERDUE_LOOKBACK_DAYS = 14

const OrbCheck = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="m5 12.5 4.5 4.5L19 7.5" />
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

/** Верхняя подпись даты узла орбиты: «28 дек» (просрочено), «Сегодня · 15 дек», «Завтра · 16 дек» или «Чт · 17 дек». */
function nodeDateLabel(iso: string, todayIso: string, done: boolean): string {
  const n = daysUntil(iso, todayIso)
  if (n < 0) return dayMonth(iso)
  if (n === 0) return done ? 'Сегодня · готово' : `Сегодня · ${dayMonth(iso)}`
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
  const diff = daysUntil(date, today)
  const isOverdue = diff < 0
  const isToday = diff === 0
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
        className={`orb-chip orb-chip-until${done ? ' is-done' : isOverdue ? ' is-overdue' : isToday ? ' is-now' : ''}`}
        title={until.full}
        tabIndex={chipTab}
      >
        {done ? <ChipDoneIcon /> : isOverdue ? null : isToday ? <ChipTodayIcon /> : <ChipTimerIcon />}
        <span className="orb-chip-txt">{until.short}</span>
        <span className="orb-tip" role="tooltip">{until.full}</span>
      </span>
    </span>
  )
}

/** Регулярные задачи и их ближайшие/просроченные повторения с in-memory кэшированием (без скачка при возврате на страницу). */
function useRegular(days: number, limit: number, day?: string) {
  const list = useLists((s) => s.lists.find((l) => l.is_regular))
  const listsLoaded = useLists((s) => s.loaded)
  const today = day ?? isoLocal()
  const cacheKey = list && list.my_status === 'ok' ? `regular:${list.id}:${today}` : null
  const pastCacheKey = list && list.my_status === 'ok' ? `regular:past:${list.id}:${today}` : null
  const cached = cacheKey ? getPageCache<Task[]>(cacheKey) : undefined
  const cachedPast = pastCacheKey ? getPageCache<PastDeadlineOccurrence[]>(pastCacheKey) : undefined

  const [state, setState] = useState<{ key: string | null; tasks: Task[] }>(() =>
    cached !== undefined ? { key: cacheKey, tasks: cached } : { key: null, tasks: [] },
  )
  const [pastState, setPastState] = useState<{ key: string | null; items: PastDeadlineOccurrence[] }>(() =>
    cachedPast !== undefined ? { key: pastCacheKey, items: cachedPast } : { key: null, items: [] },
  )

  const tasks = state.key === cacheKey ? state.tasks : (cached ?? [])
  const pastDeadlines = pastState.key === pastCacheKey ? pastState.items : (cachedPast ?? [])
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
        const nextTasks = Array.isArray(r.data) ? r.data : []
        setPageCache(cacheKey, nextTasks)
        setState({ key: cacheKey, tasks: nextTasks })
      })
      .catch(() => {
        if (!alive) return
        setState((prev) => (prev.key === cacheKey ? prev : { key: cacheKey, tasks: hit ?? [] }))
      })
    return () => {
      alive = false
    }
  }, [list?.id, list?.my_status, list?.repeating, today, cacheKey]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!list || list.my_status !== 'ok' || !pastCacheKey) return
    let alive = true
    const hit = getPageCache<PastDeadlineOccurrence[]>(pastCacheKey)
    if (hit !== undefined) {
      setPastState((prev) => (prev.key === pastCacheKey && prev.items === hit ? prev : { key: pastCacheKey, items: hit }))
    }
    const anchor = parseIso(today)
    const fromIso = isoLocal(addDays(anchor, -OVERDUE_LOOKBACK_DAYS))
    const toIso = isoLocal(addDays(anchor, -1))
    api
      .get<Deadlines>('/deadlines/', { params: { from: fromIso, to: toIso } })
      .then((r) => {
        if (!alive) return
        const raw = (r.data as Deadlines | undefined)?.tasks
        const items: PastDeadlineOccurrence[] = Array.isArray(raw) ? raw : []
        setPageCache(pastCacheKey, items)
        setPastState({ key: pastCacheKey, items })
      })
      .catch(() => {
        if (!alive) return
        setPastState((prev) => (prev.key === pastCacheKey ? prev : { key: pastCacheKey, items: hit ?? [] }))
      })
    return () => {
      alive = false
    }
  }, [list?.id, list?.my_status, list?.repeating, today, pastCacheKey]) // eslint-disable-line react-hooks/exhaustive-deps

  function updateTasks(updater: (prev: Task[]) => Task[]) {
    setState((prev) => {
      const base = prev.key === cacheKey ? prev.tasks : ((cacheKey ? getPageCache<Task[]>(cacheKey) : undefined) ?? [])
      const next = updater(base)
      if (cacheKey) setPageCache(cacheKey, next)
      return { key: cacheKey, tasks: next }
    })
  }

  function updatePastDeadlines(updater: (prev: PastDeadlineOccurrence[]) => PastDeadlineOccurrence[]) {
    setPastState((prev) => {
      const base =
        prev.key === pastCacheKey
          ? prev.items
          : ((pastCacheKey ? getPageCache<PastDeadlineOccurrence[]>(pastCacheKey) : undefined) ?? [])
      const next = updater(base)
      if (pastCacheKey) setPageCache(pastCacheKey, next)
      return { key: pastCacheKey, items: next }
    })
  }

  const repeating = useMemo(() => tasks.filter((t) => t.repeat), [tasks])
  const hits = useMemo(() => upcomingRegular(repeating, today, days, limit), [repeating, today, days, limit])
  return {
    list,
    listsLoaded,
    loaded,
    hits,
    count: repeating.length,
    today,
    updateTasks,
    updatePastDeadlines,
    tasks,
    repeating,
    pastDeadlines,
  }
}

interface OverdueDisplayItem extends OverdueRegularHit {
  done: boolean
}

/** Собирает просроченные узлы и даёт отметку выполненным (и возврат) в 1 клик с оптимистичным откатом. */
function useOverdueTimeline(
  repeating: Task[],
  today: string,
  pastDeadlines: PastDeadlineOccurrence[],
  updateTasks: (updater: (prev: Task[]) => Task[]) => void,
  updatePastDeadlines: (updater: (prev: PastDeadlineOccurrence[]) => PastDeadlineOccurrence[]) => void,
  canEdit: boolean,
) {
  const toast = useUi((s) => s.toast)
  const busy = useRef(new Set<string>())
  const [resolved, setResolved] = useState<Map<string, OverdueRegularHit>>(() => new Map())

  useEffect(() => {
    setResolved(new Map())
  }, [today])

  const baseOverdue = useMemo(
    () => overdueRegular(repeating, today, pastDeadlines, 5),
    [repeating, today, pastDeadlines],
  )

  const overdueItems = useMemo<OverdueDisplayItem[]>(() => {
    const merged = new Map<string, OverdueDisplayItem>()
    for (const h of baseOverdue) {
      const k = `${h.task.id}-${h.date}`
      merged.set(k, { ...h, done: resolved.has(k) })
    }
    for (const [k, h] of resolved) {
      if (!merged.has(k)) merged.set(k, { ...h, done: true })
    }
    return Array.from(merged.values()).sort(
      (a, b) => a.date.localeCompare(b.date) || a.task.title.localeCompare(b.task.title, 'ru'),
    )
  }, [baseOverdue, resolved])

  const overdueActiveCount = useMemo(
    () => overdueItems.filter((item) => !item.done).length,
    [overdueItems],
  )

  async function toggleOverdue(item: OverdueDisplayItem) {
    if (!canEdit) {
      toast('В этом списке вы можете только смотреть')
      kDenied()
      return
    }
    const key = `${item.task.id}-${item.date}`
    if (busy.current.has(key)) return
    busy.current.add(key)

    const mark = !item.done
    const beforeTask = { done: item.task.done, occurrence: item.task.occurrence }

    setResolved((prev) => {
      const next = new Map(prev)
      if (mark) next.set(key, item)
      else next.delete(key)
      return next
    })
    updatePastDeadlines((list) =>
      list.map((d) => (d.id === item.task.id && d.list_id === item.task.list_id && d.date === item.date ? { ...d, done: mark } : d)),
    )
    if (item.task.occurrence === item.date) {
      updateTasks((ts) => ts.map((t) => (t.id === item.task.id ? { ...t, done: mark } : t)))
    }

    try {
      await api.patch(`/tasks/${item.task.id}/`, { done: mark, occurrence: item.date }, { params: { date: today } })
      if (mark) kReact('done')
    } catch (e) {
      setResolved((prev) => {
        const next = new Map(prev)
        if (mark) next.delete(key)
        else next.set(key, item)
        return next
      })
      updatePastDeadlines((list) =>
        list.map((d) =>
          d.id === item.task.id && d.list_id === item.task.list_id && d.date === item.date ? { ...d, done: !mark } : d,
        ),
      )
      if (item.task.occurrence === item.date) {
        updateTasks((ts) => ts.map((t) => (t.id === item.task.id ? { ...t, ...beforeTask } : t)))
      }
      toast(errText(e))
      kDenied()
    } finally {
      busy.current.delete(key)
    }
  }

  return { overdueItems, overdueActiveCount, toggleOverdue }
}

/** Блок на экране «Списки задач»: Вариант C «Космический таймлайн» (спокойный корпус, орбита ближайших и просроченных повторов). */
export function RegularCard({ onOpen }: { onOpen: () => void }) {
  const { list, listsLoaded, loaded, count, today, updateTasks, updatePastDeadlines, repeating, pastDeadlines } = useRegular(1, Infinity)
  const toast = useUi((s) => s.toast)
  const busy = useRef(new Set<number>())
  const canEdit = list?.my_role === 'edit'

  const { overdueItems, overdueActiveCount, toggleOverdue } = useOverdueTimeline(
    repeating,
    today,
    pastDeadlines,
    updateTasks,
    updatePastDeadlines,
    canEdit,
  )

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
        <div className="orb-head">
          <div className="orb-head-left">
            <h2><IconRepeat /><span>Регулярные задачи</span></h2>
            <span className="orb-pill orb-skel-pill" aria-hidden="true" />
          </div>
          <button type="button" className="orb-action" onClick={onOpen} aria-label="Открыть список регулярных задач" title="Открыть список регулярных задач">
            <span>Все правила</span>
            <span className="orb-arr" aria-hidden="true">→</span>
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
  const overdueVisible = overdueItems.slice(0, 5)
  const slotsLeft = Math.max(0, 5 - overdueVisible.length)
  const showIdleToday = !hasToday && slotsLeft > 0
  const visible = hasToday ? next.slice(0, slotsLeft) : next.slice(0, Math.max(0, slotsLeft - 1))
  const cols = overdueVisible.length + (showIdleToday ? 1 : 0) + visible.length
  const hasOverdueLine = overdueActiveCount > 0 && overdueVisible.length > 0
  const allOverdue = hasOverdueLine && overdueVisible.length >= cols

  return (
    <div className="orb-panel">
      <div className="orb-head">
        <div className="orb-head-left">
          <h2><IconRepeat /><span>Регулярные задачи</span></h2>
          <span className={`orb-pill${badgeCls}`}>
            <i className="orb-dot" aria-hidden="true" />
            {badge}
          </span>
          {overdueActiveCount > 0 && (
            <span className="orb-badge-overdue">
              <i aria-hidden="true" />
              <span>{pluralOverdue(overdueActiveCount)}</span>
            </span>
          )}
        </div>
        <button type="button" className="orb-action" onClick={onOpen} aria-label="Открыть список регулярных задач" title="Открыть список регулярных задач">
          <span>Все правила</span>
          <span className="orb-arr" aria-hidden="true">→</span>
        </button>
      </div>

      <div
        className={`orb-track${hasToday ? '' : ' no-today'}${hasOverdueLine ? ' has-overdue' : ''}${allOverdue ? ' all-overdue' : ''}`}
        style={{ '--orb-cols': cols, '--orb-over-cols': overdueVisible.length } as CSSProperties}
        role="list"
        aria-label="Ближайшие регулярные задачи"
      >
        {hasOverdueLine && <span className="orb-line-overdue" aria-hidden="true" />}
        <span className="orb-line" aria-hidden="true" />

        {overdueVisible.map((item) => {
          const key = `over-${item.task.id}-${item.date}`
          const color = ruleColor(item.task.id)
          const tip = untilCompact(item.date, today, item.done, canEdit).full
          return (
            <button
              key={key}
              type="button"
              className={`orb-node is-overdue c-${color}${item.done ? ' is-done' : ''}${!canEdit ? ' is-ro' : ''}`}
              aria-pressed={item.done}
              aria-disabled={!canEdit || undefined}
              aria-label={item.done ? `Вернуть в работу: ${item.task.title}` : `Отметить выполнение: ${item.task.title}`}
              title={tip}
              onClick={() => void toggleOverdue(item)}
            >
              <span className="orb-node-date">
                {!item.done && <i className="orb-over-dot" aria-hidden="true" />}
                {nodeDateLabel(item.date, today, item.done)}
              </span>
              <span className="orb-marker-row">
                <span className="orb-pip-btn" aria-hidden="true">
                  <span className="orb-pip-dot" />
                  <OrbCheck />
                </span>
              </span>
              <span className="orb-node-title">{item.task.title}</span>
              <OrbNodeMeta task={item.task} date={item.date} today={today} done={item.done} canEdit={canEdit} inButton />
            </button>
          )
        })}

        {showIdleToday && (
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
                onClick={() => void toggle(h.task)}
              >
                <span className="orb-node-date">{nodeDateLabel(h.date, today, done)}</span>
                <span className="orb-marker-row">
                  <span className="orb-pip-btn" aria-hidden="true">
                    <span className="orb-pip-dot" />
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
                <span className="orb-pip-future" aria-hidden="true">
                  <span className="orb-pip-dot" />
                </span>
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

/** Блок главного экрана («Сегодня»): просроченные (с отметкой в 1 клик) и ближайшие повторы (кроме сегодняшних). */
export function RegularSoon({ today: day }: { today?: string } = {}) {
  const { list, repeating, today, pastDeadlines, updateTasks, updatePastDeadlines } = useRegular(1, Infinity, day)
  const canEdit = list?.my_role === 'edit'

  const { overdueItems, overdueActiveCount, toggleOverdue } = useOverdueTimeline(
    repeating,
    today,
    pastDeadlines,
    updateTasks,
    updatePastDeadlines,
    canEdit,
  )

  const overdueVisible = overdueItems.slice(0, 5)
  const futureLimit = Math.max(0, 5 - overdueVisible.length)
  const soon = useMemo(
    () => nextRegular(repeating, today, 10).filter((h) => h.date !== today).slice(0, futureLimit),
    [repeating, today, futureLimit],
  )

  if (!list || (overdueVisible.length === 0 && soon.length === 0)) return null

  const cols = overdueVisible.length + soon.length
  const hasOverdueLine = overdueActiveCount > 0 && overdueVisible.length > 0
  const allOverdue = hasOverdueLine && overdueVisible.length >= cols

  return (
    <div className="orb-panel orb-soon">
      <div className="orb-head">
        <div className="orb-head-left">
          <h2><IconRepeat /><span>Ближайшие регулярные</span></h2>
          {overdueActiveCount > 0 && (
            <span className="orb-badge-overdue">
              <i aria-hidden="true" />
              <span>{pluralOverdue(overdueActiveCount)}</span>
            </span>
          )}
        </div>
        <TransitionLink className="orb-action" to={`/lists/${list.id}`} aria-label="Все регулярные задачи">
          <span>Все</span>
          <span className="orb-arr" aria-hidden="true">→</span>
        </TransitionLink>
      </div>
      <div
        className={`orb-track no-today${hasOverdueLine ? ' has-overdue' : ''}${allOverdue ? ' all-overdue' : ''}`}
        style={{ '--orb-cols': cols, '--orb-over-cols': overdueVisible.length } as CSSProperties}
        role="list"
        aria-label="Ближайшие регулярные задачи"
      >
        {hasOverdueLine && <span className="orb-line-overdue" aria-hidden="true" />}
        <span className="orb-line" aria-hidden="true" />

        {overdueVisible.map((item) => {
          const key = `over-${item.task.id}-${item.date}`
          const color = ruleColor(item.task.id)
          const tip = untilCompact(item.date, today, item.done, canEdit).full
          return (
            <button
              key={key}
              type="button"
              className={`orb-node is-overdue c-${color}${item.done ? ' is-done' : ''}${!canEdit ? ' is-ro' : ''}`}
              aria-pressed={item.done}
              aria-disabled={!canEdit || undefined}
              aria-label={item.done ? `Вернуть в работу: ${item.task.title}` : `Отметить выполнение: ${item.task.title}`}
              title={tip}
              onClick={() => void toggleOverdue(item)}
            >
              <span className="orb-node-date">
                {!item.done && <i className="orb-over-dot" aria-hidden="true" />}
                {nodeDateLabel(item.date, today, item.done)}
              </span>
              <span className="orb-marker-row">
                <span className="orb-pip-btn" aria-hidden="true">
                  <span className="orb-pip-dot" />
                  <OrbCheck />
                </span>
              </span>
              <span className="orb-node-title">{item.task.title}</span>
              <OrbNodeMeta task={item.task} date={item.date} today={today} done={item.done} canEdit={canEdit} inButton />
            </button>
          )
        })}

        {soon.map((h) => {
          const key = `${h.task.id}-${h.date}`
          const color = ruleColor(h.task.id)
          return (
            <div key={key} className={`orb-node c-${color}`} role="listitem">
              <span className="orb-node-date">{nodeDateLabel(h.date, today, false)}</span>
              <div className="orb-marker-row">
                <span className="orb-pip-future" aria-hidden="true">
                  <span className="orb-pip-dot" />
                </span>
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
