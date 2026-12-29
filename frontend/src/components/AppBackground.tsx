import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { KikiColor, KikiMotion } from '../kiki'
import { useMyKiki } from '../kiki/hooks'
import { BG_INTENSITY_FACTOR, BG_LAYERS, BG_PALETTES, type BgLayerName } from '../lib/background'
import { useAuth } from '../store/auth'
import { useUi } from '../store/ui'

interface Star {
  x: number
  y: number
  z: number
  s: number
  a: number
  tw: boolean
  f: number
  ph: number
  spr: HTMLCanvasElement
}

const DEFAULT_CENTER = { x: 48, y: 56 }
const MOTION_RATE: Record<KikiMotion, number> = { full: 1, calm: 0.4, off: 0 }

function hexA(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}

function rnd(a: number, b: number): number {
  return a + Math.random() * (b - a)
}

function orbitFade(u: number): number {
  if (u <= 0.035) return 0.25 + 0.75 * (u / 0.035)
  if (u <= 0.3) return 1 - 0.3 * ((u - 0.035) / 0.265)
  if (u <= 0.7) return 0.7 - 0.48 * ((u - 0.3) / 0.4)
  return Math.max(0, 0.22 * (1 - Math.min(1, (u - 0.7) / 0.3)))
}

const grainCache: { dark?: string; light?: string } = {}

function getGrainUrl(dark: boolean): string {
  const key = dark ? 'dark' : 'light'
  if (grainCache[key] !== undefined) return grainCache[key]!
  if (typeof document === 'undefined') return ''
  const size = 128
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const ctx = typeof c.getContext === 'function' ? c.getContext('2d') : null
  if (!ctx || typeof ctx.createImageData !== 'function') {
    grainCache[key] = ''
    return ''
  }
  const img = ctx.createImageData(size, size)
  const d = img.data
  // Deterministic PRNG for stable tileable monochrome grain (no SVG feTurbulence)
  let seed = dark ? 1337 : 7331
  const r = dark ? 255 : 43
  const g = dark ? 255 : 37
  const b = dark ? 255 : 66
  for (let i = 0; i < d.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0
    d[i] = r
    d[i + 1] = g
    d[i + 2] = b
    d[i + 3] = (seed >>> 24) & 255
  }
  ctx.putImageData(img, 0, 0)
  const url = typeof c.toDataURL === 'function' ? c.toDataURL('image/png') : ''
  grainCache[key] = url
  return url
}

function measureMascotCenter(): { x: number; y: number } {
  const rail = document.querySelector<HTMLElement>('.rail .kiki-host')
  const top = document.querySelector<HTMLElement>('.top .kiki-host')
  const host = (rail && rail.offsetParent !== null ? rail : null) ?? (top && top.offsetParent !== null ? top : null)
  if (host) {
    const r = host.getBoundingClientRect()
    if (r.width > 0 || r.height > 0) {
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
    }
  }
  return DEFAULT_CENTER
}

function readReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false
}

function isCoarsePointer(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(pointer: coarse)').matches
    : false
}

