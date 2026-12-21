import * as T from 'three'
import type { Lineup } from './layout'

// Radial profile of the turned, lacquered pedestal. Bands use vertex colours so the
// centre pedestal and party stands share a single draw call for their metalwork.
function bevels() {
  const rings = [
    [0, -0.128, 0x111543],
    [0.74, -0.128, 0x232051],
    [0.757, -0.111, 0x6366a5],
    [0.755, -0.101, 0xbeb4f4],
    [0.742, -0.095, 0x252056],
    [0.74, -0.078, 0x452369],
    [0.741, -0.075, 0x45ceff],
    [0.741, -0.057, 0xd6feff],
    [0.746, -0.054, 0x4d72dc],
    [0.754, -0.052, 0x272056],
    [0.754, -0.03, 0x39317b],
    [0.749, -0.026, 0xff99c9],
    [0.746, -0.02, 0xffdbb4],
    [0.735, -0.016, 0x89566e],
    [0.723, -0.014, 0x8d60a0],
    [0.712, -0.009, 0xfbf3ff],
    [0.702, 0, 0x8acfff],
    [0.695, 0, 0x33337b],
  ]
  const geometry = new T.LatheGeometry(
    rings.map(([r, y]) => new T.Vector2(r, y)),
    96,
  )
  const colors: number[] = []
  const c = new T.Color()
  for (let i = 0; i <= 96; i++) {
    const a = (i * Math.PI) / 48
    const glint = Math.abs(Math.sin(a * 3 + 0.95)) ** 18
    for (const [, , hex] of rings) {
      c.setHex(hex).multiplyScalar(0.76 + 0.25 * Math.cos(a * 5) + glint * 0.8)
      colors.push(c.r, c.g, c.b)
    }
  }
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  return geometry
}

export function stage(group: T.Group, time: T.IUniform<number>) {
  const hq = { value: 1 }
  const metal = new T.InstancedMesh(
    bevels(),
    new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    4,
  )
  const top = new T.InstancedMesh(
    new T.CircleGeometry(0.697, 96).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      uniforms: { time, hq },
      vertexShader: /* glsl */ `
        varying vec2 v;
        varying float hero;
        void main(){
          v=position.xz/.697;
          hero=step(.95,instanceMatrix[0].x);
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 v;
        varying float hero;
        uniform float time,hq;
        float line(float x,float target,float w){
          float edge=max(fwidth(x)*.55,.0001);
          return 1.-smoothstep(w-edge,w+edge,abs(x-target));
        }
        void main(){
          float r=length(v);
          float a=atan(v.y,v.x+.0001);
          float flower=cos(5.*a+time*.18);
          vec3 neon=mix(vec3(1.,.41,.79),vec3(.27,1.,1.),hero);
          vec3 col=mix(vec3(.23,.09,.34),vec3(.035,.18,.56),hero);
          col+=neon*(1.-smoothstep(.04,.91,r))*(.28+.68*hero);
          col+=neon*(line(r,.59+.09*flower,.017)*.32 + line(r,.57-.1*flower,.006)*.27);
          col+=neon*(line(r,.776,.008)*.55+line(r,.9,.018)*.73+line(r,.985,.014));
          col+=neon*line(r,.84,.022)*smoothstep(.05,.28,cos(a*64.+time*1.4))*.53;
          col+=vec3(.75,.95,1.)*line(r,.938,.009)*smoothstep(.3,.89,cos(8.*a-time));
          col*=1.-.48*hero*(1.-smoothstep(.06,.43,length(v*vec2(.85,1.54))));
          col+=vec3(.54,.74,.99)*exp(-abs(r-.92)*18.)*(.55+.15*sin(time*2.));
          if(hq>.5){
            vec3 energy=mix(vec3(.46,.31,.99),vec3(.1,.86,1.),hero);
            col=vec3(.024,.037,.062)+energy*(.26+.84*hero)*(1.-smoothstep(.16,.87,r));
            col+=energy*(.14+.64*hero)*exp(-abs(r-.87)*10.);
            col+=energy*(.5*line(r,.74,.007)+.92*line(r,.96,.011));
            col+=energy*line(r,.85,.027)*smoothstep(.12,.44,cos(a*48.+time*.67))*.71;
            col+=vec3(.52,.68,.8)*line(r,.91,.003);
            col+=energy*.22*(line(r,.49,.006)+line(r,.36,.004));
            col+=vec3(.89,.96,1.)*line(r,.948,.024)*smoothstep(.905,.92,sin(a*4.+time*.35));
            col*=1.-.69*hero*(1.-smoothstep(.07,.42,length(v*vec2(.8,1.6))));
          }
          gl_FragColor=vec4(col,1.);
          #include <colorspace_fragment>
        }`,
    }),
    4,
  )
  const m = new T.Matrix4()
  const contact = new T.InstancedMesh(
    new T.PlaneGeometry(2.85, 2.85).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `
        varying vec2 st;
        varying float center;
        void main(){
          st=uv; center=step(.95,instanceMatrix[0].x);
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        varying vec2 st;
        varying float center;
        void main(){
          float r=length(st-.5)*2.;
          float energy=exp(-abs(r-.52)*18.);
          vec3 aura=mix(vec3(.14,.04,.44),vec3(.025,.59,1.),center);
          gl_FragColor=vec4(vec3(.013,.017,.039)+aura*energy*.9,.91*(1.-smoothstep(.27,.99,r)));
          #include <colorspace_fragment>
        }`,
    }),
    4,
  )
  contact.renderOrder = -3
  for (const part of [metal, top, contact]) part.frustumCulled = false
  const receiver = new T.Mesh(
    new T.CircleGeometry(0.697, 64).rotateX(-Math.PI / 2),
    new T.ShadowMaterial({ color: 0x20316e, opacity: 0.38, depthWrite: false }),
  )
  receiver.position.y = 0.001
  receiver.receiveShadow = true
  group.add(metal, top, receiver, contact)
  return (layout: Lineup, command: boolean, showSquad: boolean) => {
    hq.value = command ? 1 : 0
    contact.visible = command
    const slots = showSquad ? layout.positions : []
    for (const batch of [metal, top, contact]) {
      batch.count = slots.length + 1
      m.identity()
      if (batch === contact) m.setPosition(0, -0.132, 0)
      batch.setMatrixAt(0, m)
      slots.forEach(({ x, z, scale }, i) => {
        const radius = scale * 0.87
        batch.setMatrixAt(
          i + 1,
          m.makeScale(radius, 1, radius).setPosition(x, batch === contact ? -0.131 : 0, z),
        )
      })
      batch.instanceMatrix.needsUpdate = true
    }
  }
}
