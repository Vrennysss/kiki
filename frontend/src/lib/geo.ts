import { api } from '../api/client'
import type { GeoPlace } from '../api/types'

export interface GeoConfig {
  search: boolean
  tile_url: string
}

let config: Promise<GeoConfig> | null = null

/** Настройки карты и поиска: запрашиваются один раз за сессию. */
export function geoConfig(): Promise<GeoConfig> {
  config ??= api
    .get<GeoConfig>('/geo/config/')
    .then((r) => r.data)
    .catch(() => {
      config = null
      return { search: false, tile_url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png' }
    })
  return config
}

export const searchPlaces = (q: string, signal?: AbortSignal) => api.get<GeoPlace[]>('/geo/search/', { params: { q }, signal }).then((r) => r.data)

export const reversePlace = (lat: number, lon: number) => api.get<{ label: string }>('/geo/reverse/', { params: { lat, lon } }).then((r) => r.data.label)

export const coordsLabel = (lat: number, lon: number) => `${lat.toFixed(5)}, ${lon.toFixed(5)}`

/** Ссылка на точку в OpenStreetMap. */
export const osmUrl = (lat: number, lon: number) => `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=17/${lat}/${lon}`
