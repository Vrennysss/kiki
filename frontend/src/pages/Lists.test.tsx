import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../api/client'
import type { TaskList } from '../api/types'
import { useAuth } from '../store/auth'
import { useLists } from '../store/lists'
import { Lists } from './Lists'

vi.mock('../kiki/runtime', () => ({ kReact: vi.fn(), kDenied: vi.fn() }))

const me = { user_id: 1, display_name: 'Аня', role: 'edit' as const, status: 'ok' as const, color: null }
const mk = (id: number, name: string, extra: number[] = []): TaskList => ({
  id, name, color: 'sky', icon: '', pattern: '', pattern_level: 1, cover: null, tile_size: '', owner_id: 1, sched: { type: 'none', from: null, to: null },
  is_regular: false, is_owner: true, my_role: 'edit', my_status: 'ok', total: 0, done: 0, repeating: 0,
  members: [me, ...extra.map((user_id) => ({ ...me, user_id }))], created_at: '',
})
const lists = [mk(1, 'Личный дневник'), mk(2, 'Дача', [2])]

describe('Списки: фильтры', () => {
  beforeEach(() => {
    useAuth.setState({ user: { id: 1, email: 'a@b.c', display_name: 'Аня', prefs: {} as never, date_joined: '', is_admin: false } })
    useLists.setState({ lists, loaded: true })
    vi.spyOn(api, 'get').mockImplementation(async () => ({ data: lists }))
    vi.useFakeTimers({ shouldAdvanceTime: true })
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('лишняя плитка сначала тает, потом уходит, а оставшаяся остаётся на месте', async () => {
    render(<MemoryRouter><Lists /></MemoryRouter>)
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    await user.click(screen.getByRole('button', { name: 'Личные' }))
    const gone = screen.getByText('Дача').closest('.tw')!
    expect(gone.classList.contains('leaving')).toBe(true)
    expect(screen.getByText('Личный дневник').closest('.tw')!.classList.contains('leaving')).toBe(false)
    await act(async () => { vi.advanceTimersByTime(300) })
    expect(screen.queryByText('Дача')).toBeNull()
    expect(screen.getByText('Личный дневник')).toBeInTheDocument()
  })

  it('возврат к «Все» возвращает плитки, а быстрые переключения не оставляют лишнего', async () => {
    render(<MemoryRouter><Lists /></MemoryRouter>)
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    await user.click(screen.getByRole('button', { name: 'Общие' }))
    await user.click(screen.getByRole('button', { name: 'Все' }))
    await act(async () => { vi.advanceTimersByTime(300) })
    expect(screen.getByText('Дача')).toBeInTheDocument()
    expect(screen.getByText('Личный дневник')).toBeInTheDocument()
    expect(document.querySelectorAll('.tw.leaving').length).toBe(0)
  })

  it('заголовок «Списки задач» без подсказки под ним', () => {
    render(<MemoryRouter><Lists /></MemoryRouter>)
    expect(screen.getByRole('heading', { level: 1, name: 'Списки задач' })).toBeInTheDocument()
    expect(screen.queryByText(/Личные списки видите только вы/)).toBeNull()
  })
})
