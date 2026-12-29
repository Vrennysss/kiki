import { create } from 'zustand'
import { api, ensureCsrf } from '../api/client'
import type { Prefs, User } from '../api/types'
import { applyKikiPrefs } from '../kiki/runtime'
import { parseBgConfig } from '../lib/background'
import { clearPageCache } from '../lib/pageCache'
import { useBirthdays } from './birthdays'
import { useCalendars } from './calendars'
import { useLists } from './lists'
import { usePeople } from './people'
import { useWishlists } from './wishlists'
import { useZones } from './zones'
import { parseDotMatrix, useUi } from './ui'

type Status = 'loading' | 'anon' | 'authed'

interface AuthState {
  user: User | null
  status: Status
  init: () => Promise<void>
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  setUser: (u: User) => void
  updateProfile: (patch: { display_name: string }) => Promise<void>
  /** Сохраняет часть настроек (внешний вид KIKI, тема…) сразу на экране и на сервере. */
  savePrefs: (patch: Partial<Prefs>) => Promise<void>
}

/** Настройки пользователя действуют на всех его устройствах: применяем их сразу после входа. */
function applyPrefs(user: User) {
  const p = user.prefs ?? {}
  applyKikiPrefs({ motion: p.motion ?? 'full', follow: p.follow ?? true, react: p.react ?? true })
  if (p.theme) useUi.getState().setTheme(p.theme, undefined, true)
  if (p.bg) useUi.getState().setBg(parseBgConfig(p.bg))
  if (typeof p.bg_anim === 'boolean') useUi.getState().setBgAnim(p.bg_anim)
  if (p.dotMatrix) useUi.getState().setDotMatrix(parseDotMatrix(p.dotMatrix))
}

export const useAuth = create<AuthState>((set, get) => ({
  user: null,
  status: 'loading',

  async init() {
    try {
      await ensureCsrf()
      const { data } = await api.get<User>('/auth/me')
      set({ user: data, status: 'authed' })
      applyPrefs(data)
    } catch {
      set({ user: null, status: 'anon' })
    }
  },

  async login(email, password) {
    const { data } = await api.post<User>('/auth/login', { email, password })
    await ensureCsrf() // после входа Django выдаёт новый CSRF-токен
    set({ user: data, status: 'authed' })
    applyPrefs(data)
  },

  async logout() {
    try {
      await api.post('/auth/logout')
    } finally {
      set({ user: null, status: 'anon' })
      // Чужие данные не должны остаться на экране после выхода.
      useLists.getState().reset()
      useCalendars.getState().reset()
      useBirthdays.getState().reset()
      useWishlists.getState().reset()
      useZones.getState().reset()
      usePeople.getState().reset()
      clearPageCache()
    }
  },

  setUser(u) {
    set({ user: u, status: 'authed' })
    applyPrefs(u)
  },

  async updateProfile(patch) {
    const { data } = await api.patch<User>('/auth/me', patch)
    set({ user: data })
  },

  async savePrefs(patch) {
    const user = get().user
    if (!user) return
    const prefs: Prefs = { ...user.prefs, ...patch }
    set({ user: { ...user, prefs } })
    applyKikiPrefs({ motion: prefs.motion, follow: prefs.follow, react: prefs.react })
    try {
      await api.patch('/auth/me', { prefs })
    } catch {
      useUi.getState().toast('Не удалось сохранить настройки. Они действуют только на этом экране')
    }
  },
}))
