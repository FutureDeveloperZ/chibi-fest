import * as T from 'three'
import { surfaceShader } from '../../rendering/surface'
import type { WorldUniforms } from '../../rendering/world-light'
import { worldOutput } from '../../rendering/world-post'
import { duelCover, duelDepth, duelSpawns, duelWidth } from '../../simulation/duel'

type Root = { x: number; z: number; size: number }
type Path = { points: number[][]; width: number }

function random(seed: number) {
  let state = seed
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}

// Hand-placed stress lines. Recursively chip their edges before growing anything in them.
// Coordinates, roots and mask stay aligned when a device uses fewer blades or a smaller map.
export function groundLayout() {
  const rng = random(75319)
  const tufts: Root[] = []
  const fractures: Path[] = []
  const plant = (x: number, z: number, size: number) => {
    if (Math.abs(x) > 21.82 || Math.abs(z) > 14.84) return
    if (duelSpawns.some((p) => Math.hypot(p.x - x, p.z - z) < 2.4)) return
    if (duelCover.some((c) => Math.abs(x - c.x) < c.w * 0.5 && Math.abs(z - c.z) < c.d * 0.5)) return
    tufts.push({ x, z, size: Math.min(1.05, size) })
  }
  function patch(x: number, z: number, length: number, angle: number, size: number, count: number) {
    for (let i = 0; i < count; i++) {
      const u = rng() - 0.5
      const v = (rng() - 0.5) * 0.47 * size
      plant(
        x + u * length * Math.cos(angle) - v * Math.sin(angle),
        z + u * length * Math.sin(angle) + v * Math.cos(angle),
        (0.47 + 0.61 * rng()) * size * (1.18 - Math.abs(u)),
      )
    }
  }
  function fissure(ax: number, az: number, bx: number, bz: number, width: number) {
    const points = [[ax, az]]
    const split = (x: number, z: number, u: number, v: number, depth: number) => {
      if (!depth) {
        points.push([u, v])
        return
      }
      const t = 0.36 + rng() * 0.28,
        bend = (rng() - 0.5) * 0.48
      const cx = x + (u - x) * t - (v - z) * bend,
        cz = z + (v - z) * t + (u - x) * bend
      split(x, z, cx, cz, depth - 1)
      split(cx, cz, u, v, depth - 1)
    }
    split(ax, az, bx, bz, width > 0.03 ? 6 : 4)
    fractures.push({ points, width })
    if (width < 0.03) return
    for (const i of [9, 27, 44, 57]) {
      const [x, z] = points[i]
      const [u, v] = points[i + 1]
      const a = Math.atan2(v - z, u - x)
      if (rng() < 0.64)
        patch(x, z, 0.4 + rng() * 0.74, a, 0.38 + rng() * 0.54, 3 + Math.floor(rng() * 5))
      const side = a + (rng() > 0.5 ? 1 : -1) * (0.58 + rng())
      const len = 0.45 + rng() * 1.86
      fissure(x, z, x + len * Math.cos(side), z + len * Math.sin(side), width * 0.37)
    }
  }
  for (const [ax, az, bx, bz] of [
    [-21, -8, -15, -12],
    [-16, -6, -10, -9],
    [-11, -14, -6, -10],
    [-5, -5.5, -1, -11],
    [0, -8, 6, -12],
    [6, -8, 11, -5.5],
    [12, -14, 16, -9],
    [16, -8, 22, -10],
    [-14, 1, -9, 5.5],
    [-11, -5.5, -8, 0.3],
    [-8, 0.3, -4, 2],
    [-6, -5.5, -3, -2],
    [-2, 1.5, -4, 5.5],
    [1.5, -1, 5, -5.5],
    [2, 3, 7, 5.5],
    [5, -1.5, 10, 2.8],
    [10, -4, 14, -2],
    [-19, 8, -13, 13],
    [-12, 6, -8, 10],
    [-7, 14, -4, 9],
    [-4, 9, 1, 5.5],
    [2, 14, 5, 8],
    [9, 5, 11, 11],
    [10, 13, 16, 10],
    [17, 7, 22, 13],
  ])
    fissure(ax, az, bx, bz, 0.035 + 0.032 * rng())

  for (const c of duelCover) {
    for (const side of [-1, 1]) {
      patch(c.x + side * c.w * 0.35, c.z + 0.12 + c.d * 0.5, 1.13, 0, 0.93, 12)
      patch(c.x - side * c.w * 0.38, c.z - 0.12 - c.d * 0.5, 0.88, 0, 0.86, 10)
      patch(c.x + side * (0.13 + c.w * 0.5), c.z + (rng() - 0.5) * c.d, 1.05, Math.PI / 2, 0.93, 10)
    }
  }
  for (const side of [-1, 1]) {
    for (let x = -21; x < 22; x += 1.7 + rng() * 2.3) {
      patch(x, side * (14.29 + 0.31 * rng()), 1.3 + rng() * 2.9, 0, 1.23, 32)
      if (Math.abs(x) < 14) patch(x, side * (5.15 + 0.79 * rng()), 0.9 + 1.64 * rng(), 0, 0.96, 18)
    }
    for (let z = -14; z < 15; z += 2.7 + rng() * 2) patch(side * 21.46, z, 2.65, Math.PI / 2, 1.1, 24)
  }
  for (const angle of [0.18, 0.94, 1.93, 2.85, 3.69, 4.72, 5.55]) {
    patch(Math.cos(angle) * 3.57, Math.sin(angle) * 3.57, 1.46, angle + Math.PI / 2, 0.78, 12)
  }
  return { fractures, tufts }
}

