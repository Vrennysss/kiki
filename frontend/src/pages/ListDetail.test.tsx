import { AxiosError, type AxiosResponse } from 'axios'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../api/client'
import type { Task, TaskList } from '../api/types'
import { useAuth } from '../store/auth'
import { useLists } from '../store/lists'
import { ListDetail } from './ListDetail'

vi.mock('../kiki/runtime', () => ({ kReact: vi.fn(), kDenied: vi.fn() }))

const list: TaskList = { id: 5, name: 'Покупки', color: 'mint', icon: '', pattern: '', pattern_level: 1, cover: null, tile_size: '', owner_id: 1, sched: { type: 'none', from: null, to: null }, is_regular: false, is_owner: true, my_role: 'edit', my_status: 'ok', total: 1, done: 0, repeating: 0, members: [{ user_id: 1, display_name: 'Аня', role: 'edit', status: 'ok', color: null }], created_at: '' }
const task: Task = { id: 1, list_id: 5, title: 'Хлеб', note: '', done: false, done_at: null, assignee_id: null, date: null, repeat: null, occurrence: null, created_at: '' }

const netError = () => new AxiosError('net', 'ERR_NETWORK')
const httpError = (status: number, data: unknown = {}) => new AxiosError('x', 'ERR', undefined, undefined, { status, data } as AxiosResponse)

function mockLoad(tasks: Task[] = [task]) {
  return vi.spyOn(api, 'get').mockImplementation(async (url: string) => {
    if (url === '/lists/5/') return { data: list }
    if (url === '/lists/5/tasks/') return { data: tasks }
    throw httpError(404)
  })
}

function renderPage() {
  render(
    <MemoryRouter initialEntries={['/lists/5']}>
      <Routes>
        <Route path="/lists/:id" element={<ListDetail />} />
        <Route path="/lists" element={<p>Все списки: страница</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('ListDetail', () => {
  beforeEach(() => {
    useAuth.setState({ user: { id: 1, email: 'a@b.c', display_name: 'Аня', prefs: {} as never, date_joined: '', is_admin: false } })
    useLists.setState({ lists: [], loaded: false })
  })
  afterEach(() => vi.restoreAllMocks())

  it('сбой сети не выкидывает к спискам, а даёт повторить', async () => {
    const get = vi.spyOn(api, 'get').mockRejectedValueOnce(netError())
    renderPage()
    expect(await screen.findByText('Нет связи с сервером')).toBeInTheDocument()
    expect(screen.queryByText('Все списки: страница')).not.toBeInTheDocument()
    get.mockImplementation(async (url: string) => ({ data: url === '/lists/5/' ? list : [task] }))
    await userEvent.setup().click(screen.getByRole('button', { name: 'Повторить' }))
    expect(await screen.findByText('Хлеб')).toBeInTheDocument()
  })

  it('500 тоже не уводит со страницы', async () => {
    vi.spyOn(api, 'get').mockRejectedValue(httpError(500, 'oops'))
    renderPage()
    expect(await screen.findByRole('button', { name: 'Повторить' })).toBeInTheDocument()
    expect(screen.queryByText('Все списки: страница')).not.toBeInTheDocument()
  })

  it('404 уводит к спискам', async () => {
    vi.spyOn(api, 'get').mockRejectedValue(httpError(404, { detail: 'Не найдено' }))
    renderPage()
    expect(await screen.findByText('Все списки: страница')).toBeInTheDocument()
  })

  it('двойной Enter создаёт одну задачу', async () => {
    mockLoad()
    let resolve!: (v: unknown) => void
    const post = vi.spyOn(api, 'post').mockImplementation(() => new Promise((r) => (resolve = r)))
    renderPage()
    await screen.findByText('Хлеб')
    const user = userEvent.setup()
    await user.type(screen.getByRole('textbox', { name: 'Новая задача' }), 'Молоко{Enter}{Enter}')
    expect(post).toHaveBeenCalledOnce()
    resolve({ data: { ...task, id: 2, title: 'Молоко' } })
    expect(await screen.findByText('Молоко')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /Отметить выполненным/ })).toHaveLength(2)
  })

  it('неудачная отметка откатывается без перезагрузки и редиректа', async () => {
    const get = mockLoad()
    vi.spyOn(api, 'patch').mockRejectedValue(httpError(400, { detail: 'Нельзя' }))
    renderPage()
    await screen.findByText('Хлеб')
    const chk = screen.getByRole('button', { name: 'Отметить выполненным: Хлеб' })
    await userEvent.setup().click(chk)
    await waitFor(() => expect(chk).toHaveAttribute('aria-pressed', 'false'))
    expect(get).toHaveBeenCalledTimes(2)
    expect(screen.queryByText('Все списки: страница')).not.toBeInTheDocument()
  })

  it('ошибка 400 при сроке задачи оставляет диалог открытым и показывает текст сервера', async () => {
    mockLoad()
    const patch = vi.spyOn(api, 'patch').mockRejectedValue(httpError(400, { date: ['Дата позже конца повтора'] }))
    const toast = vi.fn()
    const { useUi } = await import('../store/ui')
    useUi.setState({ toast })
    renderPage()
    await screen.findByText('Хлеб')
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Срок задачи: Хлеб' }))
    await user.click(screen.getByRole('button', { name: 'На дату' }))
    await user.click(screen.getByRole('button', { name: 'Сохранить' }))
    expect(patch).toHaveBeenCalledOnce()
    expect(toast).toHaveBeenCalledWith('Дата позже конца повтора')
    expect(screen.getByRole('heading', { name: 'Срок задачи' })).toBeInTheDocument()
  })

  it('паспорт списка показывает LED-прогресс, блок «Участники» и фильтрует задачи по вкладкам', async () => {
    const doneTask: Task = { ...task, id: 2, title: 'Сыр', done: true, done_at: null }
    mockLoad([task, doneTask])
    renderPage()
    await screen.findByText('Хлеб')
    expect(screen.getByText('Участники')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Прогресс выполнения списка' })).toHaveAttribute('aria-valuenow', '50')

    const user = userEvent.setup()
    await user.click(screen.getByRole('tab', { name: /Активные/ }))
    expect(screen.getByText('Хлеб')).toBeInTheDocument()
    expect(screen.queryByText('Сыр')).not.toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: /Выполненные/ }))
    expect(screen.getByText('Сыр')).toBeInTheDocument()
    expect(screen.queryByText('Хлеб')).not.toBeInTheDocument()
  })
})
