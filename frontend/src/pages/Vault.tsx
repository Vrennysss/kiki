import { useCallback, useEffect, useRef, useState } from 'react'
import { TransitionLink } from '../components/TransitionLink'
import { Mark } from '../components/Mark'

import { api, errText } from '../api/client'
import type { FileGroup, VaultFile, VaultQuota, Zone } from '../api/types'
import { ConfirmButton } from '../components/ConfirmButton'
import { FileShareDialog } from '../components/FileShareDialog'
import { GroupFormDialog, GroupHeader, GroupSelect } from '../components/GroupBits'
import { IconCheck, IconClock, IconCross, IconDownload, IconFile, IconImage, IconLock, IconPlus, IconShare } from '../components/Icons'
import { MemberAvatar } from '../components/Person'
import { Seg } from '../components/controls'
import { ZoneFormDialog } from '../components/ZoneFormDialog'
import { SHAPES } from '../components/WishRow'
import { kDenied, kReact } from '../kiki/runtime'
import { plural } from '../lib/dates'
import { filterByGroup, groupSections, type GroupFilter } from '../lib/groups'
import { downloadUrl, fmtSize, isImageName, untilShort } from '../lib/vault'
import { getPageCache, setPageCache } from '../lib/pageCache'
import { useUi } from '../store/ui'
import { useZones } from '../store/zones'

type Tab = 'mine' | 'zones'
const TINTS = ['rose', 'sky', 'mint', 'butter', 'peach', 'lilac'] as const

interface Progress {
  name: string
  pct: number
}

