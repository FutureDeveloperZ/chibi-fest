import { ChevronLeft, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

export function MenuHeading({
  title,
  icon: Icon,
  close,
  children,
}: {
  title: string
  icon: LucideIcon
  close: () => void
  children?: ReactNode
}) {
  return (
    <div className="menu-heading">
      <button className="back" onClick={close} aria-label="Lobby">
        <ChevronLeft /> <span>Lobby</span>
      </button>
      <h1>
        <Icon />
        {title}
      </h1>
      {children}
    </div>
  )
}
