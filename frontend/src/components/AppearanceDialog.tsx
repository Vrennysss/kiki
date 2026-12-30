import { useEffect, useRef, useState, type PointerEvent as RPointerEvent, type ReactNode } from 'react'
import { api, errText } from '../api/client'
import { SPACE_COLORS, type Cover, type CoverLayout, type SpaceColor, type TaskList, type TileSize } from '../api/types'
import { COVERS, COVER_LAYOUTS, PATTERNS, PATTERN_KEYS, TASK_COVER_KEYS, TILE_SIZES, patternVars, presetUri } from '../lib/appearance'
import { prepareImage } from '../lib/wish'
import { useLists } from '../store/lists'
import { useUi } from '../store/ui'
import { Dialog } from './Dialog'
import { ListTile } from './ListTile'
import { MarkPicker } from './Mark'
import { Seg, SpaceColors } from './controls'

type Tab = 'color' | 'pattern' | 'cover' | 'icon'
const TABS: readonly (readonly [Tab, string])[] = [['color', 'Цвет'], ['pattern', 'Узор'], ['cover', 'Обложка'], ['icon', 'Значок']]
const TYPES = ['image/jpeg', 'image/png', 'image/webp']
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

/** Обложка в черновике. Выбранный файл (kind «file») уходит на сервер при сохранении. */
interface Draft extends Omit<Cover, 'kind'> {
  kind: Cover['kind'] | 'file'
}

export interface StyleableTile {
  id: number
  name: string
  color: SpaceColor
  icon: string
  pattern: string
  pattern_level: number
  cover: Cover | null
  tile_size: TileSize
}

interface Props<T extends StyleableTile = TaskList> {
  open: boolean
  onClose: () => void
  list: T | null
  onDone?: (list: T) => void
  baseUrl?: string
  onUpdated?: (updated: T) => void
  renderPreview?: (item: T) => ReactNode
  title?: string
  coverKeys?: readonly string[]
  /** Упрощённый режим (для списков задач): только цвет, фоновая обложка и размер плитки, без узоров и раскладок. */
  bgOnly?: boolean
}

