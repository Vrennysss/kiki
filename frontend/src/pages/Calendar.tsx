import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { TransitionLink } from '../components/TransitionLink'
import { getPageCache, setPageCache } from '../lib/pageCache'
import { useViewNav } from '../lib/useViewNav'
import { api, errText } from '../api/client'
import type { CalEvent, Calendar as Cal, Deadlines } from '../api/types'
import { CalendarFormDialog } from '../components/CalendarFormDialog'
import { DayAgenda } from '../components/DayAgenda'
import { EventDialog } from '../components/EventDialog'
import { IconCalendar, IconCheck, IconCross, IconGift, IconLock, IconPlus, IconTarget, IconUsers } from '../components/Icons'
import { CalMarker } from '../components/CalMarker'
import { Mark } from '../components/Mark'
import { MonthGrid } from '../components/MonthGrid'
import { WeekGrid, type AllDayItem } from '../components/WeekGrid'
import { YearGrid } from '../components/YearGrid'
import { Seg } from '../components/controls'
import { kDenied, kReact } from '../kiki/runtime'
import { useIsPhone } from '../lib/media'
import { isoLocal, parseIso, plural } from '../lib/dates'
import {
  addMonths,
  dayItems,
  daySpans,
  eventDays,
  fmtDayTitle,
  fmtMonthTitle,
  monthWeeks,
  sameMonth,
  startOfMonth,
  type CalView,
  type DayItem,
  type DaySummary,
} from '../lib/month'
import { addDays, conflictPairs, fmtTime, fmtWeek, layoutSegments, segmentsForRange, startOfDay, startOfWeek } from '../lib/week'
import { birthdayLabel, birthdayTitle, birthdaysByDay } from '../lib/birthdays'
import { useBirthdays } from '../store/birthdays'
import { useCalendars } from '../store/calendars'
import { useUi } from '../store/ui'

const GearIcon = () => (
  <svg className="ico" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="3" />
    <path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8" />
  </svg>
)

const VIEWS = [['day', 'День'], ['week', 'Неделя'], ['month', 'Месяц'], ['year', 'Год']] as const
const NOUN: Record<CalView, string> = { day: 'в этот день', week: 'на этой неделе', month: 'в этом месяце', year: 'в этом году' }

/** Что показывает вид: с какого дня и сколько дней данных нужно загрузить. */
export function viewRange(view: CalView, anchor: Date): { start: Date; days: number } {
  if (view === 'day') return { start: startOfDay(anchor), days: 1 }
  if (view === 'week') return { start: startOfWeek(anchor), days: 7 }
  if (view === 'month') return { start: monthWeeks(anchor)[0][0], days: monthWeeks(anchor).length * 7 }
  const start = new Date(anchor.getFullYear(), 0, 1)
  return { start, days: Math.round((new Date(anchor.getFullYear() + 1, 0, 1).getTime() - start.getTime()) / 86_400_000) }
}

/** Сдвиг на шаг вперёд или назад: день, неделя, месяц или год. */
export function shiftAnchor(view: CalView, anchor: Date, dir: 1 | -1): Date {
  if (view === 'day') return addDays(startOfDay(anchor), dir)
  if (view === 'week') return addDays(startOfDay(anchor), 7 * dir)
  if (view === 'month') return addMonths(anchor, dir)
  return new Date(anchor.getFullYear() + dir, 0, 1)
}

function titleOf(view: CalView, anchor: Date, start: Date): string {
  if (view === 'day') return fmtDayTitle(anchor)
  if (view === 'week') return fmtWeek(start)
  if (view === 'month') return fmtMonthTitle(anchor)
  return String(anchor.getFullYear())
}

const dayOf = (iso: string, from: Date) => Math.round((parseIso(iso).getTime() - from.getTime()) / 86_400_000)

/** Раскладывает полосы строки «Сроки» по дорожкам, чтобы они не наезжали друг на друга. */
function assignLanes(items: Omit<AllDayItem, 'lane'>[]): AllDayItem[] {
  const sorted = [...items].sort((p, q) => p.a - q.a || q.b - q.a - (p.b - p.a))
  const lanes: number[] = []
  return sorted.map((it) => {
    let k = lanes.findIndex((end) => end < it.a)
    if (k < 0) {
      k = lanes.length
      lanes.push(-1)
    }
    lanes[k] = it.b
    return { ...it, lane: k }
  })
}

