import type { CSSProperties } from 'react'
import type { Cover } from '../api/types'

/**
 * Космические узоры и готовые SVG-обложки плиток списков, заметок и вишлистов в стиле KIKI «Спокойный космос».
 * 40 минималистичных обложек (20 созвездий для списков + 20 космических мотивов для заметок) с адаптацией под OLED и Светлую тему.
 * Рисунки заданы встроенным SVG без тяжёлых SVG-фильтров и режимов наложения.
 * Ключи совпадают с backend/tasks/appearance.py (старые ключи сохранены для обратной совместимости).
 */
export type CoverTheme = 'dark' | 'light'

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

interface MinimalCoverSpec {
  label: string
  dark: string
  light: string
  glow: { cx: string; cy: string; r: string }
  svg: string
}

const MINIMAL_TOKENS: Record<
  CoverTheme,
  { glowOp: string; glowOp2: string; lineOp: string; lineOpSub: string; dotOp: string; dotRingOp: string; eclipseDisk: string }
> = {
  dark: {
    glowOp: '0.16',
    glowOp2: '0.05',
    lineOp: '0.25',
    lineOpSub: '0.15',
    dotOp: '0.88',
    dotRingOp: '0.22',
    eclipseDisk: '#0c0d14',
  },
  light: {
    glowOp: '0.16',
    glowOp2: '0.05',
    lineOp: '0.27',
    lineOpSub: '0.17',
    dotOp: '0.86',
    dotRingOp: '0.24',
    eclipseDisk: '#f3f1f8',
  },
}

