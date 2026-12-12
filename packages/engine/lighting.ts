import * as T from 'three'
import type {Mode} from '../simulation/types'
import type {Profile} from '../progression'
import {firstPerson} from './perspective'
import {light} from './stage'

export function fieldLight(scene:T.Scene,mode:Mode,prefs:Profile){
 if(!firstPerson(mode))return light(scene)
 const night=mode==='zombies'
 const sun=new T.DirectionalLight(night?0xabcaff:0xffe4be,night?1.05:2.35)
 sun.castShadow=prefs.shadows
 sun.shadow.mapSize.setScalar(prefs.quality===4?2048:prefs.quality<=1?512:1024)
 sun.shadow.bias=-.00032
 sun.shadow.normalBias=.022
 sun.shadow.radius=2
 const fill=new T.HemisphereLight(night?0xbad9ff:0xcde7ff,night?0x394675:0x956563,night?1.4:1.8)
 const rim=new T.DirectionalLight(night?0xffb282:0x8edfff,night?1.3:1.15)
 rim.position.set(-6,4,-8)
 scene.add(sun,fill,rim)
 return sun
}
/** Preserve geometry in the shadow pass. Only suppress color and depth for the local eye. */
export function shadowOnly(root:T.Object3D,camera:T.Camera){
 const original=new Map<T.Mesh,T.Material|T.Material[]>()
 const copies:T.Material[]=[]
 root.traverse(node=>{
 if(!(node instanceof T.Mesh))return
 original.set(node,node.material)
 const mats=[node.material].flat().map(m=>m.clone())
 copies.push(...mats)
 node.material=Array.isArray(node.material)?mats:mats[0]
 node.onBeforeRender=(_r,_s,eye)=>{
 mats.forEach(m=>{m.colorWrite=m.depthWrite=eye!==camera})
 }
 })
 return ()=>{original.forEach((mat,node)=>{node.material=mat;node.onBeforeRender=()=>{}});copies.forEach(m=>m.dispose())}
}
