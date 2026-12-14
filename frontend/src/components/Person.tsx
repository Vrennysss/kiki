import type { ListMember } from '../api/types'
import { personColor } from '../lib/colors'

/** Кружок с инициалом в цвете человека. Не принявший приглашение показан бледным. */
export function Person({ name, color, id, pending, size, avatar }: { name: string; color?: string | null; id: number; pending?: boolean; size?: number; avatar?: string | null }) {
  return (
    <span
      className={`av c-${personColor(color, id)}${pending ? ' pend' : ''}`}
      style={size ? { ['--s' as string]: `${size}px` } : undefined}
      title={pending ? `${name}: ждёт ответа` : name}
    >
      {avatar ? <img src={avatar} alt="" className="av-img" /> : name.charAt(0).toUpperCase()}
    </span>
  )
}

export function MemberAvatar({ m, size }: { m: ListMember; size?: number }) {
  return <Person name={m.display_name} color={m.color} id={m.user_id} pending={m.status === 'pending'} size={size} avatar={m.avatar} />
}
