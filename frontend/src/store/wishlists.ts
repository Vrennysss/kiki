import { create } from 'zustand'
import { api } from '../api/client'
import type { Wishlist } from '../api/types'

interface WishlistsState {
  wishlists: Wishlist[]
  loaded: boolean
  load: () => Promise<void>
  upsert: (x: Wishlist) => void
  remove: (id: number) => void
  reset: () => void
}

export const useWishlists = create<WishlistsState>((set) => ({
  wishlists: [],
  loaded: false,

  /** Всё, в чём я участвую: моё и то, чем со мной поделились. */
  async load() {
    const { data } = await api.get<Wishlist[]>('/wishlists/')
    set({ wishlists: data, loaded: true })
  },

  upsert(x) {
    set((s) => ({ wishlists: s.wishlists.some((y) => y.id === x.id) ? s.wishlists.map((y) => (y.id === x.id ? x : y)) : [...s.wishlists, x] }))
  },

  remove(id) {
    set((s) => ({ wishlists: s.wishlists.filter((y) => y.id !== id) }))
  },

  reset() {
    set({ wishlists: [], loaded: false })
  },
}))
