import { useCallback, useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { api, errText } from '../api/client'
import { buildDom, domToMd, imageFigure, imageUrl, parseNote, type Block, type Inline } from '../lib/richtext'
import { useUi } from '../store/ui'

function renderInline(list: Inline[]): ReactNode[] {
  return list.map((n, i) => {
    if (n.t === 'text') return n.s
    const kids = renderInline(n.c)
    return n.t === 'b' ? <b key={i}>{kids}</b> : n.t === 'i' ? <i key={i}>{kids}</i> : n.t === 'u' ? <u key={i}>{kids}</u> : <s key={i}>{kids}</s>
  })
}

function renderBlock(b: Block, i: number): ReactNode {
  if (b.t === 'img') {
    return (
      <figure key={i} className="rt-img">
        <img src={imageUrl(b.id)} alt="Картинка" loading="lazy" draggable={false} />
      </figure>
    )
  }
  if (b.t === 'p') return <p key={i}>{b.c.length ? renderInline(b.c) : <br />}</p>
  if (b.t === 'h') return <h3 key={i}>{renderInline(b.c)}</h3>
  const items = b.items.map((it, k) => (
    <li key={k} className={it.done ? 'done' : undefined}>
      {renderInline(it.c)}
    </li>
  ))
  return b.t === 'ol' ? <ol key={i}>{items}</ol> : <ul key={i} className={b.t === 'todo' ? 'todo' : undefined}>{items}</ul>
}

/** Показывает заметку с оформлением, без возможности править. */
export function NoteText({ value }: { value: string }) {
  return <div className="rt">{parseNote(value).map(renderBlock)}</div>
}

const B = (p: { d: string }) => (
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={p.d} />
  </svg>
)

interface Props {
  value: string
  onChange: (md: string) => void
  /** Меняется, когда в редактор нужно подставить другой текст (открыли другую заметку). */
  resetKey: unknown
  readOnly?: boolean
  /** ????????? ??????????? ???????? ? ?????? readOnly (???????? ???????). */
  onToggleTodo?: (md: string) => void
  placeholder?: string
}

type Active = 'bold' | 'italic' | 'underline' | 'strike' | 'ul' | 'ol' | 'todo' | 'h'

const ancestor = (node: Node | null, root: HTMLElement, test: (el: HTMLElement) => boolean): HTMLElement | null => {
  for (let n: Node | null = node; n && n !== root; n = n.parentNode) if (n.nodeType === 1 && test(n as HTMLElement)) return n as HTMLElement
  return null
}

/** Редактор заметки: жирный, курсив, подчёркивание, зачёркивание, заголовок, списки и список дел. */
export function RichEditor({ value, onChange, resetKey, readOnly, onToggleTodo, placeholder }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const [empty, setEmpty] = useState(!value.trim())
  const [active, setActive] = useState<Set<Active>>(new Set())
  const [uploading, setUploading] = useState(0)
  const [dragging, setDragging] = useState(false)
  const lastRange = useRef<Range | null>(null)
  const picker = useRef<HTMLInputElement>(null)
  const toast = useUi((s) => s.toast)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.replaceChildren(buildDom(document, parseNote(value), !readOnly))
    setEmpty(!value.trim())
    // подставляем текст только при смене resetKey, дальше им владеет сам редактор
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey])

  const sync = useCallback(() => {
    const el = ref.current
    if (!el) return
    const md = domToMd(el)
    setEmpty(!md.trim())
    onChange(md)
  }, [onChange])

  const refreshActive = useCallback(() => {
    const el = ref.current
    const sel = window.getSelection()
    if (!el || !sel || !sel.anchorNode || !el.contains(sel.anchorNode)) return
    if (sel.rangeCount > 0) lastRange.current = sel.getRangeAt(0).cloneRange() // сюда встанет картинка из меню
    const next = new Set<Active>()
    try {
      if (document.queryCommandState('bold')) next.add('bold')
      if (document.queryCommandState('italic')) next.add('italic')
      if (document.queryCommandState('underline')) next.add('underline')
      if (document.queryCommandState('strikeThrough')) next.add('strike')
    } catch {
      /* queryCommandState есть не везде */
    }
    const list = ancestor(sel.anchorNode, el, (n) => n.tagName === 'UL' || n.tagName === 'OL')
    if (list) next.add(list.tagName === 'OL' ? 'ol' : list.classList.contains('todo') ? 'todo' : 'ul')
    if (ancestor(sel.anchorNode, el, (n) => /^H[1-6]$/.test(n.tagName))) next.add('h')
    setActive(next)
  }, [])

  useEffect(() => {
    if (readOnly) return
    document.addEventListener('selectionchange', refreshActive)
    return () => document.removeEventListener('selectionchange', refreshActive)
  }, [readOnly, refreshActive])

  const run = (cmd: string, arg?: string) => {
    ref.current?.focus()
    document.execCommand('defaultParagraphSeparator', false, 'p')
    document.execCommand(cmd, false, arg)
    sync()
    refreshActive()
  }

  function listKind(kind: 'ul' | 'ol' | 'todo') {
    const el = ref.current
    const sel = window.getSelection()
    if (!el) return
    el.focus()
    const list = sel?.anchorNode ? ancestor(sel.anchorNode, el, (n) => n.tagName === 'UL' || n.tagName === 'OL') : null
    const isTodo = Boolean(list?.classList.contains('todo'))
    if (kind === 'todo') {
      if (list && list.tagName === 'UL' && !isTodo) list.classList.add('todo')
      else if (list && isTodo) document.execCommand('insertUnorderedList')
      else {
        document.execCommand('insertUnorderedList')
        const now = window.getSelection()?.anchorNode
        const made = now ? ancestor(now, el, (n) => n.tagName === 'UL') : null
        made?.classList.add('todo')
      }
    } else if (list && isTodo && kind === 'ul') {
      list.classList.remove('todo')
    } else {
      document.execCommand(kind === 'ul' ? 'insertUnorderedList' : 'insertOrderedList')
      const now = window.getSelection()?.anchorNode
      const made = now ? ancestor(now, el, (n) => n.tagName === 'UL') : null
      made?.classList.remove('todo')
    }
    sync()
    refreshActive()
  }

  /** Загружает картинки и вставляет их по порядку после блока, где стоял курсор (или после места, куда бросили файлы). */
  async function addImages(files: File[], at: Range | null) {
    const el = ref.current
    const pics = files.filter((f) => f.type.startsWith('image/'))
    if (!el || readOnly) return
    if (pics.length === 0) {
      if (files.length > 0) toast('Сюда можно добавить только картинки')
      return
    }
    let anchor: ChildNode | null = null
    if (at && el.contains(at.startContainer)) {
      anchor = at.startContainer as ChildNode
      while (anchor && anchor.parentNode !== el) anchor = anchor.parentNode as ChildNode | null
    }
    setUploading((n) => n + pics.length)
    let last: HTMLElement | null = null
    for (const file of pics) {
      try {
        const form = new FormData()
        form.append('file', file, file.name || 'image')
        const { data } = await api.post<{ id: number }>('/notes/images/', form, { headers: { 'Content-Type': 'multipart/form-data' } })
        const fig = imageFigure(document, data.id, true)
        const ref0: ChildNode | null = last ?? (anchor && el.contains(anchor) ? anchor : null)
        // пустую строку, где стоял курсор, заменяет картинка
        if (ref0 && !last && ref0.nodeName === 'P' && !(ref0.textContent ?? '').trim()) {
          ref0.replaceWith(fig)
        } else if (ref0 && ref0.parentNode === el) {
          ref0.after(fig)
        } else {
          el.append(fig)
        }
        last = fig
      } catch (err) {
        toast(errText(err))
      } finally {
        setUploading((n) => n - 1)
      }
    }
    if (last && !last.nextElementSibling) {
      const p = document.createElement('p')
      p.append(document.createElement('br'))
      last.after(p)
    }
    if (last) {
      const next = last.nextElementSibling
      if (next) {
        const r = document.createRange()
        r.setStart(next, 0)
        r.collapse(true)
        const sel = window.getSelection()
        sel?.removeAllRanges()
        sel?.addRange(r)
      }
    }
    sync()
  }

  const currentRange = () => {
    const sel = window.getSelection()
    const el = ref.current
    if (el && sel && sel.rangeCount > 0 && el.contains(sel.anchorNode)) return sel.getRangeAt(0).cloneRange()
    return lastRange.current
  }

  function rangeAt(x: number, y: number): Range | null {
    const d = document as Document & { caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null }
    if (document.caretRangeFromPoint) return document.caretRangeFromPoint(x, y)
    const pos = d.caretPositionFromPoint?.(x, y)
    if (!pos) return null
    const r = document.createRange()
    r.setStart(pos.offsetNode, pos.offset)
    return r
  }

  const hasFiles = (e: React.DragEvent) => Array.from(e.dataTransfer.types).includes('Files')

  const heading = () => run('formatBlock', active.has('h') ? 'p' : 'h3')

  function onKeyDown(e: React.KeyboardEvent) {
    // новая строка списка дел не должна наследовать «выполнено»
    if (e.key === 'Enter' && !e.shiftKey) {
      setTimeout(() => {
        const el = ref.current
        const sel = window.getSelection()
        const li = el && sel?.anchorNode ? ancestor(sel.anchorNode, el, (n) => n.tagName === 'LI') : null
        li?.classList.remove('done')
        sync()
      }, 0)
    }
  }

  function onClick(e: MouseEvent<HTMLDivElement>) {
    const target = e.target as HTMLElement
    if (target.closest('.rt-x')) {
      target.closest('figure')?.remove()
      sync()
      return
    }
    if (readOnly && target.tagName === 'IMG') {
      window.open((target as HTMLImageElement).src, '_blank', 'noopener')
      return
    }
    const li = target.closest('li')
    if (!li || !li.parentElement?.classList.contains('todo')) return
    if (readOnly) {
      if (!onToggleTodo) return
      li.classList.toggle('done')
      const el = ref.current
      if (el) onToggleTodo(domToMd(el))
      return
    }
    if (e.clientX - li.getBoundingClientRect().left > 30) return
    li.classList.toggle('done')
    sync()
  }

  const tool = (key: Active, label: string, onClick: () => void, icon: ReactNode) => (
    <button type="button" className={`rt-b${active.has(key) ? ' on' : ''}`} aria-label={label} title={label} aria-pressed={active.has(key)} onMouseDown={(e) => e.preventDefault()} onClick={onClick}>
      {icon}
    </button>
  )

  return (
    <div className="rt-wrap">
      {!readOnly && (
        <div className="rt-bar" role="toolbar" aria-label="Оформление текста">
          {tool('bold', 'Жирный', () => run('bold'), <b>Ж</b>)}
          {tool('italic', 'Курсив', () => run('italic'), <i>К</i>)}
          {tool('underline', 'Подчёркнутый', () => run('underline'), <u>Ч</u>)}
          {tool('strike', 'Зачёркнутый', () => run('strikeThrough'), <s>З</s>)}
          <span className="rt-sep" />
          {tool('h', 'Заголовок', heading, <span className="rt-h">Aa</span>)}
          {tool('ul', 'Маркированный список', () => listKind('ul'), <B d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />)}
          {tool('ol', 'Нумерованный список', () => listKind('ol'), <B d="M10 6h10M10 12h10M10 18h10M4 5l1.5-1v4M4 14.5c.4-1 2.2-1 2.2.3 0 .8-2.2 1.9-2.2 1.9h2.4" />)}
          {tool('todo', 'Список дел', () => listKind('todo'), <B d="M4 6.5l1.5 1.5L8 5M4 12.5l1.5 1.5L8 11M4 18.5l1.5 1.5L8 17M11 6.5h9M11 12.5h9M11 18.5h9" />)}
          <span className="rt-sep" />
          <button type="button" className="rt-b" aria-label="Добавить картинку" title="Добавить картинку" onMouseDown={(e) => e.preventDefault()} onClick={() => picker.current?.click()}>
            <B d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5v-11ZM4 16l4.5-4.5 4 4 2.5-2.5L20 17M9 9h.01" />
          </button>
          <input
            ref={picker}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(e) => {
              const files = Array.from(e.target.files ?? [])
              e.target.value = ''
              void addImages(files, currentRange())
            }}
          />
          {uploading > 0 && (
            <span className="rt-up" role="status">
              Загружаю…
            </span>
          )}
          <span className="rt-sep" />
          <button type="button" className="rt-b" aria-label="Убрать оформление" title="Убрать оформление" onMouseDown={(e) => e.preventDefault()} onClick={() => run('removeFormat')}>
            <B d="M6 5h12M9 5l-2 14M15 5l-3 14M5 21l14-4" />
          </button>
        </div>
      )}
      <div className="rt-field">
        {empty && !readOnly && placeholder && <span className="rt-ph">{placeholder}</span>}
        <div
          ref={ref}
          className={`rt rt-edit${readOnly ? ' ro' : ''}${readOnly && onToggleTodo ? ' todo-interactive' : ''}${dragging ? ' drop' : ''}`}
          contentEditable={!readOnly}
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label="Текст заметки"
          aria-readonly={readOnly}
          spellCheck
          onInput={sync}
          onKeyDown={onKeyDown}
          onClick={onClick}
          onPaste={(e) => {
            e.preventDefault()
            const files = Array.from(e.clipboardData.files)
            if (files.some((f) => f.type.startsWith('image/'))) {
              void addImages(files, currentRange())
              return
            }
            document.execCommand('insertText', false, e.clipboardData.getData('text/plain'))
          }}
          onDragOver={(e) => {
            if (readOnly || !hasFiles(e)) return
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            setDragging(false)
            if (readOnly || !hasFiles(e)) return
            e.preventDefault()
            void addImages(Array.from(e.dataTransfer.files), rangeAt(e.clientX, e.clientY) ?? currentRange())
          }}
        />
      </div>
    </div>
  )
}
