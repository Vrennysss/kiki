import { useCallback, useEffect, useState } from 'react'
import { api, errText } from '../api/client'
import type { PushDeviceInfo, ReminderPrefs, RemindersInfo } from '../api/types'
import { ConfirmButton } from './ConfirmButton'
import { Switch } from './controls'
import { kDenied, kReact } from '../kiki/runtime'
import { deviceName, currentSubscription, pushSupport, subscribe, unsubscribe, type SubscriptionData } from '../lib/push'
import { useUi } from '../store/ui'
import { TimeField } from './TimeField'

const LEADS: [number, string][] = [
  [0, 'Не напоминать'],
  [5, 'За 5 минут'],
  [10, 'За 10 минут'],
  [15, 'За 15 минут'],
  [30, 'За 30 минут'],
  [60, 'За час'],
  [120, 'За 2 часа'],
  [1440, 'За сутки'],
]

const browserZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone

export function RemindersPanel() {
  const toast = useUi((s) => s.toast)
  const support = pushSupport()
  const [info, setInfo] = useState<RemindersInfo | null>(null)
  const [thisId, setThisId] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [permission, setPermission] = useState<NotificationPermission>(() => (support === 'ok' ? Notification.permission : 'default'))

  const register = useCallback(async (sub: SubscriptionData) => {
    const { data } = await api.post<PushDeviceInfo>('/reminders/devices/', { ...sub, name: deviceName(), timezone: browserZone() })
    return data.id
  }, [])

  const load = useCallback(async () => {
    try {
      let { data } = await api.get<RemindersInfo>('/reminders/')
      const sub = support === 'ok' ? await currentSubscription() : null
      if (sub) {
        // Подписка браузера могла пережить вход под другим человеком или потерю записи на сервере: сверяем.
        const json = sub.toJSON()
        const id = await register({ endpoint: sub.endpoint, p256dh: json.keys?.p256dh ?? '', auth: json.keys?.auth ?? '' })
        setThisId(id)
        ;({ data } = await api.get<RemindersInfo>('/reminders/'))
      } else {
        setThisId(null)
      }
      setInfo(data)
    } catch {
      setInfo(null)
    }
  }, [register, support])

  useEffect(() => {
    void load()
  }, [load])

  async function savePrefs(patch: Partial<ReminderPrefs>) {
    if (!info) return
    setInfo({ ...info, prefs: { ...info.prefs, ...patch } })
    try {
      const { data } = await api.patch<ReminderPrefs>('/reminders/prefs/', patch)
      setInfo((cur) => (cur ? { ...cur, prefs: data } : cur))
    } catch (e) {
      toast(errText(e))
      void load()
    }
  }

  async function enable() {
    if (!info) return
    setBusy(true)
    try {
      const sub = await subscribe(info.public_key)
      setThisId(await register(sub))
      toast('Уведомления включены')
      kReact('cheer')
      await load()
    } catch (e) {
      const msg = e instanceof Error ? e.message : ''
      if (msg === 'denied') toast('Уведомления запрещены в браузере. Разрешите их в настройках сайта')
      else if (msg !== 'dismissed') toast(errText(e, 'Не удалось включить уведомления в этом браузере'))
      kDenied()
    } finally {
      if (support === 'ok') setPermission(Notification.permission)
      setBusy(false)
    }
  }

  async function disable() {
    setBusy(true)
    try {
      const id = thisId
      await unsubscribe()
      if (id) await api.delete(`/reminders/devices/${id}/`)
      kReact('deleted')
      toast('На этом устройстве уведомления выключены')
      await load()
    } catch (e) {
      toast(errText(e))
    } finally {
      setBusy(false)
    }
  }

  async function test(id: number) {
    try {
      const { data } = await api.post<{ sent: boolean }>(`/reminders/devices/${id}/test/`)
      if (data.sent) {
        kReact('remind')
        toast('Отправили. Уведомление должно прийти через секунду')
      } else {
        toast('Не удалось доставить. Попробуйте включить уведомления заново')
        kDenied()
      }
    } catch (e) {
      toast(errText(e))
    }
  }

  async function removeDevice(id: number) {
    try {
      await api.delete(`/reminders/devices/${id}/`)
      toast('Устройство убрано')
      kReact('deleted')
      await load()
    } catch (e) {
      toast(errText(e))
    }
  }

  const prefs = info?.prefs
  const others = info?.devices.filter((d) => d.id !== thisId) ?? []
  const subscribed = thisId !== null

  return (
    <div className="panel">
      <h2>Напоминания</h2>
      <p className="sub">KIKI пришлёт уведомление, даже когда сайт закрыт: перед событием и утренней сводкой на день.</p>

      <div className="trow" style={{ marginTop: 16 }}>
        <div>
          Уведомления на этом устройстве
          <small>
            {support === 'insecure' && 'Работает только на сайте с https. Откройте KIKI по адресу с замочком.'}
            {support === 'unsupported' && 'Этот браузер не умеет присылать уведомления. На iPhone добавьте KIKI на экран «Домой» и откройте оттуда.'}
            {support === 'ok' && permission === 'denied' && 'Браузер блокирует уведомления. Разрешите их в настройках сайта и обновите страницу.'}
            {support === 'ok' && permission !== 'denied' && (subscribed ? 'Включены' : 'Выключены')}
          </small>
        </div>
        {support === 'ok' && permission !== 'denied' && (
          <div className="acts">
            {subscribed && (
              <button className="mini" onClick={() => thisId && test(thisId)}>
                Проверить
              </button>
            )}
            {subscribed ? (
              <button className="mini" disabled={busy} onClick={disable}>
                Выключить
              </button>
            ) : (
              <button className="btn" disabled={busy || !info} onClick={enable}>
                Включить
              </button>
            )}
          </div>
        )}
      </div>

      {prefs && (
        <>
          <label className="fld" style={{ marginTop: 18 }}>
            Напоминать о событиях
            <select value={prefs.event_lead} onChange={(e) => void savePrefs({ event_lead: Number(e.target.value) })}>
              {LEADS.map(([v, text]) => (
                <option key={v} value={v}>
                  {text}
                </option>
              ))}
            </select>
            <span className="hint">События на весь день и скрытые календари не напоминают, они попадают в утреннюю сводку.</span>
          </label>

          <div className="trow" style={{ marginTop: 16 }}>
            <div>
              Утренняя сводка
              <small>Сколько сегодня событий и дел. Если день пустой, KIKI промолчит</small>
            </div>
            <div className="acts">
              {prefs.digest_on && (
                <TimeField label="Время сводки" value={prefs.digest_time} step={15} onChange={(t) => void savePrefs({ digest_time: t })} />
              )}
              <Switch checked={prefs.digest_on} onChange={(digest_on) => void savePrefs({ digest_on })} label="Утренняя сводка" />
            </div>
          </div>

          {subscribed && prefs.timezone !== browserZone() && (
            <p className="hint-text">
              Время считается по поясу {prefs.timezone}, а на этом устройстве {browserZone()}.{' '}
              <button className="mini" onClick={() => void savePrefs({ timezone: browserZone() })}>
                Использовать этот
              </button>
            </p>
          )}
        </>
      )}

      {others.length > 0 && (
        <>
          <h3 style={{ marginTop: 22 }}>Другие устройства</h3>
          <ul className="list">
            {others.map((d) => (
              <li key={d.id} className="row">
                <div className="grow">
                  {d.name || 'Устройство'}
                  <small>Подключено {new Date(d.created_at).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}</small>
                </div>
                <button className="mini" onClick={() => test(d.id)}>
                  Проверить
                </button>
                <ConfirmButton onConfirm={() => removeDevice(d.id)} confirmLabel="Точно?">
                  Убрать
                </ConfirmButton>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
