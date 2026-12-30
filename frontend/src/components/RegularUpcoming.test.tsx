import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../api/client'
import type { Task, TaskList } from '../api/types'
import { kReact } from '../kiki/runtime'
import { isoLocal } from '../lib/dates'
import { clearPageCache, setPageCache } from '../lib/pageCache'
import { useLists } from '../store/lists'
import { repeatCompact, untilCompact } from '../lib/regular'
import { RegularCard, RegularSoon } from './RegularUpcoming'

vi.mock('../kiki/runtime', () => ({ kReact: vi.fn(), kDenied: vi.fn() }))

const regular: TaskList = {
  id: 9, name: 'Регулярные', color: 'butter', icon: '', pattern: '', pattern_level: 1, cover: null, tile_size: '',
  owner_id: 1, sched: { type: 'none', from: null, to: null }, is_regular: true, is_owner: true,
  my_role: 'edit', my_status: 'ok', total: 0, done: 0, repeating: 6, members: [], created_at: '',
}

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
const nodes = () => Array.from(document.querySelectorAll<HTMLElement>('.orb-track > .orb-node'))
const readRegularCss = async (): Promise<string> => {
  const fs = 'node:fs'
  const { readFileSync } = await import(/* @vite-ignore */ fs)
  return readFileSync('src/styles/regular.css', 'utf8')
}

describe('RegularCard', () => {
  beforeEach(() => {
    localStorage.clear()
    clearPageCache()
    vi.clearAllMocks()
    useLists.setState({ lists: [regular], loaded: true })
  })
  afterEach(() => vi.restoreAllMocks())

  it('орбита из 5 ближайших повторов по хронологии; отмечается только сегодняшняя', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ data: [every(2, 'Б: полить', 3, 1), every(1, 'А: зарядка', 2, 0)] })
    card()
    await screen.findByText('сегодня: 1')
    expect(nodes()).toHaveLength(5)
    expect(nodes().map((n) => n.querySelector('.orb-node-title')!.textContent)).toEqual([
      'А: зарядка', 'Б: полить', 'А: зарядка', 'А: зарядка', 'Б: полить',
    ])
    expect(screen.getAllByRole('button', { name: /Отметить выполнение/ })).toHaveLength(1)
  })

  it('состояние «сегодня: нет»: показывает узел «На сегодня повторов нет» и будущие повторы', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ data: [every(2, 'Полить цветы', 3, 1), every(3, 'Оплатить счёт', 5, 2)] })
    card()
    expect(await screen.findByText('сегодня: нет')).toBeInTheDocument()
    expect(screen.getByText('На сегодня повторов нет')).toBeInTheDocument()
    expect(screen.getByText('орбита свободна')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Отметить выполнение/ })).toBeNull()
    expect(nodes()[0].classList.contains('is-idle')).toBe(true)
    expect(nodes().length).toBeLessThanOrEqual(5)
  })

  it('название целиком: без line-clamp и многоточия в стилях узла', async () => {
    const long = 'Позвонить в управляющую компанию и передать показания счётчиков воды и электричества до 25 числа'
    vi.spyOn(api, 'get').mockResolvedValue({ data: [{ ...daily(1), title: long }] })
    card()
    const title = (await screen.findAllByText(long))[0]
    expect(title.textContent).toBe(long)
    const css = (await readRegularCss()).replace(/\/\*[\s\S]*?\*\//g, '')
    expect(css.match(/\.orb-node-title \{[^}]*\}/)![0]).not.toMatch(/nowrap|ellipsis|line-clamp|overflow:\s*hidden/)
    expect(css).not.toMatch(/backdrop-filter|feGaussianBlur|feTurbulence|mix-blend-mode|translateZ\(0\)/)
  })

  it('всё на сегодня отмечено — «сегодня: всё сделано»', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ data: [daily(1, true), daily(2, true)] })
    card()
    expect(await screen.findByText('сегодня: всё сделано')).toBeInTheDocument()
  })

  it('отметка сегодняшней задачи в 1 клик: оптимистично, PATCH, реакция KIKI и откат при ошибке', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ data: [daily(1)] })
    const patch = vi.spyOn(api, 'patch').mockResolvedValue({ data: {} })
    card()
    const btn = await screen.findByRole('button', { name: 'Отметить выполнение: Задача 1' })
    await act(async () => { fireEvent.click(btn) })
    expect(patch).toHaveBeenCalledWith('/tasks/1/', { done: true, occurrence: isoLocal() }, { params: { date: isoLocal() } })
    expect(screen.getByRole('button', { name: 'Вернуть в работу: Задача 1' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('сегодня: всё сделано')).toBeInTheDocument()
    expect(kReact).toHaveBeenCalledWith('alldone')

    // Ошибка сервера при снятии отметки — откатывается обратно в done=true
    patch.mockRejectedValueOnce(new Error('нет сети'))
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Вернуть в работу: Задача 1' })) })
    expect(screen.getByRole('button', { name: 'Вернуть в работу: Задача 1' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('кнопка «Все правила» открывает список регулярных задач', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ data: [daily(1)] })
    const onOpen = vi.fn()
    card(onOpen)
    await screen.findByText('сегодня: 1')
    fireEvent.click(screen.getByRole('button', { name: 'Открыть список регулярных задач' }))
    expect(onOpen).toHaveBeenCalled()
  })

  it('без регулярных задач — компактная пустая орбита и кнопка «Добавить»', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ data: [] })
    const onOpen = vi.fn()
    card(onOpen)
    expect(await screen.findByText('Пока нет регулярных задач')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Открыть список регулярных' }))
    expect(onOpen).toHaveBeenCalled()
  })

  it('кэш pageCache: при повторном открытии задачи показываются мгновенно без заглушки «Пусто»', () => {
    setPageCache(`regular:9:${isoLocal()}`, [daily(1)])
    // Запрос ещё не завершился (pending promise)
    vi.spyOn(api, 'get').mockReturnValue(new Promise(() => {}))
    card()
    expect(screen.getAllByText('Задача 1')).toHaveLength(5)
    expect(screen.getByText('сегодня: 1')).toBeInTheDocument()
    expect(screen.queryByText('Пока нет регулярных задач')).toBeNull()
  })

  it('первая загрузка без кэша: пока запрос в полёте, не рендерит заглушку «Пусто»', () => {
    vi.spyOn(api, 'get').mockReturnValue(new Promise(() => {}))
    card()
    expect(screen.queryByText('Пока нет регулярных задач')).toBeNull()
    expect(document.querySelector('.orb-panel.is-loading')).not.toBeNull()
  })

  it('компактные пиктограммы-чипы с полными расшифровками в title и HUD-тултипе (без обрезания)', async () => {
    const monthly5: Task = {
      ...daily(10),
      title: 'Показания счётчиков',
      date: plus(6),
      occurrence: null,
      repeat: { type: 'monthly', days: [Number(plus(6).slice(8))], every: 1, until: null },
    }
    vi.spyOn(api, 'get').mockResolvedValue({ data: [daily(1), monthly5] })
    card()
    await screen.findByText('сегодня: 1')

    const first = nodes()[0]
    const repChip = first.querySelector<HTMLElement>('.orb-chip-rep')!
    const untilChip = first.querySelector<HTMLElement>('.orb-chip-until')!
    expect(repChip.querySelector('.orb-chip-txt')!.textContent).toBe('1д')
    expect(repChip.getAttribute('title')).toBe('Каждый день')
    expect(repChip.querySelector('.orb-tip')!.textContent).toBe('Каждый день')
    expect(untilChip.querySelector('.orb-chip-txt')!.textContent).toBe('сегодня')
    expect(untilChip.getAttribute('title')).toBe('Запланировано на сегодня — нажмите, чтобы отметить')
    expect(untilChip.querySelector('.orb-tip')!.textContent).toBe('Запланировано на сегодня — нажмите, чтобы отметить')

    const css = (await readRegularCss()).replace(/\/\*[\s\S]*?\*\//g, '')
    expect(css.match(/\.orb-panel \{[^}]*\}/)![0]).toMatch(/overflow:\s*visible/)
    expect(css.match(/\.orb-meta \{[^}]*\}/)![0]).not.toMatch(/ellipsis|overflow:\s*hidden/)
  })
})

