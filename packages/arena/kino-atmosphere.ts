import * as T from 'three'
import { powerName } from '../simulation/kino'
import type { Match } from '../simulation/types'

/** A cone between the rear projector lens and the screen with a soft edge.
 * The screen counter advances in simulation time, including in online play. */
export function projection(root: T.Group, textures: Set<T.Texture>) {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const ctx = canvas.getContext('2d')!
  const map = new T.CanvasTexture(canvas)
  textures.add(map)
  map.colorSpace = T.SRGBColorSpace
  map.generateMipmaps = false
  map.minFilter = T.LinearFilter
  const leader = new T.Mesh(new T.PlaneGeometry(14.78, 5.99), new T.MeshBasicMaterial({ map }))
  leader.position.set(0, 6.02, -24.661)
  const beam = new T.Mesh(
    new T.CylinderGeometry(0.088, 3.14, 34.68, 32, 1, true),
    new T.ShaderMaterial({
      blending: T.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      side: T.DoubleSide,
      uniforms: { time: { value: 0 } },
      vertexShader: `varying vec2 v;varying float fade;
   void main(){
    v=uv;
    vec4 view=modelViewMatrix*vec4(position,1.);
    fade=abs(dot(normalize(normalMatrix*normal),normalize(view.xyz)));
    gl_Position=projectionMatrix*view;
   }`,
      fragmentShader: `varying vec2 v;varying float fade;uniform float time;
   void main(){
    float energy=(.029+.12*pow(v.y,4.))*smoothstep(.0,.58,fade);
    float rays=.84+.16*sin(v.x*176.+time*.5)+.08*cos(v.x*503.);
    gl_FragColor=vec4(.58,.78,1.,energy*rays);
   }`,
    }),
  )
  beam.rotation.x = Math.PI / 2
  beam.position.set(0, 6.1, -7.21)
  root.add(leader, beam)
  let frame = -1
  return (s: Match, t: number, power: boolean) => {
    leader.visible = beam.visible = power
    if (!power) return
    const powerStart = s.stations.find((q) => q.name === powerName)?.openedAt ?? 0
    const now = t === 0 ? 0 : Math.max(0, Math.floor((s.tick - powerStart) / 5))
    if (frame === now) return
    frame = now
    beam.material.uniforms.time.value = t
    ctx.save()
    ctx.fillStyle = '#14191b'
    ctx.fillRect(0, 0, 1024, 512)
    ctx.translate(512 + Math.sin(now * 4) * 2.5, 256 + Math.cos(now * 21) * 1.6)
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 586)
    g.addColorStop(0, '#e6e2cb')
    g.addColorStop(0.68, '#a2a898')
    g.addColorStop(1, '#373d3b')
    ctx.fillStyle = g
    ctx.fillRect(-495, -252, 990, 504)
    const phase = now % 192
    if (phase < 84) {
      // Corporate demonstration reel spliced into the countdown. Fade through
      // silver nitrate grain at the cut, retaining the mechanical film weave.
      ctx.fillStyle = '#24143c'
      ctx.fillRect(-496, -252, 992, 504)
      ctx.strokeStyle = '#a989cc'
      ctx.lineWidth = 2
      ctx.strokeRect(-472, -227, 944, 454)
      ctx.fillStyle = '#d5c9e2'
      ctx.textAlign = 'center'
      ctx.font = 'bold 30px monospace'
      ctx.fillText('R E S E A R C H    D I V I S I O N', 0, -160)
      ctx.font = 'bold 103px sans-serif'
      ctx.fillText('MISSILIS', 51, -4)
      ctx.font = 'bold 35px sans-serif'
      ctx.fillText('I N D U S T R Y', 51, 49)
      for (const side of [-1, 1]) {
        ctx.save()
        ctx.translate(-306, -27)
        ctx.scale(side, 1)
        for (const points of [
          [
            [0, -42],
            [70, -73],
            [70, 36],
            [45, 49],
            [45, -31],
            [0, -11],
          ],
          [
            [0, 4],
            [32, -9],
            [32, 59],
            [16, 69],
            [16, 23],
            [0, 30],
          ],
        ]) {
          ctx.beginPath()
          for (const [x, y] of points) ctx.lineTo(x, y)
          ctx.closePath()
          ctx.fill()
        }
        ctx.restore()
      }
      ctx.fillStyle = '#b497e0'
      ctx.fillRect(-380, 103, 760, 2)
      ctx.font = 'bold 29px monospace'
      const stage = s.stations.find((q) => q.device === 'pad')
      const status =
        (stage?.until ?? 0) > s.tick
          ? 'RECHARGING'
          : stage?.linked
            ? 'LINK ESTABLISHED'
            : stage?.uses
              ? 'LINK AT LOBBY'
              : 'TRANSIT TRIAL'
      ctx.fillText('REEL 09   /   ' + status, 0, 177)
      ctx.fillStyle = '#fff1'
      for (let i = 0; i < 84; i++) ctx.fillRect(-498, -252 + 6 * i, 996, 1)
    } else {
      ctx.fillStyle = '#272a2675'
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.arc(0, 0, 590, -Math.PI / 2, ((now % 12) / 6) * Math.PI - Math.PI / 2)
      ctx.fill()
      ctx.fillStyle = '#212425'
      ctx.fillRect(-2, -255, 4, 510)
      ctx.fillRect(-505, -2, 1010, 4)
      ctx.strokeStyle = '#f1e9d1'
      ctx.lineWidth = 5
      for (const r of [171, 195]) {
        ctx.beginPath()
        ctx.arc(0, 0, r, 0, Math.PI * 2)
        ctx.stroke()
      }
      ctx.font = 'bold 324px sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(String(9 - Math.floor((phase - 84) / 12)), 0, 116)
      ctx.font = 'bold 24px monospace'
      ctx.fillText('AKT   ' + String(s.round).padStart(2, '0'), -364, 192)
      ctx.fillText('35 MM', 364, -176)
    }
    ctx.fillStyle = '#20160456'
    for (let i = 0; i < 46; i++) {
      const x = Math.sin(i * 83.3 + now * 4) * 501
      ctx.fillRect(x, Math.cos(i * 61.1 - now) * 253, 1 + (i % 3), i < 4 ? 500 : 1 + (i % 7))
    }
    ctx.restore()
    leader.material.color.setScalar(0.81 + 0.06 * Math.sin(now * 24))
    map.needsUpdate = true
  }
}

