import type { ReactNode } from 'react'

const I = ({ children, className = 'ico' }: { children: ReactNode; className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    {children}
  </svg>
)

export const IconToday = () => (
  <I>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" />
  </I>
)
export const IconLists = () => (
  <I>
    <path d="M9 6h11M9 12h11M9 18h11" />
    <circle cx="4.5" cy="6" r="1" />
    <circle cx="4.5" cy="12" r="1" />
    <circle cx="4.5" cy="18" r="1" />
  </I>
)
export const IconCalendar = () => (
  <I>
    <rect x="3.5" y="5" width="17" height="15" rx="4" />
    <path d="M8 3v4M16 3v4M3.5 10h17" />
  </I>
)
export const IconGift = () => (
  <I>
    <rect x="3" y="8" width="18" height="4" rx="1.6" />
    <rect x="4.5" y="12" width="15" height="8.5" rx="2.2" />
    <path d="M12 8v12.5M12 8c-1-3-5-3.5-5-1.5S10 8 12 8Zm0 0c1-3 5-3.5 5-1.5S14 8 12 8Z" />
  </I>
)
export const IconLock = () => (
  <I>
    <rect x="4.5" y="10.5" width="15" height="10" rx="3.5" />
    <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
  </I>
)
export const IconUsers = () => (
  <I>
    <circle cx="9" cy="8.5" r="3.5" />
    <path d="M3 20c.5-3.5 3-5 6-5s5.5 1.5 6 5M16 5.2a3.4 3.4 0 0 1 0 6.6M17.5 15.3c2 .5 3.2 2 3.5 4.7" />
  </I>
)
export const IconUser = () => (
  <I>
    <circle cx="12" cy="8.5" r="3.6" />
    <path d="M5 20c.6-3.8 3.4-5.6 7-5.6s6.4 1.8 7 5.6" />
  </I>
)
export const IconMoon = () => (
  <I className="ico moon">
    <path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z" />
  </I>
)
export const IconSun = () => (
  <I className="ico sun">
    <circle cx="12" cy="12" r="4" />
    <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" />
  </I>
)
export const IconPlus = () => (
  <I>
    <path d="M12 5v14M5 12h14" />
  </I>
)
export const IconBack = () => (
  <I>
    <path d="m14 6-6 6 6 6" />
  </I>
)
export const IconShare = () => (
  <I>
    <circle cx="6" cy="12" r="2.6" />
    <circle cx="17.5" cy="6" r="2.6" />
    <circle cx="17.5" cy="18" r="2.6" />
    <path d="m8.3 10.8 7-3.6M8.3 13.2l7 3.6" />
  </I>
)
export const IconChevron = () => (
  <I>
    <path d="m7 10 5 5 5-5" />
  </I>
)

export const IconLink = () => (
  <I>
    <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
  </I>
)
export const IconEye = () => (
  <I>
    <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
    <circle cx="12" cy="12" r="3" />
  </I>
)
export const IconImage = () => (
  <I>
    <rect x="4" y="5" width="16" height="14" rx="3.5" />
    <circle cx="9" cy="10" r="1.6" />
    <path d="m5 17 5-4.5 3.5 3 2.5-2L19 16" />
  </I>
)
export const IconCheck = () => (
  <I>
    <path d="m4 12.5 5 5L20 6.5" />
  </I>
)
export const IconCross = () => (
  <I>
    <path d="M6 6l12 12M18 6 6 18" />
  </I>
)

export const IconFile = () => (
  <I>
    <path d="M7 3.5h7l4 4V20a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1Z" />
    <path d="M14 3.5V8h4" />
  </I>
)
export const IconClock = () => (
  <I>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </I>
)
export const IconDownload = () => (
  <I>
    <path d="M12 4v11M7.5 11 12 15.5 16.5 11M5 20h14" />
  </I>
)

export const IconNote = () => (
  <I>
    <path d="M6 4h12a1 1 0 0 1 1 1v9.5L14.5 20H6a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z" />
    <path d="M14 20v-4.5a1 1 0 0 1 1-1h4.5M8.5 9h7M8.5 12.5h4" />
  </I>
)

export const IconRepeat = () => (
  <I>
    <path d="M17 3l3 3-3 3M4 11V9.5A3.5 3.5 0 0 1 7.5 6H20M7 21l-3-3 3-3M20 13v1.5a3.5 3.5 0 0 1-3.5 3.5H4" />
  </I>
)

export const IconEdit = () => (
  <I>
    <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z" />
    <path d="m13.5 6.5 4 4" />
  </I>
)
export const IconTarget = () => (
  <I>
    <circle cx="12" cy="12" r="8" />
    <circle cx="12" cy="12" r="2.4" />
  </I>
)
export const IconForward = () => (
  <I>
    <path d="m10 6 6 6-6 6" />
  </I>
)
export const IconTrash = () => (
  <I>
    <path d="M4 7h16M9 7V4.8c0-.4.4-.8.8-.8h4.4c.4 0 .8.4.8.8V7M6.5 7l.9 12.2c.1.9.8 1.8 1.8 1.8h5.6c1 0 1.7-.9 1.8-1.8L17.5 7" />
  </I>
)
export const IconArchive = () => (
  <I>
    <rect x="3" y="4" width="18" height="4" rx="1" />
    <path d="M5 8v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8M10 12h4" />
  </I>
)
export const IconRestore = () => (
  <I>
    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
    <path d="M3 3v5h5" />
  </I>
)
