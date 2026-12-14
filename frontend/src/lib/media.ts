import { useEffect, useState } from 'react'

/** Узкий экран (телефон): календарь и меню перестраиваются. Граница та же, что в стилях. */
export const PHONE_QUERY = '(max-width: 720px)'

export function useIsPhone(): boolean {
  const [phone, setPhone] = useState(() => matchMedia(PHONE_QUERY).matches)
  useEffect(() => {
    const mq = matchMedia(PHONE_QUERY)
    const on = () => setPhone(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return phone
}
