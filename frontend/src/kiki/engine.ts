// @ts-nocheck
/*
 * Движок KIKI: чёрная дыра и тёмный неон OLED (перенесён из mockups/kiki-blackhole.html).
 * 3 варианта: horizon («Неоновый горизонт»), gargantua («Гаргантюа Неон»), singularity («Сингулярность Мини»).
 * 5 палитр неона: oled, led, cyber, gargantua, uv.
 */
const SVG_NS = 'http://www.w3.org/2000/svg'
const $ = (s, r = document) => r.querySelector(s)

export const KS = { life: true, follow: true, motion: 'full' }

/** Конфетти летит от KIKI через весь экран. */
export function confettiFrom(k, n) {
  let layer = document.getElementById('kcf')
  if (!layer) {
    layer = document.createElement('div')
    layer.id = 'kcf'
    layer.setAttribute('aria-hidden', 'true')
    document.body.appendChild(layer)
  }
  const r = k.host.getBoundingClientRect()
  const cx = r.left + r.width / 2
  const cy = r.top + r.height * 0.4
  const cols = ['#D5C6FA', '#9F85FF', '#7DF9FF', '#C77DFF', '#FFB86C', '#FF6FB5']
  for (let i = 0; i < n; i++) {
    const p = document.createElement('span')
    const sz = 7 + Math.random() * 8
    p.className = 'kcf'
    p.style.cssText = `left:${cx}px;top:${cy}px;width:${sz}px;height:${sz * (Math.random() < 0.5 ? 1 : 0.55)}px;background:${cols[i % 6]};border-radius:${Math.random() < 0.5 ? '50%' : '3px'}`
    layer.appendChild(p)
    const bias = cx < 220 ? 0.12 : 0.5
    const dx = (Math.random() - bias) * 420
    const dy = -(50 + Math.random() * 170)
    const rot = Math.random() * 540 - 270
    if (typeof p.animate === 'function') {
      p.animate(
        [
          { transform: 'translate(0,0) rotate(0)', opacity: 1 },
          { transform: `translate(${dx * 0.7}px,${dy}px) rotate(${rot / 2}deg)`, opacity: 1, offset: 0.45 },
          { transform: `translate(${dx}px,${dy + 220}px) rotate(${rot}deg)`, opacity: 0 },
        ],
        { duration: 1200 + Math.random() * 800, easing: 'cubic-bezier(.2,.7,.3,1)' },
      ).onfinish = () => p.remove()
    } else {
      p.remove()
    }
  }
}

const COLORS = {
  oled: {
    n: 'Сирень OLED',
    body: '#060610',
    stroke: '#D5C6FA',
    c1: '#D5C6FA',
    c2: '#9F85FF',
    deep: '#5D3AE8',
    hot: '#F5F0FF',
    c1Light: '#7E57F2',
    c2Light: '#5532CC',
    hotLight: '#F3EEFF',
  },
  led: {
    n: 'Тёплый LED',
    body: '#060610',
    stroke: '#FFF4E0',
    c1: '#FFF4E0',
    c2: '#FF9E57',
    deep: '#D8621E',
    hot: '#FFFDF8',
    c1Light: '#C96A1B',
    c2Light: '#9E470D',
    hotLight: '#FFFBF2',
  },
  cyber: {
    n: 'Кибер-неон',
    body: '#060610',
    stroke: '#7DF9FF',
    c1: '#7DF9FF',
    c2: '#C77DFF',
    deep: '#00A8CC',
    hot: '#E8FFFF',
    c1Light: '#0093B5',
    c2Light: '#8B3DFF',
    hotLight: '#E8FBFF',
  },
  gargantua: {
    n: 'Гаргантюа',
    body: '#060610',
    stroke: '#FFB86C',
    c1: '#FFB86C',
    c2: '#FF6FB5',
    deep: '#FF5E3A',
    hot: '#FFF2DF',
    c1Light: '#DC7619',
    c2Light: '#D63384',
    hotLight: '#FFF5E8',
  },
  uv: {
    n: 'Ультрафиолет',
    body: '#060610',
    stroke: '#B388FF',
    c1: '#B388FF',
    c2: '#FF5CA8',
    deep: '#7928E8',
    hot: '#FCE8FF',
    c1Light: '#7B3FE4',
    c2Light: '#D81B7A',
    hotLight: '#FCEBFF',
  },
}

const VARIANTS = [
  ['horizon', 'Неоновый горизонт'],
  ['gargantua', 'Гаргантюа Неон'],
  ['singularity', 'Сингулярность Мини'],
]

/* ---- 16 точек силуэта капли KIKI ---- */
const N = 16
const BASE = [42.5, 43.2, 44.2, 43.4, 44.2, 45.2, 45.0, 44.0, 43.8, 44.0, 45.0, 45.2, 44.2, 43.4, 44.2, 43.2]
const COS = []
const SIN = []
for (let i = 0; i < N; i++) {
  const a = -Math.PI / 2 + (i * 2 * Math.PI) / N
  COS.push(Math.cos(a))
  SIN.push(Math.sin(a))
}

const SHAPES = {
  rest: { sx: 1, sy: 1, fy: 0 },
  squash: { sx: 1.12, sy: 0.86, fy: 0 },
  stretch: { sx: 0.92, sy: 1.12, fy: 0 },
  shrink: { sx: 0.84, sy: 0.84, fy: 0 },
  inflate: { sx: 1.1, sy: 1.1, fy: 0 },
  droop: { sx: 1.05, sy: 0.94, fy: 1.5 },
  melt: { sx: 1.14, sy: 0.84, fy: 2.5 },
  spiky: { sx: 0.96, sy: 1.02, fy: 0 },
  puff: { sx: 1.06, sy: 1.03, fy: 0 },
}

const EMO = {
  neutral: {},
  happy: { mode: 'happy', disk: 2.25, glow: 1.48 },
  laugh: { mode: 'happy', disk: 2.6, glow: 1.65, flash: true },
  love: { mode: 'happy', disk: 1.9, glow: 1.55 },
  sparkle: { mode: 'happy', disk: 2.5, glow: 1.75, sh: 'stretch', flash: true },
  surprised: { mode: 'notify', disk: 1.55, glow: 1.35, sh: 'stretch' },
  scared: { mode: 'notify', disk: 1.8, glow: 1.2, sh: 'spiky', noise: 0.9 },
  angry: { mode: 'angry', disk: 1.7, glow: 1.3, sh: 'puff', noise: 0.35 },
  sad: { mode: 'sad', disk: 0.45, glow: 0.72, sh: 'melt', look: [0, 0.6] },
  thinking: { mode: 'thinking', disk: 0.32, glow: 0.86, tilt: 3.2, look: [0.84, -0.84] },
  shy: { mode: 'shy', disk: 0.65, glow: 0.9, sh: 'shrink', look: [-0.85, 0.55] },
  bored: { mode: 'bored', disk: 0.4, glow: 0.7, sh: 'droop', look: [-0.8, 0.3] },
  suspicious: { mode: 'thinking', disk: 0.55, glow: 0.88, look: [0.85, 0] },
  sleepy: { mode: 'sleep', disk: 0.3, glow: 0.55, sh: 'droop' },
  sleep: { mode: 'sleep', disk: 0.22, glow: 0.44, sh: 'droop' },
  cool: { mode: 'wink', disk: 1.3, glow: 1.25 },
  dizzy: { mode: 'dizzy', disk: 2.4, glow: 1.4 },
}

const CANCEL = {}
let uidSeq = 0

/** Яркость частицы по глубине: плавно от задней (back) к передней (front) половине орбиты.
 *  Раньше яркость прыгала 0.5→0.95 ровно в момент перехода за горизонт — точка «моргала» дважды за оборот. */
function depthMix(angle: number, back: number, front: number): number {
  const k = Math.min(1, Math.max(0, (Math.sin(angle) + 0.35) / 0.7))
  return back + (front - back) * k * k * (3 - 2 * k)
}

function lerp(a, b, t) {
  return a + (b - a) * t
}
function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v))
}

function buildSmoothPath(pts) {
  let d = `M${pts[0][0].toFixed(2)} ${pts[0][1].toFixed(2)}`
  for (let i = 0; i < N; i++) {
    const p0 = pts[(i + N - 1) % N]
    const p1 = pts[i]
    const p2 = pts[(i + 1) % N]
    const p3 = pts[(i + 2) % N]
    const c1x = p1[0] + (p2[0] - p0[0]) / 6
    const c1y = p1[1] + (p2[1] - p0[1]) / 6
    const c2x = p2[0] - (p3[0] - p1[0]) / 6
    const c2y = p2[1] - (p3[1] - p1[1]) / 6
    d += `C${c1x.toFixed(2)} ${c1y.toFixed(2)} ${c2x.toFixed(2)} ${c2y.toFixed(2)} ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}`
  }
  return d + 'Z'
}

function buildScaledPath(pts, cx, cy, scale) {
  const scaled = pts.map(([x, y]) => [cx + (x - cx) * scale, cy + (y - cy) * scale])
  return buildSmoothPath(scaled)
}

function elNS(tag, attrs) {
  const node = document.createElementNS(SVG_NS, tag)
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v))
  return node
}

function setAttr(el, attr, val) {
  const s = String(val)
  let c = el.__a
  if (!c) c = el.__a = Object.create(null)
  if (c[attr] === s) return
  c[attr] = s
  el.setAttribute(attr, s)
}

function isLightTheme() {
  return document.documentElement.dataset.theme !== 'dark'
}

