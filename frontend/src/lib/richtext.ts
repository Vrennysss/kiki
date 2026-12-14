/**
 * Форматированный текст заметок. Хранится обычной строкой с короткой разметкой:
 *   **жирный**  _курсив_  ++подчёркнутый++  ~~зачёркнутый~~
 *   «## » заголовок, «- » список, «1. » нумерованный, «- [ ] » и «- [x] » список дел,
 *   отдельная строка «![](img:12)» картинка, загруженная в заметку (номер из базы).
 * Разметку разбирает свой разборщик и строит элементы сам, поэтому чужой HTML в заметку не попадёт.
 */

export type InlineKind = 'b' | 'i' | 'u' | 's'
export type Inline = { t: 'text'; s: string } | { t: InlineKind; c: Inline[] }
export interface Item {
  c: Inline[]
  done?: boolean
}
export type Block = { t: 'img'; id: number } | { t: 'p'; c: Inline[] } | { t: 'h'; c: Inline[] } | { t: 'ul'; items: Item[] } | { t: 'ol'; items: Item[] } | { t: 'todo'; items: Item[] }

const MARKS: [string, InlineKind][] = [
  ['**', 'b'],
  ['++', 'u'],
  ['~~', 's'],
  ['_', 'i'],
]
const ESCAPABLE = '\\*_+~#-.!'

function findClose(s: string, mark: string, from: number): number {
  for (let i = from; i < s.length; i++) {
    if (s[i] === '\\') i++
    else if (s.startsWith(mark, i)) return i
  }
  return -1
}

export function parseInline(s: string): Inline[] {
  const out: Inline[] = []
  let buf = ''
  const flush = () => {
    if (buf) out.push({ t: 'text', s: buf })
    buf = ''
  }
  let i = 0
  while (i < s.length) {
    if (s[i] === '\\' && i + 1 < s.length && ESCAPABLE.includes(s[i + 1])) {
      buf += s[i + 1]
      i += 2
      continue
    }
    const mark = MARKS.find(([m]) => s.startsWith(m, i))
    if (mark) {
      const [m, t] = mark
      const j = findClose(s, m, i + m.length + 1)
      if (j > 0) {
        flush()
        out.push({ t, c: parseInline(s.slice(i + m.length, j)) })
        i = j + m.length
        continue
      }
    }
    buf += s[i]
    i++
  }
  flush()
  return out
}

const LIST_LINES: [RegExp, 'todo' | 'ul' | 'ol'][] = [
  [/^- \[( |x)\](?: (.*))?$/, 'todo'],
  [/^-(?: (.*))?$/, 'ul'],
  [/^\d+\.(?: (.*))?$/, 'ol'],
]

export function parseNote(md: string): Block[] {
  const blocks: Block[] = []
  for (const line of md.replace(/\r\n?/g, '\n').split('\n')) {
    const im = /^!\[[^\]\n]*\]\(img:(\d+)\)$/.exec(line)
    if (im) {
      blocks.push({ t: 'img', id: Number(im[1]) })
      continue
    }
    const h = /^## (.*)$/.exec(line)
    if (h) {
      blocks.push({ t: 'h', c: parseInline(h[1]) })
      continue
    }
    let item: { kind: 'todo' | 'ul' | 'ol'; item: Item } | null = null
    for (const [re, kind] of LIST_LINES) {
      const m = re.exec(line)
      if (!m) continue
      item = kind === 'todo' ? { kind, item: { c: parseInline(m[2] ?? ''), done: m[1] === 'x' } } : { kind, item: { c: parseInline(m[1] ?? '') } }
      break
    }
    if (item) {
      const last = blocks[blocks.length - 1]
      if (last && last.t === item.kind) last.items.push(item.item)
      else blocks.push({ t: item.kind, items: [item.item] })
      continue
    }
    blocks.push({ t: 'p', c: parseInline(line) })
  }
  return blocks
}

const inlinePlain = (list: Inline[]): string => list.map((n) => (n.t === 'text' ? n.s : inlinePlain(n.c))).join('')

/** Текст без разметки: для подписей и поиска глазами. */
export function toPlain(md: string): string {
  return parseNote(md)
    .map((b) => (b.t === 'img' ? '' : b.t === 'p' || b.t === 'h' ? inlinePlain(b.c) : b.items.map((i) => inlinePlain(i.c)).join(' ')))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
}

// DOM

const INLINE_TAG: Record<InlineKind, string> = { b: 'b', i: 'i', u: 'u', s: 's' }

function inlineNodes(doc: Document, list: Inline[]): Node[] {
  return list.map((n) => {
    if (n.t === 'text') return doc.createTextNode(n.s)
    const el = doc.createElement(INLINE_TAG[n.t])
    el.append(...inlineNodes(doc, n.c))
    return el
  })
}

function fill(doc: Document, el: HTMLElement, list: Inline[]) {
  if (list.length === 0) el.append(doc.createElement('br'))
  else el.append(...inlineNodes(doc, list))
}

export const imageUrl = (id: number) => `/api/notes/images/${id}/`

/** Картинка в редакторе: не правится как текст, убирается крестиком. */
export function imageFigure(doc: Document, id: number, editable: boolean): HTMLElement {
  const fig = doc.createElement('figure')
  fig.className = 'rt-img'
  fig.contentEditable = 'false'
  fig.dataset.img = String(id)
  const img = doc.createElement('img')
  img.src = imageUrl(id)
  img.alt = 'Картинка'
  img.loading = 'lazy'
  img.draggable = false
  fig.append(img)
  if (editable) {
    const x = doc.createElement('button')
    x.type = 'button'
    x.className = 'rt-x'
    x.setAttribute('aria-label', 'Убрать картинку')
    x.textContent = '×'
    fig.append(x)
  }
  return fig
}

