import type { Calendar } from '../api/types'
import { useCalendars } from '../store/calendars'
import { ShareFormDialog } from './ShareFormDialog'

interface Props {
  open: boolean
  onClose: () => void
  mode: 'create' | 'edit' | 'invite'
  calendar?: Calendar
  onDone?: (calendar: Calendar) => void
}

export function CalendarFormDialog({ calendar, ...rest }: Props) {
  const upsert = useCalendars((s) => s.upsert)
  return <ShareFormDialog<Calendar> {...rest} resource="calendars" item={calendar} onSaved={upsert} />
}
