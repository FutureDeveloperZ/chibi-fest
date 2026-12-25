import * as T from 'three'
import type { WorldUniforms } from '../rendering/world-light'
import { worldOutput } from '../rendering/world-post'
import type { Match } from '../simulation/types'

/** Camera-centred horizon. The dome draws only where the field left the depth buffer untouched. */
export function sky(scene: T.Scene, s: Match, group: T.Group, world: WorldUniforms) {
  const casino = s.map === 2
  const horizon = casino ? 0x884765 : 0x8b7b99
  const high = casino ? 0x150d39 : 0x101438
  scene.fog = new T.Fog(horizon, 12, 63)
  const dome = new T.Mesh(
    new T.SphereGeometry(1, 32, 20),
    new T.ShaderMaterial({
      defines: casino ? { MOONLIT: 1, CASINO: 1 } : { MOONLIT: 1 },
      uniforms: {
        wind: { value: 0 },
        keyStrength: world.keyStrength,
        worldFog: world.worldFog,
        upper: { value: new T.Color(high) },
        lower: { value: new T.Color(horizon) },
        clouds: { value: new T.Color(0x978cd2) },
      },
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `
    varying vec3 ray;
    void main(){
      ray=position;
      gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;
    }`,
      fragmentShader: `
    varying vec3 ray;
    uniform vec3 upper,lower,clouds;
    uniform float wind, keyStrength, worldFog;
    float hash(vec2 p){
      vec3 h=fract(vec3(p.xyx)*.1031);
      h+=dot(h,h.yzx+33.33);
      return fract((h.x+h.y)*h.z);
    }
    float noise(vec2 p){
      vec2 st=floor(p);
      vec2 f=fract(p);
      f=f*f*(3.-2.*f);
      vec4 a=vec4(hash(st),hash(st+vec2(1,0)),hash(st+vec2(0,1)),hash(st+vec2(1)));
      return mix(mix(a.x,a.y,f.x),mix(a.z,a.w,f.x),f.y);
    }
    #ifdef MOONLIT
    // Rotate successive octaves so the cloud banks have no preferred grid axis.
    float bank(vec2 st){
      float sum=0.;
      float scale=.49;
      for(int i=0;i<6;i++){
        sum+=noise(st)*scale;
        st=mat2(1.57,1.29,-1.29,1.57)*st+vec2(7.3,17.7);
        scale*=.52;
      }
      return sum;
    }
    #endif
    void main(){
      vec3 d=normalize(ray);
      float el=clamp(d.y,0.,1.);
      vec3 col=mix(lower,upper,smoothstep(-.02,.7,el));
      vec2 p=d.xz*2./(.16+el)+vec2(wind,0.);
      #ifdef MOONLIT
      #ifdef CASINO
      vec3 moon=normalize(vec3(1.,.435,.315));
      #else
      vec3 moon=normalize(vec3(1.,.292,.315));
      #endif
      float sun=clamp(dot(d,moon),0.,1.);
      float radius=length(d-moon);
      float moonlight=keyStrength*(.21*pow(sun,13.)+.47*pow(sun,92.)+.32*pow(sun,340.));
      col*=.47;
      col+=vec3(.19,.38,.82)*moonlight;
      vec2 starUV=d.xz/(el+1.)*320.;
      float pin=1.-smoothstep(.025,.32,length(fract(starUV)-.5));
      col+=vec3(.55,.64,.88)*pin*smoothstep(.982,.9999,hash(floor(starUV)))*smoothstep(.14,.52,el);
      // Pitted basalt on the moon, with a thin rim and a soft silver aureole.
      float rock=bank(d.zy*57.);
      float basin=smoothstep(.43,.64,rock+.063*noise(d.yz*438.));
      vec3 disc=mix(vec3(.86,.94,1.),vec3(.35,.56,.87),basin*.77);
      disc+=.11*noise(d.yz*198.)+.13*smoothstep(.043,.055,radius);
      col=mix(col,disc,1.-smoothstep(.054,.056,radius));
      col+=vec3(.11,.22,.41)*exp(-86.*abs(radius-.055));
      vec2 st=p*vec2(1.22,1.7);
      st+=vec2(.85*noise(st*.56),.73*noise(st*.71+3.));
      float n=bank(st)-.21*(1.-smoothstep(.055,.235,radius));
      float sheet=smoothstep(.409,.645,n)*smoothstep(.008,.12,el);
      float edge=smoothstep(.413,.527,n)*(1.-smoothstep(.528,.679,n));
      vec3 storm=mix(vec3(.035,.065,.14),vec3(.006,.012,.045),smoothstep(.47,.7,n));
      storm+=vec3(.135,.228,.445)*moonlight;
      storm+=vec3(.051,.073,.14)*edge*(.5+moonlight*3.45);
      col=mix(col,storm,sheet);
      // Faint illuminated mist along the apron, strongest above the horizon.
      col+=worldFog*vec3(.047,.062,.073)*exp(-13.*el);
      #else
      float n=noise(p)*.54+noise(p*2.2)*.24+noise(p*4.8)*.12+noise(p*11.)*.1;
      col=mix(col,clouds,smoothstep(.5,.67,n)*smoothstep(.027,.21,el)*.87);
      float sun=dot(d,normalize(vec3(-.69,.32,-.62)));
      col+=clouds*(.38*pow(max(0.,sun),12.)+.9*smoothstep(.996,.997,sun));
      #endif
      gl_FragColor=vec4(col,1.);
      ${worldOutput}
    }`,
    }),
  )
  dome.renderOrder = 9
  dome.frustumCulled = false
  group.add(dome)
  return (t: number, cam: T.Camera) => {
    if (casino) dome.visible = cam.position.y > 5.4 && cam.position.z > 5
    dome.material.uniforms.wind.value = t * 0.022
  }
}
