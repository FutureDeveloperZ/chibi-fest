import * as T from 'three'
import type { Profile } from '../progression'
import { surfaces } from '../rendering/impacts'
import type { GameEvent, Match } from '../simulation/types'

export type BurstKind = 'default' | 'wall' | 'body' | 'head' | 'death' | 'blast' | 'trail' | 'cut'

interface ParticleBurst {
  x: number
  y: number
  z: number
  born: number
  color: number
  kind: BurstKind
  /** Unit axis: outward from the surface for walls, along the bullet for hits. */
  dirX: number
  dirY: number
  dirZ: number
  /** Metal and glass throw sparks; wood, cloth and plaster mostly shed dust. */
  hard: boolean
  seed: number
}

/** Sprites in the shared atlas, left to right. */
const cell = { puff: 0, glow: 1, chip: 2, ring: 3 }
const side = 64
const capacity = 320
/** Per instance: center + size, stretch axis + spin, color + alpha, cell + additive. */
const stride = 14
const gravity = 9.8
const lifetimes: Record<BurstKind, number> = {
  default: 0.5,
  wall: 0.85,
  body: 0.4,
  head: 0.4,
  death: 0.6,
  blast: 1.25,
  trail: 0.55,
  cut: 0.7,
}

/** Stable pseudo-random value in 0..1, so every frame redraws the same particles. */
function hash(n: number) {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return v - Math.floor(v)
}

function noise(x: number, y: number) {
  const X = Math.floor(x),
    Y = Math.floor(y)
  const u = T.MathUtils.smoothstep(x - X, 0, 1),
    v = T.MathUtils.smoothstep(y - Y, 0, 1)
  const at = (i: number, j: number) => hash((X + i) * 13.7 + (Y + j) * 71.3)
  return T.MathUtils.lerp(
    T.MathUtils.lerp(at(0, 0), at(1, 0), u),
    T.MathUtils.lerp(at(0, 1), at(1, 1), u),
    v,
  )
}

/** Soft smoke, round glow, stone chip and shock ring. Red holds shade, alpha holds coverage. */
function atlas() {
  const width = side * 4
  const pixels = new Uint8Array(width * side * 4)
  for (let y = 0; y < side; y++)
    for (let i = 0; i < width; i++) {
      const u = (((i % side) + 0.5) / side) * 2 - 1,
        v = ((y + 0.5) / side) * 2 - 1
      const r = Math.hypot(u, v)
      const which = Math.floor(i / side)
      let shade = 1,
        alpha = 0
      if (which === cell.puff) {
        const cloud =
          noise(u * 2.2 + 9, v * 2.2 + 9) * 0.55 +
          noise(u * 4.6 + 30, v * 4.6 + 30) * 0.3 +
          noise(u * 9 + 60, v * 9 + 60) * 0.15
        const edge = T.MathUtils.clamp(1 - r, 0, 1)
        alpha = T.MathUtils.smoothstep(edge * (0.1 + 1.8 * cloud), 0.04, 0.8)
        shade = 0.72 + 0.28 * T.MathUtils.clamp(cloud + v * 0.35, 0, 1)
      } else if (which === cell.glow) {
        alpha = Math.max(0, Math.exp(-5.5 * r * r) - 0.0041)
      } else if (which === cell.chip) {
        const angle = Math.atan2(v, u)
        const rim = 0.62 + 0.14 * Math.sin(angle * 3 + 1) + 0.1 * Math.cos(angle * 5)
        alpha = T.MathUtils.clamp((rim - r) * 12, 0, 1)
        shade = u * 0.5 + v > 0.1 ? 1 : 0.52
      } else alpha = Math.exp(-(((r - 0.8) / 0.045) ** 2))
      if (r > 0.97) alpha = 0
      pixels.set([shade * 255, shade * 255, shade * 255, alpha * 255], (y * width + i) * 4)
    }
  const map = new T.DataTexture(pixels, width, side)
  map.magFilter = map.minFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}

