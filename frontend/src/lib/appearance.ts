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
