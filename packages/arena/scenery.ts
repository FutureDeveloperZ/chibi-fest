import { versionedAsset } from '../assets/version'
import {coverHeight} from "../simulation/arena"
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type {Match} from '../simulation/types'

const packs={
 ark:['hangar','supplies','toolcase','bags'],
 district:['hotel','station','unit'],
 docks:['ship','container','reefer','crane'],
 crystal:['geode','garage','stack'],
 wreck:['wreck'],
 tree:['tree']
} as const
type Pack=keyof typeof packs
type Model=typeof packs[Pack][number]
type Placement={x:number,y:number,z:number,size:number,yaw:number}

/** Dress only the collider footprints and out-of-bounds horizon, so missing art does not change routes. */
function plan(s:Match){
  const points=new Map<Model,Placement[]>()
  function add(name:Model,x:number,y:number,z:number,size:number,yaw=0){
    const list=points.get(name)??[]
    list.push({x,y,z,size,yaw})
    points.set(name,list)
  }
  if(s.mode==='royale'){
    for(const [i,c] of s.cover.entries()){
      const {x,z,w,d}=c
      const size=Math.min(w,d)*.69
      const roof=coverHeight(s,c)-.04
      const k=Math.floor(Math.abs(x)/50)+Math.floor(Math.abs(z)/50)
      if(w<8){
        if(k%4===2)add(k%2?'container':'reefer',x,roof,z,5.2,Math.PI/2)
      }else if(z<0&&x<0){
        add(k%2?'station':'unit',x,roof,z,size)
        add('tree',x+w*.36,roof,z+d*.33,4.1,k)
      }else if(z<0){
        add(k%3?'stack':'crane',x,roof,z,size)
      }else if(x<0){
        if(k%3!==0)add('geode',x,roof-.3,z,size,k)
        else add('garage',x,roof,z,size,k)
      }else{
        add(k%2?'hotel':'hangar',x,roof,z,size)
      }
    }
    for(let i=0;i<5;i++){
      add('ship',378,-.45,-45-i*62,45,-.1)
      add('crane',44+65*i,-.4,-381,38)
      add('geode',-380,-.45,36+i*77,60,i)
      add('wreck',-386,-.45,-70-i*71,46,.8)
    }
    add('wreck',-27,6.4,-24,6,.8)
  }else{
    for(const [i,c] of s.cover.entries()){
      if(Math.abs(c.x)===6)continue
      const size=Math.min(c.w,c.d)
      add(i%2?'supplies':'bags',c.x,1.86,c.z,size*.86)
    }
    for(const side of [-1,1]){
      add('toolcase',side*9,.74,-14.6,1.5)
      add('hangar',side*14,-1,-24,14)
      add('bags',side*9,0,14,3)
      if(s.map===4){
        add('wreck',side*29,-.1,-9,16,-side*.9)
      }else if(s.map===1){
        for(let i=0;i<7;i++)add('tree',side*21,-1,-16+i*5,6+i%3,i)
      }else if(s.map===2){
        add('crane',side*29,0,-3,21,side*1.57)
        for(let i=0;i<5;i++)add(i%2?'container':'reefer',side*21,0,-10+i*5,4.7)
      }else{
        for(let i=0;i<4;i++)add(i%2?'hotel':'station',side*26,-1,-13+i*10,9.5)
      }
    }
  }
  return points
}

/** Use one draw per repeated prop. The parent traverses and disposes attached GPU objects on exit. */
export function scenery(scene:T.Group,s:Match){
 const root=new T.Group()
 scene.add(root)
 const planByName=plan(s)
 const abort=new AbortController()
 const images=new Set<ImageBitmap>()
 root.addEventListener('removed',()=>{
    abort.abort()
    images.forEach(image=>image.close())
    images.clear()
 })
 async function load(key:Pack){
   const response=await fetch(versionedAsset('/environment/'+key+'.glb'),{signal:abort.signal})
   if(!response.ok)throw new Error(response.statusText)
   const asset=await new GLTFLoader().parseAsync(await response.arrayBuffer(),'')
   asset.scene.updateMatrixWorld()
   for(const item of asset.scene.children){
     if(!(item instanceof T.Mesh)||!(item.material instanceof T.MeshStandardMaterial))continue
     const bitmap=item.material.map?.image
     if(typeof ImageBitmap!=='undefined'&&bitmap instanceof ImageBitmap){
       if(abort.signal.aborted)bitmap.close()
       else images.add(bitmap)
     }
     const name=packs[key].find(id=>id===item.name)
     const placements=name&&planByName.get(name)
     if(!placements||abort.signal.aborted){
       item.geometry.dispose()
       item.material.dispose()
       if(abort.signal.aborted)item.material.map?.dispose()
       continue
     }
     const extent=new T.Box3().setFromObject(item).getSize(new T.Vector3())
     const fit=Math.max(extent.x,extent.z,.001)
     const matrix=new T.Object3D()
     const paint=new T.MeshLambertMaterial({map:item.material.map,side:T.DoubleSide})
     item.material.dispose()
     const batch=new T.InstancedMesh(item.geometry,paint,placements.length)
     batch.name=item.name
     batch.receiveShadow=true
     placements.forEach(({x,y,z,size,yaw},i)=>{
       matrix.rotation.y=yaw
       matrix.position.set(x,y,z)
       matrix.scale.setScalar(size/fit)
       matrix.updateMatrix()
       batch.setMatrixAt(i,matrix.matrix.multiply(item.matrixWorld))
     })
     root.add(batch)
   }
 }
 for(const key of Object.keys(packs) as Pack[]){
   if(packs[key].some(name=>planByName.has(name))){
     void load(key).catch(err=>{
       if(!abort.signal.aborted&&import.meta.env.DEV)console.warn('Scenery unavailable',key,err)
     })
   }
 }
}
