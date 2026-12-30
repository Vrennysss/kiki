import type { CSSProperties } from 'react'
import type { Cover } from '../api/types'

/**
 * Космические узоры и готовые SVG-обложки плиток списков (и вишлистов) в стиле KIKI.
 * Рисунки заданы встроенным SVG без тяжёлых SVG-фильтров: ничего не грузится из сети и не фликерит.
 * Ключи совпадают с backend/tasks/appearance.py (старые ключи сохранены для обратной совместимости).
 */
const rows = (a: unknown[][]) => a as any[][] // eslint-disable-line @typescript-eslint/no-explicit-any

const spark = (x: number, y: number, r: number, fill = '#fff', op = 0.92) =>
  `<path d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z" fill="${fill}" fill-opacity="${op}"/>`

const starDots = (pts: [number, number, number, string?, number?][]) =>
  pts.map(([x, y, r, c = '#fff', o = 0.82]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" fill-opacity="${o}"/>`).join('')

const haloDef = (id: string, c1: string, c2: string) =>
  `<radialGradient id="${id}" cx="50%" cy="50%" r="50%">` +
  `<stop offset="0%" stop-color="#ffffff" stop-opacity="0.96"/>` +
  `<stop offset="22%" stop-color="${c1}" stop-opacity="0.72"/>` +
  `<stop offset="56%" stop-color="${c2}" stop-opacity="0.22"/>` +
  `<stop offset="100%" stop-color="${c2}" stop-opacity="0"/>` +
  `</radialGradient>`

const cLinks = (paths: string[], color: string, op = 0.78, glow = color) =>
  `<g fill="none" stroke-linecap="round" stroke-linejoin="round">` +
  paths.map((d) => `<path d="${d}" stroke="${glow}" stroke-width="5.6" stroke-opacity="${+(op * 0.22).toFixed(2)}"/>`).join('') +
  paths.map((d) => `<path d="${d}" stroke="${color}" stroke-width="2.2" stroke-opacity="${+(op * 0.52).toFixed(2)}"/>`).join('') +
  paths.map((d) => `<path d="${d}" stroke="#ffffff" stroke-width="1" stroke-opacity="${+(op * 0.88).toFixed(2)}"/>`).join('') +
  `</g>`

const cNode = (x: number, y: number, r: number, haloId: string, tint = '#ffffff', flare = 0, ring = false) =>
  `<circle cx="${x}" cy="${y}" r="${+(r * 6.4).toFixed(1)}" fill="url(#${haloId})"/>` +
  (ring ? `<circle cx="${x}" cy="${y}" r="${+(r * 2.6).toFixed(1)}" fill="none" stroke="${tint}" stroke-width="0.9" stroke-opacity="0.36"/>` : '') +
  `<circle cx="${x}" cy="${y}" r="${+(r * 1.48).toFixed(1)}" fill="${tint}" fill-opacity="0.58"/>` +
  `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffffff"/>` +
  (flare > 0
    ? `<g stroke-linecap="round">` +
      `<line x1="${+(x - flare * 1.3).toFixed(1)}" y1="${y}" x2="${+(x + flare * 1.3).toFixed(1)}" y2="${y}" stroke="${tint}" stroke-width="1" stroke-opacity="0.46"/>` +
      `<line x1="${x}" y1="${+(y - flare * 1.3).toFixed(1)}" x2="${x}" y2="${+(y + flare * 1.3).toFixed(1)}" stroke="${tint}" stroke-width="1" stroke-opacity="0.46"/>` +
      `</g>` +
      spark(x, y, flare, '#ffffff', 0.95) +
      spark(x, y, +(flare * 0.58).toFixed(1), tint, 0.88)
    : '')

const skyGrid = (cx: number, cy: number, color: string, r1 = 152, r2 = 248, rot = -14) =>
  `<g fill="none" stroke="${color}">` +
  `<circle cx="${cx}" cy="${cy}" r="${r1}" stroke-width="0.85" stroke-opacity="0.16" stroke-dasharray="4 7"/>` +
  `<circle cx="${cx}" cy="${cy}" r="${r2}" stroke-width="0.8" stroke-opacity="0.11"/>` +
  `<ellipse cx="${cx}" cy="${cy}" rx="${Math.round(r2 * 1.28)}" ry="${Math.round(r1 * 0.62)}" stroke-width="0.85" stroke-opacity="0.12" transform="rotate(${rot} ${cx} ${cy})"/>` +
  `<line x1="${cx - 12}" y1="${cy}" x2="${cx + 12}" y2="${cy}" stroke-width="0.8" stroke-opacity="0.16"/>` +
  `<line x1="${cx}" y1="${cy - 12}" x2="${cx}" y2="${cy + 12}" stroke-width="0.8" stroke-opacity="0.16"/>` +
  `</g>`

const STAR = 'M12 3.2c.4 0 .8.25 1 .65l2.1 4.3 4.7.7c.9.1 1.3 1.2.6 1.8l-3.4 3.3.8 4.7c.15.9-.8 1.6-1.6 1.2L12 17.6l-4.2 2.2c-.8.4-1.75-.3-1.6-1.2l.8-4.7-3.4-3.3c-.65-.6-.3-1.7.6-1.8l4.7-.7 2.1-4.3c.2-.4.6-.65 1-.65z'
const HEART = 'M12 20.5c-.4 0-.8-.15-1.1-.4C6.2 16.3 3 13.4 3 9.6 3 6.9 5.1 5 7.6 5c1.7 0 3.4.9 4.4 2.4C13 5.9 14.7 5 16.4 5 18.9 5 21 6.9 21 9.6c0 3.8-3.2 6.7-7.9 10.5-.3.25-.7.4-1.1.4z'
const CLOUD = 'M0 14a5 5 0 0 1 3-9 7 7 0 0 1 13 1 4.5 4.5 0 0 1 1 8z'

/** [название, сторона плитки в px, множитель силы, SVG]. Узор рисуется маской и красится цветом плитки. */
export const PATTERNS: Record<string, [label: string, size: number, k: number, body: string]> = {
  // Космические узоры (показываются в диалоге оформления)
  starfield: ['Звёздное поле', 84, 1.5, `<circle cx="14" cy="18" r="1.4"/><circle cx="62" cy="14" r="1"/><circle cx="42" cy="46" r="1.7"/><circle cx="74" cy="66" r="1.2"/><circle cx="18" cy="70" r="1"/><path d="M42 40v12M36 46h12" fill="none" stroke="#000" stroke-width="0.9" stroke-opacity="0.6"/>`],
  orbits: ['Орбиты', 120, 1.4, `<ellipse cx="60" cy="60" rx="52" ry="22" fill="none" stroke="#000" stroke-width="1.2" transform="rotate(-24 60 60)"/><ellipse cx="60" cy="60" rx="34" ry="14" fill="none" stroke="#000" stroke-width="1" stroke-dasharray="3 5" transform="rotate(22 60 60)"/><circle cx="102" cy="42" r="2.2"/>`],
  stargrid: ['Звёздная сетка', 44, 1.4, `<path d="M44 0H0v44" fill="none" stroke="#000" stroke-width="0.9" stroke-opacity="0.55"/><circle cx="0" cy="0" r="1.6"/>`],
  nebula: ['Туманность', 140, 1.6, `<defs><radialGradient id="p" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#000" stop-opacity="0.75"/><stop offset="100%" stop-color="#000" stop-opacity="0"/></radialGradient></defs><circle cx="38" cy="42" r="36" fill="url(#p)"/><circle cx="104" cy="96" r="32" fill="url(#p)"/>`],
  gravwaves: ['Гравитационные волны', 96, 1.4, `<path d="M0 24Q24 6 48 24T96 24M0 72Q24 54 48 72T96 72" fill="none" stroke="#000" stroke-width="1.2"/><path d="M0 36Q24 18 48 36T96 36M0 84Q24 66 48 84T96 84" fill="none" stroke="#000" stroke-width="0.9" stroke-opacity="0.55"/>`],

  // Старые узоры (фолбэк для существующих списков в БД)
  dots: ['Точки', 24, 1, `<circle cx="6" cy="6" r="2.2"/><circle cx="18" cy="18" r="2.2"/>`],
  waves: ['Волны', 32, 1, `<path d="M0 10q8-8 16 0t16 0M0 26q8-8 16 0t16 0" fill="none" stroke="#000" stroke-width="2.4" stroke-linecap="round"/>`],
  clouds: ['Облака', 72, 1, `<g transform="translate(8 12)"><path d="${CLOUD}"/></g><g transform="translate(44 46)"><path d="${CLOUD}"/></g>`],
  hearts: ['Сердечки', 44, 1, `<path transform="translate(2 2) scale(.7)" d="${HEART}"/><path transform="translate(24 24) scale(.7)" d="${HEART}"/>`],
  stars: ['Звёздочки', 48, 1, `<path transform="translate(3 3) scale(.6)" d="${STAR}"/><path transform="translate(27 27) scale(.6)" d="${STAR}"/>`],
  grid: ['Сетка', 28, 1.2, `<path d="M0 0H28M0 0V28" fill="none" stroke="#000" stroke-width="1.6"/>`],
  zigzag: ['Зигзаг', 24, 1, `<path d="M0 6l6 6 6-6 6 6 6-6M0 18l6 6 6-6 6 6 6-6" fill="none" stroke="#000" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`],
  leaves: ['Листья', 60, 1, `<ellipse cx="14" cy="16" rx="10" ry="4.6" transform="rotate(-40 14 16)"/><ellipse cx="44" cy="46" rx="10" ry="4.6" transform="rotate(40 44 46)"/>`],
  confetti: ['Конфетти', 64, 1, `<rect x="8" y="8" width="9" height="4" rx="2" transform="rotate(30 12 10)"/><circle cx="44" cy="12" r="3"/><rect x="36" y="38" width="9" height="4" rx="2" transform="rotate(-35 40 40)"/><circle cx="14" cy="46" r="2.6"/><path d="M50 50q3-4 6 0t6 0" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round"/>`],
  paper: ['Бумага', 48, 1.2, `<circle cx="8" cy="10" r="1"/><circle cx="26" cy="6" r="0.8"/><circle cx="40" cy="18" r="1.1"/><circle cx="14" cy="28" r="0.9"/><circle cx="32" cy="34" r="1"/><circle cx="6" cy="42" r="0.8"/><circle cx="42" cy="44" r="0.9"/>`],
}

export const PATTERN_KEYS = ['starfield', 'orbits', 'stargrid', 'nebula', 'gravwaves']

/** [название, SVG-содержимое, viewBox (по умолчанию 0 0 400 240)]. */
export const COVERS: Record<string, [label: string, body: string, viewBox?: string]> = {
  // Космические обложки (показываются в диалоге оформления)
  blackhole: [
    'Чёрная дыра',
    `<defs><radialGradient id="g1" cx="50%" cy="50%" r="60%"><stop offset="0%" stop-color="#04030a"/><stop offset="32%" stop-color="#090714"/><stop offset="46%" stop-color="#9f85ff"/><stop offset="62%" stop-color="#5d3ae8" stop-opacity="0.55"/><stop offset="100%" stop-color="#070512"/></radialGradient><linearGradient id="disk" x1="0%" y1="50%" x2="100%" y2="50%"><stop offset="0%" stop-color="#d5c6fa" stop-opacity="0.1"/><stop offset="30%" stop-color="#f8c3d9" stop-opacity="0.9"/><stop offset="50%" stop-color="#ffffff"/><stop offset="70%" stop-color="#9f85ff" stop-opacity="0.9"/><stop offset="100%" stop-color="#badffa" stop-opacity="0.1"/></linearGradient></defs><rect width="640" height="360" fill="#070512"/><rect width="640" height="360" fill="url(#g1)"/><ellipse cx="320" cy="180" rx="240" ry="42" fill="none" stroke="url(#disk)" stroke-width="14" transform="rotate(-12 320 180)"/><circle cx="320" cy="180" r="68" fill="#030208" stroke="#d5c6fa" stroke-width="2" stroke-opacity="0.7"/><circle cx="110" cy="70" r="2" fill="#fff"/><circle cx="520" cy="95" r="2.2" fill="#d5c6fa"/><circle cx="480" cy="290" r="1.8" fill="#badffa"/><circle cx="150" cy="275" r="1.5" fill="#fff"/>`,
    '0 0 640 360',
  ],
  nebula: [
    'Туманность',
    `<defs><radialGradient id="n1" cx="25%" cy="30%" r="55%"><stop offset="0%" stop-color="#f8c3d9" stop-opacity="0.85"/><stop offset="55%" stop-color="#6846d4" stop-opacity="0.45"/><stop offset="100%" stop-color="#0b0918" stop-opacity="0"/></radialGradient><radialGradient id="n2" cx="76%" cy="70%" r="58%"><stop offset="0%" stop-color="#b7ead3" stop-opacity="0.78"/><stop offset="50%" stop-color="#226eb2" stop-opacity="0.45"/><stop offset="100%" stop-color="#0b0918" stop-opacity="0"/></radialGradient></defs><rect width="640" height="360" fill="#0c091a"/><rect width="640" height="360" fill="url(#n1)"/><rect width="640" height="360" fill="url(#n2)"/><circle cx="95" cy="90" r="2.5" fill="#fff"/><circle cx="260" cy="145" r="1.8" fill="#ffeba3"/><circle cx="430" cy="80" r="2" fill="#fff"/><circle cx="540" cy="210" r="2.4" fill="#b7ead3"/><circle cx="180" cy="280" r="1.7" fill="#f8c3d9"/><circle cx="360" cy="255" r="1.5" fill="#fff"/>`,
    '0 0 640 360',
  ],
  saturn: [
    'Кольца Сатурна',
    `<defs><linearGradient id="pl" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#ffeba3"/><stop offset="55%" stop-color="#ffcdba"/><stop offset="100%" stop-color="#7a4a6b"/></linearGradient></defs><rect width="640" height="360" fill="#100b1e"/><ellipse cx="320" cy="185" rx="235" ry="52" fill="none" stroke="#ffeba3" stroke-width="18" stroke-opacity="0.32" transform="rotate(-16 320 185)"/><ellipse cx="320" cy="185" rx="195" ry="40" fill="none" stroke="#ffcdba" stroke-width="6" stroke-opacity="0.7" transform="rotate(-16 320 185)"/><circle cx="320" cy="180" r="88" fill="url(#pl)"/><path d="M98 242 A235 52 -16 0 0 542 128" fill="none" stroke="#ffeba3" stroke-width="10" stroke-opacity="0.82"/><circle cx="120" cy="65" r="2" fill="#fff"/><circle cx="530" cy="70" r="2.2" fill="#ffeba3"/><circle cx="560" cy="295" r="1.8" fill="#fff"/>`,
    '0 0 640 360',
  ],
  constellation: [
    'Созвездие',
    `<rect width="640" height="360" fill="#090d1f"/><g stroke="#badffa" stroke-width="1.6" stroke-opacity="0.55" fill="none"><polyline points="110,240 215,155 320,180 425,105 530,165"/><line x1="320" y1="180" x2="360" y2="275"/><line x1="215" y1="155" x2="250" y2="70"/></g><g fill="#ffffff"><circle cx="110" cy="240" r="4.5"/><circle cx="215" cy="155" r="5.5"/><circle cx="320" cy="180" r="6"/><circle cx="425" cy="105" r="5"/><circle cx="530" cy="165" r="4.5"/><circle cx="360" cy="275" r="3.8"/><circle cx="250" cy="70" r="3.5"/></g><g fill="#badffa" fill-opacity="0.3"><circle cx="215" cy="155" r="13"/><circle cx="320" cy="180" r="15"/><circle cx="425" cy="105" r="12"/></g>`,
    '0 0 640 360',
  ],
  moon: [
    'Лунная фаза',
    `<rect width="640" height="360" fill="#0d0b1a"/><circle cx="320" cy="180" r="96" fill="#d5c6fa" fill-opacity="0.14"/><circle cx="320" cy="180" r="76" fill="#f2effb"/><circle cx="352" cy="168" r="68" fill="#0d0b1a"/><circle cx="150" cy="90" r="2" fill="#fff"/><circle cx="490" cy="110" r="2.2" fill="#d5c6fa"/><circle cx="470" cy="275" r="1.8" fill="#fff"/><circle cx="170" cy="265" r="1.5" fill="#f8c3d9"/>`,
    '0 0 640 360',
  ],
  station: [
    'Орбитальная станция',
    `<defs><radialGradient id="earth" cx="50%" cy="115%" r="75%"><stop offset="0%" stop-color="#badffa" stop-opacity="0.7"/><stop offset="45%" stop-color="#226eb2" stop-opacity="0.45"/><stop offset="100%" stop-color="#070a18" stop-opacity="0"/></radialGradient></defs><rect width="640" height="360" fill="#070a18"/><rect width="640" height="360" fill="url(#earth)"/><g stroke="#b7ead3" stroke-width="2" fill="none" transform="translate(320,165) rotate(-14)"><rect x="-120" y="-26" width="66" height="52" rx="4" fill="#17243d"/><rect x="54" y="-26" width="66" height="52" rx="4" fill="#17243d"/><line x1="-54" y1="0" x2="54" y2="0" stroke-width="4"/><rect x="-28" y="-14" width="56" height="28" rx="10" fill="#d5c6fa" fill-opacity="0.25"/><circle cx="0" cy="0" r="6" fill="#b7ead3"/></g><circle cx="120" cy="60" r="2" fill="#fff"/><circle cx="520" cy="80" r="2" fill="#b7ead3"/>`,
    '0 0 640 360',
  ],
  galaxy: [
    'Спиральная галактика',
    `<defs>` +
      `<radialGradient id="gx-bg" cx="50%" cy="50%" r="72%"><stop offset="0%" stop-color="#19103c"/><stop offset="55%" stop-color="#0b081f"/><stop offset="100%" stop-color="#060512"/></radialGradient>` +
      `<radialGradient id="gx-halo" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#9F85FF" stop-opacity="0.46"/><stop offset="55%" stop-color="#FF6FB5" stop-opacity="0.16"/><stop offset="100%" stop-color="#060512" stop-opacity="0"/></radialGradient>` +
      `<radialGradient id="gx-core" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#ffffff"/><stop offset="22%" stop-color="#FFEBA3" stop-opacity="0.95"/><stop offset="50%" stop-color="#D5C6FA" stop-opacity="0.58"/><stop offset="78%" stop-color="#9F85FF" stop-opacity="0.22"/><stop offset="100%" stop-color="#9F85FF" stop-opacity="0"/></radialGradient>` +
      `<linearGradient id="gx-arm1" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FFEBA3" stop-opacity="0.92"/><stop offset="38%" stop-color="#D5C6FA" stop-opacity="0.82"/><stop offset="72%" stop-color="#7DF9FF" stop-opacity="0.55"/><stop offset="100%" stop-color="#7DF9FF" stop-opacity="0"/></linearGradient>` +
      `<linearGradient id="gx-arm2" x1="100%" y1="100%" x2="0%" y2="0%"><stop offset="0%" stop-color="#FFEBA3" stop-opacity="0.9"/><stop offset="36%" stop-color="#FF6FB5" stop-opacity="0.72"/><stop offset="72%" stop-color="#9F85FF" stop-opacity="0.5"/><stop offset="100%" stop-color="#9F85FF" stop-opacity="0"/></linearGradient>` +
    `</defs>` +
    `<rect width="640" height="360" fill="url(#gx-bg)"/>` +
    `<ellipse cx="320" cy="180" rx="285" ry="155" fill="url(#gx-halo)" transform="rotate(-16 320 180)"/>` +
    starDots([[48,44,1.3,'#D5C6FA',0.7],[96,296,1.6,'#7DF9FF',0.65],[138,72,1.1,'#fff',0.6],[556,58,1.5,'#FFEBA3',0.75],[586,268,1.4,'#D5C6FA',0.7],[510,318,1.2,'#B7EAD3',0.6],[74,174,1.2,'#fff',0.5],[572,148,1.1,'#FF6FB5',0.6],[216,38,1.3,'#fff',0.6],[438,324,1.5,'#7DF9FF',0.65]]) +
    `<g transform="translate(320 180) rotate(-16) scale(1 0.56)">` +
      `<circle cx="0" cy="0" r="215" fill="none" stroke="#9F85FF" stroke-opacity="0.14" stroke-width="34"/>` +
      `<path d="M0 0C36 -28 96 -22 134 18C178 64 166 146 92 184C24 218 -72 206 -142 156" fill="none" stroke="url(#gx-arm1)" stroke-width="28" stroke-linecap="round" opacity="0.48"/>` +
      `<path d="M0 0C-36 28 -96 22 -134 -18C-178 -64 -166 -146 -92 -184C-24 -218 72 -206 142 -156" fill="none" stroke="url(#gx-arm2)" stroke-width="28" stroke-linecap="round" opacity="0.48"/>` +
      `<path d="M0 0C32 -24 88 -18 124 18C164 58 150 132 82 168C22 200 -64 188 -126 144" fill="none" stroke="url(#gx-arm1)" stroke-width="9" stroke-linecap="round" opacity="0.88"/>` +
      `<path d="M0 0C-32 24 -88 18 -124 -18C-164 -58 -150 -132 -82 -168C-22 -200 64 -188 126 -144" fill="none" stroke="url(#gx-arm2)" stroke-width="9" stroke-linecap="round" opacity="0.88"/>` +
      `<path d="M0 0C52 14 96 64 78 126C62 182 -16 206 -86 184" fill="none" stroke="#7DF9FF" stroke-width="5" stroke-linecap="round" opacity="0.48"/>` +
      `<path d="M0 0C-52 -14 -96 -64 -78 -126C-62 -182 16 -206 86 -184" fill="none" stroke="#FF6FB5" stroke-width="5" stroke-linecap="round" opacity="0.46"/>` +
      starDots([[118,16,4,'#7DF9FF',0.85],[146,84,3.2,'#FF6FB5',0.8],[78,164,3.8,'#D5C6FA',0.85],[-118,-16,4,'#FFB86C',0.85],[-148,-82,3.4,'#7DF9FF',0.8],[-80,-166,3.6,'#FF6FB5',0.8],[56,-142,2.6,'#B7EAD3',0.75],[-56,142,2.8,'#FFEBA3',0.8],[94,-96,2.2,'#fff',0.8],[-96,94,2.4,'#fff',0.8]]) +
      `<circle cx="0" cy="0" r="88" fill="url(#gx-core)"/>` +
      `<circle cx="0" cy="0" r="24" fill="#ffffff" fill-opacity="0.92"/>` +
    `</g>` +
    spark(320, 180, 18, '#FFEBA3', 0.9) +
    spark(172, 134, 9, '#7DF9FF', 0.85) +
    spark(468, 224, 10, '#FF6FB5', 0.82) +
    spark(262, 266, 7, '#D5C6FA', 0.78) +
    spark(412, 92, 8, '#B7EAD3', 0.8),
    '0 0 640 360',
  ],
  comet: [
    'Комета',
    `<defs>` +
      `<linearGradient id="cm-bg" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#060512"/><stop offset="55%" stop-color="#0e0a24"/><stop offset="100%" stop-color="#191038"/></linearGradient>` +
      `<radialGradient id="cm-neb" cx="80%" cy="22%" r="48%"><stop offset="0%" stop-color="#9F85FF" stop-opacity="0.28"/><stop offset="60%" stop-color="#FF6FB5" stop-opacity="0.1"/><stop offset="100%" stop-color="#060512" stop-opacity="0"/></radialGradient>` +
      `<linearGradient id="cm-dust" x1="25%" y1="68%" x2="96%" y2="12%"><stop offset="0%" stop-color="#FFEBA3" stop-opacity="0.92"/><stop offset="32%" stop-color="#FFB86C" stop-opacity="0.68"/><stop offset="68%" stop-color="#FF6FB5" stop-opacity="0.34"/><stop offset="100%" stop-color="#FF6FB5" stop-opacity="0"/></linearGradient>` +
      `<linearGradient id="cm-ion" x1="25%" y1="66%" x2="94%" y2="6%"><stop offset="0%" stop-color="#ffffff" stop-opacity="0.95"/><stop offset="28%" stop-color="#7DF9FF" stop-opacity="0.82"/><stop offset="66%" stop-color="#9F85FF" stop-opacity="0.38"/><stop offset="100%" stop-color="#9F85FF" stop-opacity="0"/></linearGradient>` +
      `<radialGradient id="cm-coma" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#ffffff"/><stop offset="26%" stop-color="#7DF9FF" stop-opacity="0.88"/><stop offset="58%" stop-color="#D5C6FA" stop-opacity="0.38"/><stop offset="100%" stop-color="#9F85FF" stop-opacity="0"/></radialGradient>` +
    `</defs>` +
    `<rect width="640" height="360" fill="url(#cm-bg)"/>` +
    `<rect width="640" height="360" fill="url(#cm-neb)"/>` +
    starDots([[52,58,1.4,'#fff',0.75],[124,96,1.2,'#D5C6FA',0.65],[224,52,1.6,'#7DF9FF',0.72],[348,44,1.1,'#fff',0.6],[566,246,1.7,'#FFEBA3',0.75],[498,308,1.3,'#D5C6FA',0.68],[392,286,1.5,'#FF6FB5',0.62],[284,316,1.2,'#fff',0.58],[82,312,1.6,'#B7EAD3',0.7],[598,176,1.2,'#fff',0.65],[66,184,1.1,'#D5C6FA',0.55]]) +
    `<path d="M168 238C280 212 430 164 624 88L586 38C420 120 274 186 164 226Z" fill="url(#cm-dust)"/>` +
    `<path d="M170 236C290 202 440 144 612 64" fill="none" stroke="#FFB86C" stroke-width="5" stroke-opacity="0.45" stroke-linecap="round"/>` +
    `<path d="M174 242C296 220 444 176 618 112" fill="none" stroke="#FF6FB5" stroke-width="3" stroke-opacity="0.35" stroke-linecap="round"/>` +
    `<polygon points="162,226 574,10 598,34 172,238" fill="url(#cm-ion)"/>` +
    `<line x1="168" y1="230" x2="584" y2="20" stroke="#7DF9FF" stroke-width="3" stroke-opacity="0.72" stroke-linecap="round"/>` +
    `<line x1="170" y1="233" x2="546" y2="48" stroke="#D5C6FA" stroke-width="1.6" stroke-opacity="0.62" stroke-linecap="round"/>` +
    starDots([[246,196,2.2,'#FFEBA3',0.85],[294,174,1.8,'#7DF9FF',0.8],[352,158,2,'#FFB86C',0.75],[418,128,1.7,'#D5C6FA',0.75],[472,94,2.1,'#7DF9FF',0.7],[324,194,1.6,'#FF6FB5',0.72],[456,144,1.5,'#FFEBA3',0.68],[524,106,1.6,'#FF6FB5',0.58]]) +
    `<circle cx="168" cy="232" r="58" fill="url(#cm-coma)"/>` +
    `<circle cx="168" cy="232" r="18" fill="#7DF9FF" fill-opacity="0.55"/>` +
    `<circle cx="168" cy="232" r="10.5" fill="#ffffff"/>` +
    spark(168, 232, 34, '#ffffff', 0.92) +
    spark(168, 232, 20, '#7DF9FF', 0.8) +
    spark(486, 266, 9, '#D5C6FA', 0.78) +
    spark(108, 72, 8, '#FFEBA3', 0.8),
    '0 0 640 360',
  ],
  eclipse: [
    'Солнечное затмение',
    `<defs>` +
      `<radialGradient id="ec-bg" cx="50%" cy="50%" r="70%"><stop offset="0%" stop-color="#221348"/><stop offset="46%" stop-color="#0d0820"/><stop offset="100%" stop-color="#060512"/></radialGradient>` +
      `<radialGradient id="ec-cor" cx="50%" cy="50%" r="50%"><stop offset="34%" stop-color="#FFEBA3" stop-opacity="0.95"/><stop offset="44%" stop-color="#FFB86C" stop-opacity="0.72"/><stop offset="58%" stop-color="#FF6FB5" stop-opacity="0.42"/><stop offset="76%" stop-color="#9F85FF" stop-opacity="0.18"/><stop offset="100%" stop-color="#060512" stop-opacity="0"/></radialGradient>` +
      `<linearGradient id="ec-wing" x1="0%" y1="50%" x2="100%" y2="50%"><stop offset="0%" stop-color="#9F85FF" stop-opacity="0"/><stop offset="28%" stop-color="#FF6FB5" stop-opacity="0.42"/><stop offset="50%" stop-color="#FFEBA3" stop-opacity="0.72"/><stop offset="72%" stop-color="#7DF9FF" stop-opacity="0.42"/><stop offset="100%" stop-color="#7DF9FF" stop-opacity="0"/></linearGradient>` +
      `<radialGradient id="ec-diam" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#ffffff"/><stop offset="28%" stop-color="#FFEBA3" stop-opacity="0.92"/><stop offset="58%" stop-color="#7DF9FF" stop-opacity="0.44"/><stop offset="100%" stop-color="#7DF9FF" stop-opacity="0"/></radialGradient>` +
    `</defs>` +
    `<rect width="640" height="360" fill="url(#ec-bg)"/>` +
    starDots([[64,54,1.4,'#fff',0.7],[128,288,1.5,'#D5C6FA',0.68],[562,64,1.6,'#7DF9FF',0.74],[588,286,1.3,'#FFEBA3',0.7],[88,166,1.2,'#fff',0.52],[548,196,1.2,'#D5C6FA',0.58],[212,48,1.1,'#fff',0.55],[446,316,1.4,'#B7EAD3',0.64]]) +
    `<ellipse cx="320" cy="180" rx="286" ry="54" fill="url(#ec-wing)" transform="rotate(-8 320 180)"/>` +
    `<ellipse cx="320" cy="180" rx="236" ry="96" fill="url(#ec-wing)" opacity="0.34" transform="rotate(14 320 180)"/>` +
    `<circle cx="320" cy="180" r="158" fill="url(#ec-cor)"/>` +
    `<circle cx="320" cy="180" r="82" fill="none" stroke="#FFB86C" stroke-width="5" stroke-opacity="0.86"/>` +
    `<circle cx="320" cy="180" r="87" fill="none" stroke="#FF6FB5" stroke-width="2.5" stroke-opacity="0.55"/>` +
    `<circle cx="320" cy="180" r="95" fill="none" stroke="#9F85FF" stroke-width="1.5" stroke-opacity="0.36" stroke-dasharray="14 10"/>` +
    `<circle cx="320" cy="180" r="76" fill="#05040f"/>` +
    `<path d="M254 218A76 76 0 0 1 286 112" fill="none" stroke="#9F85FF" stroke-width="2" stroke-opacity="0.38" stroke-linecap="round"/>` +
    `<circle cx="375" cy="127" r="46" fill="url(#ec-diam)"/>` +
    `<line x1="315" y1="127" x2="435" y2="127" stroke="#ffffff" stroke-width="1.6" stroke-opacity="0.72" stroke-linecap="round"/>` +
    `<line x1="375" y1="72" x2="375" y2="182" stroke="#FFEBA3" stroke-width="1.4" stroke-opacity="0.65" stroke-linecap="round"/>` +
    spark(375, 127, 28, '#ffffff', 0.98) +
    spark(375, 127, 15, '#FFEBA3', 0.9) +
    spark(136, 98, 8, '#D5C6FA', 0.72) +
    spark(514, 272, 9, '#7DF9FF', 0.76),
    '0 0 640 360',
  ],
  aurora: [
    'Сияние экзопланеты',
    `<defs>` +
      `<linearGradient id="au-sky" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#060512"/><stop offset="56%" stop-color="#0c112a"/><stop offset="100%" stop-color="#17193f"/></linearGradient>` +
      `<linearGradient id="au-rib1" x1="0%" y1="100%" x2="0%" y2="0%"><stop offset="0%" stop-color="#FF6FB5" stop-opacity="0.78"/><stop offset="48%" stop-color="#9F85FF" stop-opacity="0.46"/><stop offset="100%" stop-color="#9F85FF" stop-opacity="0"/></linearGradient>` +
      `<linearGradient id="au-rib2" x1="0%" y1="100%" x2="0%" y2="0%"><stop offset="0%" stop-color="#7DF9FF" stop-opacity="0.86"/><stop offset="42%" stop-color="#B7EAD3" stop-opacity="0.52"/><stop offset="82%" stop-color="#9F85FF" stop-opacity="0.18"/><stop offset="100%" stop-color="#9F85FF" stop-opacity="0"/></linearGradient>` +
      `<linearGradient id="au-rib3" x1="0%" y1="100%" x2="0%" y2="0%"><stop offset="0%" stop-color="#B7EAD3" stop-opacity="0.9"/><stop offset="35%" stop-color="#7DF9FF" stop-opacity="0.58"/><stop offset="72%" stop-color="#D5C6FA" stop-opacity="0.24"/><stop offset="100%" stop-color="#D5C6FA" stop-opacity="0"/></linearGradient>` +
      `<radialGradient id="au-pl" cx="50%" cy="6%" r="56%"><stop offset="0%" stop-color="#223564"/><stop offset="18%" stop-color="#11122b"/><stop offset="62%" stop-color="#070614"/><stop offset="100%" stop-color="#04030c"/></radialGradient>` +
      `<radialGradient id="au-glow" cx="50%" cy="100%" r="65%"><stop offset="0%" stop-color="#7DF9FF" stop-opacity="0.45"/><stop offset="45%" stop-color="#9F85FF" stop-opacity="0.22"/><stop offset="100%" stop-color="#060512" stop-opacity="0"/></radialGradient>` +
    `</defs>` +
    `<rect width="640" height="360" fill="url(#au-sky)"/>` +
    `<rect width="640" height="360" fill="url(#au-glow)"/>` +
    starDots([[54,42,1.5,'#fff',0.82],[122,74,1.1,'#D5C6FA',0.7],[210,36,1.4,'#B7EAD3',0.75],[324,52,1.2,'#fff',0.72],[448,38,1.6,'#7DF9FF',0.8],[536,68,1.3,'#FFEBA3',0.78],[592,42,1.5,'#fff',0.7],[490,110,1.1,'#FF6FB5',0.62],[84,116,1.2,'#fff',0.6],[382,82,1.1,'#D5C6FA',0.65]]) +
    `<circle cx="96" cy="64" r="16" fill="#D5C6FA" fill-opacity="0.88"/><circle cx="103" cy="60" r="14" fill="#090c20"/>` +
    `<path d="M-10 198C88 128 192 178 308 112C424 46 530 108 650 66L650 182C530 226 424 166 308 214C192 262 88 228 -10 272Z" fill="url(#au-rib1)"/>` +
    `<path d="M-10 232C112 162 214 218 338 144C456 72 548 134 650 96L650 218C548 252 456 202 338 246C214 292 112 254 -10 294Z" fill="url(#au-rib2)"/>` +
    `<path d="M24 252C146 196 242 238 364 176C472 120 554 168 650 138L650 238C554 268 472 232 364 268C242 308 146 276 24 306Z" fill="url(#au-rib3)"/>` +
    `<path d="M24 252C146 196 242 238 364 176C472 120 554 168 650 138" fill="none" stroke="#B7EAD3" stroke-width="2.5" stroke-opacity="0.88"/>` +
    `<path d="M-10 232C112 162 214 218 338 144C456 72 548 134 650 96" fill="none" stroke="#7DF9FF" stroke-width="2" stroke-opacity="0.72"/>` +
    `<circle cx="320" cy="680" r="446" fill="url(#au-pl)"/>` +
    `<path d="M0 280Q320 202 640 280" fill="none" stroke="#7DF9FF" stroke-width="3.5" stroke-opacity="0.82"/>` +
    `<path d="M0 284Q320 206 640 284" fill="none" stroke="#D5C6FA" stroke-width="1.5" stroke-opacity="0.46"/>` +
    spark(448, 38, 9, '#7DF9FF', 0.85) +
    spark(210, 36, 7, '#B7EAD3', 0.78) +
    spark(548, 92, 8, '#FF6FB5', 0.75),
    '0 0 640 360',
  ],
  pulsar: [
    'Пульсар',
    `<defs>` +
      `<radialGradient id="ps-bg" cx="50%" cy="50%" r="72%"><stop offset="0%" stop-color="#19123c"/><stop offset="52%" stop-color="#0b0820"/><stop offset="100%" stop-color="#060512"/></radialGradient>` +
      `<linearGradient id="ps-jet" x1="50%" y1="0%" x2="50%" y2="100%"><stop offset="0%" stop-color="#9F85FF" stop-opacity="0"/><stop offset="24%" stop-color="#7DF9FF" stop-opacity="0.76"/><stop offset="50%" stop-color="#ffffff" stop-opacity="0.98"/><stop offset="76%" stop-color="#7DF9FF" stop-opacity="0.76"/><stop offset="100%" stop-color="#FF6FB5" stop-opacity="0"/></linearGradient>` +
      `<radialGradient id="ps-core" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#ffffff"/><stop offset="28%" stop-color="#7DF9FF" stop-opacity="0.9"/><stop offset="60%" stop-color="#9F85FF" stop-opacity="0.42"/><stop offset="100%" stop-color="#9F85FF" stop-opacity="0"/></radialGradient>` +
    `</defs>` +
    `<rect width="640" height="360" fill="url(#ps-bg)"/>` +
    starDots([[58,64,1.4,'#fff',0.74],[118,284,1.6,'#D5C6FA',0.72],[578,72,1.5,'#7DF9FF',0.75],[548,302,1.3,'#FFEBA3',0.7],[92,164,1.2,'#B7EAD3',0.62],[532,166,1.3,'#FF6FB5',0.64],[202,48,1.1,'#fff',0.6],[458,322,1.5,'#D5C6FA',0.68],[172,324,1.2,'#fff',0.55]]) +
    `<g transform="translate(320 180) rotate(-32)">` +
      `<g fill="none">` +
        `<ellipse cx="-82" cy="0" rx="82" ry="118" stroke="#9F85FF" stroke-width="1.6" stroke-opacity="0.46"/>` +
        `<ellipse cx="82" cy="0" rx="82" ry="118" stroke="#9F85FF" stroke-width="1.6" stroke-opacity="0.46"/>` +
        `<ellipse cx="-122" cy="0" rx="122" ry="158" stroke="#D5C6FA" stroke-width="1.2" stroke-opacity="0.32" stroke-dasharray="7 6"/>` +
        `<ellipse cx="122" cy="0" rx="122" ry="158" stroke="#D5C6FA" stroke-width="1.2" stroke-opacity="0.32" stroke-dasharray="7 6"/>` +
        `<ellipse cx="-48" cy="0" rx="48" ry="74" stroke="#7DF9FF" stroke-width="1.8" stroke-opacity="0.68"/>` +
        `<ellipse cx="48" cy="0" rx="48" ry="74" stroke="#7DF9FF" stroke-width="1.8" stroke-opacity="0.68"/>` +
      `</g>` +
      `<polygon points="-32,-260 32,-260 6,0 -6,0" fill="url(#ps-jet)" opacity="0.42"/>` +
      `<polygon points="-6,0 6,0 32,260 -32,260" fill="url(#ps-jet)" opacity="0.42"/>` +
      `<polygon points="-11,-255 11,-255 3,0 -3,0" fill="url(#ps-jet)" opacity="0.92"/>` +
      `<polygon points="-3,0 3,0 11,255 -11,255" fill="url(#ps-jet)" opacity="0.92"/>` +
      `<ellipse cx="0" cy="-98" rx="18" ry="5" fill="none" stroke="#7DF9FF" stroke-width="1.6" stroke-opacity="0.68"/>` +
      `<ellipse cx="0" cy="98" rx="18" ry="5" fill="none" stroke="#FF6FB5" stroke-width="1.6" stroke-opacity="0.64"/>` +
      `<ellipse cx="0" cy="-152" rx="28" ry="7" fill="none" stroke="#D5C6FA" stroke-width="1.2" stroke-opacity="0.44"/>` +
      `<ellipse cx="0" cy="152" rx="28" ry="7" fill="none" stroke="#D5C6FA" stroke-width="1.2" stroke-opacity="0.44"/>` +
      `<circle cx="0" cy="0" r="56" fill="url(#ps-core)"/>` +
      `<circle cx="0" cy="0" r="14" fill="#ffffff"/>` +
    `</g>` +
    spark(320, 180, 30, '#ffffff', 0.95) +
    spark(320, 180, 18, '#7DF9FF', 0.85) +
    spark(176, 130, 8, '#D5C6FA', 0.78) +
    spark(462, 232, 8, '#FF6FB5', 0.78),
    '0 0 640 360',
  ],
  asteroids: [
    'Пояс астероидов',
    `<defs>` +
      `<linearGradient id="as-bg" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#060512"/><stop offset="56%" stop-color="#120c2b"/><stop offset="100%" stop-color="#1f143e"/></linearGradient>` +
      `<radialGradient id="as-pl" cx="28%" cy="24%" r="76%"><stop offset="0%" stop-color="#FFEBA3"/><stop offset="22%" stop-color="#FFB86C"/><stop offset="52%" stop-color="#7a4fd4"/><stop offset="82%" stop-color="#26174f"/><stop offset="100%" stop-color="#0a071b"/></radialGradient>` +
      `<radialGradient id="as-plglow" cx="82%" cy="74%" r="54%"><stop offset="0%" stop-color="#9F85FF" stop-opacity="0.42"/><stop offset="55%" stop-color="#FFB86C" stop-opacity="0.16"/><stop offset="100%" stop-color="#060512" stop-opacity="0"/></radialGradient>` +
      `<linearGradient id="as-belt" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#7DF9FF" stop-opacity="0.18"/><stop offset="50%" stop-color="#D5C6FA" stop-opacity="0.28"/><stop offset="100%" stop-color="#FFB86C" stop-opacity="0.06"/></linearGradient>` +
    `</defs>` +
    `<rect width="640" height="360" fill="url(#as-bg)"/>` +
    `<rect width="640" height="360" fill="url(#as-plglow)"/>` +
    starDots([[48,46,1.4,'#fff',0.76],[112,84,1.2,'#D5C6FA',0.68],[216,44,1.6,'#7DF9FF',0.76],[318,62,1.2,'#fff',0.65],[412,38,1.5,'#FFEBA3',0.78],[554,48,1.3,'#D5C6FA',0.7],[82,196,1.2,'#fff',0.58],[174,316,1.5,'#B7EAD3',0.66],[296,304,1.2,'#fff',0.6]]) +
    `<circle cx="534" cy="262" r="176" fill="url(#as-pl)"/>` +
    `<path d="M368 206A176 176 0 0 1 566 88" fill="none" stroke="#FFEBA3" stroke-width="3" stroke-opacity="0.78" stroke-linecap="round"/>` +
    `<path d="M388 268Q484 220 640 226" fill="none" stroke="#D5C6FA" stroke-width="8" stroke-opacity="0.14"/>` +
    `<path d="M408 312Q512 268 640 278" fill="none" stroke="#FFB86C" stroke-width="6" stroke-opacity="0.16"/>` +
    `<path d="M-20 330Q250 185 650 56" fill="none" stroke="url(#as-belt)" stroke-width="46"/>` +
    starDots([[76,282,2.5,'#D5C6FA',0.55],[138,246,2,'#7DF9FF',0.5],[242,192,2.4,'#FFB86C',0.6],[326,154,2,'#D5C6FA',0.6],[408,118,2.2,'#FFEBA3',0.55],[496,86,1.8,'#D5C6FA',0.5],[214,228,1.8,'#fff',0.55],[368,144,1.6,'#7DF9FF',0.5]]) +
    `<g transform="translate(152 208)">` +
      `<polygon points="-62,-18 -26,-56 38,-46 68,-4 52,44 -14,56 -56,28" fill="#181234"/>` +
      `<polygon points="-62,-18 -26,-56 38,-46 6,-12 -24,6" fill="#4f3d85"/>` +
      `<polygon points="-26,-56 38,-46 68,-4 6,-12" fill="#D5C6FA" fill-opacity="0.72"/>` +
      `<polygon points="6,-12 68,-4 52,44 -14,56" fill="#2a1e52"/>` +
      `<polyline points="-62,-18 -26,-56 38,-46 68,-4" fill="none" stroke="#FFEBA3" stroke-width="2" stroke-opacity="0.82"/>` +
      `<ellipse cx="-14" cy="18" rx="11" ry="7" fill="#0d0920" fill-opacity="0.65" transform="rotate(-18 -14 18)"/>` +
      `<ellipse cx="28" cy="14" rx="7" ry="4.5" fill="#0d0920" fill-opacity="0.55"/>` +
    `</g>` +
    `<g transform="translate(314 126) scale(0.68)">` +
      `<polygon points="-50,-12 -14,-44 40,-30 56,14 14,44 -38,28" fill="#171130"/>` +
      `<polygon points="-50,-12 -14,-44 40,-30 8,-2" fill="#7DF9FF" fill-opacity="0.55"/>` +
      `<polygon points="-14,-44 40,-30 56,14 8,-2" fill="#9F85FF" fill-opacity="0.72"/>` +
      `<polyline points="-50,-12 -14,-44 40,-30" fill="none" stroke="#7DF9FF" stroke-width="2.2" stroke-opacity="0.85"/>` +
    `</g>` +
    `<g transform="translate(422 254) scale(0.56)">` +
      `<polygon points="-46,-18 2,-44 48,-12 36,38 -20,42 -48,14" fill="#150f2c"/>` +
      `<polygon points="-46,-18 2,-44 48,-12 2,2" fill="#FFB86C" fill-opacity="0.72"/>` +
      `<polygon points="2,2 48,-12 36,38" fill="#3a2869"/>` +
      `<polyline points="-46,-18 2,-44 48,-12" fill="none" stroke="#FFEBA3" stroke-width="2.2" stroke-opacity="0.85"/>` +
    `</g>` +
    `<g transform="translate(72 118) scale(0.36)">` +
      `<polygon points="-42,-16 8,-40 44,-6 24,36 -32,26" fill="#2b1e54"/>` +
      `<polygon points="-42,-16 8,-40 44,-6 4,0" fill="#D5C6FA" fill-opacity="0.75"/>` +
    `</g>` +
    spark(216, 44, 8, '#7DF9FF', 0.82) +
    spark(412, 38, 9, '#FFEBA3', 0.86),
    '0 0 640 360',
  ],
  supernova: [
    'Сверхновая',
    `<defs>` +
      `<radialGradient id="sn-bg" cx="50%" cy="50%" r="72%"><stop offset="0%" stop-color="#27144f"/><stop offset="50%" stop-color="#100926"/><stop offset="100%" stop-color="#060512"/></radialGradient>` +
      `<radialGradient id="sn-shell" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#ffffff"/><stop offset="18%" stop-color="#FFEBA3" stop-opacity="0.92"/><stop offset="42%" stop-color="#FF6FB5" stop-opacity="0.56"/><stop offset="68%" stop-color="#9F85FF" stop-opacity="0.34"/><stop offset="86%" stop-color="#7DF9FF" stop-opacity="0.22"/><stop offset="100%" stop-color="#060512" stop-opacity="0"/></radialGradient>` +
      `<linearGradient id="sn-ring1" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#7DF9FF"/><stop offset="50%" stop-color="#FF6FB5"/><stop offset="100%" stop-color="#FFB86C"/></linearGradient>` +
      `<linearGradient id="sn-ring2" x1="100%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#B7EAD3"/><stop offset="50%" stop-color="#D5C6FA"/><stop offset="100%" stop-color="#9F85FF"/></linearGradient>` +
    `</defs>` +
    `<rect width="640" height="360" fill="url(#sn-bg)"/>` +
    `<circle cx="320" cy="180" r="185" fill="url(#sn-shell)"/>` +
    starDots([[54,56,1.4,'#fff',0.72],[118,302,1.6,'#7DF9FF',0.74],[576,66,1.5,'#FFEBA3',0.76],[556,298,1.4,'#FF6FB5',0.72],[84,184,1.2,'#D5C6FA',0.6],[562,188,1.2,'#B7EAD3',0.65],[204,36,1.2,'#fff',0.58],[448,326,1.4,'#D5C6FA',0.64]]) +
    `<g transform="translate(320 180)">` +
      `<ellipse cx="0" cy="0" rx="154" ry="118" fill="none" stroke="url(#sn-ring1)" stroke-width="5" stroke-opacity="0.56" transform="rotate(-18)"/>` +
      `<ellipse cx="0" cy="0" rx="132" ry="96" fill="none" stroke="url(#sn-ring2)" stroke-width="3.5" stroke-opacity="0.68" transform="rotate(24)"/>` +
      `<ellipse cx="0" cy="0" rx="174" ry="132" fill="none" stroke="#9F85FF" stroke-width="2" stroke-opacity="0.34" stroke-dasharray="18 12" transform="rotate(8)"/>` +
      `<path d="M-112 -52Q-60 -116 14 -108Q86 -100 124 -36" fill="none" stroke="#7DF9FF" stroke-width="4" stroke-opacity="0.72" stroke-linecap="round"/>` +
      `<path d="M114 48Q58 118 -20 108Q-92 98 -126 32" fill="none" stroke="#FF6FB5" stroke-width="4" stroke-opacity="0.72" stroke-linecap="round"/>` +
      `<g stroke-linecap="round">` +
        `<line x1="-195" y1="-26" x2="195" y2="26" stroke="#FFEBA3" stroke-width="2" stroke-opacity="0.55"/>` +
        `<line x1="-155" y1="88" x2="155" y2="-88" stroke="#7DF9FF" stroke-width="2.2" stroke-opacity="0.62"/>` +
        `<line x1="-88" y1="-148" x2="88" y2="148" stroke="#FF6FB5" stroke-width="1.8" stroke-opacity="0.52"/>` +
        `<line x1="-132" y1="-108" x2="132" y2="108" stroke="#D5C6FA" stroke-width="1.6" stroke-opacity="0.48"/>` +
        `<line x1="-42" y1="154" x2="42" y2="-154" stroke="#B7EAD3" stroke-width="1.6" stroke-opacity="0.46"/>` +
      `</g>` +
      starDots([[-118,-48,3.2,'#7DF9FF',0.9],[112,-66,2.8,'#FFEBA3',0.88],[124,52,3.4,'#FF6FB5',0.88],[-106,74,2.8,'#D5C6FA',0.85],[48,-112,2.4,'#B7EAD3',0.82],[-54,116,2.6,'#FFB86C',0.85]]) +
      `<circle cx="0" cy="0" r="24" fill="#FFEBA3" fill-opacity="0.86"/>` +
      `<circle cx="0" cy="0" r="13" fill="#ffffff"/>` +
    `</g>` +
    spark(320, 180, 44, '#ffffff', 0.96) +
    spark(320, 180, 24, '#FFEBA3', 0.9) +
    spark(202, 132, 9, '#7DF9FF', 0.85) +
    spark(444, 232, 9, '#FF6FB5', 0.82),
    '0 0 640 360',
  ],
  wormhole: [
    'Кротовая нора',
    `<defs>` +
      `<radialGradient id="wh-bg" cx="50%" cy="50%" r="68%"><stop offset="0%" stop-color="#ffffff"/><stop offset="9%" stop-color="#7DF9FF" stop-opacity="0.92"/><stop offset="26%" stop-color="#9F85FF" stop-opacity="0.52"/><stop offset="56%" stop-color="#191042"/><stop offset="100%" stop-color="#060512"/></radialGradient>` +
      `<linearGradient id="wh-r1" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#9F85FF"/><stop offset="50%" stop-color="#FF6FB5"/><stop offset="100%" stop-color="#7DF9FF"/></linearGradient>` +
      `<linearGradient id="wh-r2" x1="100%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#7DF9FF"/><stop offset="50%" stop-color="#D5C6FA"/><stop offset="100%" stop-color="#B7EAD3"/></linearGradient>` +
    `</defs>` +
    `<rect width="640" height="360" fill="url(#wh-bg)"/>` +
    `<g transform="translate(320 180)" fill="none">` +
      `<g stroke="#9F85FF" stroke-opacity="0.24" stroke-width="1.2">` +
        `<path d="M0 0Q120 -40 310 -160"/><path d="M0 0Q145 20 320 120"/><path d="M0 0Q30 95 95 190"/>` +
        `<path d="M0 0Q-120 40 -310 160"/><path d="M0 0Q-145 -20 -320 -120"/><path d="M0 0Q-30 -95 -95 -190"/>` +
        `<path d="M0 0Q-95 85 -220 190"/><path d="M0 0Q95 -85 220 -190"/>` +
      `</g>` +
      `<ellipse cx="0" cy="0" rx="300" ry="188" stroke="url(#wh-r1)" stroke-width="3.5" stroke-opacity="0.28" transform="rotate(-14)"/>` +
      `<ellipse cx="0" cy="0" rx="248" ry="154" stroke="url(#wh-r2)" stroke-width="3" stroke-opacity="0.38" transform="rotate(-10)"/>` +
      `<ellipse cx="0" cy="0" rx="202" ry="125" stroke="url(#wh-r1)" stroke-width="2.8" stroke-opacity="0.48" transform="rotate(-6)"/>` +
      `<ellipse cx="0" cy="0" rx="162" ry="100" stroke="url(#wh-r2)" stroke-width="2.6" stroke-opacity="0.58" transform="rotate(-2)"/>` +
      `<ellipse cx="0" cy="0" rx="128" ry="79" stroke="url(#wh-r1)" stroke-width="2.5" stroke-opacity="0.68" transform="rotate(3)"/>` +
      `<ellipse cx="0" cy="0" rx="98" ry="60" stroke="url(#wh-r2)" stroke-width="2.4" stroke-opacity="0.78" transform="rotate(8)"/>` +
      `<ellipse cx="0" cy="0" rx="72" ry="44" stroke="#7DF9FF" stroke-width="2.2" stroke-opacity="0.86" transform="rotate(14)"/>` +
      `<ellipse cx="0" cy="0" rx="50" ry="31" stroke="#D5C6FA" stroke-width="2.2" stroke-opacity="0.92" transform="rotate(20)"/>` +
      `<ellipse cx="0" cy="0" rx="32" ry="20" stroke="#ffffff" stroke-width="2" stroke-opacity="0.95" transform="rotate(26)"/>` +
      `<ellipse cx="0" cy="0" rx="18" ry="11" fill="#ffffff" fill-opacity="0.94" transform="rotate(30)"/>` +
    `</g>` +
    `<g stroke-linecap="round">` +
      `<line x1="76" y1="68" x2="122" y2="94" stroke="#7DF9FF" stroke-width="2" stroke-opacity="0.72"/>` +
      `<line x1="564" y1="292" x2="518" y2="266" stroke="#FF6FB5" stroke-width="2" stroke-opacity="0.72"/>` +
      `<line x1="556" y1="62" x2="508" y2="92" stroke="#D5C6FA" stroke-width="1.8" stroke-opacity="0.68"/>` +
      `<line x1="84" y1="298" x2="132" y2="268" stroke="#B7EAD3" stroke-width="1.8" stroke-opacity="0.68"/>` +
    `</g>` +
    spark(320, 180, 26, '#ffffff', 0.96) +
    spark(188, 126, 8, '#7DF9FF', 0.8) +
    spark(454, 234, 8, '#FF6FB5', 0.8),
    '0 0 640 360',
  ],
  observatory: [
    'Обсерватория',
    `<defs>` +
      `<linearGradient id="ob-sky" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#060512"/><stop offset="56%" stop-color="#110d2c"/><stop offset="100%" stop-color="#25194d"/></linearGradient>` +
      `<linearGradient id="ob-mw" x1="12%" y1="100%" x2="88%" y2="0%"><stop offset="0%" stop-color="#9F85FF" stop-opacity="0.16"/><stop offset="32%" stop-color="#D5C6FA" stop-opacity="0.46"/><stop offset="58%" stop-color="#7DF9FF" stop-opacity="0.38"/><stop offset="80%" stop-color="#FF6FB5" stop-opacity="0.32"/><stop offset="100%" stop-color="#9F85FF" stop-opacity="0.06"/></linearGradient>` +
      `<linearGradient id="ob-beam" x1="100%" y1="100%" x2="0%" y2="0%"><stop offset="0%" stop-color="#7DF9FF" stop-opacity="0.52"/><stop offset="100%" stop-color="#7DF9FF" stop-opacity="0"/></linearGradient>` +
    `</defs>` +
    `<rect width="640" height="360" fill="url(#ob-sky)"/>` +
    `<path d="M-20 320C140 240 310 140 530 -20L650 -20C440 160 280 265 100 360Z" fill="url(#ob-mw)"/>` +
    `<path d="M40 330C195 245 350 148 565 -10" fill="none" stroke="#FFEBA3" stroke-width="26" stroke-opacity="0.12" stroke-linecap="round"/>` +
    `<path d="M55 340C215 250 375 152 590 -10" fill="none" stroke="#09071a" stroke-width="14" stroke-opacity="0.42" stroke-linecap="round"/>` +
    starDots([[64,52,1.5,'#fff',0.82],[136,88,1.3,'#D5C6FA',0.76],[224,48,1.7,'#7DF9FF',0.85],[312,96,1.4,'#FFEBA3',0.8],[398,64,1.6,'#fff',0.84],[468,42,1.8,'#FF6FB5',0.84],[546,32,1.5,'#7DF9FF',0.86],[588,78,1.3,'#fff',0.72],[492,98,1.4,'#D5C6FA',0.78],[352,138,1.2,'#fff',0.72],[264,166,1.5,'#FFEBA3',0.75],[188,202,1.3,'#7DF9FF',0.74],[118,228,1.2,'#D5C6FA',0.68],[442,126,1.2,'#B7EAD3',0.72],[518,144,1.1,'#fff',0.65]]) +
    `<line x1="422" y1="216" x2="232" y2="52" stroke="url(#ob-beam)" stroke-width="3" stroke-linecap="round"/>` +
    `<path d="M0 296L96 238L192 276L294 218L398 258L522 206L640 256V360H0Z" fill="#181236"/>` +
    `<path d="M0 322L126 266L242 302L368 236L468 232L564 282L640 264V360H0Z" fill="#0d0920"/>` +
    `<path d="M368 236L468 232" fill="none" stroke="#9F85FF" stroke-width="1.5" stroke-opacity="0.5"/>` +
    `<g transform="translate(432 232)">` +
      `<rect x="-26" y="-8" width="52" height="24" rx="3" fill="#080614" stroke="#9F85FF" stroke-opacity="0.45" stroke-width="1.2"/>` +
      `<path d="M-24 -8A24 24 0 0 1 24 -8Z" fill="#161133" stroke="#D5C6FA" stroke-opacity="0.65" stroke-width="1.5"/>` +
      `<path d="M-18 -14L-32 -26L-26 -32L-10 -20Z" fill="#D5C6FA" fill-opacity="0.88"/>` +
      `<rect x="-6" y="0" width="12" height="6" rx="2" fill="#FFEBA3" fill-opacity="0.92"/>` +
    `</g>` +
    `<path d="M0 332L146 284L284 328L416 296L554 326L640 302V360H0Z" fill="#060512"/>` +
    spark(232, 52, 12, '#7DF9FF', 0.92) +
    spark(468, 42, 9, '#FFEBA3', 0.85) +
    spark(136, 88, 7, '#D5C6FA', 0.78),
    '0 0 640 360',
  ],
  shuttle: [
    'Полёт к звёздам',
    `<defs>` +
      `<linearGradient id="sh-bg" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#060512"/><stop offset="55%" stop-color="#100c29"/><stop offset="100%" stop-color="#1b1240"/></linearGradient>` +
      `<linearGradient id="sh-tr1" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#9F85FF" stop-opacity="0"/><stop offset="45%" stop-color="#FF6FB5" stop-opacity="0.52"/><stop offset="82%" stop-color="#7DF9FF" stop-opacity="0.82"/><stop offset="100%" stop-color="#FFEBA3" stop-opacity="0.95"/></linearGradient>` +
      `<linearGradient id="sh-tr2" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#7DF9FF" stop-opacity="0"/><stop offset="55%" stop-color="#D5C6FA" stop-opacity="0.65"/><stop offset="100%" stop-color="#ffffff" stop-opacity="0.95"/></linearGradient>` +
      `<radialGradient id="sh-moon" cx="35%" cy="35%" r="65%"><stop offset="0%" stop-color="#D5C6FA"/><stop offset="55%" stop-color="#694bc4"/><stop offset="100%" stop-color="#181038"/></radialGradient>` +
    `</defs>` +
    `<rect width="640" height="360" fill="url(#sh-bg)"/>` +
    starDots([[64,264,1.3,'#fff',0.68],[168,52,1.5,'#7DF9FF',0.78],[286,74,1.2,'#D5C6FA',0.7],[376,46,1.6,'#FFEBA3',0.82],[562,56,1.8,'#7DF9FF',0.88],[584,186,1.4,'#fff',0.74],[524,296,1.5,'#FF6FB5',0.72],[384,284,1.3,'#B7EAD3',0.7],[254,316,1.2,'#D5C6FA',0.62],[98,176,1.1,'#fff',0.6]]) +
    `<g transform="translate(112 96)">` +
      `<ellipse cx="0" cy="0" rx="56" ry="13" fill="none" stroke="#D5C6FA" stroke-width="2" stroke-opacity="0.38" transform="rotate(-18)"/>` +
      `<circle cx="0" cy="0" r="28" fill="url(#sh-moon)"/>` +
      `<path d="M-48 16A56 13 -18 0 0 48 -16" fill="none" stroke="#D5C6FA" stroke-width="2.2" stroke-opacity="0.68"/>` +
    `</g>` +
    `<path d="M12 346Q212 290 456 128" fill="none" stroke="url(#sh-tr1)" stroke-width="18" stroke-linecap="round" opacity="0.52"/>` +
    `<path d="M36 338Q224 284 456 128" fill="none" stroke="url(#sh-tr2)" stroke-width="5" stroke-linecap="round"/>` +
    `<path d="M72 328Q240 278 452 132" fill="none" stroke="#FFB86C" stroke-width="2" stroke-opacity="0.72" stroke-dasharray="6 8" stroke-linecap="round"/>` +
    starDots([[246,246,2.2,'#FFEBA3',0.82],[312,216,1.8,'#7DF9FF',0.82],[364,186,2.4,'#FF6FB5',0.85],[406,162,2,'#fff',0.9],[194,272,1.6,'#D5C6FA',0.72]]) +
    `<g transform="translate(468 120) rotate(-32)">` +
      `<ellipse cx="-30" cy="0" rx="18" ry="7" fill="#FFEBA3" fill-opacity="0.78"/>` +
      `<ellipse cx="-24" cy="0" rx="10" ry="4" fill="#ffffff"/>` +
      `<path d="M-18 -8L-26 -28L6 -10Z" fill="#9F85FF"/>` +
      `<path d="M-18 8L-26 28L6 10Z" fill="#5d3ae8"/>` +
      `<path d="M-22 -9C-4 -14 22 -11 44 0C22 11 -4 14 -22 9Z" fill="#f2effb"/>` +
      `<path d="M-22 0C-4 2 22 4 44 0C22 11 -4 14 -22 9Z" fill="#D5C6FA"/>` +
      `<ellipse cx="14" cy="-2" rx="9" ry="4.2" fill="#7DF9FF"/>` +
      `<ellipse cx="16" cy="-3" rx="4" ry="1.8" fill="#ffffff" fill-opacity="0.88"/>` +
    `</g>` +
    spark(562, 56, 14, '#7DF9FF', 0.92) +
    spark(376, 46, 9, '#FFEBA3', 0.85) +
    spark(444, 136, 12, '#FFEBA3', 0.9),
    '0 0 640 360',
  ],
  crystals: [
    'Космические кристаллы',
    `<defs>` +
      `<radialGradient id="cr-bg" cx="50%" cy="52%" r="68%"><stop offset="0%" stop-color="#22144b"/><stop offset="54%" stop-color="#0d0924"/><stop offset="100%" stop-color="#060512"/></radialGradient>` +
      `<linearGradient id="cr-m1" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#7DF9FF"/><stop offset="50%" stop-color="#D5C6FA"/><stop offset="100%" stop-color="#5d3ae8"/></linearGradient>` +
      `<linearGradient id="cr-m2" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FF6FB5"/><stop offset="55%" stop-color="#FFB86C"/><stop offset="100%" stop-color="#6a2e78"/></linearGradient>` +
      `<linearGradient id="cr-m3" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#B7EAD3"/><stop offset="50%" stop-color="#7DF9FF"/><stop offset="100%" stop-color="#28588a"/></linearGradient>` +
    `</defs>` +
    `<rect width="640" height="360" fill="url(#cr-bg)"/>` +
    `<ellipse cx="320" cy="186" rx="224" ry="74" fill="none" stroke="#D5C6FA" stroke-width="1.4" stroke-opacity="0.3" stroke-dasharray="5 7" transform="rotate(-14 320 186)"/>` +
    `<ellipse cx="320" cy="186" rx="164" ry="52" fill="none" stroke="#7DF9FF" stroke-width="1.2" stroke-opacity="0.34" transform="rotate(18 320 186)"/>` +
    starDots([[64,66,1.5,'#fff',0.76],[134,292,1.6,'#7DF9FF',0.76],[564,68,1.5,'#FFEBA3',0.78],[554,296,1.4,'#FF6FB5',0.75],[104,154,1.2,'#D5C6FA',0.68],[522,166,1.3,'#B7EAD3',0.72],[232,46,1.2,'#fff',0.64],[418,322,1.4,'#D5C6FA',0.7]]) +
    `<g transform="translate(184 202) rotate(-24)">` +
      `<polygon points="0,-68 30,-20 22,56 0,72 -26,48 -28,-18" fill="url(#cr-m2)"/>` +
      `<polygon points="0,-68 30,-20 0,-6 -28,-18" fill="#FFEBA3" fill-opacity="0.62"/>` +
      `<polygon points="0,-6 30,-20 22,56 0,72" fill="#2c1547" fill-opacity="0.52"/>` +
      `<polyline points="-28,-18 0,-68 30,-20" fill="none" stroke="#ffffff" stroke-width="1.5" stroke-opacity="0.82"/>` +
    `</g>` +
    `<g transform="translate(462 178) rotate(22)">` +
      `<polygon points="0,-62 28,-16 20,52 0,66 -24,44 -26,-14" fill="url(#cr-m3)"/>` +
      `<polygon points="0,-62 28,-16 0,-4 -26,-14" fill="#ffffff" fill-opacity="0.52"/>` +
      `<polygon points="0,-4 28,-16 20,52 0,66" fill="#132645" fill-opacity="0.56"/>` +
      `<polyline points="-26,-14 0,-62 28,-16" fill="none" stroke="#B7EAD3" stroke-width="1.5" stroke-opacity="0.88"/>` +
    `</g>` +
    `<g transform="translate(320 176) rotate(7)">` +
      `<polygon points="0,-108 46,-34 36,78 0,108 -38,74 -44,-30" fill="url(#cr-m1)"/>` +
      `<polygon points="0,-108 46,-34 0,-12 -44,-30" fill="#ffffff" fill-opacity="0.58"/>` +
      `<polygon points="0,-12 46,-34 36,78 0,108" fill="#1d1345" fill-opacity="0.54"/>` +
      `<polygon points="-44,-30 0,-12 0,108 -38,74" fill="#9F85FF" fill-opacity="0.38"/>` +
      `<line x1="0" y1="-108" x2="0" y2="108" stroke="#ffffff" stroke-width="1.4" stroke-opacity="0.72"/>` +
      `<polyline points="-44,-30 0,-108 46,-34" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-opacity="0.92"/>` +
    `</g>` +
    `<g transform="translate(242 96) rotate(-14)">` +
      `<polygon points="0,-24 12,-4 6,22 -10,16 -12,-6" fill="#D5C6FA" fill-opacity="0.86"/>` +
      `<polygon points="0,-24 12,-4 0,0" fill="#ffffff" fill-opacity="0.7"/>` +
    `</g>` +
    `<g transform="translate(408 268) rotate(32)">` +
      `<polygon points="0,-22 11,-4 5,20 -9,14 -11,-6" fill="#FF6FB5" fill-opacity="0.82"/>` +
      `<polygon points="0,-22 11,-4 0,0" fill="#FFEBA3" fill-opacity="0.7"/>` +
    `</g>` +
    spark(332, 70, 14, '#ffffff', 0.96) +
    spark(158, 144, 10, '#FFEBA3', 0.9) +
    spark(486, 120, 11, '#7DF9FF', 0.9) +
    spark(294, 278, 8, '#D5C6FA', 0.82),
    '0 0 640 360',
  ],
  quasar: [
    'Квазар',
    `<defs>` +
      `<radialGradient id="qs-bg" cx="50%" cy="50%" r="72%"><stop offset="0%" stop-color="#281658"/><stop offset="48%" stop-color="#0f0924"/><stop offset="100%" stop-color="#060512"/></radialGradient>` +
      `<linearGradient id="qs-beam" x1="50%" y1="0%" x2="50%" y2="100%"><stop offset="0%" stop-color="#7DF9FF" stop-opacity="0"/><stop offset="28%" stop-color="#7DF9FF" stop-opacity="0.72"/><stop offset="50%" stop-color="#ffffff" stop-opacity="0.98"/><stop offset="72%" stop-color="#9F85FF" stop-opacity="0.72"/><stop offset="100%" stop-color="#FF6FB5" stop-opacity="0"/></linearGradient>` +
      `<linearGradient id="qs-disk" x1="0%" y1="50%" x2="100%" y2="50%"><stop offset="0%" stop-color="#FFB86C" stop-opacity="0.12"/><stop offset="22%" stop-color="#FF6FB5" stop-opacity="0.82"/><stop offset="50%" stop-color="#FFEBA3" stop-opacity="0.98"/><stop offset="78%" stop-color="#7DF9FF" stop-opacity="0.82"/><stop offset="100%" stop-color="#9F85FF" stop-opacity="0.12"/></linearGradient>` +
      `<radialGradient id="qs-core" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#ffffff"/><stop offset="26%" stop-color="#FFEBA3" stop-opacity="0.92"/><stop offset="56%" stop-color="#7DF9FF" stop-opacity="0.46"/><stop offset="100%" stop-color="#9F85FF" stop-opacity="0"/></radialGradient>` +
    `</defs>` +
    `<rect width="640" height="360" fill="url(#qs-bg)"/>` +
    starDots([[58,52,1.4,'#fff',0.74],[144,306,1.5,'#D5C6FA',0.72],[574,64,1.6,'#7DF9FF',0.76],[546,308,1.3,'#FFEBA3',0.7],[92,188,1.2,'#FF6FB5',0.62],[562,174,1.2,'#B7EAD3',0.64],[208,42,1.1,'#fff',0.58],[436,324,1.3,'#D5C6FA',0.65]]) +
    `<g transform="translate(320 180) rotate(-18)">` +
      `<polygon points="-38,-220 38,-220 8,0 -8,0" fill="url(#qs-beam)" opacity="0.34"/>` +
      `<polygon points="-8,0 8,0 38,220 -38,220" fill="url(#qs-beam)" opacity="0.34"/>` +
      `<polygon points="-10,-220 10,-220 2.5,0 -2.5,0" fill="url(#qs-beam)" opacity="0.92"/>` +
      `<polygon points="-2.5,0 2.5,0 10,220 -10,220" fill="url(#qs-beam)" opacity="0.92"/>` +
      `<ellipse cx="0" cy="0" rx="236" ry="52" fill="none" stroke="url(#qs-disk)" stroke-width="18" stroke-opacity="0.44"/>` +
      `<ellipse cx="0" cy="0" rx="188" ry="38" fill="none" stroke="url(#qs-disk)" stroke-width="10" stroke-opacity="0.78"/>` +
      `<ellipse cx="0" cy="0" rx="134" ry="26" fill="none" stroke="#ffffff" stroke-width="3.5" stroke-opacity="0.82"/>` +
      `<ellipse cx="0" cy="0" rx="270" ry="62" fill="none" stroke="#D5C6FA" stroke-width="1.4" stroke-opacity="0.34" stroke-dasharray="12 10"/>` +
      `<ellipse cx="0" cy="0" rx="255" ry="5" fill="#7DF9FF" fill-opacity="0.38"/>` +
      `<ellipse cx="0" cy="0" rx="150" ry="2.2" fill="#ffffff" fill-opacity="0.86"/>` +
      `<circle cx="0" cy="0" r="64" fill="url(#qs-core)"/>` +
      `<circle cx="0" cy="0" r="18" fill="#ffffff"/>` +
    `</g>` +
    spark(320, 180, 38, '#ffffff', 0.96) +
    spark(320, 180, 22, '#FFEBA3', 0.86) +
    spark(132, 236, 8, '#FF6FB5', 0.78) +
    spark(508, 122, 9, '#7DF9FF', 0.82),
    '0 0 640 360',
  ],
  binary: [
    'Двойная звезда',
    `<defs>` +
      `<radialGradient id="bn-bg" cx="50%" cy="50%" r="72%"><stop offset="0%" stop-color="#191038"/><stop offset="56%" stop-color="#0b0820"/><stop offset="100%" stop-color="#060512"/></radialGradient>` +
      `<radialGradient id="bn-gold" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#ffffff"/><stop offset="22%" stop-color="#FFEBA3"/><stop offset="48%" stop-color="#FFB86C" stop-opacity="0.76"/><stop offset="76%" stop-color="#FF6FB5" stop-opacity="0.28"/><stop offset="100%" stop-color="#FF6FB5" stop-opacity="0"/></radialGradient>` +
      `<radialGradient id="bn-blue" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#ffffff"/><stop offset="24%" stop-color="#7DF9FF"/><stop offset="52%" stop-color="#9F85FF" stop-opacity="0.62"/><stop offset="80%" stop-color="#7DF9FF" stop-opacity="0.18"/><stop offset="100%" stop-color="#7DF9FF" stop-opacity="0"/></radialGradient>` +
      `<linearGradient id="bn-flow" x1="0%" y1="60%" x2="100%" y2="40%"><stop offset="0%" stop-color="#FFEBA3" stop-opacity="0.9"/><stop offset="35%" stop-color="#FFB86C" stop-opacity="0.82"/><stop offset="65%" stop-color="#FF6FB5" stop-opacity="0.72"/><stop offset="100%" stop-color="#7DF9FF" stop-opacity="0.92"/></linearGradient>` +
    `</defs>` +
    `<rect width="640" height="360" fill="url(#bn-bg)"/>` +
    starDots([[54,54,1.4,'#fff',0.74],[116,304,1.6,'#FFB86C',0.72],[574,56,1.5,'#7DF9FF',0.78],[554,302,1.4,'#D5C6FA',0.72],[88,162,1.2,'#FFEBA3',0.64],[566,184,1.2,'#B7EAD3',0.64],[312,44,1.3,'#fff',0.68],[334,322,1.4,'#FF6FB5',0.68]]) +
    `<ellipse cx="320" cy="180" rx="224" ry="86" fill="none" stroke="#D5C6FA" stroke-width="1.3" stroke-opacity="0.26" stroke-dasharray="6 8" transform="rotate(-11 320 180)"/>` +
    `<ellipse cx="320" cy="180" rx="146" ry="54" fill="none" stroke="#9F85FF" stroke-width="1.4" stroke-opacity="0.34" transform="rotate(-11 320 180)"/>` +
    `<path d="M214 198C276 138 344 226 426 156" fill="none" stroke="url(#bn-flow)" stroke-width="18" stroke-linecap="round" opacity="0.46"/>` +
    `<path d="M214 198C284 148 340 218 426 156" fill="none" stroke="url(#bn-flow)" stroke-width="6" stroke-linecap="round" opacity="0.9"/>` +
    `<path d="M224 212C294 242 356 122 420 144" fill="none" stroke="#D5C6FA" stroke-width="2.2" stroke-opacity="0.54" stroke-linecap="round"/>` +
    starDots([[286,174,2.4,'#FFEBA3',0.9],[318,184,2,'#FF6FB5',0.86],[352,188,2.2,'#D5C6FA',0.86],[378,176,2.4,'#7DF9FF',0.9],[326,160,1.6,'#fff',0.8]]) +
    `<circle cx="210" cy="198" r="108" fill="url(#bn-gold)"/>` +
    `<circle cx="210" cy="198" r="34" fill="#FFEBA3"/>` +
    `<circle cx="210" cy="198" r="22" fill="#ffffff"/>` +
    `<circle cx="430" cy="156" r="96" fill="url(#bn-blue)"/>` +
    `<circle cx="430" cy="156" r="26" fill="#7DF9FF"/>` +
    `<circle cx="430" cy="156" r="16" fill="#ffffff"/>` +
    spark(210, 198, 28, '#FFEBA3', 0.92) +
    spark(430, 156, 26, '#7DF9FF', 0.95) +
    spark(322, 180, 9, '#ffffff', 0.85),
    '0 0 640 360',
  ],
  rings: [
    'Ледяной гигант',
    `<defs>` +
      `<radialGradient id="rg-bg" cx="50%" cy="46%" r="72%"><stop offset="0%" stop-color="#111d3a"/><stop offset="56%" stop-color="#090c20"/><stop offset="100%" stop-color="#060512"/></radialGradient>` +
      `<radialGradient id="rg-pl" cx="32%" cy="28%" r="74%"><stop offset="0%" stop-color="#B7EAD3"/><stop offset="28%" stop-color="#7DF9FF"/><stop offset="56%" stop-color="#5a65df"/><stop offset="82%" stop-color="#221952"/><stop offset="100%" stop-color="#09081b"/></radialGradient>` +
      `<linearGradient id="rg-ring" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#7DF9FF" stop-opacity="0.22"/><stop offset="32%" stop-color="#B7EAD3" stop-opacity="0.86"/><stop offset="68%" stop-color="#D5C6FA" stop-opacity="0.82"/><stop offset="100%" stop-color="#9F85FF" stop-opacity="0.2"/></linearGradient>` +
      `<radialGradient id="rg-halo" cx="50%" cy="50%" r="50%"><stop offset="52%" stop-color="#7DF9FF" stop-opacity="0.34"/><stop offset="78%" stop-color="#9F85FF" stop-opacity="0.12"/><stop offset="100%" stop-color="#060512" stop-opacity="0"/></radialGradient>` +
    `</defs>` +
    `<rect width="640" height="360" fill="url(#rg-bg)"/>` +
    `<circle cx="320" cy="180" r="144" fill="url(#rg-halo)"/>` +
    starDots([[52,58,1.4,'#fff',0.78],[118,284,1.6,'#B7EAD3',0.74],[576,66,1.5,'#D5C6FA',0.78],[554,296,1.4,'#7DF9FF',0.76],[94,168,1.2,'#fff',0.6],[546,162,1.2,'#FFEBA3',0.66],[226,42,1.2,'#7DF9FF',0.7],[424,322,1.4,'#D5C6FA',0.68]]) +
    `<g transform="translate(320 180) rotate(26)">` +
      `<path d="M-212 0A212 46 0 0 1 212 0" fill="none" stroke="url(#rg-ring)" stroke-width="11" stroke-opacity="0.56"/>` +
      `<path d="M-178 0A178 36 0 0 1 178 0" fill="none" stroke="#7DF9FF" stroke-width="3" stroke-opacity="0.62"/>` +
      `<path d="M-234 0A234 52 0 0 1 234 0" fill="none" stroke="#D5C6FA" stroke-width="1.6" stroke-opacity="0.4" stroke-dasharray="7 6"/>` +
    `</g>` +
    `<circle cx="320" cy="180" r="88" fill="url(#rg-pl)"/>` +
    `<path d="M242 152Q320 132 398 158" fill="none" stroke="#B7EAD3" stroke-width="6" stroke-opacity="0.22" stroke-linecap="round"/>` +
    `<path d="M236 184Q320 166 404 192" fill="none" stroke="#D5C6FA" stroke-width="8" stroke-opacity="0.18" stroke-linecap="round"/>` +
    `<path d="M248 218Q320 202 392 224" fill="none" stroke="#7DF9FF" stroke-width="5" stroke-opacity="0.16" stroke-linecap="round"/>` +
    `<path d="M254 124A88 88 0 0 1 364 104" fill="none" stroke="#B7EAD3" stroke-width="2.5" stroke-opacity="0.72" stroke-linecap="round"/>` +
    `<g transform="translate(320 180) rotate(26)">` +
      `<path d="M-212 0A212 46 0 0 0 212 0" fill="none" stroke="url(#rg-ring)" stroke-width="10" stroke-opacity="0.88"/>` +
      `<path d="M-178 0A178 36 0 0 0 178 0" fill="none" stroke="#B7EAD3" stroke-width="2.8" stroke-opacity="0.86"/>` +
      `<path d="M-234 0A234 52 0 0 0 234 0" fill="none" stroke="#D5C6FA" stroke-width="1.6" stroke-opacity="0.58" stroke-dasharray="7 6"/>` +
    `</g>` +
    `<circle cx="152" cy="94" r="14" fill="#D5C6FA"/><circle cx="157" cy="98" r="12" fill="#181238" fill-opacity="0.62"/>` +
    `<circle cx="510" cy="242" r="10" fill="#B7EAD3"/><circle cx="514" cy="245" r="8.5" fill="#10203a" fill-opacity="0.6"/>` +
    `<circle cx="192" cy="284" r="6.5" fill="#FFEBA3"/>` +
    spark(468, 92, 10, '#7DF9FF', 0.86) +
    spark(124, 152, 8, '#D5C6FA', 0.8),
    '0 0 640 360',
  ],
  meteor: [
    'Метеоритный дождь',
    `<defs>` +
      `<linearGradient id="mt-sky" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#060512"/><stop offset="56%" stop-color="#110d2b"/><stop offset="86%" stop-color="#22174a"/><stop offset="100%" stop-color="#352063"/></linearGradient>` +
      `<radialGradient id="mt-hor" cx="50%" cy="100%" r="62%"><stop offset="0%" stop-color="#9F85FF" stop-opacity="0.42"/><stop offset="48%" stop-color="#FF6FB5" stop-opacity="0.18"/><stop offset="100%" stop-color="#060512" stop-opacity="0"/></radialGradient>` +
      `<linearGradient id="mt-s1" x1="100%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#7DF9FF" stop-opacity="0"/><stop offset="68%" stop-color="#7DF9FF" stop-opacity="0.82"/><stop offset="100%" stop-color="#ffffff"/></linearGradient>` +
      `<linearGradient id="mt-s2" x1="100%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#FF6FB5" stop-opacity="0"/><stop offset="66%" stop-color="#FFB86C" stop-opacity="0.84"/><stop offset="100%" stop-color="#ffffff"/></linearGradient>` +
      `<linearGradient id="mt-s3" x1="100%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#D5C6FA" stop-opacity="0"/><stop offset="68%" stop-color="#B7EAD3" stop-opacity="0.84"/><stop offset="100%" stop-color="#ffffff"/></linearGradient>` +
    `</defs>` +
    `<rect width="640" height="360" fill="url(#mt-sky)"/>` +
    `<rect width="640" height="360" fill="url(#mt-hor)"/>` +
    starDots([[48,46,1.4,'#fff',0.78],[118,86,1.2,'#D5C6FA',0.72],[196,42,1.5,'#7DF9FF',0.76],[294,58,1.2,'#fff',0.68],[384,38,1.4,'#FFEBA3',0.78],[472,48,1.3,'#D5C6FA',0.72],[578,64,1.5,'#fff',0.76],[82,196,1.2,'#B7EAD3',0.66],[164,254,1.3,'#D5C6FA',0.68],[346,246,1.4,'#fff',0.7],[468,262,1.2,'#7DF9FF',0.66],[566,226,1.3,'#FF6FB5',0.68],[242,162,1.1,'#fff',0.62]]) +
    `<g stroke-linecap="round">` +
      `<line x1="590" y1="22" x2="368" y2="176" stroke="url(#mt-s1)" stroke-width="3.6"/>` +
      `<line x1="464" y1="18" x2="228" y2="196" stroke="url(#mt-s2)" stroke-width="4.2"/>` +
      `<line x1="336" y1="26" x2="124" y2="194" stroke="url(#mt-s3)" stroke-width="3.2"/>` +
      `<line x1="622" y1="92" x2="436" y2="232" stroke="url(#mt-s2)" stroke-width="3"/>` +
      `<line x1="232" y1="42" x2="72" y2="178" stroke="url(#mt-s1)" stroke-width="2.4"/>` +
      `<line x1="518" y1="108" x2="338" y2="254" stroke="url(#mt-s3)" stroke-width="2.8"/>` +
      `<line x1="406" y1="122" x2="254" y2="248" stroke="url(#mt-s1)" stroke-width="2.2"/>` +
      `<line x1="564" y1="186" x2="462" y2="270" stroke="url(#mt-s1)" stroke-width="2"/>` +
      `<line x1="278" y1="138" x2="174" y2="226" stroke="url(#mt-s2)" stroke-width="2"/>` +
    `</g>` +
    spark(228, 196, 15, '#ffffff', 0.96) +
    spark(228, 196, 9, '#FFEBA3', 0.9) +
    spark(368, 176, 13, '#7DF9FF', 0.94) +
    spark(124, 194, 11, '#B7EAD3', 0.9) +
    spark(436, 232, 10, '#FFB86C', 0.88) +
    spark(338, 254, 9, '#D5C6FA', 0.86) +
    `<path d="M0 318Q148 276 318 308T640 296V360H0Z" fill="#110c26"/>` +
    `<path d="M0 318Q148 276 318 308T640 296" fill="none" stroke="#9F85FF" stroke-width="1.5" stroke-opacity="0.45"/>` +
    `<path d="M0 334Q190 304 388 332T640 322V360H0Z" fill="#060512"/>`,
    '0 0 640 360',
  ],

  // Созвездия (обложки карточек списков задач)
  orion: [
    'Орион',
    `<defs>` +
      `<radialGradient id="or-bg" cx="48%" cy="46%" r="76%"><stop offset="0%" stop-color="#17163e"/><stop offset="52%" stop-color="#0b0c26"/><stop offset="100%" stop-color="#050614"/></radialGradient>` +
      `<radialGradient id="or-bet" cx="37%" cy="26%" r="42%"><stop offset="0%" stop-color="#FF8C5A" stop-opacity="0.5"/><stop offset="46%" stop-color="#FF6FB5" stop-opacity="0.16"/><stop offset="100%" stop-color="#050614" stop-opacity="0"/></radialGradient>` +
      `<radialGradient id="or-m42" cx="48%" cy="61%" r="28%"><stop offset="0%" stop-color="#FFE8F5" stop-opacity="0.72"/><stop offset="26%" stop-color="#FF6FB5" stop-opacity="0.48"/><stop offset="58%" stop-color="#9F85FF" stop-opacity="0.24"/><stop offset="100%" stop-color="#050614" stop-opacity="0"/></radialGradient>` +
      `<radialGradient id="or-m42b" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#7DF9FF" stop-opacity="0.58"/><stop offset="45%" stop-color="#F472B6" stop-opacity="0.34"/><stop offset="100%" stop-color="#9F85FF" stop-opacity="0"/></radialGradient>` +
      `<radialGradient id="or-rig" cx="62%" cy="74%" r="38%"><stop offset="0%" stop-color="#7DF9FF" stop-opacity="0.42"/><stop offset="52%" stop-color="#3B82F6" stop-opacity="0.18"/><stop offset="100%" stop-color="#050614" stop-opacity="0"/></radialGradient>` +
      haloDef('or-hw', '#FFB36B', '#FF6B4A') +
      haloDef('or-hc', '#7DF9FF', '#4F7BFF') +
      haloDef('or-hp', '#F9A8D4', '#9F85FF') +
    `</defs>` +
    `<rect width="640" height="360" fill="url(#or-bg)"/>` +
    `<rect width="640" height="360" fill="url(#or-bet)"/>` +
    `<rect width="640" height="360" fill="url(#or-rig)"/>` +
    `<rect width="640" height="360" fill="url(#or-m42)"/>` +
    skyGrid(314, 168, '#93C5FD', 142, 236, -14) +
    `<line x1="0" y1="184" x2="640" y2="128" stroke="#7DF9FF" stroke-width="0.9" stroke-opacity="0.16" stroke-dasharray="5 9"/>` +
    starDots([[44,48,1.2,'#fff',0.65],[92,118,1.5,'#D5C6FA',0.7],[128,236,1.2,'#7DF9FF',0.64],[78,308,1.4,'#FFEBA3',0.66],[164,174,1.1,'#fff',0.58],[198,298,1.3,'#93C5FD',0.62],[518,64,1.5,'#7DF9FF',0.72],[562,144,1.3,'#fff',0.66],[596,242,1.6,'#D5C6FA',0.7],[530,308,1.4,'#FFEBA3',0.68],[468,318,1.2,'#fff',0.58],[286,38,1.1,'#D5C6FA',0.6],[414,48,1.4,'#fff',0.68],[352,296,1.2,'#7DF9FF',0.6],[142,68,1.3,'#FFB86C',0.65],[586,74,1.1,'#fff',0.56],[64,218,1.1,'#D5C6FA',0.54],[510,214,1.2,'#FF6FB5',0.58]]) +
    `<g transform="translate(304 218) rotate(-20)">` +
      `<ellipse cx="0" cy="0" rx="46" ry="26" fill="url(#or-m42b)"/>` +
      `<ellipse cx="-10" cy="6" rx="28" ry="15" fill="url(#or-hp)" opacity="0.58"/>` +
      `<ellipse cx="12" cy="-5" rx="24" ry="13" fill="url(#or-hc)" opacity="0.48"/>` +
      `<path d="M-32 8 Q-6 -14 26 -6" fill="none" stroke="#F9A8D4" stroke-width="2" stroke-opacity="0.34" stroke-linecap="round"/>` +
      `<path d="M-22 -8 Q6 14 30 4" fill="none" stroke="#7DF9FF" stroke-width="1.6" stroke-opacity="0.32" stroke-linecap="round"/>` +
      starDots([[-3,-2,1.4,'#fff',0.95],[3,-1,1.3,'#7DF9FF',0.95],[0,3,1.2,'#FFEBA3',0.95]]) +
    `</g>` +
    cLinks([
      'M236 94 L312 54 L380 102 L346 160 L278 178 L236 94',
      'M278 178 L258 274 L396 264 L346 160',
      'M278 178 L312 169 L346 160',
      'M300 198 L304 218 L310 238',
      'M380 102 L456 116',
      'M438 82 L456 116 L458 154 L444 192',
      'M236 94 L196 72 L176 46',
    ], '#93C5FD', 0.78, '#7DF9FF') +
    cNode(236, 94, 5.2, 'or-hw', '#FFB36B', 22, true) +
    cNode(396, 264, 5.4, 'or-hc', '#7DF9FF', 24, true) +
    cNode(312, 169, 4.5, 'or-hc', '#BAE6FD', 17, true) +
    cNode(278, 178, 4.1, 'or-hc', '#BAE6FD', 14) +
    cNode(346, 160, 4.0, 'or-hc', '#BAE6FD', 13) +
    cNode(380, 102, 3.8, 'or-hc', '#D5C6FA', 11) +
    cNode(258, 274, 3.6, 'or-hc', '#BAE6FD', 10) +
    cNode(312, 54, 2.8, 'or-hp', '#E0E7FF', 7) +
    cNode(304, 218, 2.8, 'or-hp', '#F9A8D4', 10) +
    cNode(456, 116, 2.4, 'or-hc', '#D5C6FA', 6) +
    starDots([[438,82,2.1,'#D5C6FA',0.85],[458,154,2.1,'#D5C6FA',0.85],[444,192,2,'#D5C6FA',0.82],[196,72,2.1,'#FFEBA3',0.85],[176,46,1.9,'#FFEBA3',0.8],[300,198,2,'#F9A8D4',0.88],[310,238,2.1,'#D5C6FA',0.85]]),
    '0 0 640 360',
  ],

  cassiopeia: [
    'Кассиопея',
    `<defs>` +
      `<linearGradient id="cs-bg" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#070516"/><stop offset="50%" stop-color="#110d2e"/><stop offset="100%" stop-color="#080a22"/></linearGradient>` +
      `<linearGradient id="cs-mw" x1="28%" y1="8%" x2="72%" y2="92%"><stop offset="0%" stop-color="#070516" stop-opacity="0"/><stop offset="22%" stop-color="#8B5CF6" stop-opacity="0.16"/><stop offset="40%" stop-color="#67E8F9" stop-opacity="0.3"/><stop offset="50%" stop-color="#150d2e" stop-opacity="0.32"/><stop offset="62%" stop-color="#C084FC" stop-opacity="0.32"/><stop offset="78%" stop-color="#F472B6" stop-opacity="0.16"/><stop offset="100%" stop-color="#070516" stop-opacity="0"/></linearGradient>` +
      `<radialGradient id="cs-c1" cx="24%" cy="74%" r="36%"><stop offset="0%" stop-color="#FFB86C" stop-opacity="0.24"/><stop offset="48%" stop-color="#9F85FF" stop-opacity="0.18"/><stop offset="100%" stop-color="#070516" stop-opacity="0"/></radialGradient>` +
      `<radialGradient id="cs-c2" cx="50%" cy="48%" r="42%"><stop offset="0%" stop-color="#7DF9FF" stop-opacity="0.28"/><stop offset="52%" stop-color="#8B5CF6" stop-opacity="0.14"/><stop offset="100%" stop-color="#070516" stop-opacity="0"/></radialGradient>` +
      `<radialGradient id="cs-c3" cx="76%" cy="24%" r="38%"><stop offset="0%" stop-color="#F472B6" stop-opacity="0.26"/><stop offset="52%" stop-color="#67E8F9" stop-opacity="0.14"/><stop offset="100%" stop-color="#070516" stop-opacity="0"/></radialGradient>` +
      haloDef('cs-hc', '#7DF9FF', '#818CF8') +
      haloDef('cs-hw', '#FFD080', '#FF8A5B') +
      haloDef('cs-hl', '#E9D5FF', '#9F85FF') +
    `</defs>` +
    `<rect width="640" height="360" fill="url(#cs-bg)"/>` +
    `<rect width="640" height="360" fill="url(#cs-mw)"/>` +
    `<rect width="640" height="360" fill="url(#cs-c1)"/>` +
    `<rect width="640" height="360" fill="url(#cs-c2)"/>` +
    `<rect width="640" height="360" fill="url(#cs-c3)"/>` +
    `<path d="M-20 336 C160 264 330 176 660 22" fill="none" stroke="#E9D5FF" stroke-width="1.2" stroke-opacity="0.16" stroke-dasharray="3 9"/>` +
    skyGrid(320, 178, '#C4B5FD', 146, 240, -24) +
    starDots([[52,58,1.3,'#fff',0.72],[98,196,1.2,'#D5C6FA',0.66],[84,274,1.6,'#7DF9FF',0.74],[136,294,1.2,'#FFEBA3',0.7],[172,256,1.1,'#fff',0.66],[184,186,1.3,'#D5C6FA',0.72],[256,136,1.4,'#7DF9FF',0.74],[276,204,1.1,'#fff',0.68],[312,246,1.3,'#FF6FB5',0.7],[352,196,1.2,'#fff',0.7],[376,124,1.5,'#7DF9FF',0.76],[436,162,1.3,'#D5C6FA',0.72],[462,92,1.5,'#FFEBA3',0.76],[528,74,1.6,'#7DF9FF',0.8],[576,48,1.3,'#fff',0.74],[562,148,1.2,'#FF6FB5',0.66],[592,238,1.4,'#D5C6FA',0.64],[514,296,1.3,'#fff',0.62],[364,312,1.2,'#7DF9FF',0.6],[212,72,1.4,'#D5C6FA',0.68],[298,64,1.1,'#fff',0.6],[424,62,1.2,'#B7EAD3',0.66],[118,92,1.1,'#fff',0.58],[250,282,1.3,'#D5C6FA',0.68],[442,268,1.1,'#fff',0.58],[548,208,1.2,'#7DF9FF',0.62],[336,112,1.1,'#FFEBA3',0.7],[284,168,1.0,'#fff',0.66],[392,172,1.1,'#D5C6FA',0.7],[112,284,0.9,'#BAE6FD',0.65],[196,244,0.9,'#F9A8D4',0.68],[266,222,1.0,'#fff',0.64],[344,174,0.9,'#7DF9FF',0.7],[418,144,1.0,'#FFEBA3',0.68],[486,104,0.9,'#F9A8D4',0.68],[554,66,1.0,'#BAE6FD',0.72]]) +
    `<g opacity="0.78">` +
      starDots([[168,94,1.4,'#7DF9FF',0.9],[174,89,1.1,'#fff',0.85],[178,96,1.2,'#D5C6FA',0.85],[171,99,1.0,'#FFEBA3',0.8],[460,214,1.3,'#FF6FB5',0.85],[466,209,1.1,'#fff',0.8],[469,217,1.2,'#7DF9FF',0.85]]) +
    `</g>` +
    cLinks(['M144 134 L228 232 L320 152 L406 238 L494 128'], '#C4B5FD', 0.84, '#7DF9FF') +
    cNode(320, 152, 5.4, 'cs-hc', '#7DF9FF', 23, true) +
    cNode(228, 232, 5.1, 'cs-hw', '#FFD080', 20, true) +
    cNode(406, 238, 4.4, 'cs-hc', '#BAE6FD', 15) +
    cNode(144, 134, 4.2, 'cs-hw', '#FFEBA3', 14) +
    cNode(494, 128, 3.9, 'cs-hl', '#E9D5FF', 12),
    '0 0 640 360',
  ],

  ursa_major: [
    'Большая Медведица',
    `<defs>` +
      `<radialGradient id="um-bg" cx="56%" cy="44%" r="76%"><stop offset="0%" stop-color="#192b66"/><stop offset="52%" stop-color="#0b153c"/><stop offset="100%" stop-color="#040717"/></radialGradient>` +
      `<radialGradient id="um-gl1" cx="46%" cy="48%" r="52%"><stop offset="0%" stop-color="#60A5FA" stop-opacity="0.38"/><stop offset="55%" stop-color="#3730A3" stop-opacity="0.18"/><stop offset="100%" stop-color="#040717" stop-opacity="0"/></radialGradient>` +
      `<radialGradient id="um-gl2" cx="76%" cy="44%" r="38%"><stop offset="0%" stop-color="#7DF9FF" stop-opacity="0.3"/><stop offset="58%" stop-color="#818CF8" stop-opacity="0.14"/><stop offset="100%" stop-color="#040717" stop-opacity="0"/></radialGradient>` +
      haloDef('um-hi', '#8EE8FF', '#3B82F6') +
      haloDef('um-hw', '#FFE6A7', '#F59E0B') +
    `</defs>` +
    `<rect width="640" height="360" fill="url(#um-bg)"/>` +
    `<rect width="640" height="360" fill="url(#um-gl1)"/>` +
    `<rect width="640" height="360" fill="url(#um-gl2)"/>` +
    `<g fill="none" stroke="#93C5FD">` +
      `<circle cx="516" cy="-18" r="174" stroke-width="0.9" stroke-opacity="0.16" stroke-dasharray="5 8"/>` +
      `<circle cx="516" cy="-18" r="276" stroke-width="0.85" stroke-opacity="0.13"/>` +
      `<circle cx="516" cy="-18" r="382" stroke-width="0.8" stroke-opacity="0.1" stroke-dasharray="3 9"/>` +
      `<line x1="472" y1="248" x2="504" y2="26" stroke="#7DF9FF" stroke-width="1" stroke-opacity="0.28" stroke-dasharray="4 6"/>` +
    `</g>` +
    starDots([[52,62,1.3,'#fff',0.7],[96,248,1.5,'#93C5FD',0.68],[156,76,1.2,'#D5C6FA',0.66],[168,284,1.3,'#fff',0.62],[242,74,1.4,'#7DF9FF',0.7],[256,262,1.2,'#fff',0.6],[322,86,1.3,'#93C5FD',0.66],[316,310,1.5,'#D5C6FA',0.64],[414,92,1.2,'#fff',0.64],[426,318,1.3,'#7DF9FF',0.68],[548,78,1.5,'#FFEBA3',0.72],[586,158,1.4,'#93C5FD',0.7],[564,284,1.3,'#fff',0.64],[64,142,1.1,'#7DF9FF',0.58],[596,226,1.2,'#D5C6FA',0.62],[504,26,2.2,'#FFEBA3',0.88],[444,198,1.1,'#fff',0.56],[296,216,1.0,'#93C5FD',0.55]]) +
    spark(504, 26, 7, '#FFEBA3', 0.78) +
    cLinks(['M118 166 L198 138 L272 160 L340 188 L366 258 L472 248 L486 154 L340 188'], '#7DD3FC', 0.84, '#60A5FA') +
    cNode(272, 160, 5.2, 'um-hi', '#8EE8FF', 22, true) +
    cNode(486, 154, 5.1, 'um-hw', '#FFE6A7', 20, true) +
    cNode(198, 138, 4.6, 'um-hi', '#BAE6FD', 16) +
    `<circle cx="208" cy="127" r="2.2" fill="#E0F2FE" fill-opacity="0.92"/>` +
    cNode(472, 248, 4.5, 'um-hi', '#93C5FD', 15) +
    cNode(118, 166, 4.4, 'um-hi', '#7DF9FF', 15) +
    cNode(366, 258, 4.1, 'um-hi', '#BAE6FD', 13) +
    cNode(340, 188, 3.6, 'um-hi', '#DBEAFE', 10),
    '0 0 640 360',
  ],

  scorpius: [
    'Скорпион',
    `<defs>` +
      `<radialGradient id="sc-bg" cx="42%" cy="46%" r="76%"><stop offset="0%" stop-color="#29112b"/><stop offset="52%" stop-color="#14081c"/><stop offset="100%" stop-color="#080310"/></radialGradient>` +
      `<radialGradient id="sc-ant" cx="39%" cy="44%" r="42%"><stop offset="0%" stop-color="#FF5470" stop-opacity="0.54"/><stop offset="38%" stop-color="#FF9F43" stop-opacity="0.28"/><stop offset="72%" stop-color="#7C2D12" stop-opacity="0.12"/><stop offset="100%" stop-color="#080310" stop-opacity="0"/></radialGradient>` +
      `<linearGradient id="sc-dust" x1="34%" y1="16%" x2="78%" y2="96%"><stop offset="0%" stop-color="#080310" stop-opacity="0"/><stop offset="28%" stop-color="#EC4899" stop-opacity="0.14"/><stop offset="54%" stop-color="#F97316" stop-opacity="0.26"/><stop offset="74%" stop-color="#A855F7" stop-opacity="0.18"/><stop offset="100%" stop-color="#080310" stop-opacity="0"/></linearGradient>` +
      `<radialGradient id="sc-tail" cx="72%" cy="68%" r="40%"><stop offset="0%" stop-color="#FB923C" stop-opacity="0.28"/><stop offset="48%" stop-color="#EC4899" stop-opacity="0.16"/><stop offset="100%" stop-color="#080310" stop-opacity="0"/></radialGradient>` +
      haloDef('sc-hr', '#FF758C', '#FF3B5C') +
      haloDef('sc-ha', '#FFD080', '#F97316') +
      haloDef('sc-hc', '#7DF9FF', '#60A5FA') +
    `</defs>` +
    `<rect width="640" height="360" fill="url(#sc-bg)"/>` +
    `<rect width="640" height="360" fill="url(#sc-dust)"/>` +
    `<rect width="640" height="360" fill="url(#sc-tail)"/>` +
    `<rect width="640" height="360" fill="url(#sc-ant)"/>` +
    `<path d="M180 342 Q376 290 584 126" fill="none" stroke="#FFB86C" stroke-width="1.6" stroke-opacity="0.2" stroke-dasharray="5 9" stroke-linecap="round"/>` +
    `<path d="M210 352 Q396 300 594 148" fill="none" stroke="#F472B6" stroke-width="1.2" stroke-opacity="0.18" stroke-linecap="round"/>` +
    skyGrid(318, 186, '#FDA4AF', 148, 242, 16) +
    starDots([[52,58,1.3,'#fff',0.68],[96,264,1.5,'#FFB86C',0.66],[104,116,1.2,'#F9A8D4',0.64],[206,62,1.4,'#FFEBA3',0.7],[298,74,1.3,'#fff',0.66],[386,62,1.5,'#D5C6FA',0.7],[464,84,1.3,'#7DF9FF',0.72],[574,64,1.4,'#fff',0.7],[584,186,1.2,'#F9A8D4',0.66],[566,296,1.5,'#FFB86C',0.68],[494,322,1.2,'#fff',0.6],[324,316,1.3,'#FFEBA3',0.64],[214,296,1.4,'#D5C6FA',0.62],[72,188,1.1,'#fff',0.56],[424,158,1.2,'#FFB86C',0.64],[364,188,1.1,'#fff',0.6],[538,142,1.3,'#7DF9FF',0.7],[454,228,1.1,'#F9A8D4',0.64],[388,242,1.0,'#FFEBA3',0.64]]) +
    cLinks([
      'M154 96 L208 144 M142 146 L208 144 M156 194 L208 144',
      'M154 96 L142 146 L156 194',
      'M208 144 L250 158 L282 190 L318 232 L360 268 L414 286 L466 272 L504 230 L496 174 L476 184',
    ], '#FDA4AF', 0.8, '#FF6B6B') +
    cNode(250, 158, 5.8, 'sc-hr', '#FF758C', 26, true) +
    cNode(496, 174, 4.8, 'sc-hc', '#7DF9FF', 18, true) +
    cNode(142, 146, 4.2, 'sc-ha', '#FFE29A', 13) +
    cNode(154, 96, 3.9, 'sc-ha', '#FFE29A', 11) +
    cNode(466, 272, 4.1, 'sc-ha', '#FFD080', 12) +
    cNode(318, 232, 3.9, 'sc-ha', '#FFB86C', 11) +
    cNode(156, 194, 3.5, 'sc-ha', '#FFE29A', 9) +
    cNode(208, 144, 3.3, 'sc-hr', '#FDA4AF', 8) +
    cNode(282, 190, 3.2, 'sc-ha', '#FFD080', 8) +
    cNode(360, 268, 3.4, 'sc-ha', '#FFE29A', 8) +
    cNode(414, 286, 3.6, 'sc-ha', '#FFD080', 9) +
    cNode(504, 230, 3.6, 'sc-hc', '#BAE6FD', 9) +
    cNode(476, 184, 3.3, 'sc-hc', '#BAE6FD', 9),
    '0 0 640 360',
  ],

  cygnus: [
    'Лебедь',
    `<defs>` +
      `<radialGradient id="cy-bg" cx="48%" cy="48%" r="76%"><stop offset="0%" stop-color="#132245"/><stop offset="52%" stop-color="#0a122c"/><stop offset="100%" stop-color="#050816"/></radialGradient>` +
      `<radialGradient id="cy-g1" cx="31%" cy="28%" r="44%"><stop offset="0%" stop-color="#4EEAF6" stop-opacity="0.4"/><stop offset="54%" stop-color="#2563EB" stop-opacity="0.16"/><stop offset="100%" stop-color="#050816" stop-opacity="0"/></radialGradient>` +
      `<radialGradient id="cy-g2" cx="72%" cy="54%" r="42%"><stop offset="0%" stop-color="#C084FC" stop-opacity="0.34"/><stop offset="50%" stop-color="#F472B6" stop-opacity="0.16"/><stop offset="100%" stop-color="#050816" stop-opacity="0"/></radialGradient>` +
      `<radialGradient id="cy-g3" cx="30%" cy="74%" r="34%"><stop offset="0%" stop-color="#2DD4BF" stop-opacity="0.28"/><stop offset="54%" stop-color="#8B5CF6" stop-opacity="0.14"/><stop offset="100%" stop-color="#050816" stop-opacity="0"/></radialGradient>` +
      `<linearGradient id="cy-v1" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#4EEAF6" stop-opacity="0"/><stop offset="32%" stop-color="#4EEAF6" stop-opacity="0.72"/><stop offset="68%" stop-color="#C084FC" stop-opacity="0.62"/><stop offset="100%" stop-color="#F472B6" stop-opacity="0"/></linearGradient>` +
      `<linearGradient id="cy-v2" x1="100%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#F472B6" stop-opacity="0"/><stop offset="36%" stop-color="#C084FC" stop-opacity="0.66"/><stop offset="72%" stop-color="#5EEAD4" stop-opacity="0.72"/><stop offset="100%" stop-color="#5EEAD4" stop-opacity="0"/></linearGradient>` +
      haloDef('cy-hc', '#7DF9FF', '#38BDF8') +
      haloDef('cy-hw', '#FFE6A7', '#FB923C') +
      haloDef('cy-hv', '#E9D5FF', '#A855F7') +
    `</defs>` +
    `<rect width="640" height="360" fill="url(#cy-bg)"/>` +
    `<rect width="640" height="360" fill="url(#cy-g1)"/>` +
    `<rect width="640" height="360" fill="url(#cy-g2)"/>` +
    `<rect width="640" height="360" fill="url(#cy-g3)"/>` +
    `<g fill="none" stroke-linecap="round">` +
      `<path d="M98 206 C174 166 250 208 296 318" stroke="url(#cy-v1)" stroke-width="4.5" stroke-opacity="0.48"/>` +
      `<path d="M112 218 C184 182 246 218 286 312" stroke="url(#cy-v1)" stroke-width="2.2" stroke-opacity="0.72"/>` +
      `<path d="M124 232 C190 198 240 228 274 304" stroke="#5EEAD4" stroke-width="1.2" stroke-opacity="0.58"/>` +
      `<path d="M106 226 C168 188 232 230 264 316" stroke="#C084FC" stroke-width="1.1" stroke-opacity="0.45"/>` +
      `<path d="M382 184 C444 118 524 128 580 232" stroke="url(#cy-v2)" stroke-width="4.2" stroke-opacity="0.48"/>` +
      `<path d="M394 176 C450 124 518 136 566 222" stroke="url(#cy-v2)" stroke-width="2" stroke-opacity="0.74"/>` +
      `<path d="M406 168 C456 132 512 146 552 212" stroke="#F472B6" stroke-width="1.2" stroke-opacity="0.54"/>` +
      `<path d="M390 192 C448 136 516 146 558 234" stroke="#5EEAD4" stroke-width="1.1" stroke-opacity="0.44"/>` +
    `</g>` +
    skyGrid(322, 174, '#67E8F9', 144, 240, -34) +
    starDots([[58,52,1.3,'#fff',0.72],[112,118,1.4,'#7DF9FF',0.72],[78,284,1.5,'#C084FC',0.68],[152,184,1.1,'#fff',0.62],[254,66,1.4,'#BAE6FD',0.72],[346,54,1.3,'#fff',0.68],[544,58,1.6,'#7DF9FF',0.76],[586,126,1.3,'#F472B6',0.68],[574,282,1.5,'#D5C6FA',0.7],[424,312,1.3,'#fff',0.64],[312,286,1.4,'#5EEAD4',0.68],[214,322,1.2,'#fff',0.6],[142,258,1.2,'#7DF9FF',0.66],[486,192,1.3,'#C084FC',0.68],[284,132,1.1,'#fff',0.64],[364,218,1.2,'#FFEBA3',0.64]]) +
    cLinks([
      'M198 92 L322 174 L464 266',
      'M178 294 L246 250 L322 174 L398 102 L470 66',
    ], '#7DF9FF', 0.82, '#A78BFA') +
    cNode(198, 92, 5.6, 'cy-hc', '#7DF9FF', 26, true) +
    cNode(322, 174, 4.8, 'cy-hw', '#FFEFC2', 18, true) +
    cNode(464, 266, 4.3, 'cy-hw', '#FFB86C', 14) +
    `<circle cx="473" cy="259" r="2.1" fill="#7DF9FF" fill-opacity="0.95"/>` +
    cNode(246, 250, 4.2, 'cy-hv', '#E9D5FF', 13) +
    cNode(398, 102, 4.1, 'cy-hc', '#BAE6FD', 13) +
    cNode(178, 294, 3.4, 'cy-hv', '#D5C6FA', 9) +
    cNode(470, 66, 3.5, 'cy-hc', '#BAE6FD', 9),
    '0 0 640 360',
  ],

  lyra: [
    'Лира',
    `<defs>` +
      `<radialGradient id="ly-bg" cx="44%" cy="38%" r="76%"><stop offset="0%" stop-color="#171b4d"/><stop offset="52%" stop-color="#0b0e2d"/><stop offset="100%" stop-color="#050616"/></radialGradient>` +
      `<radialGradient id="ly-vg" cx="38%" cy="30%" r="46%"><stop offset="0%" stop-color="#7DF9FF" stop-opacity="0.54"/><stop offset="36%" stop-color="#60A5FA" stop-opacity="0.26"/><stop offset="72%" stop-color="#8B5CF6" stop-opacity="0.12"/><stop offset="100%" stop-color="#050616" stop-opacity="0"/></radialGradient>` +
      `<radialGradient id="ly-m57" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#7DF9FF" stop-opacity="0.3"/><stop offset="46%" stop-color="#5EEAD4" stop-opacity="0.48"/><stop offset="74%" stop-color="#FF6FB5" stop-opacity="0.38"/><stop offset="100%" stop-color="#FF6FB5" stop-opacity="0"/></radialGradient>` +
      haloDef('ly-hv', '#80F5FF', '#3B82F6') +
      haloDef('ly-hl', '#D5C6FA', '#8B5CF6') +
    `</defs>` +
    `<rect width="640" height="360" fill="url(#ly-bg)"/>` +
    `<rect width="640" height="360" fill="url(#ly-vg)"/>` +
    `<g fill="none" stroke="#80F5FF">` +
      `<circle cx="244" cy="108" r="78" stroke-width="0.9" stroke-opacity="0.2"/>` +
      `<circle cx="244" cy="108" r="134" stroke-width="0.85" stroke-opacity="0.14" stroke-dasharray="4 7"/>` +
      `<circle cx="244" cy="108" r="206" stroke-width="0.8" stroke-opacity="0.1"/>` +
      `<path d="M96 310 Q282 238 564 72" stroke="#C4B5FD" stroke-width="0.85" stroke-opacity="0.14"/>` +
    `</g>` +
    starDots([[54,68,1.4,'#fff',0.74],[116,184,1.3,'#80F5FF',0.7],[78,284,1.5,'#D5C6FA',0.68],[162,296,1.2,'#fff',0.62],[246,288,1.3,'#93C5FD',0.66],[336,68,1.4,'#fff',0.7],[446,66,1.5,'#7DF9FF',0.74],[524,96,1.3,'#D5C6FA',0.7],[578,162,1.5,'#FFEBA3',0.72],[546,268,1.4,'#80F5FF',0.7],[476,312,1.2,'#fff',0.64],[312,316,1.2,'#FF6FB5',0.62],[122,64,1.2,'#BAE6FD',0.68],[486,184,1.1,'#fff',0.6],[284,60,1.2,'#D5C6FA',0.64]]) +
    `<g transform="translate(402 243) rotate(-12)">` +
      `<ellipse cx="0" cy="0" rx="26" ry="18" fill="url(#ly-m57)"/>` +
      `<ellipse cx="0" cy="0" rx="13.5" ry="9" fill="none" stroke="#FF6FB5" stroke-width="1.8" stroke-opacity="0.62"/>` +
      `<ellipse cx="0" cy="0" rx="10.2" ry="6.6" fill="none" stroke="#5EEAD4" stroke-width="2" stroke-opacity="0.84"/>` +
      `<circle cx="0" cy="0" r="1.4" fill="#ffffff"/>` +
    `</g>` +
    cLinks([
      'M197 86 L244 108 L304 148',
      'M304 148 L384 134 L444 234 L360 252 Z',
    ], '#93C5FD', 0.84, '#7DF9FF') +
    `<g transform="translate(244 108) rotate(45)">` +
      spark(0, 0, 18, '#80F5FF', 0.65) +
    `</g>` +
    cNode(244, 108, 6.0, 'ly-hv', '#80F5FF', 28, true) +
    cNode(444, 234, 4.4, 'ly-hv', '#BAE6FD', 14) +
    cNode(360, 252, 4.3, 'ly-hl', '#E9D5FF', 14) +
    cNode(304, 148, 3.6, 'ly-hl', '#D5C6FA', 10) +
    cNode(384, 134, 3.5, 'ly-hl', '#E9D5FF', 9) +
    `<circle cx="194" cy="89" r="2.5" fill="#ffffff"/><circle cx="201" cy="82" r="2.2" fill="#BAE6FD"/>`,
    '0 0 640 360',
  ],

  draco: [
    'Дракон',
    `<defs>` +
      `<radialGradient id="dr-bg" cx="50%" cy="48%" r="76%"><stop offset="0%" stop-color="#112836"/><stop offset="48%" stop-color="#0a1628"/><stop offset="100%" stop-color="#050915"/></radialGradient>` +
      `<radialGradient id="dr-em" cx="30%" cy="38%" r="46%"><stop offset="0%" stop-color="#34D399" stop-opacity="0.38"/><stop offset="52%" stop-color="#0D9488" stop-opacity="0.16"/><stop offset="100%" stop-color="#050915" stop-opacity="0"/></radialGradient>` +
      `<radialGradient id="dr-mid" cx="48%" cy="68%" r="36%"><stop offset="0%" stop-color="#2DD4BF" stop-opacity="0.28"/><stop offset="54%" stop-color="#8B5CF6" stop-opacity="0.16"/><stop offset="100%" stop-color="#050915" stop-opacity="0"/></radialGradient>` +
      `<radialGradient id="dr-li" cx="72%" cy="46%" r="44%"><stop offset="0%" stop-color="#C084FC" stop-opacity="0.38"/><stop offset="52%" stop-color="#7E22CE" stop-opacity="0.16"/><stop offset="100%" stop-color="#050915" stop-opacity="0"/></radialGradient>` +
      `<linearGradient id="dr-rib" x1="8%" y1="50%" x2="92%" y2="50%"><stop offset="0%" stop-color="#34D399" stop-opacity="0"/><stop offset="28%" stop-color="#5EEAD4" stop-opacity="0.52"/><stop offset="68%" stop-color="#C084FC" stop-opacity="0.52"/><stop offset="100%" stop-color="#E879F9" stop-opacity="0"/></linearGradient>` +
      haloDef('dr-he', '#5EEAD4', '#10B981') +
      haloDef('dr-hl', '#E9D5FF', '#A855F7') +
      haloDef('dr-hw', '#FFD080', '#F97316') +
    `</defs>` +
    `<rect width="640" height="360" fill="url(#dr-bg)"/>` +
    `<rect width="640" height="360" fill="url(#dr-em)"/>` +
    `<rect width="640" height="360" fill="url(#dr-mid)"/>` +
    `<rect width="640" height="360" fill="url(#dr-li)"/>` +
    `<g fill="none" stroke-linecap="round">` +
      `<path d="M84 176 C158 62 284 72 246 184 C216 274 336 296 392 192 C432 118 492 94 556 146" stroke="url(#dr-rib)" stroke-width="4" stroke-opacity="0.42"/>` +
      `<path d="M94 188 C166 76 294 84 256 192 C228 266 332 286 384 186 C424 114 486 88 548 136" stroke="url(#dr-rib)" stroke-width="1.3" stroke-opacity="0.38" stroke-dasharray="5 8"/>` +
    `</g>` +
    skyGrid(312, 178, '#5EEAD4', 142, 238, 12) +
    starDots([[52,64,1.3,'#fff',0.7],[96,268,1.5,'#5EEAD4',0.7],[158,52,1.2,'#D5C6FA',0.66],[168,288,1.3,'#fff',0.62],[318,62,1.5,'#5EEAD4',0.72],[384,78,1.3,'#C084FC',0.7],[564,66,1.5,'#FFEBA3',0.74],[588,214,1.4,'#E879F9',0.68],[534,298,1.3,'#fff',0.64],[426,296,1.4,'#C084FC',0.66],[252,312,1.2,'#5EEAD4',0.62],[72,216,1.1,'#fff',0.56],[334,152,1.2,'#D5C6FA',0.62],[184,194,1.1,'#5EEAD4',0.6],[538,162,1.2,'#fff',0.64]]) +
    cLinks([
      'M492 130 L446 102 L432 148 L478 174 Z',
      'M432 148 L382 174 L354 232 L298 260 L244 230 L230 170 L268 114 L214 84 L156 108 L110 158',
    ], '#6EE7B7', 0.82, '#A855F7') +
    cNode(492, 130, 5.2, 'dr-hw', '#FFD080', 22, true) +
    cNode(214, 84, 4.6, 'dr-he', '#5EEAD4', 17, true) +
    cNode(446, 102, 4.3, 'dr-hl', '#F3E8FF', 14) +
    cNode(354, 232, 4.1, 'dr-hl', '#E9D5FF', 13) +
    cNode(298, 260, 3.8, 'dr-he', '#99F6E4', 11) +
    cNode(478, 174, 3.7, 'dr-hl', '#E9D5FF', 10) +
    cNode(432, 148, 3.5, 'dr-hl', '#D5C6FA', 9) +
    cNode(382, 174, 3.6, 'dr-hl', '#E9D5FF', 10) +
    cNode(244, 230, 3.5, 'dr-he', '#A7F3D0', 9) +
    cNode(230, 170, 3.4, 'dr-he', '#A7F3D0', 8) +
    cNode(268, 114, 3.6, 'dr-he', '#99F6E4', 10) +
    cNode(156, 108, 3.6, 'dr-he', '#5EEAD4', 10) +
    cNode(110, 158, 3.8, 'dr-he', '#99F6E4', 11),
    '0 0 640 360',
  ],

  pegasus: [
    'Пегас',
    `<defs>` +
      `<radialGradient id="pg-bg" cx="50%" cy="48%" r="76%"><stop offset="0%" stop-color="#19286e"/><stop offset="50%" stop-color="#0b1442"/><stop offset="100%" stop-color="#04071c"/></radialGradient>` +
      `<radialGradient id="pg-gl1" cx="50%" cy="50%" r="48%"><stop offset="0%" stop-color="#60A5FA" stop-opacity="0.36"/><stop offset="56%" stop-color="#4338CA" stop-opacity="0.18"/><stop offset="100%" stop-color="#04071c" stop-opacity="0"/></radialGradient>` +
      `<radialGradient id="pg-gl2" cx="84%" cy="48%" r="32%"><stop offset="0%" stop-color="#FFB86C" stop-opacity="0.34"/><stop offset="56%" stop-color="#7C3AED" stop-opacity="0.12"/><stop offset="100%" stop-color="#04071c" stop-opacity="0"/></radialGradient>` +
      haloDef('pg-hb', '#7DF9FF', '#3B82F6') +
      haloDef('pg-hw', '#FFD080', '#F59E0B') +
      haloDef('pg-hl', '#E0E7FF', '#818CF8') +
    `</defs>` +
    `<rect width="640" height="360" fill="url(#pg-bg)"/>` +
    `<rect width="640" height="360" fill="url(#pg-gl1)"/>` +
    `<rect width="640" height="360" fill="url(#pg-gl2)"/>` +
    `<g fill="none" stroke="#93C5FD">` +
      `<rect x="234" y="102" width="178" height="154" rx="2" stroke-width="0.8" stroke-opacity="0.14" transform="rotate(-3 323 179)"/>` +
      `<circle cx="323" cy="179" r="144" stroke-width="0.85" stroke-opacity="0.17" stroke-dasharray="4 7"/>` +
      `<circle cx="323" cy="179" r="236" stroke-width="0.8" stroke-opacity="0.11"/>` +
      `<path d="M56 179 Q323 122 594 179" stroke-width="0.85" stroke-opacity="0.14"/>` +
      `<path d="M56 179 Q323 236 594 179" stroke-width="0.85" stroke-opacity="0.14"/>` +
    `</g>` +
    starDots([[52,64,1.3,'#fff',0.72],[92,188,1.2,'#93C5FD',0.66],[74,284,1.5,'#7DF9FF',0.7],[182,48,1.3,'#D5C6FA',0.68],[318,52,1.4,'#fff',0.72],[332,306,1.5,'#93C5FD',0.68],[464,306,1.3,'#FFEBA3',0.68],[578,66,1.4,'#7DF9FF',0.72],[592,276,1.5,'#D5C6FA',0.68],[216,312,1.2,'#fff',0.62],[320,174,1.2,'#93C5FD',0.58],[144,164,1.1,'#fff',0.6],[534,136,1.2,'#FFEBA3',0.64],[464,164,1.1,'#93C5FD',0.6],[296,142,1.0,'#fff',0.56],[354,204,1.1,'#D5C6FA',0.56]]) +
    cLinks([
      'M244 120 L392 112 L402 238 L254 246 Z',
      'M402 238 L468 228 L510 202 L546 178',
      'M392 112 L462 94 L520 108',
      'M392 112 L446 66 L502 58',
      'M244 120 L174 96 L114 116',
      'M254 246 L182 270 L122 250',
    ], '#93C5FD', 0.84, '#60A5FA') +
    cNode(546, 178, 5.2, 'pg-hw', '#FFB86C', 21, true) +
    cNode(244, 120, 5.0, 'pg-hb', '#7DF9FF', 19, true) +
    cNode(402, 238, 5.0, 'pg-hb', '#93C5FD', 19, true) +
    cNode(392, 112, 4.8, 'pg-hw', '#FFD4A3', 17, true) +
    cNode(254, 246, 4.3, 'pg-hl', '#E0E7FF', 14) +
    cNode(468, 228, 3.5, 'pg-hl', '#DBEAFE', 9) +
    cNode(510, 202, 3.4, 'pg-hl', '#DBEAFE', 8) +
    cNode(462, 94, 3.6, 'pg-hb', '#93C5FD', 10) +
    cNode(520, 108, 3.3, 'pg-hl', '#E0E7FF', 8) +
    cNode(446, 66, 3.4, 'pg-hb', '#BAE6FD', 8) +
    cNode(502, 58, 3.1, 'pg-hl', '#E0E7FF', 7) +
    cNode(174, 96, 3.5, 'pg-hb', '#BAE6FD', 9) +
    cNode(114, 116, 3.2, 'pg-hl', '#E0E7FF', 8) +
    cNode(182, 270, 3.4, 'pg-hl', '#DBEAFE', 8) +
    cNode(122, 250, 3.1, 'pg-hb', '#BAE6FD', 7),
    '0 0 640 360',
  ],

  leo: [
    'Лев',
    `<defs>` +
      `<radialGradient id="le-bg" cx="44%" cy="54%" r="76%"><stop offset="0%" stop-color="#29184a"/><stop offset="50%" stop-color="#140c2c"/><stop offset="100%" stop-color="#080515"/></radialGradient>` +
      `<radialGradient id="le-reg" cx="36%" cy="64%" r="44%"><stop offset="0%" stop-color="#FFE082" stop-opacity="0.46"/><stop offset="42%" stop-color="#F59E0B" stop-opacity="0.2"/><stop offset="76%" stop-color="#9333EA" stop-opacity="0.1"/><stop offset="100%" stop-color="#080515" stop-opacity="0"/></radialGradient>` +
      `<radialGradient id="le-den" cx="78%" cy="50%" r="36%"><stop offset="0%" stop-color="#A5F3FC" stop-opacity="0.28"/><stop offset="55%" stop-color="#8B5CF6" stop-opacity="0.14"/><stop offset="100%" stop-color="#080515" stop-opacity="0"/></radialGradient>` +
      haloDef('le-hg', '#FFE484', '#F59E0B') +
      haloDef('le-hc', '#A5F3FC', '#60A5FA') +
      haloDef('le-hl', '#FDE68A', '#C084FC') +
    `</defs>` +
    `<rect width="640" height="360" fill="url(#le-bg)"/>` +
    `<rect width="640" height="360" fill="url(#le-reg)"/>` +
    `<rect width="640" height="360" fill="url(#le-den)"/>` +
    `<g fill="none" stroke="#FDE68A">` +
      `<path d="M-20 278 Q290 212 660 198" stroke-width="1" stroke-opacity="0.24" stroke-dasharray="5 8"/>` +
      `<circle cx="230" cy="234" r="118" stroke-width="0.85" stroke-opacity="0.15"/>` +
      `<circle cx="230" cy="234" r="196" stroke-width="0.8" stroke-opacity="0.11" stroke-dasharray="3 8"/>` +
      `<path d="M84 62 A240 240 0 0 1 554 78" stroke-width="0.85" stroke-opacity="0.14"/>` +
    `</g>` +
    starDots([[54,68,1.3,'#fff',0.72],[96,178,1.2,'#FFE484',0.66],[84,296,1.5,'#D5C6FA',0.68],[168,312,1.3,'#fff',0.62],[318,62,1.4,'#FFE484',0.72],[316,296,1.3,'#D5C6FA',0.64],[456,66,1.5,'#A5F3FC',0.74],[554,84,1.3,'#fff',0.7],[584,162,1.4,'#FFE484',0.68],[566,274,1.5,'#C084FC',0.68],[474,306,1.2,'#fff',0.62],[322,174,1.1,'#FFE484',0.6],[112,72,1.2,'#fff',0.64],[444,126,1.1,'#A5F3FC',0.6]]) +
    cLinks([
      'M146 114 L180 82 L228 94 L246 138 L222 184 L230 234',
      'M230 234 L404 212 L496 182 L394 136 L246 138',
      'M394 136 L404 212',
    ], '#FDE68A', 0.84, '#F59E0B') +
    cNode(230, 234, 5.6, 'le-hg', '#FFE484', 25, true) +
    cNode(496, 182, 5.0, 'le-hc', '#A5F3FC', 19, true) +
    cNode(246, 138, 4.8, 'le-hg', '#FFBE6B', 17, true) +
    cNode(394, 136, 4.3, 'le-hl', '#FFF3C4', 14) +
    cNode(404, 212, 3.9, 'le-hl', '#FDE68A', 11) +
    cNode(146, 114, 3.8, 'le-hg', '#FFD080', 11) +
    cNode(180, 82, 3.7, 'le-hl', '#FFF3C4', 10) +
    cNode(228, 94, 3.6, 'le-hl', '#FDE68A', 10) +
    cNode(222, 184, 3.4, 'le-hl', '#FFF3C4', 9),
    '0 0 640 360',
  ],

  taurus: [
    'Телец',
    `<defs>` +
      `<radialGradient id="ta-bg" cx="50%" cy="50%" r="76%"><stop offset="0%" stop-color="#1d1438"/><stop offset="52%" stop-color="#0e0d29"/><stop offset="100%" stop-color="#060616"/></radialGradient>` +
      `<radialGradient id="ta-ald" cx="49%" cy="55%" r="40%"><stop offset="0%" stop-color="#FF8C42" stop-opacity="0.52"/><stop offset="42%" stop-color="#F97316" stop-opacity="0.22"/><stop offset="76%" stop-color="#9333EA" stop-opacity="0.08"/><stop offset="100%" stop-color="#060616" stop-opacity="0"/></radialGradient>` +
      `<radialGradient id="ta-m45" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#E0F2FE" stop-opacity="0.54"/><stop offset="32%" stop-color="#7DF9FF" stop-opacity="0.34"/><stop offset="64%" stop-color="#3B82F6" stop-opacity="0.16"/><stop offset="100%" stop-color="#060616" stop-opacity="0"/></radialGradient>` +
      `<radialGradient id="ta-m1" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#F472B6" stop-opacity="0.55"/><stop offset="55%" stop-color="#5EEAD4" stop-opacity="0.3"/><stop offset="100%" stop-color="#060616" stop-opacity="0"/></radialGradient>` +
      haloDef('ta-ha', '#FF9F5A', '#EA580C') +
      haloDef('ta-hb', '#7DF9FF', '#3B82F6') +
      haloDef('ta-hw', '#FFE4B5', '#F59E0B') +
    `</defs>` +
    `<rect width="640" height="360" fill="url(#ta-bg)"/>` +
    `<rect width="640" height="360" fill="url(#ta-ald)"/>` +
    `<ellipse cx="152" cy="108" rx="92" ry="64" fill="url(#ta-m45)" transform="rotate(-14 152 108)"/>` +
    `<ellipse cx="144" cy="102" rx="48" ry="34" fill="url(#ta-m45)" opacity="0.6" transform="rotate(18 144 102)"/>` +
    `<ellipse cx="468" cy="152" rx="16" ry="11" fill="url(#ta-m1)" transform="rotate(-20 468 152)"/>` +
    skyGrid(316, 184, '#93C5FD', 148, 244, -18) +
    starDots([[52,58,1.3,'#fff',0.7],[72,188,1.4,'#93C5FD',0.66],[66,294,1.3,'#FFEBA3',0.66],[244,64,1.4,'#fff',0.7],[356,56,1.5,'#7DF9FF',0.72],[556,58,1.4,'#BAE6FD',0.74],[588,144,1.3,'#fff',0.68],[566,274,1.5,'#FFB86C',0.68],[442,296,1.3,'#D5C6FA',0.64],[318,312,1.2,'#fff',0.62],[252,194,1.3,'#FFEBA3',0.74],[282,182,1.2,'#fff',0.7],[298,176,1.1,'#FFD080',0.68],[392,248,1.2,'#93C5FD',0.6],[534,218,1.1,'#fff',0.6]]) +
    `<g>` +
      cNode(154, 108, 3.2, 'ta-hb', '#BAE6FD', 11) +
      cNode(172, 114, 2.5, 'ta-hb', '#93C5FD', 7) +
      cNode(136, 106, 2.6, 'ta-hb', '#7DF9FF', 7) +
      cNode(145, 93, 2.4, 'ta-hb', '#BAE6FD', 6) +
      cNode(149, 123, 2.3, 'ta-hb', '#93C5FD', 6) +
      starDots([[139,86,1.8,'#E0F2FE',0.95],[127,98,1.7,'#BAE6FD',0.9],[176,108,1.5,'#fff',0.88],[160,96,1.4,'#7DF9FF',0.86]]) +
    `</g>` +
    cLinks([
      'M134 286 L180 256 L236 220 L268 174 L300 152 L468 86',
      'M236 220 L282 212 L316 196 L490 170',
    ], '#FDBA74', 0.82, '#F97316') +
    cNode(316, 196, 5.8, 'ta-ha', '#FF9F5A', 26, true) +
    cNode(468, 86, 5.0, 'ta-hb', '#7DF9FF', 20, true) +
    cNode(490, 170, 4.2, 'ta-hb', '#BAE6FD', 14) +
    cNode(300, 152, 4.1, 'ta-hw', '#FFE4B5', 13) +
    cNode(236, 220, 3.8, 'ta-hw', '#FFE4B5', 11) +
    cNode(268, 174, 3.5, 'ta-hw', '#FFD080', 9) +
    cNode(282, 212, 3.5, 'ta-hw', '#FFE4B5', 9) +
    cNode(180, 256, 3.4, 'ta-hw', '#E0E7FF', 8) +
    cNode(134, 286, 3.3, 'ta-hb', '#BAE6FD', 8),
    '0 0 640 360',
  ],

  aquila: [
    'Орёл',
    `<defs>` +
      `<radialGradient id="aq-bg" cx="50%" cy="47%" r="76%"><stop offset="0%" stop-color="#14214d"/><stop offset="50%" stop-color="#0a1230"/><stop offset="100%" stop-color="#050716"/></radialGradient>` +
      `<radialGradient id="aq-alt" cx="50%" cy="47%" r="44%"><stop offset="0%" stop-color="#7DF9FF" stop-opacity="0.5"/><stop offset="40%" stop-color="#60A5FA" stop-opacity="0.22"/><stop offset="76%" stop-color="#8B5CF6" stop-opacity="0.12"/><stop offset="100%" stop-color="#050716" stop-opacity="0"/></radialGradient>` +
      `<linearGradient id="aq-ray1" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#7DF9FF" stop-opacity="0"/><stop offset="50%" stop-color="#7DF9FF" stop-opacity="0.62"/><stop offset="100%" stop-color="#C084FC" stop-opacity="0"/></linearGradient>` +
      `<linearGradient id="aq-ray2" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#C084FC" stop-opacity="0"/><stop offset="50%" stop-color="#BAE6FD" stop-opacity="0.52"/><stop offset="100%" stop-color="#7DF9FF" stop-opacity="0"/></linearGradient>` +
      haloDef('aq-hc', '#7DF9FF', '#3B82F6') +
      haloDef('aq-hw', '#FFE29A', '#F59E0B') +
      haloDef('aq-hl', '#E0E7FF', '#818CF8') +
    `</defs>` +
    `<rect width="640" height="360" fill="url(#aq-bg)"/>` +
    `<rect width="640" height="360" fill="url(#aq-alt)"/>` +
    `<g>` +
      `<polygon points="78,330 315,160 562,6 325,176" fill="url(#aq-ray1)" opacity="0.34"/>` +
      `<polygon points="112,32 325,161 528,304 315,175" fill="url(#aq-ray2)" opacity="0.28"/>` +
      `<line x1="78" y1="330" x2="562" y2="6" stroke="url(#aq-ray1)" stroke-width="1.4" stroke-opacity="0.68" stroke-linecap="round"/>` +
      `<line x1="112" y1="32" x2="528" y2="304" stroke="url(#aq-ray2)" stroke-width="1.2" stroke-opacity="0.58" stroke-linecap="round"/>` +
    `</g>` +
    skyGrid(320, 168, '#7DF9FF', 142, 236, -32) +
    starDots([[54,62,1.3,'#fff',0.72],[96,196,1.4,'#7DF9FF',0.68],[82,276,1.3,'#D5C6FA',0.64],[224,54,1.5,'#BAE6FD',0.74],[328,48,1.3,'#fff',0.7],[424,54,1.4,'#FFEBA3',0.7],[572,56,1.5,'#7DF9FF',0.74],[584,186,1.3,'#fff',0.68],[554,296,1.4,'#C084FC',0.68],[392,312,1.3,'#7DF9FF',0.66],[274,306,1.2,'#fff',0.6],[466,158,1.2,'#D5C6FA',0.64],[164,186,1.1,'#fff',0.6],[254,104,1.1,'#BAE6FD',0.62]]) +
    cLinks([
      'M350 134 L320 168 L290 200',
      'M350 134 L208 130 L134 98',
      'M208 130 L290 200 L396 200 L350 134',
      'M350 134 L438 96 L514 88',
      'M396 200 L476 240',
      'M290 200 L194 268 L140 294',
    ], '#7DF9FF', 0.84, '#60A5FA') +
    cNode(320, 168, 6.0, 'aq-hc', '#7DF9FF', 28, true) +
    cNode(350, 134, 4.3, 'aq-hw', '#FFE29A', 14) +
    cNode(290, 200, 3.9, 'aq-hl', '#E0E7FF', 12) +
    cNode(208, 130, 4.2, 'aq-hc', '#BAE6FD', 13) +
    cNode(396, 200, 3.9, 'aq-hc', '#BAE6FD', 11) +
    cNode(476, 240, 4.0, 'aq-hl', '#D5C6FA', 12) +
    cNode(438, 96, 3.5, 'aq-hc', '#BAE6FD', 9) +
    cNode(514, 88, 3.3, 'aq-hl', '#E0E7FF', 8) +
    cNode(134, 98, 3.3, 'aq-hc', '#BAE6FD', 8) +
    cNode(194, 268, 3.8, 'aq-hc', '#93C5FD', 10) +
    cNode(140, 294, 3.2, 'aq-hl', '#D5C6FA', 8),
    '0 0 640 360',
  ],

  gemini: [
    'Близнецы',
    `<defs>` +
      `<linearGradient id="gm-bg" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#07122e"/><stop offset="50%" stop-color="#111033"/><stop offset="100%" stop-color="#1f1136"/></linearGradient>` +
      `<radialGradient id="gm-cas" cx="35%" cy="28%" r="44%"><stop offset="0%" stop-color="#7DF9FF" stop-opacity="0.44"/><stop offset="48%" stop-color="#3B82F6" stop-opacity="0.2"/><stop offset="100%" stop-color="#07122e" stop-opacity="0"/></radialGradient>` +
      `<radialGradient id="gm-pol" cx="50%" cy="38%" r="46%"><stop offset="0%" stop-color="#FFC86B" stop-opacity="0.44"/><stop offset="46%" stop-color="#F59E0B" stop-opacity="0.18"/><stop offset="100%" stop-color="#1f1136" stop-opacity="0"/></radialGradient>` +
      haloDef('gm-hc', '#7DF9FF', '#3B82F6') +
      haloDef('gm-hp', '#FFD080', '#F59E0B') +
      haloDef('gm-hl', '#E0E7FF', '#818CF8') +
    `</defs>` +
    `<rect width="640" height="360" fill="url(#gm-bg)"/>` +
    `<rect width="640" height="360" fill="url(#gm-cas)"/>` +
    `<rect width="640" height="360" fill="url(#gm-pol)"/>` +
    `<g fill="none">` +
      `<ellipse cx="230" cy="176" rx="138" ry="118" stroke="#7DF9FF" stroke-width="0.85" stroke-opacity="0.14" stroke-dasharray="4 7" transform="rotate(-18 230 176)"/>` +
      `<ellipse cx="348" cy="186" rx="144" ry="118" stroke="#FFD080" stroke-width="0.85" stroke-opacity="0.14" stroke-dasharray="4 7" transform="rotate(14 348 186)"/>` +
    `</g>` +
    starDots([[52,58,1.3,'#7DF9FF',0.74],[96,174,1.2,'#fff',0.66],[74,292,1.5,'#93C5FD',0.68],[184,48,1.3,'#BAE6FD',0.7],[324,52,1.4,'#FFE484',0.72],[446,66,1.5,'#FFD080',0.74],[546,84,1.4,'#fff',0.7],[582,192,1.5,'#FFB86C',0.7],[542,294,1.4,'#FFEBA3',0.68],[396,312,1.3,'#D5C6FA',0.64],[198,308,1.2,'#7DF9FF',0.64],[488,162,1.2,'#FFE484',0.66],[108,108,1.1,'#BAE6FD',0.62],[358,268,1.1,'#fff',0.6],[252,134,1.1,'#D5C6FA',0.6]]) +
    cLinks([
      'M230 96 L306 124',
      'M162 122 L230 96 L196 164 L158 232 L124 266',
      'M196 164 L264 184',
    ], '#7DF9FF', 0.82, '#3B82F6') +
    cLinks([
      'M382 140 L306 124 L344 184 L396 214 L452 258',
      'M344 184 L294 258 L262 290',
      'M344 184 L264 184',
    ], '#FDE68A', 0.82, '#F59E0B') +
    cNode(230, 96, 5.4, 'gm-hc', '#7DF9FF', 23, true) +
    cNode(306, 124, 5.6, 'gm-hp', '#FFD080', 25, true) +
    cNode(452, 258, 4.8, 'gm-hc', '#BAE6FD', 17, true) +
    cNode(196, 164, 4.1, 'gm-hc', '#93C5FD', 13) +
    cNode(158, 232, 4.0, 'gm-hp', '#FFE29A', 12) +
    cNode(344, 184, 4.0, 'gm-hp', '#FFE29A', 12) +
    cNode(396, 214, 3.8, 'gm-hp', '#FFD080', 11) +
    cNode(294, 258, 3.7, 'gm-hl', '#E0E7FF', 10) +
    cNode(264, 184, 3.5, 'gm-hl', '#F3E8FF', 9) +
    cNode(124, 266, 3.4, 'gm-hc', '#BAE6FD', 9) +
    cNode(262, 290, 3.4, 'gm-hl', '#DBEAFE', 8) +
    cNode(162, 122, 3.3, 'gm-hc', '#BAE6FD', 8) +
    cNode(382, 140, 3.3, 'gm-hp', '#FFE29A', 8),
    '0 0 640 360',
  ],

  andromeda: [
    'Андромеда',
    `<defs>` +
      `<radialGradient id="an-bg" cx="56%" cy="38%" r="76%"><stop offset="0%" stop-color="#22134d"/><stop offset="50%" stop-color="#110b2d"/><stop offset="100%" stop-color="#060414"/></radialGradient>` +
      `<radialGradient id="an-m31h" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#FFF5D6" stop-opacity="0.92"/><stop offset="22%" stop-color="#E9D5FF" stop-opacity="0.58"/><stop offset="52%" stop-color="#9F85FF" stop-opacity="0.28"/><stop offset="80%" stop-color="#60A5FA" stop-opacity="0.12"/><stop offset="100%" stop-color="#060414" stop-opacity="0"/></radialGradient>` +
      `<radialGradient id="an-m31c" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#ffffff"/><stop offset="32%" stop-color="#FFEBA3" stop-opacity="0.92"/><stop offset="70%" stop-color="#D5C6FA" stop-opacity="0.34"/><stop offset="100%" stop-color="#D5C6FA" stop-opacity="0"/></radialGradient>` +
      `<linearGradient id="an-arm" x1="0%" y1="50%" x2="100%" y2="50%"><stop offset="0%" stop-color="#7DF9FF" stop-opacity="0"/><stop offset="30%" stop-color="#D5C6FA" stop-opacity="0.62"/><stop offset="50%" stop-color="#FFEBA3" stop-opacity="0.82"/><stop offset="70%" stop-color="#7DF9FF" stop-opacity="0.62"/><stop offset="100%" stop-color="#9F85FF" stop-opacity="0"/></linearGradient>` +
      `<radialGradient id="an-gl" cx="48%" cy="58%" r="48%"><stop offset="0%" stop-color="#A855F7" stop-opacity="0.24"/><stop offset="60%" stop-color="#4338CA" stop-opacity="0.1"/><stop offset="100%" stop-color="#060414" stop-opacity="0"/></radialGradient>` +
      haloDef('an-hc', '#7DF9FF', '#60A5FA') +
      haloDef('an-hw', '#FFD080', '#F97316') +
      haloDef('an-hl', '#E9D5FF', '#A855F7') +
    `</defs>` +
    `<rect width="640" height="360" fill="url(#an-bg)"/>` +
    `<rect width="640" height="360" fill="url(#an-gl)"/>` +
    skyGrid(316, 182, '#D5C6FA', 148, 242, -16) +
    `<g transform="translate(402 104) rotate(-22)">` +
      `<ellipse cx="0" cy="0" rx="134" ry="44" fill="url(#an-m31h)"/>` +
      `<g fill="none" stroke-linecap="round">` +
        `<path d="M-98 4 C-66 -22 18 -26 78 -8 C102 -1 112 8 92 14" stroke="url(#an-arm)" stroke-width="6.5" stroke-opacity="0.34"/>` +
        `<path d="M98 -4 C66 22 -18 26 -78 8 C-102 1 -112 -8 -92 -14" stroke="url(#an-arm)" stroke-width="6.5" stroke-opacity="0.32"/>` +
        `<path d="M-76 2 C-42 -15 24 -18 68 -2" stroke="#D5C6FA" stroke-width="2" stroke-opacity="0.58"/>` +
        `<path d="M76 -2 C42 15 -24 18 -68 2" stroke="#7DF9FF" stroke-width="1.8" stroke-opacity="0.52"/>` +
        `<path d="M-86 8 Q-4 20 82 -4" stroke="#0d0824" stroke-width="3.6" stroke-opacity="0.44"/>` +
      `</g>` +
      `<ellipse cx="0" cy="0" rx="38" ry="15" fill="url(#an-m31c)"/>` +
      `<ellipse cx="0" cy="0" rx="11" ry="5" fill="#ffffff" fill-opacity="0.96"/>` +
      starDots([[-52,-8,1.1,'#7DF9FF',0.75],[48,9,1.1,'#D5C6FA',0.75],[72,-4,1.0,'#fff',0.7],[-70,6,1.0,'#FFEBA3',0.7]]) +
      `<ellipse cx="28" cy="22" rx="7" ry="4.5" fill="url(#an-hw)" opacity="0.8"/>` +
      `<ellipse cx="-34" cy="-24" rx="9" ry="5" fill="url(#an-hl)" opacity="0.65"/>` +
    `</g>` +
    starDots([[52,58,1.3,'#fff',0.72],[96,126,1.4,'#D5C6FA',0.7],[72,292,1.5,'#7DF9FF',0.7],[162,74,1.3,'#fff',0.66],[228,62,1.4,'#FFEBA3',0.7],[156,296,1.2,'#D5C6FA',0.64],[418,284,1.5,'#C084FC',0.68],[544,62,1.4,'#7DF9FF',0.74],[584,142,1.3,'#fff',0.7],[564,256,1.5,'#FFEBA3',0.7],[496,306,1.3,'#D5C6FA',0.64],[278,314,1.2,'#fff',0.62],[364,228,1.2,'#7DF9FF',0.64],[144,162,1.1,'#fff',0.58],[518,196,1.2,'#D5C6FA',0.62]]) +
    cLinks([
      'M118 224 L210 206 L308 192 L444 162',
      'M308 192 L312 138 L330 96',
      'M210 206 L242 260 L336 268',
    ], '#D5C6FA', 0.84, '#A855F7') +
    cNode(308, 192, 5.2, 'an-hw', '#FFB86C', 21, true) +
    cNode(118, 224, 5.0, 'an-hc', '#7DF9FF', 19, true) +
    cNode(444, 162, 4.9, 'an-hw', '#FFE29A', 18, true) +
    cNode(210, 206, 4.0, 'an-hl', '#E9D5FF', 12) +
    cNode(312, 138, 3.7, 'an-hl', '#F3E8FF', 10) +
    cNode(330, 96, 3.4, 'an-hc', '#BAE6FD', 9) +
    cNode(242, 260, 3.5, 'an-hl', '#E9D5FF', 9) +
    cNode(336, 268, 3.3, 'an-hl', '#D5C6FA', 8),
    '0 0 640 360',
  ],

  corona: [
    'Северная Корона',
    `<defs>` +
      `<radialGradient id="cn-bg" cx="50%" cy="52%" r="76%"><stop offset="0%" stop-color="#2c194f"/><stop offset="50%" stop-color="#170d33"/><stop offset="100%" stop-color="#090517"/></radialGradient>` +
      `<radialGradient id="cn-gem" cx="44%" cy="58%" r="48%"><stop offset="0%" stop-color="#FFF5FF" stop-opacity="0.46"/><stop offset="34%" stop-color="#F8B4D9" stop-opacity="0.28"/><stop offset="68%" stop-color="#C084FC" stop-opacity="0.16"/><stop offset="100%" stop-color="#090517" stop-opacity="0"/></radialGradient>` +
      `<radialGradient id="cn-mist" cx="68%" cy="34%" r="42%"><stop offset="0%" stop-color="#BAE6FD" stop-opacity="0.22"/><stop offset="58%" stop-color="#A855F7" stop-opacity="0.12"/><stop offset="100%" stop-color="#090517" stop-opacity="0"/></radialGradient>` +
      `<linearGradient id="cn-arc" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stop-color="#C4B5FD" stop-opacity="0"/><stop offset="28%" stop-color="#F8B4D9" stop-opacity="0.58"/><stop offset="50%" stop-color="#FFF8FF" stop-opacity="0.78"/><stop offset="72%" stop-color="#BAE6FD" stop-opacity="0.58"/><stop offset="100%" stop-color="#C4B5FD" stop-opacity="0"/></linearGradient>` +
      haloDef('cn-hp', '#FFF0FF', '#E879F9') +
      haloDef('cn-hl', '#E9D5FF', '#A855F7') +
      haloDef('cn-hb', '#BAE6FD', '#818CF8') +
    `</defs>` +
    `<rect width="640" height="360" fill="url(#cn-bg)"/>` +
    `<rect width="640" height="360" fill="url(#cn-gem)"/>` +
    `<rect width="640" height="360" fill="url(#cn-mist)"/>` +
    `<g fill="none">` +
      `<path d="M128 106 A204 166 0 0 0 514 90" stroke="url(#cn-arc)" stroke-width="5" stroke-opacity="0.24" stroke-linecap="round"/>` +
      `<path d="M140 118 A190 152 0 0 0 502 100" stroke="url(#cn-arc)" stroke-width="1.3" stroke-opacity="0.52" stroke-dasharray="3 6"/>` +
      `<path d="M174 138 A154 122 0 0 0 468 120" stroke="#F8B4D9" stroke-width="1" stroke-opacity="0.3"/>` +
      `<circle cx="320" cy="102" r="218" stroke="#E9D5FF" stroke-width="0.8" stroke-opacity="0.1"/>` +
    `</g>` +
    starDots([[54,64,1.3,'#fff',0.72],[96,244,1.5,'#F8B4D9',0.7],[82,148,1.2,'#E9D5FF',0.64],[144,306,1.4,'#BAE6FD',0.68],[242,74,1.3,'#fff',0.68],[320,58,1.5,'#F8B4D9',0.74],[396,74,1.3,'#BAE6FD',0.7],[554,68,1.5,'#E9D5FF',0.74],[582,174,1.3,'#fff',0.68],[554,288,1.5,'#F8B4D9',0.7],[462,306,1.3,'#BAE6FD',0.66],[324,312,1.4,'#fff',0.66],[228,144,1.1,'#F8B4D9',0.62],[364,148,1.1,'#BAE6FD',0.62],[314,122,1.2,'#fff',0.6]]) +
    cLinks(['M154 122 L196 182 L272 220 L348 222 L408 196 L454 154 L486 102'], '#F5D0FE', 0.86, '#F472B6') +
    `<g transform="translate(272 220) rotate(45)">` +
      spark(0, 0, 16, '#BAE6FD', 0.65) +
    `</g>` +
    cNode(272, 220, 6.0, 'cn-hp', '#FFF0FF', 28, true) +
    cNode(196, 182, 4.3, 'cn-hl', '#F8B4D9', 14) +
    cNode(348, 222, 4.2, 'cn-hb', '#BAE6FD', 14) +
    cNode(408, 196, 3.8, 'cn-hl', '#E9D5FF', 11) +
    cNode(454, 154, 3.7, 'cn-hl', '#F8B4D9', 10) +
    cNode(154, 122, 3.6, 'cn-hb', '#BAE6FD', 10) +
    cNode(486, 102, 3.5, 'cn-hl', '#E9D5FF', 9),
    '0 0 640 360',
  ],

  phoenix: [
    'Феникс',
    `<defs>` +
      `<radialGradient id="ph-bg" cx="52%" cy="44%" r="76%"><stop offset="0%" stop-color="#36133a"/><stop offset="50%" stop-color="#1a0a28"/><stop offset="100%" stop-color="#090414"/></radialGradient>` +
      `<radialGradient id="ph-cor" cx="51%" cy="38%" r="48%"><stop offset="0%" stop-color="#FF758C" stop-opacity="0.48"/><stop offset="38%" stop-color="#FF9F68" stop-opacity="0.26"/><stop offset="72%" stop-color="#A855F7" stop-opacity="0.14"/><stop offset="100%" stop-color="#090414" stop-opacity="0"/></radialGradient>` +
      `<radialGradient id="ph-wl" cx="28%" cy="32%" r="32%"><stop offset="0%" stop-color="#C084FC" stop-opacity="0.28"/><stop offset="54%" stop-color="#FF758C" stop-opacity="0.14"/><stop offset="100%" stop-color="#090414" stop-opacity="0"/></radialGradient>` +
      `<radialGradient id="ph-wr" cx="76%" cy="30%" r="32%"><stop offset="0%" stop-color="#FFB36B" stop-opacity="0.28"/><stop offset="54%" stop-color="#FF758C" stop-opacity="0.14"/><stop offset="100%" stop-color="#090414" stop-opacity="0"/></radialGradient>` +
      `<linearGradient id="ph-wing" x1="0%" y1="50%" x2="100%" y2="50%"><stop offset="0%" stop-color="#C084FC" stop-opacity="0"/><stop offset="28%" stop-color="#FF758C" stop-opacity="0.62"/><stop offset="50%" stop-color="#FFEBA3" stop-opacity="0.78"/><stop offset="72%" stop-color="#FF9F68" stop-opacity="0.62"/><stop offset="100%" stop-color="#C084FC" stop-opacity="0"/></linearGradient>` +
      haloDef('ph-hc', '#FF9F68', '#FF4D6D') +
      haloDef('ph-hg', '#FFE484', '#F97316') +
      haloDef('ph-hv', '#F5D0FE', '#C084FC') +
    `</defs>` +
    `<rect width="640" height="360" fill="url(#ph-bg)"/>` +
    `<rect width="640" height="360" fill="url(#ph-wl)"/>` +
    `<rect width="640" height="360" fill="url(#ph-wr)"/>` +
    `<rect width="640" height="360" fill="url(#ph-cor)"/>` +
    `<g fill="none" stroke-linecap="round">` +
      `<path d="M98 156 Q218 66 326 132 Q434 54 552 136" stroke="url(#ph-wing)" stroke-width="3.6" stroke-opacity="0.48"/>` +
      `<path d="M116 168 Q226 92 326 140 Q430 82 536 150" stroke="url(#ph-wing)" stroke-width="1.8" stroke-opacity="0.52"/>` +
      `<path d="M148 184 Q242 124 326 154 Q414 114 504 172" stroke="#C084FC" stroke-width="1.3" stroke-opacity="0.34" stroke-dasharray="5 8"/>` +
    `</g>` +
    skyGrid(326, 168, '#FDA4AF', 146, 240, -10) +
    starDots([[52,58,1.3,'#fff',0.72],[96,244,1.5,'#FF758C',0.7],[76,174,1.2,'#C084FC',0.64],[144,308,1.4,'#FFEBA3',0.68],[214,52,1.3,'#fff',0.68],[398,48,1.5,'#FFEBA3',0.74],[554,58,1.4,'#FF9F68',0.74],[584,186,1.3,'#C084FC',0.68],[554,296,1.5,'#FF758C',0.7],[468,312,1.3,'#FFEBA3',0.66],[224,296,1.2,'#fff',0.62],[456,192,1.2,'#F5D0FE',0.64],[198,162,1.1,'#FFEBA3',0.64],[384,174,1.1,'#fff',0.6]]) +
    cLinks([
      'M122 118 L180 84 L254 114 L326 132 L404 108 L482 70 L534 106',
      'M346 86 L326 132 L296 198 L330 256 L288 298',
      'M296 198 L222 244',
      'M330 256 L406 274',
    ], '#FDA4AF', 0.84, '#FF758C') +
    cNode(326, 132, 5.8, 'ph-hc', '#FFB36B', 26, true) +
    cNode(296, 198, 4.5, 'ph-hg', '#FFE484', 16, true) +
    cNode(330, 256, 4.3, 'ph-hc', '#FF9F68', 14) +
    cNode(180, 84, 4.2, 'ph-hv', '#F5D0FE', 13) +
    cNode(482, 70, 4.3, 'ph-hg', '#FFE484', 14) +
    cNode(254, 114, 3.7, 'ph-hc', '#FDA4AF', 10) +
    cNode(404, 108, 3.8, 'ph-hc', '#FFB36B', 11) +
    cNode(122, 118, 3.5, 'ph-hv', '#E9D5FF', 9) +
    cNode(534, 106, 3.5, 'ph-hc', '#FDA4AF', 9) +
    cNode(346, 86, 3.2, 'ph-hg', '#FFEBA3', 8) +
    cNode(288, 298, 3.6, 'ph-hv', '#F5D0FE', 10) +
    cNode(222, 244, 3.4, 'ph-hv', '#E9D5FF', 9) +
    cNode(406, 274, 3.5, 'ph-hc', '#FFB36B', 9),
    '0 0 640 360',
  ],

  // Старые обложки (фолбэк для существующих списков в БД)
  sea: ['Море', `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#BADFFA"/><stop offset="1" stop-color="#FFEBA3"/></linearGradient></defs><rect width="400" height="240" fill="url(#g)"/><circle cx="300" cy="82" r="38" fill="#FFD66B"/><circle cx="300" cy="82" r="52" fill="#FFD66B" opacity=".25"/><path d="M0 140q50-24 100 0t100 0 100 0 100 0V240H0z" fill="#8FC8F2"/><path d="M0 170q50-22 100 0t100 0 100 0 100 0V240H0z" fill="#6CB2EA"/><path d="M0 204q50-18 100 0t100 0 100 0 100 0V240H0z" fill="#B7EAD3"/><path d="M110 150l34 0-17-40z" fill="#fff"/><path d="M100 152h54l-8 12h-38z" fill="#F8C3D9"/>`],
  home: ['Дом', `<rect width="400" height="240" fill="#D5C6FA"/><circle cx="70" cy="60" r="22" fill="#FFEBA3"/><path d="M0 190q100-50 200-14t200-20V240H0z" fill="#B7EAD3"/><rect x="140" y="104" width="120" height="90" rx="14" fill="#F8C3D9"/><path d="M126 112l74-52 74 52z" fill="#FFCDBA"/><rect x="186" y="146" width="30" height="48" rx="8" fill="#BADFFA"/><rect x="150" y="124" width="26" height="24" rx="7" fill="#FFEBA3"/><rect x="224" y="124" width="26" height="24" rx="7" fill="#FFEBA3"/><path d="M300 90a14 14 0 0 1 8-24 22 22 0 0 1 42 4 13 13 0 0 1 0 20z" fill="#fff" opacity=".8"/>`],
  garden: ['Сад', `<rect width="400" height="240" fill="#BADFFA"/><circle cx="330" cy="56" r="26" fill="#FFEBA3"/><path d="M0 150q100-40 200-6t200-14V240H0z" fill="#B7EAD3"/><path d="M0 190q120-40 220-6t180-10V240H0z" fill="#8DD6B2"/>${rows([[70, 150, '#F8C3D9'], [130, 176, '#FFEBA3'], [210, 160, '#FFCDBA'], [290, 184, '#D5C6FA'], [345, 160, '#F8C3D9']]).map(([x, y, c]) => `<path d="M${x} ${y}v44" stroke="#5FB98F" stroke-width="4" stroke-linecap="round"/><circle cx="${x}" cy="${y}" r="13" fill="${c}"/><circle cx="${x}" cy="${y}" r="5" fill="#FFD66B"/>`).join('')}`],
  night: ['Вечер', `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3B3470"/><stop offset="1" stop-color="#8E7BD6"/></linearGradient></defs><rect width="400" height="240" fill="url(#g)"/><circle cx="290" cy="76" r="34" fill="#FFEBA3"/><circle cx="302" cy="68" r="30" fill="#5A4FA3" opacity=".35"/>${rows([[50, 40], [120, 80], [180, 34], [230, 100], [350, 150], [80, 130], [160, 150]]).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="#fff" opacity=".85"/>`).join('')}<path d="M0 190q100-40 200-6t200-14V240H0z" fill="#2B2542"/><path d="M0 214q120-26 220-4t180-8V240H0z" fill="#1D1832"/>`],
  party: ['Праздник', `<rect width="400" height="240" fill="#F8C3D9"/>${rows([[60, 90, '#BADFFA'], [140, 70, '#FFEBA3'], [240, 96, '#B7EAD3'], [330, 74, '#D5C6FA']]).map(([x, y, c]) => `<path d="M${x} ${y + 30}q-4 50-14 96" stroke="#fff" stroke-width="2" fill="none"/><ellipse cx="${x}" cy="${y}" rx="26" ry="32" fill="${c}"/><ellipse cx="${x - 8}" cy="${y - 10}" rx="6" ry="9" fill="#fff" opacity=".5"/>`).join('')}${rows([[30, 30], [100, 20], [190, 28], [270, 24], [360, 34], [20, 180], [380, 170], [210, 200]]).map(([x, y], i) => `<rect x="${x}" y="${y}" width="14" height="6" rx="3" fill="${['#fff', '#FFEBA3', '#BADFFA', '#D5C6FA'][i % 4]}" transform="rotate(${i * 37} ${x} ${y})"/>`).join('')}`],
  books: ['Книги', `<rect width="400" height="240" fill="#FFEBA3"/><rect x="0" y="190" width="400" height="50" fill="#FFCDBA"/><rect x="80" y="86" width="40" height="104" rx="9" fill="#D5C6FA"/><rect x="124" y="64" width="36" height="126" rx="9" fill="#F8C3D9"/><rect x="164" y="100" width="46" height="90" rx="9" fill="#BADFFA"/><rect x="214" y="78" width="34" height="112" rx="9" fill="#B7EAD3"/><rect x="254" y="110" width="40" height="80" rx="9" fill="#FFCDBA" transform="rotate(8 274 190)"/><circle cx="330" cy="70" r="24" fill="#fff" opacity=".6"/><path d="M96 110h8M140 90h8M180 124h10M228 100h8" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`],
  paws: ['Лапки', `<rect width="400" height="240" fill="#B7EAD3"/>${rows([[70, 70, -20, 1], [200, 120, 15, 1.25], [320, 60, -8, .9], [110, 180, 10, .9], [300, 184, -18, 1.1]]).map(([x, y, r, s]) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})" fill="#fff" opacity=".85"><ellipse cx="0" cy="12" rx="17" ry="14"/><circle cx="-20" cy="-4" r="7"/><circle cx="-7" cy="-17" r="7.5"/><circle cx="8" cy="-17" r="7.5"/><circle cx="21" cy="-4" r="7"/></g>`).join('')}`],
  city: ['Город', `<rect width="400" height="240" fill="#BADFFA"/><circle cx="90" cy="64" r="28" fill="#FFEBA3"/>${rows([[40, 110, 60, 130, '#D5C6FA'], [110, 80, 50, 160, '#F8C3D9'], [170, 120, 70, 120, '#FFCDBA'], [250, 70, 56, 170, '#B7EAD3'], [316, 104, 60, 136, '#D5C6FA']]).map(([x, y, w, h, c]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${c}"/>${[0, 1, 2, 3].map((i) => `<rect x="${x + 10 + (i % 2) * (w / 2 - 4)}" y="${y + 14 + Math.floor(i / 2) * 26}" width="12" height="14" rx="4" fill="#fff" opacity=".7"/>`).join('')}`).join('')}`],
  kiki: ['KIKI', `<rect width="400" height="240" fill="#D5C6FA"/><circle cx="60" cy="50" r="46" fill="#fff" opacity=".25"/><circle cx="350" cy="190" r="60" fill="#fff" opacity=".2"/><path d="M200 36c58 0 100 40 100 100s-42 96-100 96-100-36-100-96 42-100 100-100z" fill="#FFEBA3"/><circle cx="168" cy="126" r="9" fill="#2B2542"/><circle cx="232" cy="126" r="9" fill="#2B2542"/><path d="M178 158q22 22 44 0" stroke="#2B2542" stroke-width="6" fill="none" stroke-linecap="round"/><circle cx="144" cy="150" r="12" fill="#F8C3D9" opacity=".85"/><circle cx="256" cy="150" r="12" fill="#F8C3D9" opacity=".85"/>`],
}

export const COVER_KEYS = [
  'blackhole',
  'nebula',
  'saturn',
  'constellation',
  'moon',
  'station',
  'galaxy',
  'comet',
  'eclipse',
  'aurora',
  'pulsar',
  'asteroids',
  'supernova',
  'wormhole',
  'observatory',
  'shuttle',
  'crystals',
  'quasar',
  'binary',
  'rings',
  'meteor',
]
export const TASK_COVER_KEYS = [
  'orion',
  'cassiopeia',
  'ursa_major',
  'scorpius',
  'cygnus',
  'lyra',
  'draco',
  'pegasus',
  'leo',
  'taurus',
  'aquila',
  'gemini',
  'andromeda',
  'corona',
  'phoenix',
]
export const COVER_LAYOUTS = [['hdr', 'Шапка'], ['mark', 'Марка'], ['bg', 'Фон']] as const
export const TILE_SIZES = [['', 'Обычная'], ['wide', 'Широкая'], ['big', 'Большая']] as const

function svgUri(svg: string): string {
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

/** Свойства плитки для узора: маска, размер ячейки и сила. */
export function patternVars(key: string, level: number): CSSProperties {
  const p = PATTERNS[key]
  if (!p) return {}
  const [, s, k, body] = p
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">${body}</svg>`
  return { ['--pat' as string]: `url("${svgUri(svg)}")`, ['--ps' as string]: `${s}px`, ['--pk' as string]: k, ['--pi' as string]: level }
}

export function presetUri(key: string): string {
  const c = COVERS[key]
  const vb = c?.[2] ?? '0 0 400 240'
  return svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" preserveAspectRatio="xMidYMid slice">${c?.[1] ?? ''}</svg>`)
}

/** Адрес картинки обложки: готовая рисуется из SVG, своя берётся с сервера (только для участников). */
export function coverSrc(c: Pick<Cover, 'kind' | 'preset' | 'url'>): string {
  return c.kind === 'preset' ? presetUri(c.preset) : (c.url ?? '')
}
