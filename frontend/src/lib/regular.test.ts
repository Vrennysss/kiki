import { describe, expect, it } from 'vitest'
import type { Task } from '../api/types'
import { dayLabel, daysWord, groupByDay, nextOccurrence, nextRegular, regularInWindow, RULE_COLORS, ruleColor, ruleEnded, rulesOn, schedShort, shortDate, untilLabel, upcomingRegular } from './regular'

const task = (id: number, title: string, repeat: Task['repeat'], date: string): Task => ({
  id, list_id: 1, title, note: '', done: false, done_at: null, assignee_id: null, date, repeat, occurrence: null, created_at: '',
})

// 2026-12-07 это понедельник
const gym = task(1, 'Зал', { type: 'weekly', days: [0, 2], every: 1, until: null }, '2026-12-01')
const water = task(2, 'Полить цветы', { type: 'interval', days: [], every: 3, until: null }, '2026-12-07')

describe('upcomingRegular', () => {
  it('собирает повторения всех задач по порядку дат', () => {
    const hits = upcomingRegular([gym, water], '2026-12-07', 4)
    expect(hits.map((h) => `${h.date} ${h.task.title}`)).toEqual(['2026-12-07 Зал', '2026-12-07 Полить цветы', '2026-12-09 Зал', '2026-12-10 Полить цветы'])
  })
  it('режет по окну и лимиту, пропускает задачи без повтора', () => {
    const plain = task(3, 'Обычная', null, '2026-12-08')
    expect(upcomingRegular([plain], '2026-12-07')).toEqual([])
    expect(upcomingRegular([gym, water], '2026-12-07', 7, 2)).toHaveLength(2)
  })
})

describe('dayLabel', () => {
  it('сегодня, завтра и остальное по дате', () => {
    expect(dayLabel('2026-12-07', '2026-12-07')).toBe('Сегодня')
    expect(dayLabel('2026-12-08', '2026-12-07')).toBe('Завтра')
    expect(dayLabel('2026-12-11', '2026-12-07')).toMatch(/11/)
  })
})
describe('regularInWindow / groupByDay', () => {
  it('«каждый день» даёт ровно days строк, а не тысячи', () => {
    const daily = task(4, 'Таблетки', { type: 'interval', days: [], every: 1, until: null }, '2020-01-01')
    expect(regularInWindow([daily], '2026-12-07', 60)).toHaveLength(60)
  })
  it('каждые N дней считает от даты начала', () => {
    expect(regularInWindow([water], '2026-12-07', 10).map((h) => h.date)).toEqual(['2026-12-07', '2026-12-10', '2026-12-13', '2026-12-16'])
  })
  it('until обрезает повторы, прошлые дни не попадают', () => {
    const t = task(5, 'Курс', { type: 'interval', days: [], every: 1, until: '2026-12-09' }, '2026-12-01')
    expect(regularInWindow([t], '2026-12-07', 60).map((h) => h.date)).toEqual(['2026-12-07', '2026-12-08', '2026-12-09'])
    expect(regularInWindow([t], '2026-12-10', 60)).toEqual([])
  })
  it('31-е: в коротких месяцах уходит на последний день, граница месяца и года', () => {
    const t = task(6, 'Счета', { type: 'monthly', days: [31], every: 1, until: null }, '2026-01-01')
    expect(regularInWindow([t], '2026-12-30', 70).map((h) => h.date)).toEqual(['2026-12-31', '2027-01-31', '2027-02-28'])
  })
  it('окно ровно в days дней: последний день включён, следующий нет', () => {
    const t = task(7, 'Раз в 3', { type: 'interval', days: [], every: 3, until: null }, '2026-12-07')
    expect(regularInWindow([t], '2026-12-07', 4).map((h) => h.date)).toEqual(['2026-12-07', '2026-12-10'])
    expect(regularInWindow([t], '2026-12-07', 3).map((h) => h.date)).toEqual(['2026-12-07'])
  })
  it('группирует по дням, пустые дни пропускает, внутри дня по названию', () => {
    const days = groupByDay(regularInWindow([water, gym], '2026-12-07', 7))
    expect(days.map((d) => d.date)).toEqual(['2026-12-07', '2026-12-09', '2026-12-10', '2026-12-13'])
    expect(days[0].hits.map((h) => h.task.title)).toEqual(['Зал', 'Полить цветы'])
  })
})
describe('nextRegular / untilLabel', () => {
  it('первые 5 повторов по хронологии, повторы одного правила — отдельно', () => {
    const hits = nextRegular([water, gym], '2026-12-07', 5)
    expect(hits.map((h) => `${h.date} ${h.task.title}`)).toEqual(['2026-12-07 Зал', '2026-12-07 Полить цветы', '2026-12-09 Зал', '2026-12-10 Полить цветы', '2026-12-13 Полить цветы'])
  })
  it('редкое правило находится и далеко впереди, меньше 5 — сколько есть', () => {
    const t = task(8, 'Страховка', { type: 'interval', days: [], every: 1, until: '2027-03-02' }, '2027-03-01')
    expect(nextRegular([t], '2026-12-07', 5).map((h) => h.date)).toEqual(['2027-03-01', '2027-03-02'])
  })
  it('«сегодня», «завтра», «через N» со склонением', () => {
    expect(untilLabel('2026-12-07', '2026-12-07')).toBe('сегодня')
    expect(untilLabel('2026-12-08', '2026-12-07')).toBe('завтра')
    expect(untilLabel('2026-12-09', '2026-12-07')).toBe('через 2 дня')
    expect(untilLabel('2026-12-12', '2026-12-07')).toBe('через 5 дней')
    expect(untilLabel('2026-12-18', '2026-12-07')).toBe('через 11 дней')
    expect(untilLabel('2026-12-28', '2026-12-07')).toBe('через 21 день')
    expect([1, 2, 4, 5, 11, 12, 14, 21, 22, 25, 101, 111].map(daysWord)).toEqual(['день', 'дня', 'дня', 'дней', 'дней', 'дней', 'дней', 'день', 'дня', 'дней', 'день', 'дней'])
  })
  it('дата коротко, без точек', () => {
    expect(shortDate('2026-12-14')).toBe('пн, 14 дек')
  })
})

