import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { api, errText } from '../api/client'
import type { CalEvent, Note, NotesResponse, SpaceColor, Task, TaskList, TodayResponse } from '../api/types'
import { IconCheck, IconPlus } from '../components/Icons'
import { ListFormDialog } from '../components/ListFormDialog'
import { ListTile } from '../components/ListTile'
import { NoteDialog } from '../components/NoteDialog'
import { RegularSoon } from '../components/RegularUpcoming'
import { NoteText } from '../components/RichText'
import { TransitionLink } from '../components/TransitionLink'
import { kDenied, kReact } from '../kiki/runtime'
import { COVERS, presetUri } from '../lib/appearance'
import { fmtD, isoLocal, parseIso, plural } from '../lib/dates'
import { addMonths, daySpans, eventDays, isSpan, monthName, monthWeeks, sameDay, sameMonth, startOfMonth } from '../lib/month'
import { toPlain } from '../lib/richtext'
import { dailySpaceQuote } from '../lib/spaceQuotes'
import { addDays, fmtTime, startOfDay } from '../lib/week'
import { useAuth } from '../store/auth'
import { useCalendars } from '../store/calendars'
import { useLists } from '../store/lists'
import { getPageCache, setPageCache } from '../lib/pageCache'
import { useUi } from '../store/ui'

export function greeting(date = new Date()): string {
  const h = date.getHours()
  if (h >= 5 && h < 11) return 'Доброе утро'
  if (h >= 11 && h < 17) return 'Добрый день'
  if (h >= 17 && h < 23) return 'Добрый вечер'
  return 'Доброй ночи'
}

function dateLine(day: string): string {
  const s = parseIso(day).toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' })
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** Подпись прогресса дня. */
export function progressWords(done: number, total: number): string {
  if (total === 0) return 'Свободный день'
  if (done === total) return 'Всё сделано. Можно выдохнуть'
  if (done === 0) return 'Всё ещё впереди'
  return done / total >= 0.5 ? 'Больше половины уже готово' : 'Начало положено'
}

const PERSONAL = 'Личное'
const PIP_COUNT = 20
const WEEKDAYS = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'] as const
const TILT = [-1.2, 1, -0.7, 1.1]

const SmallPlusIcon = () => (
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <path d="M8 3.25v9.5M3.25 8h9.5" />
  </svg>
)

function eventTimeLabel(ev: CalEvent, todayDate: Date): string {
  const [first, last] = eventDays(ev)
  if (isSpan(ev)) {
    return sameMonth(first, last)
      ? `${first.getDate()}–${last.getDate()}`
      : `${fmtD(isoLocal(first))}–${fmtD(isoLocal(last))}`
  }
  if (sameDay(first, todayDate)) {
    return ev.all_day ? 'весь день' : fmtTime(new Date(ev.starts_at))
  }
  return fmtD(isoLocal(first))
}

function eventSubLabel(ev: CalEvent, calName: string, todayDate: Date): string {
  const [first] = eventDays(ev)
  const parts = [calName]
  if (!isSpan(ev) && !sameDay(first, todayDate) && !ev.all_day) {
    parts.push(fmtTime(new Date(ev.starts_at)))
  } else if (ev.location) {
    parts.push(ev.location)
  }
  return parts.join(' · ')
}

/** Сегодняшняя дата (ISO), которая сама сменится после полуночи и при возвращении на вкладку. */
export function useToday(): string {
  const [day, setDay] = useState(() => isoLocal())
  useEffect(() => {
    let timer: number | undefined
    const check = () => setDay((d) => (d === isoLocal() ? d : isoLocal()))
    const arm = () => {
      window.clearTimeout(timer)
      const midnight = startOfDay(addDays(new Date(), 1))
      timer = window.setTimeout(() => {
        check()
        arm()
      }, midnight.getTime() - Date.now() + 1000)
    }
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return
      check()
      arm()
    }
    arm()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onVisible)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', onVisible)
    }
  }, [])
  return day
}

