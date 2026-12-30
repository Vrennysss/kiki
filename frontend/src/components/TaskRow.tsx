import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import type { ListMember, Task } from '../api/types'
import { fmtD } from '../lib/dates'
import { repeatText } from '../lib/repeat'
import { IconCalendar, IconCheck, IconEdit, IconRepeat, IconUser } from './Icons'
import { MemberAvatar } from './Person'

interface Props {
  task: Task
  members: ListMember[]
  /** Можно ли менять задачи в этом списке. */
  canEdit: boolean
  /** Пометка про срок периода, например «до 23 окт». */
  periodNote?: string
  onToggle: () => void
  /** Показывать кнопки срока и исполнителя (экран списка). */
  editable?: boolean
  /** Не повторять дату в подписи (на «Сегодня» она и так известна). */
  hideDate?: boolean
  onAssign?: (userId: number | null) => void
  onDate?: () => void
  onRepeat?: () => void
  /** Открыть форму правки задачи. */
  onEdit?: () => void
  /** Дополнительная пометка в подписи, например когда задача выполнена. */
  extraMeta?: string
}

const Check = () => (
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <path d="m3 8.5 3.2 3L13 4.5" />
  </svg>
)

export function TaskRow({ task, members, canEdit, periodNote, onToggle, editable, hideDate, onAssign, onDate, onRepeat, onEdit, extraMeta }: Props) {
  const assignee = members.find((m) => m.user_id === task.assignee_id)
  const note = task.note || periodNote || ''
  const rep = task.repeat ? repeatText(task.repeat) : ''
  // У повторяющейся задачи дата это начало повтора: показываем, какой повтор перед глазами.
  const dateText = !editable && !hideDate && task.date && !task.repeat ? fmtD(task.date) : ''
  const when = task.repeat && task.occurrence && editable ? `ближайший ${fmtD(task.occurrence)}` : ''
  const meta = [note, dateText, when, extraMeta].filter(Boolean).join(' · ')
  const showAssignBtn = !!(editable && canEdit && members.length > 1)
  const showDateBtn = !!(editable && canEdit && !task.repeat)
  const showRepBtn = !!(editable && (canEdit || task.repeat))
  const showEditBtn = !!(canEdit && onEdit)
  const hasAsgCol = showAssignBtn || !!assignee
  const hasActions = showDateBtn || showRepBtn || showEditBtn || hasAsgCol

  const [asgOpen, setAsgOpen] = useState(false)
  const [justDone, setJustDone] = useState(false)
  const prevDoneRef = useRef(task.done)

  useEffect(() => {
    const wasDone = prevDoneRef.current
    prevDoneRef.current = task.done
    if (!wasDone && task.done) {
      setJustDone(true)
      const timer = window.setTimeout(() => setJustDone(false), 680)
      return () => window.clearTimeout(timer)
    }
    if (!task.done) setJustDone(false)
  }, [task.done])
  const [popStyle, setPopStyle] = useState<CSSProperties>({})
  const asgBtnRef = useRef<HTMLButtonElement>(null)
  const asgPopRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    if (!asgOpen || !asgBtnRef.current) return
    const r = asgBtnRef.current.getBoundingClientRect()
    const estHeight = Math.min(260, 44 + (members.length + 1) * 38)
    const spaceBelow = window.innerHeight - r.bottom - 12
    const openUp = spaceBelow < estHeight && r.top > estHeight
    const right = Math.max(10, window.innerWidth - r.right)
    setPopStyle(
      openUp
        ? { right, bottom: window.innerHeight - r.top + 6 }
        : { right, top: r.bottom + 6 },
    )
  }, [asgOpen, members.length])

  useEffect(() => {
    if (!asgOpen) return
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node | null
      if (asgPopRef.current?.contains(target) || asgBtnRef.current?.contains(target)) return
      setAsgOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAsgOpen(false)
        asgBtnRef.current?.focus()
      }
    }
    const onScroll = (e: Event) => {
      if (asgPopRef.current?.contains(e.target as Node)) return
      setAsgOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', onScroll)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', onScroll)
    }
  }, [asgOpen])

  const pickAssignee = (userId: number | null) => {
    setAsgOpen(false)
    onAssign?.(userId)
  }

  const actsCls = [
    't-acts',
    editable && canEdit ? 'is-grid' : '',
    hasAsgCol ? 'has-asg' : '',
    task.repeat ? 'is-rep' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <li className={`task${task.done ? ' done' : ''}${justDone ? ' just-done' : ''}${canEdit ? '' : ' ro'}`}>
      <button className="chk" aria-pressed={task.done} aria-label={`Отметить выполненным: ${task.title}`} onClick={onToggle}>
        <Check />
      </button>
      <div className="t">
        <span className="title">{task.title}</span>
        {(meta || (rep && !editable)) && (
          <div className="meta">
            {rep && !editable && (
              <span className="rpt" title={`Повторяется: ${rep}`}>
                <IconRepeat />
                {rep}
              </span>
            )}
            {meta}
          </div>
        )}
      </div>
      {hasActions && (
        <div className={actsCls}>
          {showDateBtn && (
            <button
              className={task.date ? 'tdate has-val' : 'tdate'}
              onClick={onDate}
              aria-label={`Срок задачи: ${task.title}`}
              title={task.date ? `Срок: ${fmtD(task.date)}` : 'Назначить срок'}
            >
              <IconCalendar />
              {task.date && <span>{fmtD(task.date)}</span>}
            </button>
          )}
          {showRepBtn && (
            <button
              className={rep ? 'trep has-val' : 'trep'}
              onClick={canEdit ? onRepeat : undefined}
              disabled={!canEdit}
              aria-label={rep ? `Повтор: ${rep}, ${task.title}` : `Повторять задачу: ${task.title}`}
              title={rep ? `Повторяется: ${rep}` : 'Повторять задачу'}
            >
              <IconRepeat />
              {rep && <span>{rep}</span>}
            </button>
          )}
          {showEditBtn && (
            <button className="tedit" onClick={onEdit} aria-label={`Изменить задачу: ${task.title}`} title="Изменить задачу">
              <IconEdit />
            </button>
          )}
          {showAssignBtn ? (
            <button
              ref={asgBtnRef}
              type="button"
              className={`asg${assignee ? '' : ' none'}${asgOpen ? ' open' : ''}`}
              onClick={() => setAsgOpen((v) => !v)}
              aria-haspopup="listbox"
              aria-expanded={asgOpen}
              aria-label={`Назначить исполнителя: ${task.title}`}
              title={assignee ? `Исполнитель: ${assignee.display_name}` : 'Назначить исполнителя'}
            >
              {assignee ? <MemberAvatar m={assignee} size={26} /> : <IconUser />}
            </button>
          ) : (
            assignee && (
              <span className="asg ro-asg" title={`Исполнитель: ${assignee.display_name}`}>
                <MemberAvatar m={assignee} size={26} />
              </span>
            )
          )}
        </div>
      )}
      {asgOpen &&
        createPortal(
          <div
            ref={asgPopRef}
            className="asg-pop"
            style={popStyle}
            role="listbox"
            aria-label={`Исполнитель задачи: ${task.title}`}
          >
            <div className="asg-pop-head">Исполнитель</div>
            <button
              type="button"
              role="option"
              aria-selected={task.assignee_id === null}
              className={task.assignee_id === null ? 'asg-opt active' : 'asg-opt'}
              onClick={() => pickAssignee(null)}
            >
              <span className="asg-opt-empty" aria-hidden="true"><IconUser /></span>
              <span className="asg-opt-name">Не назначен</span>
              {task.assignee_id === null && <span className="asg-opt-chk" aria-hidden="true"><IconCheck /></span>}
            </button>
            {members.map((m) => {
              const selected = task.assignee_id === m.user_id
              return (
                <button
                  key={m.user_id}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  className={selected ? 'asg-opt active' : 'asg-opt'}
                  onClick={() => pickAssignee(m.user_id)}
                >
                  <span aria-hidden="true"><MemberAvatar m={m} size={24} /></span>
                  <span className="asg-opt-name">{m.display_name}</span>
                  {selected && <span className="asg-opt-chk" aria-hidden="true"><IconCheck /></span>}
                </button>
              )
            })}
          </div>,
          document.body,
        )}
    </li>
  )
}
