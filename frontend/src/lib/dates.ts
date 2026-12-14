import type { Sched } from '../api/types'

const pad = (n: number) => String(n).padStart(2, '0')

/** Дата в формате ГГГГ-ММ-ДД по местному времени, без сдвига часовых поясов. */
export function isoLocal(d = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function parseIso(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** «15 окт» */
export function fmtD(iso: string): string {
  return parseIso(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }).replace('.', '')
}

/** «17 окт», «12–23 окт» или «28 окт – 3 нояб». Пустая строка, если срока нет. */
export function schedText(s: Sched): string {
  if (s.type === 'none' || !s.from) return ''
  if (s.type === 'date' || !s.to) return fmtD(s.from)
  return s.from.slice(5, 7) === s.to.slice(5, 7) ? `${Number(s.from.slice(8))}–${fmtD(s.to)}` : `${fmtD(s.from)} – ${fmtD(s.to)}`
}

export function inSched(s: Sched, iso: string): boolean {
  if (s.type === 'date') return s.from === iso
  if (s.type === 'period') return !!s.from && !!s.to && s.from <= iso && iso <= s.to
  return false
}

/** «3 задачи», «5 задач», «1 задача» */
export function plural(n: number, one: string, few: string, many: string): string {
  const m = n % 10
  const h = n % 100
  return `${n} ${m === 1 && h !== 11 ? one : m >= 2 && m <= 4 && (h < 10 || h >= 20) ? few : many}`
}
