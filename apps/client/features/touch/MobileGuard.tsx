import { Maximize2, Smartphone } from 'lucide-react'
import { useEffect, useState } from 'react'
import './mobile-guard.css'

type FullscreenDoc = Document & {
  webkitFullscreenElement?: Element | null
  webkitFullscreenEnabled?: boolean
}
type FullscreenEl = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void
}
type LockableOrientation = ScreenOrientation & {
  lock?: (orientation: string) => Promise<void>
}

export function isFullscreenActive() {
  const d = document as FullscreenDoc
  return Boolean(
    d.fullscreenElement ||
      d.webkitFullscreenElement ||
      matchMedia('(display-mode: fullscreen)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone,
  )
}

export function isFullscreenSupported() {
  const el = document.documentElement as FullscreenEl
  const d = document as FullscreenDoc
  const enabled = d.fullscreenEnabled ?? d.webkitFullscreenEnabled
  return (
    (typeof el.requestFullscreen === 'function' || typeof el.webkitRequestFullscreen === 'function') &&
    enabled !== false
  )
}

export async function enterMobileFullscreen(): Promise<boolean> {
  const el = document.documentElement as FullscreenEl
  let ok = isFullscreenActive()
  if (!ok) {
    try {
      if (el.requestFullscreen) {
        await el.requestFullscreen({ navigationUI: 'hide' }).catch(() => el.requestFullscreen())
      } else if (el.webkitRequestFullscreen) {
        await el.webkitRequestFullscreen()
      }
      ok = isFullscreenActive()
    } catch {
      ok = false
    }
  }
  try {
    const o = screen.orientation as LockableOrientation | undefined
    await o?.lock?.('landscape')
  } catch {}
  return ok
}

type Props = {
  onBlocked?: (blocked: boolean) => void
}

export function MobileGuard({ onBlocked }: Props) {
  const [coarse, setCoarse] = useState(() => matchMedia('(pointer: coarse)').matches)
  const [portrait, setPortrait] = useState(() => window.innerHeight > window.innerWidth)
  const [fullscreen, setFullscreen] = useState(() => isFullscreenActive())
  const [unsupported, setUnsupported] = useState(() => !isFullscreenSupported())
  const [attempting, setAttempting] = useState(false)

  useEffect(() => {
    const mq = matchMedia('(pointer: coarse)')
    const sync = () => {
      setCoarse(mq.matches)
      setPortrait(window.innerHeight > window.innerWidth)
      setFullscreen(isFullscreenActive())
    }
    sync()
    mq.addEventListener?.('change', sync)
    window.addEventListener('resize', sync)
    window.addEventListener('orientationchange', sync)
    document.addEventListener('fullscreenchange', sync)
    document.addEventListener('webkitfullscreenchange', sync)
    screen.orientation?.addEventListener?.('change', sync)
    return () => {
      mq.removeEventListener?.('change', sync)
      window.removeEventListener('resize', sync)
      window.removeEventListener('orientationchange', sync)
      document.removeEventListener('fullscreenchange', sync)
      document.removeEventListener('webkitfullscreenchange', sync)
      screen.orientation?.removeEventListener?.('change', sync)
    }
  }, [])

  const needsRotate = coarse && portrait
  const needsFullscreen = coarse && !portrait && !fullscreen && !unsupported
  const blocked = needsRotate || needsFullscreen

  useEffect(() => {
    onBlocked?.(blocked)
  }, [blocked, onBlocked])

  if (!blocked) return null

  async function activate() {
    if (attempting) return
    setAttempting(true)
    const ok = await enterMobileFullscreen()
    setFullscreen(ok || isFullscreenActive())
    if (!ok && !isFullscreenActive()) setUnsupported(true)
    setAttempting(false)
  }

  return (
    <div className="mobile-guard" role="dialog" aria-modal="true" aria-labelledby="mobile-guard-title">
      <div className="mobile-guard-card">
        <div className={'guard-icon' + (needsRotate ? ' rotate' : '')} aria-hidden="true">
          {needsRotate ? <Smartphone /> : <Maximize2 />}
        </div>
        <h2 id="mobile-guard-title">{needsRotate ? 'Rotate to Landscape' : 'Fullscreen Required'}</h2>
        <p>
          {needsRotate
            ? 'Turn your phone sideways to play Chibi Fest in fullscreen landscape mode.'
            : 'Enter fullscreen landscape mode for unobstructed mobile controls.'}
        </p>
        {(!unsupported || !needsRotate) && (
          <button type="button" className="guard-cta" onClick={activate} disabled={attempting}>
            <Maximize2 /> {needsRotate ? 'Enter Fullscreen Landscape' : 'Enter Fullscreen'}
          </button>
        )}
      </div>
    </div>
  )
}
