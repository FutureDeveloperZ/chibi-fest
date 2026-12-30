import * as THREE from 'three'
import {
  CAMERA,
  ITEM_SPIN,
  type ItemKind,
  ROAD,
  type Sim,
  type SimEvent,
  SKID,
  type SleighId,
  type Surface,
} from '../../../../../packages/simulation/minigames/mecha-patrol-drift'
import { type Assets, disposeTree, outlineMaterial, raw } from './assets'
import { SpineMesh } from './spine'

// Simulation space is Unity's left-handed ground plane. The exported meshes are mirrored on X, so the scene is too.
const SURFACES: Surface[] = ['normal', 'ice', 'snow', 'storm']
const STAMPS: Record<Surface, string[]> = {
  normal: ['stamp_normal_xmas_star_tree', 'stamp_normal_xmas_wrapped_gift'],
  ice: ['stamp_ice_xmas_ribbon_bell', 'stamp_ice_xmas_snowflake'],
  snow: ['stamp_snow_xmas_little_snowman', 'stamp_snow_xmas_wool_mitten'],
  storm: ['stamp_storm_xmas_crescent_moon', 'stamp_storm_xmas_snow_cloud'],
}
const MAX_TILES = 900 // starting size, rebuildRoad() grows a layer that needs more
const MAX_ITEMS = 900
const SKIDS = 1400
const STORM_FADE = 0.3 // seconds for the storm vision to close in or lift
const Y_AXIS = new THREE.Vector3(0, 1, 0)
const hash = (x: number, z: number) => {
  const h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453
  return h - Math.floor(h)
}

/** Pickup feedback. A gift rings the road under the sleigh, the others flash in front of it. */
const PICKUPS: Record<
  ItemKind,
  {
    ring: number
    glow: number
    size: number
    seconds: number
    core: THREE.Color
    rim: THREE.Color
    bits: number
    life: number
    colors: THREE.Color[]
  }
> = {
  gift: {
    ring: 1,
    glow: 0.35,
    size: 4.2,
    seconds: 0.35,
    core: raw(0xff8a3c),
    rim: raw(0xf0141e),
    bits: 16,
    life: 0.5,
    colors: [raw(0xff5a1f), raw(0xffa03c), raw(0xffe98a)],
  },
  fuel: {
    ring: 0,
    glow: 0.95,
    size: 4,
    seconds: 0.35,
    core: raw(0x7dff9a),
    rim: raw(0x35e6d8),
    bits: 14,
    life: 0.5,
    colors: [raw(0x4dff7c), raw(0x4df0e6), raw(0xf4ffb0)],
  },
  coin: {
    ring: 0,
    glow: 0.95,
    size: 2.8,
    seconds: 0.22,
    core: raw(0xfff0a0),
    rim: raw(0xffc02e),
    bits: 7,
    life: 0.32,
    colors: [raw(0xffd24a), raw(0xffa51f), raw(0xfff3b0)],
  },
}
/** Puffs are pale, so they are shaded a little on the paler roads. */
const PUFF_TINT: Record<Surface, THREE.Color> = {
  normal: raw(0xffffff),
  ice: raw(0xffffff),
  snow: raw(0xdde3ec),
  storm: raw(0xf2f2ff),
}

const FULLSCREEN =
  'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }'

class Particles {
  readonly points: THREE.Points
  private next = 0
  private readonly p: {
    life: number
    max: number
    v: THREE.Vector3
    size: number
    grow: number
    gravity: number
  }[] = []
  private readonly pos: THREE.BufferAttribute
  private readonly data: THREE.BufferAttribute
  private readonly color: THREE.BufferAttribute
  readonly uniforms: { map: { value: THREE.Texture | null }; scale: { value: number } }

