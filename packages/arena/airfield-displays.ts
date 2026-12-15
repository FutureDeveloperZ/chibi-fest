import * as T from 'three'
import airport from '../simulation/airfield.json'
import type { Match } from '../simulation/types'

/** The flight-line switchboard uses the actual gate states, including co-op.
 * Only upload a new panel when the gate bits change. The sweeps run on the GPU. */
export function flightDisplays(group:T.Group,textures:Set<T.Texture>){
  const plate=document.createElement('canvas')
  plate.width=1280
  plate.height=400
  const ctx=plate.getContext('2d')!
  const map=new T.CanvasTexture(plate)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  textures.add(map)
  const cyan='#75edff',steel='#3c9bb7',paper='#cbfaff',amber='#ffad61'
  const line=(x:number,y:number,w:number,h:number,c=steel)=>{
    ctx.fillStyle=c
    ctx.fillRect(x,y,w,h)
  }
  const text=(s:string,x:number,y:number,size=17,c=cyan)=>{
    ctx.fillStyle=c
    ctx.font='bold '+size+'px "Barlow Condensed",sans-serif'
    ctx.fillText(s,x,y)
  }
  function plot(s:Match){
    line(0,0,1280,400,'#052239')
    for(let i=0;i<=1280;i+=20)line(i,0,1,400,'#154059')
    for(let i=0;i<=400;i+=20)line(0,i,1280,1,'#154059')
    line(398,0,3,400)
    line(878,0,3,400)
    for(const x of [200,640]){
      ctx.strokeStyle=steel;ctx.lineWidth=2
      for(const radius of [41,85,126,166]){
        ctx.beginPath()
        ctx.arc(x,200,radius,0,2*Math.PI)
        ctx.stroke()
      }
      for(let i=0;i<96;i++){
        const a=i*Math.PI/48
        ctx.save()
        ctx.translate(x,200)
        ctx.rotate(a)
        line(166,0,i%6?7:15,2,cyan)
        ctx.restore()
      }
      line(x-182,200,364,1,cyan);line(x,18,1,364,cyan)
    }
    text('GATE 01',16,28,23,paper)
    text('METEO',18,382,21)
    for(let j=0;j<18;j++){
      const r=40+127*((j*.618)%1)
      line(197+Math.sin(j*13.5)*r,197+Math.cos(j*13.5)*r,6,6,j%4?cyan:amber)
    }
    // Ground plan, north up. Position the target markers from the same layout
    // the player walks through, so these always agree with the tactical map.
    text('ARK   /   FLIGHT LINE',420,27,20,paper)
    text('HANGAR',417,380,19)
    line(449,60,382,280,'#08334ac9')
    ctx.strokeStyle=cyan;ctx.strokeRect(449,60,382,280)
    for(const [x,z,w,d] of [...airport.walls,...airport.cargo,...airport.equipment,...airport.wreck]){
      line(640+(x-w/2)*6.33,200+(z-d/2)*6.33,Math.max(4,w*6.33),Math.max(4,d*6.33),steel)
    }
    line(898,15,360,46,'#256882')
    text('ACCESS     /     GATE STATUS',916,47,25,paper)
    airport.gateNames.forEach((name,i)=>{
      const q=s.stations[i],color=q.open?'#55ffba':amber
      const y=98+i*43
      line(901,y-19,8,21,color)
      line(902,y+10,351,1)
      line(634+q.x*6.33,194+q.z*6.33,12,12,color)
      text('0'+(i+1),922,y,21)
      text(name,974,y,24,paper)
      text(q.open?'OPEN':'LOCKED',1183,y,19,color)
    })
    map.needsUpdate=true
  }
  const mat=new T.ShaderMaterial({
    uniforms:{board:{value:map},time:{value:0}},
    vertexShader:`
      varying vec2 st;
      void main(){
        st=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D board;
      uniform float time;
      varying vec2 st;
      void main(){
        vec3 c=texture2D(board,st).rgb;
        vec2 p=(st-.5)*vec2(6.4,2.);
        if(st.x<.313)p.x+=2.2;
        float a=mod(atan(p.y,p.x)+time*1.27,6.2831853);
        float ray=(exp(-a*3.6)+exp(-a*70.)*1.7)*(1.-smoothstep(.77,.84,length(p)));
        c+=vec3(.047,.39,.42)*ray;
        c*=.9+.1*sin(st.y*667.+time);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  })
  function display(x:number,y:number,z:number,w:number,h:number,from=0,to=1){
    const geo=new T.PlaneGeometry(w,h)
    const uv=geo.attributes.uv
    for(let i=0;i<4;i++)uv.setX(i,from+(to-from)*uv.getX(i))
    const m=new T.Mesh(geo,mat)
    m.position.set(x,y,z)
    group.add(m)
    return m
  }
  display(-19.5,4.93,-21.181,8.66,2.67)
  display(-18.42,1.72,-17.35,.712,.655,0,.3125)
  display(-15.58,1.72,-17.35,.712,.655,.69,1)
  display(-17,1.309,-17.6,1.32,1.32,.338,.662).rotation.x=-Math.PI/2
  let previous=-1
  return (s:Match,t:number)=>{
    mat.uniforms.time.value=t
    const state=airport.gates.reduce((bits,_,index)=>bits|(Number(s.stations[index].open)<<index),0)
    if(state===previous)return
    previous=state
    plot(s)
  }
}

/** Thin refractive-looking sleeves and animated readout marks on the four
 * existing B1 crystal cages. Faces remain see-through from the main aisle. */
export function specimenGlass(lab:T.Group){
  const tubes=new T.InstancedMesh(new T.CylinderGeometry(.913,.913,2.69,32,1,true),
    new T.ShaderMaterial({
      transparent:true,depthWrite:false,
      uniforms:{time:{value:0}},
      vertexShader:`
        varying vec3 site,N;
        varying vec2 st;
        flat varying float alert;
        void main(){
          site=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
          st=uv;
          N=normal;
          alert=gl_InstanceID==2?1.:0.;
          gl_Position=projectionMatrix*viewMatrix*vec4(site,1.);
        }`,
      fragmentShader:`
        uniform float time;
        varying vec3 site,N;
        varying vec2 st;
        flat varying float alert;
        void main(){
          vec3 V=normalize(cameraPosition-site);
          float rim=pow(1.-clamp(dot(normalize(N),V),0.,1.),2.);
          float shade=.35+.65*smoothstep(.46,.97,abs(2.*st.y-1.));
          float pulse=exp(-abs(fract(time*.16)-st.y)*75.);
          float graduations=step(.88,fract(st.y*39.))*step(.946,fract(st.x*8.));
          float line=pow(max(dot(reflect(-V,N),normalize(vec3(-.9,.16,.64))),0.),86.);
          vec3 color=mix(vec3(.034,.44,.74),vec3(.9,.135,.086),alert);
          float alpha=.095+.43*rim+.24*shade+.36*pulse+.52*graduations;
          gl_FragColor=vec4(color*(.25+shade)+vec3(line+graduations+pulse),min(.78,alpha+.5*line));
          #include <colorspace_fragment>
        }`,
    }),4)
  for(let i=0;i<4;i++)tubes.setMatrixAt(i,new T.Matrix4().makeTranslation(i<2?-11.65:-4.35,-2.91,i%2?4.5:-4.5))
  lab.add(tubes)
  return (t:number)=>tubes.material.uniforms.time.value=t
}
