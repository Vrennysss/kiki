import { useCallback, useEffect, useRef, useState } from 'react'
import { api, errText } from '../api/client'
import type { Note, NoteView, NotesResponse } from '../api/types'
import { ConfirmButton } from '../components/ConfirmButton'
import { IconCheck, IconCross, IconPlus, IconTrash, IconUsers } from '../components/Icons'
import { NoteDialog } from '../components/NoteDialog'
import { MemberAvatar } from '../components/Person'
import { NoteText } from '../components/RichText'
import { kDenied, kReact } from '../kiki/runtime'
import { COVERS, presetUri } from '../lib/appearance'
import { plural } from '../lib/dates'
import { trashLeftText } from '../lib/notes'
import { toPlain } from '../lib/richtext'
import { getPageCache, setPageCache } from '../lib/pageCache'
import { useUi } from '../store/ui'

const TILT = [-1.4, 0.9, -0.5, 1.3, -0.9, 0.5]

const VIEWS: readonly (readonly [NoteView, string])[] = [
  ['active', 'Заметки'],
  ['archive', 'Архив'],
  ['trash', 'Корзина'],
]

const EMPTY_TEXT: Record<NoteView, string> = {
  active: 'Заметок пока нет. Напишите первую.',
  archive: 'В архиве пока пусто.',
  trash: 'Корзина пуста.',
}

const when = (iso: string) => new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }).replace('.', '')

