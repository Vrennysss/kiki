import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { api, errText } from '../api/client'
import type { User } from '../api/types'
import { KikiColors, Seg, Switch } from '../components/controls'
import { InstallPanel } from '../components/InstallPanel'
import { Person } from '../components/Person'
import { RemindersPanel } from '../components/RemindersPanel'
import { VARIANT_OPTIONS, type KikiConfig, type KikiMotion } from '../kiki'
import { useMyKiki } from '../kiki/hooks'
import { Kiki, type KikiHandle } from '../kiki/Kiki'
import { REACTION_CHIPS } from '../kiki/reactions'
import { kReact } from '../kiki/runtime'
import { BG_INTENSITIES, BG_STYLES, type BgConfig } from '../lib/background'
import { useAuth } from '../store/auth'
import { BG_ANIM_OPTIONS, DOT_MATRIX_OPTIONS, useUi } from '../store/ui'

const MOTION: [KikiMotion, string][] = [
  ['full', 'Живой'],
  ['calm', 'Спокойный'],
  ['off', 'Выключен'],
]

type SettingsTab = 'profile' | 'kiki' | 'notifications' | 'app'

const TABS: readonly { id: SettingsTab; label: string }[] = [
  { id: 'profile', label: 'Профиль' },
  { id: 'kiki', label: 'KIKI' },
  { id: 'notifications', label: 'Уведомления' },
  { id: 'app', label: 'Приложение' },
]

function parseTab(raw: string | null): SettingsTab {
  return TABS.some((t) => t.id === raw) ? (raw as SettingsTab) : 'profile'
}

