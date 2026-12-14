import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Task } from '../api/types'
import { TaskEditDialog } from './TaskEditDialog'

const task: Task = { id: 1, list_id: 1, title: 'Купить хлеб', note: '', done: false, done_at: null, assignee_id: null, date: null, repeat: null, occurrence: null, created_at: '' }

function esc() {
  fireEvent(document.querySelector('dialog')!, new Event('cancel', { cancelable: true }))
}

describe('TaskEditDialog', () => {
  it('не закрывается, если сохранить не удалось', async () => {
    const onClose = vi.fn()
    const onSave = vi.fn().mockResolvedValue(false)
    render(<TaskEditDialog open onClose={onClose} task={task} members={[]} onSave={onSave} />)
    const user = userEvent.setup()
    const name = screen.getByRole('textbox', { name: 'Название' })
    await user.clear(name)
    await user.type(name, 'Купить молоко')
    await user.click(screen.getByRole('button', { name: 'Сохранить' }))
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ title: 'Купить молоко' }))
    expect(onClose).not.toHaveBeenCalled()
    expect(name).toHaveValue('Купить молоко')
  })

  it('Esc без изменений закрывает сразу', () => {
    const onClose = vi.fn()
    render(<TaskEditDialog open onClose={onClose} task={task} members={[]} onSave={vi.fn()} />)
    esc()
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('Esc при изменениях спрашивает «Отменить изменения?»', async () => {
    const onClose = vi.fn()
    render(<TaskEditDialog open onClose={onClose} task={task} members={[]} onSave={vi.fn()} />)
    const user = userEvent.setup()
    await user.type(screen.getByRole('textbox', { name: 'Название' }), '!')
    esc()
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent('Отменить изменения?')
    await user.click(screen.getByRole('button', { name: 'Продолжить правку' }))
    expect(screen.getByRole('textbox', { name: 'Название' })).toHaveValue('Купить хлеб!')
    esc()
    await user.click(screen.getByRole('button', { name: 'Да, отменить' }))
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('удаляет со второго нажатия и закрывается', async () => {
    const onClose = vi.fn()
    const onDelete = vi.fn().mockResolvedValue(true)
    render(<TaskEditDialog open onClose={onClose} task={task} members={[]} onSave={vi.fn()} onDelete={onDelete} />)
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Удалить' }))
    expect(onDelete).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Точно удалить?' }))
    expect(onDelete).toHaveBeenCalledOnce()
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('не закрывается, если удалить не удалось', async () => {
    const onClose = vi.fn()
    render(<TaskEditDialog open onClose={onClose} task={task} members={[]} onSave={vi.fn()} onDelete={vi.fn().mockResolvedValue(false)} />)
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Удалить' }))
    await user.click(screen.getByRole('button', { name: 'Точно удалить?' }))
    expect(onClose).not.toHaveBeenCalled()
  })

  it('у новой задачи кнопки «Удалить» нет', () => {
    render(<TaskEditDialog open onClose={vi.fn()} task={null} members={[]} onSave={vi.fn()} onDelete={vi.fn()} />)
    expect(screen.queryByRole('button', { name: 'Удалить' })).not.toBeInTheDocument()
  })
})
