import * as T from 'three'
import type {Match} from '../simulation/types'

function createRocketMesh(){
  const g=new T.Group()
  const bodyMat=new T.MeshStandardMaterial({color:0x4b5548,roughness:.55,metalness:.35})
  const tipMat=new T.MeshStandardMaterial({color:0xc83228,roughness:.45,metalness:.25})
  const finMat=new T.MeshStandardMaterial({color:0x2a2f36,roughness:.6,metalness:.5})
  const flameMat=new T.MeshBasicMaterial({color:0xffaa33,transparent:true,opacity:.92,blending:T.AdditiveBlending,depthWrite:false})

  const body=new T.Mesh(new T.CylinderGeometry(.055,.055,.42,8),bodyMat)
  body.rotation.x=Math.PI/2
  g.add(body)

  const tip=new T.Mesh(new T.ConeGeometry(.062,.18,8),tipMat)
  tip.rotation.x=Math.PI/2
  tip.position.z=.29
  g.add(tip)

  for(const rot of [0,Math.PI/2]){
    const fin=new T.Mesh(new T.BoxGeometry(.22,.015,.12),finMat)
    fin.rotation.z=rot
    fin.position.z=-.18
    g.add(fin)
  }

  const flame=new T.Mesh(new T.ConeGeometry(.075,.36,7),flameMat)
  flame.rotation.x=-Math.PI/2
  flame.position.z=-.38
  flame.name='flame'
  g.add(flame)

  g.visible=false
  return g
}

/** One batch for in-flight streaks, plus pooled 3D warheads for rocket launchers. */
export class Tracers {
 private readonly head=new T.Vector3()
 private readonly tail=new T.Vector3()
 private readonly muzzle=new T.Vector3()
 private readonly forward=new T.Vector3()
 private readonly zAxis=new T.Vector3(0,0,1)
 private readonly stamp=new T.Object3D()
 private readonly tint=new T.Color()
 private readonly rockets:T.Group[]=[]
 readonly pool=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({transparent:true,opacity:.94,depthWrite:false,blending:T.AdditiveBlending}),512)
 constructor(){
  this.pool.frustumCulled=false
  for(let i=0;i<16;i++){
    const r=createRocketMesh()
    this.rockets.push(r)
    this.pool.add(r)
  }
 }
 update(s:Match,eye:T.PerspectiveCamera,slot:number,origin?:T.Vector3){
  const {head,tail,muzzle,forward,stamp,pool,rockets}=this
  eye.updateMatrixWorld()
  if(origin){
   muzzle.set(origin.x,origin.y,0).unproject(eye).sub(eye.position).normalize().multiplyScalar(.54).add(eye.position)
  }
  let streakCount=0
  let rocketCount=0
  const pulse=.85+.3*Math.sin(performance.now()*.045)
  for(let i=0;i<s.bullets.length;i++){
   const b=s.bullets[i]
   forward.set(b.vx,b.vy,b.vz).normalize()
   head.set(b.x,b.y+(b.deck??0),b.z)
   if(b.kind==='RL'){
    if(rocketCount<rockets.length){
      const r=rockets[rocketCount++]
      r.visible=true
      r.position.copy(head)
      r.quaternion.setFromUnitVectors(this.zAxis,forward)
      const flame=r.getObjectByName('flame')
      if(flame)flame.scale.set(1,pulse,1)
    }
    continue
   }
   if(streakCount>=512)continue
   tail.copy(head).addScaledVector(forward,-.68)
   if(origin&&b.owner===slot){
    const d=head.distanceTo(eye.position)
    if(d<.4)head.copy(eye.position).addScaledVector(forward,.4)
    tail.lerp(muzzle,Math.max(0,1-d/4))
   }
   const width=origin?.026:.094
   stamp.position.lerpVectors(head,tail,.5)
   stamp.scale.set(width,width,Math.max(.04,head.distanceTo(tail)))
   stamp.quaternion.setFromUnitVectors(this.zAxis,forward.subVectors(head,tail).normalize())
   stamp.updateMatrix()
   pool.setMatrixAt(streakCount,stamp.matrix)
   pool.setColorAt(streakCount,this.tint.setHex(b.owner===slot?0xffdc72:0xff795f))
   streakCount++
  }
  for(let i=rocketCount;i<rockets.length;i++)rockets[i].visible=false
  pool.count=streakCount
  pool.instanceMatrix.needsUpdate=true
  if(pool.instanceColor)pool.instanceColor.needsUpdate=true
 }
}
