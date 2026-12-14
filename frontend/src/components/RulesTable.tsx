import { useState, type KeyboardEvent } from 'react'
import type { Task } from '../api/types'
import { fmtD } from '../lib/dates'
import { dayLabel, nextOccurrence, ruleColor, ruleEnded, rulesOn, schedShort } from '../lib/regular'
import { ConfirmButton } from './ConfirmButton'
import { IconChevron, IconEdit, IconPlus, IconTrash } from './Icons'

const isDoneToday = (t: Task, today: string) => t.occurrence === today && t.done

/**
 * Таблица правил повтора: цвет, название целиком, расписание, ближайший повтор и действия.
 * Клик по строке подсвечивает дни правила в календаре; закончившиеся правила серые и внизу.
 * На узком экране расписание и ближайший повтор прячутся в раскрывающуюся строку.
 */
export function RulesTable({ tasks, today, canEdit, highlight, onHighlight, onEdit, onDelete, onAdd }: {
  tasks: Task[]
  today: string
  canEdit: boolean
  highlight: number | null
  onHighlight: (id: number | null) => void
  onEdit: (task: Task) => void
  onDelete: (task: Task) => void
  onAdd: () => void
}) {
  const [open, setOpen] = useState<ReadonlySet<number>>(new Set())
  const rules = tasks.filter((t) => t.repeat && t.date)
  const rows = [...rules].sort((a, b) => Number(ruleEnded(a, today)) - Number(ruleEnded(b, today)))
  const active = rules.filter((t) => !ruleEnded(t, today)).length
  const now = rulesOn(rules, today)
  const nowDone = now.filter((t) => isDoneToday(t, today)).length

  const pick = (id: number) => onHighlight(highlight === id ? null : id)
  const key = (e: KeyboardEvent, id: number) => {
    if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return
    e.preventDefault()
    pick(id)
  }
  const fold = (id: number) => setOpen((s) => {
    const n = new Set(s)
    if (!n.delete(id)) n.add(id)
    return n
  })
  const when = (iso: string | null, t: Task) => (iso ? dayLabel(iso, today).toLowerCase() : `закончилось ${fmtD(t.repeat!.until!)}`)

  return (
    <section className="rt-card glass" aria-label="Правила повтора">
      <div className="rt-head">
        <h2>Правила повтора</h2>
        {rules.length > 0 && <span className="rt-sum">{active} активных · сегодня {nowDone}/{now.length}</span>}
        {canEdit && rules.length > 0 && (
          <button className="btn rt-add" onClick={onAdd}><IconPlus />Правило</button>
        )}
      </div>

      {rules.length === 0 ? (
        <div className="rt-empty">
          <b>Правил пока нет</b>
          <span>Добавьте первое — например, «Полить цветы каждые 3 дня». Календарь сам покажет, когда что повторяется.</span>
          {canEdit && <button className="btn" onClick={onAdd}><IconPlus />Добавить правило</button>}
        </div>
      ) : (
        <table className="rt">
          <thead>
            <tr>
              <th>Правило</th>
              <th className="rt-wide">Расписание</th>
              <th className="rt-wide">След.</th>
              <th className="rt-act"><span className="rt-sr">Действия</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((t) => {
              const ended = ruleEnded(t, today)
              const next = ended ? null : nextOccurrence(t, today)
              const sched = schedShort(t.repeat!)
              const isOpen = open.has(t.id)
              return [
                <tr
                  key={t.id}
                  className={`rt-row c-${ruleColor(t.id)}${highlight === t.id ? ' on' : ''}${ended ? ' ended' : ''}`}
                  tabIndex={0}
                  aria-selected={highlight === t.id}
                  title="Показать дни в календаре"
                  onClick={() => pick(t.id)}
                  onKeyDown={(e) => key(e, t.id)}
                >
                  <td>
                    <div className="rt-name">
                      <i className="rc-dot" />
                      <span className="nm">
                        {t.title}
                        {ended && <span className="rt-tag">закончилось</span>}
                      </span>
                    </div>
                  </td>
                  <td className="rt-wide rt-sched">
                    {sched}
                    {t.repeat!.until && !ended && <span className="rt-tag">до {fmtD(t.repeat!.until)}</span>}
                  </td>
                  <td className={`rt-wide rt-next${next === today ? ' now' : ''}`}>{when(next, t)}</td>
                  <td className="rt-act" onClick={(e) => e.stopPropagation()}>
                    <button className="rt-ib rt-fold" aria-expanded={isOpen} aria-label={isOpen ? 'Свернуть' : 'Подробнее'} onClick={() => fold(t.id)}><IconChevron /></button>
                    {canEdit && (
                      <>
                        <button className="rt-ib" aria-label={`Изменить: ${t.title}`} title="Изменить" onClick={() => onEdit(t)}><IconEdit /></button>
                        <ConfirmButton className="rt-ib rt-del" confirmLabel="Точно удалить?" onConfirm={() => onDelete(t)}>
                          <IconTrash />
                          <span className="rt-sr">Удалить: {t.title}</span>
                        </ConfirmButton>
                      </>
                    )}
                  </td>
                </tr>,
                isOpen && (
                  <tr key={`${t.id}-more`} className={`rt-more c-${ruleColor(t.id)}${ended ? ' ended' : ''}`}>
                    <td colSpan={4}>
                      <div className="rt-more-in">
                        <span>{sched}{t.repeat!.until && !ended ? ` · до ${fmtD(t.repeat!.until)}` : ''}</span>
                        <span>Следующий: <b>{when(next, t)}</b></span>
                      </div>
                    </td>
                  </tr>
                ),
              ]
            })}
          </tbody>
        </table>
      )}
    </section>
  )
}
