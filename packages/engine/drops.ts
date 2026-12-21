import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { isCoin } from '../simulation/coin'
import { type DropKind, isDrop } from '../simulation/drops'
import { isKino } from '../simulation/kino'
import type { Match, Point } from '../simulation/types'

const colors = { ammo: 0x52ffad, double: 0xffd244, purge: 0xc88aff, repair: 0x52e5ff }
const gold = 0xffb637,
  bright = 0xffe596,
  shadow = 0x894417,
  dark = 0x251633

/** Small solid metal charms. Meshes are built once per kind, with the different
 * enamel colors folded into a single vertex buffer and one material. */
function charm(kind: DropKind) {
  const parts: T.BufferGeometry[] = []
  function part(g: T.BufferGeometry, tint: number, x = 0, y = 0, z = 0, turn = 0) {
    g.rotateZ(turn)
    g.translate(x, y, z)
    const geo = g.index ? g.toNonIndexed() : g
    if (geo !== g) g.dispose()
    const rgb = new T.Color(tint)
    const count = geo.getAttribute('position').count
    const data = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) rgb.toArray(data, i * 3)
    geo.setAttribute('color', new T.BufferAttribute(data, 3))
    parts.push(geo)
  }
  function block(
    tint: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    angle = 0,
  ) {
    part(new T.BoxGeometry(w, h, d), tint, x, y, z, angle)
  }
  function slab(tint: number, shape: T.Shape, z: number, depth: number, bevel = 0.018) {
    part(
      new T.ExtrudeGeometry(shape, {
        depth,
        steps: 1,
        bevelSegments: 2,
        bevelSize: bevel,
        bevelThickness: bevel,
        curveSegments: 10,
      }),
      tint,
      0,
      0,
      z,
    )
  }
  function disc(tint: number, x: number, y: number, z: number, r: number, h: number) {
    part(new T.CylinderGeometry(r, r, h, 32).rotateX(Math.PI / 2), tint, x, y, z)
  }
  function polygon(points: number[][]) {
    const s = new T.Shape()
    s.moveTo(points[0][0], points[0][1])
    for (const [x, y] of points.slice(1)) s.lineTo(x, y)
    s.closePath()
    return s
  }
  if (kind === 'purge') {
    const skull = new T.Shape()
    skull.moveTo(-0.18, -0.29)
    skull.lineTo(-0.2, -0.166)
    skull.quadraticCurveTo(-0.35, -0.145, -0.315, 0.006)
    skull.bezierCurveTo(-0.44, 0.49, 0.44, 0.49, 0.315, 0.006)
    skull.quadraticCurveTo(0.35, -0.145, 0.2, -0.166)
    skull.lineTo(0.18, -0.29)
    skull.closePath()
    for (const s of [-1, 1]) {
      const hole = new T.Path()
      hole.absellipse(0.148 * s, 0.024, 0.108, 0.078, 0, Math.PI * 2, false, 0.31 * s)
      skull.holes.push(hole)
      disc(dark, 0.148 * s, 0.024, 0.087, 0.126, 0.036)
      disc(colors.purge, 0.148 * s, 0.024, 0.111, 0.033, 0.018)
      block(dark, s * 0.069, -0.261, 0.182, 0.024, 0.112, 0.044)
    }
    slab(gold, skull, -0.14, 0.306, 0.023)
    slab(
      dark,
      polygon([
        [-0.05, -0.169],
        [0.05, -0.169],
        [0, -0.063],
      ]),
      0.192,
      0.012,
      0.004,
    )
    for (const s of [-1, 1]) block(bright, 0.137 * s, 0.144, 0.185, 0.213, 0.029, 0.028, 0.29 * s)
  } else if (kind === 'double') {
    disc(shadow, -0.113, 0.079, -0.135, 0.329, 0.115)
    disc(gold, -0.113, 0.079, -0.065, 0.323, 0.048)
    disc(gold, 0.032, -0.023, 0.032, 0.359, 0.136)
    disc(shadow, 0.032, -0.023, 0.102, 0.293, 0.019)
    disc(dark, 0.032, -0.023, 0.116, 0.264, 0.024)
    part(new T.TorusGeometry(0.326, 0.021, 6, 40), bright, 0.032, -0.023, 0.095)
    for (const s of [-1, 1]) block(bright, -0.099, -0.029, 0.148, 0.137, 0.045, 0.061, s * 0.78)
    const two = new T.Shape()
    two.moveTo(0.011, 0.084)
    two.bezierCurveTo(0.023, 0.217, 0.241, 0.192, 0.213, 0.05)
    two.quadraticCurveTo(0.205, 0.012, 0.104, -0.113)
    two.lineTo(0.225, -0.113)
    two.lineTo(0.225, -0.164)
    two.lineTo(0.008, -0.164)
    two.lineTo(0.008, -0.117)
    two.lineTo(0.146, 0.047)
    two.bezierCurveTo(0.205, 0.123, 0.074, 0.151, 0.068, 0.076)
    two.closePath()
    slab(bright, two, 0.129, 0.039, 0.008)
  } else if (kind === 'repair') {
    const wrench = polygon([
      [-0.064, -0.39],
      [0.064, -0.39],
      [0.073, 0.071],
      [0.177, 0.153],
      [0.184, 0.316],
      [0.122, 0.394],
      [0.096, 0.387],
      [0.096, 0.202],
      [-0.096, 0.202],
      [-0.096, 0.387],
      [-0.122, 0.394],
      [-0.184, 0.316],
      [-0.177, 0.153],
      [-0.073, 0.071],
    ])
    slab(gold, wrench, -0.071, 0.142, 0.019)
    block(shadow, 0, -0.121, 0.091, 0.062, 0.29, 0.014)
    block(colors.repair, 0, -0.121, 0.103, 0.031, 0.258, 0.012)
    disc(dark, 0, -0.333, 0.091, 0.038, 0.02)
    disc(bright, 0, -0.333, 0.106, 0.019, 0.017)
    for (const g of parts) g.rotateZ(-0.59)
    part(new T.TorusGeometry(0.145, 0.053, 6, 16), bright, -0.142, 0.121, -0.111)
    for (let j = 0; j < 8; j++) {
      const a = (Math.PI * j) / 4
      block(
        gold,
        -0.142 + 0.185 * Math.cos(a),
        0.121 + 0.185 * Math.sin(a),
        -0.11,
        0.111,
        0.092,
        0.101,
        a,
      )
    }
  } else {
    // Lidded supply case with a bright embossed transport insignia.
    block(shadow, 0, -0.061, 0, 0.681, 0.404, 0.384)
    block(gold, 0, -0.068, 0, 0.638, 0.334, 0.415)
    block(dark, 0, -0.055, 0.214, 0.438, 0.267, 0.035)
    block(bright, 0, 0.167, 0, 0.754, 0.118, 0.466)
    block(shadow, 0, 0.099, 0, 0.749, 0.027, 0.458)
    block(bright, 0, -0.254, 0, 0.719, 0.049, 0.417)
    block(gold, 0, 0.324, 0, 0.304, 0.057, 0.096)
    for (const s of [-1, 1]) {
      block(gold, s * 0.137, 0.271, 0, 0.042, 0.119, 0.089)
      block(bright, s * 0.271, -0.053, 0, 0.047, 0.426, 0.448)
      block(dark, s * 0.267, 0.081, 0.244, 0.083, 0.112, 0.033)
    }
    for (const x of [-0.113, 0, 0.113]) block(colors.ammo, x, -0.056, 0.236, 0.061, 0.153, 0.033, -0.293)
  }
  const geometry = mergeGeometries(parts)
  parts.forEach((g) => g.dispose())
  return geometry
}