// R fissure core, G moss, B crumbled shoulders and soil. Everything is projected
// onto the pavement shader, avoiding overlapping, depth-fighting decal quads.
function wearMap(layout: ReturnType<typeof groundLayout>, low: boolean) {
  const canvas = document.createElement('canvas')
  const scale = low ? 24 : 48
  canvas.width = duelWidth * scale
  canvas.height = duelDepth * scale
  const ctx = canvas.getContext('2d', { alpha: false })!
  ctx.scale(scale, scale)
  ctx.translate(duelWidth / 2, duelDepth / 2)
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineJoin = ctx.lineCap = 'round'
  for (const { points, width } of layout.fractures) {
    ctx.beginPath()
    for (const [x, z] of points) ctx.lineTo(x, z)
    for (const [w, color] of [
      [4, '#000041'],
      [1.9, '#170049'],
      [0.88, '#e00050'],
    ] as const) {
      ctx.strokeStyle = color
      ctx.lineWidth = w * width
      ctx.stroke()
    }
  }
  for (const { x, z, size } of layout.tufts) {
    const radius = 0.38 * size
    const stain = ctx.createRadialGradient(x, z, 0, x, z, radius)
    stain.addColorStop(0, '#00637b')
    stain.addColorStop(0.45, '#00202b')
    stain.addColorStop(1, '#000000')
    ctx.fillStyle = stain
    ctx.fillRect(x - radius, z - radius, 2 * radius, 2 * radius)
  }
  const tex = new T.CanvasTexture(canvas)
  tex.flipY = false
  tex.anisotropy = low ? 1 : 4
  return tex
}

function deck(x: number, z: number) {
  const r = Math.hypot(x, z)
  if (Math.abs(x) > 14.4 && Math.abs(z) < 6.2) return 0.024
  if ((Math.abs(z + 5.45) < 0.17 && Math.abs(x) < 20) || (Math.abs(z - 5.55) < 0.17 && Math.abs(x) < 14))
    return 0.11
  if (r > 2.85 && r < 4.2) return 0.027
  return z < -5.5 || (z > 5.5 && Math.abs(x) < 14) ? 0.016 : 0
}

