import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import type { Cover, TaskList } from '../api/types'
import { useUi } from '../store/ui'
import { ListTile } from './ListTile'

const base: TaskList = { id: 5, name: 'Дом', color: 'sky', icon: 'home', pattern: '', pattern_level: 1, cover: null, tile_size: '', owner_id: 1, sched: { type: 'none', from: null, to: null }, is_regular: false, is_owner: true, my_role: 'edit', my_status: 'ok', total: 12, done: 5, repeating: 0, members: [{ user_id: 1, display_name: 'Аня', role: 'edit', status: 'ok', color: null }, { user_id: 2, display_name: 'Макс', role: 'edit', status: 'ok', color: null }], created_at: '' }
const cover = (layout: Cover['layout'], preset = 'orion'): Cover => ({ kind: 'preset', preset, url: null, layout, x: 20, y: 70, zoom: 1.5 })
const show = (l: Partial<TaskList>, props = {}) => render(<MemoryRouter><ListTile list={{ ...base, ...l }} {...props} /></MemoryRouter>)

describe('плитка списка', () => {
  it('без обложки это обычная плитка со ссылкой, текстом и пиксельной LED-шкалой', () => {
    const { container } = show({})
    const tile = container.querySelector('.tile')!
    expect(tile.tagName).toBe('A')
    expect(tile.getAttribute('href')).toBe('/lists/5')
    expect(tile.classList.contains('nopat')).toBe(true)
    expect(tile.querySelector('img')).toBeNull()
    expect(screen.getByText(/Осталось 7 из 12 задач/)).toBeInTheDocument()
    expect(screen.getByText('Общий')).toBeInTheDocument()

    const led = container.querySelector('.list-led')!
    expect(led).not.toBeNull()
    expect(led.getAttribute('aria-label')).toBe('5 задач выполнено из 12')
    expect(led.querySelectorAll('.list-led-seg')).toHaveLength(12)
    expect(led.querySelectorAll('.list-led-seg.on')).toHaveLength(5)
    expect(container.querySelector('.pebbles')).toBeNull()
  })

  it('LED-шкала масштабируется до 12 сегментов для больших списков и пуста при 0 задачах', () => {
    const { container, unmount } = show({ total: 24, done: 12 })
    expect(container.querySelectorAll('.list-led-seg')).toHaveLength(12)
    expect(container.querySelectorAll('.list-led-seg.on')).toHaveLength(6)
    unmount()

    const partial = show({ total: 30, done: 1 })
    expect(partial.container.querySelectorAll('.list-led-seg.on')).toHaveLength(1)
    partial.unmount()

    const empty = show({ total: 0, done: 0 })
    expect(empty.container.querySelectorAll('.list-led-seg')).toHaveLength(0)
    expect(empty.container.querySelector('.list-led')!.getAttribute('aria-label')).toBe('0 задач выполнено из 0')
  })

  it('старый узор в базе игнорируется (плитка всегда nopat)', () => {
    const { container } = show({ pattern: 'waves', pattern_level: 1.6 })
    const tile = container.querySelector('.tile') as HTMLElement
    expect(tile.classList.contains('nopat')).toBe(true)
    expect(tile.style.getPropertyValue('--pat')).toBe('')
  })

  it.each(['hdr', 'mark', 'bg'] as const)('обложка с любой раскладкой «%s» рендерится фоном cv-bg без .pane', (layout) => {
    const { container } = show({ cover: cover(layout) })
    expect(container.querySelector('.tile.cv.cv-bg')).not.toBeNull()
    const img = container.querySelector('.cvr-bg img') as HTMLImageElement
    expect(img).not.toBeNull()
    expect(img.style.objectPosition).toBe('20% 70%')
    expect(img.style.transform).toBe('scale(1.5)')
    expect(container.querySelector('.pane')).toBeNull()
    expect(container.querySelector('.scrim')).toBeNull()
  })

  it('минималистичная обложка подстраивает палитру под активную тему (OLED / Светлая)', () => {
    const prev = useUi.getState().theme
    useUi.setState({ theme: 'dark' })
    const dark = show({ cover: cover('bg', 'orion') })
    const darkSrc = decodeURIComponent(dark.container.querySelector('.cvr-bg img')!.getAttribute('src') ?? '')
    expect(darkSrc).toContain('#8cc8ff')
    dark.unmount()

    useUi.setState({ theme: 'light' })
    const light = show({ cover: cover('bg', 'orion') })
    const lightSrc = decodeURIComponent(light.container.querySelector('.cvr-bg img')!.getAttribute('src') ?? '')
    expect(lightSrc).toContain('#276ec2')
    light.unmount()
    useUi.setState({ theme: prev })
  })

  it('своя обложка берётся по адресу с сервера', () => {
    const { container } = show({ cover: { ...cover('hdr'), kind: 'upload', preset: '', url: '/api/lists/5/cover/?v=3' } })
    expect(container.querySelector('.cvr-bg img')!.getAttribute('src')).toBe('/api/lists/5/cover/?v=3')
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
