import type { FileGroup } from '../api/types'

export interface Section<T> {
  /** null это «Без группы». */
  group: FileGroup | null
  items: T[]
}

/**
 * Раскладывает файлы по группам. Группы идут в своём порядке, в том числе пустые (чтобы было видно, что они есть),
 * «Без группы» в конце. Если групп нет совсем, возвращается один безымянный раздел, и заголовки не нужны.
 */
export function groupSections<T extends { group_id: number | null }>(items: T[], groups: FileGroup[]): Section<T>[] {
  if (groups.length === 0) return [{ group: null, items }]
  const known = new Set(groups.map((g) => g.id))
  const out: Section<T>[] = groups.map((g) => ({ group: g, items: items.filter((i) => i.group_id === g.id) }))
  const rest = items.filter((i) => i.group_id === null || !known.has(i.group_id))
  if (rest.length > 0) out.push({ group: null, items: rest })
  return out
}

/** Фильтр по группе: 'all' все файлы, 'none' без группы, число id группы. */
export type GroupFilter = 'all' | 'none' | number

export function filterByGroup<T extends { group_id: number | null }>(items: T[], filter: GroupFilter): T[] {
  if (filter === 'all') return items
  if (filter === 'none') return items.filter((i) => i.group_id === null)
  return items.filter((i) => i.group_id === filter)
}
