import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { errText } from '../api/client'
import type { ListMember, Task } from '../api/types'
import { fmtD } from '../lib/dates'
import { repeatText, type Repeat } from '../lib/repeat'
import { taskPatchBody, type TaskDraft } from '../lib/taskEdit'
import { ConfirmButton } from './ConfirmButton'
import { Dialog } from './Dialog'
import { IconRepeat } from './Icons'
import { RepeatDialog } from './RepeatDialog'

interface Props {
  open: boolean
  onClose: () => void
  /** null: создаём новую задачу. */
  task: Task | null
  /** Без повтора сохранить нельзя (раздел «Регулярные»). */
  requireRepeat?: boolean
  /** Заголовок формы, если не хватает стандартного. */
  heading?: string
  members: ListMember[]
  /** false оставляет форму открытой (сохранить не удалось). */
  onSave: (body: ReturnType<typeof taskPatchBody>) => Promise<boolean | void> | boolean | void
  /** Есть только у существующей задачи и только тем, кто может менять список. false оставляет форму открытой. */
  onDelete?: () => Promise<boolean | void> | boolean | void
}

/** Правка задачи: название, заметка, исполнитель, срок и повтор в одной форме. */
const BLANK: Task = { id: 0, list_id: 0, title: '', note: '', done: false, done_at: null, assignee_id: null, date: null, repeat: null, occurrence: null, created_at: '' }

export function TaskEditDialog({ open, onClose, task, requireRepeat, heading, members, onSave, onDelete }: Props) {
  const [title, setTitle] = useState('')
  const [note, setNote] = useState('')
  const [assignee, setAssignee] = useState<number | null>(null)
  const [date, setDate] = useState('')
  const [repeat, setRepeat] = useState<Repeat | null>(null)
  const [repeatOpen, setRepeatOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    const t = task ?? BLANK
    setTitle(t.title)
    setNote(t.note ?? '')
    setAssignee(t.assignee_id)
    setDate(t.date ?? '')
    setRepeat(t.repeat)
    setAsking(false)
    setError('')
  }, [open, task])

  const base = task ?? BLANK
  const dirty =
    title !== base.title ||
    note !== (base.note ?? '') ||
    assignee !== base.assignee_id ||
    date !== (base.date ?? '') ||
    JSON.stringify(repeat) !== JSON.stringify(base.repeat)

  /** Закрыть без сохранения: при изменённых полях сначала спрашиваем. Возвращает, закрылось ли окно. */
  function cancel(): boolean {
    if (dirty && !asking) {
      setAsking(true)
      return false
    }
    onClose()
    return true
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    const draft: TaskDraft = { title, note, assigneeId: assignee, date, repeat }
    setError('')
    setBusy(true)
    try {
      const ok = await onSave(taskPatchBody(draft))
      if (ok !== false) onClose()
    } catch (err) {
      setError(errText(err))
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!onDelete) return
    setBusy(true)
    try {
      const ok = await onDelete()
      if (ok !== false) onClose()
    } catch (err) {
      setError(errText(err))
    } finally {
      setBusy(false)
    }
  }

  // Черновик для диалога повтора: он показывает текущее правило и день начала.
  const draftTask = useMemo(() => ({ ...(task ?? BLANK), title, repeat, date: date || null }), [task, title, repeat, date])
  const head = heading ?? (task ? 'Изменить задачу' : 'Новая задача')

  return (
    <>
      <Dialog open={open} onClose={onClose} onCancel={cancel} title={head}>
        <form onSubmit={submit}>
          <h2>{head}</h2>
          <label className="fld">
            Название
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} required autoFocus />
          </label>
          <label className="fld">
            Заметка
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} />
          </label>
          {members.length > 1 && (
            <label className="fld">
              Исполнитель
              <select value={assignee ?? ''} onChange={(e) => setAssignee(e.target.value ? Number(e.target.value) : null)}>
                <option value="">Никто</option>
                {members.map((m) => (
                  <option key={m.user_id} value={m.user_id}>{m.display_name}</option>
                ))}
              </select>
            </label>
          )}
          {!repeat && (
            <label className="fld">
              Срок
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </label>
          )}
          <div className="fld">
            Повторение
            <div className="pick">
              <button type="button" className="mini" onClick={() => setRepeatOpen(true)}>
                <IconRepeat />
                {repeat ? `${repeatText(repeat)}, с ${fmtD(date)}` : 'Не повторяется'}
              </button>
            </div>
          </div>
          {requireRepeat && !repeat && <p className="hint-text">Выберите, как повторять задачу.</p>}
          {error && !asking && <p className="form-error" role="alert">{error}</p>}
          {asking ? (
            <>
              <p className="form-error" role="alert">Отменить изменения? Введённое не сохранится.</p>
              <div className="fbtns">
                <button type="button" className="btn" onClick={onClose} autoFocus>Да, отменить</button>
                <button type="button" className="btn ghost" onClick={() => setAsking(false)}>Продолжить правку</button>
              </div>
            </>
          ) : (
            <div className="fbtns">
              {task && onDelete && (
                <>
                  <ConfirmButton onConfirm={() => void remove()} confirmLabel="Точно удалить?">Удалить</ConfirmButton>
                  <span className="sp" />
                </>
              )}
              <button className="btn" disabled={busy || !title.trim() || (requireRepeat && !repeat)}>Сохранить</button>
              <button type="button" className="btn ghost" onClick={cancel}>Отмена</button>
            </div>
          )}
        </form>
      </Dialog>
      <RepeatDialog
        open={open && repeatOpen}
        onClose={() => setRepeatOpen(false)}
        task={draftTask}
        onSave={(rule, start) => {
          setRepeat(rule)
          if (rule) setDate(start)
        }}
      />
    </>
  )
}