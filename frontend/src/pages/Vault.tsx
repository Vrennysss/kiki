import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { TransitionLink } from '../components/TransitionLink'
import { api, errText } from '../api/client'
import type { FileGroup, VaultFile, VaultQuota, Zone } from '../api/types'
import { ConfirmButton } from '../components/ConfirmButton'
import { FileShareDialog } from '../components/FileShareDialog'
import { GroupFormDialog, GroupHeader, GroupSelect } from '../components/GroupBits'
import { IconCheck, IconClock, IconCross, IconDownload, IconEdit, IconLock, IconPlus, IconShare, IconTrash } from '../components/Icons'
import { MemberAvatar } from '../components/Person'
import { Seg } from '../components/controls'
import { VaultFileIcon, VaultGroupIcon, detectVaultFileType } from '../components/VaultIcons'
import { ZoneFormDialog } from '../components/ZoneFormDialog'
import { kDenied, kReact } from '../kiki/runtime'
import { plural } from '../lib/dates'
import { filterByGroup, groupSections, type GroupFilter } from '../lib/groups'
import { downloadUrl, fmtSize, untilShort } from '../lib/vault'
import { getPageCache, setPageCache } from '../lib/pageCache'
import { useUi } from '../store/ui'
import { useZones } from '../store/zones'

type Tab = 'mine' | 'zones'

interface Progress {
  name: string
  pct: number
}

