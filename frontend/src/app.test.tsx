import { AxiosError, type AxiosResponse } from 'axios'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { errText } from './api/client'
import { ConfirmButton } from './components/ConfirmButton'
import { createKiki, DEFAULT_KIKI, parseKikiConfig } from './kiki'
import { DEFAULT_DOT_MATRIX, parseDotMatrix, useUi } from './store/ui'
import { safeNext } from './pages/Login'
import { greeting } from './pages/Today'

function apiError(status: number, data: unknown) {
  return new AxiosError('x', 'ERR', undefined, undefined, { status, data } as AxiosResponse)
}

describe('safeNext', () => {
  it('пропускает только внутренние пути', () => {
    expect(safeNext('/spaces/1')).toBe('/spaces/1')
    expect(safeNext('//evil.example')).toBe('/')
    expect(safeNext('https://evil.example')).toBe('/')
    expect(safeNext(null)).toBe('/')
  })
})

describe('greeting', () => {
  it('зависит от времени суток', () => {
    expect(greeting(new Date(2026, 9, 15, 8))).toBe('Доброе утро')
    expect(greeting(new Date(2026, 9, 15, 13))).toBe('Добрый день')
    expect(greeting(new Date(2026, 9, 15, 20))).toBe('Добрый вечер')
    expect(greeting(new Date(2026, 9, 15, 2))).toBe('Доброй ночи')
  })
})

describe('parseKikiConfig', () => {
  it('подставляет умолчания для пустых, битых и старых настроек', () => {
    expect(parseKikiConfig(undefined)).toEqual(DEFAULT_KIKI)
    expect(parseKikiConfig({ color: 'neon', variant: 'cube' })).toEqual(DEFAULT_KIKI)
    expect(parseKikiConfig({ color: 'lilac', silh: 'drop', eyes: 'oval', extra: 'ears' })).toEqual(DEFAULT_KIKI)
    expect(parseKikiConfig({ color: 'oled', silh: 'tall', eyes: 'dot', extra: 'none' })).toEqual({
      variant: 'horizon',
      color: 'oled',
    })
  })
  it('сохраняет допустимые значения', () => {
    expect(parseKikiConfig({ variant: 'gargantua', color: 'cyber' })).toEqual({
      variant: 'gargantua',
      color: 'cyber',
    })
    expect(parseKikiConfig({ variant: 'singularity', color: 'uv' })).toEqual({
      variant: 'singularity',
      color: 'uv',
    })
    expect(parseKikiConfig({ variant: 'horizon', color: 'led' })).toEqual({
      variant: 'horizon',
      color: 'led',
    })
  })
})

describe('Dot-Matrix', () => {
  it('parseDotMatrix возвращает high по умолчанию и принимает off/low/high', () => {
    expect(parseDotMatrix(undefined)).toBe(DEFAULT_DOT_MATRIX)
    expect(parseDotMatrix('vivid')).toBe('high')
    expect(parseDotMatrix('off')).toBe('off')
    expect(parseDotMatrix('low')).toBe('low')
    expect(parseDotMatrix('high')).toBe('high')
  })

  it('синхронизирует data-dm и SVG-маски маскота KIKI (включая глаза)', () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    useUi.getState().setDotMatrix('high')
    const k = createKiki(host, { variant: 'horizon', color: 'led' })
    expect(document.documentElement.dataset.dm).toBe('high')
    expect(host.querySelector('.bh-back')?.getAttribute('mask')).toMatch(/^url\(#bh\d+-mask\)$/)
    expect(host.querySelector('.bh-face-mask')?.getAttribute('mask')).toMatch(/^url\(#bh\d+-emask\)$/)
    expect(host.querySelector('.bh-photon-wrap')?.getAttribute('mask')).toMatch(/^url\(#bh\d+-mask\)$/)

    useUi.getState().setDotMatrix('low')
    expect(host.querySelector('.bh-back')?.getAttribute('mask')).toMatch(/^url\(#bh\d+-mask\)$/)
    expect(host.querySelector('.bh-face-mask')?.getAttribute('mask')).toMatch(/^url\(#bh\d+-emask\)$/)
    expect(host.querySelector('.bh-photon-wrap')?.getAttribute('mask')).toBeNull()

    useUi.getState().setDotMatrix('off')
    expect(host.querySelector('.bh-back')?.getAttribute('mask')).toBeNull()
    expect(host.querySelector('.bh-face-mask')?.getAttribute('mask')).toBeNull()

    useUi.getState().setDotMatrix('high')
    k.destroy()
    host.remove()
  })
})

describe('errText', () => {
  it('достаёт detail из ответа DRF', () => {
    expect(errText(apiError(400, { detail: 'Неверная почта или пароль' }))).toBe('Неверная почта или пароль')
  })
  it('достаёт первую ошибку поля', () => {
    expect(errText(apiError(400, { password: ['Слишком простой пароль'] }))).toBe('Слишком простой пароль')
  })
  it('сообщает про троттлинг и отсутствие сети', () => {
    expect(errText(apiError(429, {}))).toMatch(/Слишком много/)
    expect(errText(new AxiosError('net'))).toBe('Нет связи с сервером')
  })
})

describe('ConfirmButton', () => {
  it('срабатывает только со второго нажатия', async () => {
    const onConfirm = vi.fn()
    render(<ConfirmButton onConfirm={onConfirm}>Удалить</ConfirmButton>)
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Удалить' }))
    expect(onConfirm).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Нажмите ещё раз' }))
    expect(onConfirm).toHaveBeenCalledOnce()
  })
})