  constructor(
    private readonly count: number,
    map: THREE.Texture | null,
  ) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', (this.pos = new THREE.BufferAttribute(new Float32Array(count * 3), 3)))
    g.setAttribute('data', (this.data = new THREE.BufferAttribute(new Float32Array(count * 3), 3)))
    g.setAttribute('tint', (this.color = new THREE.BufferAttribute(new Float32Array(count * 3), 3)))
    this.uniforms = { map: { value: map }, scale: { value: 1 } }
    this.points = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        uniforms: this.uniforms,
        transparent: true,
        depthWrite: false,
        vertexShader: `attribute vec3 data; attribute vec3 tint; varying vec3 vData; varying vec3 vTint; uniform float scale;
        void main() { vData = data; vTint = tint; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = data.x * scale / -mv.z; }`,
        fragmentShader: map
          ? `uniform sampler2D map; varying vec3 vData; varying vec3 vTint;
          void main() { vec2 cell = vec2(mod(vData.z, 2.0), floor(vData.z / 2.0)); vec4 c = texture2D(map, (vec2(gl_PointCoord.x, 1.0 - gl_PointCoord.y) + cell) * 0.5); gl_FragColor = vec4(c.rgb * vTint, c.a * vData.y); if (gl_FragColor.a < 0.01) discard; }`
          : `varying vec3 vData; varying vec3 vTint;
          void main() { vec2 d = abs(gl_PointCoord - 0.5); float e = max(d.x, d.y); gl_FragColor = vec4(vTint, vData.y * (e > 0.36 ? 0.45 : 1.0)); if (gl_FragColor.a < 0.01) discard; }`,
      }),
    )
    this.points.frustumCulled = false
    this.points.renderOrder = 25
    for (let i = 0; i < count; i++)
      this.p.push({ life: 0, max: 1, v: new THREE.Vector3(), size: 0, grow: 0, gravity: 0 })
  }

  emit(
    at: THREE.Vector3,
    v: THREE.Vector3,
    o: {
      size: number
      life: number
      grow?: number
      gravity?: number
      color?: THREE.Color
      cell?: number
    },
  ) {
    const i = this.next
    this.next = (i + 1) % this.count
    const q = this.p[i]
    q.life = q.max = o.life
    q.v.copy(v)
    q.size = o.size
    q.grow = o.grow ?? 0
    q.gravity = o.gravity ?? 0
    this.pos.setXYZ(i, at.x, at.y, at.z)
    this.data.setXYZ(i, o.size, 1, o.cell ?? 0)
    const c = o.color
    this.color.setXYZ(i, c?.r ?? 1, c?.g ?? 1, c?.b ?? 1)
    this.color.needsUpdate = true
  }

  update(dt: number) {
    for (let i = 0; i < this.count; i++) {
      const q = this.p[i]
      if (q.life <= 0) {
        if (this.data.getX(i) !== 0) this.data.setX(i, 0)
        continue
      }
      q.life -= dt
      q.v.y -= q.gravity * dt
      this.pos.setXYZ(
        i,
        this.pos.getX(i) + q.v.x * dt,
        this.pos.getY(i) + q.v.y * dt,
        this.pos.getZ(i) + q.v.z * dt,
      )
      const t = Math.max(0, q.life / q.max)
      this.data.setX(i, t > 0 ? q.size * (1 + q.grow * (1 - t)) : 0)
      this.data.setY(i, Math.min(1, t * 3))
    }
    this.pos.needsUpdate = this.data.needsUpdate = true
  }
}

export class World {
  readonly renderer: THREE.WebGLRenderer
  readonly camera = new THREE.PerspectiveCamera(CAMERA.fov, 9 / 16, 1, 300)
  private readonly scene = new THREE.Scene()
  private readonly tiles = {} as Record<Surface, THREE.InstancedMesh>
  private readonly edges = {} as Record<'snow' | 'ice' | 'storm', THREE.InstancedMesh[]>
  private readonly stamps: Record<Surface, THREE.InstancedMesh[]> = {
    normal: [],
    ice: [],
    snow: [],
    storm: [],
  }
  private readonly items = {} as Record<ItemKind, THREE.InstancedMesh>
  private readonly itemShadows = {} as Record<ItemKind, THREE.InstancedMesh>
  private readonly feverRoads: THREE.Mesh[] = []
  private readonly feverMaterials: THREE.Material[]
  private readonly shear = new THREE.Matrix4()
  private readonly cartRoot = new THREE.Group()
  private readonly cartVisual = new THREE.Group()
  private cart!: THREE.Group
  private cartShadow!: THREE.Mesh
  private cartMesh!: THREE.Mesh
  private rider!: SpineMesh
  private readonly gate: THREE.Group
  private readonly magnetRing: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
  private readonly pulses: {
    mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>
    t: number
    kind: ItemKind
  }[] = []
  private readonly smoke: Particles
  private readonly bits: Particles
  private readonly skid: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial>
  private readonly skidInfo: THREE.InstancedBufferAttribute
  private skidNext = 0
  private skidTravel = 0
  private lastDistance = 0
  private readonly bg: THREE.ShaderMaterial
  private readonly snow: THREE.ShaderMaterial
  private readonly over: THREE.ShaderMaterial
  private version = -1
  private sim: Sim | null = null
  private side: 'left' | 'right' = 'left'
  private smokeClock = 0
  private time = 0
  private focus = new THREE.Vector3()
  private zoom = 1
  private screenY: number = CAMERA.playY
  private lines = 0
  private storm = 0
  private stormTime = 0
  private feverMix = 0
  private flashTime = -1
  private lean = 0
  private spin = 0
  private readonly m = new THREE.Matrix4()
  private readonly q = new THREE.Quaternion()
  private readonly v = new THREE.Vector3()
  private readonly s = new THREE.Vector3()
  private readonly drawSize = new THREE.Vector2()

