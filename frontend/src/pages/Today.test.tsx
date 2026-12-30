import { AxiosError } from 'axios'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../api/client'
import type { CalEvent, Calendar, Note, NotesResponse, TaskList, TodayResponse } from '../api/types'
import { useAuth } from '../store/auth'
import { useCalendars } from '../store/calendars'
import { useLists } from '../store/lists'
import { useUi } from '../store/ui'
import { dailySpaceQuote } from '../lib/spaceQuotes'
import { Today } from './Today'

vi.mock('../kiki/runtime', () => ({ kReact: vi.fn(), kDenied: vi.fn() }))

const empty = (date: string): TodayResponse => ({ date, groups: [] })
const emptyNotes: NotesResponse = { notes: [], tags: [], counts: { active: 0, archive: 0, trash: 0 }, trash_days: 30 }

function todayCalls(get: { mock: { calls: unknown[][] } }) {
  return get.mock.calls.filter(([url]) => url === '/today/').map(([, cfg]) => (cfg as { params: { date: string } }).params.date)
}

function renderPage() {
  render(<MemoryRouter><Today /></MemoryRouter>)
}

describe('Today', () => {
  beforeEach(() => {
    useAuth.setState({ user: { id: 1, email: 'a@b.c', display_name: 'Аня', prefs: {} as never, date_joined: '', is_admin: false } })
    useLists.setState({ lists: [], loaded: true })
    useCalendars.setState({ calendars: [], loaded: true })
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('при сбое показывает ошибку и «Повторить»', async () => {
    let fail = true
    vi.spyOn(api, 'get').mockImplementation(async (url: string) => {
      if (url === '/notes/') return { data: emptyNotes }
      if (url !== '/today/') return { data: [] }
      if (fail) throw new AxiosError('net', 'ERR_NETWORK')
      return { data: empty('2026-12-07') }
    })
    renderPage()
    expect(await screen.findByText('Нет связи с сервером')).toBeInTheDocument()
    fail = false
    await userEvent.setup().click(screen.getByRole('button', { name: 'Повторить' }))
    expect(await screen.findByText('Ничего не намечено')).toBeInTheDocument()
    expect(screen.queryByText('Нет связи с сервером')).not.toBeInTheDocument()
  })

  it('после полуночи сам переходит на новый день', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    vi.setSystemTime(new Date(2026, 11, 7, 23, 59, 30))
    const get = vi.spyOn(api, 'get').mockImplementation(async (url: string, cfg?: unknown) =>
      ({ data: url === '/today/' ? empty((cfg as { params: { date: string } }).params.date) : url === '/notes/' ? emptyNotes : [] }),
    )
    renderPage()
    await screen.findByText('Ничего не намечено')
    expect(todayCalls(get)).toEqual(['2026-12-07'])
    await act(() => vi.advanceTimersByTimeAsync(60_000))
    expect(todayCalls(get)).toEqual(['2026-12-07', '2026-12-08'])
  })

  it('при возвращении на вкладку на следующий день перечитывает данные', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 7, 12))
    const get = vi.spyOn(api, 'get').mockImplementation(async (url: string, cfg?: unknown) =>
      ({ data: url === '/today/' ? empty((cfg as { params: { date: string } }).params.date) : url === '/notes/' ? emptyNotes : [] }),
    )
    renderPage()
    await screen.findByText('Ничего не намечено')
    vi.setSystemTime(new Date(2026, 11, 8, 9))
    await act(async () => {
      window.dispatchEvent(new Event('focus'))
    })
    expect(todayCalls(get)).toEqual(['2026-12-07', '2026-12-08'])
  })

  it('двойная отправка не создаёт задачу и список дважды', async () => {
    vi.spyOn(api, 'get').mockImplementation(async (url: string) => ({
      data: url === '/today/' ? empty('2026-12-07') : url === '/notes/' ? emptyNotes : [],
    }))
    let resolve!: (v: unknown) => void
    const post = vi.spyOn(api, 'post').mockImplementation(() => new Promise((r) => (resolve = r)))
    renderPage()
    await screen.findByText('Ничего не намечено')
    await userEvent.setup().type(screen.getByRole('textbox', { name: 'Новое дело' }), 'Билеты{Enter}{Enter}')
    expect(post).toHaveBeenCalledOnce()
    expect(post).toHaveBeenCalledWith('/lists/', expect.objectContaining({ name: 'Личное' }))
    resolve({ data: { id: 7 } })
  })

  it('кладёт в уже существующий «Личное», дождавшись загрузки списков', async () => {
    const personal: TaskList = { id: 3, name: 'Личное', color: 'butter', icon: '', pattern: '', pattern_level: 1, cover: null, tile_size: '', owner_id: 1, sched: { type: 'none', from: null, to: null }, is_owner: true, is_regular: false, my_role: 'edit', my_status: 'ok', total: 0, done: 0, repeating: 0, members: [{ user_id: 1, display_name: 'Аня', role: 'edit', status: 'ok', color: 'peach' }], created_at: '' }
    useLists.setState({ lists: [], loaded: false })
    const get = vi.spyOn(api, 'get').mockImplementation(async (url: string) => ({
      data: url === '/today/' ? empty('2026-12-07') : url === '/lists/' ? [personal] : url === '/notes/' ? emptyNotes : [],
    }))
    const post = vi.spyOn(api, 'post').mockResolvedValue({ data: {} })
    renderPage()
    await screen.findByText('Ничего не намечено')
    await userEvent.setup().type(screen.getByRole('textbox', { name: 'Новое дело' }), 'Билеты{Enter}')
    expect(get).toHaveBeenCalledWith('/lists/')
    expect(post).toHaveBeenCalledOnce()
    expect(post).toHaveBeenCalledWith('/lists/3/tasks/', expect.objectContaining({ title: 'Билеты' }))
  })

  it('показывает дашборд: задачи, прогресс, мини-календарь с событиями, списки и заметки с просмотром', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 12, 10, 0))

    const cal: Calendar = {
      id: 10, name: 'Семья', color: 'mint', icon: '', pattern: '', pattern_level: 1, cover: null, tile_size: '',
      owner_id: 1, is_owner: true, my_role: 'edit', my_status: 'ok', visible: true, members: [], created_at: '',
    }
    const hiddenCal: Calendar = { ...cal, id: 11, name: 'Скрытый', visible: false }
    useCalendars.setState({ calendars: [cal, hiddenCal], loaded: true })

    const list1: TaskList = {
      id: 1, name: 'Дом и быт', color: 'mint', icon: '', pattern: '', pattern_level: 1, cover: null, tile_size: 'wide',
      owner_id: 1, sched: { type: 'none', from: null, to: null }, is_regular: false, is_owner: true,
      my_role: 'edit', my_status: 'ok', total: 4, done: 1, repeating: 0,
      members: [{ user_id: 1, display_name: 'Аня', role: 'edit', status: 'ok', color: 'peach' }], created_at: '',
    }
    const regularList: TaskList = { ...list1, id: 2, name: 'Регулярные', is_regular: true }
    useLists.setState({ lists: [list1, regularList], loaded: true })

    const todayData: TodayResponse = {
      date: '2026-12-12',
      groups: [
        {
          list: { id: 1, name: 'Дом и быт', color: 'mint', icon: '', sched_type: 'none', sched_to: null },
          tasks: [
            { id: 101, list_id: 1, title: 'Забрать посылку', note: '', done: true, done_at: null, assignee_id: null, date: '2026-12-12', repeat: null, occurrence: null, created_at: '' },
            { id: 102, list_id: 1, title: 'Полить фикус', note: '', done: false, done_at: null, assignee_id: null, date: '2026-12-12', repeat: null, occurrence: null, created_at: '' },
          ],
        },
      ],
    }

    const events: CalEvent[] = [
      {
        id: 201, calendar_id: 10, title: 'Йога в парке', note: '',
        starts_at: new Date(2026, 11, 12, 11, 0).toISOString(), ends_at: new Date(2026, 11, 12, 12, 0).toISOString(),
        all_day: false, location: '', lat: null, lon: null, mentions: [], attachments: [], created_by_id: 1, created_by_name: 'Аня',
      },
      {
        id: 202, calendar_id: 10, title: 'Отпуск в Казани', note: '',
        starts_at: new Date(2026, 11, 24, 0, 0).toISOString(), ends_at: new Date(2026, 11, 31, 0, 0).toISOString(),
        all_day: true, location: '', lat: null, lon: null, mentions: [], attachments: [], created_by_id: 1, created_by_name: 'Аня',
      },
      {
        id: 203, calendar_id: 11, title: 'Невидимое событие', note: '',
        starts_at: new Date(2026, 11, 12, 15, 0).toISOString(), ends_at: new Date(2026, 11, 12, 16, 0).toISOString(),
        all_day: false, location: '', lat: null, lon: null, mentions: [], attachments: [], created_by_id: 1, created_by_name: 'Аня',
      },
    ]

    const note: Note = {
      id: 301, title: 'Сырники как у бабушки', body: 'Творог 9% и яйцо', color: 'butter', tags: ['рецепты'],
      owner_id: 1, is_owner: true, my_role: 'edit', my_status: 'ok', archived: false, trashed_at: null,
      members: [{ user_id: 1, display_name: 'Аня', role: 'edit', status: 'ok', color: 'peach' }],
      updated_by_name: 'Аня', created_at: '2026-12-10T10:00:00Z', updated_at: '2026-12-11T10:00:00Z',
    }

    vi.spyOn(api, 'get').mockImplementation(async (url: string) => {
      if (url === '/today/') return { data: todayData }
      if (url === '/events/') return { data: events }
      if (url === '/notes/') return { data: { ...emptyNotes, notes: [note], tags: [{ name: 'рецепты', count: 1 }] } }
      return { data: [] }
    })
    const patch = vi.spyOn(api, 'patch').mockResolvedValue({ data: {} })

    renderPage()

    expect(await screen.findByText('1 из 2 готово')).toBeInTheDocument()
    expect(document.querySelectorAll('.dm-prog .dm-pip')).toHaveLength(20)
    expect(document.querySelectorAll('.dm-prog .dm-pip.on')).toHaveLength(10)
    act(() => useUi.getState().setDotMatrix('off'))
    expect(document.querySelector('.td-prog')).toBeInTheDocument()
    expect(document.querySelector('.dm-prog')).toBeNull()
    act(() => useUi.getState().setDotMatrix('high'))
    expect(screen.getByText(/2 дела и 1 событие/)).toBeInTheDocument()
    expect(screen.getByText('Забрать посылку')).toBeInTheDocument()
    expect(screen.getByText('Полить фикус')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Декабрь' })).toBeInTheDocument()
    expect(screen.getByText('Йога в парке')).toBeInTheDocument()
    expect(screen.getByText('Отпуск в Казани')).toBeInTheDocument()
    expect(screen.queryByText('Невидимое событие')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Дом и быт' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Регулярные' })).not.toBeInTheDocument()
    expect(screen.getByText('Сырники как у бабушки')).toBeInTheDocument()

    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Отметить выполнение: Полить фикус' }))
    expect(patch).toHaveBeenCalledWith('/tasks/102/', { done: true })
    expect(screen.getByText('2 из 2 готово')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Добавить дело' }))
    expect(screen.getByRole('textbox', { name: 'Новое дело' })).toHaveFocus()

    await user.click(screen.getByRole('button', { name: 'Заметка Сырники как у бабушки' }))
    expect(await screen.findByRole('button', { name: 'Редактировать' })).toBeInTheDocument()
  })
  it('показывает космическую цитату дня и меняет её на следующий день', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 30, 10, 0))
    vi.spyOn(api, 'get').mockImplementation(async (url: string, cfg?: unknown) => ({
      data: url === '/today/' ? empty((cfg as { params: { date: string } }).params.date) : url === '/notes/' ? emptyNotes : [],
    }))
    renderPage()
    await screen.findByText('Ничего не намечено')
    const q1 = dailySpaceQuote('2026-12-30')
    expect(screen.getByText(q1.text)).toBeInTheDocument()
    expect(screen.getByText(`— ${q1.author}`)).toBeInTheDocument()

    vi.setSystemTime(new Date(2026, 11, 31, 9, 0))
    await act(async () => {
      window.dispatchEvent(new Event('focus'))
    })
    const q2 = dailySpaceQuote('2026-12-31')
    expect(q2.id).not.toBe(q1.id)
    expect(screen.getByText(q2.text)).toBeInTheDocument()
  })

  it('кнопки + у «Списки задач» и «Заметки» открывают диалоги создания и обновляют главную', async () => {
    let notesList: Note[] = []
    vi.spyOn(api, 'get').mockImplementation(async (url: string) => {
      if (url === '/today/') return { data: empty('2026-12-30') }
      if (url === '/notes/') return { data: { ...emptyNotes, notes: notesList } }
      return { data: [] }
    })
    const createdList: TaskList = {
      id: 42, name: 'Экспедиция', color: 'sky', icon: '', pattern: '', pattern_level: 1, cover: null, tile_size: '',
      owner_id: 1, sched: { type: 'none', from: null, to: null }, is_regular: false, is_owner: true,
      my_role: 'edit', my_status: 'ok', total: 0, done: 0, repeating: 0,
      members: [{ user_id: 1, display_name: 'Аня', role: 'edit', status: 'ok', color: 'peach' }], created_at: '',
    }
    const createdNote: Note = {
      id: 501, title: 'Список вещей на орбиту', body: '', color: 'mint', tags: [],
      owner_id: 1, is_owner: true, my_role: 'edit', my_status: 'ok', archived: false, trashed_at: null,
      members: [{ user_id: 1, display_name: 'Аня', role: 'edit', status: 'ok', color: 'peach' }],
      updated_by_name: 'Аня', created_at: '2026-12-30T10:00:00Z', updated_at: '2026-12-30T10:00:00Z',
    }
    const post = vi.spyOn(api, 'post').mockImplementation(async (url: string) => {
      if (url === '/lists/') return { data: createdList }
      if (url === '/notes/') {
        notesList = [createdNote]
        return { data: createdNote }
      }
      return { data: {} }
    })

    renderPage()
    await screen.findByText('Ничего не намечено')
    const user = userEvent.setup()

    const addListBtn = screen.getByRole('button', { name: 'Новый список' })
    expect(addListBtn).toHaveAttribute('title', 'Новый список')
    await user.click(addListBtn)
    await user.type(await screen.findByPlaceholderText(/Подготовка к отпуску/i), 'Экспедиция')
    await user.click(screen.getByRole('button', { name: 'Создать список' }))
    expect(post).toHaveBeenCalledWith('/lists/', expect.objectContaining({ name: 'Экспедиция' }))
    expect(await screen.findByRole('heading', { name: 'Экспедиция' })).toBeInTheDocument()

    const addNoteBtn = screen.getByRole('button', { name: 'Новая заметка' })
    expect(addNoteBtn).toHaveAttribute('title', 'Новая заметка')
    await user.click(addNoteBtn)
    await user.type(await screen.findByPlaceholderText('Необязательно'), 'Список вещей на орбиту')
    await user.click(screen.getByRole('button', { name: 'Сохранить' }))
    expect(post).toHaveBeenCalledWith('/notes/', expect.objectContaining({ title: 'Список вещей на орбиту' }))
    expect(await screen.findByText('Список вещей на орбиту')).toBeInTheDocument()
  })

  it('мини-календарь рендерит бесшовную полосу отпуска .mcal-span-band и today.css без запрещённых эффектов', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 30, 10, 0))
    const cal: Calendar = {
      id: 10, name: 'Семья', color: 'sky', icon: '', pattern: '', pattern_level: 1, cover: null, tile_size: '',
      owner_id: 1, is_owner: true, my_role: 'edit', my_status: 'ok', visible: true, members: [], created_at: '',
    }
    useCalendars.setState({ calendars: [cal], loaded: true })
    const vac: CalEvent = {
      id: 210, calendar_id: 10, title: 'Отпуск', note: '',
      starts_at: new Date(2026, 11, 14, 0, 0).toISOString(), ends_at: new Date(2026, 11, 29, 0, 0).toISOString(),
      all_day: true, location: '', lat: null, lon: null, mentions: [], attachments: [], created_by_id: 1, created_by_name: 'Аня',
    }
    vi.spyOn(api, 'get').mockImplementation(async (url: string) => {
      if (url === '/today/') return { data: empty('2026-12-30') }
      if (url === '/events/') return { data: [vac] }
      if (url === '/notes/') return { data: emptyNotes }
      return { data: [] }
    })
    renderPage()
    await screen.findByText('Ничего не намечено')
    expect(document.querySelectorAll('.mcal .mcal-span-band').length).toBeGreaterThanOrEqual(3)

    const fs = 'node:fs'
    const { readFileSync } = await import(/* @vite-ignore */ fs)
    const css = readFileSync('src/styles/today.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    expect(css).not.toMatch(/backdrop-filter|feGaussianBlur|feTurbulence|mix-blend-mode|translateZ\(0\)/)
  })
})
