import { useEffect, useRef, type ReactNode } from 'react'

interface Props {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  /** Esc: вернуть false, чтобы окно осталось открытым (например, спросить про несохранённое). */
  onCancel?: () => boolean
  className?: string
}

/** Модальное окно на нативном <dialog>: фокус, Esc и затемнение работают из коробки. Щелчок мимо окна его не закрывает: в формах не потеряется набранное. */
export function Dialog({ open, onClose, title, children, onCancel, className }: Props) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (open && !el.open) el.showModal()
    if (!open && el.open) el.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      className={className}
      aria-label={title}
      onClose={onClose}
      onCancel={(e) => {
        if (onCancel && !onCancel()) e.preventDefault()
      }}
    >
      {open && children}
    </dialog>
  )
}
