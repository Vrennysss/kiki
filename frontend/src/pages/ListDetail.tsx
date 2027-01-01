import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { Mark } from '../components/Mark'
import { Navigate, useParams } from 'react-router-dom'
import { getPageCache, setPageCache } from '../lib/pageCache'
import { useViewNav } from '../lib/useViewNav'
import axios from 'axios'
import { api, errText } from '../api/client'
import type { ListRole, Sched, Task, TaskList } from '../api/types'
import { COVERS, coverSrc } from '../lib/appearance'
import type { Repeat } from '../lib/repeat'
import { ConfirmButton } from '../components/ConfirmButton'
import { DoneFold } from '../components/DoneFold'
import {
  IconArchive,
  IconBack,
  IconCalendar,
  IconCheck,
  IconCross,
  IconEdit,
  IconEye,
  IconImage,
  IconLock,
  IconPlus,
  IconRestore,
  IconShare,
  IconTrash,
  IconUsers,
} from '../components/Icons'
import { AppearanceDialog } from '../components/AppearanceDialog'
import { ListFormDialog } from '../components/ListFormDialog'
import { MemberAvatar } from '../components/Person'
import { RegularPlanner } from '../components/RegularPlanner'
import { RepeatDialog } from '../components/RepeatDialog'
import { SchedDialog } from '../components/SchedDialog'
import { TaskEditDialog } from '../components/TaskEditDialog'
import { TaskRow } from '../components/TaskRow'
import { TransitionLink } from '../components/TransitionLink'
import type { taskPatchBody } from '../lib/taskEdit'
import { kDenied, kReact } from '../kiki/runtime'
import { fmtD, inSched, isoLocal, schedText } from '../lib/dates'
import { doneLabel, splitDone } from '../lib/doneFold'
import { useAuth } from '../store/auth'
import { useLists } from '../store/lists'
import { useUi } from '../store/ui'
import { useToday } from './Today'

type ListFilter = 'all' | 'active' | 'done'

const LED_PALETTE = ['var(--mint)', 'var(--mint)', 'var(--sky)', 'var(--bg-o1, var(--lilac))']