const vertexShader = `
attribute vec4 center;
attribute vec4 axis;
attribute vec4 tint;
attribute vec2 look;
varying vec2 vUv;
varying vec4 vTint;
varying float vAdditive;
void main() {
  vec4 view = viewMatrix * vec4(center.xyz, 1.0);
  float depth = max(0.01, -view.z);
  float size = center.w;
  // Thin sparks never fall below roughly one phone pixel.
  if (look.x == 1.0) size = max(size, 0.0045 * depth / projectionMatrix[1][1]);
  vec2 along = (viewMatrix * vec4(axis.xyz, 0.0)).xy;
  float reach = length(along);
  vec2 up = reach > 0.0001 ? along / reach : vec2(sin(axis.w), cos(axis.w));
  view.xy += vec2(up.y, -up.x) * position.x * 2.0 * size + up * position.y * 2.0 * (size + reach);
  gl_Position = projectionMatrix * view;
  // Test depth slightly nearer than drawn so a billboard is never sliced by the wall it sits on.
  vec4 front = projectionMatrix * vec4(view.xy, min(view.z + size, -0.16), 1.0);
  gl_Position.z = front.z / front.w * gl_Position.w;
  vUv = vec2((uv.x + look.x) * 0.25, uv.y);
  vTint = tint;
  // Large soft sprites dissolve at the lens instead of covering the sightline.
  vTint.a *= smoothstep(0.3, 0.3 + 4.0 * size, depth);
  vAdditive = look.y;
}`
const fragmentShader = `
uniform sampler2D map;
varying vec2 vUv;
varying vec4 vTint;
varying float vAdditive;
void main() {
  vec4 texel = texture2D(map, vUv);
  float alpha = texel.a * vTint.a;
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(vTint.rgb * texel.r, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  // Premultiplied output lets smoke cover and sparks add light in the same draw.
  gl_FragColor = vec4(gl_FragColor.rgb * alpha, alpha * (1.0 - vAdditive));
}`

/** One instanced billboard draw shared by impacts, hits, blasts, dashes and rocket trails. */
export class FieldEffects {
  readonly mesh: T.Mesh<T.InstancedBufferGeometry, T.ShaderMaterial>
  private readonly map = atlas()
  private readonly data = new T.InstancedInterleavedBuffer(new Float32Array(capacity * stride), stride)
  private particles: ParticleBurst[] = []
  private readonly color = new T.Color()
  private count = 0
  private serial = 0
  private trailTick = -1

  constructor(scene: T.Scene) {
    const plane = new T.PlaneGeometry()
    const geometry = new T.InstancedBufferGeometry()
    geometry.setIndex(plane.index)
    geometry.setAttribute('position', plane.attributes.position)
    geometry.setAttribute('uv', plane.attributes.uv)
    this.data.setUsage(T.DynamicDrawUsage)
    geometry.setAttribute('center', new T.InterleavedBufferAttribute(this.data, 4, 0))
    geometry.setAttribute('axis', new T.InterleavedBufferAttribute(this.data, 4, 4))
    geometry.setAttribute('tint', new T.InterleavedBufferAttribute(this.data, 4, 8))
    geometry.setAttribute('look', new T.InterleavedBufferAttribute(this.data, 2, 12))
    geometry.instanceCount = 0
    this.mesh = new T.Mesh(
      geometry,
      new T.ShaderMaterial({
        uniforms: { map: { value: this.map } },
        vertexShader,
        fragmentShader,
        transparent: true,
        depthWrite: false,
        blending: T.CustomBlending,
        blendSrc: T.OneFactor,
        blendDst: T.OneMinusSrcAlphaFactor,
      }),
    )
    this.mesh.name = 'Field particles'
    this.mesh.frustumCulled = false
    this.mesh.visible = false
    // After bullet marks and window glass, which share the same scene origin.
    this.mesh.renderOrder = 2
    scene.add(this.mesh)
  }

  push(
    x: number,
    y: number,
    z: number,
    born: number,
    color: number,
    kind: BurstKind = 'default',
    dirX = 0,
    dirY = 0,
    dirZ = 0,
    hard = false,
  ) {
    const seed = (this.serial = (this.serial + 1) % 997) * 17
    this.particles.push({ x, y, z, born, color, kind, dirX, dirY, dirZ, hard, seed })
    while (this.particles.length > 64) this.particles.shift()
  }