function buildDrop(kind: DropKind) {
  const group = new T.Group()
  group.name = 'Drop-' + kind
  const icon = new T.Mesh(
    charm(kind),
    new T.ShaderMaterial({
      vertexColors: true,
      vertexShader: `varying vec3 tint,n;
    void main(){
      tint=color; n=normalize(normalMatrix*normal);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
      fragmentShader: `varying vec3 tint,n;
    void main(){
      vec3 normal=normalize(n);
      float soft=dot(normal,vec3(-.39,.72,.58));
      float rim=pow(1.-abs(normal.z),2.);
      float glint=pow(max(0.,dot(normal,normalize(vec3(-.43,.31,1.)))),16.);
      vec3 c=tint*(.72+.54*soft)+vec3(1.,.81,.39)*(rim*.65+glint*.38);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
    }),
  )
  group.add(icon)
  const time = { value: 0 }
  function glow(ground: boolean) {
    const m = new T.Mesh(
      new T.PlaneGeometry(ground ? 1.49 : 1.78, ground ? 1.49 : 1.78),
      new T.ShaderMaterial({
        uniforms: { time, tint: { value: new T.Color(colors[kind]) } },
        defines: ground ? { GROUND: 1 } : {},
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        vertexShader: `varying vec2 v;
        void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `varying vec2 v;uniform vec3 tint;uniform float time;
        void main(){
          float d=length(v);
          float a=pow(1.-min(d,1.),2.)*.73;
          #ifdef GROUND
            a+=.37*(1.-smoothstep(.008,.033,abs(d-.54)));
            float angle=atan(v.y,v.x);
            a+=.47*step(.26,sin(angle*4.-time*1.32))*(1.-smoothstep(.01,.039,abs(d-.62)));
          #else
            for(int i=0;i<12;i++){
              float k=float(i);
              float age=fract(time*.47+k*.618);
              vec2 pos=vec2(sin(k*33.1+age*.43)*.59,age*1.55-.72);
              float r=length((v-pos)*vec2(1.,.7));
              a+=sin(age*3.14159)*(1.-smoothstep(.004,.031,r));
            }
          #endif
          gl_FragColor=vec4(tint,a);
          #include <colorspace_fragment>
        }`,
      }),
    )
    group.add(m)
    return m
  }
  const aura = glow(false),
    pool = glow(true)
  pool.rotation.x = -Math.PI / 2
  pool.position.y = 0.045
  return { group, icon, aura, time }
}

/** Slot pools grow only with simultaneous drops, even on long survival runs. */
export function dropDisplay(scene: T.Scene) {
  const pools = new Map<DropKind, ReturnType<typeof buildDrop>[]>()
  return (s: Match, me: Point, cam: T.Camera, t: number) => {
    for (const pool of pools.values()) for (const item of pool) item.group.visible = false
    for (const q of s.pickups) {
      if (q.cd || !isDrop(q.kind)) continue
      if (!isKino(s) && !isCoin(s) && Math.abs((q.deck ?? 0) - (me.deck ?? 0)) > 0.65) continue
      if (Math.hypot(q.x - me.x, q.z - me.z) > 34) continue
      const pool = pools.get(q.kind) ?? []
      let item = pool.find((v) => !v.group.visible)
      if (!item) {
        item = buildDrop(q.kind)
        pool.push(item)
        pools.set(q.kind, pool)
        scene.add(item.group)
      }
      const { group, icon, aura, time } = item
      group.visible = true
      group.position.set(q.x, q.deck ?? 0, q.z)
      const angle = Math.atan2(cam.position.x - q.x, cam.position.z - q.z)
      const phase = t * 2.4 + q.x * 0.53 + q.z * 0.11
      icon.position.y = 0.78 + (t ? 0.062 * Math.sin(phase) : 0)
      icon.rotation.set(
        0.11,
        angle + (t ? 0.46 * Math.sin(phase * 0.72) : 0.18),
        0.051 * Math.cos(phase),
        'YXZ',
      )
      aura.position.y = icon.position.y
      aura.quaternion.copy(cam.quaternion)
      time.value = t
    }
  }
}