/** Оформление плитки: цвет и размер, узор, обложка (своя или готовая), значок. Вверху живое превью. */
export function AppearanceDialog<T extends StyleableTile = TaskList>({
  open,
  onClose,
  list,
  onDone,
  baseUrl = '/lists',
  onUpdated,
  renderPreview,
  title = 'Оформление списка',
  coverKeys = TASK_COVER_KEYS,
  bgOnly = true,
}: Props<T>) {
  const upsert = useLists((s) => s.upsert)
  const theme = useUi((s) => s.theme)
  const [tab, setTab] = useState<Tab>('color')
  const [color, setColor] = useState<SpaceColor>('lilac')
  const [icon, setIcon] = useState('')
  const [pattern, setPattern] = useState('')
  const [level, setLevel] = useState(1)
  const [size, setSize] = useState<TileSize>('')
  const [cover, setCover] = useState<Draft | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [over, setOver] = useState(false)
  const drag = useRef<{ x: number; y: number; ox: number; oy: number; w: number; h: number } | null>(null)

  useEffect(() => {
    if (!open || !list) return
    setTab('color')
    setColor(list.color)
    setIcon(list.icon)
    setPattern(bgOnly ? '' : list.pattern)
    setLevel(bgOnly ? 1 : list.pattern_level)
    setSize(list.tile_size)
    setCover(list.cover ? (bgOnly ? { ...list.cover, layout: 'bg' } : list.cover) : null)
    setFile(null)
    setError('')
  }, [open, list, bgOnly])

  // Адрес выбранного файла для превью освобождаем, когда он больше не нужен.
  useEffect(() => {
    const url = cover?.kind === 'file' ? cover.url : null
    return () => {
      if (url) URL.revokeObjectURL(url)
    }
  }, [cover?.kind, cover?.url])

  if (!list) return <Dialog open={false} onClose={onClose} title={title}>{null}</Dialog>

  const layout: CoverLayout = bgOnly ? 'bg' : (cover?.layout ?? 'hdr')
  const shown: T = {
    ...list,
    color,
    icon,
    pattern: bgOnly ? '' : pattern,
    pattern_level: bgOnly ? 1 : level,
    tile_size: size,
    cover: cover ? { ...cover, layout, kind: cover.kind === 'file' ? 'upload' : cover.kind } : null,
  }

  function pickPreset(key: string) {
    setFile(null)
    setCover({ kind: 'preset', preset: key, url: null, layout, x: 50, y: 50, zoom: 1 })
  }

  async function take(f: File | null | undefined) {
    if (!f) return
    setError('')
    if (!TYPES.includes(f.type)) return setError('Нужны JPG, PNG или WebP')
    try {
      const ready = await prepareImage(f)
      setFile(ready)
      setCover({ kind: 'file', preset: '', url: URL.createObjectURL(ready), layout, x: 50, y: 50, zoom: 1 })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось взять картинку')
    }
  }

  function move(patch: Partial<Draft>) {
    setCover((c) => (c ? { ...c, ...patch } : c))
  }

  function setLayout(l: CoverLayout) {
    if (cover) move({ layout: l })
    else setCover(null)
  }

  // Картинку в превью можно тянуть пальцем или мышью: так выбирают, какая её часть видна в рамке плитки.
  function down(e: RPointerEvent<HTMLDivElement>) {
    const frame = (e.target as HTMLElement).closest('.cvr, .tile.cv-bg')
    if (!cover || !frame) return
    const r = frame.getBoundingClientRect()
    drag.current = { x: e.clientX, y: e.clientY, ox: cover.x, oy: cover.y, w: r.width || 1, h: r.height || 1 }
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }
  function dragMove(e: RPointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d) return
    move({ x: Math.round(clamp(d.ox - ((e.clientX - d.x) / d.w) * 100, 0, 100)), y: Math.round(clamp(d.oy - ((e.clientY - d.y) / d.h) * 100, 0, 100)) })
  }

  async function save() {
    if (!list) return
    setError('')
    setBusy(true)
    try {
      if (file && cover?.kind === 'file') await api.post<T>(`${baseUrl}/${list.id}/cover/`, form(file))
      else if (!cover && list.cover) await api.delete<T>(`${baseUrl}/${list.id}/cover/`)
      const body: Record<string, unknown> = {
        color,
        icon,
        pattern: bgOnly ? '' : pattern,
        pattern_level: bgOnly ? 1 : level,
        tile_size: size,
      }
      if (cover) Object.assign(body, { cover_layout: bgOnly ? 'bg' : cover.layout, cover_x: cover.x, cover_y: cover.y, cover_zoom: cover.zoom })
      if (cover?.kind === 'preset') body.cover_preset = cover.preset
      const { data } = await api.patch<T>(`${baseUrl}/${list.id}/`, body)
      if (onUpdated) onUpdated(data)
      else upsert(data as unknown as TaskList)
      onDone?.(data)
      onClose()
    } catch (e) {
      setError(errText(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <div className={`ap c-${color}`}>
        <h2>Оформление</h2>
        <div className="ap-pv" onPointerDown={down} onPointerMove={dragMove} onPointerUp={() => (drag.current = null)} onPointerCancel={() => (drag.current = null)}>
          {renderPreview ? renderPreview(shown) : <ListTile list={shown as unknown as TaskList} preview />}
          <p className="hint-text">{cover ? 'Так плитка выглядит в списке. Картинку можно двигать.' : 'Так плитка выглядит в списке.'}</p>
        </div>

        {bgOnly ? (
          <>
            <div className="fld">
              Цвет
              <div style={{ marginTop: 8 }}><SpaceColors value={color} onChange={setColor} colors={SPACE_COLORS} /></div>
            </div>
            <div className="fld">
              Фоновая обложка
              <div className="ap-gal" role="group" aria-label="Фоновая обложка">
                <button type="button" className={`none${!cover ? ' on' : ''}`} aria-pressed={!cover} onClick={() => { setFile(null); setCover(null) }}>Без обложки</button>
                {coverKeys.map((k) => (
                  <button key={k} type="button" className={cover?.kind === 'preset' && cover.preset === k ? 'on' : ''} aria-pressed={cover?.kind === 'preset' && cover.preset === k} aria-label={COVERS[k][0]} title={COVERS[k][0]} onClick={() => pickPreset(k)}>
                    <img src={presetUri(k, theme)} alt="" />
                  </button>
                ))}
              </div>
            </div>
            <div className="fld">
              Своё изображение
              <label className={`ap-drop${over ? ' over' : ''}`} onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); void take(e.dataTransfer.files[0]) }}>
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => { void take(e.target.files?.[0]); e.target.value = '' }} />
                <b>Перетащите картинку сюда или нажмите</b>
                JPG, PNG или WebP до 5 МБ
              </label>
            </div>
            {cover && (
              <div className="ap-rng2">
                <label><span>Позиция X</span><input type="range" min={0} max={100} value={cover.x} onChange={(e) => move({ x: Number(e.target.value) })} /></label>
                <label><span>Позиция Y</span><input type="range" min={0} max={100} value={cover.y} onChange={(e) => move({ y: Number(e.target.value) })} /></label>
                <label><span>Масштаб</span><input type="range" min={1} max={2.5} step={0.05} value={cover.zoom} onChange={(e) => move({ zoom: Number(e.target.value) })} /></label>
              </div>
            )}
            <div className="fld">
              Размер плитки
              <div style={{ marginTop: 8 }}><Seg value={size} options={TILE_SIZES} onChange={setSize} label="Размер плитки" /></div>
              <p className="hint-text">Широкая и большая занимают место нескольких плиток. На телефоне все плитки одинаковые.</p>
            </div>
          </>
        ) : (
          <>
            <div className="ap-tabs">
              <div className="seg" role="tablist" aria-label="Оформление">
                {TABS.map(([k, t]) => (
                  <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t}</button>
                ))}
              </div>
            </div>

            {tab === 'color' && (
              <div role="tabpanel">
                <div className="fld">
                  Цвет
                  <div style={{ marginTop: 8 }}><SpaceColors value={color} onChange={setColor} colors={SPACE_COLORS} /></div>
                </div>
                <div className="fld">
                  Размер плитки
                  <div style={{ marginTop: 8 }}><Seg value={size} options={TILE_SIZES} onChange={setSize} label="Размер плитки" /></div>
                  <p className="hint-text">Широкая и большая занимают место нескольких плиток. На телефоне все плитки одинаковые.</p>
                </div>
              </div>
            )}

            {tab === 'pattern' && (
              <div role="tabpanel">
                <div className="fld">
                  Узор
                  <div className="ap-pgrid" role="group" aria-label="Узор">
                  <button type="button" className={`ap-pcell tint nopat${pattern === '' ? ' on' : ''}`} aria-pressed={pattern === ''} onClick={() => setPattern('')}>Без узора</button>
                  {PATTERN_KEYS.map((k) => (
                    <button key={k} type="button" className={`ap-pcell tint${pattern === k ? ' on' : ''}`} style={patternVars(k, 1.5)} aria-pressed={pattern === k} onClick={() => setPattern(k)}>
                      {PATTERNS[k][0]}
                    </button>
                  ))}
                  </div>
                </div>
                <label className="ap-rng">
                  <span>Насыщенность</span>
                  <input type="range" min={0.4} max={1.8} step={0.1} value={level} onChange={(e) => setLevel(Number(e.target.value))} disabled={!pattern} />
                </label>
                <p className="hint-text">Узор рисуется цветом плитки с низкой контрастью, поэтому текст читается в обеих темах.</p>
              </div>
            )}

            {tab === 'cover' && (
              <div role="tabpanel">
                <div className="fld">
                  Раскладка
                  <div className="ap-lay" role="group" aria-label="Раскладка">
                    {COVER_LAYOUTS.map(([k, t]) => (
                      <button key={k} type="button" className={layout === k ? 'on' : ''} aria-pressed={layout === k} onClick={() => setLayout(k)}>
                        <i className={`l-${k}`} />{t}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="fld">
                  Своё изображение
                  <label className={`ap-drop${over ? ' over' : ''}`} onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); void take(e.dataTransfer.files[0]) }}>
                    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => { void take(e.target.files?.[0]); e.target.value = '' }} />
                    <b>Перетащите картинку сюда или нажмите</b>
                    JPG, PNG или WebP до 5 МБ
                  </label>
                </div>
                <div className="fld">
                  Готовые обложки
                  <div className="ap-gal" role="group" aria-label="Готовые обложки">
                    <button type="button" className={`none${!cover ? ' on' : ''}`} aria-pressed={!cover} onClick={() => { setFile(null); setCover(null) }}>Без обложки</button>
                    {coverKeys.map((k) => (
                      <button key={k} type="button" className={cover?.kind === 'preset' && cover.preset === k ? 'on' : ''} aria-pressed={cover?.kind === 'preset' && cover.preset === k} aria-label={COVERS[k][0]} title={COVERS[k][0]} onClick={() => pickPreset(k)}>
                        <img src={presetUri(k, theme)} alt="" />
                      </button>
                    ))}
                  </div>
                </div>
                {cover ? (
                  <div className="ap-rng2">
                    <label><span>Позиция X</span><input type="range" min={0} max={100} value={cover.x} onChange={(e) => move({ x: Number(e.target.value) })} /></label>
                    <label><span>Позиция Y</span><input type="range" min={0} max={100} value={cover.y} onChange={(e) => move({ y: Number(e.target.value) })} /></label>
                    <label><span>Масштаб</span><input type="range" min={1} max={2.5} step={0.05} value={cover.zoom} onChange={(e) => move({ zoom: Number(e.target.value) })} /></label>
                  </div>
                ) : (
                  <p className="hint-text">Без обложки плитка остаётся с узором и цветом.</p>
                )}
              </div>
            )}

            {tab === 'icon' && (
              <div role="tabpanel" className="fld">
                Значок
                <div style={{ marginTop: 8 }}><MarkPicker value={icon} onChange={setIcon} /></div>
              </div>
            )}
          </>
        )}

        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="fbtns">
          <button type="button" className="btn" disabled={busy} onClick={() => void save()}>Сохранить</button>
          <button type="button" className="btn ghost" onClick={onClose}>Отмена</button>
        </div>
      </div>
    </Dialog>
  )
}

function form(file: File): FormData {
  const f = new FormData()
  f.append('image', file)
  return f
}
