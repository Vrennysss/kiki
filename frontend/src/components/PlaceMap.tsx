import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect, useRef } from 'react'

interface Props {
  lat: number | null
  lon: number | null
  tileUrl: string
  /** Без onPick карта только показывает точку. */
  onPick?: (lat: number, lon: number) => void
  height?: number
}

const pin = L.divIcon({ className: 'pin', html: '<i></i>', iconSize: [30, 38], iconAnchor: [15, 36] })

/** Карта OpenStreetMap: щелчок или перетаскивание метки ставит точку. Подгружается только когда нужна. */
export default function PlaceMap({ lat, lon, tileUrl, onPick, height = 260 }: Props) {
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const marker = useRef<L.Marker | null>(null)
  const pick = useRef(onPick)
  pick.current = onPick

  useEffect(() => {
    if (!el.current) return
    const m = L.map(el.current, { zoomControl: true, attributionControl: true }).setView(lat != null && lon != null ? [lat, lon] : [55.5, 60], lat != null ? 15 : 3)
    m.attributionControl.setPrefix(false) // убирает «Leaflet» с флагом; обязательная подпись OpenStreetMap остаётся
    L.tileLayer(tileUrl, { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>' }).addTo(m)
    m.on('click', (e: L.LeafletMouseEvent) => pick.current?.(e.latlng.lat, e.latlng.lng))
    map.current = m
    // Диалог ещё раскрывается: без пересчёта размера плитки рисуются со сдвигом.
    const t = setTimeout(() => m.invalidateSize(), 350)
    return () => {
      clearTimeout(t)
      m.remove()
      map.current = null
      marker.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tileUrl])

  useEffect(() => {
    const m = map.current
    if (!m) return
    if (lat == null || lon == null) {
      marker.current?.remove()
      marker.current = null
      return
    }
    if (marker.current) marker.current.setLatLng([lat, lon])
    else {
      marker.current = L.marker([lat, lon], { icon: pin, draggable: Boolean(pick.current), keyboard: false }).addTo(m)
      marker.current.on('dragend', () => {
        const p = marker.current!.getLatLng()
        pick.current?.(p.lat, p.lng)
      })
    }
    if (!m.getBounds().contains([lat, lon])) m.setView([lat, lon], Math.max(m.getZoom(), 15))
  }, [lat, lon])

  return <div ref={el} className="pmap" style={{ height }} role="application" aria-label="Карта" />
}