const MINIMAL_COVERS: Record<string, MinimalCoverSpec> = {
  // Комплект 1: 20 минималистичных созвездий для списков задач
  orion: {
    label: 'Орион',
    dark: '#8cc8ff',
    light: '#276ec2',
    glow: { cx: '82%', cy: '26%', r: '56%' },
    svg: `<g stroke="var(--art-c)" stroke-opacity="var(--line-op)" stroke-width="1.25" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M402 64 L486 92 L548 52 M486 92 L498 176 L456 186 L422 198 M498 176 L556 286 M422 198 L392 296 M402 64 L422 198"/></g><g fill="var(--art-c)" fill-opacity="var(--dot-op)"><circle cx="402" cy="64" r="4.2"/><circle cx="402" cy="64" r="9.5" fill="none" stroke="var(--art-c)" stroke-opacity="var(--dot-ring-op)" stroke-width="1"/><circle cx="486" cy="92" r="3.2"/><circle cx="548" cy="52" r="4.6"/><circle cx="548" cy="52" r="10.5" fill="none" stroke="var(--art-c)" stroke-opacity="var(--dot-ring-op)" stroke-width="1"/><circle cx="498" cy="176" r="3.5"/><circle cx="456" cy="186" r="3.8"/><circle cx="422" cy="198" r="3.5"/><circle cx="556" cy="286" r="4.2"/><circle cx="392" cy="296" r="3.4"/></g>`,
  },
  lyra: {
    label: 'Лира',
    dark: '#7ee3c4',
    light: '#1c8263',
    glow: { cx: '84%', cy: '24%', r: '54%' },
    svg: `<g stroke="var(--art-c)" stroke-opacity="var(--line-op)" stroke-width="1.25" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M558 68 L494 106 L418 86 L454 246 L528 214 L494 106"/></g><g fill="var(--art-c)" fill-opacity="var(--dot-op)"><circle cx="558" cy="68" r="5.2"/><circle cx="558" cy="68" r="12" fill="none" stroke="var(--art-c)" stroke-opacity="var(--dot-ring-op)" stroke-width="1"/><circle cx="494" cy="106" r="3.4"/><circle cx="418" cy="86" r="3.2"/><circle cx="528" cy="214" r="3.8"/><circle cx="454" cy="246" r="3.6"/></g>`,
  },
  cassiopeia: {
    label: 'Кассиопея',
    dark: '#c7b3ff',
    light: '#6847cf',
    glow: { cx: '80%', cy: '32%', r: '56%' },
    svg: `<g stroke="var(--art-c)" stroke-opacity="var(--line-op)" stroke-width="1.25" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M366 132 L428 232 L486 154 L538 242 L592 122"/></g><g fill="var(--art-c)" fill-opacity="var(--dot-op)"><circle cx="366" cy="132" r="3.6"/><circle cx="428" cy="232" r="4.4"/><circle cx="428" cy="232" r="10" fill="none" stroke="var(--art-c)" stroke-opacity="var(--dot-ring-op)" stroke-width="1"/><circle cx="486" cy="154" r="4.0"/><circle cx="538" cy="242" r="3.8"/><circle cx="592" cy="122" r="4.2"/></g>`,
  },
  ursa_major: {
    label: 'Большая Медведица',
    dark: '#9ba8ff',
    light: '#4452c4',
    glow: { cx: '82%', cy: '28%', r: '58%' },
    svg: `<g stroke="var(--art-c)" stroke-opacity="var(--line-op)" stroke-width="1.25" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M356 142 L412 122 L456 138 L496 168 L576 144 L588 228 L508 248 L496 168"/></g><g fill="var(--art-c)" fill-opacity="var(--dot-op)"><circle cx="356" cy="142" r="3.6"/><circle cx="412" cy="122" r="3.8"/><circle cx="456" cy="138" r="4.2"/><circle cx="496" cy="168" r="3.2"/><circle cx="576" cy="144" r="4.6"/><circle cx="576" cy="144" r="10.5" fill="none" stroke="var(--art-c)" stroke-opacity="var(--dot-ring-op)" stroke-width="1"/><circle cx="588" cy="228" r="4.0"/><circle cx="508" cy="248" r="3.5"/></g>`,
  },
  scorpius: {
    label: 'Скорпион',
    dark: '#ffad85',
    light: '#c45830',
    glow: { cx: '78%', cy: '30%', r: '56%' },
    svg: `<g stroke="var(--art-c)" stroke-opacity="var(--line-op)" stroke-width="1.25" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M402 68 L442 104 L424 146 M442 104 L484 128 L506 174 L512 232 L542 276 L584 268 L594 236"/></g><g fill="var(--art-c)" fill-opacity="var(--dot-op)"><circle cx="402" cy="68" r="3.4"/><circle cx="442" cy="104" r="3.6"/><circle cx="424" cy="146" r="3.2"/><circle cx="484" cy="128" r="5.0"/><circle cx="484" cy="128" r="11.5" fill="none" stroke="var(--art-c)" stroke-opacity="var(--dot-ring-op)" stroke-width="1"/><circle cx="506" cy="174" r="3.2"/><circle cx="512" cy="232" r="3.4"/><circle cx="542" cy="276" r="3.6"/><circle cx="584" cy="268" r="3.8"/><circle cx="594" cy="236" r="4.0"/></g>`,
  },
  cygnus: {
    label: 'Лебедь',
    dark: '#72d8e8',
    light: '#167d94',
    glow: { cx: '82%', cy: '24%', r: '56%' },
    svg: `<g stroke="var(--art-c)" stroke-opacity="var(--line-op)" stroke-width="1.25" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M558 64 L492 152 L416 262 M408 112 L492 152 L578 214"/></g><g fill="var(--art-c)" fill-opacity="var(--dot-op)"><circle cx="558" cy="64" r="5.0"/><circle cx="558" cy="64" r="11.5" fill="none" stroke="var(--art-c)" stroke-opacity="var(--dot-ring-op)" stroke-width="1"/><circle cx="492" cy="152" r="4.2"/><circle cx="416" cy="262" r="3.6"/><circle cx="408" cy="112" r="3.5"/><circle cx="578" cy="214" r="3.8"/></g>`,
  },
  pegasus: {
    label: 'Пегас',
    dark: '#8cb0ff',
    light: '#335bc2',
    glow: { cx: '80%', cy: '28%', r: '56%' },
    svg: `<g stroke="var(--art-c)" stroke-opacity="var(--line-op)" stroke-width="1.25" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M432 104 L552 88 L566 218 L446 234 Z M432 104 L374 78 M446 234 L388 278"/></g><g fill="var(--art-c)" fill-opacity="var(--dot-op)"><circle cx="432" cy="104" r="4.0"/><circle cx="552" cy="88" r="4.4"/><circle cx="552" cy="88" r="10" fill="none" stroke="var(--art-c)" stroke-opacity="var(--dot-ring-op)" stroke-width="1"/><circle cx="566" cy="218" r="3.8"/><circle cx="446" cy="234" r="4.2"/><circle cx="374" cy="78" r="3.0"/><circle cx="388" cy="278" r="3.2"/></g>`,
  },
  leo: {
    label: 'Лев',
    dark: '#f2d282',
    light: '#a37812',
    glow: { cx: '80%', cy: '28%', r: '56%' },
    svg: `<g stroke="var(--art-c)" stroke-opacity="var(--line-op)" stroke-width="1.25" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M446 82 L416 104 L424 146 L468 164 L452 246 L552 232 L584 184 L468 164"/></g><g fill="var(--art-c)" fill-opacity="var(--dot-op)"><circle cx="446" cy="82" r="3.2"/><circle cx="416" cy="104" r="3.5"/><circle cx="424" cy="146" r="3.8"/><circle cx="468" cy="164" r="4.0"/><circle cx="452" cy="246" r="4.8"/><circle cx="452" cy="246" r="11" fill="none" stroke="var(--art-c)" stroke-opacity="var(--dot-ring-op)" stroke-width="1"/><circle cx="552" cy="232" r="3.4"/><circle cx="584" cy="184" r="4.2"/></g>`,
  },
  taurus: {
    label: 'Телец',
    dark: '#ffc1a6',
    light: '#bf5e37',
    glow: { cx: '82%', cy: '30%', r: '56%' },
    svg: `<g stroke="var(--art-c)" stroke-opacity="var(--line-op)" stroke-width="1.25" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M582 68 L486 154 L444 198 L498 206 L588 188 M444 198 L382 268"/></g><g fill="var(--art-c)" fill-opacity="var(--dot-op)"><circle cx="582" cy="68" r="4.0"/><circle cx="486" cy="154" r="3.4"/><circle cx="444" cy="198" r="3.4"/><circle cx="498" cy="206" r="5.0"/><circle cx="498" cy="206" r="11.5" fill="none" stroke="var(--art-c)" stroke-opacity="var(--dot-ring-op)" stroke-width="1"/><circle cx="588" cy="188" r="3.8"/><circle cx="382" cy="268" r="3.2"/></g>`,
  },
  andromeda: {
    label: 'Андромеда',
    dark: '#efb3d8',
    light: '#ad4080',
    glow: { cx: '82%', cy: '26%', r: '56%' },
    svg: `<g stroke="var(--art-c)" stroke-opacity="var(--line-op)" stroke-width="1.25" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M376 264 L448 204 L518 144 L584 86 M448 204 L434 142 L458 102"/><ellipse cx="458" cy="102" rx="18" ry="6.5" transform="rotate(-32 458 102)" stroke-opacity="var(--line-op-sub)" stroke-dasharray="3 4"/></g><g fill="var(--art-c)" fill-opacity="var(--dot-op)"><circle cx="376" cy="264" r="4.2"/><circle cx="448" cy="204" r="4.6"/><circle cx="448" cy="204" r="10.5" fill="none" stroke="var(--art-c)" stroke-opacity="var(--dot-ring-op)" stroke-width="1"/><circle cx="518" cy="144" r="4.0"/><circle cx="584" cy="86" r="4.2"/><circle cx="434" cy="142" r="3.0"/><circle cx="458" cy="102" r="2.8"/></g>`,
  },
  draco: {
    label: 'Дракон',
    dark: '#88e0b8',
    light: '#1d7d59',
    glow: { cx: '80%', cy: '30%', r: '56%' },
    svg: `<g stroke="var(--art-c)" stroke-opacity="var(--line-op)" stroke-width="1.25" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M542 66 L588 86 L568 128 L522 108 Z M522 108 L472 128 L442 178 L488 214 L436 254 L366 286"/></g><g fill="var(--art-c)" fill-opacity="var(--dot-op)"><circle cx="542" cy="66" r="3.8"/><circle cx="588" cy="86" r="4.6"/><circle cx="588" cy="86" r="10.5" fill="none" stroke="var(--art-c)" stroke-opacity="var(--dot-ring-op)" stroke-width="1"/><circle cx="568" cy="128" r="3.4"/><circle cx="522" cy="108" r="3.4"/><circle cx="472" cy="128" r="3.2"/><circle cx="442" cy="178" r="3.6"/><circle cx="488" cy="214" r="3.4"/><circle cx="436" cy="254" r="3.2"/><circle cx="366" cy="286" r="3.4"/></g>`,
  },
  aquila: {
    label: 'Орёл',
    dark: '#82d4ff',
    light: '#1d6fb8',
    glow: { cx: '82%', cy: '28%', r: '56%' },
    svg: `<g stroke="var(--art-c)" stroke-opacity="var(--line-op)" stroke-width="1.25" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M518 76 L502 122 L486 164 M394 128 L502 122 L592 162 M486 164 L444 252 M486 164 L548 274"/></g><g fill="var(--art-c)" fill-opacity="var(--dot-op)"><circle cx="518" cy="76" r="3.4"/><circle cx="502" cy="122" r="5.0"/><circle cx="502" cy="122" r="11.5" fill="none" stroke="var(--art-c)" stroke-opacity="var(--dot-ring-op)" stroke-width="1"/><circle cx="486" cy="164" r="3.4"/><circle cx="394" cy="128" r="3.6"/><circle cx="592" cy="162" r="3.6"/><circle cx="444" cy="252" r="3.2"/><circle cx="548" cy="274" r="3.4"/></g>`,
  },
  gemini: {
    label: 'Близнецы',
    dark: '#b8c4ff',
    light: '#4d5cc2',
    glow: { cx: '82%', cy: '26%', r: '56%' },
    svg: `<g stroke="var(--art-c)" stroke-opacity="var(--line-op)" stroke-width="1.25" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M538 72 L498 148 L452 222 L408 278 M584 96 L544 176 L496 248 L454 298 M538 72 L584 96 M498 148 L544 176"/></g><g fill="var(--art-c)" fill-opacity="var(--dot-op)"><circle cx="538" cy="72" r="4.6"/><circle cx="538" cy="72" r="10.5" fill="none" stroke="var(--art-c)" stroke-opacity="var(--dot-ring-op)" stroke-width="1"/><circle cx="584" cy="96" r="4.8"/><circle cx="584" cy="96" r="11" fill="none" stroke="var(--art-c)" stroke-opacity="var(--dot-ring-op)" stroke-width="1"/><circle cx="498" cy="148" r="3.2"/><circle cx="544" cy="176" r="3.2"/><circle cx="452" cy="222" r="3.2"/><circle cx="496" cy="248" r="3.4"/><circle cx="408" cy="278" r="3.4"/><circle cx="454" cy="298" r="3.4"/></g>`,
  },
  corona: {
    label: 'Северная Корона',
    dark: '#f5dc96',
    light: '#a68018',
    glow: { cx: '80%', cy: '44%', r: '54%' },
    svg: `<g stroke="var(--art-c)" stroke-opacity="var(--line-op)" stroke-width="1.25" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M402 152 L428 206 L474 236 L526 232 L568 198 L592 146 L576 108"/></g><g fill="var(--art-c)" fill-opacity="var(--dot-op)"><circle cx="402" cy="152" r="3.2"/><circle cx="428" cy="206" r="3.6"/><circle cx="474" cy="236" r="5.0"/><circle cx="474" cy="236" r="11.5" fill="none" stroke="var(--art-c)" stroke-opacity="var(--dot-ring-op)" stroke-width="1"/><circle cx="526" cy="232" r="3.6"/><circle cx="568" cy="198" r="3.4"/><circle cx="592" cy="146" r="3.2"/><circle cx="576" cy="108" r="3.0"/></g>`,
  },
  phoenix: {
    label: 'Феникс',
    dark: '#ffa894',
    light: '#c24e36',
    glow: { cx: '80%', cy: '32%', r: '56%' },
    svg: `<g stroke="var(--art-c)" stroke-opacity="var(--line-op)" stroke-width="1.25" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M388 124 L468 164 L548 84 L588 148 L528 212 L468 164 L414 256 L496 286 L528 212"/></g><g fill="var(--art-c)" fill-opacity="var(--dot-op)"><circle cx="548" cy="84" r="4.8"/><circle cx="548" cy="84" r="11" fill="none" stroke="var(--art-c)" stroke-opacity="var(--dot-ring-op)" stroke-width="1"/><circle cx="388" cy="124" r="3.4"/><circle cx="468" cy="164" r="3.8"/><circle cx="588" cy="148" r="3.4"/><circle cx="528" cy="212" r="3.6"/><circle cx="414" cy="256" r="3.4"/><circle cx="496" cy="286" r="3.6"/></g>`,
  },
  perseus: {
    label: 'Персей',
    dark: '#d5b8ff',
    light: '#7448c7',
    glow: { cx: '80%', cy: '28%', r: '56%' },
    svg: `<g stroke="var(--art-c)" stroke-opacity="var(--line-op)" stroke-width="1.25" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M446 68 L484 118 L516 176 L556 236 L584 282 M484 118 L412 162 L384 212 M516 176 L456 254"/></g><g fill="var(--art-c)" fill-opacity="var(--dot-op)"><circle cx="446" cy="68" r="3.4"/><circle cx="484" cy="118" r="4.8"/><circle cx="484" cy="118" r="11" fill="none" stroke="var(--art-c)" stroke-opacity="var(--dot-ring-op)" stroke-width="1"/><circle cx="516" cy="176" r="3.8"/><circle cx="556" cy="236" r="3.4"/><circle cx="584" cy="282" r="3.6"/><circle cx="412" cy="162" r="4.2"/><circle cx="384" cy="212" r="3.0"/><circle cx="456" cy="254" r="3.4"/></g>`,
  },
  sagittarius: {
    label: 'Стрелец',
    dark: '#ffc78e',
    light: '#bd6a1c',
    glow: { cx: '80%', cy: '36%', r: '56%' },
    svg: `<g stroke="var(--art-c)" stroke-opacity="var(--line-op)" stroke-width="1.25" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M412 184 L468 122 L532 146 L522 224 L448 232 Z M468 122 L512 84 L532 146 M532 146 L584 168 L576 216 L522 224"/></g><g fill="var(--art-c)" fill-opacity="var(--dot-op)"><circle cx="412" cy="184" r="4.2"/><circle cx="468" cy="122" r="4.4"/><circle cx="512" cy="84" r="3.6"/><circle cx="532" cy="146" r="4.0"/><circle cx="522" cy="224" r="4.6"/><circle cx="522" cy="224" r="10.5" fill="none" stroke="var(--art-c)" stroke-opacity="var(--dot-ring-op)" stroke-width="1"/><circle cx="448" cy="232" r="3.8"/><circle cx="584" cy="168" r="3.2"/><circle cx="576" cy="216" r="3.4"/></g>`,
  },
  aquarius: {
    label: 'Водолей',
    dark: '#7ae0e8',
    light: '#16828c',
    glow: { cx: '80%', cy: '32%', r: '56%' },
    svg: `<g stroke="var(--art-c)" stroke-opacity="var(--line-op)" stroke-width="1.25" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M388 128 L448 104 L512 118 L568 92 M448 104 L478 168 L536 186 L582 238 M478 168 L428 242 L462 288"/></g><g fill="var(--art-c)" fill-opacity="var(--dot-op)"><circle cx="388" cy="128" r="3.2"/><circle cx="448" cy="104" r="4.4"/><circle cx="448" cy="104" r="10" fill="none" stroke="var(--art-c)" stroke-opacity="var(--dot-ring-op)" stroke-width="1"/><circle cx="512" cy="118" r="4.2"/><circle cx="568" cy="92" r="3.4"/><circle cx="478" cy="168" r="3.6"/><circle cx="536" cy="186" r="3.4"/><circle cx="582" cy="238" r="3.6"/><circle cx="428" cy="242" r="3.4"/><circle cx="462" cy="288" r="3.2"/></g>`,
  },
  libra: {
    label: 'Весы',
    dark: '#f2b8d4',
    light: '#b04278',
    glow: { cx: '80%', cy: '34%', r: '54%' },
    svg: `<g stroke="var(--art-c)" stroke-opacity="var(--line-op)" stroke-width="1.25" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M512 88 L424 166 L568 178 Z M424 166 L448 268 M568 178 L544 276"/></g><g fill="var(--art-c)" fill-opacity="var(--dot-op)"><circle cx="512" cy="88" r="4.6"/><circle cx="512" cy="88" r="10.5" fill="none" stroke="var(--art-c)" stroke-opacity="var(--dot-ring-op)" stroke-width="1"/><circle cx="424" cy="166" r="4.4"/><circle cx="568" cy="178" r="3.8"/><circle cx="448" cy="268" r="3.4"/><circle cx="544" cy="276" r="3.4"/></g>`,
  },
  crux: {
    label: 'Южный Крест',
    dark: '#a2c6ff',
    light: '#3064bd',
    glow: { cx: '80%', cy: '36%', r: '52%' },
    svg: `<g stroke="var(--art-c)" stroke-opacity="var(--line-op)" stroke-width="1.25" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M516 74 L486 276 M426 164 L574 148"/></g><g fill="var(--art-c)" fill-opacity="var(--dot-op)"><circle cx="516" cy="74" r="4.4"/><circle cx="486" cy="276" r="5.0"/><circle cx="486" cy="276" r="11.5" fill="none" stroke="var(--art-c)" stroke-opacity="var(--dot-ring-op)" stroke-width="1"/><circle cx="426" cy="164" r="3.8"/><circle cx="574" cy="148" r="4.6"/><circle cx="534" cy="212" r="2.6" fill-opacity="0.7"/></g>`,
  },

  // Комплект 2: 20 минималистичных космических мотивов для заметок
  orbits: {
    label: 'Орбиты',
    dark: '#f2d282',
    light: '#a37812',
    glow: { cx: '84%', cy: '22%', r: '56%' },
    svg: `<g fill="none" stroke="var(--art-c)"><circle cx="536" cy="76" r="64" stroke-opacity="var(--line-op)" stroke-width="1.25"/><circle cx="536" cy="76" r="118" stroke-opacity="var(--line-op-sub)" stroke-width="1.15" stroke-dasharray="5 8"/><circle cx="536" cy="76" r="176" stroke-opacity="var(--line-op-sub)" stroke-width="1"/></g><g fill="var(--art-c)" fill-opacity="var(--dot-op)"><circle cx="536" cy="76" r="4.2"/><circle cx="478" cy="104" r="3.4"/><circle cx="432" cy="134" r="2.8" fill-opacity="0.65"/></g>`,
  },
  horizon: {
    label: 'Горизонт',
    dark: '#c7b3ff',
    light: '#6847cf',
    glow: { cx: '84%', cy: '26%', r: '58%' },
    svg: `<g fill="none" stroke="var(--art-c)"><path d="M310 342 Q448 118 640 72" stroke-opacity="var(--line-op)" stroke-width="1.4"/><path d="M348 358 Q484 156 640 118" stroke-opacity="var(--line-op-sub)" stroke-width="1.1" stroke-dasharray="4 8"/><path d="M276 322 Q418 86 624 32" stroke-opacity="var(--line-op-sub)" stroke-width="1"/></g><g fill="var(--art-c)" fill-opacity="var(--dot-op)"><circle cx="518" cy="132" r="3.6"/><circle cx="518" cy="132" r="9.5" fill="none" stroke="var(--art-c)" stroke-opacity="var(--dot-ring-op)" stroke-width="1"/><circle cx="432" cy="212" r="2.5" fill-opacity="0.6"/></g>`,
  },
  eclipse: {
    label: 'Затмение',
    dark: '#ffb87a',
    light: '#bf651b',
    glow: { cx: '78%', cy: '48%', r: '52%' },
    svg: `<g fill="none" stroke="var(--art-c)"><circle cx="502" cy="178" r="88" stroke-opacity="var(--line-op-sub)" stroke-width="1" stroke-dasharray="3 7"/><circle cx="502" cy="178" r="64" fill="var(--eclipse-disk)" stroke="var(--art-c)" stroke-opacity="var(--line-op)" stroke-width="1.4"/><path d="M466 126 A64 64 0 0 1 558 208" stroke-opacity="0.58" stroke-width="2" stroke-linecap="round"/></g><circle cx="556" cy="110" r="3.2" fill="var(--art-c)" fill-opacity="var(--dot-op)"/>`,
  },
  saturn: {
    label: 'Кольца Сатурна',
    dark: '#7ee3c4',
    light: '#1c8263',
    glow: { cx: '78%', cy: '44%', r: '54%' },
    svg: `<g fill="none" stroke="var(--art-c)"><circle cx="506" cy="176" r="46" stroke-opacity="var(--line-op)" stroke-width="1.35"/><ellipse cx="506" cy="176" rx="112" ry="30" transform="rotate(-22 506 176)" stroke-opacity="var(--line-op)" stroke-width="1.3"/><ellipse cx="506" cy="176" rx="88" ry="22" transform="rotate(-22 506 176)" stroke-opacity="var(--line-op-sub)" stroke-width="1" stroke-dasharray="4 6"/></g><circle cx="596" cy="136" r="3.4" fill="var(--art-c)" fill-opacity="var(--dot-op)"/>`,
  },
  moon: {
    label: 'Серп Луны',
    dark: '#8cc8ff',
    light: '#276ec2',
    glow: { cx: '80%', cy: '36%', r: '54%' },
    svg: `<g fill="none" stroke="var(--art-c)"><path d="M524 94 A74 74 0 1 0 568 228 A56 56 0 1 1 524 94 Z" stroke-opacity="var(--line-op)" stroke-width="1.4" stroke-linejoin="round"/><path d="M406 258 A144 144 0 0 1 572 64" stroke-opacity="var(--line-op-sub)" stroke-width="1" stroke-dasharray="3 7"/></g><g fill="var(--art-c)" fill-opacity="var(--dot-op)"><circle cx="436" cy="116" r="3.2"/><circle cx="566" cy="108" r="2.5" fill-opacity="0.65"/></g>`,
  },
  spiral: {
    label: 'Спираль',
    dark: '#d2b8ff',
    light: '#7648cc',
    glow: { cx: '78%', cy: '46%', r: '54%' },
    svg: `<g fill="none" stroke="var(--art-c)"><path d="M506 176 C506 160 526 156 534 170 C544 190 518 214 494 206 C460 194 454 148 482 124 C518 92 574 114 584 166 C596 228 538 282 472 268 C416 256 382 204 394 146" stroke-opacity="var(--line-op)" stroke-width="1.25" stroke-linecap="round"/></g><g fill="var(--art-c)" fill-opacity="var(--dot-op)"><circle cx="506" cy="176" r="3.6"/><circle cx="534" cy="170" r="2.4" fill-opacity="0.7"/><circle cx="482" cy="124" r="3.2"/><circle cx="584" cy="166" r="3.4"/><circle cx="472" cy="268" r="2.8" fill-opacity="0.7"/><circle cx="394" cy="146" r="2.4" fill-opacity="0.55"/></g>`,
  },
  comet: {
    label: 'Комета',
    dark: '#72d8e8',
    light: '#167d94',
    glow: { cx: '78%', cy: '32%', r: '54%' },
    svg: `<g fill="none" stroke="var(--art-c)" stroke-linecap="round"><path d="M352 292 Q458 174 548 112" stroke-opacity="var(--line-op)" stroke-width="1.4"/><path d="M388 308 Q476 202 548 112" stroke-opacity="var(--line-op-sub)" stroke-width="1.05" stroke-dasharray="4 7"/><path d="M338 258 Q442 156 548 112" stroke-opacity="var(--line-op-sub)" stroke-width="1"/></g><g fill="var(--art-c)" fill-opacity="var(--dot-op)"><circle cx="548" cy="112" r="4.8"/><circle cx="548" cy="112" r="12" fill="none" stroke="var(--art-c)" stroke-opacity="var(--dot-ring-op)" stroke-width="1"/><circle cx="468" cy="186" r="2.4" fill-opacity="0.6"/></g>`,
  },
  pulsar: {
    label: 'Пульсар',
    dark: '#f4a6be',
    light: '#b84068',
    glow: { cx: '82%', cy: '48%', r: '54%' },
    svg: `<g fill="none" stroke="var(--art-c)" stroke-linecap="round"><line x1="538" y1="62" x2="538" y2="298" stroke-opacity="var(--line-op-sub)" stroke-width="1" stroke-dasharray="3 6"/><path d="M498 144 A52 52 0 0 0 498 216" stroke-opacity="var(--line-op)" stroke-width="1.3"/><path d="M466 118 A90 90 0 0 0 466 242" stroke-opacity="var(--line-op)" stroke-width="1.15"/><path d="M430 92 A132 132 0 0 0 430 268" stroke-opacity="var(--line-op-sub)" stroke-width="1" stroke-dasharray="5 7"/><path d="M578 144 A52 52 0 0 1 578 216" stroke-opacity="var(--line-op)" stroke-width="1.3"/></g><g fill="var(--art-c)" fill-opacity="var(--dot-op)"><circle cx="538" cy="180" r="4.6"/><circle cx="538" cy="180" r="11" fill="none" stroke="var(--art-c)" stroke-opacity="var(--dot-ring-op)" stroke-width="1"/></g>`,
  },
  gravity: {
    label: 'Гравитация',
    dark: '#9ba8ff',
    light: '#4452c4',
    glow: { cx: '80%', cy: '52%', r: '56%' },
    svg: `<g fill="none" stroke="var(--art-c)"><path d="M350 96 Q492 108 624 96" stroke-opacity="var(--line-op-sub)" stroke-width="1"/><path d="M350 156 Q492 204 624 156" stroke-opacity="var(--line-op)" stroke-width="1.2"/><path d="M350 220 Q492 288 624 220" stroke-opacity="var(--line-op)" stroke-width="1.2"/><path d="M350 278 Q492 318 624 278" stroke-opacity="var(--line-op-sub)" stroke-width="1"/><path d="M432 52 Q462 184 432 324" stroke-opacity="var(--line-op-sub)" stroke-width="1"/><path d="M498 52 Q498 184 498 324" stroke-opacity="var(--line-op)" stroke-width="1.15" stroke-dasharray="4 6"/><path d="M564 52 Q534 184 564 324" stroke-opacity="var(--line-op-sub)" stroke-width="1"/></g><circle cx="498" cy="212" r="4.4" fill="var(--art-c)" fill-opacity="var(--dot-op)"/>`,
  },
  compass: {
    label: 'Астрокомпас',
    dark: '#ffc1a6',
    light: '#bf5e37',
    glow: { cx: '80%', cy: '46%', r: '54%' },
    svg: `<g fill="none" stroke="var(--art-c)"><circle cx="512" cy="176" r="88" stroke-opacity="var(--line-op)" stroke-width="1.2"/><circle cx="512" cy="176" r="62" stroke-opacity="var(--line-op-sub)" stroke-width="1" stroke-dasharray="3 6"/><line x1="512" y1="68" x2="512" y2="284" stroke-opacity="var(--line-op-sub)" stroke-width="1"/><line x1="404" y1="176" x2="620" y2="176" stroke-opacity="var(--line-op-sub)" stroke-width="1"/><path d="M512 126 L522 166 L562 176 L522 186 L512 226 L502 186 L462 176 L502 166 Z" stroke-opacity="var(--line-op)" stroke-width="1.25" stroke-linejoin="round"/></g><g fill="var(--art-c)" fill-opacity="var(--dot-op)"><circle cx="512" cy="176" r="3.4"/><circle cx="512" cy="88" r="2.8"/><circle cx="600" cy="176" r="2.4" fill-opacity="0.65"/></g>`,
  },
  supernova: {
    label: 'Сверхновая',
    dark: '#ffd28a',
    light: '#b57416',
    glow: { cx: '80%', cy: '44%', r: '54%' },
    svg: `<g fill="none" stroke="var(--art-c)" stroke-linecap="round"><circle cx="514" cy="172" r="44" stroke-opacity="var(--line-op)" stroke-width="1.2"/><circle cx="514" cy="172" r="78" stroke-opacity="var(--line-op-sub)" stroke-width="1" stroke-dasharray="4 7"/><line x1="514" y1="68" x2="514" y2="276" stroke-opacity="var(--line-op)" stroke-width="1.15"/><line x1="410" y1="172" x2="618" y2="172" stroke-opacity="var(--line-op)" stroke-width="1.15"/><line x1="448" y1="106" x2="580" y2="238" stroke-opacity="var(--line-op-sub)" stroke-width="1"/><line x1="580" y1="106" x2="448" y2="238" stroke-opacity="var(--line-op-sub)" stroke-width="1"/></g><circle cx="514" cy="172" r="4.6" fill="var(--art-c)" fill-opacity="var(--dot-op)"/>`,
  },
  wormhole: {
    label: 'Червоточина',
    dark: '#c2a8ff',
    light: '#6442c9',
    glow: { cx: '80%', cy: '48%', r: '54%' },
    svg: `<g fill="none" stroke="var(--art-c)"><ellipse cx="512" cy="176" rx="102" ry="52" transform="rotate(-14 512 176)" stroke-opacity="var(--line-op-sub)" stroke-width="1"/><ellipse cx="512" cy="176" rx="76" ry="38" transform="rotate(-14 512 176)" stroke-opacity="var(--line-op)" stroke-width="1.15"/><ellipse cx="512" cy="176" rx="50" ry="24" transform="rotate(-14 512 176)" stroke-opacity="var(--line-op)" stroke-width="1.2"/><ellipse cx="512" cy="176" rx="26" ry="12" transform="rotate(-14 512 176)" stroke-opacity="var(--line-op)" stroke-width="1.25"/></g><circle cx="512" cy="176" r="3.2" fill="var(--art-c)" fill-opacity="var(--dot-op)"/>`,
  },
  observatory: {
    label: 'Обсерватория',
    dark: '#88c6ff',
    light: '#246ab8',
    glow: { cx: '78%', cy: '42%', r: '54%' },
    svg: `<g fill="none" stroke="var(--art-c)" stroke-linecap="round"><path d="M442 264 A74 74 0 0 1 590 264" stroke-opacity="var(--line-op)" stroke-width="1.35"/><line x1="418" y1="264" x2="614" y2="264" stroke-opacity="var(--line-op-sub)" stroke-width="1.1"/><line x1="516" y1="190" x2="588" y2="74" stroke-opacity="var(--line-op)" stroke-width="1.25"/><line x1="504" y1="194" x2="554" y2="62" stroke-opacity="var(--line-op-sub)" stroke-width="1" stroke-dasharray="4 6"/></g><circle cx="588" cy="74" r="3.6" fill="var(--art-c)" fill-opacity="var(--dot-op)"/>`,
  },
  quasar: {
    label: 'Квазар',
    dark: '#f2a4d0',
    light: '#b03c7e',
    glow: { cx: '80%', cy: '48%', r: '54%' },
    svg: `<g fill="none" stroke="var(--art-c)" stroke-linecap="round"><line x1="476" y1="54" x2="548" y2="306" stroke-opacity="var(--line-op)" stroke-width="1.35"/><line x1="468" y1="58" x2="556" y2="302" stroke-opacity="var(--line-op-sub)" stroke-width="1" stroke-dasharray="3 7"/><ellipse cx="512" cy="180" rx="88" ry="22" transform="rotate(-16 512 180)" stroke-opacity="var(--line-op)" stroke-width="1.25"/><ellipse cx="512" cy="180" rx="56" ry="13" transform="rotate(-16 512 180)" stroke-opacity="var(--line-op-sub)" stroke-width="1"/></g><circle cx="512" cy="180" r="4.6" fill="var(--art-c)" fill-opacity="var(--dot-op)"/>`,
  },
  meteor: {
    label: 'Метеорный поток',
    dark: '#7ce0d6',
    light: '#188078',
    glow: { cx: '82%', cy: '30%', r: '54%' },
    svg: `<g fill="none" stroke="var(--art-c)" stroke-linecap="round"><line x1="452" y1="168" x2="578" y2="76" stroke-opacity="var(--line-op)" stroke-width="1.35"/><line x1="398" y1="256" x2="538" y2="154" stroke-opacity="var(--line-op)" stroke-width="1.2"/><line x1="484" y1="278" x2="594" y2="198" stroke-opacity="var(--line-op-sub)" stroke-width="1.1"/><line x1="422" y1="142" x2="496" y2="88" stroke-opacity="var(--line-op-sub)" stroke-width="1" stroke-dasharray="4 6"/></g><g fill="var(--art-c)" fill-opacity="var(--dot-op)"><circle cx="452" cy="168" r="3.6"/><circle cx="398" cy="256" r="3.0"/><circle cx="484" cy="278" r="2.6" fill-opacity="0.7"/></g>`,
  },
  binary: {
    label: 'Двойная звезда',
    dark: '#ffba92',
    light: '#bd5c28',
    glow: { cx: '80%', cy: '46%', r: '54%' },
    svg: `<g fill="none" stroke="var(--art-c)"><circle cx="472" cy="184" r="64" stroke-opacity="var(--line-op)" stroke-width="1.2"/><circle cx="546" cy="164" r="52" stroke-opacity="var(--line-op-sub)" stroke-width="1.15" stroke-dasharray="4 6"/></g><g fill="var(--art-c)" fill-opacity="var(--dot-op)"><circle cx="472" cy="184" r="4.6"/><circle cx="472" cy="184" r="10.5" fill="none" stroke="var(--art-c)" stroke-opacity="var(--dot-ring-op)" stroke-width="1"/><circle cx="546" cy="164" r="3.8"/></g>`,
  },
  station: {
    label: 'Орбитальная станция',
    dark: '#98b4ff',
    light: '#3a5ec4',
    glow: { cx: '80%', cy: '46%', r: '54%' },
    svg: `<g fill="none" stroke="var(--art-c)" stroke-linecap="round"><circle cx="512" cy="176" r="68" stroke-opacity="var(--line-op)" stroke-width="1.3"/><circle cx="512" cy="176" r="52" stroke-opacity="var(--line-op-sub)" stroke-width="1"/><line x1="444" y1="176" x2="580" y2="176" stroke-opacity="var(--line-op-sub)" stroke-width="1.1"/><line x1="512" y1="108" x2="512" y2="244" stroke-opacity="var(--line-op-sub)" stroke-width="1.1"/><rect x="498" y="162" width="28" height="28" rx="4" stroke-opacity="var(--line-op)" stroke-width="1.2"/></g><circle cx="512" cy="176" r="3.2" fill="var(--art-c)" fill-opacity="var(--dot-op)"/>`,
  },
  sail: {
    label: 'Солнечный парус',
    dark: '#ebe098',
    light: '#99821a',
    glow: { cx: '82%', cy: '38%', r: '54%' },
    svg: `<g fill="none" stroke="var(--art-c)" stroke-linejoin="round" stroke-linecap="round"><path d="M518 76 L596 176 L518 276 L440 176 Z" stroke-opacity="var(--line-op)" stroke-width="1.3"/><line x1="518" y1="76" x2="518" y2="276" stroke-opacity="var(--line-op-sub)" stroke-width="1"/><line x1="440" y1="176" x2="596" y2="176" stroke-opacity="var(--line-op-sub)" stroke-width="1"/><line x1="366" y1="244" x2="440" y2="176" stroke-opacity="var(--line-op-sub)" stroke-width="1" stroke-dasharray="4 6"/></g><circle cx="518" cy="176" r="3.6" fill="var(--art-c)" fill-opacity="var(--dot-op)"/>`,
  },
  phases: {
    label: 'Фазы Луны',
    dark: '#b4d0ff',
    light: '#3b67b5',
    glow: { cx: '80%', cy: '44%', r: '56%' },
    svg: `<g fill="none" stroke="var(--art-c)"><path d="M366 232 Q492 128 606 188" stroke-opacity="var(--line-op-sub)" stroke-width="1" stroke-dasharray="3 7"/><circle cx="388" cy="216" r="14" stroke-opacity="var(--line-op-sub)" stroke-width="1.15"/><circle cx="442" cy="182" r="16" stroke-opacity="var(--line-op)" stroke-width="1.2"/><circle cx="502" cy="168" r="18" stroke-opacity="var(--line-op)" stroke-width="1.35"/><circle cx="558" cy="172" r="16" stroke-opacity="var(--line-op)" stroke-width="1.2"/><circle cx="598" cy="186" r="13" stroke-opacity="var(--line-op-sub)" stroke-width="1.15"/></g><circle cx="502" cy="168" r="10" fill="var(--art-c)" fill-opacity="0.16"/>`,
  },
  deepspace: {
    label: 'Звёздная сетка',
    dark: '#8ce6bc',
    light: '#1d8259',
    glow: { cx: '80%', cy: '46%', r: '56%' },
    svg: `<g fill="none" stroke="var(--art-c)"><line x1="386" y1="88" x2="606" y2="88" stroke-opacity="var(--line-op-sub)" stroke-width="1"/><line x1="386" y1="168" x2="606" y2="168" stroke-opacity="var(--line-op)" stroke-width="1.1"/><line x1="386" y1="248" x2="606" y2="248" stroke-opacity="var(--line-op-sub)" stroke-width="1"/><line x1="436" y1="54" x2="436" y2="296" stroke-opacity="var(--line-op-sub)" stroke-width="1"/><line x1="516" y1="54" x2="516" y2="296" stroke-opacity="var(--line-op)" stroke-width="1.1"/><line x1="596" y1="54" x2="596" y2="296" stroke-opacity="var(--line-op-sub)" stroke-width="1"/></g><g fill="var(--art-c)" fill-opacity="var(--dot-op)"><circle cx="436" cy="168" r="4.0"/><circle cx="516" cy="88" r="4.2"/><circle cx="516" cy="248" r="4.0"/><circle cx="516" cy="88" r="10" fill="none" stroke="var(--art-c)" stroke-opacity="var(--dot-ring-op)" stroke-width="1"/></g>`,
  },
}

