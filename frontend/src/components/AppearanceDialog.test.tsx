import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../api/client'
import type { Cover, TaskList } from '../api/types'
import { useLists } from '../store/lists'
import { AppearanceDialog } from './AppearanceDialog'

const list: TaskList = { id: 5, name: 'Дом', color: 'sky', icon: 'home', pattern: '', pattern_level: 1, cover: null, tile_size: '', owner_id: 1, sched: { type: 'none', from: null, to: null }, is_regular: false, is_owner: true, my_role: 'edit', my_status: 'ok', total: 3, done: 1, repeating: 0, members: [{ user_id: 1, display_name: 'Аня', role: 'edit', status: 'ok', color: null }], created_at: '' }
const withCover: Cover = { kind: 'upload', preset: '', url: '/api/lists/5/cover/?v=1', layout: 'hdr', x: 50, y: 50, zoom: 1 }

function open(l: TaskList = list) {
  const onClose = vi.fn()
  render(<MemoryRouter><AppearanceDialog open onClose={onClose} list={l} /></MemoryRouter>)
  return { onClose, user: userEvent.setup() }
}

describe('диалог оформления', () => {
  let patch: ReturnType<typeof vi.spyOn>
  beforeEach(() => {
    useLists.setState({ lists: [list], loaded: true })
    patch = vi.spyOn(api, 'patch').mockImplementation(async (_u: string, body: unknown) => ({ data: { ...list, ...(body as object) } }))
  })
  afterEach(() => vi.restoreAllMocks())

  it('узор и цвет уходят одним запросом, а плитка в списке обновляется', async () => {
    const { user, onClose } = open()
    await user.click(screen.getByRole('tab', { name: 'Узор' }))
    await user.click(screen.getByRole('button', { name: 'Орбиты' }))
    await user.click(screen.getByRole('tab', { name: 'Цвет' }))
    await user.click(screen.getByRole('button', { name: 'Мята' }))
    await user.click(screen.getByRole('button', { name: 'Сохранить' }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(patch).toHaveBeenCalledWith('/lists/5/', expect.objectContaining({ pattern: 'orbits', color: 'mint', pattern_level: 1, tile_size: '' }))
    expect(useLists.getState().lists[0].pattern).toBe('orbits')
  })

  it('готовая обложка: передаётся ключ и положение', async () => {
    const { user } = open()
    await user.click(screen.getByRole('tab', { name: 'Обложка' }))
    await user.click(screen.getByRole('button', { name: 'Фон' }))
    await user.click(screen.getByRole('button', { name: 'Чёрная дыра' }))
    await user.click(screen.getByRole('button', { name: 'Сохранить' }))
    await waitFor(() => expect(patch).toHaveBeenCalled())
    expect(patch.mock.calls[0][1]).toMatchObject({ cover_preset: 'blackhole', cover_layout: 'hdr', cover_x: 50, cover_zoom: 1 })
  })

  it('своя картинка сначала загружается, потом сохраняется положение', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue({ data: list })
    URL.createObjectURL = vi.fn(() => 'blob:x')
    URL.revokeObjectURL = vi.fn()
    const { user, container } = { ...open(), container: document.body }
    await user.click(screen.getByRole('tab', { name: 'Обложка' }))
    const input = container.querySelector('input[type=file]') as HTMLInputElement
    await user.upload(input, new File([new Uint8Array(10)], 'a.png', { type: 'image/png' }))
    await user.click(screen.getByRole('button', { name: 'Сохранить' }))
    await waitFor(() => expect(patch).toHaveBeenCalled())
    expect(post).toHaveBeenCalledWith('/lists/5/cover/', expect.any(FormData))
    expect(post.mock.invocationCallOrder[0]).toBeLessThan(patch.mock.invocationCallOrder[0])
  })

  it('не картинку отклоняет сразу', async () => {
    const post = vi.spyOn(api, 'post')
    open()
    const user = userEvent.setup({ applyAccept: false })
    await user.click(screen.getByRole('tab', { name: 'Обложка' }))
    const input = document.querySelector('input[type=file]') as HTMLInputElement
    await user.upload(input, new File(['x'], 'a.gif', { type: 'image/gif' }))
    expect(await screen.findByText('Нужны JPG, PNG или WebP')).toBeInTheDocument()
    expect(post).not.toHaveBeenCalled()
  })

  it('«Без обложки» удаляет загруженную', async () => {
    const del = vi.spyOn(api, 'delete').mockResolvedValue({ data: list })
    const { user } = open({ ...list, cover: withCover })
    await user.click(screen.getByRole('tab', { name: 'Обложка' }))
    await user.click(screen.getByRole('button', { name: 'Без обложки' }))
    await user.click(screen.getByRole('button', { name: 'Сохранить' }))
    await waitFor(() => expect(del).toHaveBeenCalledWith('/lists/5/cover/'))
    expect(patch.mock.calls[0][1]).not.toHaveProperty('cover_preset')
  })

  it('ошибка сервера показывается и окно остаётся открытым', async () => {
    patch.mockRejectedValue(new Error('boom'))
    const { user, onClose } = open()
    await user.click(screen.getByRole('button', { name: 'Сохранить' }))
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
  })
})
