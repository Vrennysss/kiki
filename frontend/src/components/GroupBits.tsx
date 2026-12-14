import { useEffect, useState, type FormEvent } from 'react'
import { api, errText } from '../api/client'
import { SPACE_COLORS, type FileGroup, type SpaceColor } from '../api/types'
import { Dialog } from './Dialog'
import { ConfirmButton } from './ConfirmButton'
import { SpaceColors } from './controls'
import { IconFile } from './Icons'
import { Mark, MarkPicker } from './Mark'

/** Заголовок раздела группы: значок, название, сколько файлов и кнопка правки. */
export function GroupHeader({ group, count, onEdit }: { group: FileGroup | null; count: number; onEdit?: () => void }) {
  return (
    <div className="ghd">
      {group ? <Mark name={group.icon} color={group.color} className="gi" /> : null}
      {group && !group.icon && <i className={`dot c-${group.color}`} />}
      {!group && <IconFile />}
      <h3>{group ? group.name : 'Без группы'}</h3>
      <span className="gc">{count}</span>
      {group && onEdit && (
        <button className="mini" onClick={onEdit} aria-label={`Изменить группу «${group.name}»`}>
          Изменить
        </button>
      )}
    </div>
  )
}

/** Выбор группы у файла: «Без группы» и все группы. */
export function GroupSelect({ value, groups, onChange, label }: { value: number | null; groups: FileGroup[]; onChange: (id: number | null) => void; label: string }) {
  if (groups.length === 0) return null
  return (
    <select className="gsel" aria-label={label} value={value ?? ''} onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}>
      <option value="">Без группы</option>
      {groups.map((g) => (
        <option key={g.id} value={g.id}>
          {g.name}
        </option>
      ))}
    </select>
  )
}

interface DialogProps {
  open: boolean
  onClose: () => void
  /** Адрес создания группы. */
  createUrl: string
  /** Адрес правки и удаления группы по id. */
  itemUrl: (id: number) => string
  group?: FileGroup | null
  onSaved: (group: FileGroup, created: boolean) => void
  onDeleted: (id: number) => void
}

/** Создание, правка и удаление группы (личной или группы зоны: отличаются только адреса). */
export function GroupFormDialog({ open, onClose, createUrl, itemUrl, group, onSaved, onDeleted }: DialogProps) {
  const [name, setName] = useState('')
  const [color, setColor] = useState<SpaceColor>('lilac')
  const [icon, setIcon] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setName(group?.name ?? '')
    setColor(group?.color ?? 'lilac')
    setIcon(group?.icon ?? '')
    setError('')
  }, [open, group])

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (!name.trim()) return setError('Назовите группу')
    setBusy(true)
    try {
      const body = { name: name.trim(), color, icon }
      const { data } = group ? await api.patch<FileGroup>(itemUrl(group.id), body) : await api.post<FileGroup>(createUrl, body)
      onSaved(data, !group)
      onClose()
    } catch (err) {
      setError(errText(err))
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!group) return
    try {
      await api.delete(itemUrl(group.id))
      onDeleted(group.id)
      onClose()
    } catch (err) {
      setError(errText(err))
    }
  }

  const title = group ? 'Изменить группу' : 'Новая группа'
  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <form onSubmit={submit}>
        <h2>{title}</h2>
        <p className="sub">Группа помогает разложить файлы по смыслу, например «Паспорта», «Договоры» или «Медицина».</p>
        <label className="fld">
          Название
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Например: договоры" maxLength={60} autoFocus />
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
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="fbtns">
          <button className="btn" disabled={busy}>
            Сохранить
          </button>
          <button type="button" className="btn ghost" onClick={onClose}>
            Отмена
          </button>
          <span className="sp" />
          {group && (
            <ConfirmButton onConfirm={remove} confirmLabel="Точно удалить?">
              Удалить группу
            </ConfirmButton>
          )}
        </div>
        {group && <p className="hint-text">Файлы из удалённой группы не пропадут, они станут «Без группы».</p>}
      </form>
    </Dialog>
  )
}
