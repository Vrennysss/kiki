import { useCallback, useEffect, useState } from 'react'
import { TransitionLink } from '../components/TransitionLink'
import { Mark } from '../components/Mark'
import { Navigate, useParams } from 'react-router-dom'
import { getPageCache, setPageCache } from '../lib/pageCache'
import { useViewNav } from '../lib/useViewNav'
import { api, errText } from '../api/client'
import type { FileGroup, VaultFile, Zone, ZoneFile } from '../api/types'
import { AddToZoneDialog } from '../components/AddToZoneDialog'
import { ConfirmButton } from '../components/ConfirmButton'
import { GroupFormDialog, GroupHeader, GroupSelect } from '../components/GroupBits'
import { IconBack, IconCheck, IconClock, IconCross, IconDownload, IconEdit, IconFile, IconImage, IconPlus, IconShare } from '../components/Icons'
import { MemberAvatar } from '../components/Person'
import { SHAPES } from '../components/WishRow'
import { ZoneFormDialog } from '../components/ZoneFormDialog'
import { kDenied, kReact } from '../kiki/runtime'
import { groupSections } from '../lib/groups'
import { downloadUrl, fmtSize, isImageName, untilShort } from '../lib/vault'
import { useAuth } from '../store/auth'
import { useUi } from '../store/ui'
import { useZones } from '../store/zones'