export function ListDetail() {
  const id = Number(useParams().id)
  const nav = useViewNav()
  const me = useAuth((s) => s.user)!
  const toast = useUi((s) => s.toast)
  const upsert = useLists((s) => s.upsert)
  const removeList = useLists((s) => s.remove)
  const stored = useLists((s) => s.lists.find((l) => l.id === id))
  const [missing, setMissing] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [adding, setAdding] = useState(false)
  const addingRef = useRef(false)
  const assigning = useRef(new Set<number>())
  const cachedTasks = getPageCache<Task[]>(`list:${id}:tasks`)
  const [tasks, setTasks] = useState<Task[]>(() => cachedTasks ?? [])
  const [loaded, setLoaded] = useState(() => cachedTasks !== undefined)
  const [title, setTitle] = useState('')
  const [filter, setFilter] = useState<ListFilter>('all')
  const [ledAnim, setLedAnim] = useState<{ from: number; to: number; full: boolean; dir: 'up' | 'down' | null; seq: number }>({
    from: 0,
    to: 0,
    full: false,
    dir: null,
    seq: 0,
  })
  const prevProgRef = useRef<{ listId: number; loaded: boolean; lit: number; pct: number }>({
    listId: id,
    loaded: false,
    lit: 0,
    pct: 0,
  })
  const [dialog, setDialog] = useState<'sched' | 'invite' | 'edit' | 'look' | null>(null)
  const [dateTask, setDateTask] = useState<Task | null>(null)
  const [repeatTask, setRepeatTask] = useState<Task | null>(null)
  const [editTask, setEditTask] = useState<Task | null>(null)
  const [creatingRegular, setCreatingRegular] = useState(false)
  const announcedEmpty = useRef(false)
  // Сменилась дата: вчерашние выполненные сами уходят в блок «Выполненные».
  const today = useToday()

  const list = stored
  const canEdit = list?.my_status === 'ok' && list.my_role === 'edit'
  const regular = !!list?.is_regular
  const members = useMemo(() => list?.members ?? [], [list])
  const accepted = members.filter((m) => m.status === 'ok')

  const load = useCallback(async () => {
    try {
      const { data } = await api.get<TaskList>(`/lists/${id}/`)
      upsert(data)
      if (data.my_status === 'ok') {
        const res = await api.get<Task[]>(`/lists/${id}/tasks/`, { params: { date: isoLocal() } })
        setPageCache(`list:${id}:tasks`, res.data)
        setTasks(res.data)
      }
      setLoadError('')
      setLoaded(true)
    } catch (e) {
      // Списка нет или доступ закрыт: уходим к спискам. Сбой сети или сервера: остаёмся и даём повторить.
      const code = axios.isAxiosError(e) ? e.response?.status : undefined
      if (code === 404 || code === 403) setMissing(true)
      else setLoadError(errText(e))
    }
  }, [id, upsert])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    setFilter('all')
    prevProgRef.current = { listId: id, loaded: false, lit: 0, pct: 0 }
    setLedAnim({ from: 0, to: 0, full: false, dir: null, seq: 0 })
  }, [id])

  useEffect(() => {
    const plain = tasks.filter((t) => !t.repeat)
    const doneCnt = plain.filter((t) => t.done).length
    const curPct = plain.length > 0 ? Math.round((doneCnt / plain.length) * 100) : 0
    const curLit = Math.round((curPct / 100) * 20)
    const prev = prevProgRef.current
    if (!loaded) {
      prevProgRef.current = { listId: id, loaded: false, lit: curLit, pct: curPct }
      return
    }
    if (!prev.loaded || prev.listId !== id) {
      prevProgRef.current = { listId: id, loaded: true, lit: curLit, pct: curPct }
      return
    }
    if (curPct !== prev.pct || curLit !== prev.lit) {
      const dir = curPct >= prev.pct ? 'up' : 'down'
      const full = dir === 'up' && curLit === 20 && prev.lit < 20
      setLedAnim((a) => ({ from: prev.lit, to: curLit, full, dir, seq: a.seq + 1 }))
      prevProgRef.current = { listId: id, loaded: true, lit: curLit, pct: curPct }
      const timer = window.setTimeout(() => {
        setLedAnim((a) => ({ ...a, dir: null, full: false }))
      }, full ? 900 : 620)
      return () => window.clearTimeout(timer)
    }
  }, [tasks, loaded, id])

  useEffect(() => {
    if (loaded && list?.my_status === 'ok' && tasks.length === 0 && !announcedEmpty.current) {
      announcedEmpty.current = true
      kReact('empty')
    }
  }, [loaded, list?.my_status, tasks.length])

  /** Счётчики плитки в списке списков обновляются вместе с задачами. */
  useEffect(() => {
    if (!loaded) return
    const cur = useLists.getState().lists.find((l) => l.id === id)
    if (!cur) return
    // В счётчики плитки повторяющиеся задачи не входят: у них нет «выполнено» на весь список.
    const plain = tasks.filter((t) => !t.repeat)
    const counts = { total: plain.length, done: plain.filter((t) => t.done).length, repeating: tasks.length - plain.length }
    if (cur.total !== counts.total || cur.done !== counts.done || cur.repeating !== counts.repeating) upsert({ ...cur, ...counts })
  }, [tasks, loaded, id, upsert])

  /** Правки задач идут через функциональные обновления: ответ, пришедший позже, не затирает соседнюю правку. */
  const patchTask = (taskId: number, fn: (t: Task) => Task) => setTasks((prev) => prev.map((t) => (t.id === taskId ? fn(t) : t)))
  const putTask = (next: Task) => patchTask(next.id, () => next)

  async function guard<T>(action: () => Promise<T>): Promise<T | undefined> {
    try {
      return await action()
    } catch (e) {
      toast(errText(e))
      kDenied()
      return undefined
    }
  }

  async function toggle(task: Task) {
    if (!canEdit) {
      toast('В этом списке вы можете только смотреть')
      kDenied()
      return
    }
    const done = !task.done
    const doneAt = task.done_at
    patchTask(task.id, (t) => ({ ...t, done, done_at: task.repeat ? t.done_at : done ? new Date().toISOString() : null }))
    const res = await guard(() =>
      api.patch<Task>(`/tasks/${task.id}/`, { done, ...(task.repeat ? { occurrence: task.occurrence } : {}) }, { params: { date: isoLocal() } }),
    )
    // Откат только этой отметки, если её не успели переключить снова.
    if (!res) return patchTask(task.id, (t) => (t.done === done ? { ...t, done: !done, done_at: doneAt } : t))
    if (!task.repeat) patchTask(task.id, (t) => (t.done === done ? { ...t, done_at: res.data.done_at } : t))
    if (done) kReact('done')
  }

  async function add(e: FormEvent) {
    e.preventDefault()
    const text = title.trim()
    if (!text || addingRef.current) return
    addingRef.current = true
    setAdding(true)
    try {
      const res = await guard(() => api.post<Task>(`/lists/${id}/tasks/`, { title: text }))
      if (res) {
        setTasks((prev) => [...prev, res.data])
        setTitle('')
        if (filter === 'done') setFilter('all')
      }
    } finally {
      addingRef.current = false
      setAdding(false)
    }
  }

  async function assign(task: Task, next: number | null) {
    if (task.assignee_id === next || assigning.current.has(task.id)) return
    assigning.current.add(task.id)
    const prev = task.assignee_id
    patchTask(task.id, (t) => ({ ...t, assignee_id: next }))
    try {
      const res = await guard(() => api.patch<Task>(`/tasks/${task.id}/`, { assignee_id: next }))
      if (res) putTask(res.data)
      else patchTask(task.id, (t) => (t.assignee_id === next ? { ...t, assignee_id: prev } : t))
    } finally {
      assigning.current.delete(task.id)
    }
  }

  async function saveTaskDate(task: Task, s: Sched) {
    const res = await guard(() => api.patch<Task>(`/tasks/${task.id}/`, { date: s.type === 'none' ? null : s.from }))
    if (!res) return false
    putTask(res.data)
    toast(s.type === 'none' ? 'Срок снят' : 'Срок сохранён')
    kReact('nod')
    return true
  }

  async function saveRepeat(task: Task, rule: Repeat | null, start: string) {
    const body = rule ? { repeat: rule, date: start } : { repeat: null }
    const res = await guard(() => api.patch<Task>(`/tasks/${task.id}/`, body, { params: { date: isoLocal() } }))
    if (!res) return false
    putTask(res.data)
    if (rule) toast('Повтор сохранён')
    else if (task.repeat) toast('Повтор снят')
    kReact('nod')
    return true
  }

  async function saveEdit(task: Task, body: ReturnType<typeof taskPatchBody>) {
    const res = await guard(() => api.patch<Task>(`/tasks/${task.id}/`, body, { params: { date: isoLocal() } }))
    if (!res) return false
    putTask(res.data)
    toast('Задача сохранена')
    kReact('nod')
    return true
  }

  async function deleteTask(task: Task) {
    const res = await guard(() => api.delete(`/tasks/${task.id}/`))
    if (res === undefined) return false
    setTasks((prev) => prev.filter((t) => t.id !== task.id))
    toast('Задача удалена')
    kReact('deleted')
    return true
  }

  async function createRegular(body: ReturnType<typeof taskPatchBody>) {
    const res = await guard(() => api.post<Task>(`/lists/${id}/tasks/`, body, { params: { date: isoLocal() } }))
    if (!res) return false
    setTasks((prev) => [...prev, res.data])
    toast('Регулярная задача добавлена')
    kReact('cheer')
    return true
  }

  async function saveSched(s: Sched) {
    const res = await guard(() => api.patch<TaskList>(`/lists/${id}/`, { sched: { type: s.type, from: s.from, to: s.to } }))
    if (!res) return false
    upsert(res.data)
    toast(s.type === 'none' ? 'Срок снят' : 'Срок сохранён')
    kReact('nod')
    return true
  }

  async function setRole(userId: number, role: ListRole) {
    const res = await guard(() => api.patch<TaskList>(`/lists/${id}/members/${userId}/`, { role }))
    if (res) {
      upsert(res.data)
      kReact('nod')
    }
  }

  async function kick(userId: number, self = false) {
    const ok = await guard(() => api.delete(`/lists/${id}/members/${userId}/`))
    if (ok === undefined) return
    if (self) {
      removeList(id)
      kReact('deleted')
      toast(`Вы вышли из списка «${list?.name}»`)
      nav('/lists', { replace: true })
    } else {
      toast('Участник убран')
      kReact('deleted')
      await load()
    }
  }

  async function respond(accept: boolean) {
    const res = await guard(() => api.post<TaskList | undefined>(`/lists/${id}/respond/`, { accept }))
    if (res === undefined) return
    if (accept && res.data) {
      upsert(res.data)
      kReact('cheer')
      await load()
    } else {
      removeList(id)
      kReact('shy')
      nav('/lists', { replace: true })
    }
  }

  async function toggleArchive() {
    if (!list || regular) return
    const next = !list.archived
    const res = await guard(() => api.post<TaskList>(`/lists/${id}/archive/`, { archived: next }))
    if (res) {
      upsert(res.data)
      toast(res.data.archived ? 'Список убран в архив' : 'Список возвращён из архива')
      kReact('nod')
    }
  }

  async function remove() {
    const ok = await guard(() => api.delete(`/lists/${id}/`))
    if (ok === undefined) return
    removeList(id)
    kReact('deleted')
    toast('Список удалён')
    nav('/lists', { replace: true })
  }

  if (missing || Number.isNaN(id)) return <Navigate to="/lists" replace />

  const retry = () => {
    setLoadError('')
    void load()
  }
  const failed = loadError ? (
    <div className="panel" role="alert">
      <h2>Не удалось загрузить список</h2>
      <p className="sub">{loadError}</p>
      <div className="fbtns"><button className="btn" onClick={retry}>Повторить</button></div>
    </div>
  ) : null

  if (!list) {
    return failed ? (
      <section>
        <TransitionLink to="/lists" className="back" restoreScroll><IconBack />Все списки</TransitionLink>
        {failed}
      </section>
    ) : null
  }

  const owner = members.find((m) => m.user_id === list.owner_id)
  const shared = members.length > 1
  const sched = schedText(list.sched)
  const { active, folded } = splitDone(tasks, today)
  const plainTasks = tasks.filter((t) => !t.repeat)
  const repeating = tasks.length - plainTasks.length
  const done = plainTasks.filter((t) => t.done).length
  const openTasks = tasks.filter((t) => !t.done)
  const doneTasksAll = tasks.filter((t) => t.done)
  const pct = plainTasks.length > 0 ? Math.round((done / plainTasks.length) * 100) : 0
  const lit = Math.round((pct / 100) * 20)

  if (list.my_status === 'pending') {
    return (
      <section>
        <TransitionLink to="/lists" className="back" restoreScroll><IconBack />Все списки</TransitionLink>
        <h1><Mark name={list.icon} color={list.color} className="mrk-h" />{list.name}</h1>
        <div className={`inv tint c-${list.color}`}>
          <div>
            <b>{owner?.display_name} зовёт вас в этот список</b>
            <br />
            <span className="inv-sub">Пока вы не согласитесь, список для вас закрыт.</span>
          </div>
          <div className="bt">
            <button className="mini go" onClick={() => respond(true)} aria-label="Принять"><span className="ib"><IconCheck /></span><span className="lbl">Принять</span></button>
            <button className="mini" onClick={() => respond(false)} aria-label="Отклонить"><span className="ib"><IconCross /></span><span className="lbl">Отклонить</span></button>
          </div>
        </div>
      </section>
    )
  }

  const dialogs = (
    <>
      <SchedDialog
        open={dialog === 'sched'}
        onClose={() => setDialog(null)}
        title={`Срок списка «${list.name}»`}
        subtitle="Выберите дату или период, на который список намечен."
        allowPeriod
        initial={list.sched}
        onSave={saveSched}
      />
      <SchedDialog
        open={dateTask !== null}
        onClose={() => setDateTask(null)}
        title="Срок задачи"
        subtitle={dateTask?.title}
        allowPeriod={false}
        initial={dateTask?.date ? { type: 'date', from: dateTask.date, to: null } : { type: 'none', from: null, to: null }}
        onSave={(s) => (dateTask ? saveTaskDate(dateTask, s) : undefined)}
      />
      <RepeatDialog
        open={repeatTask !== null}
        onClose={() => setRepeatTask(null)}
        task={repeatTask}
        onSave={(rule, start) => (repeatTask ? saveRepeat(repeatTask, rule, start) : undefined)}
      />
      <TaskEditDialog
        open={creatingRegular}
        onClose={() => setCreatingRegular(false)}
        task={null}
        requireRepeat
        heading="Новая регулярная задача"
        members={[]}
        onSave={createRegular}
      />
      <TaskEditDialog
        open={editTask !== null}
        onClose={() => setEditTask(null)}
        task={editTask}
        members={accepted}
        onSave={(body) => (editTask ? saveEdit(editTask, body) : undefined)}
        onDelete={canEdit ? () => (editTask ? deleteTask(editTask) : undefined) : undefined}
      />
      <ListFormDialog open={dialog === 'invite'} onClose={() => setDialog(null)} mode="invite" list={list} />
      <ListFormDialog open={dialog === 'edit'} onClose={() => setDialog(null)} mode="edit" list={list} />
      <AppearanceDialog open={dialog === 'look'} onClose={() => setDialog(null)} list={list} />
    </>
  )

  if (regular) {
    return (
      <section>
        <TransitionLink to="/lists" className="back" restoreScroll><IconBack />Все списки</TransitionLink>
        <div className="whead">
          <div>
            <h1><Mark name={list.icon} color={list.color} className="mrk-h" />{list.name}</h1>
            <p className="sub">Здесь задачи, которые повторяются: по дням недели, числам месяца или через N дней. Они сами появляются на «Сегодня» и в календаре.</p>
            <p className="prog">{loaded ? [plainTasks.length > 0 || repeating === 0 ? `${done} из ${plainTasks.length} выполнено` : '', repeating > 0 ? `повторяющихся: ${repeating}` : ''].filter(Boolean).join(', ') : ''}</p>
          </div>
        </div>
        {failed}
        {loaded && (
          <RegularPlanner
            tasks={tasks.filter((t) => t.repeat)}
            today={today}
            canEdit={!!canEdit}
            onToggle={toggle}
            onEdit={setEditTask}
            onDelete={(t) => void deleteTask(t)}
            onAdd={() => setCreatingRegular(true)}
          />
        )}
        {!(loadError && !loaded) && plainTasks.length > 0 && (
          <div className={`group tint c-${list.color}`}>
            <ul>
              {active.filter((t) => !t.repeat).map((t) => (
                <TaskRow
                  key={t.id}
                  task={t}
                  members={accepted}
                  canEdit={!!canEdit}
                  editable
                  onToggle={() => toggle(t)}
                  onAssign={(userId) => void assign(t, userId)}
                  onDate={() => setDateTask(t)}
                  onRepeat={() => setRepeatTask(t)}
                  onEdit={() => setEditTask(t)}
                />
              ))}
            </ul>
          </div>
        )}
        {!(loadError && !loaded) && (
          <DoneFold key={id} listId={id} color={list.color} tasks={folded} today={today} members={accepted} canEdit={!!canEdit} onToggle={toggle} onEdit={setEditTask} />
        )}
        {dialogs}
      </section>
    )
  }

  const cover = list.cover
  const coverLabel = cover
    ? cover.kind === 'preset'
      ? (COVERS[cover.preset]?.[0] ?? 'Созвездие')
      : 'Обложка'
    : shared
      ? 'Общий список'
      : 'Личный список'

  const filterTitle =
    filter === 'all'
      ? `Все задачи (${tasks.length})`
      : filter === 'active'
        ? `Активные (${openTasks.length})`
        : `Выполненные (${doneTasksAll.length})`

  const progressText = loaded
    ? [
        plainTasks.length > 0 || repeating === 0 ? `${done} из ${plainTasks.length} выполнено` : '',
        repeating > 0 ? `повторяющихся: ${repeating}` : '',
      ]
        .filter(Boolean)
        .join(', ')
    : ''

  const renderTaskRow = (t: Task, isDoneTab = false) => (
    <TaskRow
      key={t.id}
      task={t}
      members={accepted}
      canEdit={!!canEdit}
      editable={!isDoneTab}
      hideDate={isDoneTab}
      extraMeta={isDoneTab ? doneLabel(t, today) : undefined}
      periodNote={!isDoneTab && list.sched.type === 'period' && !t.date && inSched(list.sched, today) ? `до ${fmtD(list.sched.to!)}` : undefined}
      onToggle={() => toggle(t)}
      onAssign={(userId) => void assign(t, userId)}
      onDate={() => setDateTask(t)}
      onRepeat={() => setRepeatTask(t)}
      onEdit={() => setEditTask(t)}
    />
  )

  return (
    <section className={`ld-console c-${list.color}`}>
      <div className="ld-top">
        <TransitionLink to="/lists" className="back ld-back" restoreScroll><IconBack />Все списки</TransitionLink>
        <span className="ld-hud-mode">
          <span>РЕЖИМ //</span>
          <strong>{filterTitle}</strong>
        </span>
      </div>

      {failed}

      <div className="ld-grid">
        {/* Левая колонка: карточка-паспорт списка */}
        <aside className="ld-passport" aria-label="Паспорт списка">
          <div className={cover ? 'ld-hero has-cover' : 'ld-hero'}>
            {cover && (
              <img
                className="ld-hero-img"
                src={coverSrc(cover)}
                alt=""
                draggable={false}
                style={{ objectPosition: `${cover.x}% ${cover.y}%`, transform: `scale(${cover.zoom})`, transformOrigin: `${cover.x}% ${cover.y}%` }}
              />
            )}
            <div className="ld-hero-scrim" aria-hidden="true" />
            <div className="ld-hero-in">
              <div className="ld-hud-tag">
                <i className="ld-hud-dot" aria-hidden="true" />
                <span>{coverLabel}</span>
              </div>
              <h1 className="ld-title">
                <Mark name={list.icon} color={list.color} className="mrk-h" />
                <span>{list.name}</span>
              </h1>
              <div className="ld-hero-meta">
                <span>{shared ? <IconUsers /> : <IconLock />}{shared ? 'Общий' : 'Личный'}</span>
                <span>{list.is_owner ? 'Вы владелец' : canEdit ? 'Вы можете менять' : 'Только просмотр'}</span>
                {list.archived && <span><IconArchive />В архиве</span>}
                {sched && <span><IconCalendar />{sched}</span>}
              </div>
            </div>
          </div>

          <div className="ld-pbody">
            <div className="ld-prog-block">
              <div className="ld-kpi">
                <span className="ld-kpi-txt">{progressText}</span>
                {loaded && plainTasks.length > 0 && (
                  <span key={ledAnim.seq} className={ledAnim.dir ? `ld-kpi-pct bump-${ledAnim.dir}` : 'ld-kpi-pct'}>
                    {pct}%
                  </span>
                )}
              </div>
              <div
                className={ledAnim.full ? 'ld-led just-full' : ledAnim.dir === 'up' ? 'ld-led just-up' : 'ld-led'}
                role="progressbar"
                aria-label="Прогресс выполнения списка"
                aria-valuenow={pct}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div className="ld-led-dots">
                  {Array.from({ length: 20 }, (_, i) => {
                    const isOn = i < lit
                    const isLead = isOn && i === lit - 1 && lit < 20
                    const isJustOn = ledAnim.dir === 'up' && isOn && i >= ledAnim.from && i < ledAnim.to
                    const delayMs = ledAnim.full
                      ? i * 24
                      : isJustOn
                        ? (i - ledAnim.from) * 45
                        : 0
                    const cls = [
                      'ld-pip',
                      isOn ? 'on' : '',
                      isLead ? 'lead' : '',
                      isJustOn ? 'just-on' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')
                    return (
                      <span
                        key={i}
                        className={cls}
                        style={
                          {
                            '--pip-c': LED_PALETTE[Math.min(3, Math.floor(i / 5))],
                            '--pip-d': `${delayMs}ms`,
                          } as CSSProperties
                        }
                      />
                    )
                  })}
                </div>
              </div>
            </div>

            <div className="ld-sec">
              <div className="ld-sec-lbl">
                <span>Фильтр</span>
                <span>{openTasks.length} актив.</span>
              </div>
              <div className="ld-filters" role="tablist" aria-label="Фильтр задач">
                <button type="button" role="tab" className="ld-fbtn" aria-selected={filter === 'all'} onClick={() => setFilter('all')}>
                  <span className="ld-fbtn-l"><i className="ld-fdot" aria-hidden="true" /><span>Все</span></span>
                  <span className="ld-fcnt">{tasks.length}</span>
                </button>
                <button type="button" role="tab" className="ld-fbtn" aria-selected={filter === 'active'} onClick={() => setFilter('active')}>
                  <span className="ld-fbtn-l"><i className="ld-fdot" aria-hidden="true" /><span>Активные</span></span>
                  <span className="ld-fcnt">{openTasks.length}</span>
                </button>
                <button type="button" role="tab" className="ld-fbtn" aria-selected={filter === 'done'} onClick={() => setFilter('done')}>
                  <span className="ld-fbtn-l"><i className="ld-fdot" aria-hidden="true" /><span>Выполненные</span></span>
                  <span className="ld-fcnt">{doneTasksAll.length}</span>
                </button>
              </div>
            </div>

            <div className="ld-sec">
              <div className="ld-sec-lbl">
                <span>Участники</span>
                <span>{members.length}</span>
              </div>
              <ul className="ld-members">
                {members.map((m) => {
                  const isOwner = m.user_id === list.owner_id
                  const roleLabel = isOwner
                    ? 'Владелец'
                    : m.status === 'pending'
                      ? 'Ждёт ответа'
                      : m.role === 'edit'
                        ? 'Может менять'
                        : 'Только смотрит'
                  return (
                    <li key={m.user_id} className="ld-mrow">
                      <MemberAvatar m={m} size={28} />
                      <div className="ld-minfo">
                        <span className="ld-mname">{m.display_name}{m.user_id === me.id ? ' (вы)' : ''}</span>
                        <span className="ld-mrole">{roleLabel}</span>
                      </div>
                      {list.is_owner && !isOwner && (
                        <div className="ld-macts">
                          {m.status === 'ok' && (
                            <button
                              type="button"
                              className="ld-ico-btn"
                              onClick={() => setRole(m.user_id, m.role === 'edit' ? 'view' : 'edit')}
                              title={m.role === 'edit' ? 'Сделать только просмотр' : 'Разрешить менять'}
                              aria-label={m.role === 'edit' ? `Только смотреть: ${m.display_name}` : `Разрешить менять: ${m.display_name}`}
                            >
                              {m.role === 'edit' ? <IconEye /> : <IconEdit />}
                            </button>
                          )}
                          <ConfirmButton
                            onConfirm={() => kick(m.user_id)}
                            confirmLabel="Точно?"
                            className="ld-ico-btn danger"
                            ariaLabel={m.status === 'ok' ? `Убрать: ${m.display_name}` : `Отозвать: ${m.display_name}`}
                            title={m.status === 'ok' ? 'Убрать участника' : 'Отозвать приглашение'}
                          >
                            <IconCross />
                          </ConfirmButton>
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            </div>

            <div className="ld-foot-acts">
              <div className="ld-ico-grp">
                {canEdit && (
                  <button
                    type="button"
                    className="ld-ico-btn"
                    onClick={() => setDialog('sched')}
                    aria-label={sched ? 'Изменить срок' : 'Назначить срок'}
                    title={sched ? `Срок: ${sched}` : 'Назначить срок'}
                  >
                    <IconCalendar />
                  </button>
                )}
                {list.is_owner && (
                  <>
                    <button type="button" className="ld-ico-btn" onClick={() => setDialog('look')} aria-label="Оформление" title="Оформление">
                      <IconImage />
                    </button>
                    <button
                      type="button"
                      className="ld-ico-btn"
                      onClick={() => setDialog('invite')}
                      aria-label={shared ? 'Пригласить' : 'Поделиться списком'}
                      title={shared ? 'Пригласить' : 'Поделиться списком'}
                    >
                      <IconShare />
                    </button>
                    <button type="button" className="ld-ico-btn" onClick={() => setDialog('edit')} aria-label="Переименовать" title="Переименовать">
                      <IconEdit />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  className="ld-ico-btn"
                  onClick={() => void toggleArchive()}
                  aria-label={list.archived ? 'Вернуть из архива' : 'Убрать в архив'}
                  title={list.archived ? 'Вернуть из архива' : 'Убрать в архив'}
                >
                  {list.archived ? <IconRestore /> : <IconArchive />}
                </button>
              </div>
              {list.is_owner ? (
                <ConfirmButton
                  onConfirm={remove}
                  confirmLabel="Удалить?"
                  className="ld-ico-btn danger"
                  ariaLabel="Удалить список"
                  title="Удалить список"
                >
                  <IconTrash />
                </ConfirmButton>
              ) : (
                <ConfirmButton
                  onConfirm={() => kick(me.id, true)}
                  confirmLabel="Выйти?"
                  className="ld-ico-btn danger"
                  ariaLabel="Выйти из списка"
                  title="Выйти из списка"
                >
                  Выйти
                </ConfirmButton>
              )}
            </div>
          </div>
        </aside>

        {/* Правая колонка: широкая лента задач */}
        <div className="ld-main">
          <div className={`ld-panel c-${list.color}`}>
            {canEdit ? (
              <form className="ld-add" onSubmit={add}>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Добавить задачу"
                  aria-label="Новая задача"
                  maxLength={200}
                />
                <button type="submit" className="ld-add-btn" aria-label="Добавить" disabled={adding || !title.trim()}>
                  <IconPlus />
                </button>
              </form>
            ) : (
              <div className="note tint c-sky" style={{ marginTop: 0 }}>Вы можете смотреть этот список, но не менять.</div>
            )}

            {!(loadError && !loaded) && (
              <>
                {filter === 'all' && (
                  <>
                    <ul className="ld-tasks">
                      {active.map((t) => renderTaskRow(t, false))}
                      {loaded && tasks.length === 0 && <li className="empty">Здесь пока пусто. {canEdit ? 'Добавьте первую задачу.' : ''}</li>}
                      {loaded && tasks.length > 0 && active.length === 0 && <li className="empty">Всё сделано. {canEdit ? 'Добавьте новую задачу.' : ''}</li>}
                    </ul>
                    <DoneFold key={id} listId={id} color={list.color} tasks={folded} today={today} members={accepted} canEdit={!!canEdit} onToggle={toggle} onEdit={setEditTask} />
                  </>
                )}
                {filter === 'active' && (
                  <ul className="ld-tasks">
                    {openTasks.map((t) => renderTaskRow(t, false))}
                    {loaded && openTasks.length === 0 && <li className="empty">Активных задач нет.</li>}
                  </ul>
                )}
                {filter === 'done' && (
                  <ul className="ld-tasks ld-done-tab">
                    {doneTasksAll.map((t) => renderTaskRow(t, true))}
                    {loaded && doneTasksAll.length === 0 && <li className="empty">Выполненных задач пока нет.</li>}
                  </ul>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {dialogs}
    </section>
  )
}
