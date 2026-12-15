import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'

/** One reduced-resolution planar reflection, broken into wet patches by two scales of aggregate. */
export function rainFilm(grain: T.Texture, quality: number) {
  const size = quality === 4 ? 768 : 448
  const mirror = new Reflector(new T.PlaneGeometry(60, 44), {
    textureWidth: size,
    textureHeight: Math.round(size * 0.625),
    multisample: 0,
    clipBias: 0.00012,
    shader: {
      uniforms: {
        tDiffuse: { value: null },
        textureMatrix: { value: null },
        color: { value: null },
        grain: { value: null },
        time: { value: 0 },
      },
      vertexShader: `
        uniform mat4 textureMatrix;
        varying vec4 projected;
        varying vec2 deck;
        void main(){
          deck=position.xy;
          projected=textureMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        uniform sampler2D tDiffuse,grain;
        uniform float time;
        varying vec4 projected;
        varying vec2 deck;
        void main(){
          if(abs(deck.x+19.)<2. && abs(deck.y)<2.)discard;
          if(deck.x>-25.45 && deck.x<-22.15 && deck.y>-5.5 && deck.y<4.7)discard;
          vec2 p=deck*vec2(.21,.33);
          vec2 q=projected.xy/projected.w;
          vec2 rough=texture2D(grain,p).xy-.5;
          float wet=smoothstep(-.065,.055,texture2D(grain,p*.17).r-.5+rough.y*.3);
          // z on the ground is -deck.y after the reflector is rotated.
          bool openSky=(deck.x>6.&&deck.y<7.45)||(deck.x> -4.&&deck.y< -13.);
          if(time>0.&&openSky){
            vec2 cell=floor(deck*1.82);
            float seed=fract(dot(fract(cell*.1773),vec2(15.3,34.7)));
            vec2 center=fract(deck*1.82)-vec2(.23+.54*seed,.29+.42*fract(seed*11.));
            float elapsed=fract(time*.91+seed*12.);
            float wave=length(center)-elapsed*.27;
            float ring=sin(wave*83.)*exp(-abs(wave)*49.)*(1.-elapsed);
            rough+=.42*ring*center;
          }
          q+=rough*vec2(.034,.135)*(1.5-wet);
          vec3 reflected=texture2D(tDiffuse,q).rgb;
          reflected+=texture2D(tDiffuse,q+vec2(.001,.005)).rgb;
          reflected+=texture2D(tDiffuse,q-vec2(.001,.005)).rgb;
          reflected/=3.;
          float shine=smoothstep(.18,1.2,max(reflected.r,reflected.b));
          gl_FragColor=vec4(reflected*(.66+.54*shine),.10+.32*wet+.23*shine);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    },
  })
  const m = mirror.material
  if (m instanceof T.ShaderMaterial) {
    m.uniforms.grain.value = grain
    m.transparent = true
    m.depthWrite = false
  }
  mirror.rotation.x = -Math.PI / 2
  mirror.position.y = 0.019
  mirror.renderOrder = -2
  return Object.assign(mirror,{
    advance(t:number){
      if(m instanceof T.ShaderMaterial)m.uniforms.time.value=t
    },
  })
}

/** Windblown rain in fixed world space, clipped to open sky. Instancing keeps
 * all streaks in a single call and avoids a per-frame particle buffer upload. */
export function showers(root:T.Group,quality:number){
  const time={value:0}
  const material=new T.ShaderMaterial({
    uniforms:{time},
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float time;
      varying vec2 st;
      varying float strength;
      float hash(float n){
        n=fract(n*.1031); n*=n+33.33; n*=n+n; return fract(n);
      }
      void main(){
        float k=float(gl_InstanceID);
        float seed=hash(13.7*k);
        float age=fract(seed+time*(.73+.31*hash(9.95*k)));
        vec3 pos=vec3(-39.+hash(k+2.47)*78.+age*3.65,17.4*(1.-age),-26.+hash(k*2.282)*56.-age*2.17);
        bool covered=pos.x>=-30.2&&pos.x<=30.1&&pos.z>-22.2&&pos.z<22.2;
        float ground=-.08;
        if(covered){
          if(pos.x< -4. || (pos.x<6. && abs(pos.z)<13.))ground=7.43;
          else if(pos.z< -7.45)ground=4.67;
        }
        vec4 eye=modelViewMatrix*vec4(pos,1.);
        float d=length(cameraPosition-pos);
        strength=step(ground+.15,pos.y)*smoothstep(1.25,5.6,d)*(1.-smoothstep(16.,43.,d))*(.085+.215*hash(3.387*k));
        vec3 v=mat3(modelViewMatrix)*vec3(-.215,1.,.125);
        eye.xy+=position.y*v.xy*(.14+.18*seed)+position.x*vec2(v.y,-v.x)*(.008+.00088*d);
        st=uv;
        gl_Position=strength>0.?projectionMatrix*eye:vec4(2.,2.,2.,1.);
      }`,
    fragmentShader:`
      varying vec2 st;
      varying float strength;
      void main(){
        float a=(1.-abs(st.x*2.-1.))*(1.-st.y)*strength;
        gl_FragColor=vec4(.61,.8,1.,a);
        #include <colorspace_fragment>
      }`,
  })
  const drops=new T.InstancedMesh(new T.PlaneGeometry(),material,quality>=3?13400:quality===2?7200:3100)
  drops.frustumCulled=false
  drops.renderOrder=3
  root.add(drops)
  return (t:number,camera:T.Camera)=>{
    drops.visible=t>0&&camera.position.y>-.18
    time.value=t
  }
}
