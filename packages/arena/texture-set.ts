import type { Texture } from 'three'

declare const __MOBILE_TEXTURES__: Record<string, string>

export function halfTextures(quality: number) {
  return (
    quality === 1 ||
    (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0) ||
    (typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches)
  )
}

export function environmentUrl(file: string, half: boolean) {
  return '/environment/' + (half ? (__MOBILE_TEXTURES__[file] ?? file) : file)
}

// Estimate RGBA8 storage for the map-owned textures, including generated atlases.
// Count every mip level, except for textures like the baked lightmap with mipmaps off.
export function textureProfile(textures: Set<Texture>, half: boolean, radiance?: Texture | null) {
  let bytes = 0
  for (const texture of radiance ? [...textures, radiance] : textures) {
    let { width, height } = texture.image as { width: number; height: number }
    while (width && height) {
      bytes += width * height * 4
      if (!texture.generateMipmaps || (width === 1 && height === 1)) break
      width = Math.max(1, width >> 1)
      height = Math.max(1, height >> 1)
    }
  }
  return (half ? 'half' : 'full') + ' map ~' + (bytes / 1048576).toFixed(1) + ' MiB'
}
