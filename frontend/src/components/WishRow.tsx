import type { ReactNode } from 'react'
import type { SpaceColor } from '../api/types'
import { PRIORITY_TEXT } from '../lib/wish'
import { WishImg } from './WishImg'

export const SHAPES = ['38px 30px 42px 32px', '30px 42px 32px 38px', '42px 32px 36px 30px', '32px 38px 30px 42px']

export interface RowItem {
  id: number
  title: string
  price: string
  shop: string
  shop_url: string | null
  priority: number
  image: string | null
}

interface Props {
  item: RowItem
  index: number
  color: SpaceColor
  /** Выбранный кем-то подарок приглушается. */
  taken?: boolean
  password?: string
  children?: ReactNode
}

/** Строка желания: картинка, название, цена, магазин, приоритет и справа действия. */
export function WishRow({ item, index, color, taken, password, children }: Props) {
  return (
    <li className={`wi${taken ? ' taken' : ''}`}>
      <span className={`th tint c-${color}`} style={{ borderRadius: SHAPES[index % 4] }}>
        <WishImg src={item.image} password={password} />
      </span>
      <div className="t">
        <b>{item.title}</b>
        {(item.price || item.shop) && (
          <div className="meta">
            {item.price}
            {item.price && item.shop ? ' · ' : ''}
            {item.shop &&
              (item.shop_url ? (
                <a href={item.shop_url} target="_blank" rel="noopener noreferrer nofollow">
                  {item.shop.replace(/^https?:\/\//i, '')}
                </a>
              ) : (
                item.shop
              ))}
          </div>
        )}
        <div className="meta" style={{ opacity: 0.85 }}>
          <span className="pr" title={PRIORITY_TEXT[item.priority]}>
            {[1, 2, 3].map((k) => (
              <i key={k} className={k <= item.priority ? 'd' : ''} />
            ))}
          </span>
          {PRIORITY_TEXT[item.priority]}
        </div>
      </div>
      <div className="act">{children}</div>
    </li>
  )
}
