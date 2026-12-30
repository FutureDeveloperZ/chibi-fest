import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { versionedAsset } from '../../../../../packages/assets/version'
import { SLEIGHS, type SleighId } from '../../../../../packages/simulation/minigames/mecha-patrol-drift'
import { loadSpine, type SpineAsset } from './spine'

export const asset = (path: string) => versionedAsset(`/minigames/mecha-patrol-drift/${path}`)

// Art the stylesheet needs, passed in as custom properties so its URLs are versioned too.
const CSS_ART = [
  'bg_album',
  'bg_item',
  'bg_score',
  'bg_slot',
  'bg_subtitle',
  'bg_title',
  'bg_upgrade',
  'btn_buy',
  'btn_popup_01',
  'btn_popup_02',
  'btn_upgrade',
  'icn_nav_01',
  'icn_nav_02',
  'icn_star',
  'ptn_04',
  'ptn_dim',
]
export function styleArt(root: HTMLElement) {
  for (const n of CSS_ART)
    root.style.setProperty(`--mpd-${n.replaceAll('_', '-')}`, `url("${asset(`ui/${n}.png`)}")`)
}

/** Source art is already display-ready, so colors skip conversion. ColorManagement stays on because Chibi Fest shares it. */
export const raw = (hex: number) => new THREE.Color().setHex(hex, THREE.LinearSRGBColorSpace)

export interface Assets {
  tex: Record<string, THREE.Texture>
  carts: Record<SleighId, THREE.Group>
  spines: Record<SleighId, SpineAsset>
  tile: THREE.BufferGeometry
  feverTile: THREE.BufferGeometry
  items: Record<'coin' | 'fuel' | 'gift', THREE.BufferGeometry>
  itemMaterial: THREE.Material
  stage: THREE.Group
  gate: THREE.Group
}

const TEX = [
  'road_normal',
  'road_ice',
  'road_snow',
  'road_storm',
  'fever_A',
  'fever_B',
  'fever_C',
  'fever_D',
  'bg',
  'bg_fever',
  'obj_01',
  'obj_02',
  'gate',
  'smoke',
  'stamp_normal_xmas_star_tree',
  'stamp_normal_xmas_wrapped_gift',
  'stamp_ice_xmas_ribbon_bell',
  'stamp_ice_xmas_snowflake',
  'stamp_snow_xmas_little_snowman',
  'stamp_snow_xmas_wool_mitten',
  'stamp_storm_xmas_crescent_moon',
  'stamp_storm_xmas_snow_cloud',
]
const PNG = [
  'ring',
  'skids',
  ...['snow', 'ice', 'storm'].flatMap((s) => [1, 2, 3].map((i) => `edge_${s}_${i}`)),
]
const MODEL_SPACE = new Set([
  'road_normal',
  'road_ice',
  'road_snow',
  'road_storm',
  'fever_A',
  'fever_B',
  'fever_C',
  'fever_D',
  'obj_01',
  'obj_02',
  'gate',
])

export const outlineMaterial = (width: number, color = 0x0b0b16) =>
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { width: { value: width }, color: { value: raw(color) } },
    vertexShader:
      'uniform float width; void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normal * width, 1.0); }',
    fragmentShader: 'uniform vec3 color; void main() { gl_FragColor = vec4(color, 1.0); }',
  })

/** Smooth-normal copy of a mesh, so the inverted-hull outline has no gaps at hard edges. */
export function hull(geometry: THREE.BufferGeometry) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', geometry.getAttribute('position').clone())
  g.setIndex(geometry.getIndex()?.clone() ?? null)
  const merged = mergeVertices(g, 1e-3)
  merged.computeVertexNormals()
  return merged
}