  fromEvent(
    e: GameEvent,
    t: number,
    dustColor?: number,
    contact?: { point: T.Vector3; normal: T.Vector3 },
  ) {
    if (!['impact', 'hit', 'death', 'dash', 'blast', 'pickup', 'skill'].includes(e.type)) return
    const y = e.y ?? 0.7
    const [dx, dy, dz] = e.direction ?? [0, 0, 0]
    const len = Math.hypot(dx, dy, dz) || 1
    if (e.type === 'hit') {
      const kind = e.head ? 'head' : 'body'
      // Hits report the victim's center; surface the effect on the side facing the shooter.
      const back = e.head ? 0.4 : 0.3
      const [ux, uy, uz] = [dx / len, dy / len, dz / len]
      const tint = e.head ? 0xffcf6a : 0xc92f4a
      this.push(e.x - ux * back, y - uy * back, e.z - uz * back, t, tint, kind, ux, uy, uz)
    } else if (e.type === 'impact') {
      const p = contact?.point ?? { x: e.x, y, z: e.z }
      const n = contact?.normal ?? { x: -dx / len, y: -dy / len, z: -dz / len }
      const dust = dustColor ?? surfaces.stone.dust
      const hard = dust === surfaces.metal.dust || dust === surfaces.glass.dust
      this.push(p.x, p.y, p.z, t, hard ? 0x8d8f92 : dust, 'wall', n.x, n.y, n.z, hard)
    } else if (e.type === 'death') this.push(e.x, y, e.z, t, 0x8e2338, 'death')
    else if (e.type === 'blast' && e.weapon === 'BLADE') this.push(e.x, y, e.z, t, 0x7d1420, 'cut')
    else if (e.type === 'blast') this.push(e.x, y, e.z, t, 0x4a4540, 'blast')
    else this.push(e.x, y, e.z, t, e.type === 'dash' ? 0x7fdfea : 0xffcf7a)
  }

  private add(
    which: number,
    additive: number,
    x: number,
    y: number,
    z: number,
    size: number,
    color: number,
    alpha: number,
    spin = 0,
    gain = 1,
    ax = 0,
    ay = 0,
    az = 0,
  ) {
    if (this.count >= capacity || alpha <= 0) return
    const { r, g, b } = this.color.setHex(color)
    const out = this.data.array
    let i = this.count++ * stride
    out[i++] = x
    out[i++] = y
    out[i++] = z
    out[i++] = size
    out[i++] = ax
    out[i++] = ay
    out[i++] = az
    out[i++] = spin
    out[i++] = r * gain
    out[i++] = g * gain
    out[i++] = b * gain
    out[i++] = alpha
    out[i++] = which
    out[i] = additive
  }

  /** Expanding smoke that slows in air, lifts a little and thins out. */
  private puffs(
    v: ParticleBurst,
    age: number,
    count: number,
    o: {
      life: number
      from: number
      to: number
      alpha: number
      push: number
      spread: number
      rise: number
      /** Glowing gas in this color instead of the burst's own smoke tint. */
      fire?: number
    },
  ) {
    for (let i = 0; i < count; i++) {
      const seed = v.seed + i * 5.3 + (o.fire ? 60 : 0)
      const life = o.life * (0.7 + 0.3 * hash(seed))
      const k = age / life
      if (k >= 1) continue
      const travel = (1 - Math.exp(-5 * age)) / 5
      const push = o.push * (0.4 + hash(seed + 1))
      const x = (hash(seed + 2) - 0.5) * o.spread,
        y = (hash(seed + 3) - 0.5) * o.spread,
        z = (hash(seed + 4) - 0.5) * o.spread
      this.add(
        cell.puff,
        o.fire ? 0.85 : 0,
        v.x + v.dirX * 0.03 + (v.dirX * push + x) * travel,
        v.y + v.dirY * 0.03 + (v.dirY * push + y) * travel + o.rise * age,
        v.z + v.dirZ * 0.03 + (v.dirZ * push + z) * travel,
        (o.from + (o.to - o.from) * (1 - (1 - k) ** 2.4)) * (0.75 + 0.5 * hash(seed + 5)),
        o.fire ?? v.color,
        o.alpha * (1 - k) ** 1.5 * Math.min(1, age / 0.025 + 0.35),
        hash(seed + 6) * 6.283 + age * (hash(seed + 7) - 0.5),
        o.fire ? 1.7 : 1,
      )
    }
  }

