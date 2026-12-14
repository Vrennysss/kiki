import type { ZoneFile, VaultFile } from '../api/types'

/** «2,4 МБ», «96 КБ». */
export function fmtSize(n: number): string {
  if (n >= 1024 ** 3) return `${(n / 1024 ** 3).toFixed(1).replace('.', ',')} ГБ`
  if (n >= 1024 ** 2) return `${(n / 1024 ** 2).toFixed(1).replace('.', ',')} МБ`
  if (n >= 1024) return `${Math.round(n / 1024)} КБ`
  return `${n} Б`
}

export const isImageName = (name: string) => /\.(png|jpe?g|webp|gif|heic)$/i.test(name)

export const downloadUrl = (id: number) => `/api/vault/files/${id}/download/`

export const SHARE_DAYS: [string, string][] = [
  ['0', 'Постоянно'],
  ['1', '1 день'],
  ['7', '7 дней'],
  ['30', '30 дней'],
]

/** «до 14 ноября» или «постоянно». */
export function untilShort(iso: string | null): string {
  if (!iso) return 'постоянно'
  return `до ${new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}`
}

export function dayWord(iso: string): string {
  return new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })
}

/** Сколько дней осталось до срока, для подсказки: округляем вверх, но не меньше одного. */
export function daysLeft(iso: string, now = Date.now()): number {
  return Math.max(1, Math.ceil((new Date(iso).getTime() - now) / 86_400_000))
}

/** Какой из вариантов срока ближе всего к текущему, чтобы подсветить его в переключателе. */
export function nearestPreset(iso: string | null, now = Date.now()): string {
  if (!iso) return '0'
  const left = daysLeft(iso, now)
  return left <= 1 ? '1' : left <= 7 ? '7' : '30'
}

export type AnyFile = VaultFile | ZoneFile
