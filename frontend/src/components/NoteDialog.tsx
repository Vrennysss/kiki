import { useEffect, useState, type FormEvent, type KeyboardEvent } from 'react'
import { api, errText } from '../api/client'
import { SPACE_COLORS, type ListRole, type Note, type Person } from '../api/types'
import { kReact } from '../kiki/runtime'
import { COVERS, COVER_KEYS, presetUri } from '../lib/appearance'
import { plural } from '../lib/dates'
import { trashDialogHint } from '../lib/notes'
import { useAuth } from '../store/auth'
import { usePeople } from '../store/people'
import { useUi } from '../store/ui'
import { ConfirmButton } from './ConfirmButton'
import { Dialog } from './Dialog'
import { IconUsers } from './Icons'
import { MemberAvatar } from './Person'
import { RichEditor } from './RichText'
import { Seg, SpaceColors } from './controls'

interface Props {
  open: boolean
  onClose: () => void
  /** Пусто, когда пишут новую заметку. */
  note: Note | null
  /** Теги, которые уже есть у моих заметок: подсказки. */
  knownTags: string[]
  /** Сколько дней заметки хранятся в корзине. */
  trashDays?: number
  /** Заметка создана или изменилась (в том числе после приглашения людей, архивации или восстановления). */
  onSaved: (note: Note) => void
  /** Заметка больше не в текущем разделе: убрана в корзину, удалена навсегда или я из неё вышел. */
  onGone: (id: number) => void
}

const ROLES = [['edit', 'Правит'], ['view', 'Читает']] as const
const NOTE_COVER_LAYOUTS = [['hdr', 'Шапка'], ['bg', 'Фон']] as const

const when = (iso: string) => new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }).replace('.', '')

