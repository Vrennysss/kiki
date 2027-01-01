import { createPortal } from 'react-dom'
import type { DayItem } from '../lib/month'
import { CalMarker } from './CalMarker'

interface Props {
  item: DayItem
  day: Date
  /** Положение элемента на экране. */
  anchor: DOMRect
}

const HALF = 160

const KIND_LABEL: Record<DayItem['kind'], string> = {
  event: 'Событие',
  task: 'Задача',
  list: 'Список',
  birthday: 'День рождения',
}

/** Всплывающая подсказка при наведении на событие, задачу или список в сетке месяца. */
export function CalendarItemTip({ item, day, anchor }: Props) {
  const cx = Math.min(Math.max(anchor.left + anchor.width / 2, HALF), window.innerWidth - HALF)
  const below = anchor.top < 140
  const style = {
    left: cx,
    top: below ? anchor.bottom + 10 : anchor.top - 10,
    ['--tail' as string]: `${anchor.left + anchor.width / 2 - cx}px`,
  }
  const dateStr = day.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })

  return createPortal(
    <div className={`ci-tip c-${item.color}${below ? ' below' : ''}${item.done ? ' done' : ''}`} style={style} role="tooltip">
      <div className="ci-tip-head">
        <CalMarker color={item.color} size={10} className="ci-tip-mk" />
        <span className="ci-tip-kind">{KIND_LABEL[item.kind]}</span>
        {item.done && <span className="ci-tip-done">Выполнено</span>}
      </div>
      <b className="ci-tip-title">{item.label}</b>
      <small className="ci-tip-meta">{item.time ? `${item.time} · ` : ''}{dateStr}</small>
    </div>,
    document.body,
  )
}
