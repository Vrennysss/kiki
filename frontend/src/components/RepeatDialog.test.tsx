import { AxiosError, type AxiosResponse } from 'axios'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Task } from '../api/types'
import { RepeatDialog } from './RepeatDialog'

const task: Task = { id: 1, list_id: 1, title: 'Полить цветы', note: '', done: false, done_at: null, assignee_id: null, date: '2026-12-07', repeat: { type: 'interval', days: [], every: 3, until: null }, occurrence: null, created_at: '' }

describe('RepeatDialog', () => {
  it('при false остаётся открытым с введёнными данными', async () => {
    const onClose = vi.fn()
    const onSave = vi.fn().mockResolvedValue(false)
    render(<RepeatDialog open onClose={onClose} task={task} onSave={onSave} />)
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Больше' }))
    await user.click(screen.getByRole('button', { name: 'Сохранить' }))
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ type: 'interval', every: 4 }), '2026-12-07')
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByRole('spinbutton', { name: 'Число дней' })).toHaveValue(4)
  })

  it('при ошибке показывает текст сервера и не закрывается', async () => {
    const onClose = vi.fn()
    const err = new AxiosError('x', 'ERR', undefined, undefined, { status: 400, data: { date: ['Дата позже конца повтора'] } } as AxiosResponse)
    render(<RepeatDialog open onClose={onClose} task={task} onSave={vi.fn().mockRejectedValue(err)} />)
    await userEvent.setup().click(screen.getByRole('button', { name: 'Сохранить' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Дата позже конца повтора')
    expect(onClose).not.toHaveBeenCalled()
  })

  it('при успехе закрывается', async () => {
    const onClose = vi.fn()
    render(<RepeatDialog open onClose={onClose} task={task} onSave={vi.fn().mockResolvedValue(true)} />)
    await userEvent.setup().click(screen.getByRole('button', { name: 'Сохранить' }))
    expect(onClose).toHaveBeenCalledOnce()
  })
})
