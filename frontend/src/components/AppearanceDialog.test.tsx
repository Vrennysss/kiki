import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../api/client'
import type { Cover, TaskList } from '../api/types'
import { useLists } from '../store/lists'
import { AppearanceDialog } from './AppearanceDialog'
import { ListTile } from './ListTile'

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

  it('упрощённый режим для списков: цвет и размер уходят без узоров и раскладок', async () => {
    const { user, onClose } = open({ ...list, pattern: 'orbits', pattern_level: 1.4 })
    expect(screen.queryByRole('tab', { name: 'Узор' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Шапка' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Мята' }))
    await user.click(screen.getByRole('button', { name: 'Широкая' }))
    await user.click(screen.getByRole('button', { name: 'Сохранить' }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(patch).toHaveBeenCalledWith('/lists/5/', expect.objectContaining({ pattern: '', color: 'mint', pattern_level: 1, tile_size: 'wide' }))
    expect(useLists.getState().lists[0].color).toBe('mint')
  })

  it('готовая обложка-созвездие (из 20 созвездий): передаётся ключ и раскладка bg', async () => {
    const { user } = open()
    expect(screen.queryByRole('button', { name: 'Чёрная дыра' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Феникс' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Южный Крест' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Орион' }))
    await user.click(screen.getByRole('button', { name: 'Сохранить' }))
    await waitFor(() => expect(patch).toHaveBeenCalled())
    expect(patch.mock.calls[0][1]).toMatchObject({ cover_preset: 'orion', cover_layout: 'bg', cover_x: 50, cover_zoom: 1, pattern: '' })
  })

  it('своя картинка сначала загружается, потом сохраняется положение bg', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue({ data: list })
    URL.createObjectURL = vi.fn(() => 'blob:x')
    URL.revokeObjectURL = vi.fn()
    const { user, container } = { ...open(), container: document.body }
    const input = container.querySelector('input[type=file]') as HTMLInputElement
    await user.upload(input, new File([new Uint8Array(10)], 'a.png', { type: 'image/png' }))
    await user.click(screen.getByRole('button', { name: 'Сохранить' }))
    await waitFor(() => expect(patch).toHaveBeenCalled())
    expect(post).toHaveBeenCalledWith('/lists/5/cover/', expect.any(FormData))
    expect(post.mock.invocationCallOrder[0]).toBeLessThan(patch.mock.invocationCallOrder[0])
    expect(patch.mock.calls[0][1]).toMatchObject({ cover_layout: 'bg', pattern: '' })
  })

  it('не картинку отклоняет сразу', async () => {
    const post = vi.spyOn(api, 'post')
    open()
    const user = userEvent.setup({ applyAccept: false })
    const input = document.querySelector('input[type=file]') as HTMLInputElement
    await user.upload(input, new File(['x'], 'a.gif', { type: 'image/gif' }))
    expect(await screen.findByText('Нужны JPG, PNG или WebP')).toBeInTheDocument()
    expect(post).not.toHaveBeenCalled()
  })

  it('«Без обложки» удаляет загруженную', async () => {
    const del = vi.spyOn(api, 'delete').mockResolvedValue({ data: list })
    const { user } = open({ ...list, cover: withCover })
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

  it('ListTile рендерит любую обложку фоном cv-bg без внутренней коробки .pane', () => {
    const { container } = render(
      <MemoryRouter>
        <ListTile list={{ ...list, cover: { kind: 'preset', preset: 'orion', url: null, layout: 'hdr', x: 50, y: 50, zoom: 1 } }} />
      </MemoryRouter>,
    )
    const tile = container.querySelector('.tile')!
    expect(tile).toHaveClass('cv', 'cv-bg', 'nopat')
    expect(tile.querySelector('.cvr-bg img')).toBeInTheDocument()
    expect(tile.querySelector('.pane')).not.toBeInTheDocument()
    expect(tile.querySelector('.scrim')).not.toBeInTheDocument()
  })
})