function buildMinimalBody(key: string, spec: MinimalCoverSpec, theme: CoverTheme): string {
  const t = MINIMAL_TOKENS[theme]
  const col = theme === 'dark' ? spec.dark : spec.light
  const gid = `cov-glow-${key}`
  const { cx, cy, r } = spec.glow
  const body = spec.svg
    .replaceAll('var(--art-c)', col)
    .replaceAll('var(--line-op-sub)', t.lineOpSub)
    .replaceAll('var(--line-op)', t.lineOp)
    .replaceAll('var(--dot-op)', t.dotOp)
    .replaceAll('var(--dot-ring-op)', t.dotRingOp)
    .replaceAll('var(--eclipse-disk)', t.eclipseDisk)
  return (
    `<defs><radialGradient id="${gid}" cx="${cx}" cy="${cy}" r="${r}">` +
    `<stop offset="0%" stop-color="${col}" stop-opacity="${t.glowOp}"/>` +
    `<stop offset="52%" stop-color="${col}" stop-opacity="${t.glowOp2}"/>` +
    `<stop offset="100%" stop-color="${col}" stop-opacity="0"/>` +
    `</radialGradient></defs>` +
    `<rect width="640" height="360" fill="url(#${gid})"/>` +
    body
  )
}

const MINIMAL_COVER_ENTRIES: Record<string, [label: string, body: string, viewBox?: string]> = Object.fromEntries(
  Object.entries(MINIMAL_COVERS).map(([key, spec]) => [key, [spec.label, buildMinimalBody(key, spec, 'dark'), '0 0 640 360']]),
)

