import {
  AnimationState,
  AnimationStateData,
  AtlasAttachmentLoader,
  ClippingAttachment,
  MeshAttachment,
  RegionAttachment,
  Skeleton,
  SkeletonBinary,
  SkeletonClipping,
  type SkeletonData,
  type Texture,
  TextureAtlas,
} from '@esotericsoftware/spine-core'
import * as THREE from 'three'

export interface SpineAsset {
  data: SkeletonData
  texture: THREE.Texture
}

function ok(r: Response) {
  if (!r.ok) throw new Error(`${r.url}: ${r.status}`)
  return r
}

export async function loadSpine(
  url: (file: string) => string,
  name: string,
  loadTexture: (path: string) => Promise<THREE.Texture>,
): Promise<SpineAsset> {
  const [atlasText, skel, texture] = await Promise.all([
    fetch(url(`${name}.atlas`)).then((r) => ok(r).text()),
    fetch(url(`${name}.skel`)).then((r) => ok(r).arrayBuffer()),
    loadTexture(url(`${name}.png`)),
  ])
  const atlas = new TextureAtlas(atlasText)
  // The core runtime only asks a page texture for its size, so three.js can own the real one.
  const stub = {
    getImage: () => texture.image,
    setFilters() {},
    setWraps() {},
    dispose() {},
  } as unknown as Texture
  for (const page of atlas.pages) page.setTexture(stub)
  return {
    data: new SkeletonBinary(new AtlasAttachmentLoader(atlas)).readSkeletonData(new Uint8Array(skel)),
    texture,
  }
}

const MAX_VERTS = 12_000
const QUAD = [0, 1, 2, 2, 3, 0]

/** Draws a Spine 4.1 skeleton as one dynamic mesh with premultiplied alpha. One unit is 100 skeleton pixels. */
export class SpineMesh extends THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  readonly skeleton: Skeleton
  readonly state: AnimationState
  private readonly clipper = new SkeletonClipping()
  private readonly world = new Float32Array(4096)
  private readonly pos = new THREE.BufferAttribute(new Float32Array(MAX_VERTS * 3), 3)
  private readonly uv = new THREE.BufferAttribute(new Float32Array(MAX_VERTS * 2), 2)
  private readonly col = new THREE.BufferAttribute(new Float32Array(MAX_VERTS * 4), 4)
  private readonly idx = new THREE.BufferAttribute(new Uint16Array(MAX_VERTS * 3), 1)

  constructor(asset: SpineAsset) {
    super(
      new THREE.BufferGeometry(),
      new THREE.ShaderMaterial({
        uniforms: { map: { value: asset.texture }, glow: { value: 0 } },
        vertexShader: `attribute vec4 tint; varying vec4 vTint; varying vec2 vUv;
        void main() { vTint = tint; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform sampler2D map; uniform float glow; varying vec4 vTint; varying vec2 vUv;
        void main() { vec4 c = texture2D(map, vUv) * vTint; if (c.a < 0.004) discard; gl_FragColor = vec4(c.rgb + glow * c.a * vec3(0.18, 0.2, 0.22), c.a); }`,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        blendSrcAlpha: THREE.OneFactor,
        blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
      }),
    )
    for (const a of [this.pos, this.uv, this.col, this.idx]) a.setUsage(THREE.DynamicDrawUsage)
    this.geometry.setAttribute('position', this.pos)
    this.geometry.setAttribute('uv', this.uv)
    this.geometry.setAttribute('tint', this.col)
    this.geometry.setIndex(this.idx)
    this.frustumCulled = false
    this.renderOrder = 20
    this.skeleton = new Skeleton(asset.data)
    this.state = new AnimationState(new AnimationStateData(asset.data))
  }

  play(name: string, loop = true) {
    this.state.setAnimation(0, name, loop)
  }
  queue(name: string, loop = true) {
    this.state.addAnimation(0, name, loop, 0)
  }

  update(dt: number) {
    this.state.update(dt)
    this.pose()
  }

  /** Applies the current animation state and rebuilds the vertex buffers. */
  pose() {
    this.state.apply(this.skeleton)
    this.skeleton.updateWorldTransform()
    let v = 0,
      n = 0
    const { pos, uv, col, idx, clipper, world, skeleton } = this
    for (const slot of skeleton.drawOrder) {
      const at = slot.getAttachment()
      if (!slot.bone.active) {
        clipper.clipEndWithSlot(slot)
        continue
      }
      if (at instanceof ClippingAttachment) {
        clipper.clipStart(slot, at)
        continue
      }
      const a = slot.color.a * skeleton.color.a
      let count = 0,
        tris: ArrayLike<number> = QUAD,
        uvs: ArrayLike<number> = []
      let alpha = 0,
        r = 0,
        g = 0,
        b = 0
      if (at instanceof RegionAttachment) {
        at.computeWorldVertices(slot, world, 0, 2)
        count = 4
        uvs = at.uvs
      } else if (at instanceof MeshAttachment) {
        at.computeWorldVertices(slot, 0, at.worldVerticesLength, world, 0, 2)
        count = at.worldVerticesLength >> 1
        uvs = at.uvs
        tris = at.triangles
      }
      if (count && at) {
        const c = (at as RegionAttachment | MeshAttachment).color
        alpha = a * c.a
        r = slot.color.r * c.r * alpha
        g = slot.color.g * c.g * alpha
        b = slot.color.b * c.b * alpha
      }
      if (alpha > 0.003 && count) {
        const additive = slot.data.blendMode === 1
        const first = v
        if (clipper.isClipping()) {
          clipper.clipTriangles(
            world,
            count * 2,
            tris as number[],
            tris.length,
            uvs as number[],
            slot.color,
            slot.color,
            false,
          )
          const cv = clipper.clippedVertices,
            ct = clipper.clippedTriangles
          for (let i = 0; i < cv.length && v < MAX_VERTS; i += 8, v++) {
            pos.setXYZ(v, cv[i] / 100, cv[i + 1] / 100, 0)
            uv.setXY(v, cv[i + 6], cv[i + 7])
            col.setXYZW(v, r, g, b, additive ? 0 : alpha)
          }
          for (let i = 0; i < ct.length; i++) idx.setX(n++, first + ct[i])
        } else {
          for (let i = 0; i < count && v < MAX_VERTS; i++, v++) {
            pos.setXYZ(v, world[i * 2] / 100, world[i * 2 + 1] / 100, 0)
            uv.setXY(v, uvs[i * 2], uvs[i * 2 + 1])
            col.setXYZW(v, r, g, b, additive ? 0 : alpha)
          }
          for (let i = 0; i < tris.length; i++) idx.setX(n++, first + tris[i])
        }
      }
      clipper.clipEndWithSlot(slot)
    }
    clipper.clipEnd()
    this.geometry.setDrawRange(0, n)
    pos.needsUpdate = uv.needsUpdate = col.needsUpdate = idx.needsUpdate = true
  }

  dispose() {
    this.geometry.dispose()
    this.material.dispose()
  }
}
