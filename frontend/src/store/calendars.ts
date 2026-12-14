import { create } from 'zustand'
import { api } from '../api/client'
import type { Calendar } from '../api/types'

interface CalendarsState {
  calendars: Calendar[]
  loaded: boolean
  load: () => Promise<void>
  upsert: (x: Calendar) => void
  remove: (id: number) => void
  reset: () => void
}

export const useCalendars = create<CalendarsState>((set) => ({
  calendars: [],
  loaded: false,

  /** Всё, в чём я участвую: моё и то, чем со мной поделились. */
  async load() {
    const { data } = await api.get<Calendar[]>('/calendars/')
    set({ calendars: data, loaded: true })
  },

  upsert(x) {
    set((s) => ({ calendars: s.calendars.some((y) => y.id === x.id) ? s.calendars.map((y) => (y.id === x.id ? x : y)) : [...s.calendars, x] }))
  },

  remove(id) {
    set((s) => ({ calendars: s.calendars.filter((y) => y.id !== id) }))
  },

  reset() {
    set({ calendars: [], loaded: false })
  },
}))
