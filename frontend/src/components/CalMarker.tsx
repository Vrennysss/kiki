import type { SpaceColor } from '../api/types'

interface Props {
  color: SpaceColor
  outline?: boolean
  size?: number
  className?: string
}

/** ?????????? ?????????????? SVG-?????? ????????? ?? ????? (??????????? ? ?? ?????, ? ?? ?????). */
export function CalMarker({ color, outline = false, size = 10, className }: Props) {
  const props = outline
    ? { fill: 'none', stroke: 'currentColor', strokeWidth: 1.65 }
    : { fill: 'currentColor' }
  return (
    <svg
      className={className ? `cal-mk ${className}` : 'cal-mk'}
      width={size}
      height={size}
      viewBox="0 0 12 12"
      aria-hidden="true"
    >
      {color === 'lilac' && <circle cx="6" cy="6" r="4.2" {...props} />}
      {color === 'mint' && <polygon points="6,1.2 10.8,6 6,10.8 1.2,6" {...props} />}
      {color === 'sky' && <polygon points="6,1.5 10.8,10 1.2,10" {...props} />}
      {color === 'peach' && <rect x="2" y="2" width="8" height="8" rx="1.6" {...props} />}
      {color === 'butter' && <path d="M6 1.2 L7.4 4.6 L10.8 6 L7.4 7.4 L6 10.8 L4.6 7.4 L1.2 6 L4.6 4.6 Z" {...props} />}
      {color === 'rose' && <polygon points="6,1.2 10.2,3.6 10.2,8.4 6,10.8 1.8,8.4 1.8,3.6" {...props} />}
    </svg>
  )
}
