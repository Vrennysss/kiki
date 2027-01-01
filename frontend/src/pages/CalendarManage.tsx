import { useCallback, useEffect, useMemo, useState } from 'react'
import { TransitionLink } from '../components/TransitionLink'
import { Mark } from '../components/Mark'
import { Navigate, useParams } from 'react-router-dom'
import { getPageCache, setPageCache } from '../lib/pageCache'
import { useViewNav } from '../lib/useViewNav'
import { api, errText } from '../api/client'
import type { CalEvent, Calendar, ListRole } from '../api/types'
import { CalendarFormDialog } from '../components/CalendarFormDialog'
import { ConfirmButton } from '../components/ConfirmButton'
import { EventDialog } from '../components/EventDialog'
import { IconBack, IconCheck, IconCross, IconEdit, IconLock, IconPlus, IconShare, IconUsers } from '../components/Icons'
import { MemberAvatar } from '../components/Person'
import { kDenied, kReact } from '../kiki/runtime'
import { plural } from '../lib/dates'
import { addDays, fmtTime, startOfDay } from '../lib/week'
import { useAuth } from '../store/auth'
import { useCalendars } from '../store/calendars'
import { useUi } from '../store/ui'

const HORIZON_DAYS = 60

function fmtWhen(ev: CalEvent): string {
  const s = new Date(ev.starts_at)
  const day = s.toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'long' })
  if (ev.all_day) return `${day}, весь день`
  return `${day}, ${fmtTime(s)}–${fmtTime(new Date(ev.ends_at))}`
}