  /** Ballistic points drawn along their own velocity as sparks, or tumbling as chips. */
  private spray(
    v: ParticleBurst,
    age: number,
    count: number,
    o: {
      life: number
      size: number
      speed: number
      spread: number
      lift: number
      color: number
      chip?: boolean
      gain?: number
    },
  ) {
    for (let i = 0; i < count; i++) {
      const seed = v.seed + 400 + i * 7.9 + (o.chip ? 90 : 0)
      const life = o.life * (0.55 + 0.45 * hash(seed))
      const k = age / life
      if (k >= 1) continue
      const speed = o.speed * (0.45 + 0.75 * hash(seed + 1))
      // Even directions around the axis: random points on a sphere pushed along it.
      const angle = hash(seed + 2) * 6.283,
        height = hash(seed + 3) * 2 - 1,
        rim = Math.sqrt(1 - height * height) * o.spread
      let vx = v.dirX + Math.cos(angle) * rim,
        vy = v.dirY + height * o.spread,
        vz = v.dirZ + Math.sin(angle) * rim
      if (v.kind === 'wall') {
        // Nothing flies into the wall.
        const into = Math.min(0, vx * v.dirX + vy * v.dirY + vz * v.dirZ - 0.15)
        vx -= into * v.dirX
        vy -= into * v.dirY
        vz -= into * v.dirZ
      }
      vx *= speed
      vy = vy * speed + o.lift
      vz *= speed
      const x = v.x + vx * age,
        y = v.y + vy * age - 0.5 * gravity * age * age,
        z = v.z + vz * age
      if (o.chip) {
        const size = o.size * (0.5 + 0.8 * hash(seed + 4))
        const fade = Math.min(1, (1 - k) * 3)
        this.add(cell.chip, 0, x, y, z, size, v.color, fade, seed + age * 14, o.gain)
      } else {
        const streak = Math.min(age, 0.011)
        const cool = (1 - k) ** 1.2
        const fall = vy - gravity * age
        const gain = (o.gain ?? 1) * (0.5 + cool)
        // biome-ignore format: one particle
        this.add(cell.glow, 1, x, y, z, o.size, o.color, cool, 0, gain, vx * streak, fall * streak, vz * streak)
      }
    }
  }

  private flash(v: ParticleBurst, age: number, life: number, size: number, color: number, gain: number) {
    if (age < life) {
      const scale = size * (0.7 + (0.3 * age) / life)
      this.add(cell.glow, 1, v.x, v.y, v.z, scale, color, 1 - age / life, 0, gain)
    }
  }

  update(s: Match, t: number, prefs?: Pick<Profile, 'quality' | 'reducedFlashes'>) {
    // Several frames can draw the same tick; one trail puff each is enough.
    if (s.tick !== this.trailTick && s.tick % 2 === 0) {
      for (const b of s.bullets)
        if (b.kind === 'RL') this.push(b.x, b.y + (b.deck ?? 0), b.z, t, 0x9b948c, 'trail')
        else if (b.kind === 'BLADE' && s.tick % 4 === 0)
          this.push(b.x, b.y + (b.deck ?? 0), b.z, t, 0xff3a4c)
    }
    this.trailTick = s.tick
    this.particles = this.particles.filter((v) => t - v.born < lifetimes[v.kind])
    const low = (prefs?.quality ?? 2) < 2
    const calm = prefs?.reducedFlashes ?? false
    this.count = 0
    // Newest first, so a crowded pool drops fading smoke before fresh hits.
    for (let i = this.particles.length - 1; i >= 0; i--) this.emit(this.particles[i], t, low, calm)
    this.mesh.geometry.instanceCount = this.count
    this.mesh.visible = this.count > 0
    if (!this.count) return
    this.data.clearUpdateRanges()
    this.data.addUpdateRange(0, this.count * stride)
    this.data.needsUpdate = true
  }

