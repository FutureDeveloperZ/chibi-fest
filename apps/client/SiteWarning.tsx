import { Monitor, RefreshCw } from 'lucide-react'
import { type ReactNode, useEffect, useId, useRef } from 'react'
import './features/touch/mobile-guard.css'

function WarningDialog({
  title,
  children,
  button,
  icon,
  action = () => location.reload(),
}: {
  title: string
  children: ReactNode
  button: string
  icon: ReactNode
  action?: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const helpId = useId()
  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])

  return (
    <dialog
      ref={dialog}
      className="mobile-guard site-warning"
      aria-labelledby={titleId}
      aria-describedby={helpId}
      onCancel={(event) => event.preventDefault()}
    >
      <div className="mobile-guard-card">
        <div className="guard-icon" aria-hidden="true">
          {icon}
        </div>
        <h2 id={titleId}>{title}</h2>
        <p id={helpId}>{children}</p>
        <button type="button" className="guard-cta" autoFocus onClick={action}>
          <RefreshCw aria-hidden="true" /> {button}
        </button>
      </div>
    </dialog>
  )
}

export function GraphicsUnavailable() {
  return (
    <WarningDialog title="WebGL 2 unavailable" button="Reload site" icon={<Monitor />}>
      Enable graphics acceleration in your browser settings, if available, and restart the browser. If it
      still fails, try an updated browser or a device that supports WebGL 2.
    </WarningDialog>
  )
}

export function UpdateWarning({ refresh }: { refresh: () => void }) {
  return (
    <WarningDialog title="Update available" button="Refresh site" icon={<RefreshCw />} action={refresh}>
      Refresh the site to update.
    </WarningDialog>
  )
}

export function UpdatedNotice({ dismiss }: { dismiss: () => void }) {
  return (
    <WarningDialog title="Game updated" button="Continue" icon={<RefreshCw />} action={dismiss}>
      You’re on the latest build.
    </WarningDialog>
  )
}

export function GraphicsAdvisory({ dismiss }: { dismiss: () => void }) {
  return (
    <aside className="mobile-guard-card graphics-advisory" aria-label="Limited graphics acceleration">
      <h2>Limited graphics acceleration</h2>
      <p>
        For smoother gameplay, enable graphics acceleration in your browser settings, if available, and
        restart the browser.
      </p>
      <button type="button" className="guard-cta" onClick={dismiss}>
        Continue
      </button>
    </aside>
  )
}
