import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../api/client'
import { SPACE_COLORS, type Note, type NoteCounts, type NoteView, type NotesResponse } from '../api/types'
import { COVER_KEYS } from '../lib/appearance'
import { kReact } from '../kiki/runtime'
import { trashDaysLeft, trashDialogHint, trashLeftText } from '../lib/notes'
import { useAuth } from '../store/auth'
import { usePeople } from '../store/people'
import { useUi } from '../store/ui'
import { Notes } from './Notes'

vi.mock('../kiki/runtime', () => ({ kReact: vi.fn(), kDenied: vi.fn() }))

const DAY_MS = 24 * 60 * 60 * 1000
const NOW_ISO = '2026-12-11T12:00:00Z'

const mkNote = (id: number, overrides: Partial<Note> = {}): Note => ({
  id,
  owner_id: 1,
  is_owner: true,
  my_role: 'edit',
  my_status: 'ok',
  title: `Заметка ${id}`,
  body: `Текст ${id}`,
  color: 'butter',
  tags: [],
  members: [{ user_id: 1, display_name: 'Аня', role: 'edit', status: 'ok', color: null }],
  archived: false,
  trashed_at: null,
  updated_at: NOW_ISO,
  updated_by_name: 'Аня',
  created_at: NOW_ISO,
  ...overrides,
})

const mkResp = (notes: Note[], counts: NoteCounts, tags: { name: string; count: number }[] = [], trash_days = 30): NotesResponse => ({
  notes,
  tags,
  counts,
  trash_days,
})

const lastToast = () => useUi.getState().toasts.at(-1)?.text

describe('trash helpers', () => {
  it('считает оставшиеся дни и правильно склоняет подписи', () => {
    const now = Date.parse('2026-12-11T12:00:00Z')
    expect(trashDaysLeft('2026-12-10T12:00:00Z', 30, now)).toBe(29)
    expect(trashDaysLeft('2026-11-11T12:00:00Z', 30, now)).toBe(0)
    expect(trashDaysLeft('2026-10-01T12:00:00Z', 30, now)).toBe(0)
    expect(trashDaysLeft('2026-12-12T12:00:00Z', 30, now)).toBe(30)

    expect(trashLeftText('2026-12-10T12:00:00Z', 30, now)).toBe('осталось 29 дней')
    expect(trashLeftText('2026-11-12T12:00:00Z', 30, now)).toBe('остался 1 день')
    expect(trashLeftText('2026-11-13T12:00:00Z', 30, now)).toBe('осталось 2 дня')
    expect(trashLeftText('2026-12-02T12:00:00Z', 30, now)).toBe('остался 21 день')
    expect(trashLeftText('2026-11-11T12:00:00Z', 30, now)).toBe('удалится сегодня')
    expect(trashLeftText('2026-11-05T12:00:00Z', 30, now)).toBe('удалится сегодня')

    expect(trashDialogHint('2026-12-10T12:00:00Z', 30, now)).toBe('Заметка в корзине · удалится через 29 дней')
    expect(trashDialogHint('2026-11-12T12:00:00Z', 30, now)).toBe('Заметка в корзине · удалится через 1 день')
    expect(trashDialogHint('2026-11-11T12:00:00Z', 30, now)).toBe('Заметка в корзине · удалится сегодня')
  })
})

