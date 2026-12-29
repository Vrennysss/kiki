import { useEffect, useMemo, useState } from 'react'
import { TransitionLink } from '../components/TransitionLink'

import { api, errText } from '../api/client'
import type { Birthday } from '../api/types'
import { BirthdayDialog } from '../components/BirthdayDialog'
import { ConfirmButton } from '../components/ConfirmButton'
import { IconBack, IconEdit, IconPlus } from '../components/Icons'
import { kDenied, kReact } from '../kiki/runtime'
import { ageText, isJubilee, nextBirthday } from '../lib/birthdays'
import { plural } from '../lib/dates'
import { useBirthdays } from '../store/birthdays'
import { useUi } from '../store/ui'

const MONTH_SHORT = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек']
const MONTH_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря']

function when(days: number): string {
  if (days === 0) return 'сегодня'
  if (days === 1) return 'завтра'
  return `через ${plural(days, 'день', 'дня', 'дней')}`
}

/** Список людей с днями рождения: ближайшие сверху, юбилеи подсвечены. */
export function Birthdays() {
  const { items, loaded, load, remove } = useBirthdays()
  const toast = useUi((s) => s.toast)
  const [dialog, setDialog] = useState<{ birthday: Birthday | null } | null>(null)
  const today = useMemo(() => new Date(), [])

  useEffect(() => {
    load().catch((e) => toast(errText(e)))
  }, [load, toast])

  const rows = useMemo(
    () => items.map((b) => ({ b, next: nextBirthday(b, today) })).sort((p, q) => p.next.days - q.next.days || p.b.name.localeCompare(q.b.name, 'ru')),
    [items, today],
  )

  async function del(b: Birthday) {
    try {
      await api.delete(`/birthdays/${b.id}/`)
      remove(b.id)
      kReact('deleted')
    } catch (e) {
      toast(errText(e))
      kDenied()
    }
  }

  return (
    <section>
      <TransitionLink to="/calendar" className="back" restoreScroll><IconBack />Календарь</TransitionLink>
      <div className="whead">
        <div>
          <h1>Дни рождения</h1>
          <p className="sub">{loaded ? `${plural(items.length, 'человек', 'человека', 'человек')} в списке. Видны только вам.` : ''}</p>
        </div>
        <div className="acts">
          <button className="btn" onClick={() => setDialog({ birthday: null })}>
            <IconPlus />
            <span className="lbl">Добавить</span>
          </button>
        </div>
      </div>

      <ul className="list bd-list">
        {rows.map(({ b, next }) => {
          const jubilee = isJubilee(next.age) && next.age !== null
          return (
            <li key={b.id} className={`row bd-row${jubilee ? ' jubilee' : ''}${next.days === 0 ? ' now' : ''}`}>
              <span className="bd-date" aria-hidden="true">
                <b>{b.day}</b>
                <small>{MONTH_SHORT[b.month - 1]}</small>
              </span>
              <div className="grow">
                {b.name}
                {jubilee && next.age !== null && <span className="bd-badge">Юбилей {next.age}</span>}
                <small>
                  {b.day} {MONTH_GEN[b.month - 1]}
                  {b.year !== null ? ` ${b.year}` : ''}
                  {next.age !== null ? ` · исполнится ${ageText(next.age)}` : ''}
                  {` · ${when(next.days)}`}
                  {b.note ? ` · ${b.note}` : ''}
                </small>
              </div>
              <button className="mini" onClick={() => setDialog({ birthday: b })} aria-label={`Изменить: ${b.name}`} title="Изменить">
                <span className="ib"><IconEdit /></span>
                <span className="lbl">Изменить</span>
              </button>
              <ConfirmButton onConfirm={() => del(b)} confirmLabel="Точно?">Удалить</ConfirmButton>
            </li>
          )
        })}
        {loaded && rows.length === 0 && <li className="empty">Пока никого. Добавьте первого, и дни рождения появятся в календаре.</li>}
      </ul>

      <BirthdayDialog open={dialog !== null} onClose={() => setDialog(null)} birthday={dialog?.birthday ?? null} />
    </section>
  )
}