export function Today() {
  const user = useAuth((s) => s.user)!
  const lists = useLists((s) => s.lists)
  const listsLoaded = useLists((s) => s.loaded)
  const upsert = useLists((s) => s.upsert)
  const reloadLists = useLists((s) => s.load)
  const toast = useUi((s) => s.toast)
  const dotMatrix = useUi((s) => s.dotMatrix)
  const calendars = useCalendars((s) => s.calendars)
  const calendarsLoaded = useCalendars((s) => s.loaded)
  const day = useToday()
  const quote = useMemo(() => dailySpaceQuote(day), [day])
  const quoteTitle = quote.source ? `${quote.author} · ${quote.source}` : quote.author
  const todayDate = useMemo(() => parseIso(day), [day])
  const monthStart = useMemo(() => startOfMonth(todayDate), [todayDate])
  const weeks = useMemo(() => monthWeeks(todayDate), [todayDate])
  const monthKey = isoLocal(monthStart)
  const [data, setData] = useState<TodayResponse | null>(() => getPageCache<TodayResponse>(`today:data:${day}`) ?? null)
  const [error, setError] = useState('')
  const [events, setEvents] = useState<CalEvent[]>(() => getPageCache<CalEvent[]>(`today:events:${monthKey}`) ?? [])
  const [eventsLoaded, setEventsLoaded] = useState(() => getPageCache<CalEvent[]>(`today:events:${monthKey}`) !== undefined)
  const [notesData, setNotesData] = useState<NotesResponse | null>(() => getPageCache<NotesResponse>('today:notes') ?? null)
  const [notesLoaded, setNotesLoaded] = useState(() => getPageCache<NotesResponse>('today:notes') !== undefined)
  const [newListOpen, setNewListOpen] = useState(false)
  const [noteModal, setNoteModal] = useState<{ open: boolean; note: Note | null }>({ open: false, note: null })
  const [title, setTitle] = useState('')
  const [adding, setAdding] = useState(false)
  const addingRef = useRef(false)
  const addInputRef = useRef<HTMLInputElement>(null)

  const load = useCallback(async () => {
    try {
      const res = await api.get<TodayResponse>('/today/', { params: { date: day } })
      setPageCache(`today:data:${day}`, res.data)
      setData(res.data)
      setError('')
    } catch (e) {
      setError(errText(e))
    }
  }, [day])

  const loadNotes = useCallback(async () => {
    try {
      const res = await api.get<NotesResponse>('/notes/', { params: { view: 'active' } })
      if (res.data && Array.isArray(res.data.notes)) {
        setPageCache('today:notes', res.data)
        setNotesData(res.data)
      } else {
        setNotesData(null)
      }
    } catch {
      setNotesData(null)
    } finally {
      setNotesLoaded(true)
    }
  }, [])

  useEffect(() => {
    setError('')
    void load()
  }, [load])

  useEffect(() => {
    let alive = true
    const to = addMonths(monthStart, 1)
    api
      .get<CalEvent[]>('/events/', { params: { from: monthStart.toISOString(), to: to.toISOString() } })
      .then((r) => {
        if (!alive) return
        const list = Array.isArray(r.data) ? r.data : []
        setPageCache(`today:events:${monthKey}`, list)
        setEvents(list)
        setEventsLoaded(true)
      })
      .catch(() => {
        if (!alive) return
        setEvents([])
        setEventsLoaded(true)
      })
    return () => {
      alive = false
    }
  }, [monthStart, monthKey])

  useEffect(() => {
    void loadNotes()
  }, [loadNotes])

  const shownCalendars = useMemo(
    () => new Map(calendars.filter((c) => c.my_status === 'ok' && c.visible).map((c) => [c.id, c])),
    [calendars],
  )

  const visibleEvents = useMemo(
    () => events.filter((e) => shownCalendars.has(e.calendar_id)),
    [events, shownCalendars],
  )

  const todayEventsCount = useMemo(
    () =>
      visibleEvents.filter((ev) => {
        const [first, last] = eventDays(ev)
        return first <= todayDate && todayDate <= last
      }).length,
    [visibleEvents, todayDate],
  )

  const spans = useMemo(() => {
    const gridFrom = weeks[0][0]
    const gridTo = weeks[weeks.length - 1][6]
    return daySpans(visibleEvents, calendars, gridFrom, gridTo)
  }, [visibleEvents, calendars, weeks])

  /** Бесшовные полосы многодневных событий по строкам сетки мини-календаря. */
  const spanBands = useMemo(() => {
    const out: { key: string; row: number; start: number; end: number; color: SpaceColor }[] = []
    weeks.forEach((week, r) => {
      let c = 0
      while (c < 7) {
        const sp = spans.get(isoLocal(week[c]))?.[0]
        if (!sp) {
          c++
          continue
        }
        const start = c + 1
        const { id, color } = sp
        while (c < 7 && spans.get(isoLocal(week[c]))?.[0]?.id === id) c++
        out.push({ key: `band-${r}-${start}-${id}`, row: r + 2, start, end: c + 1, color })
      }
    })
    return out
  }, [weeks, spans])

  const dotColors = useMemo(() => {
    const map = new Map<string, SpaceColor>()
    const gridFrom = weeks[0][0]
    const gridTo = weeks[weeks.length - 1][6]
    for (const ev of visibleEvents) {
      if (isSpan(ev)) continue
      const cal = shownCalendars.get(ev.calendar_id)
      if (!cal) continue
      const [first, last] = eventDays(ev)
      for (let d = first < gridFrom ? gridFrom : first; d <= last && d <= gridTo; d = addDays(d, 1)) {
        const key = isoLocal(d)
        if (!map.has(key)) map.set(key, cal.color)
      }
    }
    return map
  }, [visibleEvents, shownCalendars, weeks])

  const agendaEvents = useMemo(() => {
    return visibleEvents
      .map((ev) => {
        const [first, last] = eventDays(ev)
        const eff = first < todayDate ? todayDate : first
        return { ev, first, last, eff, span: isSpan(ev) }
      })
      .filter(({ last }) => last >= todayDate)
      .sort(
        (a, b) =>
          a.eff.getTime() - b.eff.getTime() ||
          Number(a.span) - Number(b.span) ||
          Number(b.ev.all_day) - Number(a.ev.all_day) ||
          a.ev.starts_at.localeCompare(b.ev.starts_at),
      )
      .slice(0, 4)
  }, [visibleEvents, todayDate])

  const flatTasks = useMemo(
    () => data?.groups.flatMap((g) => g.tasks.map((task) => ({ task, group: g }))) ?? [],
    [data],
  )
  const all = useMemo(() => flatTasks.map((x) => x.task), [flatTasks])
  const done = all.filter((t) => t.done).length
  const percent = all.length ? Math.round((done / all.length) * 100) : 0
  const litPips = Math.round((percent / 100) * PIP_COUNT)
  const listById = (id: number) => lists.find((l) => l.id === id)

  const recentLists = useMemo(
    () =>
      lists
        .filter((l) => !l.is_regular && !l.archived && l.my_status === 'ok')
        .slice(0, 4)
        .map((l) => (l.tile_size ? { ...l, tile_size: '' as const } : l)),
    [lists],
  )
  const recentNotes = useMemo(
    () => (Array.isArray(notesData?.notes) ? notesData.notes.filter((n) => n.my_status === 'ok').slice(0, 4) : []),
    [notesData],
  )
  const knownTags = useMemo(
    () => (Array.isArray(notesData?.tags) ? notesData.tags.map((t) => t.name) : []),
    [notesData],
  )
  const trashDays = notesData?.trash_days ?? 30

  function focusAdd() {
    addInputRef.current?.focus()
    addInputRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
  }

  async function toggle(task: Task) {
    const l = listById(task.list_id)
    if (l && l.my_role !== 'edit') {
      toast('В этом списке вы можете только смотреть')
      kDenied()
      return
    }
    const next = !task.done
    const apply = (value: boolean) =>
      setData((d) => d && { ...d, groups: d.groups.map((g) => ({ ...g, tasks: g.tasks.map((t) => (t.id === task.id ? { ...t, done: value } : t)) })) })
    apply(next)
    try {
      await api.patch(`/tasks/${task.id}/`, { done: next, ...(task.repeat ? { occurrence: task.occurrence ?? day } : {}) })
      void reloadLists()
      if (next) {
        const after = all.map((t) => (t.id === task.id ? { ...t, done: true } : t))
        kReact(after.every((t) => t.done) ? 'alldone' : 'done')
      }
    } catch (e) {
      apply(!next)
      toast(errText(e))
      kDenied()
    }
  }

  /** Быстрое добавление на сегодня: кладём в личный список «Личное», при необходимости создаём его. */
  async function addToday(e: FormEvent) {
    e.preventDefault()
    const text = title.trim()
    // Пока идёт запрос, второе нажатие или Enter ничего не делают: иначе задача и список задвоятся.
    if (!text || addingRef.current) return
    addingRef.current = true
    setAdding(true)
    try {
      // Отдельного «личного списка» на сервере нет: ищем свой список «Личное» без участников,
      // но только по полностью загруженным спискам, чтобы не завести второй.
      if (!useLists.getState().loaded) await reloadLists()
      let target: TaskList | undefined = useLists
        .getState()
        .lists.find((l) => l.is_owner && !l.is_regular && !l.archived && l.members.length === 1 && l.name === PERSONAL)
      if (!target) {
        target = (await api.post<TaskList>('/lists/', { name: PERSONAL, color: 'butter' })).data
        upsert(target)
      }
      await api.post(`/lists/${target.id}/tasks/`, { title: text, date: day })
      setTitle('')
      toast(`Добавлено в «${PERSONAL}»`)
      void reloadLists()
      await load()
    } catch (err) {
      toast(errText(err))
      kDenied()
    } finally {
      addingRef.current = false
      setAdding(false)
    }
  }

  return (
    <section className="today-page">
      <div className="whead">
        <div className="whead-greet">
          <h1>
            {greeting()}, {user.display_name}
          </h1>
          <p className="sub">
            {dateLine(day)}
            {data
              ? ` · ${plural(all.length, 'дело', 'дела', 'дел')} и ${plural(todayEventsCount, 'событие', 'события', 'событий')}`
              : ''}
          </p>
        </div>
        <figure className="today-quote" aria-label="Космическая цитата дня">
          <div className="tq-freq" aria-hidden="true">
            <i className="tq-freq-dot" />
            <span>FREQ 1420.4 MHz</span>
          </div>
          <div className="tq-brackets">
            <blockquote className="tq-body">{quote.text}</blockquote>
            <figcaption className="tq-foot">
              <span className="tq-author" title={quoteTitle}>
                — {quote.author}
              </span>
            </figcaption>
          </div>
        </figure>
        <div className="acts">
          <button type="button" className="btn" onClick={focusAdd} aria-label="Добавить дело">
            <IconPlus />
            <span className="lbl">Дело</span>
          </button>
        </div>
      </div>

      <div className="dash">
        <section className="panel" aria-label="Дела на сегодня">
          <div className="ph">
            <h2>Сегодня</h2>
            {data && <small>{all.length === 0 ? 'Свободный день' : `${done} из ${all.length} готово`}</small>}
          </div>
          {dotMatrix !== 'off' ? (
            <div
              className="dm-prog"
              role="progressbar"
              aria-valuenow={percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Прогресс дня"
            >
              <div className="dm-prog-dots" aria-hidden="true">
                {Array.from({ length: PIP_COUNT }, (_, idx) => (
                  <span key={idx} className={`dm-pip${idx < litPips ? ' on' : ''}`} />
                ))}
              </div>
              <span className="dm-prog-pct" aria-hidden="true">
                {percent}%
              </span>
            </div>
          ) : (
            <div className="td-prog" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="Прогресс дня">
              <i style={{ width: `${percent}%` }} />
            </div>
          )}

          {error && !data && (
            <div className="td-err" role="alert">
              <p className="sub">{error}</p>
              <div className="fbtns">
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setError('')
                    void load()
                  }}
                >
                  Повторить
                </button>
              </div>
            </div>
          )}

          {!(error && !data) && (
            <form className="td-add" onSubmit={addToday}>
              <input
                ref={addInputRef}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Добавить дело на сегодня…"
                aria-label="Новое дело"
                maxLength={200}
              />
              <button type="submit" aria-label="Добавить" disabled={adding || !title.trim()}>
                <IconPlus />
              </button>
            </form>
          )}

          {data && (
            <>
              {flatTasks.length > 0 ? (
                <ul className="tasks">
                  {flatTasks.map(({ task, group }) => {
                    const l = listById(task.list_id)
                    const canEdit = !l || l.my_role === 'edit'
                    const assignee = task.assignee_id ? l?.members.find((m) => m.user_id === task.assignee_id) : undefined
                    const periodNote =
                      group.list.sched_type === 'period' && !task.date && group.list.sched_to
                        ? `до ${fmtD(group.list.sched_to)}`
                        : undefined
                    const subParts = [
                      group.list.name,
                      assignee ? assignee.display_name : null,
                      task.repeat ? 'регулярное' : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')
                    const whenText = periodNote ?? (task.date && task.date !== day ? fmtD(task.date) : '')
                    return (
                      <li key={task.id} className={`row${task.done ? ' done' : ''}${canEdit ? '' : ' ro'}`}>
                        <button
                          type="button"
                          className="chk"
                          aria-pressed={task.done}
                          aria-label={task.done ? `Вернуть в работу: ${task.title}` : `Отметить выполнение: ${task.title}`}
                          onClick={() => void toggle(task)}
                        >
                          <IconCheck />
                        </button>
                        <TransitionLink to={`/lists/${group.list.id}`} className="grow">
                          <b>{task.title}</b>
                          <small>{subParts}</small>
                        </TransitionLink>
                        {whenText && <span className="when">{whenText}</span>}
                        <span className={`dot c-${group.list.color}`} aria-hidden="true" />
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <div className="td-empty">
                  <b>Ничего не намечено</b>
                  <p>Добавьте дело выше или загляните в списки.</p>
                </div>
              )}
            </>
          )}
        </section>

        <section className="panel" aria-label="Календарь и ближайшие события">
          <div className="ph">
            <h2>{monthName(todayDate)}</h2>
            <TransitionLink className="sec-action" to="/calendar">
              Календарь <span className="arr" aria-hidden="true">→</span>
            </TransitionLink>
          </div>
          <div className="mcal" aria-label={`Мини-календарь: ${monthName(todayDate)}`}>
            {WEEKDAYS.map((w, idx) => (
              <span key={w} className="wd" style={{ gridRow: 1, gridColumn: idx + 1 }}>
                {w}
              </span>
            ))}
            {spanBands.map((b) => (
              <span
                key={b.key}
                className="mcal-span-band"
                style={{
                  gridRow: b.row,
                  gridColumn: `${b.start} / ${b.end}`,
                  ['--sc' as string]: `var(--${b.color})`,
                }}
                aria-hidden="true"
              />
            ))}
            {weeks.flatMap((week, r) =>
              week.map((d, idx) => {
                const key = isoLocal(d)
                const out = !sameMonth(d, todayDate)
                const isToday = sameDay(d, todayDate)
                const we = idx >= 5
                const dot = dotColors.get(key)
                const sp = spans.get(key)?.[0]
                const cls = [
                  'd',
                  out ? 'out' : '',
                  we ? 'we' : '',
                  isToday ? 'today' : '',
                  dot ? 'has' : '',
                  sp ? `span${sp.start ? ' st' : ''}${sp.end ? ' en' : ''}` : '',
                ]
                  .filter(Boolean)
                  .join(' ')
                return (
                  <TransitionLink
                    key={key}
                    to="/calendar"
                    className={cls}
                    style={{
                      gridRow: r + 2,
                      gridColumn: idx + 1,
                      ...(sp ? { ['--sc' as string]: `var(--${sp.color})` } : {}),
                    }}
                    title={sp?.label}
                    aria-label={d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}
                  >
                    <span className="dn">{d.getDate()}</span>
                    {dot && <i style={{ ['--c' as string]: `var(--${dot})` }} aria-hidden="true" />}
                  </TransitionLink>
                )
              }),
            )}
          </div>

          {agendaEvents.length > 0 ? (
            <div className="ag-l">
              {agendaEvents.map(({ ev, span }) => {
                const cal = shownCalendars.get(ev.calendar_id)!
                return (
                  <TransitionLink
                    key={ev.id}
                    to="/calendar"
                    className="ag-i"
                    style={{ ['--c' as string]: `var(--${cal.color})` }}
                  >
                    <span className={`ag-bar${span ? ' hatch' : ''}`} aria-hidden="true" />
                    <span className="ag-time">{eventTimeLabel(ev, todayDate)}</span>
                    <span className="ag-t">
                      {ev.title}
                      <small>{eventSubLabel(ev, cal.name, todayDate)}</small>
                    </span>
                  </TransitionLink>
                )
              })}
            </div>
          ) : eventsLoaded && calendarsLoaded ? (
            <p className="ag-empty">Ближайших событий пока нет</p>
          ) : null}
        </section>
      </div>

      <RegularSoon today={day} />

      <div className="duo">
        <section>
          <div className="sec-h">
            <div className="sec-title-group">
              <h2>Списки задач</h2>
              <button
                type="button"
                className="sec-add-btn"
                aria-label="Новый список"
                title="Новый список"
                onClick={() => setNewListOpen(true)}
              >
                <SmallPlusIcon />
              </button>
            </div>
            <TransitionLink className="sec-action" to="/lists">
              Все списки <span className="arr" aria-hidden="true">→</span>
            </TransitionLink>
          </div>
          {recentLists.length > 0 ? (
            <div className="tiles">
              {recentLists.map((l, i) => (
                <ListTile key={l.id} list={l} index={i} />
              ))}
            </div>
          ) : listsLoaded ? (
            <div className="duo-empty">Актуальных списков пока нет</div>
          ) : null}
        </section>

        <section>
          <div className="sec-h">
            <div className="sec-title-group">
              <h2>Заметки</h2>
              <button
                type="button"
                className="sec-add-btn"
                aria-label="Новая заметка"
                title="Новая заметка"
                onClick={() => setNoteModal({ open: true, note: null })}
              >
                <SmallPlusIcon />
              </button>
            </div>
            <TransitionLink className="sec-action" to="/notes">
              Все заметки <span className="arr" aria-hidden="true">→</span>
            </TransitionLink>
          </div>
          {recentNotes.length > 0 ? (
            <div className="papers">
              {recentNotes.map((n, i) => {
                const cov = n.cover_preset && COVERS[n.cover_preset] ? n.cover_preset : ''
                const covLayout = cov ? (n.cover_layout === 'bg' ? 'bg' : 'hdr') : ''
                return (
                  <button
                    key={n.id}
                    type="button"
                    className={`paper tint c-${n.color}${cov ? ` has-cvr-${covLayout}` : ''}`}
                    style={{ ['--tilt' as string]: `${TILT[i % TILT.length]}deg` }}
                    onClick={() => setNoteModal({ open: true, note: n })}
                    aria-label={`Заметка ${n.title || toPlain(n.body).slice(0, 30)}`}
                  >
                    {cov && (
                      <span className={`note-cvr-${covLayout}`} aria-hidden="true">
                        <img src={presetUri(cov)} alt="" />
                      </span>
                    )}
                    {n.title && <h2>{n.title}</h2>}
                    {n.body.trim() && (
                      <div className="pbody">
                        <NoteText value={n.body} />
                      </div>
                    )}
                    {n.tags.length > 0 && (
                      <span className="chips">
                        {n.tags.map((t) => (
                          <span key={t} className="chip">
                            #{t}
                          </span>
                        ))}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          ) : notesLoaded ? (
            <div className="duo-empty">Заметок пока нет</div>
          ) : null}
        </section>
      </div>

      <ListFormDialog
        open={newListOpen}
        onClose={() => setNewListOpen(false)}
        mode="create"
      />

      <NoteDialog
        open={noteModal.open}
        onClose={() => setNoteModal({ open: false, note: null })}
        note={noteModal.note}
        knownTags={knownTags}
        trashDays={trashDays}
        onSaved={() => void loadNotes()}
        onGone={() => void loadNotes()}
      />
    </section>
  )
}
