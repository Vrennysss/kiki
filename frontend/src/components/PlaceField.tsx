import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { errText } from '../api/client'
import type { GeoPlace } from '../api/types'
import { coordsLabel, geoConfig, osmUrl, reversePlace, searchPlaces, type GeoConfig } from '../lib/geo'

const PlaceMap = lazy(() => import('./PlaceMap'))

export interface Place {
  location: string
  lat: number | null
  lon: number | null
}

interface Props {
  value: Place
  onChange: (p: Place) => void
  /** Только показать: без поиска и выбора точки. */
  readOnly?: boolean
}

/** Место события: подсказки адресов при наборе, выбор точки на карте, обычный текст тоже подойдёт. */
export function PlaceField({ value, onChange, readOnly }: Props) {
  const [cfg, setCfg] = useState<GeoConfig | null>(null)
  const [found, setFound] = useState<GeoPlace[]>([])
  const [open, setOpen] = useState(false)
  const [cursor, setCursor] = useState(-1)
  const [note, setNote] = useState('')
  const [showMap, setShowMap] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const typed = useRef(false) // подсказки только после набора, а не при открытии окна
  const seq = useRef(0)
  const autoLabel = useRef(false) // подпись подставил геокодер, а не человек
  const hasPoint = value.lat != null && value.lon != null

  useEffect(() => {
    void geoConfig().then(setCfg)
  }, [])

  useEffect(() => {
    if (!typed.current || !cfg?.search) return
    const q = value.location.trim()
    if (q.length < 3) {
      setFound([])
      return
    }
    const mine = ++seq.current
    const ctl = new AbortController()
    const t = setTimeout(() => {
      searchPlaces(q, ctl.signal)
        .then((rows) => {
          if (mine !== seq.current) return
          setFound(rows)
          setNote(rows.length === 0 ? 'Ничего не нашлось. Можно оставить как есть или выбрать точку на карте' : '')
          setCursor(-1)
        })
        .catch((e) => {
          if (mine !== seq.current || ctl.signal.aborted) return
          setFound([])
          setNote(errText(e))
        })
    }, 600)
    return () => {
      clearTimeout(t)
      ctl.abort()
    }
  }, [value.location, cfg])

  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [open])

  function choose(p: GeoPlace) {
    typed.current = false
    autoLabel.current = true
    seq.current++
    setFound([])
    setOpen(false)
    setNote('')
    onChange({ location: p.label, lat: p.lat, lon: p.lon })
  }

  async function pickOnMap(lat: number, lon: number) {
    lat = Math.round(lat * 1e6) / 1e6
    lon = Math.round(lon * 1e6) / 1e6
    // Подпись, набранную человеком, не затираем: название «У бабушки» важнее адреса.
    const manual = value.location.trim() !== '' && !autoLabel.current
    onChange({ location: value.location, lat, lon })
    if (manual) return
    if (!cfg?.search) {
      autoLabel.current = true
      return onChange({ location: coordsLabel(lat, lon), lat, lon })
    }
    try {
      const label = await reversePlace(lat, lon)
      autoLabel.current = true
      onChange({ location: label || coordsLabel(lat, lon), lat, lon })
    } catch {
      autoLabel.current = true
      onChange({ location: coordsLabel(lat, lon), lat, lon })
    }
  }

  function edit(text: string) {
    typed.current = true
    autoLabel.current = false
    setOpen(true)
    // Текст поправили вручную: прежняя точка может уже не соответствовать ему.
    onChange({ location: text, lat: null, lon: null })
  }

  function key(e: React.KeyboardEvent) {
    if (!open || found.length === 0) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      setCursor((c) => (c + (e.key === 'ArrowDown' ? 1 : -1) + found.length) % found.length)
    } else if (e.key === 'Enter' && cursor >= 0) {
      e.preventDefault()
      choose(found[cursor])
    } else if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      setOpen(false)
    }
  }

  function here() {
    if (!navigator.geolocation) return setNote('Браузер не умеет определять местоположение')
    navigator.geolocation.getCurrentPosition(
      (p) => void pickOnMap(p.coords.latitude, p.coords.longitude),
      () => setNote('Не удалось определить, где вы. Разрешите доступ к местоположению или выберите точку на карте'),
      { timeout: 8000 },
    )
  }

  if (readOnly) {
    if (!value.location && !hasPoint) return null
    return (
      <div className="place">
        <div className="place-line">
          <b>{value.location || coordsLabel(value.lat!, value.lon!)}</b>
          {hasPoint && (
            <a className="mini" href={osmUrl(value.lat!, value.lon!)} target="_blank" rel="noopener noreferrer">
              Открыть карту
            </a>
          )}
        </div>
        {hasPoint && cfg && (
          <Suspense fallback={<div className="pmap" style={{ height: 200 }} />}>
            <PlaceMap lat={value.lat} lon={value.lon} tileUrl={cfg.tile_url} height={200} />
          </Suspense>
        )}
      </div>
    )
  }

  return (
    <div className="place" ref={box}>
      <div className="place-line">
        <input
          className="place-in"
          role="combobox"
          aria-label="Место"
          aria-expanded={open && found.length > 0}
          aria-autocomplete="list"
          autoComplete="off"
          maxLength={300}
          value={value.location}
          placeholder="Адрес или название места"
          onChange={(e) => edit(e.target.value)}
          onFocus={() => found.length > 0 && setOpen(true)}
          onKeyDown={key}
        />
        <button type="button" className={`mini${showMap ? ' go' : ''}`} aria-pressed={showMap} onClick={() => setShowMap((v) => !v)}>
          {showMap ? 'Скрыть карту' : 'На карте'}
        </button>
      </div>
      {open && found.length > 0 && (
        <ul className="tf-list place-list" role="listbox" aria-label="Найденные адреса">
          {found.map((p, i) => (
            <li
              key={`${p.lat},${p.lon},${i}`}
              role="option"
              aria-selected={i === cursor}
              className={i === cursor ? 'cur' : ''}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => choose(p)}
              onPointerEnter={() => setCursor(i)}
            >
              <span>{p.label}</span>
            </li>
          ))}
        </ul>
      )}
      {note && <p className="hint-text place-note">{note}</p>}
      {showMap && cfg && (
        <div className="place-map">
          <Suspense fallback={<div className="pmap" style={{ height: 260 }} />}>
            <PlaceMap lat={value.lat} lon={value.lon} tileUrl={cfg.tile_url} onPick={(la, lo) => void pickOnMap(la, lo)} />
          </Suspense>
          <div className="place-acts">
            <span className="hint-text">Нажмите на карту или перетащите метку.</span>
            <button type="button" className="mini" onClick={here}>
              Где я
            </button>
            {hasPoint && (
              <button type="button" className="mini" onClick={() => onChange({ location: value.location, lat: null, lon: null })}>
                Убрать точку
              </button>
            )}
          </div>
        </div>
      )}
      {!showMap && hasPoint && (
        <p className="hint-text place-note">
          Точка на карте выбрана.{' '}
          <a href={osmUrl(value.lat!, value.lon!)} target="_blank" rel="noopener noreferrer">
            Открыть в OpenStreetMap
          </a>
        </p>
      )}
    </div>
  )
}