function readDmMode() {
  const dm = document.documentElement.dataset.dm
  return dm === 'off' || dm === 'low' || dm === 'high' ? dm : 'high'
}

function prefersReducedMotion() {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

function isCoarsePointer() {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches
}

const activeKikis = new Set()

export function syncKikiDotMatrix() {
  activeKikis.forEach((k) => k.applyDotMatrix())
}
let kikiScrolling = false
let kikiScrollTimer = 0
let kikiScrollHooked = false

function onKikiScroll() {
  if (!kikiScrolling) {
    kikiScrolling = true
    activeKikis.forEach((k) => {
      k.fl?.classList.add('k-scroll-pause')
      k.syncLoop()
    })
  }
  window.clearTimeout(kikiScrollTimer)
  kikiScrollTimer = window.setTimeout(() => {
    kikiScrolling = false
    activeKikis.forEach((k) => {
      k.fl?.classList.remove('k-scroll-pause')
      k.syncLoop()
    })
  }, 160)
}

function hookKikiScroll(k) {
  activeKikis.add(k)
  if (!kikiScrollHooked && typeof window !== 'undefined') {
    kikiScrollHooked = true
    window.addEventListener('scroll', onKikiScroll, { passive: true })
  }
}

function unhookKikiScroll(k) {
  activeKikis.delete(k)
  if (activeKikis.size === 0 && kikiScrollHooked && typeof window !== 'undefined') {
    kikiScrollHooked = false
    window.removeEventListener('scroll', onKikiScroll)
    window.clearTimeout(kikiScrollTimer)
    kikiScrolling = false
  }
}

class Kiki {
  constructor(host, cfg) {
    this.host = host
    host.classList.add('kwrap')
    this.dead = false
    this.tok = 0
    this.cur = 0
    this.busy = false
    this.lastMove = 0
    this.emoName = 'neutral'
    this.bellOn = false
    this.closedEyes = false
    this.winkClass = false
    this.motion = prefersReducedMotion() ? 'off' : KS.motion
    this.rafId = 0
    this.lastTs = 0
    this.minFrameMs = isCoarsePointer() ? 1000 / 30 : 0
    this.noise = 0
    this.osc = []
    this.P = {
      sxm: { x: 1, v: 0, t: 1 },
      sym: { x: 1, v: 0, t: 1 },
      fy: { x: 0, v: 0, t: 0 },
    }
    this.lookCur = { x: 0, y: 0 }
    this.lookTarget = { x: 0, y: 0 }
    this.blinkUntil = 0
    this.flashStart = -1
    this.impulseStart = -1
    this.diskBoost = 1
    this.glowBoost = 1
    this.tiltDeg = 0
    this.clock = (++uidSeq) * 0.45
    this.lastLight = null
    this.lastDm = null
    this.visible = true
    this.timers = new Set()
    this.io = null
    this.onVis = () => this.syncLoop()
    this.cfg = {
      variant: cfg?.variant && VARIANTS.some(([v]) => v === cfg.variant) ? cfg.variant : 'horizon',
      color: cfg?.color && COLORS[cfg.color] ? cfg.color : 'oled',
    }
    this.buildDom()
    this.applyColors()
    this.applyDotMatrix()
    this.step(performance.now(), 0)
    hookKikiScroll(this)
    document.addEventListener('visibilitychange', this.onVis)
    if (typeof IntersectionObserver === 'function') {
      this.io = new IntersectionObserver((entries) => {
        const entry = entries[entries.length - 1]
        if (!entry) return
        const next = entry.isIntersecting
        if (next === this.visible) return
        this.visible = next
        this.syncLoop()
      })
      this.io.observe(this.host)
    }
    this.setMotion(this.motion)
    this.lifeLoops()
  }

  buildDom() {
    const uid = `bh${++uidSeq}`
    const variant = this.cfg.variant
    const w = this.host.clientWidth || 0
    const isTiny = w > 0 && w <= 42
    const isMini = w > 0 && w <= 72

    let viewBox = '-38 -38 176 176'
    if (variant === 'singularity') {
      viewBox = isMini ? '-24 -24 148 148' : '-34 -34 168 168'
    } else if (isMini) {
      viewBox = '-36 -36 172 172'
    }

    this.bodyScale = variant === 'gargantua' ? { r: 0.94, sx: 1.03, sy: 0.955 } : { r: 1.0, sx: 1.0, sy: 1.0 }
    this.isTiny = isTiny
    const isLarge = w >= 110 || this.host.classList.contains('kpv') || this.host.classList.contains('auth-k')
    const ledStep = isLarge ? 4.4 : isTiny ? 6.2 : 5.4
    const ledDotR = isLarge ? 1.55 : isTiny ? 2.1 : 1.85
    const eyeStep = isLarge ? 3.2 : isTiny ? 4.2 : 3.8
    const eyeDotR = isLarge ? 1.12 : isTiny ? 1.45 : 1.32
    this.uid = uid
    this.ledDotR = ledDotR
    this.eyeDotR = eyeDotR
    const photonStrokeW =
      variant === 'singularity'
        ? isTiny ? 2.45 : isMini ? 2.15 : 1.85
        : isTiny ? 2.35 : isMini ? 2.05 : 1.75
    const outerRingStrokeW = isTiny ? 1.55 : isMini ? 1.35 : 1.15
    const eyeRx = variant === 'singularity' ? (isTiny ? 5.1 : 4.8) : 4.45
    const eyeRy = variant === 'singularity' ? (isTiny ? 7.1 : 6.75) : 6.45
    const auraR = variant === 'gargantua' ? 76 : variant === 'horizon' ? 68 : 58

    const eyeGlowRx = (eyeRx + 2.2).toFixed(2)
    const eyeGlowRy = (eyeRy + 2.2).toFixed(2)

    this.host.innerHTML = `<div class="fl"><div class="kk"><svg class="bh-svg" viewBox="${viewBox}" role="img" aria-label="KIKI">
      <defs>
        <radialGradient id="${uid}-shadowGrad" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#1c123a" stop-opacity="0.75"/>
          <stop offset="60%" stop-color="#1c123a" stop-opacity="0.35"/>
          <stop offset="100%" stop-color="#1c123a" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="${uid}-coreGrad" cx="48%" cy="44%" r="58%">
          <stop offset="0%" stop-color="#010104"/>
          <stop offset="68%" stop-color="#030308"/>
          <stop offset="90%" stop-color="#060610"/>
          <stop offset="100%" class="sg-rim" stop-color="#191330"/>
        </radialGradient>
        <radialGradient id="${uid}-auraGrad" cx="50%" cy="51%" r="50%">
          <stop offset="28%" class="sg-c2" stop-color="#9F85FF" stop-opacity="0.48"/>
          <stop offset="62%" class="sg-deep" stop-color="#5D3AE8" stop-opacity="0.18"/>
          <stop offset="100%" class="sg-deep" stop-color="#5D3AE8" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="${uid}-photonGrad" x1="12%" y1="8%" x2="88%" y2="92%">
          <stop offset="0%" class="sg-hot" stop-color="#F5F0FF"/>
          <stop offset="48%" class="sg-c1" stop-color="#D5C6FA"/>
          <stop offset="100%" class="sg-c2" stop-color="#9F85FF"/>
        </linearGradient>
        <linearGradient id="${uid}-diskBackGrad" x1="0%" y1="50%" x2="100%" y2="50%">
          <stop offset="0%" class="sg-c2" stop-color="#9F85FF" stop-opacity="0.55"/>
          <stop offset="50%" class="sg-c1" stop-color="#D5C6FA" stop-opacity="0.88"/>
          <stop offset="100%" class="sg-c2" stop-color="#9F85FF" stop-opacity="0.45"/>
        </linearGradient>
        <linearGradient id="${uid}-diskFrontGrad" x1="0%" y1="50%" x2="100%" y2="50%">
          <stop offset="0%" class="sg-c2" stop-color="#9F85FF" stop-opacity="0.65"/>
          <stop offset="24%" class="sg-hot" stop-color="#F5F0FF" stop-opacity="0.98"/>
          <stop offset="58%" class="sg-c1" stop-color="#D5C6FA" stop-opacity="0.96"/>
          <stop offset="100%" class="sg-c2" stop-color="#9F85FF" stop-opacity="0.58"/>
        </linearGradient>
        <linearGradient id="${uid}-lensGrad" x1="8%" y1="0%" x2="92%" y2="100%">
          <stop offset="0%" class="sg-c2" stop-color="#9F85FF"/>
          <stop offset="42%" class="sg-hot" stop-color="#F5F0FF"/>
          <stop offset="76%" class="sg-c1" stop-color="#D5C6FA"/>
          <stop offset="100%" class="sg-c2" stop-color="#9F85FF"/>
        </linearGradient>
        <linearGradient id="${uid}-outerRingGrad" x1="0%" y1="15%" x2="100%" y2="85%">
          <stop offset="0%" class="sg-c1" stop-color="#D5C6FA" stop-opacity="0.92"/>
          <stop offset="45%" class="sg-c2" stop-color="#9F85FF" stop-opacity="0.32"/>
          <stop offset="75%" class="sg-hot" stop-color="#F5F0FF" stop-opacity="0.95"/>
          <stop offset="100%" class="sg-c1" stop-color="#D5C6FA" stop-opacity="0.65"/>
        </linearGradient>
        <radialGradient id="${uid}-dmAuraGrad" cx="50%" cy="51%" r="50%">
          <stop offset="34%" class="sg-hot" stop-color="#F5F0FF" stop-opacity="0.95"/>
          <stop offset="52%" class="sg-c1" stop-color="#D5C6FA" stop-opacity="0.82"/>
          <stop offset="72%" class="sg-c2" stop-color="#9F85FF" stop-opacity="0.48"/>
          <stop offset="90%" class="sg-deep" stop-color="#5D3AE8" stop-opacity="0.18"/>
          <stop offset="100%" class="sg-deep" stop-color="#5D3AE8" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="${uid}-dmEyeGrad" cx="46%" cy="42%" r="56%">
          <stop offset="0%" class="sg-hot" stop-color="#F5F0FF" stop-opacity="1"/>
          <stop offset="42%" class="sg-c1" stop-color="#D5C6FA" stop-opacity="0.98"/>
          <stop offset="72%" class="sg-c2" stop-color="#9F85FF" stop-opacity="0.62"/>
          <stop offset="100%" class="sg-c2" stop-color="#9F85FF" stop-opacity="0"/>
        </radialGradient>
        <pattern id="${uid}-led" width="${ledStep}" height="${ledStep}" patternUnits="userSpaceOnUse">
          <rect class="bh-led-floor" width="${ledStep}" height="${ledStep}" fill="#ffffff" fill-opacity="0.02"/>
          <circle class="bh-led-dot" cx="${(ledStep / 2).toFixed(2)}" cy="${(ledStep / 2).toFixed(2)}" r="${ledDotR}" fill="#ffffff"/>
        </pattern>
        <mask id="${uid}-mask" maskUnits="userSpaceOnUse" x="-44" y="-44" width="188" height="188">
          <rect x="-44" y="-44" width="188" height="188" fill="url(#${uid}-led)"/>
        </mask>
        <pattern id="${uid}-eled" width="${eyeStep}" height="${eyeStep}" patternUnits="userSpaceOnUse">
          <rect class="bh-eled-floor" width="${eyeStep}" height="${eyeStep}" fill="#ffffff" fill-opacity="0.03"/>
          <circle class="bh-eled-dot" cx="${(eyeStep / 2).toFixed(2)}" cy="${(eyeStep / 2).toFixed(2)}" r="${eyeDotR}" fill="#ffffff"/>
        </pattern>
        <mask id="${uid}-emask" maskUnits="userSpaceOnUse" x="6" y="14" width="88" height="72">
          <rect x="6" y="14" width="88" height="72" fill="url(#${uid}-eled)"/>
        </mask>
      </defs>
      <circle class="bh-light-shadow" cx="50" cy="58" r="54" fill="url(#${uid}-shadowGrad)" opacity="0"/>
      <g class="bh-back">
        <circle class="bh-aura" cx="50" cy="52" r="${auraR}" fill="url(#${uid}-auraGrad)"/>
        <circle class="bh-dm-aura" cx="50" cy="52" r="${auraR + 8}" fill="url(#${uid}-dmAuraGrad)"/>
        <g class="bh-disk-back"></g>
        <g class="bh-parts-back"></g>
      </g>
      <g class="bh-core-group">
        <g class="bh-core-glow-wrap">
          <path class="bh-core-glow" d="" fill="none" stroke="url(#${uid}-photonGrad)" stroke-width="${(photonStrokeW * 3.6).toFixed(2)}" stroke-opacity="0.18" stroke-linejoin="round"/>
        </g>
        <path class="bh-core" d="" fill="url(#${uid}-coreGrad)"/>
        <g class="bh-photon-wrap">
          <path class="bh-photon-bloom" d="" fill="none" stroke="url(#${uid}-photonGrad)" stroke-width="${(photonStrokeW * 2.1).toFixed(2)}" stroke-opacity="0.26" stroke-linejoin="round"/>
          <path class="bh-photon" d="" fill="none" stroke="url(#${uid}-photonGrad)" stroke-width="${photonStrokeW}" stroke-linejoin="round"/>
        </g>
      </g>
      <g class="bh-face-mask">
        <g class="bh-face">
          <g class="bh-eye-wrap l" transform="translate(37 47)">
            <g class="bh-eye-scale">
              <g class="bh-eye-open">
                <ellipse class="bh-eye-glow" rx="${eyeGlowRx}" ry="${eyeGlowRy}" fill="var(--bh-c1)" opacity="0.22"/>
                <ellipse class="bh-eye-body" rx="${eyeRx}" ry="${eyeRy}" fill="var(--bh-c1)"/>
                <ellipse class="bh-dm-aura" rx="${(eyeRx + 3.5).toFixed(2)}" ry="${(eyeRy + 3.5).toFixed(2)}" fill="url(#${uid}-dmEyeGrad)"/>
                <circle class="bh-eye-glint" cx="-1.3" cy="-2.2" r="${isTiny ? 1.15 : 1.35}" fill="#FFFFFF" opacity="0.92"/>
              </g>
              <path class="bh-eye-arc" d="" fill="none" stroke="var(--bh-c1)" stroke-width="${isTiny ? 2.5 : 2.3}" stroke-linecap="round" opacity="0"/>
              <path class="bh-eye-wink" d="M-5.2 0.8 Q0 4.0 5.2 0.8" fill="none" stroke="var(--bh-c1)" stroke-width="${isTiny ? 2.5 : 2.3}" stroke-linecap="round" opacity="0"/>
              <path class="bh-brow" d="M-5.4 -10.8 Q0 -13.4 5.4 -10.8" fill="none" stroke="var(--bh-c1)" stroke-width="1.9" stroke-linecap="round" opacity="0"/>
            </g>
          </g>
          <g class="bh-eye-wrap r" transform="translate(63 47)">
            <g class="bh-eye-scale">
              <g class="bh-eye-open">
                <ellipse class="bh-eye-glow" rx="${eyeGlowRx}" ry="${eyeGlowRy}" fill="var(--bh-c1)" opacity="0.22"/>
                <ellipse class="bh-eye-body" rx="${eyeRx}" ry="${eyeRy}" fill="var(--bh-c1)"/>
                <ellipse class="bh-dm-aura" rx="${(eyeRx + 3.5).toFixed(2)}" ry="${(eyeRy + 3.5).toFixed(2)}" fill="url(#${uid}-dmEyeGrad)"/>
                <circle class="bh-eye-glint" cx="-1.3" cy="-2.2" r="${isTiny ? 1.15 : 1.35}" fill="#FFFFFF" opacity="0.92"/>
              </g>
              <path class="bh-eye-arc" d="" fill="none" stroke="var(--bh-c1)" stroke-width="${isTiny ? 2.5 : 2.3}" stroke-linecap="round" opacity="0"/>
              <path class="bh-brow" d="M-5.4 -10.8 Q0 -13.4 5.4 -10.8" fill="none" stroke="var(--bh-c1)" stroke-width="1.9" stroke-linecap="round" opacity="0"/>
            </g>
          </g>
        </g>
      </g>
      <g class="bh-front">
        <g class="bh-disk-front"></g>
        <g class="bh-parts-front"></g>
      </g>
      <g class="bh-fx">
        <circle class="bh-pulse-ring1" cx="50" cy="52" r="46" fill="none" stroke="var(--bh-c1)" stroke-width="1.8" opacity="0"/>
        <circle class="bh-pulse-ring2" cx="50" cy="52" r="46" fill="none" stroke="var(--bh-c2)" stroke-width="1.4" opacity="0"/>
        <g class="bh-zzz" opacity="0" fill="var(--bh-c1)" font-family="var(--display)" font-weight="600">
          <text class="z1" x="76" y="17" font-size="9">z</text>
          <text class="z2" x="84" y="7" font-size="11.5">z</text>
          <text class="z3" x="92" y="-3" font-size="14">Z</text>
        </g>
        <g class="bh-think-dots" opacity="0" fill="var(--bh-c1)">
          <circle class="td1" cx="84" cy="18" r="2.0"/>
          <circle class="td2" cx="92" cy="11" r="2.7"/>
          <circle class="td3" cx="102" cy="3" r="3.4"/>
        </g>
        <g class="bh-sparks"></g>
      </g>
    </svg></div></div>`

    this.fl = $('.fl', this.host)
    this.kk = $('.kk', this.host)
    this.svg = $('svg', this.host)
    this.lightShadow = $('.bh-light-shadow', this.svg)
    this.backG = $('.bh-back', this.svg)
    this.frontG = $('.bh-front', this.svg)
    this.auraEl = $('.bh-aura', this.svg)
    this.diskBackG = $('.bh-disk-back', this.svg)
    this.diskFrontG = $('.bh-disk-front', this.svg)
    this.partsBackG = $('.bh-parts-back', this.svg)
    this.partsFrontG = $('.bh-parts-front', this.svg)
    this.coreGlowWrap = $('.bh-core-glow-wrap', this.svg)
    this.photonWrap = $('.bh-photon-wrap', this.svg)
    this.coreEl = $('.bh-core', this.svg)
    this.coreGlowEl = $('.bh-core-glow', this.svg)
    this.photonBloomEl = $('.bh-photon-bloom', this.svg)
    this.photonEl = $('.bh-photon', this.svg)
    this.faceMaskG = $('.bh-face-mask', this.svg)
    this.faceG = $('.bh-face', this.svg)
    this.ledFloor = $('.bh-led-floor', this.svg)
    this.ledDot = $('.bh-led-dot', this.svg)
    this.eledFloor = $('.bh-eled-floor', this.svg)
    this.eledDot = $('.bh-eled-dot', this.svg)
    this.eyeLWrap = $('.bh-eye-wrap.l', this.svg)
    this.eyeRWrap = $('.bh-eye-wrap.r', this.svg)
    this.eyeLScale = $('.bh-eye-scale', this.eyeLWrap)
    this.eyeRScale = $('.bh-eye-scale', this.eyeRWrap)
    this.eyeLOpen = $('.bh-eye-open', this.eyeLWrap)
    this.eyeROpen = $('.bh-eye-open', this.eyeRWrap)
    this.eyeLArc = $('.bh-eye-arc', this.eyeLWrap)
    this.eyeRArc = $('.bh-eye-arc', this.eyeRWrap)
    this.eyeLWink = $('.bh-eye-wink', this.eyeLWrap)
    this.browL = $('.bh-brow', this.eyeLWrap)
    this.browR = $('.bh-brow', this.eyeRWrap)
    this.pulse1 = $('.bh-pulse-ring1', this.svg)
    this.pulse2 = $('.bh-pulse-ring2', this.svg)
    this.zzzG = $('.bh-zzz', this.svg)
    this.zTexts = [$('.z1', this.zzzG), $('.z2', this.zzzG), $('.z3', this.zzzG)]
    this.thinkG = $('.bh-think-dots', this.svg)
    this.thinkDots = [$('.td1', this.thinkG), $('.td2', this.thinkG), $('.td3', this.thinkG)]
    this.sparksG = $('.bh-sparks', this.svg)

    this.diskRefs = {}
    this.particles = []
    this.sparks = []

    if (variant === 'horizon') {
      const dgBack = elNS('g', { transform: 'translate(50 58) rotate(-15.5)' })
      const dgFront = elNS('g', { transform: 'translate(50 58) rotate(-15.5)' })
      const backHalo = elNS('path', {
        d: 'M-76 0 A76 20 0 0 1 76 0',
        fill: 'none', stroke: `url(#${uid}-diskBackGrad)`,
        'stroke-width': isTiny ? 10 : 8.5, 'stroke-linecap': 'round', opacity: '0.16',
      })
      const backMain = elNS('path', {
        d: 'M-74 0 A74 19 0 0 1 74 0',
        fill: 'none', stroke: `url(#${uid}-diskBackGrad)`,
        'stroke-width': isTiny ? 4.2 : 3.2, 'stroke-linecap': 'round', opacity: '0.58',
      })
      const backStream = elNS('path', {
        d: 'M-67 0 A67 16.5 0 0 1 67 0',
        fill: 'none', stroke: `url(#${uid}-photonGrad)`,
        'stroke-width': 1.2, 'stroke-linecap': 'round', opacity: '0.45',
      })
      const backDm = elNS('path', {
        class: 'bh-dm-aura',
        d: 'M-78 0 A78 21 0 0 1 78 0',
        fill: 'none', stroke: `url(#${uid}-diskBackGrad)`,
        'stroke-width': isTiny ? 15 : 14, 'stroke-linecap': 'round', style: '--dm-op:0.62',
      })
      dgBack.append(backDm, backHalo, backMain, backStream)
      this.diskBackG.appendChild(dgBack)

      const frontHalo = elNS('path', {
        d: 'M76 0 A76 20.5 0 0 1 -76 0',
        fill: 'none', stroke: `url(#${uid}-diskFrontGrad)`,
        'stroke-width': isTiny ? 11.5 : 9.8, 'stroke-linecap': 'round', opacity: '0.18',
      })
      const frontMid = elNS('path', {
        d: 'M74 0 A74 19.5 0 0 1 -74 0',
        fill: 'none', stroke: `url(#${uid}-diskFrontGrad)`,
        'stroke-width': isTiny ? 7.2 : 6.0, 'stroke-linecap': 'round', opacity: '0.32',
      })
      const frontMain = elNS('path', {
        d: 'M74 0 A74 19.5 0 0 1 -74 0',
        fill: 'none', stroke: `url(#${uid}-diskFrontGrad)`,
        'stroke-width': isTiny ? 4.4 : 3.5, 'stroke-linecap': 'round', opacity: '0.94',
      })
      const frontInner = elNS('path', {
        d: 'M66 0 A66 15.8 0 0 1 -66 0',
        fill: 'none', stroke: 'var(--bh-hot)',
        'stroke-width': isTiny ? 1.5 : 1.2, 'stroke-linecap': 'round', opacity: '0.68',
      })
      const frontDm = elNS('path', {
        class: 'bh-dm-aura',
        d: 'M78 0 A78 21.5 0 0 1 -78 0',
        fill: 'none', stroke: `url(#${uid}-diskFrontGrad)`,
        'stroke-width': isTiny ? 14 : 13, 'stroke-linecap': 'round', style: '--dm-op:0.72',
      })
      dgFront.append(frontDm, frontHalo, frontMid, frontMain, frontInner)
      this.diskFrontG.appendChild(dgFront)
      this.diskRefs = { frontMain, backMain }

      const pCount = 7
      for (let i = 0; i < pCount; i++) {
        const tw = isTiny ? 1.5 : 1.15
        const dr = isTiny ? 1.9 : 1.55
        const gf = elNS('g', {})
        const tf = elNS('path', { fill: 'none', stroke: 'var(--bh-c2)', 'stroke-linecap': 'round', 'stroke-width': tw })
        const df = elNS('circle', { r: dr })
        gf.append(tf, df)
        const gb = elNS('g', { visibility: 'hidden' })
        const tb = elNS('path', { fill: 'none', stroke: 'var(--bh-c2)', 'stroke-linecap': 'round', 'stroke-width': tw })
        const db = elNS('circle', { r: dr })
        gb.append(tb, db)
        this.partsFrontG.appendChild(gf)
        this.partsBackG.appendChild(gb)
        this.particles.push({
          gf, tf, df, gb, tb, db,
          r: 46 + (i / pCount) * 29,
          angle: (i * 2 * Math.PI) / pCount + i * 0.4,
          inSpeed: 2.3 + (i % 3) * 0.55,
          angBase: 1.05 + (i % 2) * 0.28,
          size: isTiny ? 1.9 : 1.35 + (i % 3) * 0.35,
          isHot: i % 3 === 0,
        })
      }
    } else if (variant === 'gargantua') {
      const lensUpperGlow = elNS('path', {
        d: 'M -1 55 C 0 -22, 100 -22, 101 55',
        fill: 'none', stroke: `url(#${uid}-lensGrad)`,
        'stroke-width': isTiny ? 12.5 : 10.5, 'stroke-linecap': 'round', opacity: '0.18',
      })
      const lensUpperMid = elNS('path', {
        d: 'M 0 55 C 2 -18, 98 -18, 100 55',
        fill: 'none', stroke: `url(#${uid}-lensGrad)`,
        'stroke-width': isTiny ? 8.0 : 6.8, 'stroke-linecap': 'round', opacity: '0.32',
      })
      const lensUpperMain = elNS('path', {
        d: 'M 0 55 C 2 -18, 98 -18, 100 55',
        fill: 'none', stroke: `url(#${uid}-lensGrad)`,
        'stroke-width': isTiny ? 4.6 : 3.8, 'stroke-linecap': 'round', opacity: '0.95',
      })
      const lensUpperRim = elNS('path', {
        d: 'M 3 55 C 6 -12, 94 -12, 97 55',
        fill: 'none', stroke: 'var(--bh-hot)',
        'stroke-width': 1.3, 'stroke-linecap': 'round', opacity: '0.62',
      })
      const lensLowerGlow = elNS('path', {
        d: 'M 8 58 C 11 118, 89 118, 92 58',
        fill: 'none', stroke: `url(#${uid}-lensGrad)`,
        'stroke-width': isTiny ? 9.5 : 8.0, 'stroke-linecap': 'round', opacity: '0.16',
      })
      const lensLowerMain = elNS('path', {
        d: 'M 10 58 C 14 112, 86 112, 90 58',
        fill: 'none', stroke: `url(#${uid}-lensGrad)`,
        'stroke-width': isTiny ? 3.8 : 3.0, 'stroke-linecap': 'round', opacity: '0.86',
      })
      const dgBack = elNS('g', { transform: 'translate(50 56) rotate(-9)' })
      const eqBack = elNS('path', {
        d: 'M-79 0 A79 16 0 0 1 79 0',
        fill: 'none', stroke: `url(#${uid}-diskBackGrad)`,
        'stroke-width': isTiny ? 4.4 : 3.6, 'stroke-linecap': 'round', opacity: '0.62',
      })
      dgBack.appendChild(eqBack)
      const lensUpperDm = elNS('path', {
        class: 'bh-dm-aura',
        d: 'M -1 55 C 0 -22, 100 -22, 101 55',
        fill: 'none', stroke: `url(#${uid}-lensGrad)`,
        'stroke-width': isTiny ? 16 : 14, 'stroke-linecap': 'round', style: '--dm-op:0.62',
      })
      const lensLowerDm = elNS('path', {
        class: 'bh-dm-aura',
        d: 'M 8 58 C 11 118, 89 118, 92 58',
        fill: 'none', stroke: `url(#${uid}-lensGrad)`,
        'stroke-width': isTiny ? 12 : 10.5, 'stroke-linecap': 'round', style: '--dm-op:0.52',
      })
      this.diskBackG.append(lensUpperDm, lensUpperGlow, lensUpperMid, lensUpperMain, lensUpperRim, lensLowerDm, lensLowerGlow, lensLowerMain, dgBack)

      const dgFront = elNS('g', { transform: 'translate(50 56) rotate(-9)' })
      const eqFrontGlow = elNS('path', {
        d: 'M80 0 A80 17.5 0 0 1 -80 0',
        fill: 'none', stroke: `url(#${uid}-diskFrontGrad)`,
        'stroke-width': isTiny ? 13 : 11, 'stroke-linecap': 'round', opacity: '0.18',
      })
      const eqFrontMid = elNS('path', {
        d: 'M79 0 A79 16.5 0 0 1 -79 0',
        fill: 'none', stroke: `url(#${uid}-diskFrontGrad)`,
        'stroke-width': isTiny ? 8.2 : 7.0, 'stroke-linecap': 'round', opacity: '0.32',
      })
      const eqFrontMain = elNS('path', {
        d: 'M79 0 A79 16.5 0 0 1 -79 0',
        fill: 'none', stroke: `url(#${uid}-diskFrontGrad)`,
        'stroke-width': isTiny ? 4.8 : 4.0, 'stroke-linecap': 'round', opacity: '0.96',
      })
      const eqFrontShear1 = elNS('path', {
        d: 'M72 0 A72 13.8 0 0 1 -72 0',
        fill: 'none', stroke: 'var(--bh-hot)',
        'stroke-width': isTiny ? 1.6 : 1.3, 'stroke-linecap': 'round', opacity: '0.72',
      })
      const eqFrontShear2 = elNS('path', {
        d: 'M64 0 A64 11.4 0 0 1 -64 0',
        fill: 'none', stroke: `url(#${uid}-lensGrad)`,
        'stroke-width': 1.2, 'stroke-linecap': 'round', opacity: '0.45',
      })
      const eqFrontDm = elNS('path', {
        class: 'bh-dm-aura',
        d: 'M80 0 A80 17.5 0 0 1 -80 0',
        fill: 'none', stroke: `url(#${uid}-diskFrontGrad)`,
        'stroke-width': isTiny ? 15 : 14, 'stroke-linecap': 'round', style: '--dm-op:0.68',
      })
      dgFront.append(eqFrontDm, eqFrontGlow, eqFrontMid, eqFrontMain, eqFrontShear1, eqFrontShear2)
      this.diskFrontG.appendChild(dgFront)
      this.diskRefs = { lensUpperMain, lensLowerMain, eqFrontMain }

      const pCount = 6
      for (let i = 0; i < pCount; i++) {
        const tw = isTiny ? 1.5 : 1.2
        const sz = isTiny ? 1.8 : 1.35 + (i % 2) * 0.4
        const isHot = i % 2 === 0
        const dfill = isHot ? 'var(--bh-hot)' : 'var(--bh-c1)'
        const gf = elNS('g', {})
        const tf = elNS('path', { fill: 'none', stroke: 'var(--bh-c2)', 'stroke-linecap': 'round', 'stroke-width': tw })
        const df = elNS('circle', { r: sz.toFixed(2), fill: dfill })
        gf.append(tf, df)
        const gb = elNS('g', { visibility: 'hidden' })
        const tb = elNS('path', { fill: 'none', stroke: 'var(--bh-c2)', 'stroke-linecap': 'round', 'stroke-width': tw })
        const db = elNS('circle', { r: sz.toFixed(2), fill: dfill })
        gb.append(tb, db)
        this.partsFrontG.appendChild(gf)
        this.partsBackG.appendChild(gb)
        this.particles.push({
          gf, tf, df, gb, tb, db,
          r: 56 + (i % 3) * 9,
          angle: (i * 2 * Math.PI) / pCount,
          inSpeed: 0,
          angBase: 1.55 + (i % 2) * 0.45,
          size: sz,
          isHot,
        })
      }
    } else {
      const outerHaloGlow = elNS('path', {
        d: '',
        fill: 'none', stroke: `url(#${uid}-outerRingGrad)`,
        'stroke-width': (outerRingStrokeW * 3.0).toFixed(2), 'stroke-linejoin': 'round', opacity: '0.2',
      })
      const outerHaloPath = elNS('path', {
        d: '',
        fill: 'none', stroke: `url(#${uid}-outerRingGrad)`,
        'stroke-width': outerRingStrokeW, 'stroke-linejoin': 'round', opacity: '0.88',
      })
      const outerOrbitGuide = elNS('ellipse', {
        cx: '50', cy: '51', rx: '59', ry: '53',
        transform: 'rotate(-16 50 51)',
        fill: 'none', stroke: 'var(--bh-c2)', 'stroke-width': isTiny ? 0.75 : 0.65,
        'stroke-dasharray': '3 6', opacity: '0.26',
      })
      const outerHaloDm = elNS('path', {
        class: 'bh-dm-aura',
        d: '',
        fill: 'none', stroke: `url(#${uid}-outerRingGrad)`,
        'stroke-width': (outerRingStrokeW * 5.2).toFixed(2), 'stroke-linejoin': 'round', style: '--dm-op:0.58',
      })
      this.diskBackG.append(outerOrbitGuide, outerHaloDm, outerHaloGlow, outerHaloPath)
      this.diskRefs = { outerHaloDm, outerHaloGlow, outerHaloPath }

      const satDefs = [
        { r: 59, tilt: -16, ratio: 0.898, angle: 0.35, speed: 1.05, size: isTiny ? 3.2 : 2.75, isHot: true },
        { r: 59, tilt: -16, ratio: 0.898, angle: 3.45, speed: 1.05, size: isTiny ? 2.4 : 2.1, isHot: false },
        { r: 57, tilt: 22, ratio: 0.91, angle: 1.95, speed: -0.78, size: isTiny ? 2.2 : 1.85, isHot: true },
      ]
      satDefs.forEach((s) => {
        const tw = isTiny ? 1.8 : 1.35
        const col = s.isHot ? 'var(--bh-c1)' : 'var(--bh-c2)'
        const gf = elNS('g', {})
        const tf = elNS('path', { fill: 'none', stroke: col, 'stroke-linecap': 'round', 'stroke-width': tw })
        const df = elNS('circle', { r: s.size, fill: col })
        gf.append(tf, df)
        const gb = elNS('g', { visibility: 'hidden' })
        const tb = elNS('path', { fill: 'none', stroke: col, 'stroke-linecap': 'round', 'stroke-width': tw })
        const db = elNS('circle', { r: s.size, fill: col })
        gb.append(tb, db)
        this.partsFrontG.appendChild(gf)
        this.partsBackG.appendChild(gb)
        this.particles.push({ ...s, gf, tf, df, gb, tb, db })
      })
    }

    for (let i = 0; i < 8; i++) {
      const sp = elNS('circle', {
        r: isTiny ? 1.8 : 1.5, cx: 50, cy: 52, opacity: '0',
        fill: i % 2 ? 'var(--bh-c1)' : 'var(--bh-hot)',
      })
      this.sparksG.appendChild(sp)
      this.sparks.push({ el: sp, angle: (i * Math.PI) / 4 + 0.2 })
    }
  }

  applyColors() {
    const pal = COLORS[this.cfg.color] || COLORS.oled
    const light = isLightTheme()
    this.lastLight = light
    const c1 = light ? pal.c1Light : pal.c1
    const c2 = light ? pal.c2Light : pal.c2
    const hot = light ? pal.hotLight : pal.hot
    const rim = light ? '#18132B' : pal.deep

    this.svg.style.setProperty('--bh-c1', c1)
    this.svg.style.setProperty('--bh-c2', c2)
    this.svg.style.setProperty('--bh-deep', pal.deep)
    this.svg.style.setProperty('--bh-hot', hot)

    this.svg.querySelectorAll('.sg-c1').forEach((n) => n.setAttribute('stop-color', c1))
    this.svg.querySelectorAll('.sg-c2').forEach((n) => n.setAttribute('stop-color', c2))
    this.svg.querySelectorAll('.sg-deep').forEach((n) => n.setAttribute('stop-color', pal.deep))
    this.svg.querySelectorAll('.sg-hot').forEach((n) => n.setAttribute('stop-color', hot))
    this.svg.querySelectorAll('.sg-rim').forEach((n) => n.setAttribute('stop-color', rim))

    setAttr(this.lightShadow, 'opacity', light ? '0.28' : '0')
    setAttr(this.auraEl, 'opacity', light ? '0.55' : '0.92')
    if (this.cfg.variant === 'horizon') {
      this.particles.forEach((p) => {
        const fill = p.isHot ? (light ? 'var(--bh-c1)' : 'var(--bh-hot)') : 'var(--bh-c1)'
        setAttr(p.df, 'fill', fill)
        setAttr(p.db, 'fill', fill)
      })
    }
  }

  applyDotMatrix() {
    const dm = readDmMode()
    this.lastDm = dm
    const active = dm !== 'off'
    const low = dm === 'low'
    const m = `url(#${this.uid}-mask)`
    const em = `url(#${this.uid}-emask)`
    if (active) {
      setAttr(this.backG, 'mask', m)
      setAttr(this.frontG, 'mask', m)
      setAttr(this.coreGlowWrap, 'mask', m)
      if (low) {
        this.photonWrap.removeAttribute('mask')
        if (this.photonWrap.__a) delete this.photonWrap.__a.mask
      } else {
        setAttr(this.photonWrap, 'mask', m)
      }
      setAttr(this.faceMaskG, 'mask', em)
      setAttr(this.ledFloor, 'fill-opacity', low ? '0.26' : '0.02')
      setAttr(this.ledDot, 'r', (this.ledDotR * (low ? 1.06 : 0.96)).toFixed(2))
      setAttr(this.eledFloor, 'fill-opacity', low ? '0.32' : '0.03')
      setAttr(this.eledDot, 'r', (this.eyeDotR * (low ? 1.08 : 0.98)).toFixed(2))
    } else {
      for (const el of [this.backG, this.frontG, this.coreGlowWrap, this.photonWrap, this.faceMaskG]) {
        el.removeAttribute('mask')
        if (el.__a) delete el.__a.mask
      }
    }
  }

  setCfg(c) {
    const nextVariant = c?.variant && VARIANTS.some(([v]) => v === c.variant) ? c.variant : 'horizon'
    const nextColor = c?.color && COLORS[c.color] ? c.color : 'oled'
    if (nextVariant === this.cfg.variant && nextColor === this.cfg.color) return
    const variantChanged = nextVariant !== this.cfg.variant
    this.cfg = { variant: nextVariant, color: nextColor }
    if (variantChanged) {
      this.buildDom()
      this.fl.classList.toggle('loop-float', this.motion !== 'off')
      this.fl.classList.toggle('calm', this.motion === 'calm')
    }
    this.applyColors()
    this.applyDotMatrix()
    this.step(performance.now(), 0)
  }

  syncLoop() {
    const shouldRun = !this.dead && this.motion !== 'off' && this.visible && !document.hidden && !kikiScrolling
    if (!shouldRun) {
      if (this.rafId) {
        cancelAnimationFrame(this.rafId)
        this.rafId = 0
      }
      this.lastTs = 0
    } else if (!this.rafId) {
      this.lastTs = performance.now()
      this.step(this.lastTs, 0)
      this.rafId = requestAnimationFrame((now) => this.loop(now))
    }
  }

  setMotion(m) {
    this.motion = prefersReducedMotion() ? 'off' : m
    this.fl.classList.toggle('loop-float', this.motion !== 'off')
    this.fl.classList.toggle('calm', this.motion === 'calm')
    if (this.motion === 'off') {
      this.syncLoop()
      this.step(performance.now(), 0)
    } else {
      this.syncLoop()
    }
  }

  loop(now) {
    if (this.dead || this.motion === 'off' || !this.visible || document.hidden || kikiScrolling) {
      this.rafId = 0
      return
    }
    if (this.minFrameMs > 0 && this.lastTs && now - this.lastTs < this.minFrameMs - 1) {
      this.rafId = requestAnimationFrame((t) => this.loop(t))
      return
    }
    const dt = this.lastTs ? clamp((now - this.lastTs) / 1000, 0.001, 0.05) : 0.016
    this.lastTs = now
    this.step(now, dt)
    this.rafId = requestAnimationFrame((t) => this.loop(t))
  }

  step(now, dt) {
    if (this.lastLight !== isLightTheme()) this.applyColors()
    if (this.lastDm !== readDmMode()) this.applyDotMatrix()
    const isOff = this.motion === 'off'
    const isCalm = this.motion === 'calm'
    const E = EMO[this.emoName] || EMO.neutral
    const mode = this.bellOn ? 'notify' : (E.mode || 'calm')

    const flashElapsed = this.flashStart > 0 ? (now - this.flashStart) / 1000 : 99
    const inFlash = !isOff && flashElapsed >= 0 && flashElapsed < 1.15
    const flashCurve = inFlash ? Math.sin((flashElapsed / 1.15) * Math.PI) : 0

    const impElapsed = this.impulseStart > 0 ? (now - this.impulseStart) / 1000 : 99
    const inImpulse = !isOff && impElapsed >= 0 && impElapsed < 0.85

    let diskSpeed = E.disk ?? 1.0
    let glowLevel = E.glow ?? 1.0
    let tiltGoal = E.tilt ?? 0
    if (this.winkClass) tiltGoal = -6.0
    if (this.bellOn) {
      diskSpeed = Math.max(diskSpeed, 1.55)
      glowLevel = Math.max(glowLevel, 1.35)
    }

    if (inFlash) {
      diskSpeed = lerp(diskSpeed, 3.3, flashCurve)
      glowLevel = lerp(glowLevel, 1.95, flashCurve)
    }

    if (isCalm) diskSpeed *= 0.48
    if (isOff) {
      diskSpeed = 0
      this.tiltDeg = tiltGoal
    } else {
      this.clock += dt * diskSpeed
      this.tiltDeg = lerp(this.tiltDeg, tiltGoal, clamp(dt * 10, 0, 1))
    }

    this.diskBoost = lerp(this.diskBoost, diskSpeed, isOff ? 1 : clamp(dt * 7, 0, 1))
    this.glowBoost = lerp(this.glowBoost, glowLevel, isOff ? 1 : clamp(dt * 7, 0, 1))

    /* Пружины тела */
    if (isOff) {
      this.P.sxm.x = this.P.sxm.t; this.P.sxm.v = 0
      this.P.sym.x = this.P.sym.t; this.P.sym.v = 0
      this.P.fy.x = this.P.fy.t; this.P.fy.v = 0
    } else {
      const k = clamp(dt * 60, 0.2, 1.6)
      for (const o of [this.P.sxm, this.P.sym, this.P.fy]) {
        o.v = (o.v + (o.t - o.x) * 0.16 * k) * Math.pow(0.75, k)
        o.x += o.v * k
      }
    }

    let oscSx = 0
    let oscSy = 0
    const liveOsc = []
    for (const o of this.osc) {
      const t = (now - o.t0) / 1000
      if (o.decay && Math.exp(-o.decay * t) < 0.01) continue
      liveOsc.push(o)
      if (!isOff) {
        const e = o.decay ? Math.exp(-o.decay * t) : 1
        const ph = Math.sin(2 * Math.PI * o.hz * t) * e
        if (o.type === 'pulse') { oscSx += o.amp * ph; oscSy += o.amp * ph }
        else if (o.type === 'squash') { oscSy += o.amp * ph; oscSx -= o.amp * 0.7 * ph }
        else if (o.type === 'jelly') { oscSx += o.amp * ph; oscSy -= o.amp * ph }
      }
    }
    this.osc = liveOsc

    const driftAmp = isOff ? 0 : isCalm ? 0.011 : 0.022
    const breathAmp = isOff ? 0 : mode === 'sleep' ? 0.028 : isCalm ? 0.008 : 0.016
    const breathHz = mode === 'sleep' ? 0.34 : 0.26
    const breath = Math.sin(now * 0.002 * Math.PI * breathHz) * breathAmp

    const sx = this.bodyScale.sx * (this.P.sxm.x + breath + oscSx)
    const sy = this.bodyScale.sy * (this.P.sym.x + breath + oscSy)
    const cy = 94 - 44 * this.bodyScale.r * sy
    const cx = 50

    const pts = []
    for (let i = 0; i < N; i++) {
      const th = -Math.PI / 2 + (i * 2 * Math.PI) / N
      let r = BASE[i] * this.bodyScale.r
      if (driftAmp > 0) {
        const tSec = now * 0.001 * (isCalm ? 0.55 : 1)
        r += BASE[i] * driftAmp * (
          Math.sin(2 * th + 0.45 * tSec) +
          0.65 * Math.sin(3 * th - 0.32 * tSec + 1.1) +
          0.35 * Math.sin(5 * th + 0.54 * tSec + 2.0)
        )
      }
      if (this.noise && !isOff) r += (Math.random() - 0.5) * 2 * this.noise
      pts.push([cx + r * COS[i] * sx, cy + r * SIN[i] * sy])
    }

    const bodyD = buildSmoothPath(pts)
    setAttr(this.coreEl, 'd', bodyD)
    setAttr(this.coreGlowEl, 'd', bodyD)
    setAttr(this.photonBloomEl, 'd', bodyD)
    setAttr(this.photonEl, 'd', bodyD)

    const coreTransform = Math.abs(this.tiltDeg) > 0.05 ? `rotate(${this.tiltDeg.toFixed(2)} 50 56)` : ''
    setAttr(this.coreEl.parentNode, 'transform', coreTransform)

    const gMul = this.glowBoost
    const light = this.lastLight
    const baseGlowOpacity = light ? 0.14 : 0.2
    setAttr(this.coreGlowEl, 'stroke-opacity', clamp(baseGlowOpacity * gMul, 0.08, 0.48).toFixed(2))
    setAttr(this.photonBloomEl, 'stroke-opacity', clamp((light ? 0.18 : 0.28) * gMul, 0.1, 0.55).toFixed(2))
    setAttr(this.photonEl, 'opacity', clamp(0.95 * (mode === 'sleep' ? 0.65 : 1), 0.45, 1).toFixed(2))
    if (!light) setAttr(this.auraEl, 'opacity', clamp(0.85 * gMul, 0.25, 1).toFixed(2))

    if (this.cfg.variant === 'horizon') {
      setAttr(this.diskRefs.frontMain, 'opacity', clamp(0.92 * (mode === 'sleep' ? 0.52 : Math.min(1, gMul * 0.9)), 0.35, 1).toFixed(2))
      setAttr(this.diskRefs.backMain, 'opacity', clamp(0.62 * (mode === 'sleep' ? 0.4 : Math.min(1, gMul * 0.85)), 0.25, 0.9).toFixed(2))
      this.updateSpiralParticles(dt, diskSpeed, isOff, mode === 'sleep')
    } else if (this.cfg.variant === 'gargantua') {
      const archOp = clamp(0.9 * (mode === 'sleep' ? 0.52 : Math.min(1.1, gMul * 0.88)), 0.35, 1)
      setAttr(this.diskRefs.lensUpperMain, 'opacity', archOp.toFixed(2))
      setAttr(this.diskRefs.lensLowerMain, 'opacity', (archOp * 0.85).toFixed(2))
      setAttr(this.diskRefs.eqFrontMain, 'opacity', archOp.toFixed(2))
      this.updateStreamParticles(dt, diskSpeed, isOff, mode === 'sleep')
    } else {
      const outerScale = this.isTiny ? 1.18 : 1.155
      const outerD = buildScaledPath(pts, cx, cy, outerScale)
      setAttr(this.diskRefs.outerHaloDm, 'd', outerD)
      setAttr(this.diskRefs.outerHaloDm, 'transform', coreTransform)
      setAttr(this.diskRefs.outerHaloGlow, 'd', outerD)
      setAttr(this.diskRefs.outerHaloGlow, 'transform', coreTransform)
      setAttr(this.diskRefs.outerHaloPath, 'd', outerD)
      setAttr(this.diskRefs.outerHaloPath, 'transform', coreTransform)
      setAttr(this.diskRefs.outerHaloPath, 'opacity', clamp((mode === 'sleep' ? 0.45 : 0.88) * Math.min(1.1, gMul), 0.35, 1).toFixed(2))
      this.updateSatelliteDots(dt, diskSpeed, isOff, mode === 'sleep')
    }

    /* Взгляд */
    const followK = isOff ? 1 : clamp(dt * 12, 0, 1)
    this.lookCur.x = lerp(this.lookCur.x, this.lookTarget.x, followK)
    this.lookCur.y = lerp(this.lookCur.y, this.lookTarget.y, followK)
    const lx = this.lookCur.x * 5.6
    const ly = this.lookCur.y * 4.6 + this.P.fy.x + (cy - 50) * 0.8
    setAttr(this.faceG, 'transform', `translate(${lx.toFixed(2)} ${ly.toFixed(2)}) rotate(${(this.tiltDeg * 0.7).toFixed(2)} 50 47)`)

    /* Глаза */
    const blinkScale = this.closedEyes || now < this.blinkUntil ? 0.12 : 1
    const showHappy = !this.closedEyes && (inFlash || mode === 'happy')
    const showSleep = this.closedEyes || (!inFlash && mode === 'sleep')
    const showWink = !this.closedEyes && !showHappy && !showSleep && (mode === 'wink' || this.winkClass)
    const eyeScaleMul = mode === 'notify' ? 1.17 : 1.0

    if (showHappy || showSleep) {
      const arcD = showHappy ? 'M-5.4 2.2 Q0 -5.6 5.4 2.2' : 'M-5.2 -0.6 Q0 4.2 5.2 -0.6'
      setAttr(this.eyeLOpen, 'opacity', '0')
      setAttr(this.eyeROpen, 'opacity', '0')
      setAttr(this.eyeLWink, 'opacity', '0')
      setAttr(this.eyeLArc, 'd', arcD)
      setAttr(this.eyeRArc, 'd', arcD)
      setAttr(this.eyeLArc, 'opacity', '1')
      setAttr(this.eyeRArc, 'opacity', '1')
      setAttr(this.eyeLScale, 'transform', 'scale(1)')
      setAttr(this.eyeRScale, 'transform', 'scale(1)')
    } else if (showWink) {
      setAttr(this.eyeLOpen, 'opacity', '0')
      setAttr(this.eyeLArc, 'opacity', '0')
      setAttr(this.eyeLWink, 'opacity', '1')
      setAttr(this.eyeROpen, 'opacity', '1')
      setAttr(this.eyeRArc, 'opacity', '0')
      setAttr(this.eyeLScale, 'transform', 'scale(1)')
      setAttr(this.eyeRScale, 'transform', `scale(1 ${(blinkScale * eyeScaleMul).toFixed(2)})`)
    } else {
      setAttr(this.eyeLOpen, 'opacity', '1')
      setAttr(this.eyeROpen, 'opacity', '1')
      setAttr(this.eyeLArc, 'opacity', '0')
      setAttr(this.eyeRArc, 'opacity', '0')
      setAttr(this.eyeLWink, 'opacity', '0')
      setAttr(this.eyeLScale, 'transform', `scale(${eyeScaleMul.toFixed(2)} ${(blinkScale * eyeScaleMul).toFixed(2)})`)
      setAttr(this.eyeRScale, 'transform', `scale(${eyeScaleMul.toFixed(2)} ${(blinkScale * eyeScaleMul).toFixed(2)})`)
    }

    const isThink = !inFlash && mode === 'thinking'
    const isAngry = !inFlash && mode === 'angry'
    const isSad = !inFlash && mode === 'sad'
    setAttr(this.browR, 'opacity', isThink || isAngry || isSad ? '0.92' : '0')
    setAttr(this.browL, 'opacity', isAngry || isSad ? '0.92' : '0')
    setAttr(this.thinkG, 'opacity', isThink ? '1' : '0')
    if (isThink) {
      this.thinkDots.forEach((td, i) => {
        const p = isOff ? 0.85 : 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(now * 0.004 - i * 0.9))
        setAttr(td, 'opacity', p.toFixed(2))
      })
    }

    const isSleep = !inFlash && mode === 'sleep' && !this.closedEyes
    setAttr(this.zzzG, 'opacity', isSleep ? '1' : '0')
    if (isSleep) {
      this.zTexts.forEach((zt, i) => {
        if (isOff) {
          setAttr(zt, 'opacity', '0.7')
          setAttr(zt, 'transform', '')
        } else {
          const ph = (now * 0.00038 + i * 0.32) % 1
          setAttr(zt, 'opacity', (Math.sin(ph * Math.PI) * 0.9).toFixed(2))
          setAttr(zt, 'transform', `translate(${(ph * 5).toFixed(1)} ${(-ph * 10).toFixed(1)})`)
        }
      })
    }

    let p1Op = 0; let p1R = 46
    let p2Op = 0; let p2R = 46
    if (inFlash) {
      const t = clamp(flashElapsed / 0.85, 0, 1)
      p1R = 44 + t * 44; p1Op = (1 - t) * 0.95
      const t2 = clamp((flashElapsed - 0.12) / 0.85, 0, 1)
      if (flashElapsed > 0.12) { p2R = 44 + t2 * 48; p2Op = (1 - t2) * 0.72 }
      const spT = clamp(flashElapsed / 0.9, 0, 1)
      this.sparks.forEach((sp, i) => {
        const dist = 42 + spT * (38 + (i % 2) * 10)
        setAttr(sp.el, 'cx', (50 + Math.cos(sp.angle) * dist).toFixed(1))
        setAttr(sp.el, 'cy', (52 + Math.sin(sp.angle) * dist).toFixed(1))
        setAttr(sp.el, 'opacity', ((1 - spT) * 0.95).toFixed(2))
      })
    } else {
      this.sparks.forEach((sp) => setAttr(sp.el, 'opacity', '0'))
      if (inImpulse) {
        const t = clamp(impElapsed / 0.78, 0, 1)
        p1R = 45 + t * 38; p1Op = (1 - t) * 0.88
        const t2 = clamp((impElapsed - 0.1) / 0.75, 0, 1)
        if (impElapsed > 0.1) { p2R = 45 + t2 * 40; p2Op = (1 - t2) * 0.65 }
      } else if (mode === 'notify') {
        const cycle = isOff ? 0.35 : (now * 0.00085) % 1
        p1R = 45 + cycle * 32; p1Op = (1 - cycle) * 0.82
        const c2 = isOff ? 0.6 : (cycle + 0.45) % 1
        p2R = 45 + c2 * 30; p2Op = (1 - c2) * 0.45
      }
    }
    setAttr(this.pulse1, 'r', p1R.toFixed(1))
    setAttr(this.pulse1, 'opacity', p1Op.toFixed(2))
    setAttr(this.pulse2, 'r', p2R.toFixed(1))
    setAttr(this.pulse2, 'opacity', p2Op.toFixed(2))
  }

  updateSpiralParticles(dt, speedMul, isOff, isSleep) {
    const tilt = -15.5 * (Math.PI / 180)
    const cosT = Math.cos(tilt); const sinT = Math.sin(tilt)
    const cx = 50; const cy = 58; const flat = 0.265
    this.particles.forEach((p) => {
      if (!isOff) {
        const kepler = Math.pow(60 / Math.max(40, p.r), 1.45)
        p.angle += dt * p.angBase * kepler * speedMul
        p.r -= dt * p.inSpeed * Math.max(0.45, speedMul)
        if (p.r < 42.5) {
          // рождается на внешнем краю, где fadeIn = 0: без «вспышки» точки при появлении
          p.r = 78 + Math.random() * 1.5
          p.angle = Math.random() * Math.PI * 2
        }
      }
      const lx = Math.cos(p.angle) * p.r; const ly = Math.sin(p.angle) * p.r * flat
      const wx = cx + lx * cosT - ly * sinT; const wy = cy + lx * sinT + ly * cosT
      const tailAng = p.angle - 0.26; const tailR = Math.min(79, p.r + 1.4)
      const tlx = Math.cos(tailAng) * tailR; const tly = Math.sin(tailAng) * tailR * flat
      const twx = cx + tlx * cosT - tly * sinT; const twy = cy + tlx * sinT + tly * cosT
      const front = Math.sin(p.angle) >= 0
      setAttr(p.gf, 'visibility', front ? 'visible' : 'hidden')
      setAttr(p.gb, 'visibility', front ? 'hidden' : 'visible')
      const dot = front ? p.df : p.db
      const tail = front ? p.tf : p.tb
      const fadeIn = clamp((78 - p.r) / 6, 0, 1)
      const fadeOut = clamp((p.r - 42.5) / 5.5, 0, 1)
      const alpha = fadeIn * fadeOut * depthMix(p.angle, 0.65, 1) * (isSleep ? 0.5 : 0.95)
      setAttr(dot, 'cx', wx.toFixed(2))
      setAttr(dot, 'cy', wy.toFixed(2))
      setAttr(dot, 'r', (p.size * (0.7 + 0.3 * fadeOut)).toFixed(2))
      setAttr(dot, 'opacity', alpha.toFixed(2))
      setAttr(tail, 'd', `M${twx.toFixed(2)} ${twy.toFixed(2)} L${wx.toFixed(2)} ${wy.toFixed(2)}`)
      setAttr(tail, 'opacity', (alpha * 0.65).toFixed(2))
    })
  }

  updateStreamParticles(dt, speedMul, isOff, isSleep) {
    const tilt = -9 * (Math.PI / 180)
    const cosT = Math.cos(tilt); const sinT = Math.sin(tilt)
    const cx = 50; const cy = 56; const flat = 0.21
    this.particles.forEach((p) => {
      if (!isOff) p.angle += dt * p.angBase * speedMul
      const lx = Math.cos(p.angle) * p.r; const ly = Math.sin(p.angle) * p.r * flat
      const wx = cx + lx * cosT - ly * sinT; const wy = cy + lx * sinT + ly * cosT
      const tailAng = p.angle - 0.22
      const tlx = Math.cos(tailAng) * p.r; const tly = Math.sin(tailAng) * p.r * flat
      const twx = cx + tlx * cosT - tly * sinT; const twy = cy + tlx * sinT + tly * cosT
      const front = Math.sin(p.angle) >= 0
      setAttr(p.gf, 'visibility', front ? 'visible' : 'hidden')
      setAttr(p.gb, 'visibility', front ? 'hidden' : 'visible')
      const dot = front ? p.df : p.db
      const tail = front ? p.tf : p.tb
      const alpha = depthMix(p.angle, 0.5, 0.95) * (isSleep ? 0.45 : 1)
      setAttr(dot, 'cx', wx.toFixed(2))
      setAttr(dot, 'cy', wy.toFixed(2))
      setAttr(dot, 'opacity', alpha.toFixed(2))
      setAttr(tail, 'd', `M${twx.toFixed(2)} ${twy.toFixed(2)} L${wx.toFixed(2)} ${wy.toFixed(2)}`)
      setAttr(tail, 'opacity', (alpha * 0.65).toFixed(2))
    })
  }

  updateSatelliteDots(dt, speedMul, isOff, isSleep) {
    const cx = 50; const cy = 51
    this.particles.forEach((p) => {
      if (!isOff) p.angle += dt * p.speed * speedMul
      const tilt = p.tilt * (Math.PI / 180)
      const cosT = Math.cos(tilt); const sinT = Math.sin(tilt)
      const lx = Math.cos(p.angle) * p.r; const ly = Math.sin(p.angle) * p.r * p.ratio
      const wx = cx + lx * cosT - ly * sinT; const wy = cy + lx * sinT + ly * cosT
      const tailAng = p.angle - Math.sign(p.speed) * 0.22
      const tlx = Math.cos(tailAng) * p.r; const tly = Math.sin(tailAng) * p.r * p.ratio
      const twx = cx + tlx * cosT - tly * sinT; const twy = cy + tlx * sinT + tly * cosT
      const front = Math.sin(p.angle) >= 0
      setAttr(p.gf, 'visibility', front ? 'visible' : 'hidden')
      setAttr(p.gb, 'visibility', front ? 'hidden' : 'visible')
      const dot = front ? p.df : p.db
      const tail = front ? p.tf : p.tb
      const alpha = depthMix(p.angle, 0.55, 0.98) * (isSleep ? 0.5 : 1)
      setAttr(dot, 'cx', wx.toFixed(2))
      setAttr(dot, 'cy', wy.toFixed(2))
      setAttr(dot, 'opacity', alpha.toFixed(2))
      setAttr(tail, 'd', `M${twx.toFixed(2)} ${twy.toFixed(2)} L${wx.toFixed(2)} ${wy.toFixed(2)}`)
      setAttr(tail, 'opacity', (alpha * 0.58).toFixed(2))
    })
  }
  /* ---- Публичный API KikiInstance ---- */
  look(x, y) {
    this.lookTarget.x = clamp(x, -1, 1)
    this.lookTarget.y = clamp(y, -1, 1)
    if (this.motion === 'off') this.step(performance.now(), 0)
  }

  shape(name) {
    const s = SHAPES[name] || SHAPES.rest
    this.P.sxm.t = s.sx
    this.P.sym.t = s.sy
    this.P.fy.t = s.fy
    if (this.motion === 'off') this.step(performance.now(), 0)
  }

  emo(name) {
    const E = EMO[name] || EMO.neutral
    this.emoName = name in EMO ? name : 'neutral'
    if (E.look) this.look(E.look[0], E.look[1])
    this.shape(E.sh || 'rest')
    this.noise = E.noise || 0
    if (E.flash) this.flashStart = performance.now()
    if (this.motion === 'off') this.step(performance.now(), 0)
  }

  bell(on) {
    this.bellOn = !!on
    if (on) this.impulseStart = performance.now()
    if (this.motion === 'off') this.step(performance.now(), 0)
  }

  blinkNow() {
    this.blinkUntil = performance.now() + 130
    if (this.motion === 'off') this.step(performance.now(), 0)
  }

  cls(name, on) {
    this.svg.classList.toggle(name, !!on)
    if (name === 'blink') this.closedEyes = !!on
    if (name === 'wink') {
      this.winkClass = !!on
      if (on && this.cfg.variant === 'gargantua') this.impulseStart = performance.now()
    }
    if (this.motion === 'off') this.step(performance.now(), 0)
  }

  kick(type, amp, hz, decay, tag) {
    this.osc.push({ type, amp, hz, decay, t0: performance.now(), tag: tag || 'user' })
  }

  clearOsc(keepAmbient) {
    this.osc = this.osc.filter((o) => keepAmbient && (o.tag === 'loop' || o.tag === 'ambient'))
  }

  reset() {
    ;[...this.kk.classList].forEach((c) => { if (c.startsWith('fx-')) this.kk.classList.remove(c) })
    this.closedEyes = false
    this.winkClass = false
    this.svg.classList.remove('blink', 'wink')
    this.clearOsc(true)
    this.emo('neutral')
    this.look(0, 0)
    this.bell(false)
  }

  sleep(ms) {
    const my = this.cur
    return new Promise((res, rej) => setTimeout(() => (this.tok === my ? res() : rej(CANCEL)), ms))
  }

  async fx(name, ms) {
    if (name === 'spin' || name === 'heart') this.flashStart = performance.now()
    else if (name === 'jump' || name === 'ring') this.impulseStart = performance.now()
    const c = 'fx-' + name
    this.kk.classList.remove(c)
    void this.kk.offsetWidth
    this.kk.classList.add(c)
    await this.sleep(ms)
    this.kk.classList.remove(c)
  }

  async play(fn) {
    const my = ++this.tok
    this.cur = my
    this.busy = true
    this.reset()
    try {
      await fn(this)
    } catch (e) {
      if (e !== CANCEL) throw e
    }
    if (this.tok === my) {
      this.reset()
      this.busy = false
    }
  }

  stop() {
    this.tok++
    this.reset()
    this.busy = false
  }

  confetti(n) {
    confettiFrom(this, n)
  }

  destroy() {
    this.dead = true
    if (this.rafId) {
      cancelAnimationFrame(this.rafId)
      this.rafId = 0
    }
    if (this.io) {
      this.io.disconnect()
      this.io = null
    }
    unhookKikiScroll(this)
    document.removeEventListener('visibilitychange', this.onVis)
    this.timers.forEach((id) => clearTimeout(id))
    this.timers.clear()
    this.osc = []
    this.host.innerHTML = ''
  }

  after(fn, ms) {
    const id = setTimeout(() => {
      this.timers.delete(id)
      fn()
    }, ms)
    this.timers.add(id)
  }

  lifeLoops() {
    const rnd = (a, b) => a + Math.random() * (b - a)
    const glance = () => {
      if (this.dead) return
      if (this.visible && !document.hidden && KS.life && !this.busy && (!KS.follow || Date.now() - this.lastMove > 2500)) {
        const r = Math.random()
        if (r < 0.3) this.look(0, 0)
        else this.look(rnd(-0.75, 0.75), rnd(-0.45, 0.45))
      }
      this.after(glance, rnd(900, 2600))
    }
    const blink = () => {
      this.after(() => {
        if (this.dead) return
        if (this.visible && !document.hidden && KS.life && !this.busy && !this.closedEyes) {
          this.blinkNow()
          if (Math.random() < 0.2) this.after(() => { if (!this.dead && !this.closedEyes) this.blinkNow() }, 230)
        }
        blink()
      }, rnd(2400, 5600))
    }
    this.after(glance, rnd(300, 1500))
    blink()
  }
}

export { Kiki, COLORS, VARIANTS, EMO }
