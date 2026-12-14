import axios, { AxiosError } from 'axios'

/** Один клиент на всё приложение. Сессия живёт в httpOnly-cookie, CSRF-токен читается из cookie. */
export const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  xsrfCookieName: 'kiki_csrf',
  xsrfHeaderName: 'X-CSRFToken',
})

export async function ensureCsrf(): Promise<void> {
  await api.get('/auth/csrf')
}

/** Достаёт из ответа DRF понятное сообщение об ошибке. */
export function errText(e: unknown, fallback = 'Что-то пошло не так. Попробуйте ещё раз'): string {
  if (!axios.isAxiosError(e)) return fallback
  const err = e as AxiosError<unknown>
  if (!err.response) return 'Нет связи с сервером'
  if (err.response.status === 429) return 'Слишком много попыток. Подождите немного'
  const data = err.response.data
  if (typeof data === 'string') return fallback
  if (data && typeof data === 'object') {
    const d = data as Record<string, unknown>
    if (typeof d.detail === 'string') return d.detail
    for (const v of Object.values(d)) {
      if (Array.isArray(v) && typeof v[0] === 'string') return v[0]
      if (typeof v === 'string') return v
    }
  }
  return fallback
}

export function errCode(e: unknown): string | undefined {
  if (!axios.isAxiosError(e)) return undefined
  const d = e.response?.data as { code?: string } | undefined
  return d?.code
}

export function inviteUrl(token: string): string {
  return `${window.location.origin}/invite/${token}`
}

export function resetUrl(token: string): string {
  return `${window.location.origin}/reset/${token}`
}
