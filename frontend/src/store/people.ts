import { create } from 'zustand'
import { api } from '../api/client'
import type { Person } from '../api/types'

interface PeopleState {
  people: Person[]
  loaded: boolean
  /** Все пользователи, кроме меня: из них выбирают, с кем делиться. Грузится один раз за сессию. */
  load: () => Promise<Person[]>
  reset: () => void
}

let pending: Promise<Person[]> | null = null

export const usePeople = create<PeopleState>((set, get) => ({
  people: [],
  loaded: false,

  load() {
    if (get().loaded) return Promise.resolve(get().people)
    pending ??= api
      .get<Person[]>('/people/')
      .then((r) => {
        set({ people: r.data, loaded: true })
        return r.data
      })
      .finally(() => {
        pending = null
      })
    return pending
  },

  reset() {
    set({ people: [], loaded: false })
  },
}))
