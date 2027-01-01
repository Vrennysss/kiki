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
import { IconArchive, IconCross, IconEdit, IconRestore, IconTrash, IconUsers } from './Icons'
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

const when = (iso: string) => new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }).replace('.', '')

const cleanTag = (raw: string) => raw.trim().replace(/^#+/, '').trim().replace(/\s+/g, ' ').toLowerCase().slice(0, 30)

const pickRandom = <T,>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)]

/** Заметка-бумажка: текст, цвет, теги, архив, корзина и (для владельца) приглашение людей. */
export function NoteDialog({ open, onClose, note, knownTags, trashDays = 30, onSaved, onGone }: Props) {
  const me = useAuth((s) => s.user)!
  const toast = useUi((s) => s.toast)
  const [current, setCurrent] = useState<Note | null>(note)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [color, setColor] = useState<Note['color']>('butter')
  const [coverPreset, setCoverPreset] = useState('')
  const [tags, setTags] = useState<string[]>([])
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  // Редактор подставляет текст только при смене ключа. Эффект открытия кладёт текст заметки уже после первой отрисовки,
  // поэтому ключ меняем вместе с ним, иначе в редакторе остаётся текст прошлой заметки.
  const [loadKey, setLoadKey] = useState(0)
  const [candidates, setCandidates] = useState<Person[]>([])
  const [picked, setPicked] = useState<number[]>([])
  const [shareOpen, setShareOpen] = useState(false)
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
    setColor(note?.color ?? pickRandom(SPACE_COLORS).id)
    setCoverPreset(note ? (note.cover_preset ?? '') : pickRandom(COVER_KEYS))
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
    setTags(current.tags)
    setDraft('')
    setError('')
    setLoadKey((k) => k + 1)
    setEditing(false)
  }

  async function toggleTodo(nextBody: string) {
    if (!current || !canEdit || inTrash) return
    const prevBody = body
    const prevCurrent = current
    setBody(nextBody)
    setCurrent((c) => (c ? { ...c, body: nextBody } : c))
    try {
      const { data } = await api.patch<Note>(`/notes/${current.id}/`, { body: nextBody })
      setCurrent(data)
      onSaved(data)
    } catch (err) {
      setBody(prevBody)
      setCurrent(prevCurrent)
      setLoadKey((k) => k + 1)
      setError(errText(err))
    }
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
      const payload = { title: title.trim(), body, color, cover_preset: coverPreset, cover_layout: 'bg' as const, tags: finalTags }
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

  const publicUrl = current?.share_token ? `${window.location.origin}/n/${current.share_token}` : ''

  const enableShare = (regenerate = false) =>
    act(
      () => api.post<Note>(`/notes/${current!.id}/share/`, { regenerate }),
      ({ data }) => {
        apply(data)
        toast(regenerate ? 'Ссылка обновлена' : 'Публичная ссылка включена')
      },
    )

  const disableShare = () =>
    act(
      () => api.delete<Note>(`/notes/${current!.id}/share/`),
      ({ data }) => {
        apply(data)
        toast('Доступ по ссылке отключён')
      },
    )

  const copyShareUrl = async () => {
    if (!publicUrl) return
    try {
      await navigator.clipboard.writeText(publicUrl)
      toast('Ссылка скопирована')
    } catch {
      toast('Не удалось скопировать ссылку')
    }
  }

  const buildNoteMarkdown = () => {
    const parts: string[] = []
    if (title.trim()) parts.push(`# ${title.trim()}`)
    const cleanBody = body.replace(/<[^>]+>/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
    if (cleanBody) parts.push(cleanBody)
    if (tags.length) parts.push(tags.map((t) => `#${t}`).join(' '))
    return parts.join('\n\n')
  }

  const copyNoteText = async () => {
    try {
      await navigator.clipboard.writeText(buildNoteMarkdown())
      toast('Текст заметки скопирован')
    } catch {
      toast('Не удалось скопировать текст')
    }
  }

  const downloadNoteMd = () => {
    const md = buildNoteMarkdown()
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${(title.trim() || 'note').replace(/[\\/:*?"<>|]+/g, '_').slice(0, 60)}.md`
    a.click()
    URL.revokeObjectURL(url)
  }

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
  const editCover = !isView && coverPreset && COVERS[coverPreset] ? coverPreset : ''
  const label = !current
    ? 'Новая заметка'
    : inTrash
      ? 'Заметка в корзине'
      : canEdit
        ? 'Заметка'
        : 'Заметка (только чтение)'

  return (
    <Dialog open={open} onClose={onClose} title={label} className={isView ? `note-paper-dlg tint c-${color}${viewCover ? ' has-cvr-bg' : ''}` : `note-edit-dlg c-${color}${editCover ? ' has-cvr-bg' : ''}`}>
      <form onSubmit={submit} className="note-form">
        {isView ? (
          <>
            {viewCover && (
              <div className="note-cvr-bg" aria-hidden="true">
                <img src={presetUri(viewCover)} alt="" />
              </div>
            )}
            {shareOpen && current && !inTrash && (
              <div style={{ marginBottom: 14, padding: '12px 14px', borderRadius: 12, border: '1px solid var(--line)', background: 'var(--surface-2, rgba(255,255,255,0.04))', position: 'relative', zIndex: 3 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 8 }}>Поделиться заметкой</div>
                {current.is_owner && (
                  <div style={{ marginBottom: 10 }}>
                    {publicUrl ? (
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                        <input readOnly value={publicUrl} style={{ flex: '1 1 200px', minWidth: 0, height: 32, padding: '0 10px', borderRadius: 8, border: '1px solid var(--line)', background: 'var(--surface)', color: 'var(--ink)', fontSize: 12.5 }} onFocus={(e) => e.currentTarget.select()} />
                        <button type="button" className="btn sm" disabled={busy} onClick={() => void copyShareUrl()}>Копировать</button>
                        <button type="button" className="btn ghost sm" disabled={busy} onClick={() => void enableShare(true)}>Обновить</button>
                        <button type="button" className="btn ghost sm" disabled={busy} onClick={() => void disableShare()}>Отключить</button>
                      </div>
                    ) : (
                      <button type="button" className="btn sm" disabled={busy} onClick={() => void enableShare(false)}>
                        Включить публичную ссылку
                      </button>
                    )}
                  </div>
                )}
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button type="button" className="btn ghost sm" onClick={() => void copyNoteText()}>Скопировать текст</button>
                  <button type="button" className="btn ghost sm" onClick={downloadNoteMd}>Скачать .md</button>
                </div>
              </div>
            )}
            <div className="note-view-head">
              {title ? <h2 className="note-view-title">{title}</h2> : <span />}
              <div className="note-view-actions" role="toolbar" aria-label="Действия с заметкой">
                {inTrash ? (
                  <>
                    <button type="button" className="note-ico-btn" disabled={busy} onClick={() => void restore()} aria-label="Восстановить" title="Восстановить">
                      <IconRestore />
                    </button>
                    <ConfirmButton
                      className="note-ico-btn danger"
                      ariaLabel="Удалить навсегда"
                      title="Удалить навсегда"
                      confirmLabel="Точно навсегда?"
                      onConfirm={() => void remove()}
                    >
                      <IconTrash />
                    </ConfirmButton>
                  </>
                ) : (
                  <>
                    {canEdit && (
                      <button type="button" className="note-ico-btn" disabled={busy} onClick={startEdit} aria-label="Редактировать" title="Редактировать">
                        <IconEdit />
                      </button>
                    )}
                    {current && (
                      <button
                        type="button"
                        className={`note-ico-btn${shareOpen || current.share_token ? ' on' : ''}`}
                        disabled={busy}
                        onClick={() => setShareOpen((v) => !v)}
                        aria-label="Поделиться"
                        title="Поделиться заметкой"
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" />
                          <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" /><line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                        </svg>
                      </button>
                    )}
                    {current && (
                      <button
                        type="button"
                        className="note-ico-btn"
                        disabled={busy}
                        onClick={() => void toggleArchive()}
                        aria-label={current.archived ? 'Из архива' : 'В архив'}
                        title={current.archived ? 'Из архива' : 'В архив'}
                      >
                        {current.archived ? <IconRestore /> : <IconArchive />}
                      </button>
                    )}
                    {current && isOwner && (
                      <ConfirmButton
                        className="note-ico-btn danger"
                        ariaLabel="Удалить"
                        title="Удалить"
                        confirmLabel={others.length > 0 ? 'В корзину у всех?' : 'В корзину?'}
                        onConfirm={() => void remove()}
                      >
                        <IconTrash />
                      </ConfirmButton>
                    )}
                  </>
                )}
                <button type="button" className="note-ico-btn" onClick={onClose} aria-label="Закрыть" title="Закрыть">
                  <IconCross />
                </button>
              </div>
            </div>
            {inTrash && current?.trashed_at && (
              <p className="trash-notice" role="status">{trashDialogHint(current.trashed_at, trashDays)}</p>
            )}
            {body.trim() && (
              <div className="note-view-body">
                <RichEditor
                  value={body}
                  onChange={setBody}
                  resetKey={loadKey}
                  readOnly
                  onToggleTodo={canEdit && !inTrash ? (md) => void toggleTodo(md) : undefined}
                  placeholder=""
                />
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
            {editCover && (
              <div className="note-cvr-bg" aria-hidden="true">
                <img src={presetUri(editCover)} alt="" />
              </div>
            )}
            <h2>{label}</h2>
            <label className="fld">
              Заголовок
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Необязательно" maxLength={120} autoFocus={!current} />
            </label>
            <div className="fld">
              Текст
              <RichEditor value={body} onChange={setBody} resetKey={loadKey} placeholder="Что записать?" />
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

            {current && (
              <details className="note-appear-fold">
                <summary>Оформление</summary>
                <div className="note-appear-body">
                  <div className="fld">
                    Цвет
                    <div style={{ marginTop: 8 }}>
                      <SpaceColors value={color} onChange={setColor} colors={SPACE_COLORS} />
                    </div>
                  </div>
                  <div className="fld">
                    <span>Обложка</span>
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
                </div>
              </details>
            )}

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
        {!isView && (
          <div className="fbtns">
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
          </div>
        )}
      </form>
    </Dialog>
  )
}
