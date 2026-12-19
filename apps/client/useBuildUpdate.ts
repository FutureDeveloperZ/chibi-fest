import { useEffect, useState } from 'react'
import { buildId } from '../../packages/assets/version'

export function useBuildUpdate() {
  const [available, setAvailable] = useState(false)
  useEffect(() => {
    if (!buildId) return
    let request: AbortController | undefined

    async function check() {
      request?.abort()
      const current = new AbortController()
      request = current
      try {
        const response = await fetch('./version.json', { cache: 'no-store', signal: current.signal })
        if (!response.ok) return
        const { version } = await response.json()
        if (!current.signal.aborted && typeof version === 'string' && version) {
          setAvailable(version !== buildId)
        }
      } catch {
        // Offline and interrupted checks retry when the tab becomes visible.
      }
    }

    function onVisible() {
      if (document.visibilityState === 'visible') void check()
    }

    void check()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('pageshow', onVisible)
    return () => {
      request?.abort()
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('pageshow', onVisible)
    }
  }, [])
  return available
}