  private emit(v: ParticleBurst, t: number, low: boolean, calm: boolean) {
    const age = Math.max(0, t - v.born)
    switch (v.kind) {
      case 'wall':
        if (!calm) this.flash(v, age, 0.05, 0.075, 0xffc987, 1.6)
        // biome-ignore format: one tuning row per layer
        this.puffs(v, age, low ? 3 : 5, { life: 0.85, from: 0.035, to: v.hard ? 0.15 : 0.27, alpha: v.hard ? 0.24 : 0.46, push: 2.2, spread: 1.7, rise: 0.12 })
        // biome-ignore format: one tuning row per layer
        this.spray(v, age, v.hard ? 9 : 7, { life: 0.26, size: 0.0055, speed: 5.5, spread: 0.85, lift: 0.6, color: 0xffb765, gain: 2 })
        // biome-ignore format: one tuning row per layer
        if (!v.hard) this.spray(v, age, low ? 4 : 6, { life: 0.6, size: 0.014, speed: 2.4, spread: 0.7, lift: 0.9, color: v.color, chip: true, gain: 0.7 })
        break
      case 'body':
        // biome-ignore format: one tuning row per layer
        this.puffs(v, age, low ? 3 : 4, { life: 0.4, from: 0.06, to: 0.25, alpha: 0.62, push: -0.7, spread: 2.2, rise: 0.15 })
        // biome-ignore format: one tuning row per layer
        this.spray(v, age, 7, { life: 0.24, size: 0.0065, speed: 3.4, spread: 1.15, lift: 0.9, color: 0xff8a94, gain: 2.6 })
        break
      case 'head':
        if (!calm) {
          this.flash(v, age, 0.07, 0.2, 0xfff0c4, 1.5)
          if (age < 0.13) {
            const k = age / 0.13
            this.add(
              cell.ring,
              1,
              v.x,
              v.y,
              v.z,
              0.07 + 0.19 * (1 - (1 - k) ** 2),
              0xffdf96,
              (1 - k) * 0.8,
            )
          }
        }
        // biome-ignore format: one tuning row per layer
        this.puffs(v, age, 2, { life: 0.3, from: 0.04, to: 0.15, alpha: 0.28, push: 1.2, spread: 2, rise: 0.1 })
        // biome-ignore format: one tuning row per layer
        this.spray(v, age, 12, { life: 0.34, size: 0.0075, speed: 4.6, spread: 1.2, lift: 1.1, color: 0xffd98a, gain: 2.2 })
        break
      case 'death':
        // biome-ignore format: one tuning row per layer
        this.puffs(v, age, low ? 4 : 6, { life: 0.6, from: 0.1, to: 0.34, alpha: 0.3, push: 0, spread: 3, rise: 0.25 })
        // biome-ignore format: one tuning row per layer
        this.spray(v, age, 6, { life: 0.4, size: 0.007, speed: 2.6, spread: 1, lift: 1.6, color: 0xffa06e, gain: 1.6 })
        break
      case 'blast':
        // biome-ignore format: one tuning row per layer
        this.puffs(v, age, low ? 5 : 8, { life: 1.25, from: 0.3, to: 1.05, alpha: 0.8, push: 0, spread: 9, rise: 0.55 })
        // biome-ignore format: one tuning row per layer
        this.puffs(v, age, low ? 4 : 6, { life: 0.36, from: 0.22, to: 0.72, alpha: calm ? 0.35 : 0.9, push: 0, spread: 7, rise: 0.8, fire: 0xff7a26 })
        if (!calm) this.flash(v, age, 0.09, 0.8, 0xffd9a0, 1.4)
        // biome-ignore format: one tuning row per layer
        this.spray(v, age, low ? 12 : 18, { life: 0.85, size: 0.014, speed: 6.5, spread: 1, lift: 2.4, color: 0xff8b3d, gain: 2.2 })
        break
      case 'cut':
        // Two staggered shock rings read as a cut, not the launcher's fireball.
        for (const delay of [0, 0.07]) {
          const k = (age - delay) / 0.34
          if (k < 0 || k >= 1) continue
          const size = 0.35 + 2.5 * (1 - (1 - k) ** 3)
          this.add(cell.ring, 1, v.x, v.y, v.z, size, 0xff3448, (1 - k) * (calm ? 0.35 : 0.9), 0, 1.6)
        }
        // biome-ignore format: one tuning row per layer
        this.puffs(v, age, low ? 4 : 7, { life: 0.6, from: 0.25, to: 0.95, alpha: calm ? 0.3 : 0.8, push: 0, spread: 9, rise: 0.4, fire: 0xff1f38 })
        // biome-ignore format: one tuning row per layer
        this.puffs(v, age, low ? 2 : 4, { life: 0.7, from: 0.3, to: 0.9, alpha: 0.4, push: 0, spread: 6, rise: 0.5 })
        if (!calm) this.flash(v, age, 0.1, 0.9, 0xffc2c8, 1.4)
        // biome-ignore format: one tuning row per layer
        this.spray(v, age, low ? 12 : 20, { life: 0.6, size: 0.014, speed: 9, spread: 1, lift: 1.2, color: 0xff5668, gain: 2.4 })
        break
      case 'trail':
        // biome-ignore format: one tuning row per layer
        this.puffs(v, age, 1, { life: 0.55, from: 0.07, to: 0.24, alpha: 0.3, push: 0, spread: 0.6, rise: 0.2 })
        break
      default:
        // biome-ignore format: one tuning row per layer
        this.puffs(v, age, 3, { life: 0.5, from: 0.06, to: 0.26, alpha: 0.2, push: 0, spread: 2.6, rise: 0.5 })
        // biome-ignore format: one tuning row per layer
        this.spray(v, age, 5, { life: 0.42, size: 0.006, speed: 1.3, spread: 1, lift: 1.7, color: v.color, gain: 1.2 })
    }
  }

  dispose() {
    this.particles.length = 0
    this.mesh.removeFromParent()
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
    this.map.dispose()
  }
}
