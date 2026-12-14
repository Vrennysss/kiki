import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../api/client'
import type { Task, TaskList } from '../api/types'
import { useAuth } from '../store/auth'
import { useLists } from '../store/lists'
import { ListDetail } from './ListDetail'

vi.mock('../kiki/runtime', () => ({ kReact: vi.fn(), kDenied: vi.fn() }))

const list: TaskList = { id: 5, name: 'Покупки', color: 'mint', icon: '', pattern: '', pattern_level: 1, cover: null, tile_size: '', owner_id: 1, sched: { type: 'none', from: null, to: null }, is_regular: false, is_owner: true, my_role: 'edit', my_status: 'ok', total: 3, done: 2, repeating: 0, members: [{ user_id: 1, display_name: 'Аня', role: 'edit', status: 'ok', color: null }], created_at: '' }
const mk = (id: number, title: string, done: boolean, done_at: string | null): Task => ({ id, list_id: 5, title, note: '', done, done_at, assignee_id: null, date: null, repeat: null, occurrence: null, created_at: '' })

function renderPage(tasks: Task[]) {
  vi.spyOn(api, 'get').mockImplementation(async (url: string) => ({ data: url === '/lists/5/' ? list : tasks }))
  render(
    <MemoryRouter initialEntries={['/lists/5']}>
      <Routes>
        <Route path="/lists/:id" element={<ListDetail />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('ListDetail: блок «Выполненные»', () => {
  beforeEach(() => {
    useAuth.setState({ user: { id: 1, email: 'a@b.c', display_name: 'Аня', prefs: {} as never, date_joined: '', is_admin: false } })
    useLists.setState({ lists: [], loaded: false })
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    localStorage.clear()
  })

  it('снятие отметки возвращает задачу из блока в список', async () => {
    const old = mk(2, 'Молоко', true, null)
    renderPage([mk(1, 'Хлеб', false, null), old])
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Выполненные (1)' }))
    vi.spyOn(api, 'patch').mockResolvedValue({ data: { ...old, done: false } })
    await user.click(screen.getByRole('button', { name: 'Отметить выполненным: Молоко' }))
    expect(screen.queryByRole('button', { name: /Выполненные/ })).not.toBeInTheDocument()
    const chk = screen.getByRole('button', { name: 'Отметить выполненным: Молоко' })
    expect(chk).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByText('0 из 2 выполнено')).toBeInTheDocument()
  })

  it('отмеченная сегодня остаётся на месте, а после полуночи уходит вниз', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    vi.setSystemTime(new Date(2026, 11, 7, 23, 58))
    renderPage([mk(1, 'Хлеб', false, null), mk(2, 'Молоко', false, null)])
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    await screen.findByText('Хлеб')
    vi.spyOn(api, 'patch').mockImplementation(async () => ({ data: mk(1, 'Хлеб', true, new Date().toISOString()) }))
    await user.click(screen.getByRole('button', { name: 'Отметить выполненным: Хлеб' }))
    expect(screen.getByRole('button', { name: 'Отметить выполненным: Хлеб' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByRole('button', { name: /Выполненные/ })).not.toBeInTheDocument()
    await act(async () => {
      vi.advanceTimersByTime(3 * 60 * 1000)
    })
    const head = screen.getByRole('button', { name: 'Выполненные (1)' })
    expect(head).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByText('Хлеб')).not.toBeInTheDocument()
    await user.click(head)
    expect(within(head.parentElement!).getByText('Хлеб')).toBeInTheDocument()
  })
})
