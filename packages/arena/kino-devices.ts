import * as T from 'three'
import type {Match} from '../simulation/types'

/** Small moving parts in the imported assemblies. Gameplay timers stay on the server. */
export function devices(root:T.Group,s:Match){
 const live=new T.Group()
 root.add(live)
 const effects:Array<(s:Match,t:number,power:boolean)=>void>=[]
 const cold=0x74eaff,heat=0xff742e
 const ring=new T.TorusGeometry(1,.019,5,56)
 const additive=(c:number)=>new T.MeshBasicMaterial({color:c,blending:T.AdditiveBlending,transparent:true,depthWrite:false})
 for(const [id,q] of s.stations.entries()){
   if(q.device==='pad'||q.device==='link'||q.device==='exit'){
     const mat=additive(cold)
     const r=q.device==='pad'?1.56:q.device==='exit'?.85:1.35
     const loop=new T.Mesh(ring,mat)
     loop.rotation.x=-Math.PI/2;loop.position.set(q.x,.116,q.z)
     live.add(loop)
     effects.push((m,t,power)=>{
        const stage=m.stations.find(a=>a.device==='pad')!
        const cooling=(stage.until??0)>m.tick
        loop.visible=power
        const cycle=(t*.57)%1
        loop.scale.setScalar(r*(.36+.69*cycle))
        mat.opacity=.86*(1.-cycle)
        mat.color.setHex(q.device==='exit'?cold:cooling?heat:stage.linked?0x5ef9ae:cold)
     })
   }
   if(q.device==='box'){
     const beam=new T.Mesh(new T.CylinderGeometry(.41,.16,3.56,12,1,true),new T.ShaderMaterial({
       transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
       vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
       fragmentShader:`varying vec2 v;void main(){gl_FragColor=vec4(.98,.64,.18,.14*(1.-v.y));}`
     }))
     beam.position.set(q.x,(q.deck??0)+2.77,q.z)
     live.add(beam)
     effects.push((m,t)=>{beam.visible=!m.stations[id].open;beam.scale.x=beam.scale.z=1+.11*Math.sin(t*2)})
   }
   if(q.device==='trap'||q.device==='turret'){
     const fire=q.name==='Fire trap'
     const turret=q.device==='turret'
     const position=new T.BufferAttribute(new Float32Array(3*2*12*9),3)
     const geo=new T.BufferGeometry()
     geo.setAttribute('position',position)
     const sparks=new T.LineSegments(geo,new T.LineBasicMaterial({color:fire?heat:turret?0xff4626:cold,transparent:true,blending:T.AdditiveBlending,depthWrite:false}))
     sparks.frustumCulled=false
     sparks.position.set(q.x,q.deck??0,q.z)
     live.add(sparks)
     const radius=turret?.74:3.11
     const edge=new T.Mesh(ring,additive(fire||turret?heat:cold))
     edge.scale.setScalar(radius);edge.rotation.x=-Math.PI/2;edge.position.copy(sparks.position);edge.position.y+=.062
     live.add(edge)
     effects.push((m,t)=>{
        sparks.visible=edge.visible=(m.stations[id].until??0)>m.tick
        if(!sparks.visible)return
        let n=0
        for(let i=0;i<12;i++){
          const a=i*Math.PI/6+t*.35
          let x=0,y=turret?1.4:.17,z=0
          for(let k=1;k<=9;k++){
             const f=k/9,r=radius*f
             position.setXYZ(n++,x,y,z)
             const phase=13.8*i+47.1*k+Math.floor(t*13)
             x=r*Math.cos(a)+.137*Math.sin(phase)
             z=r*Math.sin(a)+.137*Math.cos(phase)
             y=turret?1.4-f:fire?f*(1.1+Math.sin(phase)*.87):.25+.53*Math.abs(Math.cos(phase))
             position.setXYZ(n++,x,y,z)
          }
        }
        position.needsUpdate=true
     })
   }
 }
 return (m:Match,t:number,power:boolean)=>effects.forEach(fn=>fn(m,t,power))
}