export function Calendar() {
  const { calendars, loaded, upsert, remove } = useCalendars()
  const toast = useUi((s) => s.toast)
  const nav = useViewNav()
  const today = useMemo(() => new Date(), [])
  const [view, setViewState] = useState<CalView>('month')
  const [anchor, setAnchor] = useState(() => startOfDay(new Date()))
  const initRange = viewRange('month', startOfDay(new Date()))
  const initKey = `cal:ev:month:${isoLocal(initRange.start)}:${initRange.days}`
  const [events, setEvents] = useState<CalEvent[]>(() => getPageCache<{ events: CalEvent[]; deadlines: Deadlines }>(initKey)?.events ?? [])
  const [deadlines, setDeadlines] = useState<Deadlines>(() => getPageCache<{ events: CalEvent[]; deadlines: Deadlines }>(initKey)?.deadlines ?? { lists: [], tasks: [] })
  const [summary, setSummary] = useState<Record<string, DaySummary>>(() => getPageCache<Record<string, DaySummary>>(`cal:sum:${today.getFullYear()}`) ?? {})
  const [eventDialog, setEventDialog] = useState<{ event: CalEvent | null; readOnly?: boolean; initial?: { date: string; from: string; to: string } } | null>(null)
  const [creating, setCreating] = useState(false)
  const announced = useRef(false)
  const announcedBirthday = useRef(false)
  const birthdays = useBirthdays((s) => s.items)
  const loadBirthdays = useBirthdays((s) => s.load)
  const phone = useIsPhone()
  const [picked, setPicked] = useState(() => startOfDay(new Date()))

  const mine = calendars.filter((c) => c.my_status === 'ok')
  const invites = calendars.filter((c) => c.my_status === 'pending')
  const editable = mine.filter((c) => c.my_role === 'edit')
  const visibleIds = new Set(mine.filter((c) => c.visible).map((c) => c.id))

  const { start, days } = useMemo(() => viewRange(view, anchor), [view, anchor])
  const timeGrid = view === 'day' || view === 'week'

  // Календарь всегда открывается месяцем: выбранный вид живёт только до ухода со страницы.
  const setView = setViewState

  useEffect(() => {
    loadBirthdays().catch((e) => toast(errText(e)))
  }, [loadBirthdays, toast])

  const bdays = useMemo(() => (view === 'year' ? new Map() : birthdaysByDay(birthdays, start, addDays(start, days - 1))), [birthdays, view, start, days])

  const load = useCallback(async () => {
    try {
      if (view === 'year') {
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
        const { data } = await api.get<{ days: Record<string, DaySummary> }>('/events/summary/', {
          params: { from: isoLocal(start), to: isoLocal(addDays(start, days - 1)), tz },
        })
        setPageCache(`cal:sum:${start.getFullYear()}`, data.days)
        setSummary(data.days)
        return
      }
      const [ev, dl] = await Promise.all([
        api.get<CalEvent[]>('/events/', { params: { from: start.toISOString(), to: addDays(start, days).toISOString() } }),
        api.get<Deadlines>('/deadlines/', { params: { from: isoLocal(start), to: isoLocal(addDays(start, days - 1)) } }),
      ])
      setPageCache(`cal:ev:${view}:${isoLocal(start)}:${days}`, { events: ev.data, deadlines: dl.data })
      setEvents(ev.data)
      setDeadlines(dl.data)
    } catch (e) {
      toast(errText(e))
    }
  }, [view, start, days, toast])

  useEffect(() => {
    void load()
  }, [load])

  const shown = events.filter((e) => visibleIds.has(e.calendar_id))
  const segments = useMemo(() => (timeGrid ? layoutSegments(segmentsForRange(shown, start, days)) : []), [shown, start, days, timeGrid])
  const pairs = conflictPairs(segments)
  const hours: [number, number] = [
    Math.min(7, Math.floor(segments.reduce((m, s) => Math.min(m, s.start), 7))),
    Math.max(23, Math.ceil(segments.reduce((m, s) => Math.max(m, s.end), 23))),
  ]

  const allDay = useMemo(() => {
    const items: Omit<AllDayItem, 'lane'>[] = []
    const last = days - 1
    for (const ev of shown.filter((e) => e.all_day)) {
      const cal = mine.find((c) => c.id === ev.calendar_id)
      const a = Math.max(0, Math.round((startOfDay(new Date(ev.starts_at)).getTime() - start.getTime()) / 86_400_000))
      const b = Math.min(last, Math.round((startOfDay(new Date(ev.ends_at)).getTime() - start.getTime()) / 86_400_000) - 1)
      if (b < a) continue
      items.push({ key: `e${ev.id}`, kind: 'event', label: ev.title, color: cal?.color ?? 'lilac', icon: cal?.icon, a, b, title: `${ev.title}. ${cal?.name ?? ''}`, onClick: () => openEvent(ev.id) })
    }
    for (const l of deadlines.lists) {
      const from = dayOf(l.sched.from!, start)
      const to = l.sched.type === 'period' ? dayOf(l.sched.to!, start) : from
      const a = Math.max(0, from)
      const b = Math.min(last, to)
      if (b < a) continue
      items.push({ key: `l${l.id}`, kind: 'list', label: l.name, color: l.color, icon: l.icon, a, b, title: `Список «${l.name}»`, onClick: () => nav(`/lists/${l.id}`) })
    }
    for (const t of deadlines.tasks) {
      const d = dayOf(t.date, start)
      if (d < 0 || d > last) continue
      items.push({ key: `t${t.id}-${t.date}`, kind: 'task', label: t.title, color: t.color, icon: t.icon, a: d, b: d, done: t.done, title: 'Задача со сроком', onClick: () => nav(`/lists/${t.list_id}`) })
    }
    for (const [key, hits] of bdays) {
      for (const h of hits) {
        const d = dayOf(key, start)
        items.push({ key: `b${h.birthday.id}-${key}`, kind: 'birthday', label: birthdayLabel(h), color: 'rose', a: d, b: d, jubilee: h.jubilee, title: birthdayTitle(h), onClick: () => nav('/birthdays') })
      }
    }
    return assignLanes(items)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown, deadlines, bdays, start, days, mine.length])

  const monthItems = useMemo(
    () => (view === 'month' ? dayItems(shown, mine, deadlines, start, addDays(start, days - 1), bdays) : new Map<string, DayItem[]>()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [view, shown, deadlines, bdays, start, days, mine.length],
  )

  const monthSpans = useMemo(
    () => (view === 'month' ? daySpans(shown, mine, start, addDays(start, days - 1)) : new Map()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [view, shown, start, days, mine.length],
  )

  // на телефоне под месяцем показываются дела выбранного дня; при смене месяца выбор переезжает в него
  useEffect(() => {
    if (view === 'month' && !sameMonth(picked, anchor)) setPicked(sameMonth(new Date(), anchor) ? startOfDay(new Date()) : startOfMonth(anchor))
  }, [view, anchor]) // eslint-disable-line react-hooks/exhaustive-deps

  // однократные реакции KIKI: пересечения в календаре и новые приглашения
  useEffect(() => {
    if (announced.current || !loaded) return
    if (pairs.length > 0) {
      announced.current = true
      const [a, b] = pairs[0]
      const t = setTimeout(() => {
        kReact('conflict')
        toast(`«${a.ev.title}» и «${b.ev.title}» пересекаются ${fmtTime(new Date(a.ev.starts_at))}`)
      }, 400)
      return () => clearTimeout(t)
    }
    if (invites.length > 0) {
      announced.current = true
      const t = setTimeout(() => kReact('invite'), 400)
      return () => clearTimeout(t)
    }
  }, [loaded, pairs.length, invites.length]) // eslint-disable-line react-hooks/exhaustive-deps

  // в день рождения KIKI радуется вместе с вами, один раз за заход
  useEffect(() => {
    if (announcedBirthday.current || birthdays.length === 0) return
    const hits = birthdaysByDay(birthdays, startOfDay(new Date()), startOfDay(new Date())).get(isoLocal())
    if (!hits) return
    announcedBirthday.current = true
    const t = setTimeout(() => {
      kReact('cheer')
      toast(`Сегодня день рождения: ${hits.map(birthdayLabel).join(', ')}`)
    }, 600)
    return () => clearTimeout(t)
  }, [birthdays]) // eslint-disable-line react-hooks/exhaustive-deps

  function openEvent(id: number) {
    const ev = events.find((e) => e.id === id)
    if (!ev) return
    const cal = mine.find((c) => c.id === ev.calendar_id)
    setEventDialog({ event: ev, readOnly: cal?.my_role !== 'edit' })
  }

  function openItem(it: DayItem) {
    if (it.kind === 'event') openEvent(it.id)
    else if (it.kind === 'birthday') nav('/birthdays')
    else nav(`/lists/${it.kind === 'task' ? it.listId : it.id}`)
  }

  function openDay(day: Date) {
    setAnchor(startOfDay(day))
    setView('day')
  }

  function newEvent(day?: Date, hour?: number) {
    if (editable.length === 0) {
      toast('Нет календаря, в который вы можете добавлять события')
      kDenied()
      return
    }
    const date = isoLocal(day ?? (view === 'day' ? anchor : today))
    const h = hour ?? Math.min(22, Math.max(8, today.getHours() + 1))
    const pad = (n: number) => String(n).padStart(2, '0')
    setEventDialog({ event: null, initial: { date, from: `${pad(h)}:00`, to: `${pad(Math.min(h + 1, 23))}:${h >= 23 ? '59' : '00'}` } })
  }

  function onSaved(ev: CalEvent) {
    const created = !events.some((e) => e.id === ev.id)
    void load().then(() => {
      // пересечение с уже существующим событием замечаем сразу
      const start0 = new Date(ev.starts_at).getTime()
      const end0 = new Date(ev.ends_at).getTime()
      const other = ev.all_day
        ? undefined
        : events.find((e) => e.id !== ev.id && !e.all_day && visibleIds.has(e.calendar_id) && new Date(e.starts_at).getTime() < end0 && new Date(e.ends_at).getTime() > start0)
      if (other) {
        toast(`Пересекается с «${other.title}» в ${fmtTime(new Date(other.starts_at))}`)
        kReact('conflict')
      } else {
        toast(created ? 'Событие добавлено' : 'Событие сохранено')
        kReact('nod')
      }
    })
  }

  async function toggle(c: Cal) {
    upsert({ ...c, visible: !c.visible })
    try {
      await api.patch(`/calendars/${c.id}/`, { visible: !c.visible })
      if (view === 'year') void load() // сводка считается на сервере с учётом скрытых календарей
    } catch (e) {
      upsert(c)
      toast(errText(e))
    }
  }

  async function respond(c: Cal, accept: boolean) {
    try {
      const { data } = await api.post<Cal | undefined>(`/calendars/${c.id}/respond/`, { accept })
      if (accept && data) {
        upsert(data)
        kReact('cheer')
        toast(`Календарь «${c.name}» теперь у вас`)
        void load()
      } else {
        remove(c.id)
        kReact('shy')
        toast('Приглашение отклонено')
      }
    } catch (e) {
      toast(errText(e))
      kDenied()
    }
  }

  const monthEvents = view === 'month' ? shown.filter((e) => { const [f, l] = eventDays(e); return l >= startOfMonth(anchor) && f < addMonths(anchor, 1) }) : []
  const count = view === 'month' ? monthEvents.length : shown.length
  const busyDays = Object.values(summary).filter((d) => d.events > 0).length

  return (
    <section className="cal-page">
      <div className="whead cal-head">
        <div>
          <h1>{titleOf(view, anchor, start)}</h1>
          <p className="sub">
            {view === 'year'
              ? `Дней с событиями: ${busyDays}.`
              : `${plural(count, 'событие', 'события', 'событий')} ${NOUN[view]}.`}
            {pairs.length > 0 && ` Пересекаются: ${pairs.length}.`}
          </p>
        </div>
        <div className="acts">
          <div className="weekbar">
            <button className="mini" onClick={() => setAnchor(shiftAnchor(view, anchor, -1))} aria-label="Предыдущий период">‹</button>
            <button className="mini" onClick={() => setAnchor(startOfDay(new Date()))} aria-label="Сегодня"><span className="ib"><IconTarget /></span><span className="lbl">Сегодня</span></button>
            <button className="mini" onClick={() => setAnchor(shiftAnchor(view, anchor, 1))} aria-label="Следующий период">›</button>
          </div>
          <button className="cal-quiet" onClick={() => nav('/birthdays')} aria-label="Дни рождения">
            <span className="ib"><IconGift /></span>
            <span className="lbl">Дни рождения</span>
          </button>
          <button className="cal-quiet" onClick={() => setCreating(true)} aria-label="Новый календарь">
            <span className="ib"><IconCalendar /></span>
            <span className="lbl">Новый календарь</span>
          </button>
          <button className="btn add-ev" onClick={() => newEvent()}><IconPlus /><span>Событие</span></button>
        </div>
      </div>

      <div className="cal-view" style={{ marginTop: 14 }}>
        <Seg value={view} options={VIEWS} onChange={setView} label="Вид календаря" />
      </div>

      {invites.map((c) => {
        const owner = c.members.find((m) => m.user_id === c.owner_id)
        return (
          <div key={c.id} className={`inv tint c-${c.color}`}>
            <div>
              <b>{owner?.display_name ?? 'Кто-то'} зовёт вас в календарь «{c.name}»</b>
              <br />
              <span className="inv-sub">
                Вы {c.my_role === 'edit' ? 'сможете менять события' : 'сможете смотреть события'}. Пока вы не согласитесь, календарь для вас закрыт.
              </span>
            </div>
            <div className="bt">
              <button className="mini go" onClick={() => respond(c, true)} aria-label="Принять"><span className="ib"><IconCheck /></span><span className="lbl">Принять</span></button>
              <button className="mini" onClick={() => respond(c, false)} aria-label="Отклонить"><span className="ib"><IconCross /></span><span className="lbl">Отклонить</span></button>
            </div>
          </div>
        )
      })}

      <div className="cchips">
        {mine.map((c) => (
          <span key={c.id} className={`cchip tint c-${c.color}${c.visible ? ' on' : ''}`}>
            <button className="ct" aria-pressed={c.visible} onClick={() => toggle(c)}>
              {c.icon ? <Mark name={c.icon} className="cico" /> : <CalMarker color={c.color} outline={!c.visible} />}
              {c.name}
              {c.members.length > 1 ? <IconUsers /> : <IconLock />}
            </button>
            <TransitionLink className="cm" to={`/calendar/${c.id}`} aria-label={`Управлять календарём «${c.name}»`} title="Управлять">
              <GearIcon />
            </TransitionLink>
          </span>
        ))}
        {loaded && mine.length === 0 && <p className="empty" style={{ padding: 0 }}>Календарей пока нет. Создайте первый.</p>}
      </div>

      {timeGrid && (
        <WeekGrid
          weekStart={start}
          days={days}
          today={today}
          segments={segments}
          calendars={mine}
          allDay={allDay}
          hours={hours}
          onCreate={(day, hour) => newEvent(addDays(start, day), hour)}
          onEdit={openEvent}
        />
      )}
      {view === 'month' && (
        <>
          <MonthGrid anchor={anchor} today={today} items={monthItems} spans={monthSpans} onOpenSpan={openEvent} onOpenDay={openDay} onCreate={(d) => newEvent(d)} onOpenItem={openItem} compact={phone} selected={picked} onSelect={setPicked} />
          {phone && (
            <DayAgenda
              day={picked}
              items={monthItems.get(isoLocal(picked)) ?? []}
              spans={monthSpans.get(isoLocal(picked)) ?? []}
              onOpenItem={openItem}
              onOpenSpan={openEvent}
              onOpenDay={openDay}
              onCreate={(d) => newEvent(d)}
            />
          )}
        </>
      )}
      {view === 'year' && (
        <YearGrid
          year={anchor.getFullYear()}
          today={today}
          summary={summary}
          calendars={mine}
          onOpenDay={openDay}
          onOpenMonth={(m) => {
            setAnchor(m)
            setView('month')
          }}
        />
      )}

      <button className="fab" aria-label="Добавить событие" onClick={() => newEvent(view === 'month' && phone ? picked : undefined)}>
        <IconPlus />
      </button>

      <EventDialog
        open={eventDialog !== null}
        onClose={() => setEventDialog(null)}
        calendars={eventDialog?.readOnly ? mine : editable}
        readOnly={eventDialog?.readOnly}
        event={eventDialog?.event}
        initial={eventDialog?.initial}
        onSaved={onSaved}
        onDeleted={(id) => {
          setEvents((list) => list.filter((e) => e.id !== id))
          toast('Событие удалено')
          kReact('deleted')
        }}
      />
      <CalendarFormDialog open={creating} onClose={() => setCreating(false)} mode="create" onDone={() => kReact('cheer')} />
    </section>
  )
}
