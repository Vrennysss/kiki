import type { SpaceColor } from '../api/types'

const PALETTE: SpaceColor[] = ['lilac', 'mint', 'peach', 'sky', 'butter', 'rose']

/** Цвет человека: тот, что он выбрал для своего KIKI, иначе стабильный по id. */
export function personColor(kikiColor: string | null | undefined, id: number): SpaceColor {
  if (kikiColor && (PALETTE as string[]).includes(kikiColor)) return kikiColor as SpaceColor
  return PALETTE[Math.abs(id) % PALETTE.length]
}