export function dust(root: T.Group, count: number) {
  const geometry = new T.BufferGeometry()
  const points = new Float32Array(count * 3)
  for (let i = 0; i < points.length; i++) points[i] = (Math.sin((i + 1) * 193.1) * 9346) % 1
  geometry.setAttribute('position', new T.BufferAttribute(points, 3))
  const m = new T.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `uniform float time;varying float amount;
   void main(){
    vec3 p=position*vec3(13.,5.,13.)+vec3(time*.13,.05*time,.15*time);
    vec3 d=mod(p-cameraPosition+vec3(13.,5.,13.),vec3(26.,10.,26.))-vec3(13.,5.,13.);
    d.x+=.23*sin(time*.7+position.y*86.);
    vec4 eye=viewMatrix*vec4(d+cameraPosition,1.);
    amount=(1.-smoothstep(6.,12.,length(d)))*(.31+.19*sin(time+position.z*93.));
    gl_Position=projectionMatrix*eye;
    gl_PointSize=clamp(9./max(1.,-eye.z),1.,3.6);
   }`,
    fragmentShader: `varying float amount;
   void main(){gl_FragColor=vec4(.85,.77,.6,amount*(1.-smoothstep(.16,.5,length(gl_PointCoord-.5))));}`,
  })
  const cloud = new T.Points(geometry, m)
  cloud.frustumCulled = false
  root.add(cloud)
  return (t: number) => {
    m.uniforms.time.value = t
  }
}
