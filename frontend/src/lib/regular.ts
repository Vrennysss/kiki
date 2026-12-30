import type { SpaceColor, Task } from '../api/types'
import { isoLocal, parseIso } from './dates'
import { occursOn, repeatText, upcoming, WEEKDAYS, type Repeat } from './repeat'

export interface RegularHit {
  date: string
  task: Task
  overdue?: boolean
  daysOverdue?: number
}

export interface OverdueRegularHit extends RegularHit {
  overdue: true
  daysOverdue: number
}

export interface PastDeadlineOccurrence {
  id: number
  list_id: number
  date: string
  done: boolean
  repeat?: boolean
}

/** Ближайшие повторения регулярных задач за `days` дней начиная с `fromIso` (включительно), по порядку дат. */
export function upcomingRegular(tasks: Task[], fromIso: string, days = 7, limit = 8): RegularHit[] {
  const last = parseIso(fromIso)
  last.setDate(last.getDate() + days - 1)
  const lastIso = `${last.getFullYear()}-${String(last.getMonth() + 1).padStart(2, '0')}-${String(last.getDate()).padStart(2, '0')}`
  const hits: RegularHit[] = []
  for (const task of tasks) {
    if (!task.repeat || !task.date) continue
    for (const date of upcoming(task.repeat, task.date, fromIso, days)) {
      if (date <= lastIso) hits.push({ date, task })
    }
  }
  return hits.sort((a, b) => a.date.localeCompare(b.date) || a.task.title.localeCompare(b.task.title, 'ru')).slice(0, limit)
}

/**
 * Просроченные регулярные задачи до `todayIso`: берёт невыполненное прошлое вхождение из `task.occurrence`
 * и (если переданы) из прошлых дедлайнов `/deadlines/`, оставляя по одному самому свежему просроченному вхождению на задачу.
 */
export function overdueRegular(
  tasks: Task[],
  todayIso: string,
  pastDeadlines?: readonly PastDeadlineOccurrence[],
  limit = 5,
): OverdueRegularHit[] {
  const byTask = new Map<number, { task: Task; date: string }>()
  const taskMap = new Map<number, Task>()

  for (const task of tasks) {
    if (!task.repeat || !task.date) continue
    taskMap.set(task.id, task)
    if (task.occurrence && task.occurrence < todayIso && !task.done) {
      byTask.set(task.id, { task, date: task.occurrence })
    }
  }

  if (pastDeadlines) {
    for (const d of pastDeadlines) {
      if (!d.repeat || d.done || d.date >= todayIso) continue
      const task = taskMap.get(d.id)
      if (!task || task.list_id !== d.list_id || !task.date || d.date < task.date) continue
      const prev = byTask.get(task.id)
      if (!prev || d.date > prev.date) {
        byTask.set(task.id, { task, date: d.date })
      }
    }
  }

  const hits: OverdueRegularHit[] = []
  for (const { task, date } of byTask.values()) {
    const daysOverdue = Math.max(1, -daysUntil(date, todayIso))
    hits.push({ date, task, overdue: true, daysOverdue })
  }
  return hits
    .sort((a, b) => a.date.localeCompare(b.date) || a.task.title.localeCompare(b.task.title, 'ru'))
    .slice(0, limit)
}

/** «1 просрочена», «2 просрочены», «5 просрочено». */
export function pluralOverdue(n: number): string {
  const d = n % 10
  const dd = n % 100
  if (d === 1 && dd !== 11) return `${n} просрочена`
  if (d >= 2 && d <= 4 && (dd < 12 || dd > 14)) return `${n} просрочены`
  return `${n} просрочено`
}

/** «Сегодня», «Завтра» или «пт, 11 дек». */
export function dayLabel(iso: string, todayIso: string): string {
  const d = parseIso(iso)
  const diff = Math.round((d.getTime() - parseIso(todayIso).getTime()) / 86_400_000)
  if (diff === 0) return 'Сегодня'
  if (diff === 1) return 'Завтра'
  return shortDate(iso)
}

/** «пн, 14 дек»: без точек сокращений. */
export function shortDate(iso: string): string {
  return parseIso(iso).toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\.(?=,|$)/g, '')
}

/** Сколько дней от `todayIso` до `iso`. */
export function daysUntil(iso: string, todayIso: string): number {
  return Math.round((parseIso(iso).getTime() - parseIso(todayIso).getTime()) / 86_400_000)
}

/** 1 день, 2 дня, 5 дней, 11 дней, 21 день. */
export function daysWord(n: number): string {
  const d = n % 10
  const dd = n % 100
  if (d === 1 && dd !== 11) return 'день'
  if (d >= 2 && d <= 4 && (dd < 12 || dd > 14)) return 'дня'
  return 'дней'
}

/** «сегодня», «завтра» или «через N дней». */
export function untilLabel(iso: string, todayIso: string): string {
  const n = daysUntil(iso, todayIso)
  if (n <= 0) return 'сегодня'
  if (n === 1) return 'завтра'
  return `через ${n} ${daysWord(n)}`
}

