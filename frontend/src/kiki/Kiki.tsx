import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import { createKiki, type KikiConfig, type KikiInstance } from './index'
import { RX, type ReactionName } from './reactions'
import { registerKiki } from './runtime'

export interface KikiHandle {
  play(name: ReactionName): void
  /** Закрыть глаза, пока человек вводит пароль. */
  closeEyes(closed: boolean): void
}

interface Props {
  config: KikiConfig
  className?: string
  /** Реагирует на события приложения (логотип в боковой панели). */
  companion?: boolean
  /** Смотрит за курсором. */
  follows?: boolean
  /** Подмигивает по нажатию, смеётся по двойному. */
  pokeable?: boolean
  label?: string
}

export const Kiki = forwardRef<KikiHandle, Props>(function Kiki(
  { config, className, companion, follows, pokeable, label = 'KIKI' },
  ref,
) {
  const host = useRef<HTMLDivElement>(null)
  const inst = useRef<KikiInstance | null>(null)
  const applied = useRef<{ variant: KikiConfig['variant']; color: KikiConfig['color'] } | null>(null)
  const pokes = useRef<number[]>([])

  useEffect(() => {
    const k = createKiki(host.current!, config)
    inst.current = k
    applied.current = { variant: config.variant, color: config.color }
    const off = registerKiki(k, { companion, follows })
    return () => {
      off()
      k.destroy()
      inst.current = null
      applied.current = null
    }
    // экземпляр создаётся один раз; изменения config применяются ниже
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!inst.current) return
    if (applied.current?.variant === config.variant && applied.current?.color === config.color) return
    applied.current = { variant: config.variant, color: config.color }
    inst.current.setCfg(config)
  }, [config.variant, config.color]) // eslint-disable-line react-hooks/exhaustive-deps

  useImperativeHandle(ref, () => ({
    play: (name) => void inst.current?.play(RX[name]),
    closeEyes: (closed) => inst.current?.cls('blink', closed),
  }))

  function poke() {
    const k = inst.current
    if (!k || !pokeable) return
    const now = Date.now()
    pokes.current = pokes.current.filter((t) => now - t < 3000)
    pokes.current.push(now)
    if (pokes.current.length >= 5) {
      pokes.current = []
      void k.play(RX.dizzy)
    } else void k.play(RX.wink)
  }

  return (
    <div
      ref={host}
      className={className}
      role="img"
      aria-label={label}
      onClick={poke}
      onDoubleClick={() => pokeable && void inst.current?.play(RX.laugh)}
      style={pokeable ? { cursor: 'pointer' } : undefined}
    />
  )
})