const cleanTag = (raw: string) => raw.trim().replace(/^#+/, '').trim().replace(/\s+/g, ' ').toLowerCase().slice(0, 30)

/** Заметка-бумажка: текст, цвет, теги, архив, корзина и (для владельца) приглашение людей. */
export function NoteDialog({ open, onClose, note, knownTags, trashDays = 30, onSaved, onGone }: Props) {
  const me = useAuth((s) => s.user)!
  const toast = useUi((s) => s.toast)
  const [current, setCurrent] = useState<Note | null>(note)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [color, setColor] = useState<Note['color']>('butter')
  const [coverPreset, setCoverPreset] = useState('')
  const [coverLayout, setCoverLayout] = useState<'hdr' | 'bg'>('hdr')
  const [tags, setTags] = useState<string[]>([])
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  // Редактор подставляет текст только при смене ключа. Эффект открытия кладёт текст заметки уже после первой отрисовки,
  // поэтому ключ меняем вместе с ним, иначе в редакторе остаётся текст прошлой заметки.
  const [loadKey, setLoadKey] = useState(0)
  const [candidates, setCandidates] = useState<Person[]>([])
  const [picked, setPicked] = useState<number[]>([])
  const [role, setRole] = useState<ListRole>('edit')
  const [editing, setEditing] = useState(!note)

  const inTrash = Boolean(current?.trashed_at)
  const canEdit = !inTrash && (!current || current.my_role === 'edit')
  const isEditing = canEdit && editing
  const isOwner = !current || current.is_owner

  useEffect(() => {
    if (!open) return
    setCurrent(note)
    setEditing(!note)
    setTitle(note?.title ?? '')
    setBody(note?.body ?? '')
    setLoadKey((k) => k + 1)
    setColor(note?.color ?? 'butter')
    setCoverPreset(note?.cover_preset ?? '')
    setCoverLayout(note?.cover_layout === 'bg' ? 'bg' : 'hdr')
    setTags(note?.tags ?? [])
    setDraft('')
    setError('')
    setBusy(false)
    setPicked([])
    setRole('edit')
  }, [open, note])

  // Кого можно пригласить: пользователи, которых ещё нет в заметке.
  useEffect(() => {
    if (!open || !current?.is_owner || current.trashed_at || note?.trashed_at) return
    usePeople
      .getState()
      .load()
      .then((all) => {
        const taken = new Set(current.members.map((m) => m.user_id))
        setCandidates(all.filter((m) => m.user_id !== me.id && !taken.has(m.user_id)))
      })
      .catch(() => setCandidates([]))
  }, [open, current, note, me.id])

  function addTag(raw: string) {
    const t = cleanTag(raw)
    if (t && !tags.includes(t)) setTags((list) => [...list, t])
    setDraft('')
  }

  function tagKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      addTag(draft)
    } else if (e.key === 'Backspace' && draft === '' && tags.length > 0) {
      setTags((list) => list.slice(0, -1))
    }
  }

  function startEdit() {
    setEditing(true)
    setLoadKey((k) => k + 1)
  }

  function cancelEdit() {
    if (!current) {
      onClose()
      return
    }
    setTitle(current.title)
    setBody(current.body)
    setColor(current.color)
    setCoverPreset(current.cover_preset ?? '')
    setCoverLayout(current.cover_layout === 'bg' ? 'bg' : 'hdr')
    setTags(current.tags)
    setDraft('')
    setError('')
    setLoadKey((k) => k + 1)
    setEditing(false)
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!isEditing) return
    setError('')
    if (body.length > 10000) return setError('Заметка слишком длинная: сократите текст')
    const pending = cleanTag(draft)
    const finalTags = pending && !tags.includes(pending) ? [...tags, pending] : tags
    if (!title.trim() && !body.trim() && finalTags.length === 0) return setError('Напишите хоть что-нибудь')
    setBusy(true)
    try {
      const payload = { title: title.trim(), body, color, cover_preset: coverPreset, cover_layout: coverLayout, tags: finalTags }
      const { data } = current
        ? await api.patch<Note>(`/notes/${current.id}/`, payload)
        : await api.post<Note>('/notes/', payload)
      onSaved(data)
      kReact('nod')
      onClose()
    } catch (err) {
      setError(errText(err))
    } finally {
      setBusy(false)
    }
  }

  async function act<T>(run: () => Promise<T>, done: (r: T) => void) {
    if (busy) return
    setError('')
    setBusy(true)
    try {
      done(await run())
    } catch (err) {
      setError(errText(err))
    } finally {
      setBusy(false)
    }
  }

  const apply = (n: Note) => {
    setCurrent(n)
    onSaved(n)
  }

  const invite = () =>
    act(
      () => api.post<Note>(`/notes/${current!.id}/members/`, { user_ids: picked, role }),
      ({ data }) => {
        apply(data)
        setPicked([])
        toast('Приглашения отправлены')
        kReact('invite')
      },
    )

  const setMemberRole = (userId: number, r: ListRole) =>
    act(() => api.patch<Note>(`/notes/${current!.id}/members/${userId}/`, { role: r }), ({ data }) => apply(data))

  const removeMember = (userId: number) =>
    act(
      () => api.delete(`/notes/${current!.id}/members/${userId}/`),
      () => {
        if (userId === me.id) {
          onGone(current!.id)
          toast('Вы вышли из заметки')
          onClose()
        } else {
          const left = { ...current!, members: current!.members.filter((m) => m.user_id !== userId) }
          apply(left)
        }
      },
    )

  const toggleArchive = () =>
    act(
      () => api.post<Note>(`/notes/${current!.id}/archive/`, { archived: !current!.archived }),
      ({ data }) => {
        onSaved(data)
        toast(data.archived ? 'Заметка убрана в архив' : 'Заметка возвращена из архива')
        kReact('nod')
        onClose()
      },
    )

  const restore = () =>
    act(
      () => api.post<Note>(`/notes/${current!.id}/restore/`),
      ({ data }) => {
        onSaved(data)
        toast('Заметка восстановлена')
        kReact('nod')
        onClose()
      },
    )

  const remove = () =>
    act(
      () => api.delete(`/notes/${current!.id}/`),
      () => {
        onGone(current!.id)
        if (inTrash) {
          toast('Заметка удалена навсегда')
        } else {
          const daysText = plural(trashDays, 'день', 'дня', 'дней')
          toast(others.length > 0 ? `Заметка в корзине у всех · хранится ${daysText}` : `Заметка в корзине · хранится ${daysText}`)
        }
        kReact('deleted')
        onClose()
      },
    )

  const others = current?.members.filter((m) => m.user_id !== me.id) ?? []
  const suggestions = knownTags.filter((t) => !tags.includes(t) && (draft === '' || t.includes(cleanTag(draft)))).slice(0, 8)
  const isView = Boolean(current) && !isEditing
  const viewCover = isView && current?.cover_preset && COVERS[current.cover_preset] ? current.cover_preset : ''
  const viewCoverLayout: 'hdr' | 'bg' = current?.cover_layout === 'bg' ? 'bg' : 'hdr'
  const label = !current
    ? 'Новая заметка'
    : inTrash
      ? 'Заметка в корзине'
      : canEdit
        ? 'Заметка'
        : 'Заметка (только чтение)'

  return (
    <Dialog open={open} onClose={onClose} title={label} className={isView ? `note-paper-dlg tint c-${color}${viewCover ? ` has-cvr-${viewCoverLayout}` : ''}` : 'note-edit-dlg'}>
      <form onSubmit={submit} className="note-form">
        {isView ? (
          <>
            {viewCover && (
              <div className={`note-cvr-${viewCoverLayout}`} aria-hidden="true">
                <img src={presetUri(viewCover)} alt="" />
              </div>
            )}
            {inTrash && current?.trashed_at && (
              <p className="trash-notice" role="status">{trashDialogHint(current.trashed_at, trashDays)}</p>
            )}
              {title && <h2 className="note-view-title">{title}</h2>}
              {body.trim() && (
                <div className="note-view-body">
                  <RichEditor value={body} onChange={setBody} resetKey={loadKey} readOnly placeholder="" />
                </div>
              )}
              {tags.length > 0 && (
                <div className="chips">
                  {tags.map((t) => (
                    <span key={t} className="chip">
                      #{t}
                    </span>
                  ))}
                </div>
              )}
              <div className="pfoot">
                <span>
                  {current!.updated_by_name && current!.members.length > 1 ? `${current!.updated_by_name}, ` : ''}
                  {when(current!.updated_at)}
                </span>
                {!inTrash && current!.members.length > 1 && (
                  <span className="stack" title="Общая заметка">
                    <IconUsers />
                    {current!.members.filter((m) => m.status === 'ok').map((m) => (
                      <MemberAvatar key={m.user_id} m={m} size={22} />
                    ))}
                  </span>
                )}
                {!inTrash && current!.my_role === 'view' && <span className="chip">Читаю</span>}
              </div>
            {!inTrash && others.length > 0 && isOwner && (
              <p className="safe">Если вы отправите заметку в корзину, она исчезнет у всех, с кем вы ею поделились.</p>
            )}
            {!inTrash && !isOwner && (
              <div className="note-view-leave">
                <ConfirmButton onConfirm={() => void removeMember(me.id)} confirmLabel="Точно выйти?">
                  Выйти из заметки
                </ConfirmButton>
              </div>
            )}
          </>
        ) : (
          <>
            <h2>{label}</h2>
            <label className="fld">
              Заголовок
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Необязательно" maxLength={120} autoFocus={!current} />
            </label>
            <div className="fld">
              Текст
              <RichEditor value={body} onChange={setBody} resetKey={loadKey} placeholder="Что записать?" />
            </div>
            <div className="note-edit-row">
              <div className="fld">
                Цвет
                <div style={{ marginTop: 8 }}>
                  <SpaceColors value={color} onChange={setColor} colors={SPACE_COLORS} />
                </div>
              </div>
              <div className="fld">
                Теги
                <div className="tagbox">
                  {tags.map((t) => (
                    <span key={t} className="chip tg">
                      #{t}
                      <button type="button" aria-label={`Убрать тег ${t}`} onClick={() => setTags((list) => list.filter((x) => x !== t))}>
                        ×
                      </button>
                    </span>
                  ))}
                  {tags.length < 10 && (
                    <input value={draft} onChange={(e) => (e.target.value.includes(',') ? e.target.value.split(',').forEach((part, i, all) => (i < all.length - 1 ? addTag(part) : setDraft(part))) : setDraft(e.target.value))} onKeyDown={tagKey} onBlur={() => draft && addTag(draft)} placeholder={tags.length ? 'ещё тег' : 'Например: дом'} maxLength={30} aria-label="Новый тег" />
                  )}
                </div>
                {suggestions.length > 0 && (
                  <div className="pick">
                    {suggestions.map((t) => (
                      <button key={t} type="button" className="mini" onClick={() => addTag(t)}>
                        #{t}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="fld">
              <div className="note-cov-head">
                <span>Обложка</span>
                {coverPreset !== '' && (
                  <Seg value={coverLayout} options={NOTE_COVER_LAYOUTS} onChange={setCoverLayout} label="Расположение обложки" />
                )}
              </div>
              <div className="note-cgrid" role="group" aria-label="Космическая обложка">
                <button
                  type="button"
                  className={`none${coverPreset === '' ? ' on' : ''}`}
                  aria-pressed={coverPreset === ''}
                  onClick={() => setCoverPreset('')}
                >
                  Без обложки
                </button>
                {COVER_KEYS.map((k) => (
                  <button
                    key={k}
                    type="button"
                    className={coverPreset === k ? 'on' : undefined}
                    aria-pressed={coverPreset === k}
                    aria-label={COVERS[k][0]}
                    title={COVERS[k][0]}
                    onClick={() => setCoverPreset(k)}
                  >
                    <img src={presetUri(k)} alt="" />
                    <span className="note-cgrid-lbl" aria-hidden="true">{COVERS[k][0]}</span>
                  </button>
                ))}
              </div>
            </div>

        {current && !inTrash && (
          <div className="note-share">
            <h3>{isOwner ? 'Поделиться' : 'Кто видит заметку'}</h3>
            {others.length === 0 && isOwner && <p className="hint-text">Пока заметка только ваша.</p>}
            {current.members.map((m) => (
              <div key={m.user_id} className="nm-row">
                <MemberAvatar m={m} size={30} />
                <span className="grow">
                  {m.display_name}
                  {m.user_id === current.owner_id ? ' · автор' : ''}
                  {m.status === 'pending' ? ' · ждёт ответа' : ''}
                </span>
                {isOwner && m.user_id !== current.owner_id && (
                  <>
                    <Seg value={m.role} options={ROLES} onChange={(r) => void setMemberRole(m.user_id, r)} label={`Права ${m.display_name}`} />
                    <ConfirmButton className="mini" onConfirm={() => void removeMember(m.user_id)} confirmLabel="Точно?">
                      Убрать
                    </ConfirmButton>
                  </>
                )}
              </div>
            ))}
            {isOwner && (
              <>
                {candidates.length === 0 ? (
                  others.length === 0 && <p className="hint-text">Других пользователей пока нет.</p>
                ) : (
                  <>
                    <p className="hint-text">Человек увидит заметку, только когда примет приглашение.</p>
                    <div className="pick">
                      {candidates.map((m) => (
                        <button key={m.user_id} type="button" className={`mini${picked.includes(m.user_id) ? ' go' : ''}`} aria-pressed={picked.includes(m.user_id)} onClick={() => setPicked((p) => (p.includes(m.user_id) ? p.filter((x) => x !== m.user_id) : [...p, m.user_id]))}>
                          {m.display_name}
                        </button>
                      ))}
                    </div>
                    {picked.length > 0 && (
                      <div className="opts">
                        <Seg value={role} options={ROLES} onChange={setRole} label="Права приглашённых" />
                        <button type="button" className="mini go" onClick={() => void invite()}>
                          Пригласить
                        </button>
                      </div>
                    )}
                  </>
                )}
              </>
            )}
            {isOwner && others.length > 0 && <p className="safe">Если вы отправите заметку в корзину, она исчезнет у всех, с кем вы ею поделились.</p>}
            {!isOwner && (
              <div className="fbtns" style={{ marginTop: 10 }}>
                <ConfirmButton onConfirm={() => void removeMember(me.id)} confirmLabel="Точно выйти?">
                  Выйти из заметки
                </ConfirmButton>
              </div>
            )}
          </div>
        )}

          </>
        )}

        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="fbtns">
          {inTrash ? (
            <>
              <button type="button" className="btn" disabled={busy} onClick={() => void restore()}>
                Восстановить
              </button>
              <button type="button" className="btn ghost" onClick={onClose}>
                Закрыть
              </button>
              <span className="sp" />
              <ConfirmButton onConfirm={() => void remove()} confirmLabel="Точно навсегда?">
                Удалить навсегда
              </ConfirmButton>
            </>
          ) : isEditing ? (
            <>
              <button key="save" type="submit" className="btn" disabled={busy}>
                Сохранить
              </button>
              <button key="cancel" type="button" className="btn ghost" onClick={cancelEdit}>
                Отмена
              </button>
              <span className="sp" />
              {current && (
                <button type="button" className="mini" disabled={busy} onClick={() => void toggleArchive()}>
                  {current.archived ? 'Из архива' : 'В архив'}
                </button>
              )}
              {current && isOwner && (
                <ConfirmButton onConfirm={() => void remove()} confirmLabel={others.length > 0 ? 'В корзину у всех?' : 'В корзину?'}>
                  Удалить
                </ConfirmButton>
              )}
            </>
          ) : (
            <>
              {canEdit && (
                <button key="edit" type="button" className="btn" disabled={busy} onClick={startEdit}>
                  Редактировать
                </button>
              )}
              <button key="close" type="button" className="btn ghost" onClick={onClose}>
                Закрыть
              </button>
              <span className="sp" />
              {current && (
                <button type="button" className="mini" disabled={busy} onClick={() => void toggleArchive()}>
                  {current.archived ? 'Из архива' : 'В архив'}
                </button>
              )}
              {current && isOwner && (
                <ConfirmButton onConfirm={() => void remove()} confirmLabel={others.length > 0 ? 'В корзину у всех?' : 'В корзину?'}>
                  Удалить
                </ConfirmButton>
              )}
            </>
          )}
        </div>
      </form>
    </Dialog>
  )
}
