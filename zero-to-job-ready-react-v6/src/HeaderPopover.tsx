import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react'

type HeaderPopoverProps = {
  /** Accessible name for the trigger and the panel. */
  label: string
  icon: ReactNode
  /** Show the small accent dot on the trigger (notifications). */
  badge?: boolean
  triggerClassName?: string
  panelClassName?: string
  role?: 'dialog' | 'menu'
  /** On very narrow screens the panel becomes a compact sheet above the bottom navigation. */
  sheetOnMobile?: boolean
  /** Controlled open state. Leave undefined for an uncontrolled popover. */
  open?: boolean
  onOpenChange?: (open: boolean) => void
  children: (close: () => void) => ReactNode
}

/**
 * A small anchored popover used by the global header. It stays attached to its trigger,
 * closes on outside press or Escape, returns focus to the trigger, and animates with a
 * subtle opacity/scale/translate transition from the top-right origin.
 */
export default function HeaderPopover({
  label,
  icon,
  badge = false,
  triggerClassName = '',
  panelClassName = '',
  role = 'dialog',
  sheetOnMobile = false,
  open: controlledOpen,
  onOpenChange,
  children,
}: HeaderPopoverProps) {
  const [internalOpen, setInternalOpen] = useState(false)
  const open = controlledOpen ?? internalOpen
  const setOpen = useCallback(
    (next: boolean) => {
      if (controlledOpen === undefined) setInternalOpen(next)
      onOpenChange?.(next)
    },
    [controlledOpen, onOpenChange],
  )
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const panelId = useId()

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null
      if (!target) return
      if (rootRef.current?.contains(target) || panelRef.current?.contains(target)) return
      setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      setOpen(false)
      triggerRef.current?.focus()
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open, setOpen])

  useEffect(() => {
    if (!open || role !== 'menu') return
    const frame = window.requestAnimationFrame(() => {
      panelRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
    })
    return () => window.cancelAnimationFrame(frame)
  }, [open, role])

  const onPanelKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (role !== 'menu') return
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
    const items = Array.from(
      panelRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled])') ?? [],
    )
    if (!items.length) return
    event.preventDefault()
    const active = document.activeElement as HTMLElement | null
    const index = active ? items.indexOf(active) : -1
    let next = 0
    if (event.key === 'ArrowDown') next = index < 0 ? 0 : (index + 1) % items.length
    else if (event.key === 'ArrowUp') next = index < 0 ? items.length - 1 : (index - 1 + items.length) % items.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = items.length - 1
    items[next]?.focus()
  }

  return (
    <div className={`header-popover ${open ? 'is-open' : ''} ${sheetOnMobile ? 'header-popover-sheet-host' : ''}`} ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        className={`header-popover-trigger ${triggerClassName}`}
        aria-label={label}
        aria-haspopup={role === 'menu' ? 'menu' : 'dialog'}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(!open)}
      >
        {icon}
        {badge && <i className="notification-dot" aria-hidden="true" />}
      </button>
      <div
        ref={panelRef}
        id={panelId}
        role={role}
        aria-label={label}
        aria-hidden={!open}
        tabIndex={-1}
        onKeyDown={onPanelKeyDown}
        className={`header-popover-panel ${panelClassName} ${sheetOnMobile ? 'header-popover-sheet' : ''}`}
      >
        {children(() => setOpen(false))}
      </div>
    </div>
  )
}