  constructor(
    canvas: HTMLCanvasElement,
    private readonly assets: Assets,
  ) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      stencil: true,
      powerPreference: 'high-performance',
    })
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace
    this.renderer.setClearColor(raw(0x0d1a3a))
    const { tex } = assets
    const add = <T extends THREE.Object3D>(o: T, order = 0) => {
      o.frustumCulled = false
      o.renderOrder = order
      this.scene.add(o)
      return o
    }

    this.bg = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      vertexShader: FULLSCREEN,
      uniforms: {
        a: { value: tex.bg },
        b: { value: tex.bg_fever },
        mixer: { value: 0 },
        offset: { value: new THREE.Vector2() },
        span: { value: new THREE.Vector2(1, 1) },
      },
      fragmentShader:
        'uniform sampler2D a; uniform sampler2D b; uniform float mixer; uniform vec2 offset; uniform vec2 span; varying vec2 vUv; void main() { vec2 p = (vUv - 0.5) * span + offset; gl_FragColor = vec4(mix(texture2D(a, p).rgb, texture2D(b, (vUv - 0.5) * span * 0.6 + offset).rgb, mixer), 1.0); }',
    })
    add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.bg), -100)

    for (const s of SURFACES) {
      this.tiles[s] = add(
        new THREE.InstancedMesh(
          assets.tile,
          new THREE.MeshBasicMaterial({ map: tex[`road_${s}`] }),
          MAX_TILES,
        ),
      )
    }
    const flat = new THREE.PlaneGeometry(1, 1) // faces up, with v along +z and u along -x
    flat.rotateX(-Math.PI / 2).rotateY(Math.PI)
    const decal = (map: THREE.Texture, count: number, order: number) =>
      add(
        new THREE.InstancedMesh(
          flat,
          new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
          count,
        ),
        order,
      )
    for (const s of ['snow', 'ice', 'storm'] as const)
      this.edges[s] = [1, 2, 3].map((i) => decal(tex[`edge_${s}_${i}`], MAX_TILES * 2, 2))
    for (const s of SURFACES) this.stamps[s] = STAMPS[s].map((n) => decal(tex[n], 120, 1))
    this.feverMaterials = ['A', 'B', 'C', 'D'].map(
      (t) => new THREE.MeshBasicMaterial({ map: tex[`fever_${t}`] }),
    )

    // Planar shadows, projected along the original directional light.
    const y0 = ROAD.top + 0.006
    this.shear.set(1, 0.172, 0, -0.172 * y0, 0, 0, 0, y0, 0, -0.207, 1, 0.207 * y0, 0, 0, 0, 1)
    const shadow = new THREE.MeshBasicMaterial({
      color: raw(0x9999b2),
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.DstColorFactor,
      blendDst: THREE.ZeroFactor,
      stencilWrite: true,
      stencilFunc: THREE.EqualStencilFunc,
      stencilRef: 0,
      stencilZPass: THREE.IncrementStencilOp,
      side: THREE.DoubleSide,
    })
    for (const kind of ['coin', 'fuel', 'gift'] as const) {
      this.items[kind] = add(
        new THREE.InstancedMesh(
          assets.items[kind],
          assets.itemMaterial,
          kind === 'coin' ? MAX_ITEMS : 60,
        ),
      )
      const s = (this.itemShadows[kind] = add(
        new THREE.InstancedMesh(assets.items[kind], shadow, kind === 'coin' ? MAX_ITEMS : 60),
        5,
      ))
      s.instanceMatrix = this.items[kind].instanceMatrix
      s.matrixAutoUpdate = false
      s.matrix.copy(this.shear)
    }
    this.cartShadow = add(new THREE.Mesh(assets.items.coin, shadow), 5)
    this.cartShadow.matrixAutoUpdate = false

    this.scene.add(new THREE.AmbientLight(0xffffff, 2.3))
    const sun = new THREE.DirectionalLight(0xffffff, 1.5)
    sun.position.set(-3, 8, -4)
    this.scene.add(sun)

    this.cartVisual.scale.setScalar(0.5)
    this.cartVisual.position.y = -0.45
    this.cartRoot.add(this.cartVisual)
    this.scene.add(this.cartRoot)
    this.gate = assets.gate
    this.gate.position.set(-0.5, 0, 1.5)
    this.scene.add(this.gate)

    this.magnetRing = add(
      new THREE.Mesh(
        flat,
        new THREE.MeshBasicMaterial({ map: tex.ring, transparent: true, depthWrite: false, opacity: 0 }),
      ),
      6,
    )
    this.magnetRing.material.color.copy(raw(0xff3b46))
    for (let i = 0; i < 8; i++) {
      const material = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          map: { value: tex.ring },
          core: { value: new THREE.Color() },
          rim: { value: new THREE.Color() },
          ring: { value: 0 },
          glow: { value: 0 },
          alpha: { value: 0 },
        },
        vertexShader:
          'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        // The ring art peaks at 0.84 of the half width, and the halo sits on it.
        fragmentShader: `uniform sampler2D map; uniform vec3 core; uniform vec3 rim; uniform float ring; uniform float glow; uniform float alpha; varying vec2 vUv;
        void main() { float r = length(vUv - 0.5) * 2.0; float d = (r - 0.84) / 0.12; float line = texture2D(map, vUv).a * ring; float halo = exp(-d * d) * 0.45 * ring;
          float disc = glow * (1.0 - smoothstep(0.1, 0.95, r)); float a = max(line, max(halo, disc)) * alpha; if (a < 0.01) discard;
          gl_FragColor = vec4(mix(mix(core, rim, smoothstep(0.1, 0.75, r)), rim, line), a); }`,
      })
      this.pulses.push({
        mesh: add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material), 24),
        t: 1,
        kind: 'coin',
      })
    }
    this.smoke = new Particles(120, tex.smoke)
    this.bits = new Particles(220, null)
    this.scene.add(this.smoke.points, this.bits.points)

    const strip = new THREE.PlaneGeometry(0.2, 0.14)
    strip.rotateX(-Math.PI / 2)
    this.skidInfo = new THREE.InstancedBufferAttribute(new Float32Array(SKIDS * 2).fill(-99), 2)
    strip.setAttribute('info', this.skidInfo)
    this.skid = add(
      new THREE.InstancedMesh(
        strip,
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          uniforms: { map: { value: tex.skids }, time: { value: 0 } },
          vertexShader:
            'attribute vec2 info; varying vec2 vInfo; varying vec2 vUv; void main() { vInfo = info; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
          fragmentShader: `uniform sampler2D map; uniform float time; varying vec2 vInfo; varying vec2 vUv;
        void main() { float a = 1.0 - clamp((time - vInfo.x - ${SKID.life.toFixed(2)}) / ${SKID.fade.toFixed(2)}, 0.0, 1.0); vec4 c = texture2D(map, vec2((vUv.x * 0.96 + 0.02 + vInfo.y) * 0.25, vUv.y)); if (a <= 0.0) discard; gl_FragColor = vec4(c.rgb, c.a * a * 0.8); }`,
        }),
        SKIDS,
      ),
      4,
    ) as unknown as typeof this.skid

    const flakes = new THREE.BufferGeometry(),
      seeds = new Float32Array(260 * 3)
    for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random()
    flakes.setAttribute('position', new THREE.BufferAttribute(seeds, 3))
    this.snow = new THREE.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        time: { value: 0 },
        storm: { value: 0 },
        px: { value: 1 },
        drift: { value: new THREE.Vector2() },
      },
      vertexShader: `uniform float time; uniform float storm; uniform float px; uniform vec2 drift; varying float a;
        void main() { float sp = 0.05 + position.z * 0.09; vec2 p = position.xy; p.y -= time * sp + drift.y * (0.5 + position.z); p.x += sin(time * 0.6 + position.z * 40.0) * 0.02 - drift.x * (0.5 + position.z);
          a = position.z > mix(0.35, 0.0, storm) ? 0.35 + position.z * 0.5 : 0.0; gl_Position = vec4(fract(p) * 2.2 - 1.1, 0.0, 1.0); gl_PointSize = (2.0 + position.z * position.z * 9.0) * px; }`,
      fragmentShader:
        'varying float a; void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(1.0, 1.0, 1.0, smoothstep(0.5, 0.25, d) * a); if (gl_FragColor.a < 0.01) discard; }',
    })
    add(new THREE.Points(flakes, this.snow), 50)
    this.over = new THREE.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      vertexShader: FULLSCREEN,
      uniforms: { time: { value: 0 }, lines: { value: 0 }, flash: { value: 0 }, aspect: { value: 1 } },
      fragmentShader: `uniform float time; uniform float lines; uniform float flash; uniform float aspect; varying vec2 vUv;
        float h(float n) { return fract(sin(n * 91.345) * 47453.5453); }
        void main() { vec2 p = (vUv - vec2(0.5, 0.36)) * vec2(aspect, 1.0); float r = length(p); float a = atan(p.y, p.x) / 6.28318 * 90.0; float id = floor(a); float tick = floor(time * 9.0);
          float on = step(0.86, h(id + tick * 7.0)); float w = abs(fract(a) - 0.5); float start = 0.2 + h(id * 3.0 + tick) * 0.35;
          float line = on * smoothstep(0.22, 0.0, w) * smoothstep(start, start + 0.12, r); float k = max(flash, line * lines * 0.75); gl_FragColor = vec4(vec3(1.0), k); if (k < 0.01) discard; }`,
    })
    add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.over), 60)
    this.resize()
  }

  resize() {
    const c = this.renderer.domElement,
      w = c.clientWidth || 1,
      h = c.clientHeight || 1
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.renderer.getDrawingBufferSize(this.drawSize)
    const scale = this.drawSize.y / (2 * Math.tan(THREE.MathUtils.degToRad(CAMERA.fov / 2)))
    this.smoke.uniforms.scale.value = this.bits.uniforms.scale.value = scale
    this.snow.uniforms.px.value = this.drawSize.y / 900
    this.over.uniforms.aspect.value = w / h
    this.bg.uniforms.span.value.set(w / h / 0.6, 1 / 0.6)
  }

  setSim(sim: Sim, sleigh: SleighId = sim.sleigh.id) {
    this.sim = sim
    this.version = -1
    if (this.cart) {
      this.cartVisual.remove(this.cart)
      this.scene.remove(this.rider)
      this.rider.dispose()
      this.disposeOutline()
    }
    this.cart = this.assets.carts[sleigh].clone(true)
    this.cart.position.set(0, 0, 1)
    this.cart.rotation.set(0, Math.PI, 0)
    this.cartVisual.add(this.cart)
    this.cart.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && o.name !== 'outline') this.cartMesh = o as THREE.Mesh
    })
    this.cartMesh.children.forEach((c) => {
      ;(c as THREE.Mesh).material = outlineMaterial(0.035)
    })
    this.cartShadow.geometry = this.cartMesh.geometry
    this.rider = new SpineMesh(this.assets.spines[sleigh])
    this.rider.scale.setScalar(0.15)
    this.rider.play('left_idle')
    this.scene.add(this.rider)
    this.side = 'left'
    this.zoom = 1
    this.lines = this.storm = this.stormTime = this.feverMix = 0
    for (const p of this.pulses) p.t = 1
    this.flashTime = -1
    this.lean = this.spin = 0
    this.lastDistance = 0
    this.skidTravel = 0
    this.skidInfo.array.fill(-99)
    this.skidInfo.needsUpdate = true
    this.gate.visible = !sim.cruise
    this.screenY = sim.cruise ? CAMERA.titleY : CAMERA.playY
  }

  /** Each run gives the cart its own outline material, because fever recolors it. */
  private disposeOutline() {
    for (const c of this.cartMesh.children) ((c as THREE.Mesh).material as THREE.Material).dispose()
  }

  dispose() {
    disposeTree(this.scene)
    for (const m of this.feverMaterials) m.dispose()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }

  get stormLevel() {
    return this.storm
  }

  handle(e: SimEvent) {
    if (e.type === 'item') {
      const sim = this.sim!,
        look = PICKUPS[e.kind],
        rush = sim.phase === 'fever' && e.kind === 'coin'
      const at = this.v.set(-sim.x, 0.4, sim.z)
      // The burst travels with the sleigh, or it would be left behind before it opens.
      const vx = -Math.sin(sim.course) * sim.speed * 0.8,
        vz = Math.cos(sim.course) * sim.speed * 0.8
      for (let i = 0; i < (rush ? 2 : look.bits); i++)
        this.bits.emit(
          at,
          new THREE.Vector3(
            vx + (Math.random() - 0.5) * 9,
            1.5 + Math.random() * 3.5,
            vz + (Math.random() - 0.5) * 9,
          ),
          {
            size: 0.14 + Math.random() * 0.16,
            life: look.life * (0.7 + Math.random() * 0.3),
            gravity: 7,
            color: look.colors[i % look.colors.length],
          },
        )
      if (!rush) this.pulse(e.kind)
    } else if (e.type === 'feverStart') {
      this.flashTime = 0
      this.feverMix = 1 // the original cuts the sky, and only the zoom waits for the white
    } else if (e.type === 'feverEnd') this.feverMix = 0
    else if (e.type === 'revive') this.settle()
  }

  /** Snaps the sleigh, rider and camera to the simulation, so a countdown shows exactly how the run resumes. */
  private settle() {
    this.spin = this.lean = 0
    this.zoom = 1
    this.skidTravel = 0
    this.lastDistance = this.sim!.distance
    this.skidInfo.array.fill(-99)
    this.skidInfo.needsUpdate = true
    this.side = this.sim!.heading > Math.PI / 4 ? 'right' : 'left'
    this.rider.play(`${this.side}_idle`)
  }

  private pulse(kind: ItemKind) {
    const p = this.pulses.reduce((a, b) => (b.t > a.t ? b : a))
    const look = PICKUPS[kind],
      { material } = p.mesh,
      u = material.uniforms
    p.t = 0
    p.kind = kind
    u.core.value.copy(look.core)
    u.rim.value.copy(look.rim)
    u.ring.value = look.ring
    u.glow.value = look.glow
    // The gift ring lies on the road below the sleigh. The flashes wash over the rider.
    const flat = kind === 'gift'
    material.depthTest = flat
    p.mesh.renderOrder = flat ? 6 : 24
    if (flat) p.mesh.rotation.set(-Math.PI / 2, 0, (Math.PI * 3) / 4)
  }

  /** Makes room for more instances. A dropped tile would be a hole in the road that the simulation does not have. */
  private grow(mesh: THREE.InstancedMesh) {
    const old = mesh.instanceMatrix
    mesh.dispose() // frees the old buffer, and the mesh stays usable
    mesh.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(old.array.length * 2), 16)
    mesh.instanceMatrix.array.set(old.array)
  }

  private rebuildRoad(sim: Sim) {
    const track = sim.track
    const counts = new Map<THREE.InstancedMesh, number>()
    const all = [
      ...Object.values(this.tiles),
      ...Object.values(this.edges).flat(),
      ...Object.values(this.stamps).flat(),
    ]
    for (const m of all) counts.set(m, 0)
    const put = (mesh: THREE.InstancedMesh, x: number, y: number, z: number, yaw: number, scale = 1) => {
      const n = counts.get(mesh)!
      if (n >= mesh.instanceMatrix.count) this.grow(mesh)
      this.m.compose(
        this.v.set(-(x + 0.5), y, z + 0.5),
        this.q.setFromAxisAngle(Y_AXIS, yaw),
        this.s.set(scale, 1, scale),
      )
      mesh.setMatrixAt(n, this.m)
      counts.set(mesh, n + 1)
    }
    // Sides in quarter-turn order for the decal plane: +z, then +x in scene space (-x in track space), -z, -x.
    const sides = [
      [0, 1],
      [-1, 0],
      [0, -1],
      [1, 0],
    ]
    for (const t of track.tiles.values()) {
      const same = (dx: number, dz: number) =>
        track.tileAt(t.x + dx, t.z + dz)?.surface === t.surface ||
        (t.surface === 'normal' && !!track.feverAt(t.x + dx + 0.5, t.z + dz + 0.5))
      put(this.tiles[t.surface], t.x, -1, t.z, 0)
      const set = this.edges[t.surface === 'normal' ? 'snow' : t.surface]
      const open = sides.map(([dx, dz]) => !same(dx, dz))
      const done = [false, false, false, false]
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4,
          yaw = (i * Math.PI) / 2
        if (open[i] && open[j]) {
          put(set[0], t.x, -0.498, t.z, yaw)
          done[i] = done[j] = true
        } else if (!open[i] && !open[j] && !same(sides[i][0] + sides[j][0], sides[i][1] + sides[j][1]))
          put(set[2], t.x, -0.498, t.z, yaw)
      }
      for (let i = 0; i < 4; i++)
        if (open[i] && !done[i]) put(set[1], t.x, -0.498, t.z, (i * Math.PI) / 2)
      const h = hash(t.x, t.z)
      if (h < ROAD.stampChance)
        put(this.stamps[t.surface][h < ROAD.stampChance / 2 ? 0 : 1], t.x, -0.499, t.z, -Math.PI / 4)
    }
    for (const [m, n] of counts) {
      m.count = n
      if (!n) continue
      m.instanceMatrix.clearUpdateRanges()
      m.instanceMatrix.addUpdateRange(0, n * 16)
      m.instanceMatrix.needsUpdate = true
    }

    let used = 0
    for (const leg of track.legs)
      if (leg.fever)
        for (let z = 0; z < leg.length; z += ROAD.feverLength) {
          const road = (this.feverRoads[used] ??= (() => {
            const r = new THREE.Mesh(this.assets.feverTile)
            r.frustumCulled = false
            this.scene.add(r)
            return r
          })())
          road.material = this.feverMaterials[leg.feverType]
          road.visible = true
          road.position.set(-(leg.x0 + leg.x1) / 2, -1, leg.z0 + z + 16)
          used++
        }
    for (let i = used; i < this.feverRoads.length; i++) this.feverRoads[i].visible = false
  }

  /** Projects the point the storm vision is centred on, as fractions of the canvas from the top left. */
  project(ahead: number) {
    const s = this.sim!
    this.v
      .set(-(s.x + Math.sin(s.course) * ahead), 0, s.z + Math.cos(s.course) * ahead)
      .project(this.camera)
    return { x: this.v.x / 2 + 0.5, y: 0.5 - this.v.y / 2 }
  }

  render(dt: number, paused = false) {
    const sim = this.sim
    if (!sim) return
    if (paused) dt = 0
    this.time += dt
    const ease = (rate: number) => 1 - Math.exp(-dt * rate)
    const fever = sim.phase === 'fever',
      dead = sim.phase === 'falling' || sim.phase === 'stopped' || sim.phase === 'over'
    if (this.version !== sim.track.version) {
      this.version = sim.track.version
      this.rebuildRoad(sim)
    }

    // Items
    const n: Record<ItemKind, number> = { coin: 0, fuel: 0, gift: 0 }
    const spin = this.q.setFromAxisAngle(Y_AXIS, -THREE.MathUtils.degToRad(ITEM_SPIN) * this.time)
    this.s.set(1, 1, 1)
    for (const it of sim.track.items) {
      if (it.taken || it.dist > sim.drive + 60 || n[it.kind] >= this.items[it.kind].instanceMatrix.count)
        continue
      this.items[it.kind].setMatrixAt(
        n[it.kind]++,
        this.m.compose(this.v.set(-it.x, 0, it.z), spin, this.s),
      )
    }
    for (const kind of ['coin', 'fuel', 'gift'] as const) {
      this.items[kind].count = this.itemShadows[kind].count = n[kind]
      this.items[kind].instanceMatrix.needsUpdate = true
    }

    // Sleigh
    const slide = sim.heading - sim.course
    this.lean += (slide * 0.25 - this.lean) * ease(12)
    if (sim.phase === 'falling') this.spin += dt * 2.4
    const yaw = sim.heading + slide * 0.35
    this.cartRoot.position.set(-sim.x, sim.y, sim.z)
    this.cartRoot.rotation.set(this.spin * 0.7, -yaw, this.lean + this.spin * 0.5, 'YXZ')
    const rattle = sim.speed > 1 && sim.surface === 'snow' ? Math.sin(this.time * 38) * 0.02 : 0
    this.cartVisual.position.y = -0.45 + rattle
    const outline = (this.cartMesh.children[0] as THREE.Mesh).material as THREE.ShaderMaterial
    outline.uniforms.color.value.setHex(fever ? 0x7ff4ff : 0x0b0b16, THREE.LinearSRGBColorSpace)
    outline.uniforms.width.value = fever ? 0.075 + Math.sin(this.time * 20) * 0.02 : 0.035
    this.rider.material.uniforms.glow.value = fever ? 1 : 0

    const side = sim.heading > Math.PI / 4 ? 'right' : 'left'
    if (side !== this.side) {
      this.side = side
      this.rider.play(`${side}_turn`, false)
      this.rider.queue(`${side}_idle`)
    }

    // Camera
    if (!dead || sim.phase === 'stopped') this.focus.set(-sim.x, 0, sim.z)
    const flash = this.flashTime
    if (flash >= 0) {
      this.flashTime += dt
      if (this.flashTime > CAMERA.dimIn + CAMERA.dimHold + CAMERA.dimOut) this.flashTime = -1
    }
    const covered = flash < 0 || flash >= CAMERA.dimIn
    const targetZoom =
      fever && covered ? CAMERA.feverScale : sim.phase === 'stopped' ? CAMERA.fuelOutScale : 1
    this.zoom += (targetZoom - this.zoom) * ease(fever ? 9 : 3)
    const narrow = Math.max(1, 9 / 16 / this.camera.aspect)
    const d = CAMERA.distance * this.zoom * narrow,
      pitch = THREE.MathUtils.degToRad(CAMERA.pitch),
      h = Math.SQRT1_2
    const shift = d * Math.tan(THREE.MathUtils.degToRad(CAMERA.fov / 2)) * 2 * (0.5 - this.screenY)
    const back = Math.cos(pitch) * d - Math.sin(pitch) * shift
    this.camera.position.set(
      this.focus.x + back * h,
      Math.sin(pitch) * d + Math.cos(pitch) * shift,
      this.focus.z - back * h,
    )
    this.camera.rotation.set(-pitch, (Math.PI * 3) / 4, 0, 'YXZ')
    this.camera.updateMatrixWorld()

    this.cartRoot.updateMatrixWorld(true)
    this.cartShadow.visible = sim.y > -0.2
    this.cartShadow.matrix.multiplyMatrices(this.shear, this.cartMesh.matrixWorld)
    this.rider.position.copy(this.cartVisual.localToWorld(this.v.set(0, 0.5, 0.26)))
    this.rider.quaternion.copy(this.camera.quaternion)
    if (this.spin) this.rider.rotateZ(this.spin * 0.6)
    this.rider.update(dt)

    this.trail(sim, dt, fever, dead)

    // Ground ring and pickup pulses
    const magnet = sim.sleigh.id === 'magnet' && !sim.cruise && !dead
    this.magnetRing.visible = magnet
    if (magnet) {
      const size = (sim.magnetRadius + 0.5) * 2 * (0.94 + 0.06 * Math.sin(this.time * 5))
      this.magnetRing.position.set(-sim.x, -0.485, sim.z)
      this.magnetRing.scale.set(size, 1, size)
      this.magnetRing.rotation.y = this.time * 0.8
      this.magnetRing.material.opacity = 0.42
    }
    for (const p of this.pulses) {
      const look = PICKUPS[p.kind]
      p.t = Math.min(1, p.t + dt / look.seconds)
      p.mesh.visible = p.t < 1
      if (!p.mesh.visible) continue
      const flat = p.kind === 'gift'
      // The sleigh model sits a little ahead of the simulated point.
      if (flat)
        p.mesh.position.set(
          -sim.x - Math.sin(sim.heading) * 0.35,
          -0.484,
          sim.z + Math.cos(sim.heading) * 0.35,
        )
      else p.mesh.position.set(-sim.x, 0.3, sim.z)
      if (!flat) p.mesh.quaternion.copy(this.camera.quaternion)
      p.mesh.scale.setScalar(look.size * (1 - 0.6 * (1 - p.t) ** 2))
      p.mesh.material.uniforms.alpha.value = 1 - p.t * p.t
    }
    this.smoke.update(dt)
    this.bits.update(dt)

    // Screen layers
    const screenUp = (sim.x + sim.z) * h,
      screenRight = (sim.x - sim.z) * h
    this.bg.uniforms.offset.value.set(screenRight * 0.01 * 0.6, screenUp * 0.1 * 0.16)
    this.bg.uniforms.mixer.value = this.feverMix
    const fade = dt / STORM_FADE
    this.stormTime = THREE.MathUtils.clamp(
      this.stormTime + (sim.surface === 'storm' && !dead ? fade : -fade),
      0,
      1,
    )
    this.storm = THREE.MathUtils.smoothstep(this.stormTime, 0, 1)
    this.snow.uniforms.time.value = this.time
    this.snow.uniforms.storm.value = this.storm
    this.snow.uniforms.drift.value.set(screenRight * 0.02 + this.storm * 0.1, screenUp * 0.03)
    this.lines += ((fever ? 1 : 0) - this.lines) * ease(6)
    this.over.uniforms.time.value = this.time
    this.over.uniforms.lines.value = this.lines
    this.over.uniforms.flash.value =
      flash < 0
        ? 0
        : flash < CAMERA.dimIn
          ? flash / CAMERA.dimIn
          : 1 - Math.max(0, flash - CAMERA.dimIn - CAMERA.dimHold) / CAMERA.dimOut
    this.skid.material.uniforms.time.value = this.time
    this.renderer.render(this.scene, this.camera)
  }

  private trail(sim: Sim, dt: number, fever: boolean, dead: boolean) {
    const back = this.v.set(0, 0, 0)
    // Follows distance actually driven, because the simulation runs on fixed steps rather than frame time.
    const moved = Math.min(3, Math.max(0, sim.distance - this.lastDistance))
    this.lastDistance = sim.distance
    if (!dead && sim.speed > 0.5 && dt > 0) {
      this.skidTravel += moved
      const gap = 0.14 * SKID.spacing * (fever ? 2 : 1)
      const surface = SURFACES.indexOf(sim.surface),
        dir = sim.course
      const steps = Math.min(40, Math.floor(this.skidTravel / gap))
      this.skidTravel -= steps * gap
      for (let i = steps - 1; i >= 0; i--)
        for (const across of [-0.25, 0.25]) {
          const behind = i * gap + this.skidTravel
          const x = sim.x - Math.sin(dir) * behind + Math.cos(sim.heading) * across,
            z = sim.z - Math.cos(dir) * behind - Math.sin(sim.heading) * across
          this.m.compose(
            back.set(-x, -0.493, z),
            this.q.setFromAxisAngle(Y_AXIS, -dir),
            this.s.set(1, 1, 1),
          )
          this.skid.setMatrixAt(this.skidNext, this.m)
          this.skidInfo.setXY(this.skidNext, this.time, surface)
          this.skidNext = (this.skidNext + 1) % SKIDS
        }
      this.skid.instanceMatrix.needsUpdate = this.skidInfo.needsUpdate = true
    }
    const sliding =
      Math.abs(sim.heading - sim.course) > 0.08 || (sim.heading > 0.05 && sim.heading < 1.5)
    if (!dead && (sliding || sim.surface === 'snow') && sim.speed > 1) {
      this.smokeClock += dt * (sliding ? 34 : 12)
      while (this.smokeClock > 1) {
        this.smokeClock--
        const at = new THREE.Vector3(
          -(sim.x - Math.sin(sim.heading) * 0.5 + (Math.random() - 0.5) * 0.5),
          -0.35,
          sim.z - Math.cos(sim.heading) * 0.5 + (Math.random() - 0.5) * 0.5,
        )
        this.smoke.emit(
          at,
          new THREE.Vector3(
            Math.sin(sim.heading) * 1.4 + (Math.random() - 0.5) * 1.2,
            0.8 + Math.random(),
            -Math.cos(sim.heading) * 1.4 + (Math.random() - 0.5) * 1.2,
          ),
          {
            size: 0.3 + Math.random() * 0.35,
            life: 0.45 + Math.random() * 0.3,
            grow: 0.5,
            gravity: 2,
            cell: Math.floor(Math.random() * 4),
            color: PUFF_TINT[sim.surface],
          },
        )
      }
    }
    if (fever && dt > 0)
      for (let i = 0; i < 2; i++) {
        this.bits.emit(
          new THREE.Vector3(-(sim.x + (Math.random() - 0.5)), Math.random() * 0.8 - 0.3, sim.z - 0.6),
          new THREE.Vector3(0, 0.5, -4),
          { size: 0.25, life: 0.4, color: new THREE.Color().setHSL(Math.random(), 0.9, 0.7) },
        )
      }
  }
}

