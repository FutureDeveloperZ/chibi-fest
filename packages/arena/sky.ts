import * as T from 'three'
import type {Match} from '../simulation/types'

/** Camera-centred horizon. The dome draws only where the field left the depth buffer untouched. */
export function sky(scene:T.Scene,s:Match,group:T.Group){
 const airfield=s.mode==='zombies'&&s.map===0
 const day=s.mode!=='zombies', night=!day&&s.map!==2
 const horizon=airfield?0x345686:day?0xb5c9eb:night?0x8b7b99:0xffad71
 const high=airfield?0x080f2c:day?0x407aba:night?0x101438:0x53578c
 scene.fog=new T.Fog(horizon,day?46:12,day?215:airfield?58:63)
 const dome=new T.Mesh(new T.SphereGeometry(1,32,20),new T.ShaderMaterial({
  defines:airfield?{AIRFIELD:1}:{},
  uniforms:{
    wind:{value:0},upper:{value:new T.Color(high)},
    lower:{value:new T.Color(horizon)},
    clouds:{value:new T.Color(airfield?0x5276b7:night?0x978cd2:0xfff4e9)}
  },
  side:T.BackSide,depthWrite:false,
  vertexShader:`
    varying vec3 ray;
    void main(){
      ray=position;
      gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;
    }`,
  fragmentShader:`
    varying vec3 ray;
    uniform vec3 upper,lower,clouds;
    uniform float wind;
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
    void main(){
      vec3 d=normalize(ray);
      float el=clamp(d.y,0.,1.);
      vec3 col=mix(lower,upper,smoothstep(-.02,.7,el));
      vec2 p=d.xz*2./(.16+el)+vec2(wind,0.);
      float n=noise(p)*.54+noise(p*2.2)*.24+noise(p*4.8)*.12+noise(p*11.)*.1;
      col=mix(col,clouds,smoothstep(.5,.67,n)*smoothstep(.027,.21,el)*.87);
      #ifdef AIRFIELD
      float sun=max(0.,dot(d,normalize(vec3(1.,.292,.315))));
      col*=.52;
      col+=vec3(.056,.087,.185)*smoothstep(.49,.66,n);
      col+=vec3(.52,.61,.87)*smoothstep(.9985,.9999,hash(floor(d.xz*329.)))*smoothstep(.23,.46,el);
      col=mix(col,vec3(.007,.014,.067),.66*smoothstep(.59,.79,n));
      col+=vec3(.3,.56,1.)*(.24*pow(sun,24.)+.36*pow(sun,235.));
      float craters=noise(d.yz*85.)*.26+noise(d.yz*235.)*.26;
      col+=smoothstep(.99838,.99855,sun)*(vec3(.78,.87,1.14)-craters);
      #else
      float sun=dot(d,normalize(vec3(-.69,.32,-.62)));
      col+=clouds*(.38*pow(max(0.,sun),12.)+.9*smoothstep(.996,.997,sun));
      #endif
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`
 }))
 dome.renderOrder=9
 dome.frustumCulled=false
 group.add(dome)
 const fog=scene.fog
 return (t:number,cam:T.Camera)=>{
  dome.material.uniforms.wind.value=t*.022
  if(day){
    const e=T.MathUtils.smoothstep(cam.position.y,2,55)
    fog.near=42+e*83;fog.far=213+e*242
  }
 }
}
