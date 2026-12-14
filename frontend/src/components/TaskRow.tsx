import type { ListMember, Task } from '../api/types'
import { fmtD } from '../lib/dates'
import { repeatText } from '../lib/repeat'
import { IconCalendar, IconEdit, IconRepeat } from './Icons'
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
  onAssign?: () => void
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

  return (
    <li className={`task${task.done ? ' done' : ''}${canEdit ? '' : ' ro'}`}>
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
      {editable && (canEdit || task.repeat) && (
        <button className="trep" onClick={canEdit ? onRepeat : undefined} disabled={!canEdit} aria-label={rep ? `Повтор: ${rep}, ${task.title}` : `Повторять задачу: ${task.title}`} title={rep ? `Повторяется: ${rep}` : 'Повторять задачу'}>
          <IconRepeat />
          {rep && <span>{rep}</span>}
        </button>
      )}
      {editable && canEdit && !task.repeat && (
        <button className="tdate" onClick={onDate} aria-label={`Срок задачи: ${task.title}`} title="Срок задачи">
          <IconCalendar />
          {task.date ? fmtD(task.date) : ''}
        </button>
      )}
      {canEdit && onEdit && (
        <button className="tedit" onClick={onEdit} aria-label={`Изменить задачу: ${task.title}`} title="Изменить задачу">
          <IconEdit />
        </button>
      )}
      {editable && canEdit && members.length > 1 ? (
        <button className={`asg${assignee ? '' : ' none'}`} onClick={onAssign} aria-label={`Назначить исполнителя: ${task.title}`} title="Назначить исполнителя">
          {assignee && <MemberAvatar m={assignee} size={30} />}
        </button>
      ) : (
        assignee && <MemberAvatar m={assignee} size={30} />
      )}
    </li>
  )
}

