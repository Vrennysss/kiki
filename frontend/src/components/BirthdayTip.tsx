import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useMyKiki } from '../kiki/hooks'
import { Kiki, type KikiHandle } from '../kiki/Kiki'
import type { BirthdayHit } from '../lib/birthdays'
import { tipText } from '../lib/birthdayTip'

interface Props {
  hit: BirthdayHit
  /** Положение значка на экране. */
  anchor: DOMRect
  /** Через сколько дней день рождения (отрицательное: уже прошёл). */
  days: number
}

const HALF = 150

/** Всплывающая подсказка в духе KIKI: пузырь с мордочкой и словами про день рождения. */
export function BirthdayTip({ hit, anchor, days }: Props) {
  const kiki = useMyKiki()
  const mascot = useRef<KikiHandle>(null)
  const t = tipText(hit, days)

  useEffect(() => {
    const timer = setTimeout(() => mascot.current?.play(t.jubilee || days === 0 ? 'cheer' : 'nod'), 80)
    return () => clearTimeout(timer)
  }, [t.jubilee, days])

  const cx = Math.min(Math.max(anchor.left + anchor.width / 2, HALF), window.innerWidth - HALF)
  const below = anchor.top < 170
  const style = {
    left: cx,
    top: below ? anchor.bottom + 10 : anchor.top - 10,
    ['--tail' as string]: `${anchor.left + anchor.width / 2 - cx}px`,
  }

  return createPortal(
    <div className={`bd-tip${below ? ' below' : ''}${t.jubilee ? ' jubilee' : ''}`} style={style} role="tooltip">
      <Kiki ref={mascot} className="bd-tip-k" config={kiki} label="KIKI" />
      <div className="bd-tip-t">
        <b>{t.heading}</b>
        {t.age && <span>{t.age}</span>}
        {t.jubilee && <span className="bd-tip-j">Юбилей!</span>}
        <small>{t.date}{t.note ? ` · ${t.note}` : ''}</small>
      </div>
    </div>,
    document.body,
  )
}