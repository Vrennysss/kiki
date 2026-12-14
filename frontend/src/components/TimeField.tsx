import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { durationLabel, parseTime, timeSlots, toMinutes } from '../lib/time'

interface Props {
  value: string
  onChange: (v: string) => void
  label: string
  /** Для конца события: от какого времени считать длительность в подсказках. */
  after?: string
  step?: number
  disabled?: boolean
}

/** Время «ЧЧ:ММ»: можно набрать вручную или выбрать из списка в стиле сервиса (вместо системного окошка). */
export function TimeField({ value, onChange, label, after, step = 30, disabled }: Props) {
  const id = useId()
  const box = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<string | null>(null)
  const [cursor, setCursor] = useState(0)

  const slots = useMemo(() => {
    const base = timeSlots(step)
    // Сохранённое время не из сетки (например, 10:10) тоже должно быть в списке.
    if (value && !base.includes(value)) base.push(value)
    base.sort()
    // Конец события не раньше начала: раньше начала выбирать нечего.
    return after ? base.filter((t) => toMinutes(t) > toMinutes(after)) : base
  }, [step, value, after])

  const selected = Math.max(0, slots.indexOf(value))

  useEffect(() => {
    if (!open) return
    setCursor(selected)
    const el = list.current?.children[selected] as HTMLElement | undefined
    if (el && list.current) list.current.scrollTop = Math.max(0, el.offsetTop - list.current.clientHeight / 2 + el.clientHeight / 2)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) commit()
    }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, draft])

  function commit() {
    if (draft !== null) {
      const t = parseTime(draft)
      if (t) onChange(t)
    }
    setDraft(null)
    setOpen(false)
  }

  function pick(t: string) {
    onChange(t)
    setDraft(null)
    setOpen(false)
  }

  function move(next: number) {
    const i = Math.min(slots.length - 1, Math.max(0, next))
    setCursor(i)
    ;(list.current?.children[i] as HTMLElement | undefined)?.scrollIntoView?.({ block: 'nearest' })
  }

  function key(e: KeyboardEvent) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!open) return setOpen(true)
      move(cursor + (e.key === 'ArrowDown' ? 1 : -1))
    } else if (e.key === 'Enter') {
      e.preventDefault() // Enter в поле времени не отправляет форму
      if (open && draft === null) pick(slots[cursor])
      else commit()
    } else if (e.key === 'Escape' && open) {
      e.preventDefault() // закрывает список, а не весь диалог
      e.stopPropagation()
      setDraft(null)
      setOpen(false)
    } else if (e.key === 'Tab') {
      commit()
    }
  }

  const bad = draft !== null && draft !== '' && !parseTime(draft)

  return (
    <div className="tf" ref={box}>
      <input
        className={bad ? 'bad' : ''}
        role="combobox"
        aria-label={label}
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-autocomplete="none"
        aria-invalid={bad || undefined}
        inputMode="numeric"
        autoComplete="off"
        maxLength={5}
        disabled={disabled}
        value={draft ?? value}
        onFocus={(e) => {
          setOpen(true)
          e.currentTarget.select()
        }}
        onClick={() => setOpen(true)}
        onChange={(e) => {
          setDraft(e.target.value)
          setOpen(true)
        }}
        onBlur={() => {
          // Фокус ушёл не в список: принимаем набранное. Клики по списку обрабатывает pointerdown выше.
          if (!box.current?.contains(document.activeElement)) commit()
        }}
        onKeyDown={key}
      />
      {open && (
        <ul className="tf-list" id={`${id}-list`} role="listbox" aria-label={label} ref={list}>
          {slots.map((t, i) => (
            <li
              key={t}
              role="option"
              aria-selected={t === value}
              className={`${t === value ? 'on' : ''}${i === cursor ? ' cur' : ''}`}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => pick(t)}
              onPointerEnter={() => setCursor(i)}
            >
              <span>{t}</span>
              {after && <small>{durationLabel(toMinutes(t) - toMinutes(after))}</small>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
