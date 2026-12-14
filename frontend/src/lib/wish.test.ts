import { describe, expect, it } from 'vitest'
import { imageFrom, prepareImage, publicUrl, untilText } from './wish'

const file = (type: string, size = 10) => new File([new Uint8Array(size)], 'f', { type })

describe('imageFrom', () => {
  it('берёт первую картинку и пропускает остальное', () => {
    const png = file('image/png')
    const dt = { files: [file('text/plain'), png], items: [] } as unknown as DataTransfer
    expect(imageFrom(dt)).toBe(png)
    expect(imageFrom({ files: [file('text/plain')], items: [] } as unknown as DataTransfer)).toBeNull()
    expect(imageFrom(null)).toBeNull()
  })

  it('находит картинку среди items, когда files пуст (скриншот из буфера)', () => {
    const png = file('image/png')
    const dt = { files: [], items: [{ kind: 'file', type: 'image/png', getAsFile: () => png }] } as unknown as DataTransfer
    expect(imageFrom(dt)).toBe(png)
  })
})

describe('prepareImage', () => {
  it('пропускает нормальную картинку как есть', async () => {
    const f = file('image/jpeg', 1000)
    expect(await prepareImage(f)).toBe(f)
  })
  it('отвергает не картинку', async () => {
    await expect(prepareImage(file('application/pdf'))).rejects.toThrow('не картинка')
  })
  it('слишком тяжёлую картинку, которую нельзя уменьшить, отвергает с понятным текстом', async () => {
    await expect(prepareImage(file('image/png', 6 * 1024 * 1024))).rejects.toThrow('5 МБ')
  })
})

describe('untilText и publicUrl', () => {
  it('описывает срок', () => {
    expect(untilText(null)).toContain('пока вы её не отзовёте')
    expect(untilText('2026-11-14T10:00:00Z')).toMatch(/^Перестанет открываться 14 ноября/)
  })
  it('собирает адрес страницы гостя', () => {
    expect(publicUrl('abc')).toMatch(/\/w\/abc$/)
  })
})
