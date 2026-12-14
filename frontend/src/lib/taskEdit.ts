import type { Repeat } from './repeat'

export interface TaskDraft {
  title: string
  note: string
  assigneeId: number | null
  /** Срок задачи; у повторяющейся это день начала повтора. */
  date: string | null
  repeat: Repeat | null
}

/** Тело PATCH для формы «Изменить»: у повтора дата это начало, без повтора дата это срок. */
export function taskPatchBody(d: TaskDraft) {
  return {
    title: d.title.trim(),
    note: d.note.trim(),
    assignee_id: d.assigneeId,
    repeat: d.repeat,
    date: d.date || null,
  }
}