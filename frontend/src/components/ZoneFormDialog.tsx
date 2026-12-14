import { useEffect, useState, type FormEvent } from 'react'
import { api, errText } from '../api/client'
import { SPACE_COLORS, type Person, type SpaceColor, type Zone } from '../api/types'
import { useAuth } from '../store/auth'
import { usePeople } from '../store/people'
import { useZones } from '../store/zones'
import { Dialog } from './Dialog'
import { MarkPicker } from './Mark'
import { SpaceColors } from './controls'

interface Props {
  open: boolean
  onClose: () => void
  mode: 'create' | 'edit' | 'invite'
  zone?: Zone
  onDone?: (z: Zone) => void
}

/** Создание зоны (сразу с приглашениями), переименование и приглашение новых людей. */
export function ZoneFormDialog({ open, onClose, mode, zone, onDone }: Props) {
  const me = useAuth((s) => s.user)!
  const upsert = useZones((s) => s.upsert)
  const [name, setName] = useState('')
  const [color, setColor] = useState<SpaceColor>('lilac')
  const [icon, setIcon] = useState('')
  const [people, setPeople] = useState<Person[]>([])
  const [picked, setPicked] = useState<number[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setName(mode === 'edit' ? (zone?.name ?? '') : '')
    setColor(zone?.color ?? 'lilac')
    setIcon(zone?.icon ?? '')
    setPicked([])
    setError('')
    if (mode !== 'edit') {
      usePeople
        .getState()
        .load()
        .then((all) => {
          const taken = new Set(zone?.members.map((m) => m.user_id) ?? [])
          setPeople(all.filter((m) => m.user_id !== me.id && !taken.has(m.user_id)))
        })
        .catch(() => setPeople([]))
    }
  }, [open, mode, zone, me.id])

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (mode !== 'invite' && !name.trim()) return setError('Назовите зону')
    if (mode === 'invite' && picked.length === 0) return setError('Выберите, кого пригласить')
    setBusy(true)
    try {
      const { data } =
        mode === 'create'
          ? await api.post<Zone>('/vault/zones/', { name: name.trim(), color, icon, invite_user_ids: picked })
          : mode === 'edit'
            ? await api.patch<Zone>(`/vault/zones/${zone!.id}/`, { name: name.trim(), color, icon })
            : await api.post<Zone>(`/vault/zones/${zone!.id}/members/`, { user_ids: picked })
      upsert(data)
      onDone?.(data)
      onClose()
    } catch (err) {
      setError(errText(err))
    } finally {
      setBusy(false)
    }
  }

  const title = mode === 'create' ? 'Новая зона' : mode === 'edit' ? 'Изменить зону' : `Пригласить в «${zone?.name}»`
  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <form onSubmit={submit}>
        <h2>{title}</h2>
        <p className="sub">
          {mode === 'edit'
            ? 'Название и цвет видят все участники зоны.'
            : 'Люди получат приглашение и увидят зону, только когда согласятся. Свои файлы каждый добавляет сам.'}
        </p>
        {mode !== 'invite' && (
          <>
            <label className="fld">
              Название
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Например: документы на машину" maxLength={80} autoFocus />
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
          </>
        )}
        {mode !== 'edit' && (
          <div className="fld" style={{ marginTop: 16 }}>
            Кого пригласить
            {people.length === 0 ? (
              <p className="hint-text">Других пользователей пока нет, а все остальные уже в зоне.</p>
            ) : (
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
            )}
          </div>
        )}
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="fbtns">
          <button className="btn" disabled={busy}>
            {mode === 'create' ? 'Создать зону' : mode === 'edit' ? 'Сохранить' : 'Отправить приглашения'}
          </button>
          <button type="button" className="btn ghost" onClick={onClose}>
            Отмена
          </button>
        </div>
      </form>
    </Dialog>
  )
}
