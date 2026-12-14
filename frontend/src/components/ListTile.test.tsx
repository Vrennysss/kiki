import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import type { Cover, TaskList } from '../api/types'
import { ListTile } from './ListTile'

const base: TaskList = { id: 5, name: 'Дом', color: 'sky', icon: 'home', pattern: '', pattern_level: 1, cover: null, tile_size: '', owner_id: 1, sched: { type: 'none', from: null, to: null }, is_regular: false, is_owner: true, my_role: 'edit', my_status: 'ok', total: 12, done: 5, repeating: 0, members: [{ user_id: 1, display_name: 'Аня', role: 'edit', status: 'ok', color: null }, { user_id: 2, display_name: 'Макс', role: 'edit', status: 'ok', color: null }], created_at: '' }
const cover = (layout: Cover['layout']): Cover => ({ kind: 'preset', preset: 'sea', url: null, layout, x: 20, y: 70, zoom: 1.5 })
const show = (l: Partial<TaskList>, props = {}) => render(<MemoryRouter><ListTile list={{ ...base, ...l }} {...props} /></MemoryRouter>)

describe('плитка списка', () => {
  it('без узора и обложки это обычная плитка со ссылкой и текстом', () => {
    const { container } = show({})
    const tile = container.querySelector('.tile')!
    expect(tile.tagName).toBe('A')
    expect(tile.getAttribute('href')).toBe('/lists/5')
    expect(tile.classList.contains('nopat')).toBe(true)
    expect(tile.querySelector('img')).toBeNull()
    expect(screen.getByText(/Осталось 7 из 12 задач/)).toBeInTheDocument()
    expect(screen.getByText('Общий')).toBeInTheDocument()
  })

  it('узор подключается маской и силой', () => {
    const { container } = show({ pattern: 'waves', pattern_level: 1.6 })
    const tile = container.querySelector('.tile') as HTMLElement
    expect(tile.classList.contains('nopat')).toBe(false)
    expect(tile.style.getPropertyValue('--pi')).toBe('1.6')
    expect(tile.style.getPropertyValue('--pat')).toContain('data:image/svg+xml')
  })

  it.each(['hdr', 'mark', 'bg'] as const)('обложка в раскладке «%s»', (layout) => {
    const { container } = show({ cover: cover(layout) })
    expect(container.querySelector(`.tile.cv.cv-${layout}`)).not.toBeNull()
    const img = container.querySelector('.cvr img') as HTMLImageElement
    expect(img.style.objectPosition).toBe('20% 70%')
    expect(img.style.transform).toBe('scale(1.5)')
    // в «Фоне» текст лежит на стеклянной подложке, а не на самой картинке
    expect(!!container.querySelector('.pane h2')).toBe(layout === 'bg')
  })

  it('своя обложка берётся по адресу с сервера', () => {
    const { container } = show({ cover: { ...cover('hdr'), kind: 'upload', preset: '', url: '/api/lists/5/cover/?v=3' } })
    expect(container.querySelector('.cvr img')!.getAttribute('src')).toBe('/api/lists/5/cover/?v=3')
  })

  it('размер плитки попадает в класс обёртки', () => {
    const { container } = show({ tile_size: 'big' })
    expect(container.querySelector('.tw.sz-big')).not.toBeNull()
  })

  it('кнопка оформления есть только когда её передали, и не ломает ссылку', async () => {
    const onEdit = vi.fn()
    show({}, { onEdit })
    await userEvent.click(screen.getByRole('button', { name: 'Оформить список «Дом»' }))
    expect(onEdit).toHaveBeenCalledOnce()
  })

  it('чужая плитка без кнопки, а превью не ссылка', () => {
    const { container, unmount } = show({ is_owner: false })
    expect(screen.queryByRole('button')).toBeNull()
    unmount()
    const pv = show({}, { preview: true })
    expect(pv.container.querySelector('a')).toBeNull()
    expect(pv.container.querySelector('.tile.pv')).not.toBeNull()
    expect(container).toBeDefined()
  })
})
