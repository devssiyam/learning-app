import { useState, type ReactNode } from 'react'
import { Button } from './button'

type Props = {
  children: ReactNode
  pendingLabel: string
  className: string
  onAction: () => Promise<void>
  onActionError: () => void
}
export function ActionButton({children, pendingLabel, className, onAction, onActionError}: Props) {
  const [busy,setBusy] = useState(false)
  return <Button className={className} disabled={busy} onClick={async () => {
    setBusy(true)
    try { await onAction() } catch { onActionError() } finally { setBusy(false) }
  }}>{busy ? pendingLabel : children}</Button>
}
