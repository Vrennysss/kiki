import type { TaskList } from '../api/types'
import { useLists } from '../store/lists'
import { ShareFormDialog } from './ShareFormDialog'

interface Props {
  open: boolean
  onClose: () => void
  mode: 'create' | 'edit' | 'invite'
  list?: TaskList
  onDone?: (list: TaskList) => void
}

export function ListFormDialog({ list, ...rest }: Props) {
  const upsert = useLists((s) => s.upsert)
  return <ShareFormDialog<TaskList> {...rest} resource="lists" item={list} onSaved={upsert} />
}