export function AppBackground() {
  const bg = useUi((s) => s.bg)
  const bgAnim = useUi((s) => s.bgAnim)
  const theme = useUi((s) => s.theme)
  const kiki = useMyKiki()
  const prefMotion = useAuth((s) => s.user?.prefs?.motion ?? 'full')
  const [reducedMotion, setReducedMotion] = useState(readReducedMotion)
  const [ready, setReady] = useState(false)

  const bgRef = useRef<HTMLDivElement>(null)
  const syncRef = useRef<(() => void) | null>(null)
  const animHandlersRef = useRef<{
    onVisibility: () => void
    onScroll: () => void
    onPointerMove: (e: PointerEvent) => void
    cleanupScroll: () => void
  } | null>(null)
  const orbitsRef = useRef<HTMLDivElement>(null)
  const starsRef = useRef<HTMLCanvasElement>(null)

  const effectiveMotion: KikiMotion = !bgAnim || reducedMotion ? 'off' : prefMotion
  const layers = BG_LAYERS[bg.style]
  const intFactor = BG_INTENSITY_FACTOR[bg.intensity]
  const rate = MOTION_RATE[effectiveMotion]
  const isDark = theme === 'dark'
  const hasDmBg = Boolean(layers.mesh || layers.grad)
  const grainUrl = useMemo(() => (layers.grain ? getGrainUrl(isDark) : ''), [layers.grain, isDark])

  useEffect(() => {
    const id = requestAnimationFrame(() => setReady(true))
    return () => cancelAnimationFrame(id)
  }, [])

  // Синхронизация атрибутов на <html>: палитра KIKI и активность кастомного фона
  useLayoutEffect(() => {
    const root = document.documentElement
    root.dataset.bgPal = kiki.color
    if (bg.style !== 'none') root.dataset.bgActive = 'true'
    else delete root.dataset.bgActive
  }, [bg.style, kiki.color])

  useEffect(() => {
    return () => {
      delete document.documentElement.dataset.bgActive
    }
  }, [])

  // Системная настройка «Уменьшить движение»
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setReducedMotion(mq.matches)
    onChange()
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange)
      return () => mq.removeEventListener('change', onChange)
    }
    return undefined
  }, [])

  // Актуальные параметры для rAF / resize без пересоздания всех слушателей
  const liveRef = useRef({
    starsWeight: 0,
    intFactor: 1,
    rate: 1,
    isDark: false,
    color: 'oled' as KikiColor,
  })
  liveRef.current = {
    starsWeight: layers.stars ?? 0,
    intFactor,
    rate,
    isDark,
    color: kiki.color,
  }

  // Орбиты + звёздная пыль (canvas) с единым кешем центра маскота (без getBoundingClientRect в rAF)
  useLayoutEffect(() => {
    const bgEl = bgRef.current
    const orbSvg = orbitsRef.current
    const cv = starsRef.current
    if (!bgEl || !orbSvg || !cv) return

    const ctx = typeof cv.getContext === 'function' ? cv.getContext('2d') : null
    const coarse = isCoarsePointer()
    const S = {
      list: [] as Star[],
      bokeh: [] as Star[],
      W: 0,
      H: 0,
      dpr: 1,
      px: 0,
      py: 0,
      cx: DEFAULT_CENTER.x,
      cy: DEFAULT_CENTER.y,
      sprites: {} as Record<string, HTMLCanvasElement>,
      key: '',
      orbKey: '',
    }
    const mouse = { x: window.innerWidth * 0.5, y: window.innerHeight * 0.5, has: false }

    function sprite(color: string, soft: boolean): HTMLCanvasElement {
      const id = `${color}:${soft ? '1' : '0'}`
      if (S.sprites[id]) return S.sprites[id]
      const c = document.createElement('canvas')
      c.width = 64
      c.height = 64
      const g = typeof c.getContext === 'function' ? c.getContext('2d') : null
      if (g) {
        const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32)
        if (soft) {
          gr.addColorStop(0, hexA(color, 1))
          gr.addColorStop(0.4, hexA(color, 0.45))
          gr.addColorStop(1, hexA(color, 0))
        } else {
          gr.addColorStop(0, 'rgba(255,255,255,1)')
          gr.addColorStop(0.1, hexA(color, 1))
          gr.addColorStop(0.24, hexA(color, 0.28))
          gr.addColorStop(1, hexA(color, 0))
        }
        g.fillStyle = gr
        g.fillRect(0, 0, 64, 64)
      }
      S.sprites[id] = c
      return c
    }

    function buildOrbits() {
      const W = window.innerWidth || 1280
      const H = window.innerHeight || 800
      const c = measureMascotCenter()
      const orbKey = `${W}x${H}:${c.x.toFixed(1)},${c.y.toFixed(1)}`
      if (S.orbKey === orbKey) return
      S.orbKey = orbKey
      S.cx = c.x
      S.cy = c.y
      bgEl!.style.setProperty('--kx', `${c.x.toFixed(1)}px`)
      bgEl!.style.setProperty('--ky', `${c.y.toFixed(1)}px`)

      const maxR = Math.hypot(Math.max(c.x, W - c.x), Math.max(c.y, H - c.y)) * 1.2

      // Сетка статична: отдельный <svg>, растрируется один раз (маска здесь безопасна — ничего не анимируется).
      let s =
        `<svg class="orb-grid" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><defs><radialGradient id="bg-ofade" gradientUnits="userSpaceOnUse" cx="${c.x}" cy="${c.y}" r="${maxR}">` +
        `<stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".035" stop-color="#fff" stop-opacity="1"/>` +
        `<stop offset=".3" stop-color="#fff" stop-opacity=".7"/><stop offset=".7" stop-color="#fff" stop-opacity=".22"/>` +
        `<stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>` +
        `<mask id="bg-omask" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}">` +
        `<rect width="${W}" height="${H}" fill="url(#bg-ofade)"/></mask></defs>`

      const warp = (x: number, y: number): [number, number] => {
        const dx = x - c.x
        const dy = y - c.y
        const d = Math.hypot(dx, dy) || 1
        const pull = Math.min(d * 0.72, 6400 / (d + 70))
        return [x - (dx / d) * pull, y - (dy / d) * pull]
      }
      const gs = W < 720 ? 64 : 84
      let g = ''
      for (let y = gs * 0.5; y < H + gs; y += gs) {
        let d = ''
        for (let x = -gs; x <= W + gs; x += 18) {
          const p = warp(x, y)
          d += (d ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)
        }
        g += `<path d="${d}"/>`
      }
      for (let x = gs * 0.5; x < W + gs; x += gs) {
        let d = ''
        for (let y = -gs; y <= H + gs; y += 18) {
          const p = warp(x, y)
          d += (d ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)
        }
        g += `<path d="${d}"/>`
      }
      s += `<g class="grid" mask="url(#bg-omask)">${g}</g></svg>`

      // Каждое кольцо — свой маленький <svg> (квадрат 2R вокруг KIKI), вращается CSS-анимацией самого
      // HTML-элемента <svg>. Такое вращение целиком выполняет компоситор: ни одной перерисовки (Paint/Raster)
      // за кадр. Раньше вращались <g> внутри одного полноэкранного SVG — Chromium перерисовывал весь слой
      // 60 раз в секунду, и вместе с ним каждый кадр инвалидировалось стекло (backdrop-filter) над фоном.
      let r = 46
      let i = 0
      const dots: Record<number, number> = { 2: 0.6, 4: 2.4, 7: 4.1 }
      while (r < maxR && i < 16) {
        const ry = r * 0.56
        const R = Math.ceil(r + 6)
        const dur = Math.round(240 * Math.pow(i + 1, 1.2))
        const fade = orbitFade(r / maxR).toFixed(2)
        let inner = `<ellipse cx="${R}" cy="${R}" rx="${r.toFixed(1)}" ry="${ry.toFixed(1)}"${i % 3 === 1 ? ' class="dash"' : ''} transform="rotate(-16 ${R} ${R})"/>`
        if (dots[i] != null) {
          const a = dots[i]
          const ex = R + r * Math.cos(a)
          const ey = R + ry * Math.sin(a)
          inner += `<g transform="rotate(-16 ${R} ${R})"><circle class="oglow" cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="5"/><circle class="odot" cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="1.5"/></g>`
        }
        s +=
          `<svg class="ring${i % 2 === 0 ? ' odd' : ' even'}${i % 4 === 3 ? ' rev' : ''}" xmlns="http://www.w3.org/2000/svg"` +
          ` viewBox="0 0 ${2 * R} ${2 * R}" width="${2 * R}" height="${2 * R}"` +
          ` style="left:${(c.x - R).toFixed(1)}px;top:${(c.y - R).toFixed(1)}px;--f:${fade};--d:${dur}s">${inner}</svg>`
        r *= 1.3
        i++
      }
      orbSvg!.innerHTML = s
    }

    function seedStars() {
      if (!ctx) return
      const { isDark: dark, color } = liveRef.current
      S.dpr = Math.min(coarse ? 1.5 : 2, window.devicePixelRatio || 1)
      S.W = window.innerWidth || 1280
      S.H = window.innerHeight || 800
      cv!.width = Math.round(S.W * S.dpr)
      cv!.height = Math.round(S.H * S.dpr)
      ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0)

      const p = BG_PALETTES[color] ?? BG_PALETTES.oled
      const area = S.W * S.H
      S.list = []
      S.bokeh = []

      if (dark) {
        const cols = ['#ffffff', '#ffffff', '#EEEAFB', p.c1, p.c2]
        const n = Math.min(coarse ? 70 : 180, Math.round(area / (coarse ? 18000 : 12000)))
        for (let i = 0; i < n; i++) {
          const tw = Math.random() < 0.07
          S.list.push({
            x: rnd(0, S.W),
            y: rnd(0, S.H),
            z: rnd(0.15, 1),
            s: tw ? rnd(1.3, 2.1) : rnd(0.45, 1.3),
            a: tw ? rnd(0.5, 0.85) : rnd(0.14, 0.6),
            tw,
            f: rnd(0.5, 1.4),
            ph: rnd(0, 6.28),
            spr: sprite(tw ? (Math.random() < 0.5 ? p.c1 : p.c2) : cols[(Math.random() * cols.length) | 0], false),
          })
        }
      } else {
        const cols = [p.c1l, p.c2l, p.c1, '#f8c3d9', '#badffa', '#b7ead3']
        const n = Math.min(coarse ? 55 : 120, Math.round(area / (coarse ? 22000 : 16000)))
        for (let i = 0; i < n; i++) {
          S.list.push({
            x: rnd(0, S.W),
            y: rnd(0, S.H),
            z: rnd(0.2, 1),
            s: rnd(1.4, 3.4),
            a: rnd(0.16, 0.42),
            tw: Math.random() < 0.12,
            f: rnd(0.4, 1),
            ph: rnd(0, 6.28),
            spr: sprite(cols[(Math.random() * cols.length) | 0], true),
          })
        }
        const bokehCols = [p.c1, p.c2, '#f8c3d9', '#badffa']
        const bokehN = coarse ? 5 : 9
        for (let i = 0; i < bokehN; i++) {
          S.bokeh.push({
            x: rnd(0, S.W),
            y: rnd(0, S.H),
            z: rnd(0.3, 0.8),
            s: rnd(40, 120),
            a: rnd(0.05, 0.1),
            tw: false,
            f: rnd(0.2, 0.5),
            ph: rnd(0, 6.28),
            spr: sprite(bokehCols[i % bokehCols.length], true),
          })
        }
      }
      S.key = `${dark ? 'dark' : 'light'}:${color}`
    }

    function drawStars(t: number, dt: number, r: number) {
      if (!ctx) return
      const { W, H, cx, cy } = S
      const { starsWeight, intFactor: intv, isDark: dark } = liveRef.current
      const w = starsWeight * intv
      ctx.clearRect(0, 0, W, H)
      if (w <= 0) return

      const om = 0.0034 * r
      const m = 40
      if (r && mouse.has) {
        S.px += ((mouse.x / W - 0.5) * -22 - S.px) * 0.04
        S.py += ((mouse.y / H - 0.5) * -16 - S.py) * 0.04
      }
      const step = (arr: Star[], isBokeh: boolean) => {
        for (const s of arr) {
          if (r && dt) {
            const o = om * (0.45 + 0.55 * s.z) * dt
            const dx = s.x - cx
            const dy = s.y - cy
            s.x += -dy * o + Math.sin(t * 0.13 + s.ph) * 0.9 * dt * r
            s.y += dx * o + Math.cos(t * 0.11 + s.ph) * 0.7 * dt * r
            if (s.x < -m) s.x += W + 2 * m
            else if (s.x > W + m) s.x -= W + 2 * m
            if (s.y < -m) s.y += H + 2 * m
            else if (s.y > H + m) s.y -= H + 2 * m
          }
          let a = s.a * w
          if (s.tw) a *= 0.78 + 0.22 * Math.sin(t * s.f * 0.6 + s.ph)
          if (a < 0.01) continue
          const sz = s.s * (isBokeh ? 1 : dark ? 7 : 3.2)
          const x = s.x + S.px * s.z
          const y = s.y + S.py * s.z
          if (x < -sz || y < -sz || x > W + sz || y > H + sz) continue
          ctx.globalAlpha = Math.min(0.95, a)
          ctx.drawImage(s.spr, x - sz / 2, y - sz / 2, sz, sz)
        }
      }
      step(S.bokeh, true)
      step(S.list, false)
      ctx.globalAlpha = 1
    }

    let raf = 0
    let last = 0
    let T = 0
    let starAcc = 0
    let scrolling = false
    let scrollTimer = 0
    const starStep = coarse ? 1 / 18 : 1 / 30

    function stop() {
      if (raf) {
        cancelAnimationFrame(raf)
        raf = 0
      }
      last = 0
    }

    function frame(now: number) {
      raf = 0
      const { starsWeight, rate: r } = liveRef.current
      if (!starsWeight || r <= 0 || document.hidden || scrolling) {
        last = 0
        return
      }
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016)
      last = now
      T += dt * r
      starAcc += dt
      if (starAcc >= starStep) {
        const sdt = Math.min(0.1, starAcc)
        starAcc = 0
        drawStars(T, sdt, r)
      }
      raf = requestAnimationFrame(frame)
    }

    function syncStars() {
      const { starsWeight, rate: r, isDark: dark, color } = liveRef.current
      stop()
      if (!starsWeight) return
      const key = `${dark ? 'dark' : 'light'}:${color}`
      if (S.key !== key || S.W === 0) seedStars()
      starAcc = 0
      drawStars(T, 0, r)
      if (r > 0 && !document.hidden && !scrolling) {
        raf = requestAnimationFrame(frame)
      }
    }

    const onVisibility = () => {
      if (document.hidden) stop()
      else syncStars()
    }
    const onScroll = () => {
      if (!scrolling) {
        scrolling = true
        bgEl!.classList.add('bg-scrolling')
        stop()
      }
      window.clearTimeout(scrollTimer)
      scrollTimer = window.setTimeout(() => {
        scrolling = false
        bgEl!.classList.remove('bg-scrolling')
        const { starsWeight, rate: r } = liveRef.current
        if (starsWeight && r > 0 && !document.hidden && !raf) {
          last = 0
          starAcc = 0
          raf = requestAnimationFrame(frame)
        }
      }, 160)
    }
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse') return
      mouse.x = e.clientX
      mouse.y = e.clientY
      mouse.has = true
    }
    let resizeTimer = 0
    const onResize = () => {
      window.clearTimeout(resizeTimer)
      resizeTimer = window.setTimeout(() => {
        buildOrbits()
        if (liveRef.current.starsWeight) {
          seedStars()
          syncStars()
        }
      }, 150)
    }

    buildOrbits()
    syncStars()

    const cleanupScroll = () => {
      scrolling = false
      window.clearTimeout(scrollTimer)
      bgEl!.classList.remove('bg-scrolling')
    }

    // Даём контроллеру способ перезапустить звёзды при смене props
    syncRef.current = syncStars
    animHandlersRef.current = { onVisibility, onScroll, onPointerMove, cleanupScroll }

    window.addEventListener('resize', onResize)

    return () => {
      syncRef.current = null
      animHandlersRef.current = null
      stop()
      window.clearTimeout(resizeTimer)
      cleanupScroll()
      window.removeEventListener('resize', onResize)
    }
  }, [])

  // Слушатели анимации (скролл, параллакс, видимость) навешиваем только при включённой анимации фона
  useEffect(() => {
    if (!bgAnim) return
    const h = animHandlersRef.current
    if (!h) return
    document.addEventListener('visibilitychange', h.onVisibility)
    window.addEventListener('scroll', h.onScroll, { passive: true })
    window.addEventListener('pointermove', h.onPointerMove, { passive: true })
    return () => {
      h.cleanupScroll()
      document.removeEventListener('visibilitychange', h.onVisibility)
      window.removeEventListener('scroll', h.onScroll)
      window.removeEventListener('pointermove', h.onPointerMove)
    }
  }, [bgAnim])

  useEffect(() => {
    syncRef.current?.()
  }, [bg.style, bg.intensity, theme, kiki.color, effectiveMotion, bgAnim])

  function layerCls(name: BgLayerName): string {
    return layers[name] ? `app-bg-layer app-bg-${name} on` : `app-bg-layer app-bg-${name}`
  }

  function layerStyle(name: BgLayerName): React.CSSProperties | undefined {
    const w = layers[name]
    return w ? ({ ['--w' as string]: w } as React.CSSProperties) : undefined
  }

  const rootCls = [
    'app-bg',
    ready ? 'bg-ready' : '',
    bg.style === 'harmony' ? 'no-grid' : '',
    effectiveMotion === 'calm' ? 'motion-calm' : '',
    effectiveMotion === 'off' ? 'motion-off' : '',
  ]
    .filter(Boolean)
    .join(' ')

  const rootStyle: React.CSSProperties = {
    ['--int' as string]: intFactor,
    ...(grainUrl ? { ['--bg-grain-img' as string]: `url("${grainUrl}")` } : {}),
  }

  return (
    <div
      ref={bgRef}
      className={rootCls}
      style={rootStyle}
      aria-hidden="true"
    >
      <div className={layerCls('grad')} style={layerStyle('grad')}>
        <i />
      </div>
      <div className={layerCls('mesh')} style={layerStyle('mesh')}>
        <i className="b3" />
        <i className="b2" />
        <i className="b1" />
        <i className="b4" />
        <i className="halo" />
        <i className="halo2" />
      </div>
      <div ref={orbitsRef} className={layerCls('orbits')} style={layerStyle('orbits')} />
      <canvas ref={starsRef} className={layerCls('stars')} style={layerStyle('stars')} />
      <div className={layerCls('grain')} style={layerStyle('grain')} />
      <div className={hasDmBg ? 'app-bg-dm on' : 'app-bg-dm'} />
    </div>
  )
}