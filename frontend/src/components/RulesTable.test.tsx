import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { Task } from '../api/types'
import { RulesTable } from './RulesTable'
import { RegularPlanner } from './RegularPlanner'

vi.mock('../kiki/runtime', () => ({ kReact: vi.fn(), kDenied: vi.fn() }))

const t = (id: number, title: string, repeat: Task['repeat']): Task => ({
  id, list_id: 9, title, note: '', done: false, done_at: null, assignee_id: null, date: '2026-09-01', repeat, occurrence: null, created_at: '',
})
const long = 'Разобрать почту: входящие, рассылки, счета из банка и всё, что накопилось за неделю'
const mail = t(1, long, { type: 'weekly', days: [0, 2, 4], every: 1, until: null })
const pool = t(2, 'Бассейн', { type: 'weekly', days: [5], every: 1, until: '2026-11-28' })

function setup(tasks: Task[], extra: Partial<Parameters<typeof RulesTable>[0]> = {}) {
  const props = { onHighlight: vi.fn(), onEdit: vi.fn(), onDelete: vi.fn(), onAdd: vi.fn() }
  render(<RulesTable tasks={tasks} today="2026-12-07" canEdit highlight={null} {...props} {...extra} />)
  return props
}

describe('RulesTable', () => {
  it('название целиком, расписание и ближайший повтор; клик по строке подсвечивает', () => {
    const { onHighlight } = setup([pool, mail])
    const row = screen.getByText(long).closest('tr')!
    expect(row).toHaveTextContent('пн·ср·пт')
    expect(row).toHaveTextContent('сегодня')
    fireEvent.click(row)
    expect(onHighlight).toHaveBeenCalledWith(1)
    fireEvent.keyDown(row, { key: 'Enter' })
    expect(onHighlight).toHaveBeenCalledTimes(2)
  })
  it('подсвеченная строка помечена, повторный клик снимает подсветку', () => {
    const { onHighlight } = setup([mail], { highlight: 1 })
    const row = screen.getByText(long).closest('tr')!
    expect(row).toHaveClass('on')
    fireEvent.click(row)
    expect(onHighlight).toHaveBeenCalledWith(null)
  })
  it('закончившееся правило серое и внизу', () => {
    setup([pool, mail])
    const rows = screen.getAllByRole('row').slice(1)
    expect(rows[0]).toHaveTextContent(long)
    expect(rows[1]).toHaveClass('ended')
    expect(rows[1]).toHaveTextContent('закончилось')
    expect(screen.getByText('1 активных · сегодня 0/1')).toBeInTheDocument()
  })
  it('удаление только после подтверждения, ✎ открывает редактор', () => {
    const { onDelete, onEdit, onHighlight } = setup([mail])
    fireEvent.click(screen.getByRole('button', { name: `Удалить: ${long}` }))
    expect(onDelete).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Точно удалить?' }))
    expect(onDelete).toHaveBeenCalledWith(mail)
    fireEvent.click(screen.getByRole('button', { name: `Изменить: ${long}` }))
    expect(onEdit).toHaveBeenCalledWith(mail)
    expect(onHighlight).not.toHaveBeenCalled()
  })
  it('строка сворачивается и разворачивается подробностями', () => {
    setup([mail])
    const fold = screen.getByRole('button', { name: 'Подробнее' })
    fireEvent.click(fold)
    expect(fold).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText(/Следующий:/)).toBeInTheDocument()
  })
  it('пустое состояние с добавлением правила', () => {
    const { onAdd } = setup([])
    expect(screen.getByText('Правил пока нет')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Добавить правило' }))
    expect(onAdd).toHaveBeenCalled()
  })
  it('в RegularPlanner клик по строке подсвечивает дни правила в календаре', () => {
    render(<RegularPlanner tasks={[mail, pool]} today="2026-12-07" canEdit onToggle={() => {}} onEdit={() => {}} onDelete={() => {}} onAdd={() => {}} />)
    fireEvent.click(screen.getByText(long, { selector: '.nm' }).closest('tr')!)
    expect(screen.getByRole('button', { name: /^Среда, 9 декабря/ })).toHaveClass('hit')
    expect(screen.getByRole('button', { name: /^Вторник, 8 декабря/ })).not.toHaveClass('hit')
  })
})