const LED_SEGS = 20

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
  const [query, setQuery] = useState('')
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
        if (typeof filter === 'number') form.append('group_id', String(filter))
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

  const visible = useMemo(() => {
    const byGroup = filterByGroup(files, filter)
    const q = query.trim().toLowerCase()
    if (!q) return byGroup
    return byGroup.filter((f) => f.name.toLowerCase().includes(q))
  }, [files, filter, query])

  const sections =
    filter === 'all'
      ? groupSections(visible, groups)
      : [{ group: typeof filter === 'number' ? (groups.find((g) => g.id === filter) ?? null) : null, items: visible }]

  const quotaPct = quota && quota.limit > 0 ? Math.min(100, Math.round((quota.used / quota.limit) * 100)) : 0
  const quotaLit = quota && quota.limit > 0 ? Math.min(LED_SEGS, quota.used > 0 ? Math.max(1, Math.round((quota.used / quota.limit) * LED_SEGS)) : 0) : 0
  const ungroupedCount = files.filter((f) => f.group_id === null).length

  const fileRow = (f: VaultFile) => {
    const { ext } = detectVaultFileType(f.name)
    return (
      <li key={f.id} className="vs-file">
        <VaultFileIcon filename={f.name} />
        <div className="vs-fmain">
          <div className="vs-ftitle-row">
            <b className="vs-fname">{f.name}</b>
          </div>
          <div className="vs-fmeta">
            <span className="vs-ext">{ext}</span>
            <span>{fmtSize(f.size)}</span>
            <span>·</span>
            <span>{new Date(f.created_at).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}</span>
            <span className="vs-fshares">
              {f.shares.length === 0 ? (
                <span className="vs-share-chip priv"><IconLock />Только я</span>
              ) : (
                f.shares.map((s) => (
                  <span key={s.zone_id} className={`vs-share-chip c-${s.color}${s.expired ? ' exp' : ''}`} title={s.expired ? 'Срок доступа вышел' : untilShort(s.expires_at)}>
                    <i className="vs-sdot" />
                    {s.zone_name}
                    {s.expires_at && <IconClock />}
                  </span>
                ))
              )}
            </span>
          </div>
        </div>
        <div className="vs-facts">
          <GroupSelect value={f.group_id} groups={groups} onChange={(id) => void moveFile(f, id)} label={`Группа файла ${f.name}`} />
          <a className="vs-act" href={downloadUrl(f.id)} download aria-label={`Скачать ${f.name}`} title="Скачать">
            <IconDownload />
          </a>
          <button className="vs-act" type="button" onClick={() => setSharing(f.id)} aria-label="Поделиться" title="Поделиться">
            <IconShare />
          </button>
          <ConfirmButton
            className="vs-act vs-act-del"
            onConfirm={() => removeFile(f)}
            confirmLabel="Точно?"
            ariaLabel={`Удалить ${f.name}`}
            title="Удалить"
          >
            <IconTrash />
          </ConfirmButton>
        </div>
      </li>
    )
  }

  return (
    <section className="vault-page">
      <div className="whead vs-head">
        <div>
          <h1>Хранилище</h1>
        </div>
        <div className="vs-tabs">
          <Seg value={tab} options={[['mine', 'Мои файлы'], ['zones', 'Зоны']] as const} onChange={setTab} label="Раздел" />
        </div>
      </div>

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

      {tab === 'mine' && (
        <div className="vs-grid">
          <aside className="vs-passport" aria-label="Паспорт хранилища">
            <div className="vs-pass-top">
              <span className="vs-pass-title">Бортовой сейф</span>
              <span className="vs-aes"><IconLock />AES-256</span>
            </div>

            {quota && (
              <div className="vs-quota">
                <div className="vs-qrow">
                  <span>{fmtSize(quota.used)} из {fmtSize(quota.limit)}</span>
                  <b>{quotaPct}%</b>
                </div>
                <div className="vs-led" aria-label={`Занято ${quotaPct}%`}>
                  {Array.from({ length: LED_SEGS }, (_, k) => (
                    <span key={k} className={`vs-led-seg${k < quotaLit ? ' on' : ''}`} />
                  ))}
                </div>
              </div>
            )}

            <label
              className={`vs-drop${over ? ' over' : ''}`}
              onDragOver={(e) => (e.preventDefault(), setOver(true))}
              onDragLeave={() => setOver(false)}
              onDrop={(e) => {
                e.preventDefault()
                setOver(false)
                if (e.dataTransfer.files.length) void uploadAll(e.dataTransfer.files)
              }}
            >
              {progress ? (
                <div className="vs-drop-prog">
                  <span className="vs-drop-name">Шифруем «{progress.name}» · {progress.pct}%</span>
                  <div className="vs-prog-bar"><i style={{ width: `${progress.pct}%` }} /></div>
                </div>
              ) : (
                <>
                  <span className="vs-drop-ico"><IconPlus /></span>
                  <span className="vs-drop-txt">
                    <b>Загрузить файлы</b>
                    <small>Перетащите или нажмите</small>
                  </span>
                </>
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

            <div className="vs-ghead">
              <span>Группы</span>
              <small>{groups.length}</small>
            </div>
            <div className="vs-groups" role="group" aria-label="Группы файлов">
              <button type="button" className={`vs-gbtn${filter === 'all' ? ' on' : ''}`} aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>
                <VaultGroupIcon name="all" size={17} />
                <span className="vs-gname">Все</span>
                <span className="vs-gcnt">{files.length}</span>
              </button>
              {groups.map((g) => (
                <div key={g.id} className={`vs-grow${filter === g.id ? ' on' : ''}`}>
                  <button
                    type="button"
                    className={`vs-gbtn c-${g.color}${filter === g.id ? ' on' : ''}`}
                    aria-pressed={filter === g.id}
                    onClick={() => setFilter(g.id)}
                  >
                    <VaultGroupIcon name={g.icon || 'none'} color={g.color} size={17} />
                    <span className="vs-gname">{g.name}</span>
                    <span className="vs-gcnt">{files.filter((f) => f.group_id === g.id).length}</span>
                  </button>
                  <button
                    type="button"
                    className="vs-gedit"
                    onClick={() => setGroupDialog({ group: g })}
                    aria-label={`Редактировать группу ${g.name}`}
                    title="Изменить название, цвет и иконку"
                  >
                    <IconEdit />
                  </button>
                </div>
              ))}
              {groups.length > 0 && (
                <button type="button" className={`vs-gbtn${filter === 'none' ? ' on' : ''}`} aria-pressed={filter === 'none'} onClick={() => setFilter('none')}>
                  <VaultGroupIcon name="none" size={17} />
                  <span className="vs-gname">Без группы</span>
                  <span className="vs-gcnt">{ungroupedCount}</span>
                </button>
              )}
              <button type="button" className="vs-gadd" onClick={() => setGroupDialog({ group: null })}>
                <IconPlus />
                <span>Группа</span>
              </button>
            </div>
          </aside>

          <div className="vs-main">
            <div className="vs-toolbar">
              <input
                className="vs-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Поиск по названию файла..."
                aria-label="Поиск по названию файла"
              />
              <span className="vs-count">{plural(visible.length, 'файл', 'файла', 'файлов')}</span>
            </div>

            {filesLoaded && files.length === 0 ? (
              <div className="vs-panel vs-empty">
                Файлов пока нет. Загрузите первый в левой панели: он будет зашифрован и виден только вам.
              </div>
            ) : visible.length === 0 && query.trim() ? (
              <div className="vs-panel vs-empty">
                По запросу «{query.trim()}» ничего не найдено.
              </div>
            ) : (
              <div className="vs-sections">
                {sections.map((sec) => {
                  const solo = groups.length === 0 || typeof filter === 'number' || filter === 'none'
                  return (
                    <div key={sec.group?.id ?? 'none'} className="vs-panel">
                      {(!solo || (typeof filter === 'number' && sec.group)) && (
                        <GroupHeader group={sec.group} count={sec.items.length} onEdit={sec.group ? () => setGroupDialog({ group: sec.group }) : undefined} />
                      )}
                      <ul className="vs-list">
                        {sec.items.length === 0 && (
                          <li className="vs-empty-row">{sec.group ? 'В этой группе пока пусто. Перенесите сюда файлы или загрузите новые.' : 'Файлов нет.'}</li>
                        )}
                        {sec.items.map((f) => fileRow(f))}
                      </ul>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'zones' && (
        <div className="vs-zones-wrap">
          <div className="vs-zones">
            {myZones.map((z) => {
              const owner = z.members.find((m) => m.user_id === z.owner_id)
              return (
                <TransitionLink key={z.id} to={`/vault/zones/${z.id}`} className={`vs-zone c-${z.color}`}>
                  <div className="vs-zone-top">
                    <span className="vs-zone-ico">
                      <VaultGroupIcon name={z.icon || 'all'} color={z.color} size={18} />
                    </span>
                    <span className="vs-zone-cnt">{plural(z.files, 'файл', 'файла', 'файлов')}</span>
                  </div>
                  <h2>{z.name}</h2>
                  <small>{z.is_owner ? 'Вы создали зону' : `Зону создал(а) ${owner?.display_name ?? ''}`}</small>
                  <div className="vs-zone-foot">
                    <span className="stack">
                      {z.members.map((m) => <MemberAvatar key={m.user_id} m={m} size={24} />)}
                    </span>
                    <span className="vs-zone-go">Открыть →</span>
                  </div>
                </TransitionLink>
              )
            })}
            {zonesLoaded && (
              <button type="button" className="vs-zone vs-zone-new" onClick={() => setCreating(true)}>
                <IconPlus />
                <span>Новая зона</span>
              </button>
            )}
          </div>
          <p className="vs-zones-hint">
            Зона нужна, чтобы делиться файлами с теми, кого вы пригласили. Каждый решает сам, какими файлами поделиться и на какой срок.
          </p>
        </div>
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
