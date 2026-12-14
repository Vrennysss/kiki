import { useId, useRef, useState } from 'react'
import type { ListMember, Task } from '../api/types'
import { doneLabel } from '../lib/doneFold'
import { useRevealOnOpen } from '../lib/reveal'
import { IconChevron } from './Icons'
import { TaskRow } from './TaskRow'

interface Props {
  listId: number
  color: string
  /** Выполненные в прошлые дни, уже по порядку (см. splitDone). */
  tasks: Task[]
  today: string
  members: ListMember[]
  canEdit: boolean
  onToggle: (t: Task) => void
  onEdit: (t: Task) => void
}

const storeKey = (listId: number) => `kiki-done-open-${listId}`

function readOpen(listId: number): boolean {
  try {
    return localStorage.getItem(storeKey(listId)) === '1'
  } catch {
    return false
  }
}

/** Свёрнутый блок «Выполненные» внизу списка. Раскрыт или нет, помним для каждого списка. */
export function DoneFold({ listId, color, tasks, today, members, canEdit, onToggle, onEdit }: Props) {
  const [open, setOpen] = useState(() => readOpen(listId))
  const bodyId = useId()
  const root = useRef<HTMLDivElement>(null)
  useRevealOnOpen(open, root)

  function flip() {
    const next = !open
    setOpen(next)
    try {
      if (next) localStorage.setItem(storeKey(listId), '1')
      else localStorage.removeItem(storeKey(listId))
    } catch {
      // Приватный режим без хранилища: просто не запоминаем.
    }
  }

  if (tasks.length === 0) return null
  return (
    <div ref={root} className={`group tint c-${color} dfold${open ? ' open' : ''}`}>
      <button className="dfold-h" aria-expanded={open} aria-controls={bodyId} onClick={flip}>
        <span className="dfold-c"><IconChevron /></span>
        Выполненные ({tasks.length})
      </button>
      {open && (
        <div className="dfold-grow">
        <ul id={bodyId} className="dfold-b">
          {tasks.map((t) => (
            <TaskRow
              key={t.id}
              task={t}
              members={members}
              canEdit={canEdit}
              hideDate
              extraMeta={doneLabel(t, today)}
              onToggle={() => onToggle(t)}
              onEdit={() => onEdit(t)}
            />
          ))}
        </ul>
        </div>
      )}
    </div>
  )
}