describe('палитра и таблица правил', () => {
  it('ruleColor детерминирован: один id — один цвет, соседние id — разные цвета', () => {
    expect(ruleColor(7)).toBe(ruleColor(7))
    expect(ruleColor(13)).toBe(ruleColor(13 + RULE_COLORS.length))
    expect(new Set([1, 2, 3, 4, 5, 6].map(ruleColor)).size).toBe(6)
    expect(RULE_COLORS).toContain(ruleColor(-5))
  })
  it('schedShort: «пн·ср» для дней недели, остальное как repeatText без конца', () => {
    expect(schedShort({ type: 'weekly', days: [4, 0, 2], every: 1, until: '2027-01-01' })).toBe('пн·ср·пт')
    expect(schedShort({ type: 'weekly', days: [0, 1, 2, 3, 4], every: 1, until: null })).toBe('по будням')
    expect(schedShort({ type: 'monthly', days: [15, 1], every: 1, until: null })).toBe('1, 15 числа каждого месяца')
    expect(schedShort({ type: 'interval', days: [], every: 3, until: '2027-01-01' })).toBe('каждые 3 дня')
  })
  it('ruleEnded и nextOccurrence учитывают until', () => {
    const ended = task(5, 'Бассейн', { type: 'weekly', days: [5], every: 1, until: '2026-11-28' }, '2026-09-05')
    expect(ruleEnded(ended, '2026-12-07')).toBe(true)
    expect(nextOccurrence(ended, '2026-12-07')).toBeNull()
    expect(ruleEnded(gym, '2026-12-07')).toBe(false)
    expect(nextOccurrence(gym, '2026-12-08')).toBe('2026-12-09')
    expect(rulesOn([water, gym], '2026-12-07').map((t) => t.title)).toEqual(['Зал', 'Полить цветы'])
  })
})
