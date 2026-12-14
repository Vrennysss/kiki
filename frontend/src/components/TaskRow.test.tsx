import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { ListMember, Task } from '../api/types'
import { TaskRow } from './TaskRow'

const task: Task = { id: 1, list_id: 1, title: 'Купить хлеб', note: '', done: false, done_at: null, assignee_id: null, date: null, repeat: null, occurrence: null, created_at: '' }
const members: ListMember[] = [
  { user_id: 1, display_name: 'Аня', role: 'edit', status: 'ok', color: null },
  { user_id: 2, display_name: 'Боря', role: 'edit', status: 'ok', color: null },
]

function setup(t: Task = task) {
  const h = { onToggle: vi.fn(), onAssign: vi.fn(), onDate: vi.fn(), onRepeat: vi.fn(), onEdit: vi.fn() }
  render(<ul><TaskRow task={t} members={members} canEdit editable {...h} /></ul>)
  return h
}

describe('TaskRow', () => {
  it('подписи кнопок называют задачу', () => {
    setup()
    expect(screen.getByRole('button', { name: 'Отметить выполненным: Купить хлеб' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Изменить задачу: Купить хлеб' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Срок задачи: Купить хлеб' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Повторять задачу: Купить хлеб' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Назначить исполнителя: Купить хлеб' })).toBeInTheDocument()
  })

  it('состояние отметки передаёт aria-pressed, а подпись не меняется', () => {
    setup({ ...task, done: true })
    const chk = screen.getByRole('button', { name: 'Отметить выполненным: Купить хлеб' })
    expect(chk).toHaveAttribute('aria-pressed', 'true')
  })

  it('клики вызывают свои обработчики', async () => {
    const h = setup()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: /Отметить выполненным/ }))
    await user.click(screen.getByRole('button', { name: /Изменить задачу/ }))
    await user.click(screen.getByRole('button', { name: /Срок задачи/ }))
    await user.click(screen.getByRole('button', { name: /Повторять задачу/ }))
    await user.click(screen.getByRole('button', { name: /Назначить исполнителя/ }))
    expect(h.onToggle).toHaveBeenCalledOnce()
    expect(h.onEdit).toHaveBeenCalledOnce()
    expect(h.onDate).toHaveBeenCalledOnce()
    expect(h.onRepeat).toHaveBeenCalledOnce()
    expect(h.onAssign).toHaveBeenCalledOnce()
  })

  it('без права менять кнопок правки нет', () => {
    render(<ul><TaskRow task={task} members={members} canEdit={false} editable onToggle={() => {}} /></ul>)
    expect(screen.queryByRole('button', { name: /Изменить задачу/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Срок задачи/ })).not.toBeInTheDocument()
  })
})
