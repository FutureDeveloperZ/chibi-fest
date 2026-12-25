import * as T from 'three'
import type { WorldUniforms } from '../../rendering/world-light'
import { worldOutput } from '../../rendering/world-post'
import { duelCover, duelDepth, duelSpawns, duelWidth } from '../../simulation/duel'

export const tau = Math.PI * 2

export type SignId =
  | 'reclamation'
  | 'elysion'
  | 'missilis'
  | 'goddess'
  | 'transit'
  | 'terminal'
  | 'rapture'
  | 'hazard'
  | 'elysionStripe'

type UVRect = [number, number, number, number]

function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c.getContext('2d')!
}

/** Procedural NIKKE world signage & graphic decal atlas (1 draw call for all signs). */
export function buildSignSheet(quality: number) {
  const scale = quality === 1 ? 0.5 : 1
  const W = 1024
  const H = 512
  const ctx = makeCanvas(W * scale, H * scale)
  ctx.scale(scale, scale)

  ctx.fillStyle = '#181e29'
  ctx.fillRect(0, 0, W, H)

  const uvs: Record<SignId, UVRect> = {
    reclamation: [2 / W, 2 / H, 510 / W, 168 / H],
    transit: [514 / W, 2 / H, 1022 / W, 168 / H],
    elysion: [2 / W, 172 / H, 254 / W, 510 / H],
    missilis: [258 / W, 172 / H, 510 / W, 510 / H],
    goddess: [514 / W, 172 / H, 766 / W, 340 / H],
    terminal: [770 / W, 172 / H, 1022 / W, 340 / H],
    rapture: [514 / W, 344 / H, 766 / W, 510 / H],
    hazard: [770 / W, 344 / H, 1022 / W, 424 / H],
    elysionStripe: [770 / W, 428 / H, 1022 / W, 510 / H],
  }

  // 1. ARK RECLAMATION · SECTOR 01 highway billboard (0..512, 0..170)
  {
    const g = ctx.createLinearGradient(0, 0, 512, 170)
    g.addColorStop(0, '#13263a')
    g.addColorStop(1, '#1d3952')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 512, 170)
    ctx.strokeStyle = '#73e8ff'
    ctx.lineWidth = 4
    ctx.strokeRect(8, 8, 496, 154)
    ctx.fillStyle = '#ffb84d'
    ctx.fillRect(16, 16, 480, 14)
    ctx.fillStyle = '#f0f8ff'
    ctx.font = '900 40px sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('ARK RECLAMATION', 256, 84)
    ctx.fillStyle = '#73f2ff'
    ctx.font = '800 24px sans-serif'
    ctx.fillText('SURFACE SECTOR 01 · OVERPASS', 256, 122)
    ctx.fillStyle = '#a4c4db'
    ctx.font = '700 14px sans-serif'
    ctx.fillText('CENTRAL GOVERNMENT · COUNTERATTACK INITIATIVE', 256, 148)
    ctx.fillStyle = 'rgba(20, 15, 12, 0.25)'
    ctx.fillRect(42, 0, 18, 95)
    ctx.fillRect(390, 62, 26, 108)
  }
  ctx.fillStyle = '#1b2b38'
  ctx.fillRect(512, 0, 512, 170)
  ctx.fillStyle = '#32829c'
  ctx.fillRect(520, 14, 496, 36)
  ctx.fillStyle = '#ffffff'
  ctx.font = '800 20px sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('SURFACE LINE 04 · OVERPASS PLAZA', 768, 39, 468)
  ctx.fillStyle = '#dce7ef'
  ctx.font = '900 40px sans-serif'
  ctx.fillText('SECTOR 01 TRANSIT', 768, 106, 468)
  ctx.fillStyle = '#ffb84d'
  ctx.font = '700 17px sans-serif'
  ctx.fillText('OUTPOST ELEVATOR  ←  |  →  CENTRAL SQUARE', 768, 144, 468)
  ctx.strokeStyle = '#6f8b9c'
  ctx.lineWidth = 3
  ctx.strokeRect(518, 8, 500, 154)

  // 3. ELYSION Vertical Military Banner (0..256, 170..512)
  {
    const g = ctx.createLinearGradient(0, 170, 0, 512)
    g.addColorStop(0, '#133152')
    g.addColorStop(1, '#0b1d33')
    ctx.fillStyle = g
    ctx.fillRect(0, 170, 256, 342)
    ctx.strokeStyle = '#73f2ff'
    ctx.lineWidth = 4
    ctx.strokeRect(10, 180, 236, 322)
    ctx.save()
    ctx.translate(128, 286)
    ctx.fillStyle = '#73f2ff'
    ctx.beginPath()
    ctx.moveTo(0, -64)
    ctx.lineTo(54, 0)
    ctx.lineTo(0, 64)
    ctx.lineTo(-54, 0)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#102845'
    ctx.beginPath()
    ctx.moveTo(0, -44)
    ctx.lineTo(36, 0)
    ctx.lineTo(0, 44)
    ctx.lineTo(-36, 0)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.font = '900 48px sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('E', 0, 16)
    ctx.restore()
    ctx.fillStyle = '#ffffff'
    ctx.font = '900 32px sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('ELYSION', 128, 404)
    ctx.fillStyle = '#73f2ff'
    ctx.font = '800 18px sans-serif'
    ctx.fillText('FORWARD POST 01', 128, 434)
    ctx.fillStyle = '#e8f7ff'
    for (let i = 0; i < 6; i++) {
      ctx.fillRect(26 + i * 36, 464, 20, 16)
    }
  }

  // 4. MISSILIS Salvage Industrial Panel (256..512, 170..512)
  {
    const g = ctx.createLinearGradient(256, 170, 256, 512)
    g.addColorStop(0, '#3e1e59')
    g.addColorStop(1, '#1e112e')
    ctx.fillStyle = g
    ctx.fillRect(256, 170, 256, 342)
    ctx.strokeStyle = '#ffb84d'
    ctx.lineWidth = 4
    ctx.strokeRect(266, 180, 236, 322)
    ctx.save()
    ctx.translate(384, 286)
    ctx.strokeStyle = '#ffd56e'
    ctx.lineWidth = 6
    ctx.beginPath()
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * tau - Math.PI / 2
      const px = Math.cos(a) * 56
      const py = Math.sin(a) * 56
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.closePath()
    ctx.stroke()
    ctx.fillStyle = '#ffffff'
    ctx.font = '900 54px sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('M', 0, 19)
    ctx.restore()
    ctx.fillStyle = '#ffd56e'
    ctx.font = '900 30px sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('MISSILIS', 384, 404)
    ctx.fillStyle = '#d9b5ff'
    ctx.font = '800 17px sans-serif'
    ctx.fillText('SALVAGE RIG 01', 384, 434)
    ctx.save()
    ctx.beginPath()
    ctx.rect(276, 462, 216, 22)
    ctx.clip()
    ctx.fillStyle = '#ffb84d'
    ctx.fillRect(276, 462, 216, 22)
    ctx.fillStyle = '#1b1422'
    for (let i = -1; i < 9; i++) {
      ctx.beginPath()
      ctx.moveTo(276 + i * 28, 462)
      ctx.lineTo(290 + i * 28, 462)
      ctx.lineTo(280 + i * 28, 484)
      ctx.lineTo(266 + i * 28, 484)
      ctx.closePath()
      ctx.fill()
    }
    ctx.restore()
  }

  // 5. GODDESS OF VICTORY Bronze Plaque (512..768, 170..342)
  {
    const g = ctx.createLinearGradient(512, 170, 768, 342)
    g.addColorStop(0, '#5a4320')
    g.addColorStop(0.5, '#8a6830')
    g.addColorStop(1, '#4c381a')
    ctx.fillStyle = g
    ctx.fillRect(512, 170, 256, 172)
    ctx.strokeStyle = '#ffd778'
    ctx.lineWidth = 5
    ctx.strokeRect(522, 180, 236, 152)
    ctx.fillStyle = '#ffebb0'
    ctx.font = '900 22px serif'
    ctx.textAlign = 'center'
    ctx.fillText('GODDESS OF VICTORY', 640, 228)
    ctx.fillStyle = '#f2d080'
    ctx.font = '700 14px serif'
    ctx.fillText('MEMORIAL OF THE FIRST SQUAD', 640, 258)
    ctx.fillText('RECLAIM THE SURFACE', 640, 284)
  }
  ctx.fillStyle = '#071b24'
  ctx.fillRect(768, 170, 256, 172)
  ctx.strokeStyle = '#48e6ff'
  ctx.lineWidth = 3
  ctx.strokeRect(776, 178, 240, 156)
  ctx.beginPath()
  ctx.arc(840, 256, 44, 0, tau)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(840, 256, 22, 0, tau)
  ctx.stroke()
  ctx.fillStyle = '#ffb84d'
  ctx.fillRect(906, 204, 92, 14)
  ctx.fillStyle = '#5cf0ff'
  ctx.fillRect(906, 228, 72, 10)
  ctx.fillRect(906, 246, 86, 10)
  ctx.fillRect(906, 264, 58, 10)
  ctx.fillStyle = '#ff6b8b'
  ctx.fillRect(906, 286, 92, 18)
  ctx.fillStyle = '#ffffff'
  ctx.font = '800 13px monospace'
  ctx.textAlign = 'left'
  ctx.fillText('LINK ACTIVE', 912, 300)
  ctx.fillStyle = '#221c18'
  ctx.fillRect(512, 342, 256, 170)
  ctx.fillStyle = '#e89624'
  ctx.fillRect(522, 352, 236, 42)
  ctx.fillStyle = '#18130e'
  ctx.font = '900 26px sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('CAUTION', 640, 383)
  ctx.fillStyle = '#ffdf9e'
  ctx.font = '900 24px sans-serif'
  ctx.fillText('RAPTURE ZONE', 640, 442)
  ctx.fillStyle = '#d4b898'
  ctx.font = '700 12px sans-serif'
  ctx.fillText('SURFACE SECTOR 01 · KEEP COVER', 640, 476)
  ctx.strokeStyle = '#e89624'
  ctx.lineWidth = 4
  ctx.strokeRect(520, 350, 240, 154)
  ctx.save()
  ctx.beginPath()
  ctx.rect(768, 342, 256, 84)
  ctx.clip()
  ctx.fillStyle = '#e8a825'
  ctx.fillRect(768, 342, 256, 84)
  ctx.fillStyle = '#1d1b20'
  for (let i = -2; i < 10; i++) {
    ctx.beginPath()
    ctx.moveTo(768 + i * 38, 342)
    ctx.lineTo(788 + i * 38, 342)
    ctx.lineTo(762 + i * 38, 426)
    ctx.lineTo(742 + i * 38, 426)
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()
  ctx.save()
  ctx.beginPath()
  ctx.rect(768, 426, 256, 86)
  ctx.clip()
  ctx.fillStyle = '#204568'
  ctx.fillRect(768, 426, 256, 86)
  ctx.fillStyle = '#dceeff'
  for (let i = -1; i < 9; i++) {
    ctx.beginPath()
    ctx.moveTo(776 + i * 34, 434)
    ctx.lineTo(792 + i * 34, 434)
    ctx.lineTo(776 + i * 34, 478)
    ctx.lineTo(760 + i * 34, 478)
    ctx.closePath()
    ctx.fill()
  }
  ctx.fillStyle = '#73f2ff'
  ctx.fillRect(768, 486, 256, 6)
  ctx.fillStyle = '#e8f7ff'
  ctx.font = '800 12px monospace'
  ctx.textAlign = 'center'
  ctx.fillText('ELYSION · DEF-01 · SHIELD', 896, 505)
  ctx.restore()

  const tex = new T.CanvasTexture(ctx.canvas)
  tex.flipY = false
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  return { tex, uvs }
}