export function Vault() {
  const toast = useUi((s) => s.toast)
  const { zones, loaded: zonesLoaded, load: loadZones, upsert, remove } = useZones()
  const [tab, setTab] = useState<Tab>('mine')
  const cached = getPageCache<{ files: VaultFile[]; quota: VaultQuota; groups: FileGroup[] }>('vault:mine')
  const [files, setFiles] = useState<VaultFile[]>(() => cached?.files ?? [])
  const [quota, setQuota] = useState<VaultQuota | null>(() => cached?.quota ?? null)
  const [filesLoaded, setFilesLoaded] = useState(() => cached !== undefined)
  const [progress, setProgress] = useState<Progress | null>(null)
  const [over, setOver] = useState(false)
  const [sharing, setSharing] = useState<number | null>(null)
  const [groups, setGroups] = useState<FileGroup[]>(() => cached?.groups ?? [])
  const [filter, setFilter] = useState<GroupFilter>('all')
  const [groupDialog, setGroupDialog] = useState<{ group: FileGroup | null } | null>(null)
  const [creating, setCreating] = useState(false)
  const announced = useRef(false)
  const input = useRef<HTMLInputElement>(null)

  const reloadFiles = useCallback(async () => {
    try {
      const [res, gr] = await Promise.all([
        api.get<{ files: VaultFile[]; quota: VaultQuota }>('/vault/files/'),
        api.get<FileGroup[]>('/vault/groups/'),
      ])
      setPageCache('vault:mine', { files: res.data.files, quota: res.data.quota, groups: gr.data })
      setFiles(res.data.files)
      setQuota(res.data.quota)
      setGroups(gr.data)
      // выбранная группа могла быть удалена
      setFilter((f) => (typeof f === 'number' && !gr.data.some((g) => g.id === f) ? 'all' : f))
    } catch (e) {
      toast(errText(e))
    } finally {
      setFilesLoaded(true)
    }
  }, [toast])

  useEffect(() => {
    void reloadFiles()
    void loadZones()
  }, [reloadFiles, loadZones])

  const invites = zones.filter((z) => z.my_status === 'pending')
  const myZones = zones.filter((z) => z.my_status === 'ok')

  useEffect(() => {
    if (invites.length > 0 && !announced.current) {
      announced.current = true
      const t = setTimeout(() => kReact('invite'), 350)
      return () => clearTimeout(t)
    }
  }, [invites.length])

  async function uploadAll(list: FileList | File[]) {
    for (const file of Array.from(list)) {
      if (quota && file.size > quota.max_file) {
        toast(`«${file.name}» больше ${fmtSize(quota.max_file)}. Такой файл не загрузить`)
        kDenied()
        continue
      }
      try {
        const form = new FormData()
        form.append('file', file)
        if (typeof filter === 'number') form.append('group_id', String(filter)) // загрузка прямо в открытую группу
        setProgress({ name: file.name, pct: 0 })
        kReact('upload')
        await api.post<VaultFile>('/vault/files/', form, {
          onUploadProgress: (e) => setProgress({ name: file.name, pct: e.total ? Math.round((e.loaded / e.total) * 100) : 0 }),
        })
        toast('Файл зашифрован и добавлен. Пока он только ваш')
      } catch (e) {
        toast(errText(e))
        kDenied()
      }
    }
    setProgress(null)
    await reloadFiles()
  }

  async function respond(z: Zone, accept: boolean) {
    try {
      const { data } = await api.post<Zone | undefined>(`/vault/zones/${z.id}/respond/`, { accept })
      if (accept && data) {
        upsert(data)
        kReact('cheer')
        toast(`Вы в зоне «${z.name}»`)
      } else {
        remove(z.id)
        kReact('shy')
        toast('Приглашение отклонено')
      }
    } catch (e) {
      toast(errText(e))
      kDenied()
    }
  }

  async function moveFile(f: VaultFile, groupId: number | null) {
    try {
      const { data } = await api.patch<VaultFile>(`/vault/files/${f.id}/`, { group_id: groupId })
      setFiles((l) => l.map((x) => (x.id === f.id ? data : x)))
      toast(groupId === null ? 'Файл вынут из группы' : `Файл в группе «${groups.find((g) => g.id === groupId)?.name}»`)
      kReact('nod')
      void reloadFiles()
    } catch (e) {
      toast(errText(e))
      kDenied()
    }
  }

  async function removeFile(f: VaultFile) {
    try {
      await api.delete(`/vault/files/${f.id}/`)
      setFiles((l) => l.filter((x) => x.id !== f.id))
      kReact('deleted')
      toast('Файл удалён. Участники зон больше его не видят')
      void reloadFiles()
    } catch (e) {
      toast(errText(e))
    }
  }

  const shareFile = files.find((f) => f.id === sharing)

  const fileRow = (f: VaultFile, i: number) => (
    <li key={f.id} className="file">
      <span className={`fi tint c-${TINTS[f.id % TINTS.length]}`} style={{ borderRadius: SHAPES[i % 4] }}>
        {isImageName(f.name) ? <IconImage /> : <IconFile />}
      </span>
      <div className="t">
        <b>{f.name}</b>
        <div className="meta">
          {new Date(f.created_at).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}. {fmtSize(f.size)}
        </div>
        <div className="chips sm">
          {f.shares.length === 0 ? (
            <span className="chip"><IconLock />Только я</span>
          ) : (
            f.shares.map((s) => (
              <span key={s.zone_id} className={`chip tm${s.expired ? ' exp' : ''}`} title={s.expired ? 'Срок доступа вышел' : untilShort(s.expires_at)}>
                <i className={`dot c-${s.color}`} style={{ width: 9, height: 9 }} />
                {s.zone_name}
                {s.expires_at && <IconClock />}
              </span>
            ))
          )}
        </div>
      </div>
      <div className="fa">
        <GroupSelect value={f.group_id} groups={groups} onChange={(id) => void moveFile(f, id)} label={`Группа файла ${f.name}`} />
        <a className="mini" href={downloadUrl(f.id)} download aria-label={`Скачать ${f.name}`}>
          <IconDownload />
        </a>
        <button className="mini" onClick={() => setSharing(f.id)} aria-label="Поделиться"><span className="ib"><IconShare /></span><span className="lbl">Поделиться</span></button>
        <ConfirmButton onConfirm={() => removeFile(f)} confirmLabel="Точно?">Удалить</ConfirmButton>
      </div>
    </li>
  )

  const visible = filterByGroup(files, filter)
  const sections = filter === 'all' ? groupSections(visible, groups) : [{ group: typeof filter === 'number' ? (groups.find((g) => g.id === filter) ?? null) : null, items: visible }]

  return (
    <section>
      <h1>Хранилище</h1>
      <p className="sub">Личные файлы видите только вы. Делиться можно через общие зоны: насовсем или на время. Всё шифруется на сервере.</p>

      {invites.map((z) => {
        const owner = z.members.find((m) => m.user_id === z.owner_id)
        return (
          <div key={z.id} className={`inv tint c-${z.color}`}>
            <div>
              <b>{owner?.display_name ?? 'Кто-то'} зовёт вас в зону «{z.name}»</b>
              <br />
              <span className="inv-sub">Если согласитесь, увидите файлы, которыми участники поделятся. Ваши файлы остаются личными, пока вы сами их не добавите.</span>
            </div>
            <div className="bt">
              <button className="mini go" onClick={() => respond(z, true)} aria-label="Принять"><span className="ib"><IconCheck /></span><span className="lbl">Принять</span></button>
              <button className="mini" onClick={() => respond(z, false)} aria-label="Отклонить"><span className="ib"><IconCross /></span><span className="lbl">Отклонить</span></button>
            </div>
          </div>
        )
      })}

      <div className="vtabs">
        <Seg value={tab} options={[['mine', 'Мои файлы'], ['zones', 'Зоны']] as const} onChange={setTab} label="Раздел" />
      </div>

      {tab === 'mine' && (
        <>
          {quota && (
            <div className="quota">
              Занято {fmtSize(quota.used)} из {fmtSize(quota.limit)}
              <div className="bar"><i style={{ width: `${Math.min(100, (quota.used / quota.limit) * 100)}%` }} /></div>
            </div>
          )}
          <div className="gbar" role="group" aria-label="Группы файлов">
            <button className={`gchip${filter === 'all' ? ' on' : ''}`} aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>
              Все <b>{files.length}</b>
            </button>
            {groups.map((g) => (
              <button key={g.id} className={`gchip tint c-${g.color}${filter === g.id ? ' on' : ''}`} aria-pressed={filter === g.id} onClick={() => setFilter(g.id)}>
                <Mark name={g.icon} color={g.color} />
                {!g.icon && <i className={`dot c-${g.color}`} />}
                {g.name} <b>{files.filter((f) => f.group_id === g.id).length}</b>
              </button>
            ))}
            {groups.length > 0 && (
              <button className={`gchip${filter === 'none' ? ' on' : ''}`} aria-pressed={filter === 'none'} onClick={() => setFilter('none')}>
                Без группы <b>{files.filter((f) => f.group_id === null).length}</b>
              </button>
            )}
            <button className="gchip add" onClick={() => setGroupDialog({ group: null })}>
              <IconPlus />
              Группа
            </button>
          </div>
          {groups.length === 0 && filesLoaded && files.length > 0 && (
            <p className="hint-text">Совет: создайте группы («Паспорта», «Договоры», «Медицина»), чтобы документы лежали по смыслу, а не одним списком.</p>
          )}

          {sections.map((sec) => {
            const solo = groups.length === 0 || typeof filter === 'number' || filter === 'none'
            return (
              <div key={sec.group?.id ?? 'none'}>
                {!solo && <GroupHeader group={sec.group} count={sec.items.length} onEdit={sec.group ? () => setGroupDialog({ group: sec.group }) : undefined} />}
                {solo && typeof filter === 'number' && sec.group && <GroupHeader group={sec.group} count={sec.items.length} onEdit={() => setGroupDialog({ group: sec.group })} />}
                <ul className="wl-list vlist" style={{ marginTop: solo && typeof filter !== 'number' ? 14 : 8 }}>
                  {sec.items.length === 0 && <li className="empty">{sec.group ? 'В этой группе пока пусто. Перенесите сюда файлы или загрузите новые.' : 'Файлов нет.'}</li>}
                  {sec.items.map((f, i) => fileRow(f, i))}
                </ul>
              </div>
            )
          })}
          {filesLoaded && files.length === 0 && (
            <ul className="wl-list vlist" style={{ marginTop: 14 }}>
              <li className="empty">Файлов пока нет. Загрузите первый: он будет зашифрован и виден только вам.</li>
            </ul>
          )}
          <ul className="wl-list vlist" style={{ marginTop: 14 }}>
            <li>
              <label
                className={`upl${over ? ' over' : ''}`}
                onDragOver={(e) => (e.preventDefault(), setOver(true))}
                onDragLeave={() => setOver(false)}
                onDrop={(e) => {
                  e.preventDefault()
                  setOver(false)
                  if (e.dataTransfer.files.length) void uploadAll(e.dataTransfer.files)
                }}
              >
                {progress ? (
                  <>
                    Загружаем и шифруем «{progress.name}»: {progress.pct}%
                    <div className="bar"><i style={{ width: `${progress.pct}%` }} /></div>
                  </>
                ) : (
                  'Перетащите файлы или нажмите, чтобы выбрать. Мы зашифруем их до сохранения.'
                )}
                <input
                  ref={input}
                  type="file"
                  multiple
                  hidden
                  disabled={!!progress}
                  onChange={(e) => {
                    if (e.target.files?.length) void uploadAll(e.target.files)
                    e.target.value = ''
                  }}
                />
              </label>
            </li>
          </ul>
        </>
      )}

      {tab === 'zones' && (
        <>
          <div className="tiles">
            {myZones.map((z, i) => {
              const owner = z.members.find((m) => m.user_id === z.owner_id)
              return (
                <TransitionLink key={z.id} to={`/vault/zones/${z.id}`} className={`tile tint c-${z.color}`} style={{ borderRadius: SHAPES[i % 4] }}>
                  <h2><Mark name={z.icon} color={z.color} className="mrk-t" />{z.name}</h2>
                  <small>
                    {z.files === 0 ? 'Файлов пока нет' : plural(z.files, 'файл', 'файла', 'файлов')}.{' '}
                    {z.is_owner ? 'Вы создали зону' : `Зону создал(а) ${owner?.display_name ?? ''}`}.
                  </small>
                  <span className="stack">
                    {z.members.map((m) => <MemberAvatar key={m.user_id} m={m} size={26} />)}
                  </span>
                </TransitionLink>
              )
            })}
            {zonesLoaded && <button className="newtile" onClick={() => setCreating(true)}>Новая зона</button>}
          </div>
          <p className="sub" style={{ marginTop: 16, maxWidth: '60ch' }}>
            Зона нужна, чтобы делиться файлами с теми, кого вы пригласили. Каждый решает сам, какими файлами поделиться и на какой срок.
          </p>
        </>
      )}

      {shareFile && (
        <FileShareDialog
          open
          onClose={() => {
            setSharing(null)
            void reloadFiles()
          }}
          file={shareFile}
          zones={myZones}
          onChange={(updated) => setFiles((l) => l.map((x) => (x.id === updated.id ? updated : x)))}
        />
      )}
      <GroupFormDialog
        open={groupDialog !== null}
        onClose={() => setGroupDialog(null)}
        createUrl="/vault/groups/"
        itemUrl={(id) => `/vault/groups/${id}/`}
        group={groupDialog?.group}
        onSaved={(g, created) => {
          toast(created ? `Группа «${g.name}» создана` : 'Группа сохранена')
          kReact(created ? 'cheer' : 'nod')
          if (created) setFilter(g.id)
          void reloadFiles()
        }}
        onDeleted={() => {
          toast('Группа удалена. Файлы остались, теперь они без группы')
          kReact('deleted')
          void reloadFiles()
        }}
      />
      <ZoneFormDialog open={creating} onClose={() => setCreating(false)} mode="create" onDone={() => kReact('cheer')} />
    </section>
  )
}
