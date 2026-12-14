import { fmtD, isoLocal, parseIso, plural } from './dates'

export type RepeatKind = 'weekly' | 'monthly' | 'interval'

/** Правило повтора задачи. days: у weekly это 0..6 (0 понедельник), у monthly 1..31 и -1 («последний день»). */
export interface Repeat {
  type: RepeatKind
  days: number[]
  every: number
  until: string | null
}

export const WEEKDAYS = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс']
export const WEEKDAYS_LONG = ['понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота', 'воскресенье']

const same = (a: number[], b: number[]) => a.length === b.length && a.every((v, i) => v === b[i])

/** «каждый день», «по будням», «по пн, ср, пт», «1, 15 числа», «каждые 3 дня» (+ «до 31 дек»). */
export function repeatText(r: Repeat): string {
  let text: string
  if (r.type === 'weekly') {
    const d = [...r.days].sort((a, b) => a - b)
    text = d.length === 7 ? 'каждый день' : same(d, [0, 1, 2, 3, 4]) ? 'по будням' : same(d, [5, 6]) ? 'по выходным' : `по ${d.map((i) => WEEKDAYS[i]).join(', ')}`
  } else if (r.type === 'monthly') {
    const nums = [...r.days].filter((d) => d > 0).sort((a, b) => a - b)
    const last = r.days.includes(-1)
    const part = nums.length ? `${nums.join(', ')} числа${last ? ' и ' : ' каждого месяца'}` : ''
    text = `${part}${last ? 'в последний день месяца' : ''}`
  } else {
    text = r.every <= 1 ? 'каждый день' : `каждые ${plural(r.every, 'день', 'дня', 'дней')}`
  }
  return r.until ? `${text} до ${fmtD(r.until)}` : text
}

/** Выпадает ли повтор на день. Зеркало backend/tasks/repeat.py. */
export function occursOn(r: Repeat, startIso: string, dayIso: string): boolean {
  if (dayIso < startIso || (r.until && dayIso > r.until)) return false
  const day = parseIso(dayIso)
  if (r.type === 'weekly') return r.days.includes((day.getDay() + 6) % 7)
  if (r.type === 'monthly') {
    const last = new Date(day.getFullYear(), day.getMonth() + 1, 0).getDate()
    return r.days.includes(day.getDate()) || (r.days.includes(-1) && day.getDate() === last) || (day.getDate() === last && r.days.some((d) => d > last))
  }
  const diff = Math.round((day.getTime() - parseIso(startIso).getTime()) / 86_400_000)
  return diff % Math.max(1, r.every) === 0
}

/** Ближайшие n повторов начиная с дня fromIso (он тоже считается). Ищет не дальше двух лет. */
export function upcoming(r: Repeat, startIso: string, fromIso: string, n = 4): string[] {
  const out: string[] = []
  const d = parseIso(fromIso < startIso ? startIso : fromIso)
  for (let i = 0; i < 740 && out.length < n; i++) {
    const iso = isoLocal(d)
    if (r.until && iso > r.until) break
    if (occursOn(r, startIso, iso)) out.push(iso)
    d.setDate(d.getDate() + 1)
  }
  return out
}

/** Правило пригодно для отправки: выбран хотя бы один день, период не пустой, конец не раньше начала. */
export function repeatError(r: Repeat, startIso: string): string {
  if (r.type === 'weekly' && r.days.length === 0) return 'Выберите хотя бы один день недели'
  if (r.type === 'monthly' && r.days.length === 0) return 'Выберите хотя бы одно число месяца'
  if (r.type === 'interval' && (!Number.isInteger(r.every) || r.every < 1 || r.every > 365)) return 'Повтор через 1–365 дней'
  if (r.until && r.until < startIso) return 'Конец повтора не может быть раньше начала'
  return ''
}