/** [название, SVG-содержимое, viewBox (по умолчанию 0 0 400 240)]. */
export const COVERS: Record<string, [label: string, body: string, viewBox?: string]> = {
  ...MINIMAL_COVER_ENTRIES,

  // Прежние космические обложки (фолбэк для обратной совместимости)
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
  constellation: [
    'Созвездие',
    `<rect width="640" height="360" fill="#090d1f"/><g stroke="#badffa" stroke-width="1.6" stroke-opacity="0.55" fill="none"><polyline points="110,240 215,155 320,180 425,105 530,165"/><line x1="320" y1="180" x2="360" y2="275"/><line x1="215" y1="155" x2="250" y2="70"/></g><g fill="#ffffff"><circle cx="110" cy="240" r="4.5"/><circle cx="215" cy="155" r="5.5"/><circle cx="320" cy="180" r="6"/><circle cx="425" cy="105" r="5"/><circle cx="530" cy="165" r="4.5"/><circle cx="360" cy="275" r="3.8"/><circle cx="250" cy="70" r="3.5"/></g><g fill="#badffa" fill-opacity="0.3"><circle cx="215" cy="155" r="13"/><circle cx="320" cy="180" r="15"/><circle cx="425" cy="105" r="12"/></g>`,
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

/** 20 минималистичных космических мотивов для заметок (и вишлистов). */
export const COVER_KEYS = [
  'orbits',
  'horizon',
  'eclipse',
  'saturn',
  'moon',
  'spiral',
  'comet',
  'pulsar',
  'gravity',
  'compass',
  'supernova',
  'wormhole',
  'observatory',
  'quasar',
  'meteor',
  'binary',
  'station',
  'sail',
  'phases',
  'deepspace',
]

/** 20 минималистичных созвездий для списков задач. */
export const TASK_COVER_KEYS = [
  'orion',
  'lyra',
  'cassiopeia',
  'ursa_major',
  'scorpius',
  'cygnus',
  'pegasus',
  'leo',
  'taurus',
  'andromeda',
  'draco',
  'aquila',
  'gemini',
  'corona',
  'phoenix',
  'perseus',
  'sagittarius',
  'aquarius',
  'libra',
  'crux',
]

export const COVER_LAYOUTS = [['hdr', 'Шапка'], ['mark', 'Марка'], ['bg', 'Фон']] as const
export const TILE_SIZES = [['', 'Обычная'], ['wide', 'Широкая'], ['big', 'Большая']] as const

function svgUri(svg: string): string {
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

function resolveCoverTheme(theme?: CoverTheme): CoverTheme {
  if (theme === 'dark' || theme === 'light') return theme
  if (typeof document !== 'undefined' && document.documentElement?.dataset?.theme === 'dark') return 'dark'
  return 'light'
}

const presetUriCache = new Map<string, string>()

/** Свойства плитки для узора: маска, размер ячейки и сила. */
export function patternVars(key: string, level: number): CSSProperties {
  const p = PATTERNS[key]
  if (!p) return {}
  const [, s, k, body] = p
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">${body}</svg>`
  return { ['--pat' as string]: `url("${svgUri(svg)}")`, ['--ps' as string]: `${s}px`, ['--pk' as string]: k, ['--pi' as string]: level }
}

/** Акцентный цвет минималистичной обложки под выбранную тему (или null для старых обложек). */
export function coverAccent(key: string, theme?: CoverTheme): string | null {
  const spec = MINIMAL_COVERS[key]
  if (!spec) return null
  return resolveCoverTheme(theme) === 'dark' ? spec.dark : spec.light
}

export function presetUri(key: string, theme?: CoverTheme): string {
  const minimal = MINIMAL_COVERS[key]
  if (minimal) {
    const resolved = resolveCoverTheme(theme)
    const cacheKey = `${key}:${resolved}`
    const cached = presetUriCache.get(cacheKey)
    if (cached) return cached
    const body = buildMinimalBody(key, minimal, resolved)
    const uri = svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" preserveAspectRatio="xMidYMid slice">${body}</svg>`)
    presetUriCache.set(cacheKey, uri)
    return uri
  }
  const cached = presetUriCache.get(key)
  if (cached) return cached
  const c = COVERS[key]
  const vb = c?.[2] ?? '0 0 400 240'
  const uri = svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" preserveAspectRatio="xMidYMid slice">${c?.[1] ?? ''}</svg>`)
  presetUriCache.set(key, uri)
  return uri
}

/** Адрес картинки обложки: готовая рисуется из SVG с учётом темы, своя берётся с сервера (только для участников). */
export function coverSrc(c: Pick<Cover, 'kind' | 'preset' | 'url'>, theme?: CoverTheme): string {
  return c.kind === 'preset' ? presetUri(c.preset, theme) : (c.url ?? '')
}
