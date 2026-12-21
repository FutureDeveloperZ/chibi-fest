import * as T from 'three'

type Halo = { x: number; y: number; z: number; w: number; h: number; color: string }

/** Camera-facing flares kept local to the fixtures, no extra scene-wide light pass. */
export function halos() {
  const points: Halo[] = []
  function add(x: number, y: number, z: number, w: number, h: number, color: string) {
    points.push({ x, y, z, w, h, color })
  }
  function build() {
    const t = new T.InstancedMesh(
      new T.PlaneGeometry(),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        vertexShader: `
    varying vec2 v;
    varying vec3 tint;
    void main(){
     v=uv*2.-1.;
     tint=instanceColor;
     vec4 center=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
     center.xy+=position.xy*vec2(instanceMatrix[0][0],instanceMatrix[1][1]);
     gl_Position=projectionMatrix*center;
    }
   `,
        fragmentShader: `
    varying vec2 v;
    varying vec3 tint;
    void main(){
     float fade=max(0.,1.-length(v));
     gl_FragColor=vec4(tint,.54*fade*fade);
     #include <colorspace_fragment>
    }
   `,
      }),
      points.length,
    )
    const m = new T.Matrix4()
    const c = new T.Color()
    points.forEach(({ x, y, z, w, h, color }, i) => {
      t.setMatrixAt(i, m.makeScale(w, h, 1).setPosition(x, y, z))
      t.setColorAt(i, c.set(color))
    })
    return t
  }
  return { add, build }
}

export function floorLight(c: CanvasRenderingContext2D, x: number, z: number, r: number, color: string) {
  c.save()
  const light = c.createRadialGradient(x, z, 0.1, x, z, r)
  light.addColorStop(0, color + '58')
  light.addColorStop(0.42, color + '26')
  light.addColorStop(1, color + '00')
  c.fillStyle = light
  c.fillRect(x - r, z - r, 2 * r, 2 * r)
  c.restore()
}
