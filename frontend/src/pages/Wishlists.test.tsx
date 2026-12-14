import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../api/client'
import type { Wishlist } from '../api/types'
import { useAuth } from '../store/auth'
import { useWishlists } from '../store/wishlists'
import { Wishlists } from './Wishlists'

const ownWishlist: Wishlist = {
  id: 7,
  name: 'День рождения',
  note: 'К октябрю',
  color: 'lilac',
  icon: 'gift',
  pattern: 'dots',
  pattern_level: 1.2,
  cover: { kind: 'preset', preset: 'sea', url: null, layout: 'hdr', x: 40, y: 60, zoom: 1.3 },
  tile_size: 'wide',
  owner_id: 1,
  is_owner: true,
  my_status: 'ok',
  total: 2,
  free: null,
  members: [{ user_id: 1, display_name: 'Аня', role: 'edit', status: 'ok', color: null }],
  link: null,
  created_at: '',
}

const otherWishlist: Wishlist = {
  id: 8,
  name: 'Подарки маме',
  note: '',
  color: 'mint',
  icon: '',
  pattern: '',
  pattern_level: 1,
  cover: { kind: 'preset', preset: 'forest', url: null, layout: 'bg', x: 50, y: 50, zoom: 1 },
  tile_size: 'big',
  owner_id: 2,
  is_owner: false,
  my_status: 'ok',
  total: 3,
  free: 2,
  members: [
    { user_id: 2, display_name: 'Мама', role: 'edit', status: 'ok', color: null },
    { user_id: 1, display_name: 'Аня', role: 'view', status: 'ok', color: null },
  ],
  link: null,
  created_at: '',
}

describe('Вишлисты: оформление плиток', () => {
  beforeEach(() => {
    vi.spyOn(api, 'get').mockResolvedValue({ data: [ownWishlist, otherWishlist] })
    useAuth.setState({ user: { id: 1, email: 'a@example.com', display_name: 'Аня', prefs: {}, date_joined: '', is_admin: false } })
    useWishlists.setState({ wishlists: [ownWishlist, otherWishlist], loaded: true })
  })

  afterEach(() => vi.restoreAllMocks())

  it('отображает узор, обложку и размер плиток для своих и чужих вишлистов', () => {
    const { container } = render(<MemoryRouter><Wishlists /></MemoryRouter>)

    const ownWrap = container.querySelector('[data-tid="7"]') as HTMLElement
    expect(ownWrap).toHaveClass('tw', 'sz-wide')
    const ownTile = ownWrap.querySelector('a.tile') as HTMLElement
    expect(ownTile).toHaveClass('tint', 'c-lilac', 'cv', 'cv-hdr')
    expect(ownTile).not.toHaveClass('nopat')
    expect(ownTile.querySelector('.cvr-hdr img')).toBeInTheDocument()

    const otherWrap = container.querySelector('[data-tid="8"]') as HTMLElement
    expect(otherWrap).toHaveClass('tw', 'sz-big')
    const otherTile = otherWrap.querySelector('a.tile') as HTMLElement
    expect(otherTile).toHaveClass('tint', 'c-mint', 'nopat', 'cv', 'cv-bg')
    expect(otherTile.querySelector('.cvr-bg img')).toBeInTheDocument()

    // Кнопка оформления есть только у своего вишлиста
    expect(screen.getByRole('button', { name: 'Оформить вишлист «День рождения»' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Оформить вишлист «Подарки маме»' })).not.toBeInTheDocument()
  })

  it('открывает AppearanceDialog и отправляет PATCH /wishlists/<id>/', async () => {
    const patch = vi.spyOn(api, 'patch').mockImplementation(async (_u: string, body: unknown) => ({
      data: { ...ownWishlist, ...(body as object) },
    }))
    const user = userEvent.setup()
    render(<MemoryRouter><Wishlists /></MemoryRouter>)

    await user.click(screen.getByRole('button', { name: 'Оформить вишлист «День рождения»' }))
    expect(screen.getByRole('dialog', { name: 'Оформление вишлиста' })).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: 'Узор' }))
    await user.click(screen.getByRole('button', { name: 'Орбиты' }))
    await user.click(screen.getByRole('tab', { name: 'Цвет' }))
    await user.click(screen.getByRole('button', { name: 'Персик' }))
    await user.click(screen.getByRole('button', { name: 'Сохранить' }))

    await waitFor(() => expect(patch).toHaveBeenCalled())
    expect(patch).toHaveBeenCalledWith('/wishlists/7/', expect.objectContaining({
      color: 'peach',
      pattern: 'orbits',
      tile_size: 'wide',
      cover_preset: 'sea',
      cover_layout: 'hdr',
    }))
    expect(useWishlists.getState().wishlists.find((w) => w.id === 7)?.pattern).toBe('orbits')
    expect(useWishlists.getState().wishlists.find((w) => w.id === 7)?.color).toBe('peach')
  })
})