describe('Notes: архив и корзина', () => {
  beforeEach(() => {
    useAuth.setState({ user: { id: 1, email: 'a@b.c', display_name: 'Аня', prefs: {} as never, date_joined: '', is_admin: false } })
    usePeople.setState({ people: [], loaded: true })
    useUi.setState({ toasts: [] })
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('переключает вкладки Заметки / Архив / Корзина, показывает счётчики, сбрасывает тег и скрывает приглашения в корзине', async () => {
    const activeNote = mkNote(1, { title: 'Покупки', tags: ['дом'] })
    const inviteNote = mkNote(9, { owner_id: 2, is_owner: false, my_status: 'pending', title: 'Приглашение' })
    const archivedNote = mkNote(2, { title: 'Старая идея', archived: true })
    const trashFresh = mkNote(3, { title: 'Вчерашний черновик', trashed_at: new Date(Date.now() - 60_000).toISOString() })
    const trashToday = mkNote(4, { title: 'Просроченный черновик', trashed_at: new Date(Date.now() - 30 * DAY_MS).toISOString() })

    const counts: NoteCounts = { active: 2, archive: 1, trash: 0 }
    const getSpy = vi.spyOn(api, 'get').mockImplementation(async (_url, cfg) => {
      const view = (cfg?.params as { view?: NoteView } | undefined)?.view ?? 'active'
      if (view === 'archive') return { data: mkResp([archivedNote], counts) }
      if (view === 'trash') return { data: mkResp([trashFresh, trashToday, inviteNote], { active: 2, archive: 1, trash: 2 }) }
      return { data: mkResp([activeNote, inviteNote], counts, [{ name: 'дом', count: 1 }]) }
    })

    render(<Notes />)
    const user = userEvent.setup()

    expect(await screen.findByText('Покупки')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Заметки 2' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Архив 1' })).toBeInTheDocument()
    const trashTab = screen.getByRole('button', { name: 'Корзина' })
    expect(trashTab).toHaveTextContent('Корзина')
    expect(trashTab).not.toHaveTextContent('0')
    expect(screen.getByRole('button', { name: 'Новая заметка' })).toBeInTheDocument()
    expect(screen.getByText(/делится заметкой «Приглашение»/)).toBeInTheDocument()

    // Выбираем тег на активной вкладке, затем переключаемся в Архив — тег должен сброситься.
    await user.click(screen.getByRole('button', { name: /#дом/ }))
    await waitFor(() => expect(getSpy).toHaveBeenLastCalledWith('/notes/', { params: { view: 'active', q: undefined, tag: 'дом' } }))

    await user.click(screen.getByRole('button', { name: 'Архив 1' }))
    expect(await screen.findByText('Старая идея')).toBeInTheDocument()
    expect(getSpy).toHaveBeenLastCalledWith('/notes/', { params: { view: 'archive', q: undefined, tag: undefined } })
    expect(screen.queryByRole('button', { name: 'Новая заметка' })).not.toBeInTheDocument()

    // Переходим в Корзину: видим плашку, остаток дней и не видим приглашений.
    await user.click(screen.getByRole('button', { name: 'Корзина' }))
    expect(await screen.findByText('Вчерашний черновик')).toBeInTheDocument()
    expect(getSpy).toHaveBeenLastCalledWith('/notes/', { params: { view: 'trash', q: undefined, tag: undefined } })
    expect(screen.getByText('Заметки в корзине хранятся 30 дней, потом удаляются навсегда.')).toBeInTheDocument()
    expect(screen.getByText('осталось 29 дней')).toBeInTheDocument()
    expect(screen.getByText('удалится сегодня')).toBeInTheDocument()
    expect(screen.queryByText(/делится заметкой/)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Новая заметка' })).not.toBeInTheDocument()
  })

  it('показывает отдельные пустые состояния на каждой вкладке', async () => {
    vi.spyOn(api, 'get').mockImplementation(async () => ({ data: mkResp([], { active: 0, archive: 0, trash: 0 }) }))

    render(<Notes />)
    const user = userEvent.setup()

    expect(await screen.findByText('Заметок пока нет. Напишите первую.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Архив' }))
    expect(await screen.findByText('В архиве пока пусто.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Корзина' }))
    expect(await screen.findByText('Корзина пуста.')).toBeInTheDocument()
  })

  it('архивирует и возвращает из архива (включая участника с role: view)', async () => {
    const ownerActive = mkNote(1, { title: 'Моя заметка', archived: false })
    const viewerActive = mkNote(2, {
      owner_id: 2,
      is_owner: false,
      my_role: 'view',
      title: 'Чужая только чтение',
      archived: false,
      members: [
        { user_id: 2, display_name: 'Борис', role: 'edit', status: 'ok', color: null },
        { user_id: 1, display_name: 'Аня', role: 'view', status: 'ok', color: null },
      ],
    })
    const viewerArchived = mkNote(3, {
      owner_id: 2,
      is_owner: false,
      my_role: 'view',
      title: 'Архивная только чтение',
      archived: true,
      members: viewerActive.members,
    })

    let activeList = [ownerActive, viewerActive]
    let archiveList = [viewerArchived]
    vi.spyOn(api, 'get').mockImplementation(async (_url, cfg) => {
      const view = (cfg?.params as { view?: NoteView } | undefined)?.view ?? 'active'
      const counts = { active: activeList.length, archive: archiveList.length, trash: 0 }
      return { data: mkResp(view === 'archive' ? archiveList : view === 'trash' ? [] : activeList, counts) }
    })
    const postSpy = vi.spyOn(api, 'post').mockImplementation(async (url, body) => {
      if (url === '/notes/1/archive/') {
        const updated = { ...ownerActive, archived: (body as { archived: boolean }).archived }
        activeList = activeList.filter((n) => n.id !== 1)
        archiveList = [...archiveList, updated]
        return { data: updated }
      }
      if (url === '/notes/2/archive/') {
        const updated = { ...viewerActive, archived: (body as { archived: boolean }).archived }
        activeList = activeList.filter((n) => n.id !== 2)
        archiveList = [...archiveList, updated]
        return { data: updated }
      }
      if (url === '/notes/3/archive/') {
        const updated = { ...viewerArchived, archived: (body as { archived: boolean }).archived }
        archiveList = archiveList.filter((n) => n.id !== 3)
        activeList = [...activeList, updated]
        return { data: updated }
      }
      throw new Error(`Unexpected POST ${url}`)
    })

    render(<Notes />)
    const user = userEvent.setup()

    // 1. Владелец убирает активную заметку в архив.
    await user.click(await screen.findByRole('button', { name: 'Заметка Моя заметка' }))
    let dlg = within(screen.getByRole('dialog'))
    await user.click(dlg.getByRole('button', { name: 'В архив' }))
    expect(postSpy).toHaveBeenCalledWith('/notes/1/archive/', { archived: true })
    expect(lastToast()).toBe('Заметка убрана в архив')
    expect(kReact).toHaveBeenCalledWith('nod')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await waitFor(() => expect(screen.queryByText('Моя заметка')).not.toBeInTheDocument())

    // 2. Участник с role === 'view' тоже может убрать заметку в архив (без кнопок Сохранить/Удалить).
    await user.click(screen.getByRole('button', { name: 'Заметка Чужая только чтение' }))
    dlg = within(screen.getByRole('dialog'))
    expect(dlg.queryByRole('button', { name: 'Сохранить' })).not.toBeInTheDocument()
    expect(dlg.queryByRole('button', { name: 'Редактировать' })).not.toBeInTheDocument()
    expect(dlg.queryByRole('button', { name: 'Удалить' })).not.toBeInTheDocument()
    await user.click(dlg.getByRole('button', { name: 'В архив' }))
    expect(postSpy).toHaveBeenCalledWith('/notes/2/archive/', { archived: true })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    // 3. Возврат из архива для role === 'view'.
    await user.click(screen.getByRole('button', { name: /Архив/ }))
    await user.click(await screen.findByRole('button', { name: 'Заметка Архивная только чтение' }))
    dlg = within(screen.getByRole('dialog'))
    await user.click(dlg.getByRole('button', { name: 'Из архива' }))
    expect(postSpy).toHaveBeenCalledWith('/notes/3/archive/', { archived: false })
    expect(lastToast()).toBe('Заметка возвращена из архива')
    await waitFor(() => expect(screen.queryByText('Архивная только чтение')).not.toBeInTheDocument())
  })

  it('переносит в корзину, восстанавливает, удаляет навсегда и очищает корзину', async () => {
    const personal = mkNote(1, { title: 'Личная' })
    const shared = mkNote(4, {
      title: 'Семейная',
      members: [
        { user_id: 1, display_name: 'Аня', role: 'edit', status: 'ok', color: null },
        { user_id: 2, display_name: 'Борис', role: 'edit', status: 'ok', color: null },
      ],
    })
    const inTrashKeep = mkNote(5, { title: 'На удаление', trashed_at: new Date(Date.now() - DAY_MS).toISOString() })

    let activeList = [personal, shared]
    let trashList = [inTrashKeep]

    vi.spyOn(api, 'get').mockImplementation(async (_url, cfg) => {
      const view = (cfg?.params as { view?: NoteView } | undefined)?.view ?? 'active'
      const counts = { active: activeList.length, archive: 0, trash: trashList.length }
      return { data: mkResp(view === 'trash' ? trashList : view === 'archive' ? [] : activeList, counts) }
    })

    const deleteSpy = vi.spyOn(api, 'delete').mockImplementation(async (url) => {
      if (url === '/notes/1/') {
        activeList = activeList.filter((n) => n.id !== 1)
        trashList = [...trashList, { ...personal, trashed_at: NOW_ISO }]
        return { data: undefined }
      }
      if (url === '/notes/4/') {
        activeList = activeList.filter((n) => n.id !== 4)
        trashList = [...trashList, { ...shared, trashed_at: NOW_ISO }]
        return { data: undefined }
      }
      if (url === '/notes/5/') {
        trashList = trashList.filter((n) => n.id !== 5)
        return { data: undefined }
      }
      throw new Error(`Unexpected DELETE ${url}`)
    })

    const postSpy = vi.spyOn(api, 'post').mockImplementation(async (url) => {
      if (url === '/notes/1/restore/') {
        const restored = { ...personal, trashed_at: null }
        trashList = trashList.filter((n) => n.id !== 1)
        activeList = [...activeList, restored]
        return { data: restored }
      }
      if (url === '/notes/trash/empty/') {
        const deleted = trashList.length
        trashList = []
        return { data: { deleted } }
      }
      throw new Error(`Unexpected POST ${url}`)
    })

    render(<Notes />)
    const user = userEvent.setup()

    // 1. Личную заметку отправляем в корзину.
    await user.click(await screen.findByRole('button', { name: 'Заметка Личная' }))
    let dlg = within(screen.getByRole('dialog'))
    await user.click(dlg.getByRole('button', { name: 'Удалить' }))
    await user.click(dlg.getByRole('button', { name: 'В корзину?' }))
    expect(deleteSpy).toHaveBeenCalledWith('/notes/1/')
    expect(lastToast()).toBe('Заметка в корзине · хранится 30 дней')
    expect(kReact).toHaveBeenCalledWith('deleted')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    // 2. Общую заметку отправляем в корзину (проверяем подсказку и подтверждение).
    await user.click(screen.getByRole('button', { name: 'Заметка Семейная' }))
    dlg = within(screen.getByRole('dialog'))
    expect(dlg.getByText('Если вы отправите заметку в корзину, она исчезнет у всех, с кем вы ею поделились.')).toBeInTheDocument()
    await user.click(dlg.getByRole('button', { name: 'Удалить' }))
    await user.click(dlg.getByRole('button', { name: 'В корзину у всех?' }))
    expect(deleteSpy).toHaveBeenCalledWith('/notes/4/')
    expect(lastToast()).toBe('Заметка в корзине у всех · хранится 30 дней')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    // 3. В корзине восстанавливаем личную заметку.
    await user.click(screen.getByRole('button', { name: /Корзина/ }))
    await user.click(await screen.findByRole('button', { name: 'Заметка Личная' }))
    dlg = within(screen.getByRole('dialog'))
    expect(dlg.queryByRole('button', { name: 'Сохранить' })).not.toBeInTheDocument()
    expect(dlg.queryByRole('button', { name: 'Редактировать' })).not.toBeInTheDocument()
    expect(dlg.queryByText('Поделиться')).not.toBeInTheDocument()
    expect(dlg.queryByRole('textbox', { name: 'Заголовок' })).not.toBeInTheDocument()
    expect(dlg.getByRole('heading', { name: 'Личная' })).toBeInTheDocument()
    expect(dlg.getByText(/Заметка в корзине · удалится/)).toBeInTheDocument()
    await user.click(dlg.getByRole('button', { name: 'Восстановить' }))
    expect(postSpy).toHaveBeenCalledWith('/notes/1/restore/')
    expect(lastToast()).toBe('Заметка восстановлена')
    expect(kReact).toHaveBeenCalledWith('nod')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await waitFor(() => expect(screen.queryByText('Личная')).not.toBeInTheDocument())

    // 4. Удаляем одну заметку навсегда.
    await user.click(screen.getByRole('button', { name: 'Заметка На удаление' }))
    dlg = within(screen.getByRole('dialog'))
    await user.click(dlg.getByRole('button', { name: 'Удалить навсегда' }))
    await user.click(dlg.getByRole('button', { name: 'Точно навсегда?' }))
    expect(deleteSpy).toHaveBeenCalledWith('/notes/5/')
    expect(lastToast()).toBe('Заметка удалена навсегда')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await waitFor(() => expect(screen.queryByText('На удаление')).not.toBeInTheDocument())

    // 5. Очищаем оставшееся в корзине кнопкой «Очистить корзину».
    await user.click(screen.getByRole('button', { name: 'Очистить корзину' }))
    await user.click(screen.getByRole('button', { name: 'Очистить всё?' }))
    expect(postSpy).toHaveBeenCalledWith('/notes/trash/empty/')
    expect(lastToast()).toBe('Корзина очищена')
    expect(await screen.findByText('Корзина пуста.')).toBeInTheDocument()
  })

  it('открывает существующую заметку в просмотре, переходит в редактирование по кнопке, а новую открывает сразу в редактировании', async () => {
    const personal = mkNote(1, { title: 'Список дел', body: 'Купить молоко', tags: ['дом'] })
    const shared = mkNote(2, {
      title: 'Общая',
      body: 'Общий текст',
      members: [
        { user_id: 1, display_name: 'Аня', role: 'edit', status: 'ok', color: null },
        { user_id: 2, display_name: 'Борис', role: 'edit', status: 'ok', color: null },
      ],
    })

    vi.spyOn(api, 'get').mockImplementation(async () => ({ data: mkResp([personal, shared], { active: 2, archive: 0, trash: 0 }, [{ name: 'дом', count: 1 }]) }))
    const patchSpy = vi.spyOn(api, 'patch')

    render(<Notes />)
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Заметка Список дел' }))
    let dlg = within(screen.getByRole('dialog'))
    expect(dlg.getByRole('heading', { name: 'Список дел' })).toBeInTheDocument()
    expect(dlg.getByRole('textbox', { name: 'Текст заметки' })).toHaveAttribute('aria-readonly', 'true')
    expect(dlg.getByRole('textbox', { name: 'Текст заметки' })).toHaveTextContent('Купить молоко')
    expect(dlg.getByText('#дом')).toBeInTheDocument()
    expect(dlg.queryByRole('button', { name: 'Убрать тег дом' })).not.toBeInTheDocument()
    expect(dlg.queryByRole('textbox', { name: 'Заголовок' })).not.toBeInTheDocument()
    expect(dlg.queryByRole('textbox', { name: 'Новый тег' })).not.toBeInTheDocument()
    expect(dlg.queryByText('Цвет')).not.toBeInTheDocument()
    expect(dlg.queryByText('Поделиться')).not.toBeInTheDocument()
    expect(dlg.queryByText('Кто видит заметку')).not.toBeInTheDocument()
    expect(dlg.queryByRole('toolbar', { name: 'Оформление текста' })).not.toBeInTheDocument()
    expect(dlg.getByRole('button', { name: 'Редактировать' })).toBeInTheDocument()
    expect(dlg.getByRole('button', { name: 'Закрыть' })).toBeInTheDocument()
    expect(dlg.getByRole('button', { name: 'В архив' })).toBeInTheDocument()
    expect(dlg.getByRole('button', { name: 'Удалить' })).toBeInTheDocument()
    expect(dlg.queryByRole('button', { name: 'Сохранить' })).not.toBeInTheDocument()
    expect(dlg.queryByRole('button', { name: 'Отмена' })).not.toBeInTheDocument()

    await user.click(dlg.getByRole('button', { name: 'Редактировать' }))
    expect(patchSpy).not.toHaveBeenCalled()
    const titleInput = dlg.getByRole('textbox', { name: 'Заголовок' })
    expect(titleInput).toHaveValue('Список дел')
    expect(dlg.getByRole('toolbar', { name: 'Оформление текста' })).toBeInTheDocument()
    const appearFold = dlg.getByText('Оформление').closest('details')
    expect(appearFold).toBeInTheDocument()
    expect(appearFold).not.toHaveAttribute('open')
    expect(dlg.getByRole('textbox', { name: 'Новый тег' })).toBeInTheDocument()
    expect(dlg.getByRole('button', { name: 'Убрать тег дом' })).toBeInTheDocument()
    expect(dlg.getByRole('heading', { name: 'Поделиться' })).toBeInTheDocument()
    expect(dlg.getByRole('button', { name: 'Сохранить' })).toBeInTheDocument()
    expect(dlg.getByRole('button', { name: 'Отмена' })).toBeInTheDocument()

    await user.clear(titleInput)
    await user.type(titleInput, 'Черновик')
    await user.click(dlg.getByRole('button', { name: 'Убрать тег дом' }))
    expect(dlg.queryByRole('button', { name: 'Убрать тег дом' })).not.toBeInTheDocument()
    await user.click(dlg.getByRole('button', { name: 'Отмена' }))

    expect(dlg.getByRole('heading', { name: 'Список дел' })).toBeInTheDocument()
    expect(dlg.getByText('#дом')).toBeInTheDocument()
    expect(dlg.queryByRole('textbox', { name: 'Заголовок' })).not.toBeInTheDocument()
    expect(dlg.queryByRole('heading', { name: 'Поделиться' })).not.toBeInTheDocument()
    expect(dlg.getByRole('button', { name: 'Редактировать' })).toBeInTheDocument()

    await user.click(dlg.getByRole('button', { name: 'Закрыть' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    await user.click(screen.getByRole('button', { name: 'Заметка Общая' }))
    dlg = within(screen.getByRole('dialog'))
    expect(dlg.getByTitle('Общая заметка')).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toHaveClass('note-paper-dlg', 'tint', 'c-butter')
    expect(dlg.queryByRole('heading', { name: 'Поделиться' })).not.toBeInTheDocument()
    expect(dlg.queryByRole('group', { name: 'Права Борис' })).not.toBeInTheDocument()
    await user.click(dlg.getByRole('button', { name: 'Закрыть' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    await user.click(screen.getByRole('button', { name: 'Новая заметка' }))
    dlg = within(screen.getByRole('dialog'))
    expect(dlg.getByRole('textbox', { name: 'Заголовок' })).toBeInTheDocument()
    expect(dlg.getByRole('toolbar', { name: 'Оформление текста' })).toBeInTheDocument()
    expect(dlg.queryByText('Оформление')).not.toBeInTheDocument()
    expect(dlg.queryByText('Цвет')).not.toBeInTheDocument()
    expect(dlg.getByRole('button', { name: 'Сохранить' })).toBeInTheDocument()
    expect(dlg.getByRole('button', { name: 'Отмена' })).toBeInTheDocument()
    expect(dlg.queryByRole('button', { name: 'Редактировать' })).not.toBeInTheDocument()
    await user.click(dlg.getByRole('button', { name: 'Отмена' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('показывает фоновую космическую обложку, случайно задаёт оформление при создании и прячет выбор в свёрнутый блок при редактировании', async () => {
    const hdrNote = mkNote(10, { title: 'Космоплан', cover_preset: 'aurora', cover_layout: 'hdr' })
    const bgNote = mkNote(11, { title: 'Звёздный дневник', cover_preset: 'comet', cover_layout: 'bg' })

    vi.spyOn(api, 'get').mockImplementation(async () => ({
      data: mkResp([hdrNote, bgNote], { active: 2, archive: 0, trash: 0 }),
    }))
    const postSpy = vi.spyOn(api, 'post').mockResolvedValue({
      data: mkNote(12, { title: 'Новая заметка', body: '', cover_preset: 'galaxy', cover_layout: 'bg' }),
    })
    const patchSpy = vi.spyOn(api, 'patch').mockResolvedValue({
      data: mkNote(11, { title: 'Звёздный дневник', cover_preset: 'galaxy', cover_layout: 'bg' }),
    })

    render(<Notes />)
    const user = userEvent.setup()

    // Подзаголовка на странице нет
    expect(screen.queryByText(/Записки для себя и для близких/)).not.toBeInTheDocument()

    // Все карточки с обложкой используют фоновую раскладку has-cvr-bg
    const hdrCard = await screen.findByRole('button', { name: 'Заметка Космоплан' })
    expect(hdrCard).toHaveClass('has-cvr-bg')
    expect(hdrCard.querySelector('.note-cvr-bg img')?.getAttribute('src')).toMatch(/^data:image\/svg\+xml,/)

    const bgCard = screen.getByRole('button', { name: 'Заметка Звёздный дневник' })
    expect(bgCard).toHaveClass('has-cvr-bg')
    expect(bgCard.querySelector('.note-cvr-bg img')?.getAttribute('src')).toMatch(/^data:image\/svg\+xml,/)

    // В окне просмотра обложка отображается как фон, а при редактировании оформление свёрнуто
    await user.click(bgCard)
    expect(screen.getByRole('dialog')).toHaveClass('note-paper-dlg', 'has-cvr-bg')
    expect(screen.getByRole('dialog').querySelector('.note-cvr-bg img')).toBeInTheDocument()

    let dlg = within(screen.getByRole('dialog'))
    await user.click(dlg.getByRole('button', { name: 'Редактировать' }))
    const fold = dlg.getByText('Оформление').closest('details')!
    expect(fold).not.toHaveAttribute('open')
    await user.click(dlg.getByText('Оформление'))
    expect(fold).toHaveAttribute('open')
    expect(dlg.queryByRole('group', { name: 'Расположение обложки' })).not.toBeInTheDocument()
    await user.click(dlg.getByRole('button', { name: 'Спиральная галактика' }))
    await user.click(dlg.getByRole('button', { name: 'Сохранить' }))
    await waitFor(() =>
      expect(patchSpy).toHaveBeenCalledWith(
        '/notes/11/',
        expect.objectContaining({
          cover_preset: 'galaxy',
          cover_layout: 'bg',
        }),
      ),
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    // При создании новой заметки оформление скрыто, цвет и обложка выбираются случайно
    await user.click(screen.getByRole('button', { name: 'Новая заметка' }))
    dlg = within(screen.getByRole('dialog'))
    expect(dlg.queryByText('Оформление')).not.toBeInTheDocument()
    expect(dlg.queryByRole('group', { name: 'Космическая обложка' })).not.toBeInTheDocument()
    await user.type(dlg.getByRole('textbox', { name: 'Заголовок' }), 'Новая с автообложкой')
    await user.click(dlg.getByRole('button', { name: 'Сохранить' }))
    await waitFor(() => expect(postSpy).toHaveBeenCalledTimes(1))
    const [, sentPayload] = postSpy.mock.calls[0] as [string, { color: Note['color']; cover_preset: string; cover_layout: string }]
    expect(SPACE_COLORS.map((c) => c.id)).toContain(sentPayload.color)
    expect(COVER_KEYS).toContain(sentPayload.cover_preset)
    expect(sentPayload.cover_layout).toBe('bg')
  })

  it('позволяет кликать по чекбоксам в режиме просмотра и сохраняет через PATCH', async () => {
    const todoNote = mkNote(20, { title: 'Дела', body: '- [ ] Купить хлеб\n- [x] Позвонить маме' })
    const readonlyNote = mkNote(21, {
      owner_id: 2,
      is_owner: false,
      my_role: 'view',
      title: 'Чужие дела',
      body: '- [ ] Нельзя кликать',
    })

    vi.spyOn(api, 'get').mockImplementation(async () => ({
      data: mkResp([todoNote, readonlyNote], { active: 2, archive: 0, trash: 0 }),
    }))
    const patchSpy = vi.spyOn(api, 'patch').mockResolvedValue({
      data: { ...todoNote, body: '- [x] Купить хлеб\n- [x] Позвонить маме' },
    })

    render(<Notes />)
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Заметка Дела' }))
    let dlg = within(screen.getByRole('dialog'))
    const item = dlg.getByText('Купить хлеб')
    expect(item.closest('li')).not.toHaveClass('done')

    await user.click(item)
    expect(item.closest('li')).toHaveClass('done')
    await waitFor(() =>
      expect(patchSpy).toHaveBeenCalledWith('/notes/20/', {
        body: '- [x] Купить хлеб\n- [x] Позвонить маме',
      }),
    )
    // Остаёмся в режиме просмотра
    expect(dlg.getByRole('button', { name: 'Редактировать' })).toBeInTheDocument()
    await user.click(dlg.getByRole('button', { name: 'Закрыть' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    // В заметке только для чтения чекбокс не переключается
    patchSpy.mockClear()
    await user.click(screen.getByRole('button', { name: 'Заметка Чужие дела' }))
    dlg = within(screen.getByRole('dialog'))
    const roItem = dlg.getByText('Нельзя кликать')
    await user.click(roItem)
    expect(roItem.closest('li')).not.toHaveClass('done')
    expect(patchSpy).not.toHaveBeenCalled()
  })
})
