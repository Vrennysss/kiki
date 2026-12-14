import { useEffect, useRef, useState, type ReactNode } from 'react'
import { kReact } from '../kiki/runtime'

/** Опасное действие требует второго нажатия. На первом KIKI пугается. */
export function ConfirmButton({
  children,
  confirmLabel = 'Нажмите ещё раз',
  onConfirm,
  className = 'mini danger',
}: {
  children: ReactNode
  confirmLabel?: string
  onConfirm: () => void
  className?: string
}) {
  const [armed, setArmed] = useState(false)
  const timer = useRef<number>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        if (!armed) {
          kReact('danger')
          setArmed(true)
          timer.current = window.setTimeout(() => setArmed(false), 3000)
          return
        }
        window.clearTimeout(timer.current)
        setArmed(false)
        onConfirm()
      }}
    >
      {armed ? confirmLabel : children}
    </button>
  )
}
