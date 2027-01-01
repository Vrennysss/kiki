import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { api, errText } from '../api/client'
import type { TaskList } from '../api/types'
import { AppearanceDialog } from '../components/AppearanceDialog'
import { IconCheck, IconCross, IconPlus } from '../components/Icons'
import { ListFormDialog } from '../components/ListFormDialog'
import { ListTile } from '../components/ListTile'
import { RegularCard } from '../components/RegularUpcoming'
import { Seg } from '../components/controls'
import { kDenied, kReact } from '../kiki/runtime'
import { useLists } from '../store/lists'
import { useUi } from '../store/ui'
import { useViewNav } from '../lib/useViewNav'

type Tab = 'all' | 'mine' | 'shared' | 'archived'
const isShared = (l: TaskList) => l.members.length > 1
const inTab = (l: TaskList, t: Tab) =>
  t === 'archived' ? !!l.archived : !l.archived && (t === 'all' || (t === 'mine' ? !isShared(l) : isShared(l)))
const LEAVE_MS = 170
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

export function Lists() {
  const { lists, loaded, upsert, remove, load } = useLists()
  const toast = useUi((s) => s.toast)
  const [tab, setTab] = useState<Tab>('all')
  // Фильтр переключается в два шага: лишние плитки тают, потом остальные плавно переезжают на новые места.
  const [view, setView] = useState<Tab>('all')
  const grid = useRef<HTMLDivElement>(null)
  const spots = useRef(new Map<string, { x: number; y: number }>())
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const [creating, setCreating] = useState(false)
  const [styling, setStyling] = useState<TaskList | null>(null)
  const nav = useViewNav()
  const announced = useRef(false)

  useEffect(() => {
    // счётчики задач могли измениться на других экранах
    void load()
  }, [load])

  const invites = lists.filter((l) => l.my_status === 'pending')
  const mine = lists.filter((l) => l.my_status === 'ok' && !l.is_regular)
  const archivedCount = mine.filter((l) => l.archived).length
  const shown = mine.filter((l) => inTab(l, view))

  const changeTab = useCallback((t: Tab) => {
    setTab(t)
    clearTimeout(timer.current)
    if (reducedMotion()) return setView(t)
    timer.current = setTimeout(() => setView(t), LEAVE_MS)
  }, [])
  useEffect(() => () => clearTimeout(timer.current), [])

  // FLIP: запоминаем, где плитка стояла, и после перестановки отъезжаем от старого места к новому.
  useLayoutEffect(() => {
    const el = grid.current
    if (!el) return
    const next = new Map<string, { x: number; y: number }>()
    el.querySelectorAll<HTMLElement>('[data-tid]').forEach((n) => {
      const at = { x: n.offsetLeft, y: n.offsetTop }
      next.set(n.dataset.tid!, at)
      const was = spots.current.get(n.dataset.tid!)
      if (was && (was.x !== at.x || was.y !== at.y) && typeof n.animate === 'function' && !reducedMotion()) {
        n.animate([{ transform: `translate(${was.x - at.x}px, ${was.y - at.y}px)` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(0.34, 1.2, 0.64, 1)' })
      }
    })
    spots.current = next
  })

  useEffect(() => {
    if (invites.length > 0 && !announced.current) {
      announced.current = true
      const t = setTimeout(() => kReact('invite'), 350)
      return () => clearTimeout(t)
    }
  }, [invites.length])

  /** Список «Регулярные» заводится при первом открытии. */
  async function openRegular() {
    try {
      const { data } = await api.get<TaskList>('/lists/regular/')
      upsert(data)
      nav(`/lists/${data.id}`)
    } catch (e) {
      toast(errText(e))
      kDenied()
    }
  }

  async function respond(l: TaskList, accept: boolean) {
    try {
      const { data } = await api.post<TaskList | undefined>(`/lists/${l.id}/respond/`, { accept })
      if (accept && data) {
        upsert(data)
        kReact('cheer')
        toast(`Список «${l.name}» теперь у вас`)
      } else {
        remove(l.id)
        kReact('shy')
        toast('Приглашение отклонено')
      }
    } catch (e) {
      toast(errText(e))
      kDenied()
    }
  }

  return (
    <section>
      <h1>Списки задач</h1>

      {invites.map((l) => {
        const owner = l.members.find((m) => m.user_id === l.owner_id)
        return (
          <div key={l.id} className={`inv tint c-${l.color}`}>
            <div>
              <b>{owner?.display_name ?? 'Кто-то'} зовёт вас в список «{l.name}»</b>
              <br />
              <span className="inv-sub">
                Вы {l.my_role === 'edit' ? 'сможете менять задачи' : 'сможете смотреть задачи'}. Пока вы не согласитесь, список для вас закрыт.
              </span>
            </div>
            <div className="bt">
              <button className="mini go" onClick={() => respond(l, true)} aria-label="Принять"><span className="ib"><IconCheck /></span><span className="lbl">Принять</span></button>
              <button className="mini" onClick={() => respond(l, false)} aria-label="Отклонить"><span className="ib"><IconCross /></span><span className="lbl">Отклонить</span></button>
            </div>
          </div>
        )
      })}

      <div className="lists-bar">
        <Seg
          value={tab}
          options={[
            ['all', 'Все'],
            ['mine', 'Личные'],
            ['shared', 'Общие'],
            ['archived', archivedCount > 0 ? `Архив (${archivedCount})` : 'Архив'],
          ] as const}
          onChange={changeTab}
          label="Фильтр"
        />
        {loaded && (
          <button
            type="button"
            className="btn lists-add-btn"
            onClick={() => setCreating(true)}
            aria-label="Новый список"
            title="Новый список"
          >
            <IconPlus />
          </button>
        )}
      </div>

      {view !== 'archived' && <RegularCard onOpen={openRegular} />}

      <div className="tiles" ref={grid}>
        {shown.map((l, i) => (
          <ListTile key={l.id} list={l} index={i} leaving={!inTab(l, tab)} onEdit={l.is_owner ? () => setStyling(l) : undefined} />
        ))}

      </div>
      {loaded && shown.length === 0 && view !== 'all' && tab === view && (
        <p className="empty">{view === 'archived' ? 'В архиве пока пусто.' : 'Здесь пока ничего нет.'}</p>
      )}

      <AppearanceDialog open={styling !== null} onClose={() => setStyling(null)} list={styling} />
      <ListFormDialog open={creating} onClose={() => setCreating(false)} mode="create" onDone={() => kReact('cheer')} />
    </section>
  )
}
