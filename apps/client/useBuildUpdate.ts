import { useEffect, useState } from 'react'
import { buildId, readBuildVersion } from '../../packages/assets/version'

const seenKey = 'festival:seen-build'
const refreshKey = 'festival:refresh-build'

function read(scope: 'localStorage' | 'sessionStorage', key: string) {
  try {
    return window[scope].getItem(key)
  } catch {
    return null
  }
}

function remember(scope: 'localStorage' | 'sessionStorage', key: string, value: string) {
  try {
    window[scope].setItem(key, value)
  } catch {
    /* Storage may be disabled. */
  }
}

// Snapshot the previous installation before worker registration can reclaim its shell.
const inheritedShell =
  buildId && !read('localStorage', seenKey) && navigator.serviceWorker?.controller
    ? window.caches?.keys().then(
        (names) =>
          names.some((name) => name.startsWith('fest-shell-') && name !== 'fest-shell-' + buildId),
        () => false,
      )
    : undefined

export function useBuildUpdate() {
  const [available, setAvailable] = useState<string>()
  const [applied, setApplied] = useState(false)

  function dismiss() {
    remember('localStorage', seenKey, buildId)
    setApplied(false)
  }

  function refresh() {
    if (available) remember('sessionStorage', refreshKey, available)
    location.reload()
  }

  useEffect(() => {
    if (!buildId) return
    let request: AbortController | undefined
    let disposed = false
    const workers = navigator.serviceWorker

    async function checkInstallation() {
      const seen = read('localStorage', seenKey)
      const requested = read('sessionStorage', refreshKey)
      const priorShell = !seen && (await inheritedShell)
      const navigation = performance.getEntriesByType('navigation')[0] as
        | PerformanceNavigationTiming
        | undefined
      if (disposed) return
      if (
        requested !== buildId &&
        navigation?.type !== 'reload' &&
        (priorShell || (seen && seen !== buildId))
      )
        setApplied(true)
      else remember('localStorage', seenKey, buildId)
      if (requested === buildId) remember('sessionStorage', refreshKey, '')
    }

    async function check() {
      request?.abort()
      const current = new AbortController()
      request = current
      try {
        const info = await readBuildVersion(current.signal)
        if (!current.signal.aborted && info)
          setAvailable(info.version === buildId ? undefined : info.version)
      } catch {
        // Offline and interrupted checks retry on focus or reconnect.
      }
    }

    function onVisible() {
      if (document.visibilityState === 'visible') void check()
    }

    void checkInstallation()
    void check()
    document.addEventListener('visibilitychange', onVisible)
    for (const event of ['pageshow', 'focus', 'online']) window.addEventListener(event, onVisible)
    workers?.addEventListener('controllerchange', onVisible)
    const interval = window.setInterval(onVisible, 60_000)
    return () => {
      disposed = true
      request?.abort()
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisible)
      for (const event of ['pageshow', 'focus', 'online']) window.removeEventListener(event, onVisible)
      workers?.removeEventListener('controllerchange', onVisible)
    }
  }, [])

  return { available, applied, dismiss, refresh }
}
