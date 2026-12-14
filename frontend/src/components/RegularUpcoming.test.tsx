import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../api/client'
import type { Task, TaskList } from '../api/types'
import { isoLocal } from '../lib/dates'
import { shortDate } from '../lib/regular'
import { useLists } from '../store/lists'
import { RegularCard } from './RegularUpcoming'

vi.mock('../kiki/runtime', () => ({ kReact: vi.fn(), kDenied: vi.fn() }))

const regular: TaskList = { id: 9, name: 'Регулярные', color: 'butter', icon: '', pattern: '', pattern_level: 1, cover: null, tile_size: '', owner_id: 1, sched: { type: 'none', from: null, to: null }, is_regular: true, is_owner: true, my_role: 'edit', my_status: 'ok', total: 0, done: 0, repeating: 6, members: [], created_at: '' }

const plus = (n: number) => {
  const d = new Date()
  return isoLocal(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n))
}
const daily = (id: number, done = false): Task => ({
  id, list_id: 9, title: `Задача ${id}`, note: '', done, done_at: null, assignee_id: null, date: isoLocal(),
  repeat: { type: 'weekly', days: [0, 1, 2, 3, 4, 5, 6], every: 1, until: null }, occurrence: isoLocal(), created_at: '',
})
const every = (id: number, title: string, n: number, from: number): Task => ({
  ...daily(id), title, date: plus(from), occurrence: null, repeat: { type: 'interval', days: [], every: n, until: null },
})
const card = (onOpen = () => {}) => render(<MemoryRouter><RegularCard onOpen={onOpen} /></MemoryRouter>)
// CSS в тестах заглушен (и `?raw` тоже), поэтому читаем файл стилей с диска; имя модуля в переменной — у src нет типов node.
const readCss = async (): Promise<string> => {
  const fs = 'node:fs'
  const { readFileSync } = await import(/* @vite-ignore */ fs)
  return readFileSync('src/styles/tasks.css', 'utf8')
}
const tiles = () => Array.from(document.querySelectorAll<HTMLElement>('.rg-strip > .rgt'))

describe('RegularCard', () => {
  beforeEach(() => {
    localStorage.clear()
    useLists.setState({ lists: [regular], loaded: true })
  })
  afterEach(() => vi.restoreAllMocks())

  it('ряд из 5 ближайших плиток по хронологии: повторы одного правила — отдельные плитки', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ data: [every(2, 'Б: полить', 3, 1), every(1, 'А: зарядка', 2, 0)] })
    card()
    await screen.findByText('сегодня')
    expect(tiles()).toHaveLength(5)
    expect(tiles().map((t) => t.querySelector('.rgt-title')!.textContent)).toEqual(['А: зарядка', 'Б: полить', 'А: зарядка', 'А: зарядка', 'Б: полить'])
    expect(tiles().map((t) => t.querySelector('.rgt-when')!.textContent)).toEqual(['сегодня', 'завтра', 'через 2 дня', 'через 4 дня', 'через 4 дня'])
    expect(tiles().map((t) => t.querySelector('.rgt-date')!.textContent)).toEqual([0, 1, 2, 4, 4].map((n) => shortDate(plus(n))))
    // отмечается только сегодняшняя, будущие — просмотр
    expect(screen.getAllByRole('button', { name: /Отметить выполнение/ })).toHaveLength(1)
    expect(screen.queryByRole('button', { name: /Показать ещё/ })).toBeNull()
  })

  it('задач меньше пяти — плиток столько, сколько есть; далёкий повтор тоже виден', async () => {
    const far = { ...every(7, 'Страховка', 1, 21), repeat: { type: 'interval' as const, days: [], every: 1, until: plus(21) } }
    vi.spyOn(api, 'get').mockResolvedValue({ data: [far] })
    card()
    expect(await screen.findByText('через 21 день')).toBeInTheDocument()
    expect(tiles()).toHaveLength(1)
  })

  it('название целиком: в DOM без обрезки, у плитки нет line-clamp и многоточия, длинное — мельче', async () => {
    const long = 'Позвонить в управляющую компанию и передать показания счётчиков воды и электричества до 25 числа'
    vi.spyOn(api, 'get').mockResolvedValue({ data: [{ ...daily(1), title: long }] })
    card()
    const title = (await screen.findAllByText(long))[0]
    expect(title.textContent).toBe(long)
    expect(title.className).toContain('xl')
    const css = (await readCss()).replace(/\/\*[\s\S]*?\*\//g, '')
    const rules = css.match(/[^{}]*\.rgt[^{}]*\{[^}]*\}/g)!.join('\n')
    expect(rules).not.toMatch(/ellipsis|line-clamp/)
    expect(css.match(/\.rgt-title \{[^}]*\}/)![0]).not.toMatch(/nowrap|overflow:\s*hidden/)
  })

  it('сворачивается, в заголовке бейдж «сегодня: N», состояние запоминается', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ data: [daily(1, true), daily(2), daily(3)] })
    const { unmount } = card()
    const head = await screen.findByRole('button', { name: /Регулярные задачи/ })
    expect(head).toHaveAttribute('aria-expanded', 'true')
    expect(within(head).getByText('сегодня: 2')).toBeInTheDocument()
    fireEvent.click(head)
    expect(head).toHaveAttribute('aria-expanded', 'false')
    expect(document.getElementById(head.getAttribute('aria-controls')!)).toHaveAttribute('aria-hidden', 'true')
    expect(localStorage.getItem('kiki-regular-open')).toBe('0')
    unmount()
    card()
    const again = await screen.findByRole('button', { name: /Регулярные задачи/ })
    expect(again).toHaveAttribute('aria-expanded', 'false')
    expect(within(again).getByText('сегодня: 2')).toBeInTheDocument()
    fireEvent.click(again)
    expect(again).toHaveAttribute('aria-expanded', 'true')
    expect(localStorage.getItem('kiki-regular-open')).toBeNull()
  })

  it('всё на сегодня отмечено — «сегодня: всё сделано»', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ data: [daily(1, true), daily(2, true)] })
    card()
    expect(await screen.findByText('сегодня: всё сделано')).toBeInTheDocument()
  })

  it('отметка сегодняшней: сервер не принял — птичка откатывается', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ data: [daily(1)] })
    const patch = vi.spyOn(api, 'patch').mockRejectedValue(new Error('нет сети'))
    card()
    const chk = await screen.findByRole('button', { name: 'Отметить выполнение: Задача 1' })
    await act(async () => { fireEvent.click(chk) })
    expect(patch).toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Отметить выполнение: Задача 1' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('без подсказки под заголовком; справа в ряду узкая кнопка открывает список', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ data: [daily(1)] })
    const onOpen = vi.fn()
    card(onOpen)
    await screen.findByText('сегодня')
    expect(screen.queryByText(/Что повторяется/)).toBeNull()
    expect(document.querySelector('.rg-card .sub')).toBeNull()
    expect(screen.queryByText('Весь список')).toBeNull()
    const open = screen.getByRole('button', { name: 'Открыть список регулярных задач' })
    expect(open).toHaveAttribute('title', 'Открыть список регулярных задач')
    expect(open.parentElement!.classList.contains('rg-row')).toBe(true)
    expect(open.parentElement!.lastElementChild).toBe(open)
    fireEvent.click(open)
    expect(onOpen).toHaveBeenCalled()
  })

  it('без регулярных задач — короткий текст и «Добавить»', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ data: [] })
    const onOpen = vi.fn()
    card(onOpen)
    expect(await screen.findByText('Пока нет регулярных задач')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Открыть список регулярных' }))
    expect(onOpen).toHaveBeenCalled()
  })
})
