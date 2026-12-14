import type { ReactNode } from 'react'

/**
 * Значки для списков, календарей, вишлистов и зон: мягкие округлые силуэты без контура, как сам KIKI.
 * Основная форма красится в текущий цвет (currentColor), детали это светлые «вырезы» (--mark-detail).
 * Ключи совпадают с backend/core/icons.py.
 */
const D = 'var(--mark-detail)'

interface Def {
  label: string
  body: ReactNode
}

export const MARKS: Record<string, Def> = {
  home: {
    label: 'Дом',
    body: (
      <>
        <path d="M12 3.2 3.4 10.6a1 1 0 0 0 .65 1.76H5V19a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6.64h.95a1 1 0 0 0 .65-1.76z" />
        <rect x="10" y="14" width="4" height="7" rx="1.6" fill={D} />
      </>
    ),
  },
  heart: {
    label: 'Сердце',
    body: <path d="M12 20.5c-.4 0-.8-.15-1.1-.4C6.2 16.3 3 13.4 3 9.6 3 6.9 5.1 5 7.6 5c1.7 0 3.4.9 4.4 2.4C13 5.9 14.7 5 16.4 5 18.9 5 21 6.9 21 9.6c0 3.8-3.2 6.7-7.9 10.5-.3.25-.7.4-1.1.4z" />,
  },
  work: {
    label: 'Работа',
    body: (
      <>
        <rect x="3" y="8" width="18" height="12.5" rx="3.2" />
        <path d="M9 8V6.6A1.6 1.6 0 0 1 10.6 5h2.8A1.6 1.6 0 0 1 15 6.6V8h-1.8V6.8h-2.4V8z" />
        <rect x="10.4" y="12.6" width="3.2" height="2.6" rx="1" fill={D} />
      </>
    ),
  },
  cake: {
    label: 'Праздник',
    body: (
      <>
        <rect x="4" y="11" width="16" height="9.5" rx="3" />
        <path d="M4 14.4c2 0 2-1.5 4-1.5s2 1.5 4 1.5 2-1.5 4-1.5 2 1.5 4 1.5V16.6H4z" fill={D} />
        <rect x="11" y="6.4" width="2" height="4" rx="1" />
        <ellipse cx="12" cy="4.4" rx="1.4" ry="1.9" />
      </>
    ),
  },
  plane: {
    label: 'Поездки',
    body: <path d="M21 11.2 14 8.5V4.6a2 2 0 0 0-4 0v3.9L3 11.2v2.1l7-1.4v3.8l-2.2 1.7v1.8l4.2-1.1 4.2 1.1v-1.8L14 15.7v-3.8l7 1.4z" />,
  },
  school: {
    label: 'Учёба',
    body: (
      <>
        <path d="M11.2 4.1 2.6 8.6a.8.8 0 0 0 0 1.4l8.6 4.5a1.7 1.7 0 0 0 1.6 0L21.4 10a.8.8 0 0 0 0-1.4l-8.6-4.5a1.7 1.7 0 0 0-1.6 0z" />
        <path d="M6 12.6v3.4c0 1.7 2.7 3.4 6 3.4s6-1.7 6-3.4v-3.4l-4.4 2.3a3.4 3.4 0 0 1-3.2 0z" />
        <rect x="20.2" y="10" width="1.8" height="6" rx=".9" />
      </>
    ),
  },
  paw: {
    label: 'Питомцы',
    body: (
      <>
        <circle cx="5.8" cy="10.8" r="2.1" />
        <circle cx="9.8" cy="6.6" r="2.2" />
        <circle cx="14.2" cy="6.6" r="2.2" />
        <circle cx="18.2" cy="10.8" r="2.1" />
        <path d="M12 11.4c-3 0-5.6 2.7-5.6 5 0 1.6 1.3 2.4 2.7 2.4 1 0 1.8-.5 2.9-.5s1.9.5 2.9.5c1.4 0 2.7-.8 2.7-2.4 0-2.3-2.6-5-5.6-5z" />
      </>
    ),
  },
  sport: {
    label: 'Спорт',
    body: (
      <>
        <rect x="8" y="10.8" width="8" height="2.4" rx="1.2" />
        <rect x="2.6" y="8.4" width="3" height="7.2" rx="1.5" />
        <rect x="5.2" y="6.4" width="3.2" height="11.2" rx="1.6" />
        <rect x="15.6" y="6.4" width="3.2" height="11.2" rx="1.6" />
        <rect x="18.4" y="8.4" width="3" height="7.2" rx="1.5" />
      </>
    ),
  },
  health: {
    label: 'Здоровье',
    body: (
      <g transform="rotate(-45 12 12)">
        <rect x="1.6" y="6.8" width="20.8" height="10.4" rx="5.2" />
        <path d="M12 6.8h5.2a5.2 5.2 0 0 1 0 10.4H12z" fill={D} />
      </g>
    ),
  },
  car: {
    label: 'Авто',
    body: (
      <>
        <path d="M4.6 10.5 6.2 6.4A2.4 2.4 0 0 1 8.4 5h7.2a2.4 2.4 0 0 1 2.2 1.4l1.6 4.1A2.4 2.4 0 0 1 21 12.7V17a1.5 1.5 0 0 1-1.5 1.5h-1V19a1.5 1.5 0 0 1-3 0v-.5h-7V19a1.5 1.5 0 0 1-3 0v-.5h-1A1.5 1.5 0 0 1 3 17v-4.3a2.4 2.4 0 0 1 1.6-2.2z" />
        <path d="M7.6 7.2h8.8l1.1 3H6.5z" fill={D} />
        <circle cx="7.2" cy="14.2" r="1.3" fill={D} />
        <circle cx="16.8" cy="14.2" r="1.3" fill={D} />
      </>
    ),
  },
  cart: {
    label: 'Покупки',
    body: (
      <>
        <path d="M3 4.6h2.1a1 1 0 0 1 .97.76l.5 2.04H20a1 1 0 0 1 .97 1.25l-1.5 6A1.6 1.6 0 0 1 17.9 16H8.5a1.6 1.6 0 0 1-1.55-1.2L4.4 6.4H3z" />
        <circle cx="9.2" cy="19.2" r="1.8" />
        <circle cx="17" cy="19.2" r="1.8" />
      </>
    ),
  },
  tree: {
    label: 'Ёлка',
    body: (
      <>
        <path d="M12 2.5c.5 0 .8.3 1.1.7l4.5 6.2c.4.6 0 1.4-.8 1.4h-1.1l3.4 4.7c.4.6 0 1.4-.8 1.4H5.7c-.8 0-1.2-.8-.8-1.4l3.4-4.7H7.2c-.8 0-1.2-.8-.8-1.4l4.5-6.2c.3-.4.6-.7 1.1-.7z" />
        <rect x="10.4" y="18" width="3.2" height="3.4" rx="1" />
      </>
    ),
  },
  cup: {
    label: 'Встречи',
    body: (
      <>
        <path d="M3.6 8h12.4v5.6A5.4 5.4 0 0 1 10.6 19H9a5.4 5.4 0 0 1-5.4-5.4z" />
        <path d="M16 9.4h1.4a2.7 2.7 0 0 1 0 5.4H16v-1.8h1.4a.9.9 0 0 0 0-1.8H16z" />
        <rect x="3" y="19.8" width="14" height="1.8" rx=".9" />
        <rect x="7" y="3.4" width="1.8" height="2.8" rx=".9" />
        <rect x="10.8" y="3.4" width="1.8" height="2.8" rx=".9" />
      </>
    ),
  },
  music: {
    label: 'Музыка',
    body: (
      <>
        <rect x="9" y="5" width="2.2" height="12" rx="1.1" />
        <rect x="16.8" y="3.8" width="2.2" height="10.8" rx="1.1" />
        <path d="M11.2 5.2 19 3.4v3.2l-7.8 1.8z" />
        <circle cx="7.4" cy="17.4" r="3" />
        <circle cx="15.2" cy="15" r="3" />
      </>
    ),
  },
  game: {
    label: 'Игры',
    body: (
      <>
        <path d="M7 7h10a5 5 0 0 1 4.9 4l.9 4.5a2.8 2.8 0 0 1-4.8 2.4L16 15.5H8l-2 2.4a2.8 2.8 0 0 1-4.8-2.4L2.1 11A5 5 0 0 1 7 7z" />
        <rect x="5.6" y="10.2" width="5" height="1.7" rx=".85" fill={D} />
        <rect x="7.3" y="8.5" width="1.7" height="5" rx=".85" fill={D} />
        <circle cx="15.8" cy="10.2" r="1.2" fill={D} />
        <circle cx="18.4" cy="12.4" r="1.2" fill={D} />
      </>
    ),
  },
  book: {
    label: 'Книги',
    body: (
      <>
        <path d="M12 6.2C10.4 5 8 4.5 4.8 4.8a1.3 1.3 0 0 0-1.2 1.3v11.2c0 .8.7 1.4 1.5 1.3 2.7-.2 4.7.2 6.2 1.3.4.3.9.3 1.4 0 1.5-1.1 3.5-1.5 6.2-1.3.8.1 1.5-.5 1.5-1.3V6.1a1.3 1.3 0 0 0-1.2-1.3C16 4.5 13.6 5 12 6.2z" />
        <rect x="11.2" y="7.4" width="1.6" height="11.6" rx=".8" fill={D} />
      </>
    ),
  },
  camera: {
    label: 'Фото',
    body: (
      <>
        <rect x="2.5" y="7" width="19" height="13" rx="3.6" />
        <rect x="8.4" y="4.2" width="7.2" height="4.4" rx="1.8" />
        <circle cx="12" cy="13.6" r="4.3" fill={D} />
        <circle cx="12" cy="13.6" r="2.3" />
      </>
    ),
  },
  star: {
    label: 'Звезда',
    body: <path d="M12 3.2c.4 0 .8.25 1 .65l2.1 4.3 4.7.7c.9.1 1.3 1.2.6 1.8l-3.4 3.3.8 4.7c.15.9-.8 1.6-1.6 1.2L12 17.6l-4.2 2.2c-.8.4-1.75-.3-1.6-1.2l.8-4.7-3.4-3.3c-.65-.6-.3-1.7.6-1.8l4.7-.7 2.1-4.3c.2-.4.6-.65 1-.65z" />,
  },
  sun: {
    label: 'Отпуск',
    body: (
      <>
        <circle cx="12" cy="12" r="4.6" />
        {Array.from({ length: 8 }, (_, i) => (
          <rect key={i} x="11" y="2.4" width="2" height="3.6" rx="1" transform={`rotate(${i * 45} 12 12)`} />
        ))}
      </>
    ),
  },
  moon: {
    label: 'Ночь',
    body: <path d="M20.2 14.6A8.4 8.4 0 0 1 9.4 3.8a.8.8 0 0 0-1-1A9.6 9.6 0 1 0 21.2 15.6a.8.8 0 0 0-1-1z" />,
  },
  baby: {
    label: 'Малыш',
    body: (
      <>
        <circle cx="12" cy="12.6" r="8.4" />
        <path d="M12.2 2.6c-1.4 0-2.3.9-2.3 1.9 0 .6.5 1 1.1.8.5-.2.8 0 1 .2.5.5 1.6.3 1.8-.6.2-1.2-.6-2.3-1.6-2.3z" />
        <ellipse cx="9" cy="12" rx="1.1" ry="1.5" fill={D} />
        <ellipse cx="15" cy="12" rx="1.1" ry="1.5" fill={D} />
      </>
    ),
  },
  gift: {
    label: 'Подарки',
    body: (
      <>
        <rect x="4" y="11" width="16" height="10" rx="2.6" />
        <rect x="3" y="8" width="18" height="4.2" rx="1.7" />
        <rect x="10.8" y="8" width="2.4" height="13" rx="1" fill={D} />
        <path d="M12 8C9 8 7 7 7 5.6 7 4.6 7.8 4 8.7 4 10.3 4 11.6 5.6 12 8zM12 8c3 0 5-1 5-2.4 0-1-.8-1.6-1.7-1.6C13.7 4 12.4 5.6 12 8z" />
      </>
    ),
  },
  tooth: {
    label: 'Зубы',
    body: <path d="M12 5.2c-1.2-1-2.5-1.4-3.9-1.2C5.7 4.4 4.3 6.4 4.5 9c.15 1.6.7 2.8 1.2 4.4.4 1.4.5 3 .9 4.5.3 1.1 1 1.9 1.9 1.9 1.6 0 1.6-3.7 3.5-3.7s1.9 3.7 3.5 3.7c.9 0 1.6-.8 1.9-1.9.4-1.5.5-3.1.9-4.5.5-1.6 1.05-2.8 1.2-4.4.2-2.6-1.2-4.6-3.6-5-1.4-.2-2.7.2-3.9 1.2z" />,
  },
  wrench: {
    label: 'Ремонт',
    body: <path d="M19.8 6.2l-3.1 3.1-2.4-.6-.6-2.4 3.1-3.1a5.2 5.2 0 0 0-6.4 6.9L3.3 17.6a2 2 0 0 0 2.9 2.9l6.5-6.5a5.2 5.2 0 0 0 7.1-7.8z" />,
  },
  ball: {
    label: 'Мяч',
    body: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 8.2l3.4 2.5-1.3 4h-4.2l-1.3-4z" fill={D} />
      </>
    ),
  },
  leaf: {
    label: 'Сад',
    body: (
      <>
        <path d="M20 4c-9 0-14 4-14 10 0 1.6.5 3 1.3 4.1L5 20.4a1 1 0 0 0 1.4 1.4l2.3-2.3C9.8 20.4 11.2 21 13 21c6 0 8-6 7-17z" />
        <path d="M8.6 17.4c2-4 5-7 9-9" fill="none" stroke={D} strokeWidth="1.7" strokeLinecap="round" />
      </>
    ),
  },
  coin: {
    label: 'Деньги',
    body: (
      <>
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="12" r="5.6" fill="none" stroke={D} strokeWidth="1.7" />
        <rect x="11.1" y="8.8" width="1.8" height="6.4" rx=".9" fill={D} />
      </>
    ),
  },
  pin: {
    label: 'Места',
    body: (
      <>
        <path d="M12 2.5a6.8 6.8 0 0 0-6.8 6.8c0 4.9 5.6 10.6 6.2 11.2.35.35.85.35 1.2 0 .6-.6 6.2-6.3 6.2-11.2A6.8 6.8 0 0 0 12 2.5z" />
        <circle cx="12" cy="9.3" r="2.6" fill={D} />
      </>
    ),
  },
  film: {
    label: 'Кино',
    body: (
      <>
        <rect x="3" y="5.5" width="18" height="13" rx="3.6" />
        <path d="M10 9.4v5.2a.6.6 0 0 0 .9.5l4.3-2.6a.6.6 0 0 0 0-1l-4.3-2.6a.6.6 0 0 0-.9.5z" fill={D} />
      </>
    ),
  },
  bell: {
    label: 'Напоминания',
    body: (
      <>
        <path d="M12 3a6 6 0 0 0-6 6v3.3L4.6 15a1.4 1.4 0 0 0 1.2 2.1h12.4a1.4 1.4 0 0 0 1.2-2.1L18 12.3V9a6 6 0 0 0-6-6z" />
        <circle cx="12" cy="19.4" r="2.1" />
      </>
    ),
  },
  people: {
    label: 'Друзья',
    body: (
      <>
        <circle cx="8.5" cy="8" r="3.3" />
        <circle cx="16.4" cy="8.8" r="2.8" />
        <path d="M2.6 19c0-3.2 2.6-5.4 5.9-5.4s5.9 2.2 5.9 5.4a1 1 0 0 1-1 1H3.6a1 1 0 0 1-1-1z" />
        <path d="M15.4 13.8c3 0 5 1.8 5 4.6a.9.9 0 0 1-.9.9h-4.2c.1-.4.1-.8.1-1.2 0-1.7-.5-3.2-1.3-4.3z" />
      </>
    ),
  },
}

export const MARK_KEYS = Object.keys(MARKS)

/** Значок по ключу. Пустой или незнакомый ключ ничего не рисует. */
export function Mark({ name, color, className = '', title }: { name?: string | null; color?: string; className?: string; title?: string }) {
  const def = name ? MARKS[name] : undefined
  if (!def) return null
  return (
    <svg className={`mrk${color ? ` c-${color}` : ''} ${className}`.trim()} viewBox="0 0 24 24" fill="currentColor" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      {def.body}
    </svg>
  )
}

/** Выбор значка: «без значка» и сетка всех значков. */
export function MarkPicker({ value, onChange }: { value: string; onChange: (key: string) => void }) {
  return (
    <div className="mpick" role="group" aria-label="Значок">
      <button type="button" className={`mp none${value === '' ? ' on' : ''}`} aria-pressed={value === ''} onClick={() => onChange('')} title="Без значка">
        <span>нет</span>
      </button>
      {MARK_KEYS.map((key) => (
        <button key={key} type="button" className={`mp${value === key ? ' on' : ''}`} aria-pressed={value === key} onClick={() => onChange(key)} title={MARKS[key].label} aria-label={MARKS[key].label}>
          <Mark name={key} />
        </button>
      ))}
    </div>
  )
}
