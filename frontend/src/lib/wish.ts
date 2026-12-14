export const PRIORITY_TEXT: Record<number, string> = { 1: 'просто нравится', 2: 'было бы здорово', 3: 'очень хочу' }
export const PRIORITIES: [1 | 2 | 3, string][] = [
  [1, 'Нравится'],
  [2, 'Здорово'],
  [3, 'Очень хочу'],
]

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const MAX_SIDE = 1600

/** Первая картинка из буфера обмена или из перетаскивания. */
export function imageFrom(data: DataTransfer | null | undefined): File | null {
  if (!data) return null
  const file = Array.from(data.files ?? []).find((f) => f.type.startsWith('image/'))
  if (file) return file
  const item = Array.from(data.items ?? []).find((i) => i.kind === 'file' && i.type.startsWith('image/'))
  return item?.getAsFile() ?? null
}

/**
 * Готовит файл к отправке. Слишком тяжёлую картинку (например, скриншот с большого экрана)
 * уменьшает в браузере, а не отвергает. Бросает Error с понятным текстом.
 */
export async function prepareImage(file: File): Promise<File> {
  if (!file.type.startsWith('image/')) throw new Error('Это не картинка. Нужны JPG, PNG, WebP или GIF')
  if (file.size <= MAX_IMAGE_BYTES) return file
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/jpeg', 0.85))
    if (blob && blob.size <= MAX_IMAGE_BYTES) return new File([blob], 'image.jpg', { type: 'image/jpeg' })
  } catch {
    /* ниже общий ответ */
  }
  throw new Error('Файл больше 5 МБ, и уменьшить его не получилось')
}

/** «через 12 дней» или «до 14 ноября». */
export function untilText(iso: string | null): string {
  if (!iso) return 'Ссылка работает, пока вы её не отзовёте.'
  const d = new Date(iso)
  return `Перестанет открываться ${d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}.`
}

export function publicUrl(token: string): string {
  return `${window.location.origin}/w/${token}`
}