/** Заметки-бумажки: поиск, теги, цвета, архив, корзина и приглашение людей. */
export function Notes() {
  const toast = useUi((s) => s.toast)
  const [view, setView] = useState<NoteView>('active')
  const [data, setData] = useState<NotesResponse | null>(() => getPageCache<NotesResponse>('notes:active:') ?? null)
  const [loadedView, setLoadedView] = useState<NoteView | null>(() => (getPageCache<NotesResponse>('notes:active:') ? 'active' : null))
  const [query, setQuery] = useState('')
  const [tag, setTag] = useState('')
  const [dialog, setDialog] = useState<{ note: Note | null } | null>(null)
  const [error, setError] = useState('')
  const seq = useRef(0)
  const announced = useRef(false)

  const load = useCallback(async (v: NoteView, q: string, t: string) => {
    const mine = ++seq.current
    try {
      const { data: res } = await api.get<NotesResponse>('/notes/', {
        params: { view: v, q: q.trim() || undefined, tag: t || undefined },
      })
      if (mine === seq.current) {
        if (!q.trim()) setPageCache(`notes:${v}:${t}`, res)
        setData(res)
        setLoadedView(v)
        setError('')
      }
    } catch (e) {
      if (mine === seq.current) setError(errText(e))
    }
  }, [])

  useEffect(() => {
    if (!query) {
      void load(view, '', tag)
      return
    }
    const t = setTimeout(() => void load(view, query, tag), 250)
    return () => clearTimeout(t)
  }, [view, query, tag, load])

  function switchView(next: NoteView) {
    if (next === view) return
    setView(next)
    setTag('')
    const cached = !query.trim() ? getPageCache<NotesResponse>(`notes:${next}:`) : undefined
    if (cached) {
      setData(cached)
      setLoadedView(next)
    }
  }

  const ready = data !== null && loadedView === view
  const invites = ready && view === 'active' ? data.notes.filter((n) => n.my_status === 'pending') : []
  const notes = ready ? data.notes.filter((n) => n.my_status === 'ok') : []
  const tags = ready ? data.tags : []
  const counts = data?.counts
  const trashDays = data?.trash_days ?? 30
  const filtered = query.trim() !== '' || tag !== ''

  useEffect(() => {
    if (invites.length > 0 && !announced.current) {
      announced.current = true
      const t = setTimeout(() => kReact('invite'), 350)
      return () => clearTimeout(t)
    }
  }, [invites.length])

  // Выбранный тег пропал (заметку удалили или тег сняли): возвращаемся ко всем.
  useEffect(() => {
    if (tag && ready && !data.tags.some((t) => t.name === tag)) setTag('')
  }, [data, ready, tag])

  async function respond(n: Note, accept: boolean) {
    try {
      await api.post(`/notes/${n.id}/respond/`, { accept })
      if (accept) {
        kReact('cheer')
        toast(`Заметка «${n.title || 'без названия'}» теперь у вас`)
      } else {
        kReact('shy')
        toast('Приглашение отклонено')
      }
      await load(view, query, tag)
    } catch (e) {
      toast(errText(e))
      kDenied()
    }
  }

  async function emptyTrash() {
    try {
      await api.post<{ deleted: number }>('/notes/trash/empty/')
      kReact('deleted')
      toast('Корзина очищена')
      await load(view, query, tag)
    } catch (e) {
      toast(errText(e))
      kDenied()
    }
  }

  return (
    <section>
      <h1>Заметки</h1>

      <div className="note-tabs-row">
        <div className="seg note-tabs" role="group" aria-label="Раздел заметок">
          {VIEWS.map(([id, label]) => {
            const count = counts?.[id] ?? 0
            return (
              <button
                key={id}
                type="button"
                className={view === id ? 'on' : ''}
                aria-pressed={view === id}
                onClick={() => switchView(id)}
              >
                {label}
                {count > 0 && (
                  <>
                    {' '}
                    <small className="nt-cnt">{count}</small>
                  </>
                )}
              </button>
            )
          })}
        </div>
      </div>

      {invites.map((n) => {
        const owner = n.members.find((m) => m.user_id === n.owner_id)
        return (
          <div key={n.id} className={`inv tint c-${n.color}`}>
            <div>
              <b>{owner?.display_name ?? 'Кто-то'} делится заметкой{n.title ? ` «${n.title}»` : ''}</b>
              <br />
              <span className="inv-sub">Вы сможете {n.my_role === 'edit' ? 'читать и править её' : 'читать её'}. Пока вы не согласитесь, заметка для вас закрыта.</span>
            </div>
            <div className="bt">
              <button className="mini go" onClick={() => void respond(n, true)} aria-label="Принять"><span className="ib"><IconCheck /></span><span className="lbl">Принять</span></button>
              <button className="mini" onClick={() => void respond(n, false)} aria-label="Отклонить"><span className="ib"><IconCross /></span><span className="lbl">Отклонить</span></button>
            </div>
          </div>
        )
      })}

      {view === 'trash' && (
        <div className="trash-bar" role="note">
          <span className="tb-ico" aria-hidden="true"><IconTrash /></span>
          <span className="tb-txt">
            Заметки в корзине хранятся {plural(trashDays, 'день', 'дня', 'дней')}, потом удаляются навсегда.
          </span>
          {notes.length > 0 && (
            <ConfirmButton className="mini danger" confirmLabel="Очистить всё?" onConfirm={() => void emptyTrash()}>
              Очистить корзину
            </ConfirmButton>
          )}
        </div>
      )}

      <div className="notebar">
        <input type="search" className="nsearch" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Искать по заголовкам, тексту и тегам" aria-label="Поиск по заметкам" />
        {view === 'active' && (
          <button type="button" className="btn note-add-btn" onClick={() => setDialog({ note: null })} aria-label="Новая заметка" title="Новая заметка">
            <IconPlus />
          </button>
        )}
      </div>

      {tags.length > 0 && (
        <div className="tagbar" role="group" aria-label="Теги">
          <button className={`chip tg${tag === '' ? ' on' : ''}`} aria-pressed={tag === ''} onClick={() => setTag('')}>
            Все
          </button>
          {tags.map((t) => (
            <button key={t.name} className={`chip tg${tag === t.name ? ' on' : ''}`} aria-pressed={tag === t.name} onClick={() => setTag(tag === t.name ? '' : t.name)}>
              #{t.name} <small>{t.count}</small>
            </button>
          ))}
        </div>
      )}

      {error && <p className="form-error" role="alert">{error}</p>}

      <div className="papers">
        {notes.map((n) => {
          const cov = n.cover_preset && COVERS[n.cover_preset] ? n.cover_preset : ''
          return (
            <button key={n.id} className={`paper tint c-${n.color}${cov ? ' has-cvr-bg' : ''}`} style={{ ['--tilt' as string]: `${TILT[n.id % TILT.length]}deg` }} onClick={() => setDialog({ note: n })} aria-label={`Заметка ${n.title || toPlain(n.body).slice(0, 30)}`}>
              {cov && (
                <span className="note-cvr-bg" aria-hidden="true">
                  <img src={presetUri(cov)} alt="" />
                </span>
              )}
              {n.title && <h2>{n.title}</h2>}
              {n.body.trim() && (
                <div className="pbody">
                  <NoteText value={n.body} />
                </div>
              )}
              {n.tags.length > 0 && (
                <span className="chips">
                  {n.tags.map((t) => (
                    <span key={t} className="chip">#{t}</span>
                  ))}
                </span>
              )}
              <span className="pfoot">
                <span>
                  {n.updated_by_name && n.members.length > 1 ? `${n.updated_by_name}, ` : ''}
                  {when(n.updated_at)}
                </span>
                {n.trashed_at && <span className="chip trash-left">{trashLeftText(n.trashed_at, trashDays)}</span>}
                {!n.trashed_at && n.members.length > 1 && (
                  <span className="stack" title="Общая заметка">
                    <IconUsers />
                    {n.members.filter((m) => m.status === 'ok').map((m) => <MemberAvatar key={m.user_id} m={m} size={22} />)}
                  </span>
                )}
                {!n.trashed_at && n.my_role === 'view' && <span className="chip">Читаю</span>}
              </span>
            </button>
          )
        })}
      </div>
      {ready && notes.length === 0 && (
        <p className="empty">{filtered ? 'Ничего не нашлось. Попробуйте другое слово или снимите тег.' : EMPTY_TEXT[view]}</p>
      )}

      <NoteDialog
        open={dialog !== null}
        onClose={() => setDialog(null)}
        note={dialog?.note ?? null}
        knownTags={tags.map((t) => t.name)}
        trashDays={trashDays}
        onSaved={() => void load(view, query, tag)}
        onGone={() => void load(view, query, tag)}
      />
    </section>
  )
}
