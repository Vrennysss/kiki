import type { CalEvent } from '../api/types'

export const DAY_NAMES = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
export const HOUR_PX = 56

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

export function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, d.getHours(), d.getMinutes())
}

/** Понедельник недели, в которую попадает день. */
export function startOfWeek(d: Date): Date {
  const day = (d.getDay() + 6) % 7
  return addDays(startOfDay(d), -day)
}

export function fmtTime(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/** «12–18 октября» или «28 сентября – 4 октября». */
export function fmtWeek(weekStart: Date): string {
  const end = addDays(weekStart, 6)
  // месяц в родительном падеже («октября»): его даёт только форма с числом
  const month = (d: Date) => d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }).replace(/^\d+\s*/, '')
  return weekStart.getMonth() === end.getMonth()
    ? `${weekStart.getDate()}–${end.getDate()} ${month(end)}`
    : `${weekStart.getDate()} ${month(weekStart)} – ${end.getDate()} ${month(end)}`
}

export interface Segment {
  ev: CalEvent
  /** Номер дня недели, 0 это понедельник. */
  day: number
  /** Часы от полуночи, дробные. */
  start: number
  end: number
  col: number
  cols: number
}

const hoursOf = (t: Date, midnight: Date) => (t.getTime() - midnight.getTime()) / 3_600_000

/** Режет события по дням диапазона из `days` дней: ночное событие даёт два отрезка. События на весь день не включаются. */
export function segmentsForRange(events: CalEvent[], start: Date, days: number): Segment[] {
  const out: Segment[] = []
  for (const ev of events) {
    if (ev.all_day) continue
    const s = new Date(ev.starts_at)
    const e = new Date(ev.ends_at)
    for (let day = 0; day < days; day++) {
      const from = addDays(start, day)
      const to = addDays(start, day + 1)
      if (e <= from || s >= to) continue
      const a = s > from ? s : from
      const b = e < to ? e : to
      out.push({ ev, day, start: hoursOf(a, from), end: hoursOf(b, from), col: 0, cols: 1 })
    }
  }
  return out
}

/** То же для недели из семи дней. */
export const segmentsForWeek = (events: CalEvent[], weekStart: Date): Segment[] => segmentsForRange(events, weekStart, 7)

/** Раскладывает пересекающиеся отрезки одного дня по колонкам рядом друг с другом. */
export function layoutSegments(segments: Segment[]): Segment[] {
  const byDay = new Map<number, Segment[]>()
  for (const s of segments) byDay.set(s.day, [...(byDay.get(s.day) ?? []), s])
  for (const list of byDay.values()) {
    list.sort((a, b) => a.start - b.start || a.end - b.end)
    let cluster: Segment[] = []
    let clusterEnd = -1
    const flush = () => {
      const cols: number[] = []
      for (const seg of cluster) {
        let k = cols.findIndex((end) => end <= seg.start)
        if (k < 0) {
          k = cols.length
          cols.push(0)
        }
        cols[k] = seg.end
        seg.col = k
      }
      cluster.forEach((seg) => (seg.cols = cols.length))
      cluster = []
    }
    for (const seg of list) {
      if (seg.start >= clusterEnd) {
        flush()
        clusterEnd = -1
      }
      cluster.push(seg)
      clusterEnd = Math.max(clusterEnd, seg.end)
    }
    flush()
  }
  return segments
}

/** Сколько пар событий пересекаются по времени. */
export function conflictPairs(segments: Segment[]): [Segment, Segment][] {
  const pairs: [Segment, Segment][] = []
  for (let i = 0; i < segments.length; i++)
    for (let j = i + 1; j < segments.length; j++) {
      const a = segments[i]
      const b = segments[j]
      if (a.day === b.day && a.start < b.end && b.start < a.end) pairs.push([a, b])
    }
  return pairs
}

/** Номер дня недели (0..6) для даты внутри недели, иначе null. */
export function dayIndex(d: Date, weekStart: Date): number | null {
  const diff = Math.round((startOfDay(d).getTime() - weekStart.getTime()) / 86_400_000)
  return diff >= 0 && diff <= 6 ? diff : null
}

/** Дата и время из полей формы в ISO с часовым поясом браузера. */
export function localToIso(date: string, time: string): string {
  const [y, m, d] = date.split('-').map(Number)
  const [h, min] = time.split(':').map(Number)
  return new Date(y, m - 1, d, h, min).toISOString()
}