export function CalendarManage() {
  const id = Number(useParams().id)
  const nav = useViewNav()
  const me = useAuth((s) => s.user)!
  const toast = useUi((s) => s.toast)
  const { upsert, remove } = useCalendars()
  const calendar = useCalendars((s) => s.calendars.find((c) => c.id === id))
  const cachedEvents = getPageCache<CalEvent[]>(`cal:${id}:events`)
  const [missing, setMissing] = useState(false)
  const [events, setEvents] = useState<CalEvent[]>(() => cachedEvents ?? [])
  const [loaded, setLoaded] = useState(() => cachedEvents !== undefined)
  const [dialog, setDialog] = useState<'invite' | 'edit' | null>(null)
  const [eventDialog, setEventDialog] = useState<{ event: CalEvent | null } | null>(null)

  const canEdit = calendar?.my_status === 'ok' && calendar.my_role === 'edit'
  const members = useMemo(() => calendar?.members ?? [], [calendar])

  const load = useCallback(async () => {
    try {
      const { data } = await api.get<Calendar>(`/calendars/${id}/`)
      upsert(data)
      if (data.my_status === 'ok') {
        const from = startOfDay(new Date())
        const res = await api.get<CalEvent[]>('/events/', {
          params: { from: from.toISOString(), to: addDays(from, HORIZON_DAYS).toISOString() },
        })
        const next = res.data.filter((e) => e.calendar_id === id)
        setPageCache(`cal:${id}:events`, next)
        setEvents(next)
      }
      setLoaded(true)
    } catch {
      setMissing(true)
    }
  }, [id, upsert])

  useEffect(() => {
    void load()
  }, [load])

  async function guard<T>(action: () => Promise<T>): Promise<T | undefined> {
    try {
      return await action()
    } catch (e) {
      toast(errText(e))
      kDenied()
      return undefined
    }
  }

  async function setRole(userId: number, role: ListRole) {
    const res = await guard(() => api.patch<Calendar>(`/calendars/${id}/members/${userId}/`, { role }))
    if (res) {
      upsert(res.data)
      kReact('nod')
    }
  }

  async function kick(userId: number, self = false) {
    if ((await guard(() => api.delete(`/calendars/${id}/members/${userId}/`))) === undefined) return
    kReact('deleted')
    if (self) {
      remove(id)
      toast(`Вы вышли из календаря «${calendar?.name}»`)
      nav('/calendar', { replace: true })
    } else {
      toast('Участник убран')
      await load()
    }
  }

  async function respond(accept: boolean) {
    const res = await guard(() => api.post<Calendar | undefined>(`/calendars/${id}/respond/`, { accept }))
    if (res === undefined) return
    if (accept && res.data) {
      upsert(res.data)
      kReact('cheer')
      await load()
    } else {
      remove(id)
      kReact('shy')
      nav('/calendar', { replace: true })
    }
  }

  async function removeCalendar() {
    if ((await guard(() => api.delete(`/calendars/${id}/`))) === undefined) return
    remove(id)
    kReact('deleted')
    toast('Календарь удалён')
    nav('/calendar', { replace: true })
  }

  if (missing || Number.isNaN(id)) return <Navigate to="/calendar" replace />
  if (!calendar) return null

  const owner = members.find((m) => m.user_id === calendar.owner_id)
  const shared = members.length > 1

  if (calendar.my_status === 'pending') {
    return (
      <section>
        <TransitionLink to="/calendar" className="back" restoreScroll>
          <IconBack />
          Все календари
        </TransitionLink>
        <h1><Mark name={calendar.icon} color={calendar.color} className="mrk-h" />{calendar.name}</h1>
        <div className={`inv tint c-${calendar.color}`}>
          <div>
            <b>{owner?.display_name} зовёт вас в этот календарь</b>
            <br />
            <span className="inv-sub">Пока вы не согласитесь, календарь для вас закрыт.</span>
          </div>
          <div className="bt">
            <button className="mini go" onClick={() => respond(true)} aria-label="Принять"><span className="ib"><IconCheck /></span><span className="lbl">Принять</span></button>
            <button className="mini" onClick={() => respond(false)} aria-label="Отклонить"><span className="ib"><IconCross /></span><span className="lbl">Отклонить</span></button>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section>
      <TransitionLink to="/calendar" className="back" restoreScroll>
        <IconBack />
        Все календари
      </TransitionLink>
      <div className="whead">
        <div>
          <h1><Mark name={calendar.icon} color={calendar.color} className="mrk-h" />{calendar.name}</h1>
          <div className="chips">
            <span className="chip">
              {shared ? <IconUsers /> : <IconLock />}
              {shared ? 'Общий' : 'Личный'}
            </span>
            <span className="chip">{calendar.is_owner ? 'Вы владелец' : canEdit ? 'Вы можете менять' : 'Только просмотр'}</span>
          </div>
          <p className="prog">
            Ближайшие {HORIZON_DAYS} дней: {plural(events.length, 'событие', 'события', 'событий')}
          </p>
        </div>
        <div className="acts">
          {canEdit && (
            <button className="btn" onClick={() => setEventDialog({ event: null })} aria-label="Добавить событие">
              <IconPlus />
              <span className="lbl">Добавить событие</span>
            </button>
          )}
          {calendar.is_owner && (
            <>
              <button className="btn ghost" onClick={() => setDialog('edit')} aria-label="Изменить календарь" title="Изменить название, цвет и значок"><span className="ib"><IconEdit /></span><span className="lbl">Оформление</span></button>
              <button className="btn ghost" onClick={() => setDialog('invite')} aria-label={shared ? 'Пригласить' : 'Поделиться календарём'}>
                <IconShare />
                <span className="lbl">{shared ? 'Пригласить' : 'Поделиться календарём'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      <div className="sec-h">
        <h2>События</h2>
      </div>
      <ul className="list">
        {loaded && events.length === 0 && <li className="empty">Событий пока нет. {canEdit ? 'Добавьте первое.' : ''}</li>}
        {events.map((ev) => (
          <li key={ev.id} className="row">
            <i className={`dot c-${calendar.color}`} />
            <div className="grow">
              {ev.title}
              <small>
                {fmtWhen(ev)}
                {ev.created_by_name ? `. ${ev.created_by_name}` : ''}
              </small>
            </div>
            <button className="mini" onClick={() => setEventDialog({ event: ev })}>
              {canEdit ? 'Изменить' : 'Подробнее'}
            </button>
          </li>
        ))}
      </ul>

      {shared && (
        <>
          <div className="sec-h">
            <h2>Участники</h2>
          </div>
          <ul className="list">
            {members.map((m) => {
              const isOwner = m.user_id === calendar.owner_id
              return (
                <li key={m.user_id} className="row">
                  <MemberAvatar m={m} size={40} />
                  <div className="grow">
                    {m.display_name}
                    {m.user_id === me.id ? ' (вы)' : ''}
                    <small>
                      {isOwner ? 'Владелец' : m.status === 'pending' ? 'Ждёт ответа на приглашение' : m.role === 'edit' ? 'Может менять события' : 'Только смотрит'}
                    </small>
                  </div>
                  {calendar.is_owner && !isOwner && (
                    <>
                      {m.status === 'ok' && (
                        <button className="mini" onClick={() => setRole(m.user_id, m.role === 'edit' ? 'view' : 'edit')}>
                          {m.role === 'edit' ? 'Только смотреть' : 'Разрешить менять'}
                        </button>
                      )}
                      <ConfirmButton onConfirm={() => kick(m.user_id)} confirmLabel="Точно?">
                        {m.status === 'ok' ? 'Убрать' : 'Отозвать'}
                      </ConfirmButton>
                    </>
                  )}
                </li>
              )
            })}
          </ul>
        </>
      )}

      <div className="fbtns" style={{ marginTop: 28 }}>
        <span className="sp" />
        {calendar.is_owner ? (
          <ConfirmButton onConfirm={removeCalendar} confirmLabel="Удалить навсегда?">
            Удалить календарь
          </ConfirmButton>
        ) : (
          <ConfirmButton onConfirm={() => kick(me.id, true)} confirmLabel="Точно выйти?">
            Выйти из календаря
          </ConfirmButton>
        )}
      </div>

      <EventDialog
        open={eventDialog !== null}
        onClose={() => setEventDialog(null)}
        calendars={[calendar]}
        readOnly={!canEdit}
        event={eventDialog?.event}
        onSaved={() => {
          toast('Сохранено')
          kReact('nod')
          void load()
        }}
        onDeleted={(evId) => {
          setEvents((l) => l.filter((e) => e.id !== evId))
          toast('Событие удалено')
          kReact('deleted')
        }}
      />
      <CalendarFormDialog open={dialog === 'invite'} onClose={() => setDialog(null)} mode="invite" calendar={calendar} />
      <CalendarFormDialog open={dialog === 'edit'} onClose={() => setDialog(null)} mode="edit" calendar={calendar} />
    </section>
  )
}
