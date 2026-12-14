import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { api, errText } from '../api/client'
import type { CalEvent, Calendar } from '../api/types'
import { isoLocal } from '../lib/dates'
import { toMinutes } from '../lib/time'
import { addDays, fmtTime, localToIso } from '../lib/week'
import { useAuth } from '../store/auth'
import { Dialog } from './Dialog'
import { EventFiles, type Attached } from './EventFiles'
import { PlaceField, type Place } from './PlaceField'
import { Person } from './Person'
import { TimeField } from './TimeField'
import { Switch } from './controls'

interface Props {
  open: boolean
  onClose: () => void
  /** Календари, в которые можно добавлять события (для просмотра: все мои). */
  calendars: Calendar[]
  event?: CalEvent | null
  /** Подставляется в новое событие: например, день и час, по которым щёлкнули на сетке. */
  initial?: { date: string; from: string; to: string }
  /** Событие из календаря «только смотреть»: подробности без правки. */
  readOnly?: boolean
  onSaved: (ev: CalEvent) => void
  onDeleted: (id: number) => void
}

const parseDay = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

const NO_PLACE: Place = { location: '', lat: null, lon: null }

const minutesToTime = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`

function whenText(ev: CalEvent): string {
  const s = new Date(ev.starts_at)
  const e = new Date(ev.ends_at)
  const day = (d: Date) => d.toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'long' })
  if (ev.all_day) {
    const last = addDays(e, -1)
    return isoLocal(s) === isoLocal(last) ? `${day(s)}, весь день` : `${day(s)} – ${day(last)}`
  }
  return `${day(s)}, ${fmtTime(s)}–${fmtTime(e)}`
}

export function EventDialog({ open, onClose, calendars, event, initial, readOnly, onSaved, onDeleted }: Props) {
  const me = useAuth((s) => s.user)!
  const [title, setTitle] = useState('')
  const [note, setNote] = useState('')
  const [calendarId, setCalendarId] = useState<number>(0)
  const [allDay, setAllDay] = useState(false)
  const [date, setDate] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [from, setFrom] = useState('10:00')
  const [to, setTo] = useState('11:00')
  const [place, setPlace] = useState<Place>(NO_PLACE)
  const [mentions, setMentions] = useState<number[]>([])
  const [files, setFiles] = useState<Attached[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const calendar = calendars.find((c) => c.id === calendarId)
  const people = useMemo(() => (calendar?.members ?? []).filter((m) => m.status === 'ok'), [calendar])

  useEffect(() => {
    if (!open) return
    setError('')
    if (event) {
      const s = new Date(event.starts_at)
      const e = new Date(event.ends_at)
      setTitle(event.title)
      setNote(event.note)
      setCalendarId(event.calendar_id)
      setAllDay(event.all_day)
      setDate(isoLocal(s))
      setDateTo(isoLocal(event.all_day ? addDays(e, -1) : s))
      setFrom(fmtTime(s))
      setTo(fmtTime(e))
      setPlace({ location: event.location, lat: event.lat, lon: event.lon })
      setMentions(event.mentions.map((m) => m.user_id))
      setFiles(event.attachments)
    } else {
      const day = initial?.date ?? isoLocal()
      setTitle('')
      setNote('')
      setCalendarId(calendars[0]?.id ?? 0)
      setAllDay(false)
      setDate(day)
      setDateTo(day)
      setFrom(initial?.from ?? '10:00')
      setTo(initial?.to ?? '11:00')
      setPlace(NO_PLACE)
      setMentions([])
      setFiles([])
    }
  }, [open, event, initial, calendars])

  /** Сдвиг начала переносит и конец: длительность события не меняется. */
  function changeFrom(next: string) {
    const length = toMinutes(to) - toMinutes(from)
    setFrom(next)
    if (length > 0) setTo(minutesToTime(Math.min(23 * 60 + 59, toMinutes(next) + length)))
  }

  const toggleMention = (id: number) => setMentions((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]))

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (!title.trim()) return setError('Назовите событие')
    let starts: string
    let ends: string
    if (allDay) {
      if (dateTo < date) return setError('Конец не может быть раньше начала')
      starts = localToIso(date, '00:00')
      ends = localToIso(isoLocal(addDays(parseDay(dateTo), 1)), '00:00')
    } else {
      starts = localToIso(date, from)
      ends = localToIso(date, to)
      if (new Date(ends) <= new Date(starts)) return setError('Конец должен быть позже начала')
    }
    const had = event?.attachments.map((a) => a.file_id) ?? []
    const body = {
      title: title.trim(),
      note: note.trim(),
      starts_at: starts,
      ends_at: ends,
      all_day: allDay,
      location: place.location.trim(),
      lat: place.lat,
      lon: place.lon,
      mention_ids: mentions.filter((id) => people.some((p) => p.user_id === id)),
      attachment_ids: files.filter((f) => f.fresh).map((f) => f.file_id),
      remove_attachment_ids: had.filter((id) => !files.some((f) => f.file_id === id)),
    }
    setBusy(true)
    try {
      const res = event
        ? await api.patch<CalEvent>(`/events/${event.id}/`, { ...body, calendar_id: calendarId })
        : await api.post<CalEvent>(`/calendars/${calendarId}/events/`, body)
      onSaved(res.data)
      onClose()
    } catch (err) {
      setError(errText(err))
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!event) return
    try {
      await api.delete(`/events/${event.id}/`)
      onDeleted(event.id)
      onClose()
    } catch (err) {
      setError(errText(err))
    }
  }

  const canRemoveFile = (a: Attached) => a.fresh === true || [a.added_by_id, a.owner_id, calendar?.owner_id].includes(me.id)

  if (readOnly && event) {
    return (
      <Dialog open={open} onClose={onClose} title={event.title}>
        <div className="dh">
          <div>
            <h2>{event.title}</h2>
            <p className="sub" style={{ marginTop: 4 }}>
              {whenText(event)}
              {calendar ? `. ${calendar.name}` : ''}
            </p>
          </div>
          <button className="btn ghost" onClick={onClose} style={{ height: 40, padding: '0 16px' }}>
            Закрыть
          </button>
        </div>
        {event.note && <p style={{ marginTop: 14 }}>{event.note}</p>}
        <PlaceField value={{ location: event.location, lat: event.lat, lon: event.lon }} onChange={() => undefined} readOnly />
        {event.mentions.length > 0 && (
          <div className="ment ro">
            {event.mentions.map((m) => {
              const mem = calendar?.members.find((x) => x.user_id === m.user_id)
              return (
                <span key={m.user_id} className="mchip on">
                  <Person name={m.display_name} color={mem?.color} id={m.user_id} size={22} />
                  {m.display_name}
                </span>
              )
            })}
          </div>
        )}
        {calendar && (
          <EventFiles
            items={event.attachments}
            eventId={event.id}
            readOnly
            canRemove={() => false}
            onAdd={() => undefined}
            onRemove={() => undefined}
            me={me.id}
          />
        )}
        <p className="hint-text">В этом календаре вы можете только смотреть.</p>
      </Dialog>
    )
  }

  return (
    <Dialog open={open} onClose={onClose} title={event ? 'Изменить событие' : 'Новое событие'}>
      <form onSubmit={submit}>
        <h2>{event ? 'Изменить событие' : 'Новое событие'}</h2>
        <label className="fld">
          Название
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Например: визит к врачу" maxLength={200} autoFocus />
        </label>
        <label className="fld">
          Календарь
          <select value={calendarId} onChange={(e) => setCalendarId(Number(e.target.value))}>
            {calendars.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.members.length > 1 ? 'общий' : 'личный'})
              </option>
            ))}
          </select>
        </label>
        <div className="trow" style={{ marginTop: 16 }}>
          <div>На весь день</div>
          <Switch checked={allDay} onChange={setAllDay} label="На весь день" />
        </div>
        <div className="trow" style={{ marginTop: 10 }}>
          <div>
            На несколько дней
            <small className="hint-text" style={{ display: 'block', margin: 0 }}>В месяце покажется штриховкой на фоне дней</small>
          </div>
          <Switch
            checked={allDay && dateTo > date}
            onChange={(on) => {
              setAllDay(on)
              setDateTo(on ? isoLocal(addDays(parseDay(date), 1)) : date)
            }}
            label="На несколько дней"
          />
        </div>
        <div className="fld two">
          <label>
            {allDay ? 'С' : 'Дата'}
            <input type="date" value={date} onChange={(e) => (setDate(e.target.value), dateTo < e.target.value && setDateTo(e.target.value))} required />
          </label>
          {allDay ? (
            <label>
              По
              <input type="date" value={dateTo} min={date} onChange={(e) => setDateTo(e.target.value)} required />
            </label>
          ) : (
            <span />
          )}
        </div>
        {!allDay && (
          <div className="fld two">
            <div>
              Начало
              <TimeField value={from} onChange={changeFrom} label="Начало" />
            </div>
            <div>
              Конец
              <TimeField value={to} onChange={setTo} label="Конец" after={from} />
            </div>
          </div>
        )}
        <div className="fld">
          Место
          <PlaceField value={place} onChange={setPlace} />
        </div>
        <label className="fld">
          Заметка
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Необязательно" maxLength={200} />
        </label>
        {people.length > 1 && (
          <div className="fld">
            Отметить участников
            <div className="ment">
              {people.map((p) => (
                <button key={p.user_id} type="button" className={`mchip${mentions.includes(p.user_id) ? ' on' : ''}`} aria-pressed={mentions.includes(p.user_id)} onClick={() => toggleMention(p.user_id)}>
                  <Person name={p.display_name} color={p.color} id={p.user_id} size={22} />
                  {p.display_name}
                  {p.user_id === me.id ? ' (я)' : ''}
                </button>
              ))}
            </div>
            <span className="hint">Отмеченным придёт уведомление, если они его включили.</span>
          </div>
        )}
        {calendar && (
          <div className="fld">
            Файлы
            <EventFiles
                items={files}
              eventId={event?.id}
              canRemove={canRemoveFile}
              onAdd={(a) => setFiles((list) => [...list, a])}
              onRemove={(a) => setFiles((list) => list.filter((f) => f.file_id !== a.file_id))}
              me={me.id}
            />
          </div>
        )}
        <p className="hint-text">Событие увидят все, у кого есть доступ к выбранному календарю.</p>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="fbtns">
          <button className="btn" disabled={busy || !calendarId}>
            Сохранить
          </button>
          <button type="button" className="btn ghost" onClick={onClose}>
            Отмена
          </button>
          <span className="sp" />
          {event && (
            <button type="button" className="mini danger" onClick={remove}>
              Удалить событие
            </button>
          )}
        </div>
      </form>
    </Dialog>
  )
}
