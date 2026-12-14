import { create } from 'zustand'
import { api } from '../api/client'
import type { Birthday } from '../api/types'

interface BirthdaysState {
  items: Birthday[]
  loaded: boolean
  load: () => Promise<void>
  upsert: (x: Birthday) => void
  remove: (id: number) => void
  reset: () => void
}

export const useBirthdays = create<BirthdaysState>((set) => ({
  items: [],
  loaded: false,

  async load() {
    const { data } = await api.get<Birthday[]>('/birthdays/')
    set({ items: data, loaded: true })
  },

  upsert(x) {
    set((s) => ({ items: s.items.some((y) => y.id === x.id) ? s.items.map((y) => (y.id === x.id ? x : y)) : [...s.items, x] }))
  },

  remove(id) {
    set((s) => ({ items: s.items.filter((y) => y.id !== id) }))
  },

  reset() {
    set({ items: [], loaded: false })
  },
}))