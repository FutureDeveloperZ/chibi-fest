import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { type DropKind, isDrop } from '../simulation/drops'
import { isCoin } from '../simulation/coin'
import { isKino } from '../simulation/kino'
import type { Match, Point } from '../simulation/types'

const colors = { ammo:0x52ffad, double:0xffd244, purge:0xc88aff, repair:0x52e5ff }
const gold=0xffb637,bright=0xffe596,shadow=0x894417,dark=0x251633

/** Small solid metal charms. Meshes are built once per kind, with the different
 * enamel colors folded into a single vertex buffer and one material. */
function charm(kind:DropKind){
  const parts:T.BufferGeometry[]=[]
  function part(g:T.BufferGeometry,tint:number,x=0,y=0,z=0,turn=0) {
    g.rotateZ(turn)
    g.translate(x,y,z)
    const geo=g.index?g.toNonIndexed():g
    if(geo!==g)g.dispose()
    const rgb=new T.Color(tint)
    const count=geo.getAttribute('position').count
    const data=new Float32Array(count*3)
    for(let i=0;i<count;i++)rgb.toArray(data,i*3)
    geo.setAttribute('color',new T.BufferAttribute(data,3))
    parts.push(geo)
  }
  function block(tint:number,x:number,y:number,z:number,w:number,h:number,d:number,angle=0){
    part(new T.BoxGeometry(w,h,d),tint,x,y,z,angle)
  }
  function slab(tint:number,shape:T.Shape,z:number,depth:number,bevel=.018){
    part(new T.ExtrudeGeometry(shape,{depth,steps:1,bevelSegments:2,bevelSize:bevel,bevelThickness:bevel,curveSegments:10}),tint,0,0,z)
  }
  function disc(tint:number,x:number,y:number,z:number,r:number,h:number){
    part(new T.CylinderGeometry(r,r,h,32).rotateX(Math.PI/2),tint,x,y,z)
  }
  function polygon(points:number[][]){
    const s=new T.Shape()
    s.moveTo(points[0][0],points[0][1])
    for(const [x,y] of points.slice(1))s.lineTo(x,y)
    s.closePath()
    return s
  }
  if(kind==='purge'){
    const skull=new T.Shape()
    skull.moveTo(-.18,-.29)
    skull.lineTo(-.2,-.166)
    skull.quadraticCurveTo(-.35,-.145,-.315,.006)
    skull.bezierCurveTo(-.44,.49,.44,.49,.315,.006)
    skull.quadraticCurveTo(.35,-.145,.2,-.166)
    skull.lineTo(.18,-.29)
    skull.closePath()
    for(const s of [-1,1]){
      const hole=new T.Path()
      hole.absellipse(.148*s,.024,.108,.078,0,Math.PI*2,false,.31*s)
      skull.holes.push(hole)
      disc(dark,.148*s,.024,.087,.126,.036)
      disc(colors.purge,.148*s,.024,.111,.033,.018)
      block(dark,s*.069,-.261,.182,.024,.112,.044)
    }
    slab(gold,skull,-.14,.306,.023)
    slab(dark,polygon([[-.05,-.169],[.05,-.169],[0,-.063]]),.192,.012,.004)
    for(const s of [-1,1])block(bright,.137*s,.144,.185,.213,.029,.028,.29*s)
  }else if(kind==='double'){
    disc(shadow,-.113,.079,-.135,.329,.115)
    disc(gold,-.113,.079,-.065,.323,.048)
    disc(gold,.032,-.023,.032,.359,.136)
    disc(shadow,.032,-.023,.102,.293,.019)
    disc(dark,.032,-.023,.116,.264,.024)
    part(new T.TorusGeometry(.326,.021,6,40),bright,.032,-.023,.095)
    for(const s of [-1,1])block(bright,-.099,-.029,.148,.137,.045,.061,s*.78)
    const two=new T.Shape()
    two.moveTo(.011,.084)
    two.bezierCurveTo(.023,.217,.241,.192,.213,.05)
    two.quadraticCurveTo(.205,.012,.104,-.113)
    two.lineTo(.225,-.113);two.lineTo(.225,-.164);two.lineTo(.008,-.164)
    two.lineTo(.008,-.117);two.lineTo(.146,.047)
    two.bezierCurveTo(.205,.123,.074,.151,.068,.076)
    two.closePath()
    slab(bright,two,.129,.039,.008)
  }else if(kind==='repair'){
    const wrench=polygon([[-.064,-.39],[.064,-.39],[.073,.071],[.177,.153],[.184,.316],
      [.122,.394],[.096,.387],[.096,.202],[-.096,.202],[-.096,.387],[-.122,.394],
      [-.184,.316],[-.177,.153],[-.073,.071]])
    slab(gold,wrench,-.071,.142,.019)
    block(shadow,0,-.121,.091,.062,.29,.014)
    block(colors.repair,0,-.121,.103,.031,.258,.012)
    disc(dark,0,-.333,.091,.038,.02)
    disc(bright,0,-.333,.106,.019,.017)
    for(const g of parts)g.rotateZ(-.59)
    part(new T.TorusGeometry(.145,.053,6,16),bright,-.142,.121,-.111)
    for(let j=0;j<8;j++){
      const a=Math.PI*j/4
      block(gold,-.142+.185*Math.cos(a),.121+.185*Math.sin(a),-.11,.111,.092,.101,a)
    }
  }else{
    // Lidded supply case with a bright embossed transport insignia.
    block(shadow,0,-.061,0,.681,.404,.384)
    block(gold,0,-.068,0,.638,.334,.415)
    block(dark,0,-.055,.214,.438,.267,.035)
    block(bright,0,.167,0,.754,.118,.466)
    block(shadow,0,.099,0,.749,.027,.458)
    block(bright,0,-.254,0,.719,.049,.417)
    block(gold,0,.324,0,.304,.057,.096)
    for(const s of [-1,1]){
      block(gold,s*.137,.271,0,.042,.119,.089)
      block(bright,s*.271,-.053,0,.047,.426,.448)
      block(dark,s*.267,.081,.244,.083,.112,.033)
    }
    for(const x of [-.113,0,.113])block(colors.ammo,x,-.056,.236,.061,.153,.033,-.293)
  }
  const geometry=mergeGeometries(parts)
  parts.forEach(g=>g.dispose())
  return geometry
}

