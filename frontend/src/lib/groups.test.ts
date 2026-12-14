import { describe, expect, it } from 'vitest'
import type { FileGroup } from '../api/types'
import { filterByGroup, groupSections } from './groups'

const g = (id: number, name: string): FileGroup => ({ id, name, color: 'lilac', icon: '', count: 0 })
const f = (id: number, group_id: number | null) => ({ id, group_id })

describe('groupSections', () => {
  it('без групп один безымянный раздел со всеми файлами', () => {
    expect(groupSections([f(1, null), f(2, null)], [])).toEqual([{ group: null, items: [f(1, null), f(2, null)] }])
  })
  it('группы в своём порядке, пустые тоже, «без группы» в конце', () => {
    const groups = [g(1, 'Паспорта'), g(2, 'Договоры')]
    const s = groupSections([f(1, null), f(2, 2), f(3, 2)], groups)
    expect(s.map((x) => [x.group?.name ?? null, x.items.map((i) => i.id)])).toEqual([['Паспорта', []], ['Договоры', [2, 3]], [null, [1]]])
  })
  it('«без группы» не рисуется, если все файлы разложены', () => {
    const s = groupSections([f(1, 1)], [g(1, 'А')])
    expect(s).toHaveLength(1)
  })
  it('файл с неизвестной группой попадает в «без группы», а не пропадает', () => {
    const s = groupSections([f(1, 99)], [g(1, 'А')])
    expect(s[1].group).toBeNull()
    expect(s[1].items).toEqual([f(1, 99)])
  })
})

describe('filterByGroup', () => {
  const items = [f(1, null), f(2, 5), f(3, 6)]
  it('все, без группы, конкретная', () => {
    expect(filterByGroup(items, 'all')).toHaveLength(3)
    expect(filterByGroup(items, 'none').map((i) => i.id)).toEqual([1])
    expect(filterByGroup(items, 5).map((i) => i.id)).toEqual([2])
  })
})
