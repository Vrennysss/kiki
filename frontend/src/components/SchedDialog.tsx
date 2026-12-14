import { useEffect, useState, type FormEvent } from 'react'
import { errText } from '../api/client'
import type { Sched, SchedType } from '../api/types'
import { isoLocal } from '../lib/dates'
import { Dialog } from './Dialog'
import { Seg } from './controls'

interface Props {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  /** У задачи нет периода: только дата. */
  allowPeriod: boolean
  initial: Sched
  onSave: (s: Sched) => Promise<boolean | void> | boolean | void
}

/** Срок списка или задачи: без срока, на дату или период. */
export function SchedDialog({ open, onClose, title, subtitle, allowPeriod, initial, onSave }: Props) {
  const [type, setType] = useState<SchedType>('none')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setType(initial.type)
    setFrom(initial.from ?? isoLocal())
    setTo(initial.to ?? initial.from ?? isoLocal())
    setError('')
  }, [open, initial])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (type !== 'none' && !from) return setError('Выберите дату')
    if (type === 'period' && (!to || to < from)) return setError('Конец периода не может быть раньше начала')
    setError('')
    setBusy(true)
    try {
      const ok = await onSave(type === 'none' ? { type, from: null, to: null } : { type, from, to: type === 'period' ? to : null })
      if (ok !== false) onClose()
    } catch (err) {
      setError(errText(err))
    } finally {
      setBusy(false)
    }
  }

  const options: [SchedType, string][] = [['none', 'Без срока'], ['date', 'На дату'], ...(allowPeriod ? ([['period', 'Период']] as [SchedType, string][]) : [])]
  const hint =
    type === 'period'
      ? 'Период значит «успеть когда-нибудь в эти дни». Задачи списка появятся на «Сегодня» внутри периода.'
      : type === 'date'
        ? 'Список намечен на этот день. Он появится на «Сегодня» именно тогда.'
        : 'Без срока список живёт сам по себе.'

  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <form onSubmit={submit}>
        <h2>{title}</h2>
        {subtitle && <p className="sub">{subtitle}</p>}
        <div style={{ marginTop: 16 }}>
          <Seg value={type} options={options} onChange={setType} label="Тип срока" />
        </div>
        {type !== 'none' && (
          <div className="fld two">
            <label>
              {type === 'period' ? 'С' : 'Дата'}
              <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} required />
            </label>
            {type === 'period' && (
              <label>
                По
                <input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} required />
              </label>
            )}
          </div>
        )}
        {allowPeriod && <p className="hint-text">{hint}</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="fbtns">
          <button className="btn" disabled={busy}>
            Сохранить
          </button>
          <button type="button" className="btn ghost" onClick={onClose}>
            Отмена
          </button>
        </div>
      </form>
    </Dialog>
  )
}
