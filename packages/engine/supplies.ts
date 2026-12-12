import * as T from 'three'
import type {Match,Point} from '../simulation/types'

export function caches(scene:T.Scene){
 const pool=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.46}),512)
 pool.frustumCulled=false;pool.receiveShadow=true
 const pose=new T.Object3D(),color=new T.Color()
 scene.add(pool)
 return (s:Match,me:Point)=>{
 pool.count=0
 for(const q of s.pickups){
 if(q.cd||Math.abs(q.x-me.x)>46||Math.abs(q.z-me.z)>46||pool.count>506)continue
 const part=(x:number,y:number,w:number,h:number,d:number,c:number)=>{
 pose.position.set(q.x+x,y,q.z);pose.scale.set(w,h,d);pose.updateMatrix()
 pool.setMatrixAt(pool.count,pose.matrix);pool.setColorAt(pool.count++,color.setHex(c))
 }
 part(0,.115,.68,.23,.41,0x152945)
 part(0,.256,.71,.061,.43,q.kind==='ammo'?0xff5588:0x04e5ff)
 for(const x of [-.2,.2])part(x,.149,.047,.3,.442,0xffcb45)
 }
 pool.instanceMatrix.needsUpdate=true;if(pool.instanceColor)pool.instanceColor.needsUpdate=true
 }
}
