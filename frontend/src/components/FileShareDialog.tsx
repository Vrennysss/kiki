import { api, errText } from '../api/client'
import type { VaultFile, Zone } from '../api/types'
import { kDenied, kReact } from '../kiki/runtime'
import { SHARE_DAYS, dayWord, nearestPreset } from '../lib/vault'
import { plural } from '../lib/dates'
import { useUi } from '../store/ui'
import { Dialog } from './Dialog'
import { Seg, Switch } from './controls'

interface Props {
  open: boolean
  onClose: () => void
  file: VaultFile
  /** Зоны, в которых я участвую (принял приглашение). */
  zones: Zone[]
  onChange: (file: VaultFile) => void
}

/** Поделиться своим файлом: в какие зоны он добавлен и на какой срок. */
export function FileShareDialog({ open, onClose, file, zones, onChange }: Props) {
  const toast = useUi((s) => s.toast)

  async function put(zone: Zone, days: number, message: string) {
    try {
      const { data } = await api.put<VaultFile>(`/vault/files/${file.id}/shares/${zone.id}/`, { expires_days: days })
      onChange(data)
      toast(message)
      return true
    } catch (e) {
      toast(errText(e))
      kDenied()
      return false
    }
  }

  async function turnOff(zone: Zone) {
    try {
      await api.delete(`/vault/files/${file.id}/shares/${zone.id}/`)
      onChange({ ...file, shares: file.shares.filter((s) => s.zone_id !== zone.id) })
      toast('Доступ закрыт')
      kReact('nod')
    } catch (e) {
      toast(errText(e))
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title="Поделиться файлом">
      <div className="dh">
        <div>
          <h2>Поделиться файлом</h2>
          <p className="sub" style={{ marginTop: 4, overflowWrap: 'anywhere' }}>{file.name}</p>
        </div>
        <button className="btn ghost" onClick={onClose} style={{ height: 40, padding: '0 16px' }}>
          Готово
        </button>
      </div>

      {zones.length === 0 ? (
        <p className="empty">У вас пока нет зон. Создайте зону на вкладке «Зоны», чтобы делиться файлами.</p>
      ) : (
        zones.map((zone) => {
          const share = file.shares.find((s) => s.zone_id === zone.id)
          const active = !!share && !share.expired
          const members = zone.members.filter((m) => m.status === 'ok').length
          return (
            <div key={zone.id} className="shrow">
              <div className="srow">
                <div>
                  <i className={`dot c-${zone.color}`} />
                  <div>
                    {zone.name}
                    <small>{plural(members, 'участник', 'участника', 'участников')}</small>
                  </div>
                </div>
                <Switch
                  checked={active}
                  label={zone.name}
                  onChange={(on) => {
                    if (on) void put(zone, 7, 'Файл доступен в зоне на 7 дней').then((ok) => ok && kReact('upload'))
                    else void turnOff(zone)
                  }}
                />
              </div>
              {share && (
                <>
                  <div className="opts">
                    <Seg
                      value={(share.expired ? '7' : nearestPreset(share.expires_at)) as '0' | '1' | '7' | '30'}
                      options={SHARE_DAYS as unknown as readonly (readonly ['0' | '1' | '7' | '30', string])[]}
                      onChange={(v) => void put(zone, Number(v), v === '0' ? 'Доступ теперь постоянный' : 'Срок обновлён')}
                      label="Срок доступа"
                    />
                  </div>
                  <p className="safe">
                    {share.expired
                      ? `Срок вышел ${dayWord(share.expires_at!)}. Выберите новый, и участники снова увидят файл.`
                      : share.expires_at
                        ? `Доступ закончится ${dayWord(share.expires_at)}.`
                        : 'Доступ действует, пока вы его не уберёте.'}
                  </p>
                </>
              )}
            </div>
          )
        })
      )}
      <p className="safe">
        Когда срок закончится, доступ исчезнет сам, а файл останется у вас. Если убрать файл из зоны, участники потеряют к нему доступ.
        Копии, которые они уже скачали, останутся у них.
      </p>
    </Dialog>
  )
}