describe('RegularSoon', () => {
  beforeEach(() => {
    localStorage.clear()
    clearPageCache()
    vi.clearAllMocks()
    useLists.setState({ lists: [regular], loaded: true })
  })
  afterEach(() => vi.restoreAllMocks())

  it('рендерится в космическом таймлайне .orb-panel с до 5 ближайших задач (кроме сегодня) и ссылкой «Все»', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({
      data: [every(1, 'Сегодняшняя', 7, 0), every(2, 'Полить цветы', 2, 1), every(3, 'Оплатить счёт', 3, 2)],
    })
    render(<MemoryRouter><RegularSoon /></MemoryRouter>)
    expect(await screen.findByText('Ближайшие регулярные')).toBeInTheDocument()
    expect(document.querySelector('.orb-panel.orb-soon')).not.toBeNull()
    expect(document.querySelector('.rg-card')).toBeNull()

    const link = screen.getByRole('link', { name: 'Все регулярные задачи' })
    expect(link).toHaveAttribute('href', '/lists/9')

    const soonNodes = nodes()
    expect(soonNodes.length).toBeGreaterThan(0)
    expect(soonNodes.length).toBeLessThanOrEqual(5)
    expect(soonNodes.some((n) => n.querySelector('.orb-node-title')?.textContent === 'Сегодняшняя')).toBe(false)

    const first = soonNodes[0]
    expect(first.querySelector('.orb-chip-rep .orb-chip-txt')!.textContent).toBe('2д')
    expect(first.querySelector('.orb-chip-rep')!.getAttribute('title')).toBe('Каждые 2 дня')
    expect(first.querySelector('.orb-chip-until .orb-chip-txt')!.textContent).toBe('+1д')
    expect(first.querySelector('.orb-chip-until')!.getAttribute('title')).toMatch(/^Завтра, /)
  })

  it('показывает до 5 ближайших будущих задач даже если они дальше 7 дней', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({
      data: [
        every(1, 'Сегодняшняя', 40, 0),
        every(2, 'Через 10 дней', 30, 10),
        every(3, 'Через 15 дней', 30, 15),
        every(4, 'Через 20 дней', 30, 20),
        every(5, 'Через 25 дней', 30, 25),
        every(6, 'Через 30 дней', 30, 30),
        every(7, 'Через 35 дней', 30, 35),
      ],
    })
    render(<MemoryRouter><RegularSoon /></MemoryRouter>)
    expect(await screen.findByText('Ближайшие регулярные')).toBeInTheDocument()
    const soonNodes = nodes()
    expect(soonNodes).toHaveLength(5)
    expect(soonNodes.map((n) => n.querySelector('.orb-node-title')!.textContent)).toEqual([
      'Через 10 дней',
      'Через 15 дней',
      'Через 20 дней',
      'Через 25 дней',
      'Через 30 дней',
    ])
  })

  it('возвращает null, если нет ближайших будущих задач или нет регулярного списка', async () => {
    const onlyToday: Task = {
      ...every(1, 'Только сегодня', 30, 0),
      repeat: { type: 'interval', days: [], every: 30, until: isoLocal() },
    }
    vi.spyOn(api, 'get').mockResolvedValue({ data: [onlyToday] })
    const { container } = render(<MemoryRouter><RegularSoon /></MemoryRouter>)
    await act(async () => { await Promise.resolve() })
    expect(container.firstChild).toBeNull()
  })

  it('использует pageCache для мгновенного отображения без мигания', () => {
    setPageCache(`regular:9:${isoLocal()}`, [every(2, 'Кэшированная', 3, 1)])
    vi.spyOn(api, 'get').mockReturnValue(new Promise(() => {}))
    render(<MemoryRouter><RegularSoon /></MemoryRouter>)
    expect(screen.getByText('Ближайшие регулярные')).toBeInTheDocument()
    expect(screen.getAllByText('Кэшированная').length).toBeGreaterThan(0)
  })
})

