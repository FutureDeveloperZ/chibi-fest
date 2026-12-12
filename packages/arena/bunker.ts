import * as T from 'three'
import type {Match} from '../simulation/types'
import type {Palette} from './palette'
import {halos} from './bunker-light'
import {partitionFaces} from './bunker-wall'
import type {Surfaces} from './surfaces'

type Pieces=Array<[T.Matrix4,string]>
function kit(parent:T.Group,surfaces:Surfaces){
  const blocks:Pieces=[],lights:Pieces=[],pipes:Pieces=[],loose:Pieces=[]
  const obj=new T.Object3D()
  function part(batch:Pieces,x:number,y:number,z:number,w:number,h:number,d:number,color:string,angle=0,tilt=0){
    obj.position.set(x,y,z)
    obj.scale.set(w,h,d)
    obj.rotation.set(tilt,angle,0)
    obj.updateMatrix()
    batch.push([obj.matrix.clone(),color])
  }
  function finish(){
    const painted=surfaces.material('plate')
    function instance(parts:Pieces,geometry:T.BufferGeometry,material:T.Material){
      if(!parts.length)return
      const batch=new T.InstancedMesh(geometry,material,parts.length)
      const c=new T.Color()
      parts.forEach(([m,hex],i)=>{batch.setMatrixAt(i,m);batch.setColorAt(i,c.set(hex))})
      parent.add(batch)
    }
    instance(blocks,new T.BoxGeometry(),painted)
    instance(pipes,new T.CylinderGeometry(.5,.5,1,10),painted)
    instance(lights,new T.BoxGeometry(),new T.MeshBasicMaterial({toneMapped:false}))
    instance(loose,new T.DodecahedronGeometry(.5),new T.MeshLambertMaterial({flatShading:true}))
  }
  return {
    box:part.bind(null,blocks),lamp:part.bind(null,lights),pipe:part.bind(null,pipes),
    debris:part.bind(null,loose),finish
  }
}

