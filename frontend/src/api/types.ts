import type { KikiConfig, KikiMotion } from '../kiki'
import type { BgConfig } from '../lib/background'
import type { Repeat } from '../lib/repeat'

export type SpaceColor = 'lilac' | 'mint' | 'peach' | 'sky' | 'butter' | 'rose'

export type DotMatrixMode = 'off' | 'low' | 'high'

export interface Prefs {
  kiki?: Partial<KikiConfig>
  theme?: 'light' | 'dark'
  motion?: KikiMotion
  follow?: boolean
  react?: boolean
  bg?: Partial<BgConfig>
  bg_anim?: boolean
  dotMatrix?: DotMatrixMode
}

export interface User {
  id: number
  email: string
  display_name: string
  prefs: Prefs
  date_joined: string
  /** Администратор системы: видит раздел «Пользователи». */
  is_admin: boolean
  avatar?: string | null
}

/** Человек из общего списка пользователей: с ним можно делиться. */
export interface Person {
  user_id: number
  display_name: string
  /** Почта в маске: различает тёзок. */
  email_hint: string
  color: string | null
  avatar?: string | null
}

export type InviteStatus = 'active' | 'accepted' | 'revoked' | 'expired'

export interface InvitePreview {
  status: InviteStatus
  inviter_name: string | null
  email_hint: string | null
  account_exists: boolean
}

export const SPACE_COLORS: { id: SpaceColor; name: string }[] = [
  { id: 'lilac', name: 'Сирень' },
  { id: 'mint', name: 'Мята' },
  { id: 'peach', name: 'Персик' },
  { id: 'sky', name: 'Небо' },
  { id: 'butter', name: 'Лимон' },
  { id: 'rose', name: 'Роза' },
]

export type SchedType = 'none' | 'date' | 'period'

/** Срок списка: дата или период. Даты в формате ГГГГ-ММ-ДД. */
export interface Sched {
  type: SchedType
  from: string | null
  to: string | null
}

export type ListRole = 'edit' | 'view'

export interface ListMember {
  user_id: number
  display_name: string
  role: ListRole
  status: 'ok' | 'pending'
  color: string | null
  avatar?: string | null
}

export type CoverLayout = 'hdr' | 'mark' | 'bg'
export type TileSize = '' | 'wide' | 'big'

/** Обложка плитки: готовая иллюстрация (preset) или своя картинка (url, отдаётся только участникам). */
export interface Cover {
  kind: 'preset' | 'upload'
  preset: string
  url: string | null
  layout: CoverLayout
  /** Точка, на которую смотрит рамка, и масштаб. */
  x: number
  y: number
  zoom: number
}

export interface TaskList {
  id: number
  name: string
  color: SpaceColor
  /** Значок (ключ из набора) или пустая строка. */
  icon: string
  /** Узор фоном плитки (ключ из lib/appearance) или пустая строка. */
  pattern: string
  /** Сила узора, 0.4–1.8. */
  pattern_level: number
  cover: Cover | null
  tile_size: TileSize
  owner_id: number
  sched: Sched
  /** Служебный личный список «Регулярные». */
  is_regular: boolean
  is_owner: boolean
  my_role: ListRole | null
  my_status: 'ok' | 'pending' | null
  /** Личный архив текущего участника. */
  archived?: boolean
  total: number
  done: number
  /** Сколько в списке повторяющихся задач: в total и done они не входят. */
  repeating: number
  members: ListMember[]
  created_at: string
}

export interface Task {
  id: number
  list_id: number
  title: string
  note: string
  done: boolean
  done_at: string | null
  assignee_id: number | null
  /** Срок задачи, а у повторяющейся день начала повтора. */
  date: string | null
  /** Правило повтора или null. У повторяющейся done и occurrence относятся к повтору «на день». */
  repeat: Repeat | null
  /** Какой повтор показан: сегодняшний, иначе ближайший, иначе последний. */
  occurrence: string | null
  created_at: string
}

export interface TodayGroup {
  list: { id: number; name: string; color: SpaceColor; icon: string; sched_type: SchedType; sched_to: string | null }
  tasks: Task[]
}

export interface TodayResponse {
  date: string
  groups: TodayGroup[]
}

export interface Calendar {
  id: number
  name: string
  color: SpaceColor
  /** Значок (ключ из набора) или пустая строка. */
  icon: string
  /** Узор фоном плитки (ключ из lib/appearance) или пустая строка. */
  pattern: string
  /** Сила узора, 0.4–1.8. */
  pattern_level: number
  cover: Cover | null
  tile_size: TileSize
  owner_id: number
  is_owner: boolean
  my_role: ListRole | null
  my_status: 'ok' | 'pending' | null
  /** Личная настройка: показывать ли события этого календаря на сетке. */
  visible: boolean
  members: ListMember[]
  created_at: string
}

export interface EventAttachment {
  file_id: number
  name: string
  size: number
  mime: string
  owner_id: number
  added_by_id: number | null
}

export interface GeoPlace {
  label: string
  lat: number
  lon: number
}

export interface CalEvent {
  id: number
  calendar_id: number
  title: string
  note: string
  starts_at: string
  ends_at: string
  all_day: boolean
  /** Подпись места и, если оно выбрано из подсказок или на карте, координаты. */
  location: string
  lat: number | null
  lon: number | null
  mentions: { user_id: number; display_name: string }[]
  attachments: EventAttachment[]
  created_by_id: number | null
  created_by_name: string | null
}

/** Что попадает в строку «Сроки» над сеткой недели. */
export interface Deadlines {
  lists: { id: number; name: string; color: SpaceColor; icon: string; sched: Sched }[]
  tasks: { id: number; list_id: number; title: string; date: string; done: boolean; color: SpaceColor; icon: string; repeat?: boolean }[]
}

