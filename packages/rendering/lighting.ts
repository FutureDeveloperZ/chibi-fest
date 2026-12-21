import * as T from 'three'
import type { GameEvent } from '../simulation/types'
import { weapons } from '../simulation/weapons'
import { deckOcclusion, span } from './decks'

const bins = 32
/** Line of sight on the ground plane from (ax, az) to (bx, bz). */
export type Sight = (ax: number, az: number, bx: number, bz: number) => boolean

// Keep the light count fixed. Adding/removing lights during a burst recompiles materials.
export class MuzzleLights {
  readonly slots = Array.from({ length: 3 }, () => ({
    light: new T.PointLight(0xffaf62, 0, 5),
    pulse: new T.Vector4(0, 0, 0, 0),
    color: new T.Color(0),
    age: 1,
    duration: 0,
    owner: -1,
  }))
  readonly uniforms = {
    muzzle: { value: this.slots.map((s) => s.pulse) },
    warmth: { value: this.slots.map((s) => s.color) },
    circuit: { value: new T.Vector3(1, 1, 1) },
    brightness: { value: 1 },
    deckMask: { value: null as T.DataTexture | null },
    deckPlanes: { value: new T.Vector2(1000, 1000) },
    // Distance each flash reaches along 32 compass bins before a wall stops it.
    reach: { value: new Float32Array(this.slots.length * bins).fill(99) },
  }
  constructor(
    scene?: T.Scene,
    private local = -1,
    private surfaces?: {
      constrainMuzzle(eye: T.Vector3, source: T.Vector3): void
    },
    map?: number,
  ) {
    if (map === 1 || map === 2) {
      const { texture, planes } = deckOcclusion(map)
      this.uniforms.deckMask.value = texture
      this.uniforms.deckPlanes.value = planes
    }
    for (const slot of this.slots) scene?.add(slot.light)
  }
  dispose() {
    this.uniforms.deckMask.value?.dispose()
    this.uniforms.deckMask.value = null
  }
  fire(e: GameEvent, sight?: Sight) {
    if (!e.weapon) return
    const remote = this.slots[1].age >= this.slots[2].age ? 1 : 2
    const index = e.id === this.local ? 0 : remote
    const slot = this.slots[index]
    const profile = weapons[e.weapon].flash
    this.measure(index, e.x, e.z, profile.radius, sight)
    slot.age = -1
    slot.duration = profile.duration
    slot.owner = e.id
    slot.light.position.set(e.x, e.y ?? 1.42, e.z)
    slot.light.color.setHex(profile.color)
    slot.light.distance = profile.radius
  }
  private measure(index: number, x: number, z: number, radius: number, sight?: Sight) {
    const reach = this.uniforms.reach.value
    for (let i = 0; i < bins; i++) {
      const a = (i / bins) * Math.PI * 2,
        dx = Math.cos(a),
        dz = Math.sin(a)
      let lo = 0,
        hi = radius
      // Probe the full radius first. Open space is the common case.
      if (sight && !sight(x, z, x + dx * hi, z + dz * hi)) {
        for (let k = 0; k < 6; k++) {
          const mid = (lo + hi) / 2
          if (sight(x, z, x + dx * mid, z + dz * mid)) lo = mid
          else hi = mid
        }
      } else lo = radius
      reach[index * bins + i] = lo
    }
  }
  update(dt: number, t: number, reduced: boolean, brightness: number, eye: T.Camera) {
    const u = this.uniforms
    u.brightness.value = brightness
    u.circuit.value.set(flicker(t, 1, reduced), flicker(t, 2, reduced), flicker(t, 3, reduced))
    for (const s of this.slots) {
      const { light } = s
      s.age = s.age < 0 ? 0 : s.age + dt
      if (s.owner === this.local && s.age < s.duration) {
        light.position.set(0.14, -0.12, -0.25).applyQuaternion(eye.quaternion).add(eye.position)
        this.surfaces?.constrainMuzzle(eye.position, light.position)
      }
      const strength = s.age < s.duration ? (1 - s.age / s.duration) ** 2 * (reduced ? 0.08 : 1) : 0
      light.intensity = strength * light.distance * 1.7
      s.pulse.set(light.position.x, light.position.y, light.position.z, light.distance)
      s.color.copy(light.color).multiplyScalar(strength)
    }
  }
}

// Brief voltage dips with circuit-specific periods and a slower recovery.
export function flicker(t: number, seed: number, reduced: boolean) {
  if (reduced || !t) return 1
  const clock = t + seed * 1.7
  const period = 4 + seed * 0.97
  const phase = clock % period
  const offset = 0.7 + 0.55 * Math.sin(Math.floor(clock / period) * 7.91 + seed)
  const elapsed = phase - offset
  if (elapsed < 0 || elapsed > 0.62) return 1
  const dip = (x: number) => (x < 0 ? 0 : Math.min(1, x * 32) * Math.exp(-x * 8))
  return 1 - 0.58 * dip(elapsed) - 0.35 * dip(elapsed - 0.22)
}

export const lightShader = `
uniform vec4 muzzle[3];
uniform vec3 warmth[3],circuit;
uniform float brightness;
uniform float reach[96];
uniform sampler2D deckMask;
uniform vec2 deckPlanes;
bool crossesDeck(vec3 site, vec3 delta){
  if(abs(delta.y)<.0001)return false;
  for(int j=0;j<2;j++){
    float t=(deckPlanes[j]-site.y)/delta.y;
    if(t>0. && t<1.){
      vec2 uv=(site.xz+delta.xz*t)/${span}.0+.5;
      if(texture2D(deckMask,uv)[j]>.5)return true;
    }
  }
  return false;
}
vec3 illuminate(vec3 c,vec3 site,vec3 n,vec3 grade,float lamp){
  // Different banks of lamps feed adjoining pools of baked light.
  vec3 zone=sin(site.xzx*vec3(.32,.39,.21)+site.zzx*vec3(.11,.07,.24)+vec3(0.,2.,4.));
  vec3 weights=pow(max(zone,vec3(0.)),vec3(3.));
  float voltage=dot(weights,vec3(1.)-circuit)/max(1.,dot(weights,vec3(1.)));
  vec3 lit=c*mix(grade,vec3(.96),lamp)*(1.-voltage*mix(.63,1.,lamp));
  for(int i=0;i<3;i++){
    if(warmth[i].r<=0. && warmth[i].g<=0. && warmth[i].b<=0.)continue;
    vec3 delta=muzzle[i].xyz-site;
    float d2=max(.001,dot(delta,delta));
    if(d2>=muzzle[i].w*muzzle[i].w || crossesDeck(site,delta))continue;
    // Walls stop light: clip to the distance this shot reached in that direction.
    float bin=fract(atan(-delta.z,-delta.x)/6.2831853)*32.;
    int b0=int(floor(bin));
    int b1=(b0+1)%32;
    float limit=mix(reach[i*32+b0],reach[i*32+b1],fract(bin))+.45;
    float shadow=1.-smoothstep(limit-.35,limit,length(delta.xz));
    float falloff=max(0.,1.-d2/(muzzle[i].w*muzzle[i].w))*shadow;
    float diffuse=max(0.,dot(n,delta)*inversesqrt(d2));
    lit+=warmth[i]*(.055+sqrt(max(c,vec3(0.))))*(3.6*falloff*falloff*diffuse/(1.+d2));
  }
  return lit*brightness;
}`