export function ZoneDetail() {
  const id = Number(useParams().id)
  const nav = useViewNav()
  const me = useAuth((s) => s.user)!
  const toast = useUi((s) => s.toast)
  const upsert = useZones((s) => s.upsert)
  const removeZone = useZones((s) => s.remove)
  const zone = useZones((s) => s.zones.find((z) => z.id === id))
  const cachedZone = getPageCache<{ files: ZoneFile[]; groups: FileGroup[]; mine: VaultFile[] }>(`zone:${id}`)
  const [missing, setMissing] = useState(false)
  const [files, setFiles] = useState<ZoneFile[]>(() => cachedZone?.files ?? [])
  const [mine, setMine] = useState<VaultFile[]>(() => cachedZone?.mine ?? [])
  const [loaded, setLoaded] = useState(() => cachedZone !== undefined)
  const [dialog, setDialog] = useState<'add' | 'invite' | 'edit' | null>(null)
  const [groups, setGroups] = useState<FileGroup[]>(() => cachedZone?.groups ?? [])
  const [groupDialog, setGroupDialog] = useState<{ group: FileGroup | null } | null>(null)

  const load = useCallback(async () => {
    try {
      const { data } = await api.get<Zone>(`/vault/zones/${id}/`)
      upsert(data)
      if (data.my_status === 'ok') {
        const [zf, zg, mf] = await Promise.all([
          api.get<ZoneFile[]>(`/vault/zones/${id}/files/`),
          api.get<FileGroup[]>(`/vault/zones/${id}/groups/`),
          api.get<{ files: VaultFile[] }>('/vault/files/'),
        ])
        setPageCache(`zone:${id}`, { files: zf.data, groups: zg.data, mine: mf.data.files })
        setFiles(zf.data)
        setGroups(zg.data)
        setMine(mf.data.files)
      }
      setLoaded(true)
    } catch {
      setMissing(true)
    }
  }, [id, upsert])

  useEffect(() => {
    void load()
  }, [load])

  async function guard<T>(action: () => Promise<T>): Promise<T | undefined> {
    try {
      return await action()
    } catch (e) {
      toast(errText(e))
      kDenied()
      return undefined
    }
  }

  async function respond(accept: boolean) {
    const res = await guard(() => api.post<Zone | undefined>(`/vault/zones/${id}/respond/`, { accept }))
    if (!res) return
    if (accept && res.data) {
      upsert(res.data)
      kReact('cheer')
      await load()
    } else {
      removeZone(id)
      nav('/vault', { replace: true })
    }
  }

  async function kick(userId: number, self = false) {
    if ((await guard(() => api.delete(`/vault/zones/${id}/members/${userId}/`))) === undefined) return
    if (self) {
      removeZone(id)
      toast('Вы вышли из зоны. Ваши файлы из неё убраны')
      kReact('deleted')
      nav('/vault', { replace: true })
    } else {
      toast('Участник убран, его файлы тоже')
      await load()
    }
  }

  async function unshare(f: ZoneFile) {
    if ((await guard(() => api.delete(`/vault/zones/${id}/files/${f.id}/`))) === undefined) return
    toast('Файл убран из зоны. Он остался у владельца')
    await load()
  }

  async function moveFile(f: ZoneFile, groupId: number | null) {
    if ((await guard(() => api.patch(`/vault/zones/${id}/files/${f.id}/`, { group_id: groupId }))) === undefined) return
    toast(groupId === null ? 'Файл вынут из группы' : `Файл в группе «${groups.find((g) => g.id === groupId)?.name}»`)
    kReact('nod')
    await load()
  }

  async function deleteZone() {
    if ((await guard(() => api.delete(`/vault/zones/${id}/`))) === undefined) return
    removeZone(id)
    kReact('deleted')
    toast('Зона удалена. Файлы остались у своих владельцев')
    nav('/vault', { replace: true })
  }

  if (missing || Number.isNaN(id)) return <Navigate to="/vault" replace />
  if (!zone) return null
  const owner = zone.members.find((m) => m.user_id === zone.owner_id)

  if (zone.my_status === 'pending') {
    return (
      <section>
        <TransitionLink to="/vault" className="back" restoreScroll><IconBack />Хранилище</TransitionLink>
        <h1><Mark name={zone.icon} color={zone.color} className="mrk-h" />{zone.name}</h1>
        <div className={`inv tint c-${zone.color}`}>
          <div>
            <b>{owner?.display_name} зовёт вас в эту зону</b>
            <br />
            <span className="inv-sub">Пока вы не согласитесь, файлы зоны для вас закрыты.</span>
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
      <TransitionLink to="/vault" className="back" restoreScroll><IconBack />Все зоны</TransitionLink>
      <div className="whead">
        <div>
          <h1><Mark name={zone.icon} color={zone.color} className="mrk-h" />{zone.name}</h1>
          <p className="sub">{zone.is_owner ? 'Вы создали эту зону' : `Вы участник. Зону создал(а) ${owner?.display_name}`}.</p>
        </div>
        <div className="acts">
          <button className="btn ghost" onClick={() => setDialog('add')} aria-label="Добавить мой файл">
            <IconPlus />
            <span className="lbl">Добавить мой файл</span>
          </button>
          {zone.is_owner && (
            <button className="btn" onClick={() => setDialog('invite')} aria-label="Пригласить">
              <IconShare />
              <span className="lbl">Пригласить</span>
            </button>
          )}
        </div>
      </div>

      <div className="sec-h"><h2>Участники</h2></div>
      <ul className="list">
        {zone.members.map((m) => {
          const isOwner = m.user_id === zone.owner_id
          return (
            <li key={m.user_id} className="row">
              <MemberAvatar m={m} size={40} />
              <div className="grow">
                {m.display_name}
                {m.user_id === me.id ? ' (вы)' : ''}
                <small>{isOwner ? 'Создатель зоны' : m.status === 'ok' ? 'Участник' : 'Ждёт ответа на приглашение'}</small>
              </div>
              {zone.is_owner && !isOwner && (
                <ConfirmButton onConfirm={() => kick(m.user_id)} confirmLabel="Точно?">
                  {m.status === 'ok' ? 'Убрать' : 'Отозвать'}
                </ConfirmButton>
              )}
            </li>
          )
        })}
      </ul>

      <div className="sec-h">
        <h2>Файлы зоны</h2>
        {zone.is_owner && (
          <button className="mini" onClick={() => setGroupDialog({ group: null })}>
            <IconPlus /> Группа
          </button>
        )}
      </div>
      {loaded && files.length === 0 && (
        <ul className="wl-list vlist">
          <li className="empty">Пока здесь нет файлов. Добавьте свой, и участники смогут его открыть.</li>
        </ul>
      )}
      {zone.is_owner && groups.length === 0 && files.length > 0 && (
        <p className="hint-text">Совет: создайте группы зоны («Договоры», «Квитанции»), чтобы файлы участников лежали по смыслу.</p>
      )}
      {files.length > 0 &&
        groupSections(files, groups).map((sec) => (
          <div key={sec.group?.id ?? 'none'}>
            {groups.length > 0 && <GroupHeader group={sec.group} count={sec.items.length} onEdit={zone.is_owner && sec.group ? () => setGroupDialog({ group: sec.group }) : undefined} />}
            <ul className="wl-list vlist" style={{ marginTop: groups.length > 0 ? 8 : undefined }}>
              {sec.items.length === 0 && <li className="empty">В этой группе пока пусто.</li>}
              {sec.items.map((f, i) => (
                <li key={f.id} className="file">
                  <span className={`fi tint c-${zone.color}`} style={{ borderRadius: SHAPES[i % 4] }}>
                    {isImageName(f.name) ? <IconImage /> : <IconFile />}
                  </span>
                  <div className="t">
                    <b>{f.name}</b>
                    <div className="meta">
                      {f.mine ? 'Вы' : f.owner_name}, {new Date(f.created_at).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}. {fmtSize(f.size)}
                    </div>
                  </div>
                  <div className="fa">
                    {f.expires_at && (
                      <span className="st tint c-butter" title="Когда срок выйдет, файл исчезнет из зоны сам">
                        <IconClock /> {untilShort(f.expires_at)}
                      </span>
                    )}
                    {(f.mine || zone.is_owner) && <GroupSelect value={f.group_id} groups={groups} onChange={(gid) => void moveFile(f, gid)} label={`Группа файла ${f.name}`} />}
                    <a className="mini" href={downloadUrl(f.id)} download aria-label={`Скачать ${f.name}`}>
                      <IconDownload />
                    </a>
                    {(f.mine || zone.is_owner) && (
                      <ConfirmButton onConfirm={() => unshare(f)} confirmLabel="Точно?">
                        {f.mine ? 'Убрать из зоны' : 'Убрать'}
                      </ConfirmButton>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}

      <div className="fbtns" style={{ marginTop: 28 }}>
        {zone.is_owner && <button className="btn ghost" onClick={() => setDialog('edit')} aria-label="Переименовать"><span className="ib"><IconEdit /></span><span className="lbl">Переименовать</span></button>}
        <span className="sp" />
        {zone.is_owner ? (
          <ConfirmButton onConfirm={deleteZone} confirmLabel="Удалить навсегда?">Удалить зону</ConfirmButton>
        ) : (
          <ConfirmButton onConfirm={() => kick(me.id, true)} confirmLabel="Точно выйти?">Выйти из зоны</ConfirmButton>
        )}
      </div>

      <AddToZoneDialog open={dialog === 'add'} onClose={() => setDialog(null)} zone={zone} files={mine} groups={groups} onAdded={() => void load()} />
      <GroupFormDialog
        open={groupDialog !== null}
        onClose={() => setGroupDialog(null)}
        createUrl={`/vault/zones/${id}/groups/`}
        itemUrl={(gid) => `/vault/zone-groups/${gid}/`}
        group={groupDialog?.group}
        onSaved={(g, created) => {
          toast(created ? `Группа «${g.name}» создана` : 'Группа сохранена')
          kReact(created ? 'cheer' : 'nod')
          void load()
        }}
        onDeleted={() => {
          toast('Группа удалена. Файлы остались в зоне без группы')
          kReact('deleted')
          void load()
        }}
      />
      <ZoneFormDialog open={dialog === 'invite'} onClose={() => setDialog(null)} mode="invite" zone={zone} onDone={() => { toast('Приглашения отправлены'); kReact('invite') }} />
      <ZoneFormDialog open={dialog === 'edit'} onClose={() => setDialog(null)} mode="edit" zone={zone} />
    </section>
  )
}