/** Roof trusses and ducting share a visibility group so the tactical camera can look straight through. */
export function bunkerInterior(scene:T.Group,s:Match,p:Palette,surfaces:Surfaces){
  const low=new T.Group(),high=new T.Group()
  high.name='Bunker ceiling'
  scene.add(low,high)
  const lower=kit(low,surfaces),roof=kit(high,surfaces),flare=halos()
  const cool=['#98ffd2','#ffd194','#c2f2ff','#9edef7'][s.map-1]
  const warning=s.map===1?'#ff9a45':'#ff4940'
  const steel='#242b43',dark='#111526'
  low.add(partitionFaces(s,p))
  // Transverse structural ribs and high-level cable runs.
  roof.box(0,4.74,0,36.7,.28,26.6,p.deck)
  for(let z=-13;z<=13;z+=3.25){
    roof.box(0,4.36,z,36.5,.54,.18,dark)
    roof.box(0,4.09,z,36.5,.055,.42,p.casing)
    for(const x of [-17.76,-6,6,17.76]){
      roof.box(x,3.65,z,.27,1.12,.32,steel)
    }
  }
  for(const x of [-12,0,12]){
    for(const offset of [-4.2,4.3,4.67]){
      const r=offset<0?.32:.19
      roof.pipe(x+offset,3.86,0,r,26,r,offset<0?steel:p.edge,0,Math.PI/2)
      for(let z=-12;z<=12;z+=3)roof.pipe(x+offset,3.86,z,r+.065,.12,r+.065,p.trim,0,Math.PI/2)
    }
    for(let z=-10;z<=10;z+=5){
      roof.box(x,4.19,z,4,.47,1.03,steel)
      roof.box(x,3.91,z,3.78,.18,.91,dark)
      for(const b of [-1,1]){
        roof.lamp(x,3.796,z+b*.19,3.58,.068,.14,cool)
        roof.box(x+b*1.67,3.73,z,.066,.091,.87,p.casing)
      }
      flare.add(x,3.66,z,5,1.83,cool)
    }
  }
  // Outer shell with openings aligned to simulated breaches.
  for(const side of [-1,1]){
    for(const alongX of [false,true]){
      const half=alongX?18:13
      const center=alongX?13:18
      const opening=s.stations.find(st=>st.kind==='window'&&(alongX?st.z:st.x)===side*(center-1))
      const start=opening?(alongX?opening.x:opening.z):0
      function wall(a:number,b:number,y:number,h:number,depth:number,color:string,offset=0){
        const mid=(a+b)/2,pos=side*(center+.19-offset)
        lower.box(alongX?mid:pos,y,alongX?pos:mid,alongX?b-a:depth,h,alongX?depth:b-a,color)
      }
      for(const [a,b] of [[-half,start-1.22],[start+1.22,half]]){
        wall(a,b,1.5,3,.4,p.casing)
        wall(a,b,.58,1.16,.18,p.trim,.15)
        wall(a,b,1.23,.064,.12,p.paint,.18)
        wall(a,b,2.47,.39,.15,steel,.19)
      }
      wall(start-1.22,start+1.22,.27,.54,.38,steel)
      wall(start-1.22,start+1.22,2.6,.8,.4,steel)
      wall(-half,half,2.89,.24,.65,dark)
      for(let i=-half;i<=half;i+=2.7){
        if(Math.abs(i-start)<1.4)continue
        wall(i-.1,i+.1,1.5,3,.56,steel,.09)
        wall(i-.06,i+.06,.7,.6,.62,p.edge,.1)
      }
      const span=half*2+.2
      roof.box(alongX?0:side*center,3.75,alongX?side*center:0,alongX?span:.32,1.7,alongX?.32:span,p.deck)
    }
  }
  for(const gate of s.stations.filter(q=>q.kind==='door')){
    const {x,z}=gate
    roof.box(x,3.74,0,1,1.7,26,p.deck)
    roof.box(x,3.09,0,1.23,.32,26,steel)
    roof.box(x,3.85,0,1.13,.12,26,p.casing)
    for(const sign of [-1,1]){
      const face=x+sign*.612
      roof.pipe(face,3.47,0,.129,26,.129,p.paint,0,Math.PI/2)
      roof.pipe(face,3.7,0,.15,26,.15,p.trim,0,Math.PI/2)
      for(let k=-12;k<=12;k+=2)roof.box(face,3.57,k,.19,.49,.095,steel)
      // Exposed overhead conduit bends to a conduit box near each entrance.
      const vertical=z>0?-10.5:10.5
      for(const offset of [0,.22,.44]){
        lower.pipe(face,1.48,vertical+offset,.108,2.96,.108,p.edge)
        roof.pipe(face,3.25,vertical+offset,.108,.65,.108,p.edge)
      }
      lower.box(face,1.39,vertical+.22,.33,.88,.81,p.trim)
      lower.lamp(face+sign*.18,1.64,vertical+.22,.024,.044,.51,cool)
      for(const end of [-1,1]){
        const post=z+end*2.1
        lower.box(face,1.43,post,.24,2.86,.26,dark)
        lower.box(face+sign*.1,1.45,post,.055,2.79,.11,p.paint)
        lower.box(face+sign*.15,2.47,post,.17,.51,.35,steel)
        lower.lamp(face+sign*.25,2.47,post,.096,.37,.23,warning)
        flare.add(face+sign*.35,2.47,post,2.74,2.74,warning)
        for(let j=0;j<4;j++)lower.box(face+sign*.31,2.34+j*.087,post,.018,.015,.24,dark)
      }
      roof.lamp(face+sign*.025,3.09,z,.11,.071,3.96,warning)
      flare.add(face+sign*.11,3.08,z,5.35,.93,warning)
    }
  }
  let seed=911
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(const st of s.stations){
    if(st.kind!=='window')continue
    for(let j=0;j<40;j++){
      const x=st.x+rand()*3-1.5,z=st.z+rand()*3-1.5
      lower.debris(x,.022,z,.05+rand()*.26,.03+rand()*.12,.05+rand()*.24,j%2?p.edge:steel,rand()*6)
    }
  }
  for(let j=0;j<41;j++){
    const x=(rand()-.5)*33,z=(rand()-.5)*23
    lower.box(x,.009,z,.16,.014,.23,j%3?'#898276':'#c0b29a',rand()*6)
  }
  high.add(flare.build())
  lower.finish()
  roof.finish()
  const light=new T.PointLight(warning,5,6,1.8)
  if(surfaces.quality>=2)high.add(light)
  const doors=s.stations.filter(q=>q.kind==="door")
  return (t:number,cam:T.Camera)=>{
    high.visible=cam.position.y<4
    const nearest=doors[cam.position.x<0?0:1]
    light.position.set(nearest.x+(cam.position.x<nearest.x?-1.25:1.25),2.37,nearest.z+1.62)
    light.intensity=5.3+Math.sin(t*3)*1.5+Math.cos(t*16)*.22
  }
}
