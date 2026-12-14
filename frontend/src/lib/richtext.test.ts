import { describe, expect, it } from 'vitest'
import { buildDom, domToMd, parseInline, parseNote, toPlain } from './richtext'

const roundtrip = (md: string) => {
  const root = document.createElement('div')
  root.append(buildDom(document, parseNote(md)))
  return domToMd(root)
}

describe('parseNote', () => {
  it('разбирает заголовок, абзац и списки', () => {
    const blocks = parseNote('## Дела\nтекст\n- а\n- б\n1. раз\n2. два\n- [ ] купить\n- [x] сделано')
    expect(blocks.map((b) => b.t)).toEqual(['h', 'p', 'ul', 'ol', 'todo'])
    const todo = blocks[4]
    expect(todo.t === 'todo' && todo.items.map((i) => i.done)).toEqual([false, true])
  })

  it('вложенная и экранированная разметка', () => {
    expect(parseInline('**жирный _и курсив_**')).toEqual([{ t: 'b', c: [{ t: 'text', s: 'жирный ' }, { t: 'i', c: [{ t: 'text', s: 'и курсив' }] }] }])
    expect(parseInline('2 \\* 3 \\* 4')).toEqual([{ t: 'text', s: '2 * 3 * 4' }])
  })

  it('незакрытая разметка остаётся текстом', () => {
    expect(parseInline('a ** b')).toEqual([{ t: 'text', s: 'a ** b' }])
  })

  it('не создаёт HTML из текста', () => {
    const root = document.createElement('div')
    root.append(buildDom(document, parseNote('<img src=x onerror=alert(1)>')))
    expect(root.querySelector('img')).toBeNull()
    expect(root.textContent).toBe('<img src=x onerror=alert(1)>')
  })
})

describe('domToMd', () => {
  it('туда и обратно без потерь', () => {
    const md = '## Покупки\nобычный **жирный** _курсив_ ++под++ ~~зач~~\n\n- молоко\n- хлеб\n1. раз\n2. два\n- [ ] позвонить\n- [x] оплатить'
    expect(roundtrip(md)).toBe(md)
  })

  it('экранирует служебные символы и начало строки', () => {
    const md = '\\# не заголовок\n\\- не список\n1\\. не нумерация\n2 \\* 3'
    expect(roundtrip(md)).toBe(md)
  })

  it('понимает разметку браузера: div, br, nbsp, strike', () => {
    const root = document.createElement('div')
    root.innerHTML = 'первая<div>вторая&nbsp;<strike>x</strike></div><div><br></div><div>третья<br></div>'
    expect(domToMd(root)).toBe('первая\nвторая ~~x~~\n\nтретья')
  })

  it('пустой редактор даёт пустую строку', () => {
    const root = document.createElement('div')
    root.innerHTML = '<p><br></p>'
    expect(domToMd(root)).toBe('')
  })

  it('нумерация пересчитывается', () => {
    const root = document.createElement('div')
    root.innerHTML = '<ol><li>а</li><li>б</li><li>в</li></ol>'
    expect(domToMd(root)).toBe('1. а\n2. б\n3. в')
  })
})

describe('картинки', () => {
  it('разбирает строку с картинкой в отдельный блок', () => {
    expect(parseNote('до\n![](img:12)\nпосле').map((b) => b.t)).toEqual(['p', 'img', 'p'])
    expect(parseNote('![](img:7)')[0]).toEqual({ t: 'img', id: 7 })
  })
  it('туда и обратно без потерь, в редакторе есть крестик, в чтении нет', () => {
    const md = 'текст\n![](img:3)\n![](img:4)\n- пункт'
    expect(roundtrip(md)).toBe(md)
    const root = document.createElement('div')
    root.append(buildDom(document, parseNote('![](img:3)'), false))
    expect(root.querySelector('.rt-x')).toBeNull()
    expect(root.querySelector('img')?.getAttribute('src')).toBe('/api/notes/images/3/')
  })
  it('обычный текст, похожий на картинку, не превращается в неё', () => {
    expect(roundtrip('\\![](img:5)')).toBe('\\![](img:5)')
  })
  it('картинка в браузерной разметке не ломает строки', () => {
    const root = document.createElement('div')
    root.innerHTML = 'до<figure data-img="9" contenteditable="false"><img src="x"><button>×</button></figure><p>после</p>'
    expect(domToMd(root)).toBe('до\n![](img:9)\nпосле')
  })
  it('в простом тексте картинок нет', () => {
    expect(toPlain('![](img:1)\nфото')).toBe('фото')
  })
})

describe('toPlain', () => {
  it('убирает разметку', () => {
    expect(toPlain('## Заголовок\n**жирный** и _курсив_\n- [ ] дело')).toBe('Заголовок жирный и курсив дело')
  })
})
