import { PICKABLE_GROUP_ICONS } from './VaultIcons'
import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import serverIcons from '../../../backend/core/icons.py?raw'
import { MARKS, MARK_KEYS, Mark, MarkPicker } from './Mark'

describe('значки', () => {
  it('ключи на фронтенде совпадают с допустимыми на сервере', () => {
    const py = serverIcons
    const tuple = py.slice(py.indexOf('ICON_KEYS = ('), py.indexOf(')\n', py.indexOf('ICON_KEYS = (')))
    const server = [...tuple.matchAll(/"([a-z]+)"/g)].map((m) => m[1])
    expect([...new Set([...MARK_KEYS, ...PICKABLE_GROUP_ICONS.map((g) => g.id)])].sort()).toEqual([...server].sort())
  })

  it('у каждого значка есть название и рисунок', () => {
    for (const key of MARK_KEYS) {
      expect(MARKS[key].label.length).toBeGreaterThan(2)
      const { container, unmount } = render(<Mark name={key} />)
      expect(container.querySelector('svg path, svg rect, svg circle, svg ellipse')).not.toBeNull()
      unmount()
    }
  })

  it('пустой и незнакомый ключ ничего не рисуют', () => {
    for (const name of [undefined, null, '', 'nope', '🎂']) {
      const { container, unmount } = render(<Mark name={name} />)
      expect(container.firstChild).toBeNull()
      unmount()
    }
  })

  it('цвет задаётся классом, а без названия значок скрыт от скринридеров', () => {
    const { container } = render(<Mark name="cake" color="mint" />)
    const svg = container.querySelector('svg')!
    expect(svg.getAttribute('class')).toContain('c-mint')
    expect(svg.getAttribute('aria-hidden')).toBe('true')
  })

  it('выбор значка: «нет» и любой из набора', async () => {
    const onChange = vi.fn()
    const { getByLabelText, getByTitle } = render(<MarkPicker value="cake" onChange={onChange} />)
    expect(getByLabelText('Праздник').getAttribute('aria-pressed')).toBe('true')
    await userEvent.click(getByLabelText('Сердце'))
    expect(onChange).toHaveBeenLastCalledWith('heart')
    await userEvent.click(getByTitle('Без значка'))
    expect(onChange).toHaveBeenLastCalledWith('')
  })
})
