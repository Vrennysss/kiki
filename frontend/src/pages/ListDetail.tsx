import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Mark } from '../components/Mark'
import { Navigate, useParams } from 'react-router-dom'
import { getPageCache, setPageCache } from '../lib/pageCache'
import { useViewNav } from '../lib/useViewNav'
import axios from 'axios'
import { api, errText } from '../api/client'
import type { ListRole, Sched, Task, TaskList } from '../api/types'
import type { Repeat } from '../lib/repeat'
import { ConfirmButton } from '../components/ConfirmButton'
import { DoneFold } from '../components/DoneFold'
import { IconBack, IconCalendar, IconCheck, IconCross, IconEdit, IconImage, IconLock, IconPlus, IconShare, IconUsers } from '../components/Icons'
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
import { splitDone } from '../lib/doneFold'
import { useAuth } from '../store/auth'
import { useLists } from '../store/lists'
import { useUi } from '../store/ui'
import { useToday } from './Today'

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
      }
    } finally {
      addingRef.current = false
      setAdding(false)
    }
  }

  async function assign(task: Task) {
    // Пока ответ не пришёл, новые нажатия не принимаем: иначе исполнитель «перескочит».
    if (assigning.current.has(task.id)) return
    assigning.current.add(task.id)
    const ids: (number | null)[] = [null, ...accepted.map((m) => m.user_id)]
    const prev = task.assignee_id
    const next = ids[(ids.indexOf(prev) + 1) % ids.length]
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

  return (
    <section>
      <TransitionLink to="/lists" className="back" restoreScroll><IconBack />Все списки</TransitionLink>
      <div className="whead">
        <div>
          <h1><Mark name={list.icon} color={list.color} className="mrk-h" />{list.name}</h1>
          {regular && <p className="sub">Здесь задачи, которые повторяются: по дням недели, числам месяца или через N дней. Они сами появляются на «Сегодня» и в календаре.</p>}
          <div className="chips">
            {!regular && <span className="chip">{shared ? <IconUsers /> : <IconLock />}{shared ? 'Общий' : 'Личный'}</span>}
            {!regular && <span className="chip">{list.is_owner ? 'Вы владелец' : canEdit ? 'Вы можете менять' : 'Только просмотр'}</span>}
            {sched && <span className="chip"><IconCalendar />{sched}</span>}
          </div>
          <p className="prog">{loaded ? [plainTasks.length > 0 || repeating === 0 ? `${done} из ${plainTasks.length} выполнено` : '', repeating > 0 ? `повторяющихся: ${repeating}` : ''].filter(Boolean).join(', ') : ''}</p>
        </div>
        <div className="acts">
          {canEdit && !regular && (
            <button className="btn ghost" onClick={() => setDialog('sched')} aria-label={sched ? 'Изменить срок' : 'Назначить срок'}>
              <IconCalendar />
              <span className="lbl">{sched ? 'Изменить срок' : 'Назначить срок'}</span>
            </button>
          )}
          {list.is_owner && !regular && (
            <>
              <button className="btn ghost" onClick={() => setDialog('edit')} aria-label="Переименовать"><span className="ib"><IconEdit /></span><span className="lbl">Переименовать</span></button>
              <button className="btn ghost" onClick={() => setDialog('look')} aria-label="Оформление"><span className="ib"><IconImage /></span><span className="lbl">Оформление</span></button>
              <button className="btn" onClick={() => setDialog('invite')} aria-label={shared ? 'Пригласить' : 'Поделиться списком'}>
                <IconShare />
                <span className="lbl">{shared ? 'Пригласить' : 'Поделиться списком'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {failed}
      {regular && loaded && (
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
      {/* В «Регулярных» правила живут в таблице; обычные задачи, если они там оказались, остаются списком */}
      {!(loadError && !loaded) && (!regular || plainTasks.length > 0) && (
      <div className={`group tint c-${list.color}`}>
        <ul>
          {(regular ? active.filter((t) => !t.repeat) : active).map((t) => (
            <TaskRow
              key={t.id}
              task={t}
              members={accepted}
              canEdit={!!canEdit}
              editable
              periodNote={list.sched.type === 'period' && !t.date && inSched(list.sched, today) ? `до ${fmtD(list.sched.to!)}` : undefined}
              onToggle={() => toggle(t)}
              onAssign={() => assign(t)}
              onDate={() => setDateTask(t)}
              onRepeat={() => setRepeatTask(t)}
              onEdit={() => setEditTask(t)}
            />
          ))}
          {loaded && tasks.length === 0 && <li className="empty">Здесь пока пусто. {canEdit ? 'Добавьте первую задачу.' : ''}</li>}
          {loaded && tasks.length > 0 && active.length === 0 && <li className="empty">Всё сделано. {canEdit ? 'Добавьте новую задачу.' : ''}</li>}
        </ul>
      </div>
      )}

      {canEdit && regular ? null : canEdit ? (
        <form className="add" onSubmit={add}>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Добавить задачу" aria-label="Новая задача" maxLength={200} />
          <button aria-label="Добавить" disabled={adding || !title.trim()}><IconPlus /></button>
        </form>
      ) : (
        <div className="note tint c-sky">Вы можете смотреть этот список, но не менять.</div>
      )}

      {!(loadError && !loaded) && (
        <DoneFold key={id} listId={id} color={list.color} tasks={folded} today={today} members={accepted} canEdit={!!canEdit} onToggle={toggle} onEdit={setEditTask} />
      )}

      {shared && !regular && (
        <>
          <div className="sec-h"><h2>Участники</h2></div>
          <ul className="list">
            {members.map((m) => {
              const isOwner = m.user_id === list.owner_id
              return (
                <li key={m.user_id} className="row">
                  <MemberAvatar m={m} size={40} />
                  <div className="grow">
                    {m.display_name}{m.user_id === me.id ? ' (вы)' : ''}
                    <small>{isOwner ? 'Владелец' : m.status === 'pending' ? 'Ждёт ответа на приглашение' : m.role === 'edit' ? 'Может менять' : 'Только смотрит'}</small>
                  </div>
                  {list.is_owner && !isOwner && (
                    <>
                      {m.status === 'ok' && (
                        <button className="mini" onClick={() => setRole(m.user_id, m.role === 'edit' ? 'view' : 'edit')}>
                          {m.role === 'edit' ? 'Только смотреть' : 'Разрешить менять'}
                        </button>
                      )}
                      <ConfirmButton onConfirm={() => kick(m.user_id)} confirmLabel="Точно?">
                        {m.status === 'ok' ? 'Убрать' : 'Отозвать'}
                      </ConfirmButton>
                    </>
                  )}
                </li>
              )
            })}
          </ul>
        </>
      )}

      {!regular && (
      <div className="fbtns" style={{ marginTop: 28 }}>
        <span className="sp" />
        {list.is_owner ? (
          <ConfirmButton onConfirm={remove} confirmLabel="Удалить навсегда?">Удалить список</ConfirmButton>
        ) : (
          <ConfirmButton onConfirm={() => kick(me.id, true)} confirmLabel="Точно выйти?">Выйти из списка</ConfirmButton>
        )}
      </div>
      )}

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
    </section>
  )
}
