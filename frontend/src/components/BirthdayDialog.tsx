import { useEffect, useState, type FormEvent } from 'react'
import { api, errText } from '../api/client'
import type { Birthday } from '../api/types'
import { kDenied, kReact } from '../kiki/runtime'
import { isoLocal } from '../lib/dates'
import { useBirthdays } from '../store/birthdays'
import { useUi } from '../store/ui'
import { Dialog } from './Dialog'
import { Switch } from './controls'

interface Props {
  open: boolean
  onClose: () => void
  /** null: добавляем нового человека. */
  birthday: Birthday | null
}

const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря']

/** Добавление и правка дня рождения: имя, число и месяц, год по желанию. */
export function BirthdayDialog({ open, onClose, birthday }: Props) {
  const upsert = useBirthdays((s) => s.upsert)
  const toast = useUi((s) => s.toast)
  const [name, setName] = useState('')
  const [day, setDay] = useState(1)
  const [month, setMonth] = useState(1)
  const [withYear, setWithYear] = useState(false)
  const [year, setYear] = useState(1990)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setName(birthday?.name ?? '')
    setDay(birthday?.day ?? 1)
    setMonth(birthday?.month ?? 1)
    setWithYear(birthday?.year != null)
    setYear(birthday?.year ?? 1990)
    setNote(birthday?.note ?? '')
    setError('')
  }, [open, birthday])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return setError('Введите имя')
    const body = { name: name.trim(), day, month, year: withYear ? year : null, note: note.trim() }
    setBusy(true)
    try {
      const { data } = birthday ? await api.patch<Birthday>(`/birthdays/${birthday.id}/`, body) : await api.post<Birthday>('/birthdays/', body)
      upsert(data)
      toast(birthday ? 'День рождения сохранён' : 'День рождения добавлен')
      kReact(birthday ? 'nod' : 'cheer')
      onClose()
    } catch (err) {
      setError(errText(err))
      kDenied()
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title={birthday ? 'Изменить день рождения' : 'Новый день рождения'}>
      <form onSubmit={submit}>
        <h2>{birthday ? 'Изменить день рождения' : 'Новый день рождения'}</h2>
        <label className="fld">
          Имя
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required autoFocus />
        </label>
        <div className="fld two">
          <label>
            Число
            <input type="number" inputMode="numeric" min={1} max={31} value={day} onChange={(e) => setDay(Number(e.target.value))} required />
          </label>
          <label>
            Месяц
            <select value={month} onChange={(e) => setMonth(Number(e.target.value))}>
              {MONTHS.map((m, i) => (
                <option key={m} value={i + 1}>{m}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="trow" style={{ marginTop: 14 }}>
          <div>Знаю год рождения</div>
          <Switch checked={withYear} onChange={setWithYear} label="Знаю год рождения" />
        </div>
        {withYear ? (
          <label className="fld">
            Год
            <input type="number" inputMode="numeric" min={1900} max={Number(isoLocal().slice(0, 4))} value={year} onChange={(e) => setYear(Number(e.target.value))} required />
            <span className="hint">В календаре будет видно, сколько лет исполняется, а юбилеи подсветятся.</span>
          </label>
        ) : (
          <p className="hint-text">Без года в календаре будет только сам день рождения.</p>
        )}
        <label className="fld">
          Заметка
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder="Например, что подарить" />
        </label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="fbtns">
          <button className="btn" disabled={busy}>Сохранить</button>
          <button type="button" className="btn ghost" onClick={onClose}>Отмена</button>
        </div>
      </form>
    </Dialog>
  )
}