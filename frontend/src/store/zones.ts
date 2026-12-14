import { create } from 'zustand'
import { api } from '../api/client'
import type { Zone } from '../api/types'

interface ZonesState {
  zones: Zone[]
  loaded: boolean
  load: () => Promise<void>
  upsert: (x: Zone) => void
  remove: (id: number) => void
  reset: () => void
}

export const useZones = create<ZonesState>((set) => ({
  zones: [],
  loaded: false,

  /** Всё, в чём я участвую: моё и то, чем со мной поделились. */
  async load() {
    const { data } = await api.get<Zone[]>('/vault/zones/')
    set({ zones: data, loaded: true })
  },

  upsert(x) {
    set((s) => ({ zones: s.zones.some((y) => y.id === x.id) ? s.zones.map((y) => (y.id === x.id ? x : y)) : [...s.zones, x] }))
  },

  remove(id) {
    set((s) => ({ zones: s.zones.filter((y) => y.id !== id) }))
  },

  reset() {
    set({ zones: [], loaded: false })
  },
}))
