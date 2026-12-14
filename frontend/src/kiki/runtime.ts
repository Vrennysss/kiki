import { setKikiGlobals, type KikiInstance, type KikiMotion } from './index'
import { RX, type ReactionName } from './reactions'

interface Entry {
  k: KikiInstance
  companion: boolean // реагирует на события приложения
  follows: boolean // смотрит за курсором
}

const entries = new Set<Entry>()
const state = { motion: 'full' as KikiMotion, follow: true, react: true }
let rxLog: number[] = []
let denyLog: number[] = []
let lastActivity = Date.now()
let asleep = false
let boredShown = false

export function registerKiki(k: KikiInstance, opts: { companion?: boolean; follows?: boolean } = {}) {
  const e: Entry = { k, companion: !!opts.companion, follows: !!opts.follows }
  entries.add(e)
  k.setMotion(state.motion)
  return () => {
    entries.delete(e)
  }
}

/** Применяет пользовательские настройки движения ко всем KIKI на экране. */
export function applyKikiPrefs(p: { motion?: KikiMotion; follow?: boolean; react?: boolean }) {
  if (p.motion) state.motion = p.motion
  if (p.follow !== undefined) state.follow = p.follow
  if (p.react !== undefined) state.react = p.react
  setKikiGlobals({ motion: state.motion, follow: state.follow })
  entries.forEach(({ k }) => k.setMotion(state.motion))
}

export function kReact(name: ReactionName) {
  if (!state.react) return
  const now = Date.now()
  rxLog = rxLog.filter((t) => now - t < 3000)
  rxLog.push(now)
  let n = name
  if (rxLog.length >= 5 && n !== 'dizzy') {
    n = 'dizzy'
    rxLog = []
  }
  entries.forEach((e) => {
    if (e.companion) void e.k.play(RX[n])
  })
}

/** Повторяющаяся ошибка раздражает: с третьей подряд KIKI сердится. */
export function kDenied() {
  const now = Date.now()
  denyLog = denyLog.filter((t) => now - t < 10000)
  denyLog.push(now)
  kReact(denyLog.length >= 3 ? 'annoyed' : 'denied')
}

function markActivity() {
  lastActivity = Date.now()
  boredShown = false
  if (asleep) {
    asleep = false
    if (state.react)
      entries.forEach((e) => {
        if (e.companion) void e.k.play(RX.wake)
      })
  }
}

let started = false
/** Глаза следят за курсором, а без вас KIKI скучает и засыпает. Запускается один раз. */
export function startKikiRuntime() {
  if (started) return
  started = true
  for (const ev of ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const) {
    addEventListener(ev, markActivity, { passive: true })
  }
  let raf = 0
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return
    markActivity()
    if (!state.follow || raf) return
    raf = requestAnimationFrame(() => {
      raf = 0
      entries.forEach(({ k, follows }) => {
        if (!follows || k.busy || !k.host.isConnected || !(k.host as HTMLElement).offsetParent) return
        const r = k.host.getBoundingClientRect()
        const dx = e.clientX - (r.left + r.width / 2)
        const dy = e.clientY - (r.top + r.height / 2)
        const d = Math.hypot(dx, dy) || 1
        const m = Math.min(1, d / 160)
        k.lastMove = Date.now()
        k.look((dx / d) * m, (dy / d) * m)
      })
    })
  })
  setInterval(() => {
    if (!state.react || document.hidden) return
    const idle = Date.now() - lastActivity
    if (idle > 90000 && !asleep) {
      asleep = true
      entries.forEach((e) => {
        if (e.companion) void e.k.play(RX.sleep)
      })
    } else if (idle > 45000 && !boredShown && !asleep) {
      boredShown = true
      entries.forEach((e) => {
        if (e.companion) void e.k.play(RX.bored)
      })
    }
  }, 5000)
}