describe('repeatCompact & untilCompact', () => {
  it('repeatCompact возвращает короткий код и полную расшифровку для всех типов правил', () => {
    expect(repeatCompact({ type: 'interval', days: [], every: 1, until: null })).toEqual({ short: '1д', full: 'Каждый день' })
    expect(repeatCompact({ type: 'interval', days: [], every: 3, until: null })).toEqual({ short: '3д', full: 'Каждые 3 дня' })
    expect(repeatCompact({ type: 'weekly', days: [0, 1, 2, 3, 4, 5, 6], every: 1, until: null })).toEqual({ short: '1д', full: 'Каждый день' })
    expect(repeatCompact({ type: 'weekly', days: [0, 1, 2, 3, 4], every: 1, until: null })).toEqual({ short: 'будни', full: 'По будням' })
    expect(repeatCompact({ type: 'weekly', days: [0], every: 1, until: null })).toEqual({ short: 'Пн', full: 'По пн' })
    expect(repeatCompact({ type: 'weekly', days: [0, 3], every: 1, until: null })).toEqual({ short: 'Пн, Чт', full: 'По пн, чт' })
    expect(repeatCompact({ type: 'weekly', days: [0, 2, 4], every: 1, until: null })).toEqual({ short: '1н', full: 'По пн, ср, пт' })
    expect(repeatCompact({ type: 'monthly', days: [5], every: 1, until: null })).toEqual({ short: '5-го', full: '5 числа каждого месяца' })
    expect(repeatCompact({ type: 'monthly', days: [-1], every: 1, until: null })).toEqual({ short: 'посл.', full: 'В последний день месяца' })
    expect(repeatCompact({ type: 'monthly', days: [1, 15], every: 1, until: null })).toEqual({ short: '1м', full: '1, 15 числа каждого месяца' })
  })

  it('untilCompact форматирует сегодня, готово, завтра и будущие даты', () => {
    expect(untilCompact('2026-12-30', '2026-12-30')).toEqual({
      short: 'сегодня',
      full: 'Запланировано на сегодня — нажмите, чтобы отметить',
    })
    expect(untilCompact('2026-12-30', '2026-12-30', true)).toEqual({
      short: 'готово',
      full: 'Выполнено сегодня',
    })
    const tmr = untilCompact('2026-12-31', '2026-12-30')
    expect(tmr.short).toBe('+1д')
    expect(tmr.full).toMatch(/^Завтра, /)
    const fut = untilCompact('2027-01-05', '2026-12-30')
    expect(fut.short).toBe('+6д')
    expect(fut.full).toMatch(/^Через 6 дней, /)
  })
})
