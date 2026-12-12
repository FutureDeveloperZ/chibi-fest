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
        varying vec4 projected;
        varying vec2 deck;
        void main(){
          if(abs(deck.x+19.)<2. && abs(deck.y)<2.)discard;
          if(deck.x>-25.45 && deck.x<-22.15 && deck.y>-5.5 && deck.y<4.7)discard;
          vec2 p=deck*vec2(.21,.33);
          vec2 q=projected.xy/projected.w;
          vec2 rough=texture2D(grain,p).xy-.5;
          float wet=smoothstep(-.065,.055,texture2D(grain,p*.17).r-.5+rough.y*.3);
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
  return mirror
}
