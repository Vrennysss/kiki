import { useEffect, useState, type FormEvent } from 'react'
import { api, errText } from '../api/client'
import { SPACE_COLORS, type Person, type SpaceColor, type Wishlist } from '../api/types'
import { COVER_KEYS } from '../lib/appearance'
import { useAuth } from '../store/auth'
import { usePeople } from '../store/people'
import { useWishlists } from '../store/wishlists'
import { Dialog } from './Dialog'
import { MarkPicker } from './Mark'
import { SpaceColors } from './controls'

interface Props {
  open: boolean
  onClose: () => void
  mode: 'create' | 'edit'
  wishlist?: Wishlist
  onDone?: (w: Wishlist) => void
}

/** Создание вишлиста (сразу с приглашениями) и правка названия, подзаголовка и цвета. */
export function WishlistFormDialog({ open, onClose, mode, wishlist, onDone }: Props) {
  const me = useAuth((s) => s.user)!
  const upsert = useWishlists((s) => s.upsert)
  const [name, setName] = useState('')
  const [note, setNote] = useState('')
  const [color, setColor] = useState<SpaceColor>('rose')
  const [icon, setIcon] = useState('')
  const [people, setPeople] = useState<Person[]>([])
  const [picked, setPicked] = useState<number[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setName(mode === 'edit' ? (wishlist?.name ?? '') : '')
    setNote(mode === 'edit' ? (wishlist?.note ?? '') : '')
    setColor(mode === 'create' ? SPACE_COLORS[Math.floor(Math.random() * SPACE_COLORS.length)].id : (wishlist?.color ?? 'rose'))
    setIcon(wishlist?.icon ?? '')
    setPicked([])
    setError('')
    if (mode === 'create') {
      usePeople
        .getState()
        .load()
        .then((all) => setPeople(all.filter((m) => m.user_id !== me.id)))
        .catch(() => setPeople([]))
    }
  }, [open, mode, wishlist, me.id])

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (!name.trim()) return setError('Назовите вишлист')
    setBusy(true)
    try {
      const body = { name: name.trim(), note: note.trim(), color, icon }
      const coverPreset = COVER_KEYS[Math.floor(Math.random() * COVER_KEYS.length)]
      const { data } =
        mode === 'create'
          ? await api.post<Wishlist>('/wishlists/', { ...body, cover_preset: coverPreset, cover_layout: 'bg', invite_user_ids: picked })
          : await api.patch<Wishlist>(`/wishlists/${wishlist!.id}/`, body)
      upsert(data)
      onDone?.(data)
      onClose()
    } catch (err) {
      setError(errText(err))
    } finally {
      setBusy(false)
    }
  }

  const title = mode === 'create' ? 'Новый вишлист' : 'Изменить вишлист'
  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <form onSubmit={submit}>
        <h2>{title}</h2>
        {mode === 'create' && <p className="sub">Соберите желания по теме: день рождения, дом, книги. Показать их можно близким или по ссылке.</p>}
        <label className="fld">
          Название
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Например: день рождения" maxLength={80} autoFocus />
        </label>
        <label className="fld">
          Подзаголовок
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Необязательно: 14 ноября, мне 34" maxLength={120} />
        </label>
        <div className="fld">
          Цвет
          <div style={{ marginTop: 8 }}>
            <SpaceColors value={color} onChange={setColor} colors={SPACE_COLORS} />
          </div>
        </div>
        <div className="fld">
          Значок
          <div style={{ marginTop: 8 }}>
            <MarkPicker value={icon} onChange={setIcon} />
          </div>
        </div>
        {mode === 'create' && (
          <div className="fld" style={{ marginTop: 16 }}>
            Кому показать
            {people.length === 0 ? (
              <p className="hint-text">Других пользователей пока нет, но можно поделиться ссылкой позже.</p>
            ) : (
              <>
                <div className="pick">
                  {people.map((m) => (
                    <button
                      key={m.user_id}
                      type="button"
                      className={`mini${picked.includes(m.user_id) ? ' go' : ''}`}
                      aria-pressed={picked.includes(m.user_id)}
                      onClick={() => setPicked((p) => (p.includes(m.user_id) ? p.filter((x) => x !== m.user_id) : [...p, m.user_id]))}
                    >
                      {m.display_name}
                    </button>
                  ))}
                </div>
                <p className="hint-text">Приглашённые увидят список после согласия и смогут выбирать подарки. Вы не узнаете, кто что выбрал.</p>
              </>
            )}
          </div>
        )}
        {error && <p className="form-error">{error}</p>}
        <div className="fbtns">
          <button className="btn" disabled={busy}>
            {mode === 'create' ? 'Создать вишлист' : 'Сохранить'}
          </button>
          <button type="button" className="btn ghost" onClick={onClose}>
            Отмена
          </button>
        </div>
      </form>
    </Dialog>
  )
}