export function meadowGeometry(roots: Root[], low: boolean) {
  const rng = random(3791)
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  const hues = [0x91a545, 0xb3ae51, 0x7e983f, 0x6a822e, 0x97a342, 0xc5a456, 0x799342].map(
    (hex) => new T.Color(hex),
  )
  for (const { x, z, size } of roots) {
    const hue = hues[Math.floor(rng() * hues.length)]
    const lean = rng() * Math.PI * 2
    // A few open broad leaves interrupt the thin sun-bleached blade clusters.
    const broad = rng() < 0.13
    for (let i = 0; i < (low ? 5 : 8); i++) {
      const angle = i * 2.4 + lean + rng() * 0.8
      const dx = Math.cos(angle),
        dz = Math.sin(angle)
      const spread = rng() * 0.092 * size
      const ax = x + spread * dx,
        az = z + spread * dz,
        ay = deck(ax, az) - 0.006
      const length = Math.min(0.438 - ay, size * (0.09 + rng() * 0.31) * (broad ? 0.64 : 1))
      const curled = i < (low ? 1 : 2)
      const width = (broad ? 0.049 : 0.018) * (0.64 + rng()) * size
      const bend = length * (0.19 + rng() * 0.96)
      const shade = 0.59 + rng() * 0.65
      const base = positions.length / 3
      const vertex = (t: number, side: number, level: number) => {
        const offset = t * t * bend
        positions.push(
          ax + dx * offset + dz * side * width,
          ay + length * t,
          az + dz * offset - dx * side * width,
        )
        colors.push(hue.r * shade * level, hue.g * shade * level, hue.b * shade * level, t)
      }
      // Keep the fold at the silhouette and let a single triangle fill out each finer blade.
      vertex(0, -0.77, 0.09)
      vertex(0, 0.77, 0.09)
      indices.push(base, base + 1, base + 2)
      if (curled) {
        vertex(0.54, broad ? 1 : 0.62, 0.57)
        vertex(0.54, broad ? -1 : -0.62, 0.57)
        indices.push(base, base + 2, base + 3, base + 3, base + 2, base + 4)
      }
      vertex(1, 0, 1.16)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 4))
  geo.setIndex(indices)
  return geo
}

export function groundGrowth(world: WorldUniforms, low: boolean) {
  const layout = groundLayout()
  const wear = wearMap(layout, low)
  const mat = new T.ShaderMaterial({
    uniforms: { ...world, time: { value: 0 } },
    vertexColors: true,
    side: T.DoubleSide,
    vertexShader: `
      uniform float time;
      varying vec3 blade,site;
      void main(){
        site=position;
        float wind=sin(.83*position.x+.7*position.z+1.8*time);
        site.xz+=color.a*color.a*vec2(.035,.014)*wind;
        blade=color.rgb;
        gl_Position=projectionMatrix*viewMatrix*vec4(site,1.);
      }`,
    fragmentShader: `
      ${surfaceShader}
      varying vec3 blade,site;
      void main(){
        vec3 ray=normalize(site-cameraPosition);
        float sun=visibilityAt(site,vec3(0.,1.,0.))*keyStrength;
        float back=pow(max(dot(ray,keyDirection),.0001),3.);
        vec3 reflected=vec3(.37,.43,.53);
        if(imageLighting>.5) reflected=mix(reflected,irradianceAt(vec3(0.,1.,0.)),.28);
        vec3 lit=blade*(reflected+vec3(1.14,.87,.45)*sun*(.78+back));
        float fog=worldFog*smoothstep(5.,49.,distance(site,cameraPosition));
        gl_FragColor=vec4(mix(lit,vec3(.24,.18,.19),.34*fog),1.);
        ${worldOutput}
      }`,
  })
  const mesh = new T.Mesh(meadowGeometry(layout.tufts, low), mat)
  mesh.name = 'Fissure grass'
  mesh.castShadow = !low
  return { mesh, wear }
}