/** The rotating podium in the sleigh picker. */
export class Turntable {
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50)
  private readonly pivot = new THREE.Group()
  private cart: THREE.Object3D | null = null
  private rider: SpineMesh | null = null
  private yaw = -30
  private still = 0

  constructor(
    readonly canvas: HTMLCanvasElement,
    private readonly assets: Assets,
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace
    this.renderer.setClearColor(0, 0)
    this.camera.position.set(0, 2.8, -10)
    this.camera.lookAt(0, 2.8 - 10 * Math.tan(THREE.MathUtils.degToRad(10)), 0)
    this.scene.add(new THREE.AmbientLight(0xffffff, 2.3), this.pivot)
    const sun = new THREE.DirectionalLight(0xffffff, 1.5)
    sun.position.set(3, 6, -6)
    this.scene.add(sun)
    const stage = assets.stage.clone(true)
    stage.position.y = -0.85
    this.pivot.add(stage)
  }

  show(id: SleighId) {
    if (this.cart) this.pivot.remove(this.cart)
    if (this.rider) {
      this.scene.remove(this.rider)
      this.rider.dispose()
    }
    this.cart = this.assets.carts[id].clone(true)
    this.cart.position.z = -0.5
    this.pivot.add(this.cart)
    this.rider = new SpineMesh(this.assets.spines[id])
    this.rider.scale.setScalar(0.3)
    this.rider.position.y = 0.5
    this.rider.quaternion.copy(this.camera.quaternion)
    this.scene.add(this.rider)
    this.rider.play('turn_around')
    this.yaw = -30
    this.still = 0
  }

  render(dt: number) {
    if (!this.rider) return
    const w = this.canvas.clientWidth,
      h = this.canvas.clientHeight
    if (!w || !h) return
    const ratio = Math.min(2, window.devicePixelRatio)
    if (this.canvas.width !== Math.floor(w * ratio) || this.canvas.height !== Math.floor(h * ratio)) {
      this.renderer.setPixelRatio(ratio)
      this.renderer.setSize(w, h, false)
      this.camera.aspect = w / h
      this.camera.updateProjectionMatrix()
    }
    // The riders' 6 second turnaround starts at the front and turns toward screen right, so the podium does too.
    this.yaw -= 30 * dt
    this.still += dt
    // After 12 seconds of watching, the rider gets dizzy for one lap.
    const name = Math.floor(this.still / 12) % 2 ? 'turn_around_special' : 'turn_around'
    if (this.rider.state.getCurrent(0)?.animation?.name !== name) this.rider.play(name)
    this.pivot.rotation.y = -THREE.MathUtils.degToRad(this.yaw)
    const turn = (((-this.yaw % 360) + 360) % 360) / 360
    this.rider.state.getCurrent(0)!.trackTime = turn * 6
    this.rider.pose()
    this.renderer.render(this.scene, this.camera)
  }

  dispose() {
    disposeTree(this.scene)
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }
}
