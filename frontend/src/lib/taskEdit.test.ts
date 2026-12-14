import { describe, expect, it } from 'vitest'
import { taskPatchBody } from './taskEdit'

describe('taskPatchBody', () => {
  it('обрезает пробелы и снимает пустую дату', () => {
    expect(taskPatchBody({ title: ' Молоко ', note: ' 2 л ', assigneeId: 3, date: '', repeat: null })).toEqual({
      title: 'Молоко',
      note: '2 л',
      assignee_id: 3,
      repeat: null,
      date: null,
    })
  })
  it('передаёт повтор вместе с днём начала', () => {
    const repeat = { type: 'weekly' as const, days: [0, 2], every: 1, until: null }
    const body = taskPatchBody({ title: 'Зал', note: '', assigneeId: null, date: '2026-12-07', repeat })
    expect(body.repeat).toBe(repeat)
    expect(body.date).toBe('2026-12-07')
  })
})