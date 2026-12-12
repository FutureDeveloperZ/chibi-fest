import * as T from 'three'
import type {Match} from '../simulation/types'
/** One batch for in-flight streaks. Viewmodel offset decays toward the simulated path. */
export class Tracers {
 private readonly head=new T.Vector3()
 private readonly tail=new T.Vector3()
 private readonly muzzle=new T.Vector3()
 private readonly forward=new T.Vector3()
 private readonly zAxis=new T.Vector3(0,0,1)
 private readonly stamp=new T.Object3D()
 private readonly tint=new T.Color()
 readonly pool=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({transparent:true,opacity:.94,depthWrite:false,blending:T.AdditiveBlending}),512)
 constructor(){this.pool.frustumCulled=false}
 update(s:Match,eye:T.PerspectiveCamera,slot:number,origin?:T.Vector3){
 const {head,tail,muzzle,forward,stamp,pool}=this
 eye.updateMatrixWorld()
 if(origin){
 muzzle.set(origin.x,origin.y,0).unproject(eye).sub(eye.position).normalize().multiplyScalar(.54).add(eye.position)
 }
 pool.count=Math.min(512,s.bullets.length)
 for(let i=0;i<pool.count;i++){
 const b=s.bullets[i]
 forward.set(b.vx,b.vy,b.vz).normalize()
 head.set(b.x,b.y+(b.deck??0),b.z)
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
 pool.setMatrixAt(i,stamp.matrix)
 pool.setColorAt(i,this.tint.setHex(b.owner===slot?0xffdc72:0xff795f))
 }
 pool.instanceMatrix.needsUpdate=true
 if(pool.instanceColor)pool.instanceColor.needsUpdate=true
 }
}
