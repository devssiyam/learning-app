import { useState, type ReactNode } from 'react'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
} from './components/ui/dropdown-menu'
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from './components/ui/popover'
import { Button } from './components/ui/button'

type Props = {
  label: string
  icon: ReactNode
  badge?: boolean
  triggerClassName: string
  panelClassName: string
  role: 'dialog' | 'menu'
  open?: boolean
  onOpenChange?: (open: boolean) => void
  children: (close: () => void) => ReactNode
}

export default function HeaderPopover({
  label,
  icon,
  badge,
  triggerClassName,
  panelClassName,
  role,
  open,
  onOpenChange,
  children,
}: Props) {
  const [localOpen, setLocalOpen] = useState(false)
  const setOpen = onOpenChange ?? setLocalOpen
  const state = { open: open ?? localOpen, onOpenChange: setOpen }
  const trigger = (
    <Button
      variant="ghost"
      size="icon"
      className={triggerClassName}
      aria-label={label}
    >
      {icon}
      {badge && <i className="notification-dot" aria-hidden />}
    </Button>
  )
  const panel = {
    className: `header-panel ${panelClassName}`,
    'aria-label': label,
    align: 'end' as const,
    collisionPadding: 12,
    sideOffset: 10,
    children: children(() => setOpen(false)),
  }
  return role === 'menu' ? (
    <DropdownMenu {...state}>
      <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      <DropdownMenuContent {...panel} />
    </DropdownMenu>
  ) : (
    <Popover {...state}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent {...panel} />
    </Popover>
  )
}
