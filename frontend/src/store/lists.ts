import { create } from 'zustand'
import { api } from '../api/client'
import type { TaskList } from '../api/types'

interface ListsState {
  lists: TaskList[]
  loaded: boolean
  load: () => Promise<void>
  upsert: (x: TaskList) => void
  remove: (id: number) => void
  reset: () => void
}

export const useLists = create<ListsState>((set) => ({
  lists: [],
  loaded: false,

  /** Всё, в чём я участвую: моё и то, чем со мной поделились. */
  async load() {
    const { data } = await api.get<TaskList[]>('/lists/')
    set({ lists: data, loaded: true })
  },

  upsert(x) {
    set((s) => ({ lists: s.lists.some((y) => y.id === x.id) ? s.lists.map((y) => (y.id === x.id ? x : y)) : [...s.lists, x] }))
  },

  remove(id) {
    set((s) => ({ lists: s.lists.filter((y) => y.id !== id) }))
  },

  reset() {
    set({ lists: [], loaded: false })
  },
}))