/** 2D baked sunset ambient light + contact AO under every solid cover piece + faction light pools. */
export function buildOverpassLight() {
  const W = 512
  const H = 384
  const ctx = makeCanvas(W, H)

  const toX = (x: number) => ((x + 26) / 52) * W
  const toY = (z: number) => ((z + 19) / 38) * H
  const sx = W / 52
  const sy = H / 38

  // Base warm golden-hour sunlight vs cool twilight dusk gradient
  const base = ctx.createLinearGradient(0, 0, W, H)
  base.addColorStop(0, '#d2b8a0')
  base.addColorStop(0.5, '#c2a38d')
  base.addColorStop(1, '#9e8caa')
  ctx.fillStyle = base
  ctx.fillRect(0, 0, W, H)

  function pool(x: number, z: number, radius: number, hex: string, alpha = 0.55) {
    const cx = toX(x)
    const cy = toY(z)
    const r = radius * sx
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
    const a1 = Math.round(alpha * 255)
      .toString(16)
      .padStart(2, '0')
    const a2 = Math.round(alpha * 0.42 * 255)
      .toString(16)
      .padStart(2, '0')
    g.addColorStop(0, hex + a1)
    g.addColorStop(0.48, hex + a2)
    g.addColorStop(1, hex + '00')
    ctx.fillStyle = g
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2)
  }

  // Elysion West cyan floodlight pools
  pool(duelSpawns[0].x, 0, 10.5, '#54e2ff', 0.64)
  pool(-20.5, -9.5, 8.8, '#68ecff', 0.56)
  pool(-20.5, 9.5, 8.8, '#68ecff', 0.56)
  // Missilis East amber + violet salvage rig pools
  pool(duelSpawns[1].x, 0, 10.5, '#ffaa44', 0.64)
  pool(20.5, -9.5, 8.8, '#d67aff', 0.5)
  pool(20.5, 9.5, 8.8, '#ffb854', 0.54)
  // Center Fallen Goddess monument warm golden dusk glow
  pool(0, 0, 9.8, '#ffd478', 0.6)
  // North highway warm streetlamp pools
  pool(-11, -13.5, 6.8, '#ffbb66', 0.48)
  pool(11, -13.5, 6.8, '#ffbb66', 0.48)
  // South transit shelter & billboard pool
  pool(0, 11.5, 8.8, '#9ce8ff', 0.44)

  // Soft perimeter wall AO
  ctx.strokeStyle = 'rgba(12, 10, 24, 0.58)'
  ctx.lineWidth = 2.6 * sx
  ctx.strokeRect(toX(-duelWidth / 2), toY(-duelDepth / 2), duelWidth * sx, duelDepth * sy)

  // Contact AO directly under every solid cover piece (grounds every beveled Blender prop!)
  for (const c of duelCover) {
    const cx = toX(c.x)
    const cy = toY(c.z)
    const rx = (c.w / 2 + 1.25) * sx
    const ry = (c.d / 2 + 1.25) * sy
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(rx, ry)
    const g = ctx.createRadialGradient(0, 0, 0.22, 0, 0, 1)
    g.addColorStop(0, 'rgba(8, 6, 18, 0.78)')
    g.addColorStop(0.62, 'rgba(12, 10, 26, 0.45)')
    g.addColorStop(1, 'rgba(12, 10, 26, 0.0)')
    ctx.fillStyle = g
    ctx.fillRect(-1, -1, 2, 2)
    ctx.restore()
  }

  const tex = new T.CanvasTexture(ctx.canvas)
  tex.flipY = false
  tex.generateMipmaps = false
  tex.minFilter = T.LinearFilter
  tex.magFilter = T.LinearFilter
  tex.needsUpdate = true
  return tex
}