/** Строит содержимое редактора. Пустой текст даёт один пустой абзац. */
export function buildDom(doc: Document, blocks: Block[], editable = true): DocumentFragment {
  const frag = doc.createDocumentFragment()
  for (const b of blocks.length ? blocks : ([{ t: 'p', c: [] }] as Block[])) {
    if (b.t === 'img') {
      frag.append(imageFigure(doc, b.id, editable))
    } else if (b.t === 'p' || b.t === 'h') {
      const el = doc.createElement(b.t === 'p' ? 'p' : 'h3')
      fill(doc, el, b.c)
      frag.append(el)
    } else {
      const list = doc.createElement(b.t === 'ol' ? 'ol' : 'ul')
      if (b.t === 'todo') list.className = 'todo'
      for (const it of b.items) {
        const li = doc.createElement('li')
        if (it.done) li.className = 'done'
        fill(doc, li, it.c)
        list.append(li)
      }
      frag.append(list)
    }
  }
  return frag
}

const MARK_OF_TAG: Record<string, string> = { B: '**', STRONG: '**', I: '_', EM: '_', U: '++', S: '~~', STRIKE: '~~', DEL: '~~' }
const BLOCK_TAGS = new Set(['P', 'DIV', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'PRE', 'TABLE', 'TR', 'FIGURE'])

const escapeText = (s: string) => s.replace(/[\\*_+~]/g, '\\$&')

/** Первый символ строки не должен читаться как разметка списка или заголовка. */
const escapeLine = (s: string) => s.replace(/^#/, '\\#').replace(/^!(?=\[)/, '\\!').replace(/^-(?= |$)/, '\\-').replace(/^(\d+)\.(?= |$)/, '$1\\.')

function inlineMd(node: Node): string {
  if (node.nodeType === 3) return escapeText((node.textContent ?? '').replace(/[\u00a0\u200b]/g, (c) => (c === '\u200b' ? '' : ' ')))
  if (node.nodeType !== 1) return ''
  const el = node as HTMLElement
  if (el.tagName === 'BR') return '\n'
  const inner = Array.from(el.childNodes).map(inlineMd).join('')
  const mark = MARK_OF_TAG[el.tagName]
  if (!mark) return inner
  // разметка не должна пересекать перенос строки
  return inner
    .split('\n')
    .map((l) => (l.trim() ? mark + l + mark : l))
    .join('\n')
}

/** Текст блока; последний <br> в конце блока браузер ставит сам, он не даёт строки. */
function blockText(el: HTMLElement): string {
  let text = Array.from(el.childNodes).map(inlineMd).join('')
  if ((el.lastChild as HTMLElement | null)?.tagName === 'BR' && text.endsWith('\n')) text = text.slice(0, -1)
  return text
}

const hasBlockChild = (el: HTMLElement) => Array.from(el.children).some((c) => BLOCK_TAGS.has(c.tagName))

function walk(container: HTMLElement, out: string[]) {
  let buf = ''
  let has = false
  const flush = () => {
    if (has) for (const l of buf.split('\n')) out.push(escapeLine(l))
    buf = ''
    has = false
  }
  for (const n of Array.from(container.childNodes)) {
    if (n.nodeType === 1 && BLOCK_TAGS.has((n as HTMLElement).tagName)) {
      flush()
      block(n as HTMLElement, out)
    } else {
      buf += inlineMd(n)
      has = true
    }
  }
  flush()
}

function block(el: HTMLElement, out: string[]) {
  const tag = el.tagName
  if (tag === 'FIGURE') {
    if (/^\d+$/.test(el.dataset.img ?? '')) out.push(`![](img:${el.dataset.img})`)
  } else if (tag === 'UL' || tag === 'OL') {
    const todo = el.classList.contains('todo')
    let n = 0
    for (const li of Array.from(el.children) as HTMLElement[]) {
      n++
      const own = document.createElement('li')
      own.append(...Array.from(li.childNodes).filter((c) => !(c.nodeType === 1 && (c as HTMLElement).tagName.match(/^[UO]L$/))).map((c) => c.cloneNode(true)))
      const prefix = tag === 'OL' ? `${n}. ` : todo ? (li.classList.contains('done') ? '- [x] ' : '- [ ] ') : '- '
      const lines = blockText(own).split('\n')
      out.push(prefix + lines[0])
      for (const extra of lines.slice(1)) out.push(prefix + extra)
      for (const nested of Array.from(li.children).filter((c) => /^[UO]L$/.test(c.tagName))) block(nested as HTMLElement, out)
    }
  } else if (/^H[1-6]$/.test(tag)) {
    for (const l of blockText(el).split('\n')) out.push(`## ${l}`)
  } else if (hasBlockChild(el)) {
    walk(el, out)
  } else {
    for (const l of blockText(el).split('\n')) out.push(escapeLine(l))
  }
}

/** Разметка из содержимого редактора. */
export function domToMd(root: HTMLElement): string {
  const lines: string[] = []
  walk(root, lines)
  while (lines.length > 0 && lines[lines.length - 1] === '') lines.pop()
  return lines.join('\n')
}