export function Settings() {
  const user = useAuth((s) => s.user)!
  const kiki = useMyKiki()
  const prefs = user.prefs
  const savePrefs = useAuth((s) => s.savePrefs)
  const updateProfile = useAuth((s) => s.updateProfile)
  const logout = useAuth((s) => s.logout)
  const theme = useUi((s) => s.theme)
  const setTheme = useUi((s) => s.setTheme)
  const bg = useUi((s) => s.bg)
  const setBg = useUi((s) => s.setBg)
  const bgAnim = useUi((s) => s.bgAnim)
  const setBgAnim = useUi((s) => s.setBgAnim)
  const dotMatrix = useUi((s) => s.dotMatrix)
  const setDotMatrix = useUi((s) => s.setDotMatrix)
  const toast = useUi((s) => s.toast)
  const nav = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const preview = useRef<KikiHandle>(null)

  const tab = parseTab(searchParams.get('tab'))

  function selectTab(next: SettingsTab) {
    const params = new URLSearchParams(searchParams)
    if (next === 'profile') params.delete('tab')
    else params.set('tab', next)
    setSearchParams(params, { replace: true })
  }

  function changeBg(patch: Partial<BgConfig>) {
    const next: BgConfig = { ...bg, ...patch }
    setBg(next)
    void savePrefs({ bg: next })
  }

  function changeKiki(patch: Partial<KikiConfig>) {
    void savePrefs({ kiki: { ...kiki, ...patch } })
    preview.current?.play('cheer')
    kReact('cheer')
  }

  return (
    <section>
      <h1>Настройки</h1>
      <p className="sub">Профиль, оформление KIKI, уведомления и параметры приложения.</p>

      <div className="settings-tabs" role="tablist" aria-label="Разделы настроек">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`settings-tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`settings-panel-${t.id}`}
            className="settings-tab"
            onClick={() => selectTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div
        role="tabpanel"
        id={`settings-panel-${tab}`}
        aria-labelledby={`settings-tab-${tab}`}
      >
        {tab === 'profile' && (
          <>
            <div className="settings-grid">
              <ProfilePanel user={user} onSave={updateProfile} />
              <PasswordPanel onDone={() => toast('Пароль изменён')} />
            </div>
            <div className="fbtns" style={{ marginTop: 28 }}>
              <button
                className="btn ghost"
                onClick={async () => {
                  await logout()
                  nav('/login', { replace: true })
                }}
              >
                Выйти из аккаунта
              </button>
            </div>
          </>
        )}

        {tab === 'kiki' && (
          <div className="settings-grid">
            <div className="panel span">
              <h2>Мой KIKI</h2>
              <p className="sub">Каждый в семье оформляет своего KIKI по-своему. Остальные видят его рядом с вашим именем.</p>
              <div className="kset">
                <Kiki ref={preview} className="kpv" config={kiki} follows pokeable label="Ваш KIKI" />
                <div className="cfg">
                  <div className="r">
                    <span>Стиль</span>
                    <Seg value={kiki.variant} options={VARIANT_OPTIONS} onChange={(variant) => changeKiki({ variant })} label="Стиль" />
                  </div>
                  <div className="r">
                    <span>Свечение</span>
                    <KikiColors value={kiki.color} onChange={(color) => changeKiki({ color })} />
                  </div>
                  <div className="r">
                    <span>Движение</span>
                    <Seg value={prefs.motion ?? 'full'} options={MOTION} onChange={(motion) => void savePrefs({ motion })} label="Движение" />
                  </div>
                  <div className="trow">
                    <div>
                      Следит за курсором
                      <small>Глаза смотрят туда, куда вы двигаете мышь</small>
                    </div>
                    <Switch checked={prefs.follow ?? true} onChange={(follow) => void savePrefs({ follow })} label="Следить за курсором" />
                  </div>
                  <div className="trow">
                    <div>
                      Реагирует на события
                      <small>Радуется делам, пугается удаления, засыпает без вас</small>
                    </div>
                    <Switch checked={prefs.react ?? true} onChange={(react) => void savePrefs({ react })} label="Реагировать на события" />
                  </div>
                </div>
              </div>
            </div>

            <div className="panel span">
              <h2>Как KIKI реагирует</h2>
              <p className="sub">Нажмите, чтобы посмотреть на своём KIKI.</p>
              <div className="rxs">
                {REACTION_CHIPS.map(([text, name]) => (
                  <button key={name} className="mini" onClick={() => preview.current?.play(name)}>
                    {text}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'notifications' && (
          <div className="settings-grid">
            <RemindersPanel />
          </div>
        )}

        {tab === 'app' && (
          <div className="settings-grid">
            <div className="panel">
              <h2>Тема</h2>
              <div style={{ marginTop: 12 }}>
                <Seg
                  value={theme}
                  options={[['light', 'Светлая'], ['dark', 'OLED']] as const}
                  onChange={(t) => {
                    setTheme(t)
                    void savePrefs({ theme: t })
                  }}
                  label="Тема"
                />
              </div>
              <h2 style={{ marginTop: 22 }}>Эффект Dot-Matrix</h2>
              <p className="sub">LED-перфорация фона, KIKI, карточек, прогресса дня и отпусков.</p>
              <div style={{ marginTop: 12 }}>
                <Seg
                  value={dotMatrix}
                  options={DOT_MATRIX_OPTIONS}
                  onChange={(mode) => {
                    setDotMatrix(mode)
                    void savePrefs({ dotMatrix: mode })
                  }}
                  label="Эффект Dot-Matrix"
                />
              </div>
            </div>
            <InstallPanel />
            <div className="panel span">
              <h2>Фоновый визуал</h2>
              <p className="sub">Палитра фона подстраивается под свечение KIKI, а движение — под настройку «Движение» во вкладке KIKI.</p>
              <div className="bg-grid" role="group" aria-label="Фоновый визуал">
                {BG_STYLES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="bg-opt"
                    aria-pressed={bg.style === item.id}
                    onClick={() => changeBg({ style: item.id })}
                  >
                    <span className={`bg-pv bg-pv-${item.id}`} aria-hidden="true" />
                    <span className="bg-opt-t">
                      <b>{item.name}</b>
                      <small>{item.desc}</small>
                    </span>
                  </button>
                ))}
              </div>
              {bg.style !== 'none' && (
                <>
                  <div className="bg-int-row">
                    <span>Интенсивность</span>
                    <Seg
                      value={bg.intensity}
                      options={BG_INTENSITIES}
                      onChange={(intensity) => changeBg({ intensity })}
                      label="Интенсивность"
                    />
                  </div>
                  <div className="bg-int-row">
                    <span>Анимация фона</span>
                    <Seg
                      value={bgAnim ? 'on' : 'off'}
                      options={BG_ANIM_OPTIONS}
                      onChange={(v) => {
                        const next = v === 'on'
                        setBgAnim(next)
                        void savePrefs({ bg_anim: next })
                      }}
                      label="Анимация фона"
                    />
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

function ProfilePanel({ user, onSave }: { user: User; onSave: (p: { display_name: string }) => Promise<void> }) {
  const toast = useUi((s) => s.toast)
  const setUser = useAuth((s) => s.setUser)
  const [value, setValue] = useState(user.display_name)
  const [error, setError] = useState('')
  const [avatarBusy, setAvatarBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    try {
      await onSave({ display_name: value })
      toast('Имя сохранено')
      kReact('nod')
    } catch (err) {
      setError(errText(err))
    }
  }

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setError('')
    setAvatarBusy(true)
    try {
      const fd = new FormData()
      fd.append('file', file)
      const { data } = await api.post<User>('/auth/me/avatar/', fd)
      setUser(data)
      toast('Аватар обновлён')
      kReact('cheer')
    } catch (err) {
      setError(errText(err))
    } finally {
      setAvatarBusy(false)
    }
  }

  async function removeAvatar() {
    setError('')
    setAvatarBusy(true)
    try {
      const { data } = await api.delete<User>('/auth/me/avatar/')
      setUser(data)
      toast('Аватар удалён')
    } catch (err) {
      setError(errText(err))
    } finally {
      setAvatarBusy(false)
    }
  }

  return (
    <div className="panel">
      <h2>Профиль</h2>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 12 }}>
        <Person id={user.id} name={user.display_name} avatar={user.avatar} size={56} />
        <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={onFile} />
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn ghost" disabled={avatarBusy} onClick={() => fileRef.current?.click()}>
            Загрузить фото
          </button>
          {user.avatar && (
            <button type="button" className="btn ghost" disabled={avatarBusy} onClick={removeAvatar}>
              Убрать
            </button>
          )}
        </div>
      </div>
      <form onSubmit={submit}>
        <label className="fld">
          Имя
          <input value={value} onChange={(e) => setValue(e.target.value)} maxLength={60} required />
        </label>
        <label className="fld">
          Почта
          <input value={user.email} readOnly aria-readonly="true" />
          <span className="hint">Почта нужна для входа и не меняется.</span>
        </label>
        {error && <p className="form-error">{error}</p>}
        <div className="fbtns">
          <button className="btn" disabled={!value.trim() || value.trim() === user.display_name}>
            Сохранить имя
          </button>
        </div>
      </form>
    </div>
  )
}

function PasswordPanel({ onDone }: { onDone: () => void }) {
  const [oldPw, setOldPw] = useState('')
  const [newPw, setNewPw] = useState('')
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    try {
      await api.post('/auth/password', { old_password: oldPw, new_password: newPw })
      setOldPw('')
      setNewPw('')
      onDone()
    } catch (err) {
      setError(errText(err))
    }
  }

  return (
    <div className="panel">
      <h2>Пароль</h2>
      <form onSubmit={submit}>
        <label className="fld">
          Текущий пароль
          <input type="password" autoComplete="current-password" value={oldPw} onChange={(e) => setOldPw(e.target.value)} required />
        </label>
        <label className="fld">
          Новый пароль
          <input type="password" autoComplete="new-password" value={newPw} onChange={(e) => setNewPw(e.target.value)} minLength={8} required />
          <span className="hint">Не короче 8 символов, не только цифры.</span>
        </label>
        {error && <p className="form-error">{error}</p>}
        <div className="fbtns">
          <button className="btn">Сменить пароль</button>
        </div>
      </form>
    </div>
  )
}