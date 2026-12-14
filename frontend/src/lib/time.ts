const pad = (n: number) => String(n).padStart(2, '0')

/** «9», «930», «9:30», «9.30», «09:30» в «09:30». Не время это null. */
export function parseTime(raw: string): string | null {
  const t = raw.trim().replace(/[.\-\s]/g, ':')
  let h: number
  let m: number
  const colon = /^(\d{1,2}):(\d{1,2})$/.exec(t)
  if (colon) {
    h = Number(colon[1])
    m = Number(colon[2])
    if (colon[2].length === 1 && m < 6) m *= 10 // «9:3» это 9:30
  } else if (/^\d{1,2}$/.test(t)) {
    h = Number(t)
    m = 0
  } else if (/^\d{3,4}$/.test(t)) {
    h = Number(t.slice(0, -2))
    m = Number(t.slice(-2))
  } else return null
  return h > 23 || m > 59 ? null : `${pad(h)}:${pad(m)}`
}

export const toMinutes = (t: string): number => {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}

/** Времена суток с шагом в минутах: 00:00, 00:30, … */
export function timeSlots(step = 30): string[] {
  const out: string[] = []
  for (let m = 0; m < 24 * 60; m += step) out.push(`${pad(Math.floor(m / 60))}:${pad(m % 60)}`)
  return out
}

/** «30 мин», «1 ч», «1,5 ч», «2 ч 15 мин». */
export function durationLabel(mins: number): string {
  if (mins < 60) return `${mins} мин`
  const h = Math.floor(mins / 60)
  const m = mins % 60
  if (m === 0) return `${h} ч`
  if (m === 30 && h < 10) return `${h},5 ч`
  return `${h} ч ${m} мин`
}
