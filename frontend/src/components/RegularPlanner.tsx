import { useState } from 'react'
import type { Task } from '../api/types'
import { RegularCalendar } from './RegularCalendar'
import { RulesTable } from './RulesTable'

/** Страница «Регулярные»: месяц слева, таблица правил справа (на узком экране — друг под другом). Подсветка и скрытые правила общие. */
export function RegularPlanner({ tasks, today, canEdit, onToggle, onEdit, onDelete, onAdd }: {
  tasks: Task[]
  today: string
  canEdit: boolean
  onToggle: (task: Task) => void
  onEdit: (task: Task) => void
  onDelete: (task: Task) => void
  onAdd: () => void
}) {
  const [hidden, setHidden] = useState<ReadonlySet<number>>(new Set())
  const [picked, setPicked] = useState<number | null>(null)
  // Удалённое правило само снимает подсветку
  const highlight = tasks.some((t) => t.id === picked) ? picked : null

  function hide(id: number) {
    setHidden((s) => {
      const n = new Set(s)
      if (!n.delete(id)) n.add(id)
      return n
    })
    if (id === highlight) setPicked(null)
  }
  function pick(id: number | null) {
    setPicked(id)
    // Подсвеченное правило должно быть видно в календаре
    if (id !== null) setHidden((s) => (s.has(id) ? new Set([...s].filter((x) => x !== id)) : s))
  }

  return (
    <div className="rp">
      <RegularCalendar tasks={tasks} today={today} canEdit={canEdit} onToggle={onToggle} hidden={hidden} onHide={hide} highlight={highlight} onHighlight={pick} />
      <RulesTable tasks={tasks} today={today} canEdit={canEdit} highlight={highlight} onHighlight={pick} onEdit={onEdit} onDelete={onDelete} onAdd={onAdd} />
    </div>
  )
}
