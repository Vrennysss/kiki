import { useRef, useState } from 'react'
import { api, errText } from '../api/client'
import type { EventAttachment, VaultFile } from '../api/types'
import { fmtSize } from '../lib/vault'
import { IconFile, IconPlus } from './Icons'

export interface Attached extends EventAttachment {
  /** Добавлено в этом окне и ещё не сохранено. */
  fresh?: boolean
}

interface Props {
  items: Attached[]
  eventId?: number
  readOnly?: boolean
  /** Можно ли убрать это вложение: его добавил я, файл мой или я владелец календаря. */
  canRemove: (a: Attached) => boolean
  onAdd: (a: Attached) => void
  onRemove: (a: Attached) => void
  me: number
}

/** Файлы события: скачать, приложить из хранилища или загрузить новый. */
export function EventFiles({ items, eventId, readOnly, canRemove, onAdd, onRemove, me }: Props) {
  const [picking, setPicking] = useState(false)
  const [mine, setMine] = useState<VaultFile[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)

  const attach = (f: { id: number; name: string; size: number; mime: string }) => {
    if (items.some((a) => a.file_id === f.id)) return
    onAdd({ file_id: f.id, name: f.name, size: f.size, mime: f.mime, owner_id: me, added_by_id: me, fresh: true })
  }

  async function togglePicker() {
    setError('')
    if (picking) return setPicking(false)
    setPicking(true)
    if (mine) return
    try {
      const { data } = await api.get<{ files: VaultFile[] }>('/vault/files/')
      setMine(data.files)
    } catch (e) {
      setError(errText(e))
    }
  }

  async function upload(file: File | undefined) {
    if (!file) return
    setBusy(true)
    setError('')
    try {
      const form = new FormData()
      form.append('file', file)
      const { data } = await api.post<VaultFile>('/vault/files/', form)
      setMine((list) => (list ? [data, ...list] : list))
      attach(data)
    } catch (e) {
      setError(errText(e))
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }

  const free = (mine ?? []).filter((f) => !items.some((a) => a.file_id === f.id))

  if (readOnly && items.length === 0) return null

  return (
    <div className="efiles">
      {items.length > 0 && (
        <ul className="efl">
          {items.map((a) => (
            <li key={a.file_id}>
              <span className="fi tint c-lilac"><IconFile /></span>
              <span className="nm">
                {a.fresh || !eventId ? (
                  <b>{a.name}</b>
                ) : (
                  <a href={`/api/events/${eventId}/attachments/${a.file_id}/download/`} download>
                    {a.name}
                  </a>
                )}
                <small>{fmtSize(a.size)}{a.fresh ? ' · сохранится вместе с событием' : ''}</small>
              </span>
              {!readOnly && canRemove(a) && (
                <button type="button" className="mini" onClick={() => onRemove(a)} aria-label={`Убрать ${a.name}`}>
                  Убрать
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {!readOnly && (
        <>
          <div className="efbtns">
            <button type="button" className={`mini${picking ? ' go' : ''}`} onClick={() => void togglePicker()} aria-expanded={picking}>
              Из моих файлов
            </button>
            <button type="button" className="mini" disabled={busy} onClick={() => input.current?.click()}>
              <IconPlus /> {busy ? 'Загружаем…' : 'Загрузить'}
            </button>
            <input ref={input} type="file" hidden onChange={(e) => void upload(e.target.files?.[0])} />
          </div>
          {picking && (
            <ul className="efpick">
              {mine === null && !error && <li className="empty">Загружаем…</li>}
              {mine && free.length === 0 && <li className="empty">{mine.length === 0 ? 'В вашем хранилище пока нет файлов. Загрузите новый.' : 'Все ваши файлы уже приложены.'}</li>}
              {free.map((f) => (
                <li key={f.id}>
                  <span className="nm">
                    <b>{f.name}</b>
                    <small>{fmtSize(f.size)}</small>
                  </span>
                  <button type="button" className="mini go" onClick={() => attach(f)}>
                    Приложить
                  </button>
                </li>
              ))}
            </ul>
          )}
          {error && <p className="form-error" role="alert">{error}</p>}
          <p className="hint-text">Файл увидят и смогут скачать все, у кого есть доступ к календарю, пока он приложен. Остальное хранилище остаётся закрытым.</p>
        </>
      )}
    </div>
  )
}
