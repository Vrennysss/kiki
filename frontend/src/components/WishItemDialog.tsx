import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { api, errText } from '../api/client'
import type { WishItem } from '../api/types'
import { kDenied } from '../kiki/runtime'
import { PRIORITIES, imageFrom, prepareImage } from '../lib/wish'
import { useUi } from '../store/ui'
import { Dialog } from './Dialog'
import { Seg } from './controls'
import { IconImage } from './Icons'

interface Props {
  open: boolean
  onClose: () => void
  wishlistId: number
  item?: WishItem | null
  /** Картинка, с которой начинается новое желание (например, вставленная Ctrl+V на странице). */
  initialFile?: File | null
  onSaved: (item: WishItem) => void
  onDeleted: (id: number) => void
}

export function WishItemDialog({ open, onClose, wishlistId, item, initialFile, onSaved, onDeleted }: Props) {
  const toast = useUi((s) => s.toast)
  const [title, setTitle] = useState('')
  const [price, setPrice] = useState('')
  const [shop, setShop] = useState('')
  const [priority, setPriority] = useState<1 | 2 | 3>(2)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [removeImage, setRemoveImage] = useState(false)
  const [over, setOver] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  // Предпросмотр новой картинки живёт, пока она выбрана; ссылку нужно освобождать.
  useEffect(() => {
    if (!file) return setPreview(null)
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const take = useCallback(
    async (f: File | null | undefined) => {
      if (!f) return
      try {
        setFile(await prepareImage(f))
        setRemoveImage(false)
        setError('')
        toast('Фото добавлено')
      } catch (e) {
        toast(e instanceof Error ? e.message : 'Файл не подошёл')
        kDenied()
      }
    },
    [toast],
  )

  useEffect(() => {
    if (!open) return
    setTitle(item?.title ?? '')
    setPrice(item?.price ?? '')
    setShop(item?.shop ?? '')
    setPriority(item?.priority ?? 2)
    setFile(null)
    setRemoveImage(false)
    setError('')
    if (initialFile) void take(initialFile)
    // take стабилен, а initialFile нужен только в момент открытия
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, item, initialFile])

  // Ctrl+V в открытой форме: картинка из буфера становится фото желания, а текст вставляется как обычно.
  useEffect(() => {
    if (!open) return
    const onPaste = (e: ClipboardEvent) => {
      const f = imageFrom(e.clipboardData)
      if (!f) return
      e.preventDefault()
      void take(f)
    }
    document.addEventListener('paste', onPaste)
    return () => document.removeEventListener('paste', onPaste)
  }, [open, take])

  async function pasteButton() {
    try {
      for (const entry of await navigator.clipboard.read()) {
        const type = entry.types.find((t) => t.startsWith('image/'))
        if (type) return void (await take(new File([await entry.getType(type)], 'paste', { type })))
      }
      toast('В буфере нет картинки. Скопируйте изображение и попробуйте снова')
    } catch {
      toast('Браузер не открыл буфер. Нажмите Ctrl+V')
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (!title.trim()) return setError('Назовите желание')
    setBusy(true)
    let saved: WishItem
    try {
      const body = { title: title.trim(), price: price.trim(), shop: shop.trim(), priority }
      saved = item
        ? (await api.patch<WishItem>(`/wishlist-items/${item.id}/`, body)).data
        : (await api.post<WishItem>(`/wishlists/${wishlistId}/items/`, body)).data
    } catch (err) {
      setError(errText(err))
      setBusy(false)
      return
    }
    try {
      if (file) {
        const form = new FormData()
        form.append('image', file)
        saved = (await api.post<WishItem>(`/wishlist-items/${saved.id}/image/`, form)).data
      } else if (removeImage && item?.image) {
        saved = (await api.delete<WishItem>(`/wishlist-items/${saved.id}/image/`)).data
      }
    } catch (err) {
      toast(`Желание сохранено, но фото не загрузилось. ${errText(err)}`)
    }
    onSaved(saved)
    setBusy(false)
    onClose()
  }

  async function remove() {
    if (!item) return
    try {
      await api.delete(`/wishlist-items/${item.id}/`)
      onDeleted(item.id)
      onClose()
    } catch (err) {
      setError(errText(err))
    }
  }

  const shownImage = removeImage ? null : (preview ?? item?.image ?? null)
  const heading = item ? 'Изменить желание' : 'Новое желание'

  return (
    <Dialog open={open} onClose={onClose} title={heading}>
      <form onSubmit={submit}>
        <h2>{heading}</h2>
        <div
          className={`imgdrop${over ? ' over' : ''}`}
          onDragOver={(e) => (e.preventDefault(), setOver(true))}
          onDragEnter={(e) => (e.preventDefault(), setOver(true))}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault()
            setOver(false)
            void take(imageFrom(e.dataTransfer))
          }}
        >
          <div className="pv">{shownImage ? <img src={shownImage} alt="Выбранное фото" /> : <IconImage />}</div>
          <div className="tx">
            <span>{shownImage ? 'Фото добавлено.' : 'Добавьте фото, чтобы желание было проще узнать.'}</span>
            <small>Можно перетащить файл, нажать Ctrl+V или вставить из буфера.</small>
            <div className="bt">
              <label className="mini">
                Загрузить файл
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  hidden
                  onChange={(e) => {
                    void take(e.target.files?.[0])
                    e.target.value = ''
                  }}
                />
              </label>
              <button type="button" className="mini" onClick={pasteButton}>
                Вставить из буфера
              </button>
              {shownImage && (
                <button
                  type="button"
                  className="mini danger"
                  onClick={() => {
                    setFile(null)
                    setRemoveImage(true)
                  }}
                >
                  Убрать фото
                </button>
              )}
            </div>
          </div>
        </div>
        <p className="safe">JPG, PNG, WebP или GIF до 5 МБ. Мы уменьшим фото и удалим из него данные о месте съёмки.</p>
        <label className="fld">
          Название
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Например: наушники" maxLength={200} autoFocus />
        </label>
        <div className="fld two">
          <label>
            Цена
            <input value={price} onChange={(e) => setPrice(e.target.value)} placeholder="18 900 ₽" maxLength={60} />
          </label>
          <label>
            Магазин
            <input value={shop} onChange={(e) => setShop(e.target.value)} placeholder="market.example" maxLength={200} />
          </label>
        </div>
        <div className="fld" style={{ marginTop: 16 }}>
          Насколько хочется
          <div style={{ marginTop: 6 }}>
            <Seg value={String(priority) as '1' | '2' | '3'} options={PRIORITIES.map(([v, t]) => [String(v) as '1' | '2' | '3', t] as const)} onChange={(v) => setPriority(Number(v) as 1 | 2 | 3)} label="Приоритет" />
          </div>
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="fbtns">
          <button className="btn" disabled={busy}>
            Сохранить
          </button>
          <button type="button" className="btn ghost" onClick={onClose}>
            Отмена
          </button>
          <span className="sp" />
          {item && (
            <button type="button" className="mini danger" onClick={remove}>
              Удалить желание
            </button>
          )}
        </div>
      </form>
    </Dialog>
  )
}
