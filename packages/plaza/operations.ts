import * as T from 'three'

/**
 * Matte plate behind the real-time stage. Only the emissive inlays, display
 * scan and motes move. No change to the room silhouette or the type on the wall.
 */
export function operations(time: T.IUniform<number>) {
  const texture = new T.TextureLoader().load('/plaza/operations.webp')
  texture.colorSpace = T.SRGBColorSpace
  const width = { value: 1 }
  const height = { value: 1 }
  const room = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: { time, room: { value: texture }, width, height },
      vertexShader: `
      varying vec2 st;
      void main(){
        st=uv;
        gl_Position=vec4(position.xy,1.,1.);
      }`,
      fragmentShader: `
      uniform sampler2D room;
      uniform float width,height,time;
      varying vec2 st;
      vec2 hash(vec2 p) {
        vec3 q=fract(p.xyx*vec3(.131,.413,.188));
        q+=dot(q,q.yzx+19.19);
        return fract((q.xy+q.yz)*q.zx);
      }
      void main(){
        vec2 p=(st-.5)*vec2(width,height)+.5;
        vec3 col=texture2D(room,p).rgb;
        float plate=smoothstep(.77,.81,p.x)*smoothstep(.355,.405,p.y)*
          (1.-smoothstep(.79,.87,p.y));
        float ice=smoothstep(.035,.3,col.g-col.r);
        float scan=exp(-abs(fract(p.y+.23*p.x-time*.132)-.55)*60.);
        col+=vec3(.06,.21,.24)*plate*ice*scan;
        col+=vec3(.004,.03,.05)*ice*(.4+.6*sin(time*1.4+p.x*12.));
        vec2 g=p*vec2(25.,11.)+vec2(time*-.026,time*-.082);
        vec2 h=hash(floor(g));
        vec2 d=fract(g)-(.24+h*.52);
        float fleck=smoothstep(.86,1.,h.y)*(.5+.5*sin(time*1.52+h.x*33.));
        col+=vec3(1.,.86,.67)*fleck*(.55*exp(-dot(d,d)*1240.)+.17*exp(-dot(d,d)*90.));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    }),
  )
  room.name = 'Missilis • Operations'
  room.frustumCulled = false
  room.renderOrder = -1000
  room.onBeforeRender = (_r, _s, camera) => {
    if (camera instanceof T.PerspectiveCamera) {
      // Preserve both walls in common landscape formats, then crop centrally on phones.
      width.value = Math.min(1, camera.aspect / 1.79)
      height.value = Math.min(1, 2.15 / camera.aspect)
    }
  }
  return { room, texture }
}
