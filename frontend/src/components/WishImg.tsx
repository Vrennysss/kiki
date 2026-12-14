import { useEffect, useState } from 'react'
import { IconGift } from './Icons'

interface Props {
  src: string | null
  /** Пароль публичной ссылки: картинку тогда нельзя грузить обычным <img>, заголовок не передать. */
  password?: string
  alt?: string
}

/** Картинка желания или значок подарка, если картинки нет. */
export function WishImg({ src, password, alt = '' }: Props) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!src || !password) return
    let url: string | null = null
    let dead = false
    fetch(src, { headers: { 'X-Wishlist-Password': password } })
      .then((r) => (r.ok ? r.blob() : Promise.reject()))
      .then((b) => {
        if (dead) return
        url = URL.createObjectURL(b)
        setBlobUrl(url)
      })
      .catch(() => setBlobUrl(null))
    return () => {
      dead = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [src, password])

  if (!src) return <IconGift />
  if (password) return blobUrl ? <img src={blobUrl} alt={alt} /> : <IconGift />
  return <img src={src} alt={alt} loading="lazy" />
}
