import { useEffect, useState, type FormEvent } from 'react'
import { api, errText } from '../api/client'
import { SPACE_COLORS, type ListMember, type ListRole, type Person, type SpaceColor } from '../api/types'
import { TASK_COVER_KEYS } from '../lib/appearance'
import { useAuth } from '../store/auth'
import { usePeople } from '../store/people'
import { Dialog } from './Dialog'
import { MarkPicker } from './Mark'
import { Seg, SpaceColors } from './controls'

type Mode = 'create' | 'edit' | 'invite'

const pickRandom = <T,>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)]

/** Всё, что общее у списка и календаря: название, цвет, участники. */
export interface Shared {
  id: number
  name: string
  color: SpaceColor
  icon: string
  members: ListMember[]
}

const LABELS = {
  lists: { noun: 'список', accusative: 'список', newTitle: 'Новый список', placeholder: 'Например: подготовка к отпуску', canChange: 'Менять список', editTitle: 'Изменить список', create: 'Создать список', opened: 'Список откроется им, только когда они согласятся.', alone: 'Без приглашений список останется личным. Позвать людей можно позже.' },
  calendars: { noun: 'календарь', accusative: 'календарь', newTitle: 'Новый календарь', placeholder: 'Например: поездки', canChange: 'Менять события', editTitle: 'Изменить календарь', create: 'Создать календарь', opened: 'Календарь откроется им, только когда они согласятся.', alone: 'Без приглашений календарь останется личным. Позвать людей можно позже.' },
} as const

export type ShareResource = keyof typeof LABELS

interface Props<T extends Shared> {
  open: boolean
  onClose: () => void
  mode: Mode
  resource: ShareResource
  item?: T
  /** Получает созданный или изменённый объект с сервера. */
  onSaved: (item: T) => void
  onDone?: (item: T) => void
}

/** Создание (с приглашениями), правка названия и цвета, приглашение людей. Одно окно для списков и календарей. */
export function ShareFormDialog<T extends Shared>({ open, onClose, mode, resource, item: list, onSaved, onDone }: Props<T>) {
  const me = useAuth((s) => s.user)!
  const L = LABELS[resource]
  const isNewList = resource === 'lists' && mode === 'create'
  const [name, setName] = useState('')
  const [color, setColor] = useState<SpaceColor>('lilac')
  const [coverPreset, setCoverPreset] = useState('')
  const [icon, setIcon] = useState('')
  const [candidates, setCandidates] = useState<Person[]>([])
  const [picked, setPicked] = useState<number[]>([])
  const [role, setRole] = useState<ListRole>('edit')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setName(mode === 'edit' && list ? list.name : '')
    setColor(isNewList ? pickRandom(SPACE_COLORS).id : (list?.color ?? 'lilac'))
    setCoverPreset(isNewList ? pickRandom(TASK_COVER_KEYS) : '')
    setIcon(list?.icon ?? '')
    setPicked([])
    setRole('edit')
    setError('')
    if (mode !== 'edit') {
      usePeople
        .getState()
        .load()
        .then((all) => {
          const taken = new Set(list?.members.map((m) => m.user_id) ?? [])
          setCandidates(all.filter((m) => m.user_id !== me.id && !taken.has(m.user_id)))
        })
        .catch(() => setCandidates([]))
    }
  }, [open, mode, list, me.id, isNewList])

  const toggle = (id: number) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (mode !== 'invite' && !name.trim()) return setError(`Назовите ${L.accusative}`)
    if (mode === 'invite' && picked.length === 0) return setError('Выберите, кого пригласить')
    setBusy(true)
    try {
      let result: T
      if (mode === 'create') {
        const body: Record<string, unknown> = { name: name.trim(), color, icon, invite_user_ids: picked, role }
        if (isNewList && coverPreset) {
          body.cover_preset = coverPreset
          body.cover_layout = 'bg'
        }
        result = (await api.post<T>(`/${resource}/`, body)).data
      } else if (mode === 'edit') {
        result = (await api.patch<T>(`/${resource}/${list!.id}/`, { name: name.trim(), color, icon })).data
      } else {
        result = (await api.post<T>(`/${resource}/${list!.id}/members/`, { user_ids: picked, role })).data
      }
      onSaved(result)
      onDone?.(result)
      onClose()
    } catch (err) {
      setError(errText(err))
    } finally {
      setBusy(false)
    }
  }

  const title = mode === 'create' ? L.newTitle : mode === 'edit' ? L.editTitle : list && list.members.length > 1 ? `Пригласить в «${list.name}»` : `Поделиться «${list?.name}»`
  const sub =
    mode === 'invite'
      ? `Люди получат приглашение. ${L.opened}`
      : mode === 'create'
        ? L.alone
        : undefined

  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <form onSubmit={submit}>
        <h2>{title}</h2>
        {sub && <p className="sub">{sub}</p>}
        {mode !== 'invite' && (
          <>
            <label className="fld">
              Название
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder={L.placeholder} maxLength={80} autoFocus />
            </label>
            {!isNewList && (
              <div className="fld">
                Цвет
                <div style={{ marginTop: 8 }}>
                  <SpaceColors value={color} onChange={setColor} colors={SPACE_COLORS} />
                </div>
              </div>
            )}
            <div className="fld">
              Значок
              <div style={{ marginTop: 8 }}>
                <MarkPicker value={icon} onChange={setIcon} />
              </div>
            </div>
          </>
        )}
        {mode !== 'edit' && (
          <>
            <div className="fld" style={{ marginTop: 16 }}>
              Кого пригласить
              {candidates.length === 0 ? (
                <p className="hint-text">Других пользователей пока нет, а все остальные уже здесь.</p>
              ) : (
                <div className="pick">
                  {candidates.map((m) => (
                    <button key={m.user_id} type="button" className={`mini${picked.includes(m.user_id) ? ' go' : ''}`} aria-pressed={picked.includes(m.user_id)} onClick={() => toggle(m.user_id)}>
                      {m.display_name}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="opts">
              <span>Могут</span>
              <Seg value={role} options={[['edit', L.canChange], ['view', 'Только смотреть']] as const} onChange={setRole} label="Права" />
            </div>
          </>
        )}
        {error && <p className="form-error">{error}</p>}
        <div className="fbtns">
          <button className="btn" disabled={busy}>
            {mode === 'create' ? L.create : mode === 'edit' ? 'Сохранить' : 'Отправить приглашения'}
          </button>
          <button type="button" className="btn ghost" onClick={onClose}>
            Отмена
          </button>
        </div>
      </form>
    </Dialog>
  )
}
