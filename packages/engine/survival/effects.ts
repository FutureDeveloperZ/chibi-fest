import * as T from 'three'
import { environmentUrl } from '../../arena/texture-set'

/** Columns in each flipbook of public/environment/survival-vfx.webp, in tools/survival/effects.sh order. */
const tiles = {
  violetSlash: 3,
  wisps: 4,
  redSlash: 5,
  smear: 1,
  bubble: 5,
  glass: 4,
  spikes: 6,
  arcs: 5,
  impact: 4,
  rings: 4,
  blueBlast: 6,
  volt: 5,
  embers: 4,
  fireBlast: 10,
  shock: 5,
  dust: 6,
} as const
export type Tile = keyof typeof tiles
const tileNames = Object.keys(tiles) as Tile[]
/** Shapes drawn by the shader without a texture. */
const shapes = { disc: 1, ring: 2, crescent: 3, warning: 4, lane: 5, field: 6 } as const
export type Shape = keyof typeof shapes
export interface Quad {
  x: number
  y: number
  z: number
  w: number
  h?: number
  /** Heading for flat quads, roll for billboards. */
  angle?: number
  flat?: boolean
  tile?: Tile
  frame?: number
  shape?: Shape
  /** Animation progress for shader shapes. */
  t?: number
  color?: number
  alpha?: number
  /** One adds light, zero covers what is behind. */
  add?: number
}
interface Particle extends Quad {
  vx: number
  vy: number
  vz: number
  age: number
  life: number
  from: number
  to: number
  grow: number
  spin: number
}
export type ParticleOptions = Quad & Partial<Omit<Particle, keyof Quad>> & { life: number }

