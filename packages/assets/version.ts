declare const __BUILD_ID__: string

export const buildId = typeof __BUILD_ID__ === 'string' ? __BUILD_ID__ : ''

export function versionedAsset(path: string): string {
  if (!buildId || !/^\/(environment\/|characters\/|plaza\/|viewmodel\/|dances\/|modes\.webp$)/.test(path)) return path
  const url = new URL(path, location.origin)
  url.searchParams.set('v', buildId)
  return url.pathname + url.search + url.hash
}
