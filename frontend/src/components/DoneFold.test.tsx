import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Task } from '../api/types'
import { DoneFold } from './DoneFold'

const done = (id: number, title: string, done_at: string | null): Task => ({
  id, list_id: 3, title, note: '', done: true, done_at, assignee_id: null, date: null, repeat: null, occurrence: null, created_at: '',
})
const tasks = [done(1, 'Хлеб', new Date(2026, 11, 6, 10).toISOString()), done(2, 'Молоко', null)]

function renderFold(h = { onToggle: vi.fn(), onEdit: vi.fn() }, list = tasks) {
  const view = render(<DoneFold listId={3} color="mint" tasks={list} today="2026-12-07" members={[]} canEdit {...h} />)
  return { ...view, h }
}

describe('DoneFold', () => {
  afterEach(() => localStorage.clear())

  it('свёрнут по умолчанию и показывает число', () => {
    renderFold()
    const head = screen.getByRole('button', { name: 'Выполненные (2)' })
    expect(head).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByText('Хлеб')).not.toBeInTheDocument()
  })

  it('раскрывается с подписями дат и запоминает это для списка', async () => {
    const { unmount } = renderFold()
    await userEvent.setup().click(screen.getByRole('button', { name: 'Выполненные (2)' }))
    expect(screen.getByRole('button', { name: 'Выполненные (2)' })).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('Хлеб')).toBeInTheDocument()
    expect(screen.getByText('вчера')).toBeInTheDocument()
    expect(screen.getByText('давно')).toBeInTheDocument()
    unmount()
    renderFold()
    expect(screen.getByRole('button', { name: 'Выполненные (2)' })).toHaveAttribute('aria-expanded', 'true')
  })

  it('снятие отметки и правка доходят до списка', async () => {
    const { h } = renderFold()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Выполненные (2)' }))
    await user.click(screen.getByRole('button', { name: 'Отметить выполненным: Хлеб' }))
    expect(h.onToggle).toHaveBeenCalledWith(tasks[0])
    await user.click(screen.getByRole('button', { name: 'Изменить задачу: Молоко' }))
    expect(h.onEdit).toHaveBeenCalledWith(tasks[1])
  })

  it('без выполненных блока нет', () => {
    const { container } = renderFold(undefined, [])
    expect(container).toBeEmptyDOMElement()
  })
})