const capacity = 1500
const maxParticles = 420
const vertex = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
attribute vec4 place;
attribute vec4 size;
attribute vec4 rect;
attribute vec4 tint;
attribute float add;
varying vec2 vAt;
varying vec2 vQuad;
varying vec4 vTint;
varying float vAdd;
varying float vShape;
varying float vT;
void main() {
  vec2 q = position.xy * size.xy;
  float s = sin(place.w), c = cos(place.w);
  vec4 mvPosition;
  if (size.z > 0.5) {
    // Flat quads run along their heading and lie on the street.
    vec3 p = place.xyz + vec3(s, 0.0, c) * q.x + vec3(c, 0.0, -s) * q.y;
    mvPosition = viewMatrix * vec4(p, 1.0);
  } else {
    mvPosition = viewMatrix * vec4(place.xyz, 1.0);
    mvPosition.xy += vec2(q.x * c - q.y * s, q.x * s + q.y * c);
  }
  vAt = rect.xy + vec2(position.x + 0.5, 0.5 - position.y) * rect.zw;
  vQuad = position.xy * 2.0;
  vTint = tint;
  vAdd = add;
  vShape = size.w;
  vT = rect.x;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`
const fragment = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
uniform sampler2D atlas;
varying vec2 vAt;
varying vec2 vQuad;
varying vec4 vTint;
varying float vAdd;
varying float vShape;
varying float vT;
void main() {
  // Sample before branching so mip selection stays defined.
  vec4 sampled = texture2D(atlas, vAt);
  vec4 color = vTint;
  float r = length(vQuad);
  if (vShape < 0.5) color *= sampled;
  else if (vShape < 1.5) color.a *= smoothstep(1.0, 0.25, r);
  else if (vShape < 2.5) color.a *= smoothstep(0.1, 0.0, abs(r - 0.88)) + 0.12 * step(r, 0.88);
  else if (vShape < 3.5) {
    // A blade edge sweeps from one side to the other and thins behind the tip.
    float a = atan(vQuad.y, vQuad.x);
    float head = mix(-1.45, 1.6, min(1.0, vT * 1.9));
    float behind = head - a;
    float tail = smoothstep(2.6, 0.0, behind) * step(0.0, behind) * step(abs(a), 1.5);
    float inner = mix(0.92, 0.5, tail);
    float band = smoothstep(1.0, 0.95, r) * smoothstep(inner - 0.12, 0.93, r);
    float edge = smoothstep(0.08, 0.0, abs(r - 0.93));
    color.rgb = mix(color.rgb, vec3(1.0), edge * 0.8);
    color.a *= (band * 0.85 + edge * 0.6) * tail * (1.0 - smoothstep(0.55, 1.0, vT));
  } else if (vShape < 4.5) {
    float edge = smoothstep(0.05, 0.0, abs(r - 0.96));
    color.a *= (edge + 0.2 * step(r, 0.96) + 0.34 * step(r, vT * 0.96)) * step(r, 1.0);
  } else if (vShape < 5.5) {
    float edge = max(smoothstep(0.86, 0.96, abs(vQuad.y)), smoothstep(0.985, 1.0, abs(vQuad.x)));
    float along = vQuad.x * 0.5 + 0.5;
    color.a *= edge * 0.9 + 0.18 + 0.32 * step(along, vT);
  } else {
    float a = atan(vQuad.y, vQuad.x);
    float ripple = 0.5 + 0.5 * sin(r * 16.0 - vT * 5.0);
    float edge = smoothstep(0.045, 0.0, abs(r - 0.95)) * (0.6 + 0.4 * sin(a * 8.0 + vT * 2.0));
    color.a *= (edge + (0.1 + ripple * 0.12) * r * r) * step(r, 1.0);
  }
  if (color.a < 0.004) discard;
  #ifdef USE_FOG
    float fogFactor = smoothstep(fogNear, fogFar, vFogDepth);
    color.rgb = mix(color.rgb, fogColor, fogFactor * (1.0 - vAdd));
    color.a *= 1.0 - fogFactor * vAdd;
  #endif
  gl_FragColor = vec4(color.rgb, 1.0);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * color.a, color.a * (1.0 - vAdd));
}`

/** Every sprite, telegraph, shadow and projectile in the mode shares one instanced draw. */
export function createEffects(scene: T.Scene, half: boolean) {
  const geometry = new T.InstancedBufferGeometry()
  geometry.setAttribute(
    'position',
    new T.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3),
  )
  geometry.setIndex([0, 1, 2, 0, 2, 3])
  function attribute(name: string, size: number) {
    const a = new T.InstancedBufferAttribute(new Float32Array(capacity * size), size)
    a.setUsage(T.DynamicDrawUsage)
    geometry.setAttribute(name, a)
    return a
  }
  const place = attribute('place', 4),
    size = attribute('size', 4),
    rect = attribute('rect', 4),
    tint = attribute('tint', 4),
    add = attribute('add', 1)
  const material = new T.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, { atlas: { value: null } }]),
    fog: true,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
    blendSrcAlpha: T.OneFactor,
    blendDstAlpha: T.OneMinusSrcAlphaFactor,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -6,
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = 5
  scene.add(mesh)
  let atlas: T.Texture | undefined
  let disposed = false
  const ready = new T.TextureLoader()
    .loadAsync(environmentUrl('survival-vfx.webp', half))
    .then((texture) => {
      texture.flipY = false
      texture.colorSpace = T.SRGBColorSpace
      atlas = texture
      if (disposed) texture.dispose()
      else material.uniforms.atlas.value = texture
    })
  const particles: Particle[] = []
  const color = new T.Color()
  let count = 0
  function draw(q: Quad) {
    if (count >= capacity) return
    const i = count++
    place.setXYZW(i, q.x, q.y, q.z, q.angle ?? 0)
    size.setXYZW(i, q.w, q.h ?? q.w, q.flat ? 1 : 0, q.shape ? shapes[q.shape] : 0)
    if (q.shape) rect.setXYZW(i, q.t ?? 0, 0, 0, 0)
    else {
      const name = q.tile ?? 'glass'
      const tile = tileNames.indexOf(name),
        columns = tiles[name],
        frame = Math.floor(q.frame ?? 0),
        step = 0.25 / columns
      // Keep bilinear samples inside the cell.
      const inset = 0.5 / 2048
      rect.setXYZW(
        i,
        (tile % 4) * 0.25 + (frame % columns) * step + inset,
        Math.floor(tile / 4) * 0.25 + Math.floor(frame / columns) * step + inset,
        step - inset * 2,
        step - inset * 2,
      )
    }
    color.setHex(q.color ?? 0xffffff)
    tint.setXYZW(i, color.r, color.g, color.b, q.alpha ?? 1)
    add.setX(i, q.add ?? 1)
  }
  return {
    ready,
    draw,
    get texture() {
      return atlas
    },
    /** Crowded frames drop the newest sparks rather than cut off explosions mid-flight. */
    spawn(o: ParticleOptions) {
      if (particles.length >= maxParticles) return
      const from = o.from ?? o.frame ?? 0
      particles.push({
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        grow: 0,
        spin: 0,
        ...o,
        from,
        to: o.to ?? from,
      })
    },
    get particles() {
      return particles.length
    },
    begin() {
      count = 0
    },
    end(dt: number) {
      let live = 0
      for (const p of particles) {
        p.age += dt
        if (p.age >= p.life) continue
        particles[live++] = p
        const t = p.age / p.life
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.z += p.vz * dt
        const scale = 1 + p.grow * (1 - (1 - t) ** 2)
        const animated = p.to > p.from
        draw({
          ...p,
          w: p.w * scale,
          h: (p.h ?? p.w) * scale,
          angle: (p.angle ?? 0) + p.spin * p.age,
          frame: Math.min(p.to, p.from + Math.floor(t * (p.to - p.from + 1))),
          t: p.shape ? t : undefined,
          alpha: (p.alpha ?? 1) * (animated || p.shape ? Math.min(1, (1 - t) * 4) : 1 - t * t),
        })
      }
      particles.length = live
      geometry.instanceCount = count
      mesh.visible = count > 0
      for (const a of [place, size, rect, tint, add]) {
        a.clearUpdateRanges()
        a.addUpdateRange(0, count * a.itemSize)
        a.needsUpdate = true
      }
    },
    dispose() {
      disposed = true
      mesh.removeFromParent()
      geometry.dispose()
      material.dispose()
      atlas?.dispose()
    },
  }
}
export type Effects = ReturnType<typeof createEffects>
