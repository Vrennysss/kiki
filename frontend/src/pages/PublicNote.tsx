import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { api, errText } from '../api/client'
import { COVERS, presetUri } from '../lib/appearance'
import { useUi } from '../store/ui'

interface PublicNoteData {
  id: number
  title: string
  body: string
  color: string
  cover_preset: string
  cover_layout: string
  tags: string[]
  author_name: string
  updated_at: string
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function renderPublicBody(body: string, token: string): string {
  if (!body) return ''
  // Если это HTML из старого/нового редактора
  if (/<(p|ul|ol|li|h[1-6]|div|br)\b/i.test(body)) {
    return body.replace(/src=["']\/api\/notes\/images\/(\d+)\/?["']/g, `src="/api/public/notes/${token}/images/$1/"`)
  }
  // Markdown-подобный текст заметок KIKI
  const lines = body.split('\n')
  const out: string[] = []
  let inList = false
  for (const raw of lines) {
    const line = raw.trimEnd()
    const imgM = line.match(/^!\[([^\]]*)\]\(img:(\d+)\)$/)
    if (imgM) {
      if (inList) { out.push('</ul>'); inList = false }
      out.push(`<div class="rt-img"><img src="/api/public/notes/${token}/images/${imgM[2]}/" alt="${escapeHtml(imgM[1])}" style="max-width:100%;border-radius:12px;margin:8px 0" /></div>`)
      continue
    }
    const todoM = line.match(/^- \[([ xX])\] (.*)$/)
    if (todoM) {
      if (!inList) { out.push('<ul class="todo">'); inList = true }
      const done = todoM[1].toLowerCase() === 'x'
      out.push(`<li class="${done ? 'done' : ''}">${escapeHtml(todoM[2])}</li>`)
      continue
    }
    if (inList) { out.push('</ul>'); inList = false }
    if (!line.trim()) {
      out.push('<br />')
    } else if (line.startsWith('# ')) {
      out.push(`<h3>${escapeHtml(line.slice(2))}</h3>`)
    } else {
      const formatted = escapeHtml(line)
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/~~([^~]+)~~/g, '<s>$1</s>')
        .replace(/\*([^*]+)\*/g, '<em>$1</em>')
      out.push(`<p>${formatted}</p>`)
    }
  }
  if (inList) out.push('</ul>')
  return out.join('')
}

function noteToMarkdown(n: PublicNoteData): string {
  const parts: string[] = []
  if (n.title) parts.push(`# ${n.title}`)
  if (n.body) {
    const clean = n.body.replace(/<[^>]+>/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
    if (clean) parts.push(clean)
  }
  if (n.tags.length) parts.push(n.tags.map((t) => `#${t}`).join(' '))
  return parts.join('\n\n')
}

export function PublicNote() {
  const { token = '' } = useParams()
  const theme = useUi((s) => s.theme)
  const setTheme = useUi((s) => s.setTheme)
  const toggleTheme = () => setTheme(theme === 'dark' ? 'light' : 'dark')
  const [note, setNote] = useState<PublicNoteData | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError('')
    api
      .get<PublicNoteData>(`/public/notes/${token}/`)
      .then(({ data }) => {
        if (alive) {
          setNote(data)
          document.title = data.title ? `${data.title} · KIKI` : 'Заметка · KIKI'
        }
      })
      .catch((e) => {
        if (alive) setError(errText(e, 'Заметка не найдена или ссылка отозвана'))
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [token])

  const copyText = async () => {
    if (!note) return
    try {
      await navigator.clipboard.writeText(noteToMarkdown(note))
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      /* noop */
    }
  }

  const downloadMd = () => {
    if (!note) return
    const md = noteToMarkdown(note)
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${(note.title || 'note').replace(/[\\/:*?"<>|]+/g, '_').slice(0, 60)}.md`
    a.click()
    URL.revokeObjectURL(url)
  }

  const hasCover = Boolean(note?.cover_preset && COVERS[note.cover_preset])

  return (
    <div style={{ minHeight: '100vh', padding: '28px 16px 48px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <div style={{ width: '100%', maxWidth: 740 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
          <div style={{ fontFamily: 'var(--display-font, inherit)', fontSize: 22, letterSpacing: '0.04em' }}>KIKI</div>
          <div style={{ display: 'flex', gap: 8 }}>
            {note && (
              <>
                <button type="button" className="btn ghost sm" onClick={() => void copyText()}>
                  {copied ? 'Скопировано' : 'Копировать текст'}
                </button>
                <button type="button" className="btn ghost sm" onClick={downloadMd}>
                  Скачать .md
                </button>
              </>
            )}
            <button type="button" className="btn ghost sm" onClick={toggleTheme}>
              {theme === 'dark' ? 'Светлая' : 'OLED'}
            </button>
          </div>
        </div>

        {loading && (
          <div className="paper" style={{ padding: 28, textAlign: 'center', cursor: 'default' }}>
            Загружаем заметку…
          </div>
        )}

        {!loading && error && (
          <div className="paper" style={{ padding: 28, textAlign: 'center', cursor: 'default' }}>
            <h2 style={{ marginBottom: 8 }}>Ссылка недоступна</h2>
            <p style={{ color: 'var(--ink-2)' }}>{error}</p>
          </div>
        )}

        {!loading && note && (
          <article
            className={`paper tint c-${note.color}${hasCover ? ' has-cvr-bg' : ''}`}
            style={{ cursor: 'default', padding: '24px 26px 20px', minHeight: 220 }}
          >
            {hasCover && (
              <div className="note-cvr-bg" aria-hidden="true">
                <img src={presetUri(note.cover_preset, theme)} alt="" />
              </div>
            )}
            <div style={{ position: 'relative', zIndex: 2 }}>
              {note.title && <h1 style={{ fontSize: 24, marginBottom: 12, lineHeight: 1.25 }}>{note.title}</h1>}
              <div
                className="rt"
                style={{ fontSize: 15.5, lineHeight: 1.62, overflowWrap: 'anywhere' }}
                dangerouslySetInnerHTML={{ __html: renderPublicBody(note.body, token) }}
              />
              {note.tags.length > 0 && (
                <div className="chips" style={{ marginTop: 18 }}>
                  {note.tags.map((t) => (
                    <span key={t} className="chip">
                      #{t}
                    </span>
                  ))}
                </div>
              )}
              <div className="pfoot" style={{ marginTop: 18 }}>
                <span>
                  {note.author_name ? `${note.author_name} · ` : ''}
                  {new Date(note.updated_at).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })}
                </span>
              </div>
            </div>
          </article>
        )}
      </div>
    </div>
  )
}
