declare const __BUILD_ID__: string

export const buildId = typeof __BUILD_ID__ === 'string' ? __BUILD_ID__ : ''

export function versionedAsset(path: string): string {
  if (!buildId || !/^\/(environment\/|characters\/|plaza\/|viewmodel\/|dances\/|raptures\/|survival\/|minigames\/|modes\.webp$)/.test(path)) return path
  const url = new URL(path, location.origin)
  url.searchParams.set('v', buildId)
  return url.pathname + url.search + url.hash
}

export async function readBuildVersion(signal?: AbortSignal): Promise<{ version: string; commit?: string } | undefined> {
  const response = await fetch('/version.json', { cache: 'no-store', signal })
  if (!response.ok) return
  const { version, commit } = await response.json()
  if (typeof version === 'string' && version) return { version, commit: typeof commit === 'string' ? commit : undefined }
}