/** Floating golden-hour sunset dust motes drifting lazily over Reclamation Overpass. */
export function buildOverpassDust(group: T.Group, count: number) {
  const geo = new T.BufferGeometry()
  const points = new Float32Array(count * 3)
  for (let i = 0; i < points.length; i++) points[i] = (Math.sin((i + 1) * 193.1) * 9346) % 1
  geo.setAttribute('position', new T.BufferAttribute(points, 3))
  const mat = new T.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      uniform float time;
      varying float alpha;
      void main() {
        vec3 p = position * vec3(18.0, 6.0, 14.0) + vec3(time * 0.22, time * 0.06, time * 0.12);
        vec3 d = mod(p - cameraPosition + vec3(18.0, 6.0, 14.0), vec3(36.0, 12.0, 28.0)) - vec3(18.0, 6.0, 14.0);
        d.x += 0.35 * sin(time * 0.6 + position.y * 74.0);
        vec4 eye = viewMatrix * vec4(d + cameraPosition, 1.0);
        alpha = (1.0 - smoothstep(7.0, 16.0, length(d))) * (0.28 + 0.22 * sin(time * 1.2 + position.z * 91.0));
        gl_Position = projectionMatrix * eye;
        gl_PointSize = clamp(10.0 / max(1.0, -eye.z), 1.0, 3.8);
      }
    `,
    fragmentShader: `
      varying float alpha;
      void main() {
        float r = 1.0 - smoothstep(0.14, 0.5, length(gl_PointCoord - 0.5));
        gl_FragColor = vec4(1.0, 0.84, 0.56, alpha * r);
      }
    `,
  })
  const cloud = new T.Points(geo, mat)
  cloud.frustumCulled = false
  group.add(cloud)
  return {
    update(t: number) {
      mat.uniforms.time.value = t
    },
    dispose() {
      geo.dispose()
      mat.dispose()
    },
  }
}

/** Atmospheric golden-hour dusk shader for NIKKE world signage & backlit field terminals. */
export function buildSignMaterial(map: T.Texture, world: WorldUniforms) {
  return new T.ShaderMaterial({
    uniforms: {
      map: { value: map },
      worldFog: world.worldFog,
      fogColor: { value: new T.Color(0x6d4f68) },
      fogNear: { value: 30 },
      fogFar: { value: 165 },
    },
    side: T.FrontSide,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorld;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D map;
      uniform vec3 fogColor;
      uniform float fogNear, fogFar, worldFog;
      varying vec2 vUv;
      varying vec3 vWorld;
      void main() {
        vec3 col = texture2D(map, vUv).rgb;
        // Blend into warm dusk environment (slightly brighter on backlit terminal panel region u>0.75, v in 0.33..0.67)
        float isScreen = step(0.75, vUv.x) * step(0.33, vUv.y) * step(vUv.y, 0.67);
        vec3 warmGrade = mix(vec3(0.86, 0.80, 0.76), vec3(1.08, 1.06, 1.08), isScreen);
        col *= warmGrade;
        float dist = length(cameraPosition - vWorld);
        float fog = worldFog * clamp((dist - fogNear) / (fogFar - fogNear), 0.0, 1.0);
        col = mix(col, fogColor, fog * (1.0 - isScreen * 0.5));
        gl_FragColor = vec4(col, 1.0);
        ${worldOutput}
      }
    `,
  })
}