/** Первые `count` повторов начиная с `fromIso`, как бы далеко они ни были (но не дальше `horizon` дней: годовые правила укладываются). */
export function nextRegular(tasks: Task[], fromIso: string, count = 5, horizon = 400): RegularHit[] {
  const hits: RegularHit[] = []
  const withRule = tasks.filter((t) => t.repeat && t.date)
  if (withRule.length === 0) return hits
  const d = parseIso(fromIso)
  for (let i = 0; i < horizon && hits.length < count; i++) {
    const date = isoLocal(d)
    const day = withRule.filter((t) => occursOn(t.repeat!, t.date!, date)).map((task) => ({ date, task }))
    hits.push(...day.sort((a, b) => a.task.title.localeCompare(b.task.title, 'ru')))
    d.setDate(d.getDate() + 1)
  }
  return hits.slice(0, count)
}
/** Все повторы в окне из `days` дней начиная с `fromIso` (он тоже считается): ленивая проверка день за днём, без списков на годы. */
export function regularInWindow(tasks: Task[], fromIso: string, days: number): RegularHit[] {
  const hits: RegularHit[] = []
  const withRule = tasks.filter((t) => t.repeat && t.date)
  const d = parseIso(fromIso)
  for (let i = 0; i < days; i++) {
    const date = isoLocal(d)
    for (const task of withRule) if (occursOn(task.repeat!, task.date!, date)) hits.push({ date, task })
    d.setDate(d.getDate() + 1)
  }
  return hits.sort((a, b) => a.date.localeCompare(b.date) || a.task.title.localeCompare(b.task.title, 'ru'))
}

export interface RegularDay {
  date: string
  hits: RegularHit[]
}

/** Группы по дням в хронологическом порядке; дни без повторов не выводятся. */
export function groupByDay(hits: RegularHit[]): RegularDay[] {
  const days: RegularDay[] = []
  for (const h of hits) {
    const last = days[days.length - 1]
    if (last && last.date === h.date) last.hits.push(h)
    else days.push({ date: h.date, hits: [h] })
  }
  return days
}

/** Пастельная палитра правил: порядок подобран так, чтобы соседние id получали непохожие цвета. */
export const RULE_COLORS: SpaceColor[] = ['mint', 'peach', 'lilac', 'sky', 'butter', 'rose']

/** Цвет правила: своего поля цвета у задачи нет, поэтому берём остаток от id. Один и тот же в календаре и в таблице. */
export function ruleColor(id: number): SpaceColor {
  const n = RULE_COLORS.length
  return RULE_COLORS[((Math.trunc(id) % n) + n) % n]
}

/** Правило закончилось: дата конца повтора уже прошла. */
export const ruleEnded = (t: Task, todayIso: string) => !!t.repeat?.until && t.repeat.until < todayIso

/** Ближайший повтор начиная с `todayIso` (он тоже считается) или null, если повторов больше не будет. */
export function nextOccurrence(t: Task, todayIso: string): string | null {
  if (!t.repeat || !t.date) return null
  return upcoming(t.repeat, t.date, todayIso, 1)[0] ?? null
}

/** Правила, которые выпадают на день, по алфавиту. */
export function rulesOn(tasks: Task[], dayIso: string): Task[] {
  return tasks.filter((t) => t.repeat && t.date && occursOn(t.repeat, t.date, dayIso)).sort((a, b) => a.title.localeCompare(b.title, 'ru'))
}

/** Короткое расписание для таблицы: «пн·ср·пт», «по будням», «1, 15 числа каждого месяца»; конец повтора выводится отдельно. */
export function schedShort(r: Repeat): string {
  const d = [...r.days].sort((a, b) => a - b)
  const plain = repeatText({ ...r, until: null })
  if (r.type === 'weekly' && plain.startsWith('по ') && !['по будням', 'по выходным'].includes(plain)) return d.map((i) => WEEKDAYS[i]).join('·')
  return plain
}

export interface CompactMeta {
  short: string
  full: string
}

const capFirst = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s)

/** Компактный код периодичности и полная расшифровка для тултипа. */
export function repeatCompact(r: Repeat): CompactMeta {
  const full = capFirst(repeatText(r))
  if (r.type === 'interval') {
    const n = Math.max(1, Math.trunc(r.every || 1))
    return { short: `${n}д`, full }
  }
  if (r.type === 'weekly') {
    const d = Array.from(new Set(r.days)).sort((a, b) => a - b)
    if (d.length === 7) return { short: '1д', full }
    if (d.length === 5 && d.every((v, i) => v === i)) return { short: 'будни', full }
    if (d.length === 1) return { short: capFirst(WEEKDAYS[d[0]] ?? '1н'), full }
    if (d.length === 2) return { short: `${capFirst(WEEKDAYS[d[0]] ?? '')}, ${capFirst(WEEKDAYS[d[1]] ?? '')}`, full }
    return { short: '1н', full }
  }
  const nums = Array.from(new Set(r.days.filter((x) => x > 0))).sort((a, b) => a - b)
  const last = r.days.includes(-1)
  if (nums.length === 1 && !last) return { short: `${nums[0]}-го`, full }
  if (nums.length === 0 && last) return { short: 'посл.', full }
  return { short: '1м', full }
}

/** Компактный отсчёт до даты повтора (включая просроченные) и полная расшифровка для тултипа. */
export function untilCompact(date: string, today: string, done = false, canEdit = true): CompactMeta {
  const n = daysUntil(date, today)
  if (n < 0) {
    const over = -n
    if (done) return { short: 'готово', full: `Выполнено (${shortDate(date)})` }
    return {
      short: `! -${over}д`,
      full: canEdit
        ? `Просрочено на ${over} ${daysWord(over)} — нажмите, чтобы отметить`
        : `Просрочено на ${over} ${daysWord(over)} (только просмотр)`,
    }
  }
  if (n === 0) {
    if (done) return { short: 'готово', full: 'Выполнено сегодня' }
    return {
      short: 'сегодня',
      full: canEdit ? 'Запланировано на сегодня — нажмите, чтобы отметить' : 'Запланировано на сегодня (только просмотр)',
    }
  }
  const dStr = shortDate(date)
  if (n === 1) return { short: '+1д', full: `Завтра, ${dStr}` }
  return { short: `+${n}д`, full: `Через ${n} ${daysWord(n)}, ${dStr}` }
}
