import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { Task } from '../api/types'
import { RegularCalendar } from './RegularCalendar'

const t = (id: number, title: string, repeat: Task['repeat'], extra: Partial<Task> = {}): Task => ({
  id, list_id: 9, title, note: '', done: false, done_at: null, assignee_id: null, date: '2026-01-01', repeat, occurrence: null, created_at: '', ...extra,
})
const gym = t(1, 'Зал', { type: 'weekly', days: [0, 2], every: 1, until: null })
const rent = t(2, 'Оплатить аренду', { type: 'monthly', days: [31], every: 1, until: null })
const eng = t(3, 'Английский', { type: 'weekly', days: [1], every: 1, until: '2026-12-15' })

// 2026-12-07 — понедельник
function setup(tasks: Task[], props: Partial<Parameters<typeof RegularCalendar>[0]> = {}) {
  const onToggle = vi.fn()
  render(<RegularCalendar tasks={tasks} today="2026-12-07" canEdit onToggle={onToggle} hidden={new Set()} onHide={() => {}} highlight={null} onHighlight={() => {}} {...props} />)
  return { onToggle }
}
const day = (label: RegExp) => screen.getByRole('button', { name: label })

describe('RegularCalendar', () => {
  it('точки правил и число повторов в клетке, сегодня подсвечен', () => {
    setup([gym, rent, eng])
    expect(screen.getByText('Декабрь 2026')).toBeInTheDocument()
    const today = day(/^Понедельник, 7 декабря: 1 повтор$/)
    expect(today).toHaveClass('today')
    expect(today).toHaveAttribute('aria-current', 'date')
    expect(today.querySelectorAll('.dots i')).toHaveLength(1)
    expect(today.querySelector('.dots i')!.className).toMatch(/^c-(mint|peach|lilac|sky|butter|rose)$/)
    // вторник 8-го: только английский; 31-го (чт) — аренда
    expect(day(/^Вторник, 8 декабря: 1 повтор$/)).toBeInTheDocument()
    expect(day(/^Четверг, 31 декабря: 1 повтор$/)).toBeInTheDocument()
    // среда 9-го: один зал
    expect(day(/^Среда, 9 декабря/).querySelector('.cnt')).toBeNull()
  })
  it('клик по дню показывает его повторы; отмечать можно только сегодня', () => {
    const { onToggle } = setup([gym, eng])
    fireEvent.click(screen.getByRole('button', { name: 'Отметить выполнение: Зал' }))
    expect(onToggle).toHaveBeenCalledWith(gym)
    fireEvent.click(day(/^Вторник, 8 декабря/))
    expect(screen.getByRole('heading', { name: /Вторник, 8 декабря/ })).toBeInTheDocument()
    const future = screen.getByRole('button', { name: 'Английский: запланировано' })
    expect(future).toBeDisabled()
    fireEvent.click(day(/^Понедельник, 30 ноября/))
    expect(screen.getByRole('button', { name: 'Зал: прошло' })).toBeDisabled()
    // клик по дню соседнего месяца перелистывает
    expect(screen.getByText('Ноябрь 2026')).toBeInTheDocument()
  })
  it('сегодняшний выполненный повтор показывает «Вернуть в работу»', () => {
    setup([{ ...gym, done: true, occurrence: '2026-12-07' }])
    expect(screen.getByRole('button', { name: 'Вернуть в работу: Зал' })).toHaveAttribute('aria-pressed', 'true')
  })
  it('листание месяцев: 31-е в коротком месяце уходит на последний день, после until точек нет', () => {
    setup([rent, eng])
    fireEvent.click(screen.getByRole('button', { name: 'Следующий месяц' }))
    expect(screen.getByText('Январь 2027')).toBeInTheDocument()
    expect(day(/^Воскресенье, 31 января: 1 повтор$/)).toBeInTheDocument()
    // английский закончился 15 декабря
    expect(day(/^Вторник, 12 января: нет повторов$/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Следующий месяц' }))
    expect(screen.getByText('Февраль 2027')).toBeInTheDocument()
    expect(day(/^Воскресенье, 28 февраля: 1 повтор$/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Сегодня' }))
    expect(screen.getByText('Декабрь 2026')).toBeInTheDocument()
  })
  it('скрытое чипом правило пропадает из клеток, подсветка отмечает его дни', () => {
    const onHide = vi.fn()
    setup([gym, eng], { hidden: new Set([3]), onHide, highlight: 1 })
    expect(day(/^Вторник, 8 декабря: нет повторов$/)).toBeInTheDocument()
    const chips = within(screen.getByRole('group', { name: 'Показывать правила' }))
    expect(chips.getByRole('button', { name: 'Английский' })).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(chips.getByRole('button', { name: 'Зал' }))
    expect(onHide).toHaveBeenCalledWith(1)
    expect(screen.getByText('Дни правила «Зал»')).toBeInTheDocument()
    expect(day(/^Среда, 9 декабря/)).toHaveClass('hit')
    expect(day(/^Четверг, 10 декабря/)).not.toHaveClass('hit')
  })
})