/** Gentle dusk wind-swaying ShaderMaterial for Missilis vertical fabric banners. */
export function buildBannerMaterial(map: T.Texture, world: WorldUniforms) {
  return new T.ShaderMaterial({
    uniforms: {
      map: { value: map },
      worldFog: world.worldFog,
      time: { value: 0 },
      fogColor: { value: new T.Color(0x6d4f68) },
      fogNear: { value: 30 },
      fogFar: { value: 165 },
    },
    side: T.FrontSide,
    vertexShader: `
      uniform float time;
      varying vec2 vUv;
      varying vec3 vWorld;
      void main() {
        vUv = uv;
        vec3 p = position;
        // Top of banner (uv.y = 1) is pinned; bottom edge ripples outward off the East bulkhead
        float sway = (1.0 - uv.y) * (1.0 - uv.y);
        p.x -= 0.055 * sway * (0.45 + 0.55 * sin(time * 2.1 + position.y * 2.2 + position.z * 0.6));
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D map;
      uniform vec3 fogColor;
      uniform float fogNear, fogFar, worldFog;
      varying vec2 vUv;
      varying vec3 vWorld;
      void main() {
        vec3 col = texture2D(map, vUv).rgb * vec3(0.88, 0.82, 0.84);
        float dist = length(cameraPosition - vWorld);
        float fog = worldFog * clamp((dist - fogNear) / (fogFar - fogNear), 0.0, 1.0);
        col = mix(col, fogColor, fog);
        gl_FragColor = vec4(col, 1.0);
        ${worldOutput}
      }
    `,
  })
}

/** Lightweight quad batcher for procedural signage & Missilis banners overlaid on the Blender GLB. */
export class QuadBatcher {
  private readonly pos: number[] = []
  private readonly uv: number[] = []
  private readonly idx: number[] = []
  private count = 0

  push(geom: T.BufferGeometry, matrix: T.Matrix4) {
    const p = geom.attributes.position
    const u = geom.attributes.uv
    const index = geom.index
    const v = new T.Vector3()
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(matrix)
      this.pos.push(v.x, v.y, v.z)
      this.uv.push(u.getX(i), u.getY(i))
    }
    if (index) {
      for (let i = 0; i < index.count; i++) this.idx.push(this.count + index.getX(i))
    } else {
      for (let i = 0; i < p.count; i++) this.idx.push(this.count + i)
    }
    this.count += p.count
    geom.dispose()
  }

  toGeometry() {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    geo.setIndex(this.idx)
    geo.computeBoundingSphere()
    return geo
  }
}
