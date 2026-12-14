import { useState } from 'react'
import { api, errText } from '../api/client'
import type { FileGroup, VaultFile, Zone } from '../api/types'
import { kReact } from '../kiki/runtime'
import { SHARE_DAYS, dayWord, fmtSize } from '../lib/vault'
import { useUi } from '../store/ui'
import { Dialog } from './Dialog'
import { GroupSelect } from './GroupBits'
import { Seg } from './controls'
import { IconFile } from './Icons'

interface Props {
  open: boolean
  onClose: () => void
  zone: Zone
  /** Все мои файлы: те, что уже в зоне, диалог пропускает сам. */
  files: VaultFile[]
  /** Группы зоны: файл можно сразу положить в одну из них. */
  groups?: FileGroup[]
  onAdded: () => void
}

/** Добавить свои файлы в зону: насовсем или на срок. */
export function AddToZoneDialog({ open, onClose, zone, files, groups = [], onAdded }: Props) {
  const toast = useUi((s) => s.toast)
  const [days, setDays] = useState<'0' | '1' | '7' | '30'>('7')
  const [group, setGroup] = useState<number | null>(null)
  const free = files.filter((f) => !f.shares.some((s) => s.zone_id === zone.id && !s.expired))

  async function add(file: VaultFile) {
    try {
      await api.put(`/vault/files/${file.id}/shares/${zone.id}/`, { expires_days: Number(days), ...(groups.length > 0 ? { group_id: group } : {}) })
      const until = days === '0' ? '' : ` до ${dayWord(new Date(Date.now() + Number(days) * 86_400_000).toISOString())}`
      toast(`Файл доступен участникам${until}`)
      kReact('upload')
      onAdded()
    } catch (e) {
      toast(errText(e))
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title="Добавить мои файлы">
      <div className="dh">
        <div>
          <h2>Добавить мои файлы</h2>
          <p className="sub" style={{ marginTop: 4 }}>Зона «{zone.name}»</p>
        </div>
        <button className="btn ghost" onClick={onClose} style={{ height: 40, padding: '0 16px' }}>
          Готово
        </button>
      </div>
      <div className="opts">
        <span>Доступ</span>
        <Seg value={days} options={SHARE_DAYS as unknown as readonly (readonly ['0' | '1' | '7' | '30', string])[]} onChange={setDays} label="Срок доступа" />
      </div>
      {groups.length > 0 && (
        <div className="opts">
          <span>Группа</span>
          <GroupSelect value={group} groups={groups} onChange={setGroup} label="Группа в зоне" />
        </div>
      )}
      <div style={{ marginTop: 8 }}>
        {free.length === 0 ? (
          <p className="empty">{files.length === 0 ? 'У вас пока нет файлов. Загрузите их на вкладке «Мои файлы».' : 'Все ваши файлы уже в этой зоне.'}</p>
        ) : (
          free.map((f) => (
            <div key={f.id} className="file" style={{ padding: '8px 0' }}>
              <span className={`fi tint c-${zone.color}`}><IconFile /></span>
              <div className="t">
                <b>{f.name}</b>
                <div className="meta">{fmtSize(f.size)}</div>
              </div>
              <button className="mini go" onClick={() => void add(f)}>Добавить</button>
            </div>
          ))
        )}
      </div>
      <p className="safe">Файл останется вашим. Убрать его из зоны можно в любой момент.</p>
    </Dialog>
  )
}
