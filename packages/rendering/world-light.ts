import * as T from 'three'
import type { graphicsPreset } from '../progression'
import irradiance from './irradiance.json' with { type: 'json' }

type Settings = ReturnType<typeof graphicsPreset>

// Keep the painted dusk disc, direct light, shadow camera and panorama in one frame.
export const sunsetDirection = new T.Vector3(-0.62, 0.32, -0.78).normalize()

export function worldUniforms(outdoor: boolean, sun?: T.DirectionalLight) {
  const direction = outdoor ? sunsetDirection.clone() : new T.Vector3(-0.45, 1, -0.36).normalize()
  // The brightest pixel of the original Industrial Sunset panorama is at u = 0.601.
  const yaw = outdoor ? 0.101 * Math.PI * 2 - Math.atan2(direction.z, direction.x) : 0
  const coefficients = outdoor ? irradiance.sky : irradiance.room
  return {
    keyDirection: { value: direction },
    keyStrength: { value: 1 },
    keyMatrix: { value: sun?.shadow.matrix ?? new T.Matrix4() },
    keyTexel: { value: 0 },
    keyDepth: {
      // The renderer creates the depth attachment immediately before the first color draw.
      get value() {
        return sun?.shadow.map?.depthTexture ?? null
      },
    },
    keyShadows: {
      get value() {
        return sun?.castShadow && sun.shadow.map?.depthTexture ? 1 : 0
      },
    },
    skyRotation: { value: new T.Vector2(Math.cos(yaw), Math.sin(yaw)) },
    radianceMap: { value: null as T.Texture | null },
    diffuseSH: { value: coefficients.map((v) => new T.Vector3().fromArray(v)) },
    imageLighting: { value: 0 },
    glossyReflections: { value: 0 },
    surfaceDetail: { value: 1 },
    worldFog: { value: 1 },
  }
}
export type WorldUniforms = ReturnType<typeof worldUniforms>

/** One shadow map for the field. Indoor architecture keeps its bake and receives actor shadows. */
export class WorldLighting {
  readonly sun: T.DirectionalLight
  readonly uniforms: WorldUniforms
  private readonly fill = new T.HemisphereLight(0xbad9ff, 0x394675, 1.4)
  private readonly rim = new T.DirectionalLight(0xffb282, 1.3)
  private readonly originalFog: T.Scene['fog']
  private fog: T.Scene['fog']
  private disposed = false

  constructor(
    private scene: T.Scene,
    private outdoor: boolean,
    settings: Settings,
  ) {
    this.originalFog = this.fog = scene.fog
    const sun = (this.sun = new T.DirectionalLight(outdoor ? 0xffce8a : 0xabcaff))
    this.uniforms = worldUniforms(outdoor, sun)
    this.rim.position.set(6, 4, 8)
    this.scene.add(sun, sun.target, this.fill, this.rim)
    const camera = sun.shadow.camera
    camera.left = -(camera.right = outdoor ? 28 : 16)
    camera.bottom = -(camera.top = outdoor ? 15 : 16)
    camera.far = outdoor ? 90 : 60
    camera.updateProjectionMatrix()
    sun.shadow.bias = -0.00025
    sun.shadow.normalBias = 0.022
    sun.shadow.radius = 1.45
    this.setGraphics(settings)
    this.follow({ x: 0, y: 1.42, z: 0 })
  }

  async prepare(load: () => Promise<T.Texture>) {
    const texture = await load()
    if (this.disposed) {
      texture.dispose()
      return
    }
    // Log radiance bytes are data, not display RGB. Keep the equirectangular seam continuous.
    texture.flipY = false
    texture.wrapS = T.RepeatWrapping
    this.uniforms.radianceMap.value = texture
  }

  setGraphics(settings: Settings) {
    const u = this.uniforms
    this.fog = this.scene.fog ?? this.fog
    this.scene.fog = settings.fog ? this.fog : null
    u.worldFog.value = +settings.fog
    u.keyStrength.value = +settings.sunlight
    u.glossyReflections.value = +settings.reflections
    u.imageLighting.value = +settings.hdri
    u.surfaceDetail.value = +settings.materials
    const { sun } = this
    sun.intensity = (this.outdoor ? 2.1 : 1.05) * u.keyStrength.value
    sun.castShadow = settings.shadows
    const size =
      settings.quality < 2
        ? 512
        : (settings.quality >= 3 && this.outdoor) || settings.quality === 4
          ? 2048
          : 1024
    sun.shadow.mapSize.setScalar(size)
    u.keyTexel.value = 1 / size
    if (!sun.castShadow && sun.shadow.map) {
      sun.shadow.map.dispose()
      sun.shadow.map = null
    }
  }

  follow(eye: { x: number; y: number; z: number }) {
    if (this.outdoor) this.sun.target.position.set(0, 3, 0)
    else this.sun.target.position.set(eye.x, eye.y - 1.42, eye.z)
    this.sun.position
      .copy(this.sun.target.position)
      .addScaledVector(this.uniforms.keyDirection.value, this.outdoor ? 44 : 26)
  }

  dispose() {
    this.disposed = true
    const radiance = this.uniforms.radianceMap
    radiance.value?.dispose()
    radiance.value = null
    this.scene.remove(this.sun, this.sun.target, this.rim, this.fill)
    this.sun.dispose()
    this.fill.dispose()
    this.rim.dispose()
    this.scene.fog = this.originalFog
  }
}
