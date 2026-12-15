import * as T from 'three'
import type {Match} from '../simulation/types'
import {powerName} from '../simulation/kino'

export interface DeviceHandles {
  turretHeads: Map<number, T.Group>
}

/** Small moving parts and live effects in Nino Theater. Gameplay timers stay on the server. */
export function devices(root:T.Group,s:Match,handles:DeviceHandles){
 const live=new T.Group()
 root.add(live)
 const effects:Array<(s:Match,t:number,power:boolean)=>void>=[]
 const cold=0x74eaff,heat=0xff742e
 const ring=new T.TorusGeometry(1,.019,5,56)
 const additive=(c:number,opacity=1)=>new T.MeshBasicMaterial({color:c,blending:T.AdditiveBlending,transparent:true,opacity,depthWrite:false})

 // Power switch live status indicator & flip spark burst on the STROM cabinet.
 const powerLedMat=new T.MeshBasicMaterial({color:0xff3020})
 const powerLed=new T.Mesh(new T.BoxGeometry(.34,.065,.04),powerLedMat)
 powerLed.position.set(0,2.27,-24.13)
 live.add(powerLed)
 const flipSparkPos=new T.BufferAttribute(new Float32Array(3*2*10),3)
 const flipSparkGeo=new T.BufferGeometry()
 flipSparkGeo.setAttribute('position',flipSparkPos)
 const flipSparks=new T.LineSegments(flipSparkGeo,new T.LineBasicMaterial({color:0x98f2ff,transparent:true,blending:T.AdditiveBlending,depthWrite:false}))
 flipSparks.frustumCulled=false
 flipSparks.position.set(0,1.45,-24.05)
 live.add(flipSparks)
 effects.push((m,t,power)=>{
   const grid=m.stations.find(q=>q.name===powerName)
   const color=power?0x4effa6:0xff3524
   powerLedMat.color.setHex(color)
   const age=power&&grid?.openedAt!==undefined?m.tick-grid.openedAt:999
   flipSparks.visible=age>=0&&age<26
   if(flipSparks.visible){
     const spread=.25+.65*(age/26)
     for(let i=0;i<10;i++){
       const a=i*Math.PI*.2+age*.27
       flipSparkPos.setXYZ(i*2,Math.cos(a)*.12,Math.sin(a)*.12,0)
       flipSparkPos.setXYZ(i*2+1,Math.cos(a)*spread,Math.sin(a)*spread,.15+.25*Math.abs(Math.sin(a*3+t*20)))
     }
     flipSparkPos.needsUpdate=true
   }
 })

 const boxGeo=new T.BoxGeometry(1,1,1)
 const cylGeo=new T.CylinderGeometry(1,1,1,8,1,true)
 const flameGeo=new T.ConeGeometry(1,1,7,1,true)
 const sphereGeo=new T.SphereGeometry(1,10,8)
 const upVec=new T.Vector3(0,1,0)
 const tmpA=new T.Vector3(),tmpB=new T.Vector3(),tmpDir=new T.Vector3(),tmpMid=new T.Vector3()
 let turretIdx=0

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
     effects.push((m,t)=>{
       const cur=m.stations[id]
       beam.visible=!cur.open
       const openAge=cur.openedAt!==undefined?m.tick-cur.openedAt:999
       const surge=openAge>=0&&openAge<150?1.35:1
       beam.scale.set((1+.11*Math.sin(t*2))*surge,surge,(1+.11*Math.sin(t*2))*surge)
     })
   }
   if(q.device==='trap'){
     const fire=q.name==='Fire trap'
     const span=q.span??4
     const dx=q.zone?.x??q.x,dz=q.zone?.z??q.z,dy=q.deck??0
     const nx=q.normal?.x??0,nz=q.normal?.z??1
     const doorAngle=Math.atan2(nx,nz)

     // Doorway-contained live effect group (strictly across the doorway opening).
     const portal=new T.Group()
     portal.position.set(dx,dy,dz)
     portal.rotation.y=doorAngle
     live.add(portal)

     // Subtle glowing energy/heat curtain across the doorway.
     const curtainMat=new T.MeshBasicMaterial({
       color:fire?0xff5b1a:0x38d8ff,
       transparent:true,opacity:.22,
       blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
     })
     const curtain=new T.Mesh(new T.PlaneGeometry(span-.14,2.68),curtainMat)
     curtain.position.set(0,1.38,0)
     portal.add(curtain)

     // Jagged vertical electric arcs / flame jets + horizontal jamb arcs.
     const strands=fire?16:14
     const segs=8
     const position=new T.BufferAttribute(new Float32Array(3*2*strands*segs),3)
     const geo=new T.BufferGeometry()
     geo.setAttribute('position',position)
     const arcs=new T.LineSegments(geo,new T.LineBasicMaterial({
       color:fire?0xffa438:0x9ef4ff,
       transparent:true,blending:T.AdditiveBlending,depthWrite:false,
     }))
     arcs.frustumCulled=false
     portal.add(arcs)

     // Fire trap tapered flame cones (rising & jetting down) or Electric trap slim Tesla cores.
     const plumes:T.Mesh[]=[]
     const plumeMat=fire
       ?new T.ShaderMaterial({
          transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
          vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
          fragmentShader:`varying vec2 v;void main(){float a=sin(v.y*3.14159);vec3 col=mix(vec3(1.,.28,.04),vec3(1.,.86,.32),1.-v.y);gl_FragColor=vec4(col,.52*a);}`
        })
       :additive(0x88f4ff,.48)
     const plumeCount=fire?Math.round(span*3):5
     for(let p=0;p<plumeCount;p++){
       const m=new T.Mesh(fire?flameGeo:cylGeo,plumeMat)
       const u=(p/(plumeCount-1)-.5)*(span-.45)
       m.position.set(u,fire?(p%2?1.82:.92):1.35,0)
       if(fire&&p%2)m.rotation.z=Math.PI
       m.scale.set(fire?.26:.014,fire?1.75:2.55,fire?.26:.014)
       portal.add(m)
       plumes.push(m)
     }

     // Dynamic switch levers & status LEDs mounted on the wall switch box(es) beside the doorway.
     const swLevers:T.Group[]=[]
     const swLedMat=new T.MeshBasicMaterial({color:0xff3020})
     const switchSides=q.alt?[1,-1]:[1]
     const swWallX=q.x-.95*nx,swWallZ=q.z-.95*nz
     for(const faceSign of switchSides){
       const sw=new T.Group()
       sw.position.set(swWallX+faceSign*.50*nx,dy,swWallZ+faceSign*.50*nz)
       sw.rotation.y=Math.atan2(nx*faceSign,nz*faceSign)
       const led=new T.Mesh(boxGeo,swLedMat)
       led.position.set(0,1.50,0)
       led.scale.set(.14,.055,.045)
       sw.add(led)
       const leverPivot=new T.Group()
       leverPivot.position.set(0,1.33,0)
       const armMat=new T.MeshStandardMaterial({color:0xd8a650,roughness:.38,metalness:.65})
       const gripMat=new T.MeshStandardMaterial({color:fire?0xff5424:0xc82626,roughness:.45,metalness:.15})
       const arm=new T.Mesh(boxGeo,armMat)
       arm.position.set(0,.065,.075)
       arm.rotation.x=.78
       arm.scale.set(.032,.14,.028)
       const grip=new T.Mesh(boxGeo,gripMat)
       grip.position.set(0,.115,.12)
       grip.scale.set(.15,.042,.042)
       leverPivot.add(arm,grip)
       sw.add(leverPivot)
       swLevers.push(leverPivot)
       live.add(sw)
     }

     effects.push((m,t,power)=>{
       const cur=m.stations[id]
       const active=(cur.until??0)>m.tick
       const cooling=!active&&(cur.cooldownUntil??0)>m.tick
       const doorOpen=cur.gate===undefined||Boolean(m.stations[cur.gate]?.open)
       const ready=power&&doorOpen&&!active&&!cooling

       // Update wall switch LED & lever throw.
       swLedMat.color.setHex(
         active?(Math.sin(t*22)>0?(fire?0xffaa30:0x78f6ff):(fire?0xff3814:0x1cb8ff))
         :ready?0x38ff8c
         :cooling?0xff7824
         :0xb82222
       )
       const flip=active?1:0
       for(const lp of swLevers)lp.rotation.x=T.MathUtils.lerp(lp.rotation.x,flip*1.45,.28)

       portal.visible=active
       if(!active)return
       curtainMat.opacity=fire?.22+.09*Math.sin(t*19):.18+.10*Math.abs(Math.sin(t*24))
       for(let p=0;p<plumes.length;p++){
         const mMesh=plumes[p]
         if(fire){
           const flicker=.65+.45*Math.sin(t*21+p*2.3)
           mMesh.scale.set(.18+.11*flicker,1.35+.65*flicker,.18+.11*flicker)
           mMesh.position.y=(p%2?1.92:.82)+.12*Math.sin(t*16+p*1.7)
         }else{
           const flicker=.45+.65*Math.abs(Math.sin(t*29+p*3.7))
           mMesh.scale.set(.009+.011*flicker,2.55,.009+.011*flicker)
         }
       }
       let n=0
       const jitterTick=Math.floor(t*24)
       for(let i=0;i<strands;i++){
         if(!fire&&i>=strands-4){
           // Horizontal crackling arcs jumping between left & right doorway jambs.
           const h=.48+(i-(strands-4))*.58+.1*Math.sin(jitterTick+i*4.1)
           let x=-span*.48,y=h,z=0
           for(let k=1;k<=segs;k++){
             const f=k/segs
             position.setXYZ(n++,x,y,z)
             const phase=19.3*i+43.7*k+jitterTick*3.1
             x=span*(f-.5)*.96
             y=h+(k<segs?.22*Math.sin(phase):0)
             z=k<segs?.20*Math.cos(phase):0
             position.setXYZ(n++,x,y,z)
           }
         }else{
           // Vertical curtains spanning the doorway opening.
           const count=fire?strands:strands-4
           const baseU=(i/(count-1)-.5)*(span-.36)
           let x=baseU,y=fire?.08:2.62,z=0
           for(let k=1;k<=segs;k++){
             const f=k/segs
             position.setXYZ(n++,x,y,z)
             const phase=15.7*i+37.3*k+jitterTick*2.7
             if(fire){
               x=baseU+.24*Math.sin(phase)*f
               y=.08+f*2.55
               z=.26*Math.cos(phase)*f
             }else{
               x=baseU+(k<segs?.22*Math.sin(phase):0)
               y=2.62-f*2.52
               z=k<segs?.24*Math.cos(phase):0
             }
             position.setXYZ(n++,x,y,z)
           }
         }
       }
       position.needsUpdate=true
     })
   }
   if(q.device==='turret'){
     const myTurret=turretIdx++
     const baseY=q.deck??0
     const pivotY=baseY+1.28

     // Subtle active status ring at the turret pedestal base.
     const edgeMat=additive(0xff5228,.75)
     const edge=new T.Mesh(ring,edgeMat)
     edge.scale.setScalar(.56);edge.rotation.x=-Math.PI/2;edge.position.set(q.x,baseY+.06,q.z)
     live.add(edge)

     // Red targeting laser sight beam (visible whenever turret is active).
     const sightMat=additive(0xff2820,.42)
     const sight=new T.Mesh(cylGeo,sightMat)
     sight.frustumCulled=false
     live.add(sight)

     // Twin high-energy laser bolts + bright white cores + muzzle flashes + impact flash.
     const outerMat=additive(0xff3c18,.95)
     const coreMat=additive(0xfff0c2,1)
     const beams=[0,1].map(()=>{
       const outer=new T.Mesh(cylGeo,outerMat)
       const core=new T.Mesh(cylGeo,coreMat)
       outer.frustumCulled=core.frustumCulled=false
       live.add(outer,core)
       return {outer,core}
     })
     const flashMat=additive(0xffb84d,.95)
     const flashes=[0,1].map(()=>{
       const fMesh=new T.Mesh(sphereGeo,flashMat)
       live.add(fMesh)
       return fMesh
     })
     const hitMat=additive(0xff5a22,.92)
     const hitFlash=new T.Mesh(sphereGeo,hitMat)
     live.add(hitFlash)

     const baseYaw=q.z<-10?-.35:-.28
     let curYaw=baseYaw
     let curPitch=.22

     function placeBeam(mesh:T.Mesh,a:T.Vector3,b:T.Vector3,radius:number){
       tmpDir.subVectors(b,a)
       const len=tmpDir.length()
       if(len<.05){mesh.visible=false;return}
       mesh.visible=true
       tmpMid.addVectors(a,b).multiplyScalar(.5)
       mesh.position.copy(tmpMid)
       mesh.scale.set(radius,len,radius)
       mesh.quaternion.setFromUnitVectors(upVec,tmpDir.normalize())
     }

     effects.push((m,t)=>{
       const cur=m.stations[id]
       const active=(cur.until??0)>m.tick
       const head=handles.turretHeads.get(myTurret)
       edge.visible=active
       edgeMat.opacity=.45+.35*Math.sin(t*7)

       const shot=cur.target
       const shotAge=shot?m.tick-shot.tick:999
       const firing=active&&Boolean(shot)&&shotAge>=0&&shotAge<=8
       const tracking=active&&Boolean(shot)&&shotAge>=0&&shotAge<=48

       // Choose target aim angle: track zombie if firing/recently fired, otherwise scan smoothly.
       let wantYaw=baseYaw
       let wantPitch=.22
       if(tracking&&shot){
         const dx=shot.x-q.x,dy=shot.y-pivotY,dz=shot.z-q.z
         const horiz=Math.max(.001,Math.hypot(dx,dz))
         wantYaw=Math.atan2(dx,dz)
         wantPitch=-Math.atan2(dy,horiz)
       }else if(active){
         wantYaw=baseYaw+Math.sin(t*1.35+myTurret*1.7)*.85
         wantPitch=-.04+.06*Math.sin(t*2.1)
       }

       // Shortest-angle smooth tracking (snap immediately on static t===0 frames).
       let diff=wantYaw-curYaw
       while(diff>Math.PI)diff-=Math.PI*2
       while(diff<-Math.PI)diff+=Math.PI*2
       const rate=t===0?1:tracking?.42:.12
       curYaw+=diff*rate
       curPitch+=(wantPitch-curPitch)*rate

       // Apply turret head yaw/pitch & barrel recoil kickback on shot.
       const recoil=firing?Math.max(0,1-shotAge/5)*.085:0
       if(head){
         head.rotation.order='YXZ'
         head.rotation.y=curYaw
         head.rotation.x=curPitch
         head.position.set(
           q.x-Math.sin(curYaw)*Math.cos(curPitch)*recoil,
           pivotY+Math.sin(curPitch)*recoil,
           q.z-Math.cos(curYaw)*Math.cos(curPitch)*recoil,
         )
       }

       // Project targeting laser sight from turret optics while active.
       sight.visible=active
       if(active){
         const cosP=Math.cos(curPitch),sinP=Math.sin(curPitch)
         const fx=Math.sin(curYaw)*cosP,fy=-sinP,fz=Math.cos(curYaw)*cosP
         tmpA.set(q.x+fx*.46,pivotY+.14+fy*.46,q.z+fz*.46)
         if(tracking&&shot)tmpB.set(shot.x,shot.y,shot.z)
         else tmpB.set(tmpA.x+fx*8.5,Math.max(baseY+.05,tmpA.y+fy*8.5),tmpA.z+fz*8.5)
         placeBeam(sight,tmpA,tmpB,firing?.014:.009)
         sightMat.opacity=firing?.85:.36+.14*Math.sin(t*14)
       }

       // Render twin high-energy laser bolts + muzzle flashes + impact glow when firing.
       if(firing&&shot){
         const fade=Math.max(0,1-shotAge/9)
         outerMat.opacity=.92*fade
         coreMat.opacity=fade
         flashMat.opacity=.95*fade
         hitMat.opacity=.9*fade
         const rx=Math.cos(curYaw),rz=-Math.sin(curYaw)
         const cosP=Math.cos(curPitch),sinP=Math.sin(curPitch)
         const fx=Math.sin(curYaw)*cosP,fy=-sinP,fz=Math.cos(curYaw)*cosP
         tmpB.set(shot.x,shot.y,shot.z)
         for(let b=0;b<2;b++){
           const side=b===0?-1:1
           const mx=q.x+rx*side*.28+fx*.94
           const my=pivotY-.04+fy*.94
           const mz=q.z+rz*side*.28+fz*.94
           tmpA.set(mx,my,mz)
           placeBeam(beams[b].outer,tmpA,tmpB,.048*fade+.012)
           placeBeam(beams[b].core,tmpA,tmpB,.018*fade+.005)
           flashes[b].visible=true
           flashes[b].position.copy(tmpA)
           flashes[b].scale.setScalar((.14+.09*fade)*(b===0?1:.92))
         }
         hitFlash.visible=true
         hitFlash.position.copy(tmpB)
         hitFlash.scale.setScalar(.22+.16*fade)
       }else{
         for(let b=0;b<2;b++){
           beams[b].outer.visible=false
           beams[b].core.visible=false
           flashes[b].visible=false
         }
         hitFlash.visible=false
       }
     })
   }
 }
 return (m:Match,t:number,power:boolean)=>effects.forEach(fn=>fn(m,t,power))
}