function buildDrop(kind:DropKind) {
  const group=new T.Group()
  group.name='Drop-'+kind
  const icon=new T.Mesh(charm(kind),new T.ShaderMaterial({
    vertexColors:true,
    vertexShader:`varying vec3 tint,n;
    void main(){
      tint=color; n=normalize(normalMatrix*normal);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`varying vec3 tint,n;
    void main(){
      vec3 normal=normalize(n);
      float soft=dot(normal,vec3(-.39,.72,.58));
      float rim=pow(1.-abs(normal.z),2.);
      float glint=pow(max(0.,dot(normal,normalize(vec3(-.43,.31,1.)))),16.);
      vec3 c=tint*(.72+.54*soft)+vec3(1.,.81,.39)*(rim*.65+glint*.38);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
  }))
  group.add(icon)
  const time={value:0}
  function glow(ground:boolean){
    const m=new T.Mesh(new T.PlaneGeometry(ground?1.49:1.78,ground?1.49:1.78),new T.ShaderMaterial({
      uniforms:{time,tint:{value:new T.Color(colors[kind])}},
      defines:ground?{GROUND:1}:{},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      vertexShader:`varying vec2 v;
        void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 v;uniform vec3 tint;uniform float time;
        void main(){
          float d=length(v);
          float a=pow(1.-min(d,1.),2.)*.73;
          #ifdef GROUND
            a+=.37*(1.-smoothstep(.008,.033,abs(d-.54)));
            float angle=atan(v.y,v.x);
            a+=.47*step(.26,sin(angle*4.-time*1.32))*(1.-smoothstep(.01,.039,abs(d-.62)));
          #else
            for(int i=0;i<12;i++){
              float k=float(i);
              float age=fract(time*.47+k*.618);
              vec2 pos=vec2(sin(k*33.1+age*.43)*.59,age*1.55-.72);
              float r=length((v-pos)*vec2(1.,.7));
              a+=sin(age*3.14159)*(1.-smoothstep(.004,.031,r));
            }
          #endif
          gl_FragColor=vec4(tint,a);
          #include <colorspace_fragment>
        }`,
    }))
    group.add(m)
    return m
  }
  const aura=glow(false),pool=glow(true)
  pool.rotation.x=-Math.PI/2
  pool.position.y=.045
  return {group,icon,aura,time}
}

/** Slot pools grow only with simultaneous drops, even on long survival runs. */
export function dropDisplay(scene:T.Scene) {
  const pools=new Map<DropKind,ReturnType<typeof buildDrop>[]>()
  return (s:Match,me:Point,cam:T.Camera,t:number)=>{
    for(const pool of pools.values())for(const item of pool)item.group.visible=false
    for(const q of s.pickups){
      if(q.cd||!isDrop(q.kind))continue
      if(!isKino(s) && !isCoin(s) && Math.abs((q.deck??0)-(me.deck??0))>.65)continue
      if(Math.hypot(q.x-me.x,q.z-me.z)>34)continue
      const pool=pools.get(q.kind)??[]
      let item=pool.find(v=>!v.group.visible)
      if(!item){
        item=buildDrop(q.kind)
        pool.push(item)
        pools.set(q.kind,pool)
        scene.add(item.group)
      }
      const {group,icon,aura,time}=item
      group.visible=true
      group.position.set(q.x,q.deck??0,q.z)
      const angle=Math.atan2(cam.position.x-q.x,cam.position.z-q.z)
      const phase=t*2.4+q.x*.53+q.z*.11
      icon.position.y=.78+(t?.062*Math.sin(phase):0)
      icon.rotation.set(.11,angle+(t?.46*Math.sin(phase*.72):.18),.051*Math.cos(phase),'YXZ')
      aura.position.y=icon.position.y
      aura.quaternion.copy(cam.quaternion)
      time.value=t
    }
  }
}