export async function loadAssets(progress: (ratio: number) => void): Promise<Assets> {
  const manager = new THREE.LoadingManager()
  const textures = new THREE.TextureLoader(manager),
    models = new GLTFLoader(manager)
  let done = 0,
    total = 0
  const track = <T>(p: Promise<T>) => {
    total++
    return p.then((v) => {
      progress(++done / total)
      return v
    })
  }
  const tex: Record<string, THREE.Texture> = {}
  const loadTexture = async (url: string) => {
    const t = await textures.loadAsync(url)
    t.flipY = false
    t.generateMipmaps = false
    t.minFilter = THREE.LinearFilter
    return t
  }
  const texJobs = [...TEX.map((n) => [n, 'webp']), ...PNG.map((n) => [n, 'png'])].map(([n, ext]) =>
    track(
      textures.loadAsync(asset(`tex/${n}.${ext}`)).then((t) => {
        if (MODEL_SPACE.has(n)) t.flipY = false
        if (n === 'bg' || n === 'bg_fever') t.wrapS = t.wrapT = THREE.RepeatWrapping
        t.anisotropy = 4
        tex[n] = t
      }),
    ),
  )
  const model = (name: string) =>
    track(models.loadAsync(asset(`models/${name}.glb`)).then((g) => g.scene))
  const [tile, fever, items, stage, gate, ...rest] = (await Promise.all([
    model('tile'),
    model('fever_tile'),
    model('items'),
    model('stage'),
    model('gate'),
    ...SLEIGHS.map((s) => model(s.model)),
    ...SLEIGHS.map((s) => track(loadSpine((file) => asset(`spine/${file}`), s.spine, loadTexture))),
    ...texJobs,
  ])) as [THREE.Group, THREE.Group, THREE.Group, THREE.Group, THREE.Group, ...unknown[]]

  const find = (root: THREE.Object3D, name: string) => {
    let hit: THREE.Mesh | undefined
    root.updateMatrixWorld(true)
    root.traverse((o) => {
      if (!hit && (o as THREE.Mesh).isMesh && (o.name === name || o.parent?.name === name))
        hit = o as THREE.Mesh
    })
    if (!hit) throw new Error(`mesh ${name} not found`)
    return hit.geometry.clone().applyMatrix4(hit.matrixWorld)
  }
  const obj1 = new THREE.MeshLambertMaterial({ map: tex.obj_01 })
  const obj2 = new THREE.MeshLambertMaterial({ map: tex.obj_02 })
  const dress = (root: THREE.Group, material: THREE.Material, outline: number) => {
    const meshes: THREE.Mesh[] = []
    root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh)
    })
    for (const m of meshes) {
      m.material = material
      const line = new THREE.Mesh(hull(m.geometry), outlineMaterial(outline))
      line.name = 'outline'
      m.add(line)
    }
    return root
  }
  dress(stage, obj2, 0.025)
  gate.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh) return
    const old = mesh.material as THREE.MeshStandardMaterial
    const c = old.color
    mesh.material =
      old.name === 'Christmas_Banner_Print'
        ? new THREE.MeshLambertMaterial({ map: tex.gate, side: THREE.DoubleSide })
        : new THREE.MeshLambertMaterial({ color: old.name === 'default' ? raw(0x13784a) : c })
  })
  const carts = {} as Assets['carts'],
    spines = {} as Assets['spines']
  SLEIGHS.forEach((s, i) => {
    carts[s.id] = dress(rest[i] as THREE.Group, obj1, 0.035)
    spines[s.id] = rest[i + SLEIGHS.length] as SpineAsset
  })
  // The road textures pack the tile top beside the side wall. A small inset stops the wall bleeding in as seams.
  const top = find(tile, 'Basic_Tile_1x1'),
    uv = top.getAttribute('uv'),
    normal = top.getAttribute('normal')
  for (let i = 0; i < uv.count; i++)
    if (normal.getY(i) > 0.5) uv.setX(i, Math.min(0.492, Math.max(0.008, uv.getX(i))))
  for (const s of ['normal', 'ice', 'snow', 'storm']) {
    const t = tex[`road_${s}`]
    t.generateMipmaps = false
    t.minFilter = THREE.LinearFilter
  }
  return {
    tex,
    carts,
    spines,
    stage,
    gate,
    itemMaterial: obj1,
    tile: top,
    feverTile: find(fever, 'Fever_Road_5x32'),
    items: {
      coin: find(items, 'mpd_item_coin'),
      fuel: find(items, 'mpd_item_fuel'),
      gift: find(items, 'mpd_item_fever'),
    },
  }
}

/** Frees everything the loader made. Per-run objects belong to World and Turntable. */
export function disposeAssets(a: Assets) {
  for (const t of Object.values(a.tex)) t.dispose()
  for (const s of Object.values(a.spines)) s.texture.dispose()
  for (const g of [a.tile, a.feverTile, ...Object.values(a.items)]) g.dispose()
  a.itemMaterial.dispose()
  for (const root of [a.stage, a.gate, ...Object.values(a.carts)]) disposeTree(root)
}

export function disposeTree(root: THREE.Object3D) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh
    mesh.geometry?.dispose()
    for (const m of [mesh.material ?? []].flat()) m.dispose()
    if (o instanceof THREE.InstancedMesh) o.dispose()
  })
}