export interface ReminderPrefs {
  /** За сколько минут напомнить о событии, 0 это не напоминать. */
  event_lead: number
  digest_on: boolean
  /** «ЧЧ:ММ» по часовому поясу человека. */
  digest_time: string
  timezone: string
}

export interface PushDeviceInfo {
  id: number
  name: string
  created_at: string
  last_ok_at: string | null
}

export interface RemindersInfo {
  public_key: string
  prefs: ReminderPrefs
  devices: PushDeviceInfo[]
}

export interface WishLink {
  token: string
  expires_at: string | null
  has_password: boolean
  views: number
  last_view_at: string | null
}

export interface Wishlist {
  id: number
  name: string
  note: string
  color: SpaceColor
  /** Значок (ключ из набора) или пустая строка. */
  icon: string
  /** Узор фоном плитки (ключ из lib/appearance) или пустая строка. */
  pattern: string
  /** Сила узора, 0.4–1.8. */
  pattern_level: number
  cover: Cover | null
  tile_size: TileSize
  owner_id: number
  is_owner: boolean
  my_status: 'ok' | 'pending' | null
  total: number
  /** Сколько подарков ещё не выбрано. Автору не приходит: он не знает, что выбрано. */
  free: number | null
  members: ListMember[]
  /** Только у автора. */
  link: WishLink | null
  created_at: string
}

export interface WishReservation {
  by_me: boolean
  name: string
  via_link: boolean
}

export interface WishItem {
  id: number
  wishlist_id: number
  title: string
  price: string
  shop: string
  shop_url: string | null
  /** 1 просто нравится, 2 было бы здорово, 3 очень хочу */
  priority: 1 | 2 | 3
  image: string | null
  /** Владелец отметил, что подарок подарен. */
  given: boolean
  created_at: string
  /** Нет у автора: он не видит выбор. */
  reserved?: WishReservation | null
}

export interface PublicWishItem {
  id: number
  title: string
  price: string
  shop: string
  shop_url: string | null
  priority: 1 | 2 | 3
  image: string | null
  taken: boolean
  given: boolean
}

export interface PublicWishlist {
  name: string
  note: string
  color: SpaceColor
  owner_name: string
  items: PublicWishItem[]
}

export interface VaultShare {
  zone_id: number
  zone_name: string
  color: SpaceColor
  /** Значок (ключ из набора) или пустая строка. */
  icon: string
  /** Пусто, если доступ постоянный. */
  expires_at: string | null
  expired: boolean
  /** Группа файла в этой зоне или null. */
  group_id: number | null
}

export interface VaultFile {
  id: number
  name: string
  size: number
  mime: string
  created_at: string
  /** Личная группа файла или null. */
  group_id: number | null
  shares: VaultShare[]
}

export interface VaultQuota {
  used: number
  limit: number
  max_file: number
}

export interface Zone {
  id: number
  name: string
  color: SpaceColor
  /** Значок (ключ из набора) или пустая строка. */
  icon: string
  /** Узор фоном плитки (ключ из lib/appearance) или пустая строка. */
  pattern: string
  /** Сила узора, 0.4–1.8. */
  pattern_level: number
  cover: Cover | null
  tile_size: TileSize
  owner_id: number
  is_owner: boolean
  my_status: 'ok' | 'pending' | null
  /** Сколько файлов сейчас доступно участникам. */
  files: number
  members: ListMember[]
  created_at: string
}

export interface ZoneFile {
  id: number
  name: string
  size: number
  mime: string
  created_at: string
  owner_id: number
  owner_name: string
  mine: boolean
  expires_at: string | null
  /** Группа зоны, в которой лежит файл, или null. */
  group_id: number | null
}

/** Группа файлов: личная («Мои файлы») или группа зоны. */
export interface FileGroup {
  id: number
  name: string
  color: SpaceColor
  icon: string
  /** Сколько файлов сейчас в группе. */
  count: number
}

export interface AdminUser {
  id: number
  email: string
  display_name: string
  is_admin: boolean
  is_active: boolean
  date_joined: string
  last_login: string | null
  files: number
  vault_bytes: number
  image_bytes: number
  total_bytes: number
}

export interface AdminUsers {
  users: AdminUser[]
  total_bytes: number
  quota_bytes: number
  disk: { total: number; used: number; free: number } | null
}

export interface AdminInvite {
  id: number
  token: string
  email: string
  status: InviteStatus
  invited_by_name: string | null
  created_at: string
  expires_at: string
  accepted_by_name: string | null
}

export interface ResetLink {
  token: string
  expires_at: string
  email: string
}

export type NoteView = 'active' | 'archive' | 'trash'

export interface NoteCounts {
  active: number
  archive: number
  trash: number
}

export interface Note {
  id: number
  owner_id: number
  is_owner: boolean
  my_role: ListRole | null
  my_status: 'ok' | 'pending' | null
  title: string
  body: string
  color: SpaceColor
  cover_preset?: string
  cover_layout?: 'hdr' | 'bg'
  tags: string[]
  members: ListMember[]
  archived: boolean
  trashed_at: string | null
  share_token?: string | null
  updated_at: string
  updated_by_name: string | null
  created_at: string
}

export interface NotesResponse {
  notes: Note[]
  /** Теги всех моих заметок в текущей вкладке (не зависят от поиска). */
  tags: { name: string; count: number }[]
  counts?: NoteCounts
  trash_days?: number
}

/** Человек из личного списка дней рождения. Без year известны только число и месяц. */
export interface Birthday {
  id: number
  name: string
  month: number
  day: number
  year: number | null
  note: string
}
