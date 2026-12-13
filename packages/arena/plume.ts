import * as T from 'three'

/** Wind carries the smoke from the split fuselage away from the playable lanes. */
export function plume(root: T.Group) {
  const geometry = new T.PlaneGeometry()
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time: { value: 0 } },
    vertexShader: `
      varying vec2 p;
      varying float age;
      varying float seed;
      uniform float time;
      void main(){
        seed=float(gl_InstanceID)*.618;
        age=fract(seed+time*.118);
        p=uv*2.-1.;
        vec3 center=vec3(9.04+age*age*4.+sin(seed*24.)*.27,1.61+age*6.8,5.46-age*age*5.+sin(seed*15.)*.32);
        vec4 eye=modelViewMatrix*vec4(center,1.);
        eye.xy+=position.xy*(.89+age*4.14);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader: `
      varying vec2 p;
      varying float age;
      varying float seed;
      void main(){
        vec2 q=p+.102*sin(p.yx*6.1+seed*30.+age*7.);
        float density=1.-smoothstep(.08,.89,dot(q,q));
        vec3 soot=mix(vec3(.39,.053,.012),vec3(.016,.019,.04),smoothstep(0.,.22,age));
        gl_FragColor=vec4(soot,.27*density*(1.-age)*smoothstep(0.,.07,age));
        #include <colorspace_fragment>
      }`,
  })
  const smoke = new T.InstancedMesh(geometry, material, 25)
  smoke.frustumCulled = false
  root.add(smoke)
  return (t: number) => (material.uniforms.time.value = t)
}
