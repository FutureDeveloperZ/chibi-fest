import * as T from 'three'
import type { Match } from '../simulation/types'
import type { Surfaces } from './surfaces'

function shadeTree(seed:number){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=256
 const g=canvas.getContext('2d')!
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 for(let i=0;i<640;i++){
   const x=rand()*256,y=rand()*256
   g.fillStyle=i%3?'#ecf6f527':'#77456c22'
   g.beginPath();g.ellipse(x,y,5+rand()*7,4+rand()*4,rand()*Math.PI,0,Math.PI*2);g.fill()
 }
 const texture=new T.CanvasTexture(canvas);texture.wrapS=texture.wrapT=T.RepeatWrapping
 return texture
}

/** Compact street furniture sits inside the collision margin. Crowns and lamps clear the walking lane. */
export function avenue(root:T.Group,s:Match,tiles:Surfaces){
 const frame=new T.MeshLambertMaterial()
 const warm=new T.MeshBasicMaterial({toneMapped:false})
 const leaf=shadeTree(4995)
 const leaves=new T.MeshLambertMaterial()
 leaves.onBeforeCompile=shader=>{
   shader.uniforms.uFleck={value:leaf}
   shader.vertexShader='varying vec2 vLeaf;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     transformed*=1.+.081*sin(position.y*15.)*cos(position.x*13.)+.043*cos(position.z*41.);
     vLeaf=uv*vec2(2.,1.6);
   `)
   shader.fragmentShader='varying vec2 vLeaf; uniform sampler2D uFleck;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     diffuseColor.rgb*=.61+.76*texture2D(uFleck,vLeaf).r;
   `)
 }
 leaves.customProgramCacheKey=()=>'petal-canopy'
 leaves.addEventListener('dispose',()=>leaf.dispose())
 function pool(g:T.BufferGeometry,m:T.Material,limit:number){
   const mesh=new T.InstancedMesh(g,m,limit)
   mesh.count=0;root.add(mesh);return mesh
 }
 const canopies=pool(new T.IcosahedronGeometry(1,tiles.quality>=3?1:0),leaves,5600)
 const stems=pool(new T.CylinderGeometry(.31,.5,1,6),frame,2400)
 const posts=pool(new T.BoxGeometry(),frame,4600)
 const glass=pool(new T.BoxGeometry(),warm,2000)
 const obj=new T.Object3D(),color=new T.Color()
 const quality=tiles.quality
 const put=(m:T.InstancedMesh,x:number,y:number,z:number,w:number,h:number,d:number,hex:string,angle=0,tilt=0)=>{
   if(m.count>=m.instanceMatrix.count)return
   obj.position.set(x,y,z);obj.rotation.set(0,angle,tilt,'YXZ');obj.scale.set(w,h,d);obj.updateMatrix()
   m.setMatrixAt(m.count,obj.matrix)
   m.setColorAt(m.count++,color.set(hex))
 }
 let seed=8856
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 for(const {x,z,w,d} of s.cover){
   const small=w<8
   const dir=z>0?-1:1
   const facing=z+dir*(d/2+.12)
   const blossom=x<0&&z<0?['#855c97','#d76a9a','#fa9cc0','#ffb3bc']:x>0&&z<0?['#24535f','#26737e','#428999','#82b69c']:x<0?['#584488','#9768c7','#b296e8','#f3b0ef']:['#783f69','#cc5f61','#fc9575','#ffb065']
   for(const side of [-1,1]){
     const column=x+side*(w/2-.56)
     if(small&&side===1){
       const height=5.16+rand()*1.7
       const z1=facing+dir*1.11
       put(posts,column,height*.5,facing,.14,height,.14,'#253350')
       put(posts,column,.47,facing,.24,.94,.24,'#3a4a63')
       put(posts,column,height,facing+dir*.75,.18,.14,1.75,'#344462')
       put(posts,column,height,z1,.49,.21,1.04,'#182342')
       put(glass,column,height-.122,z1,.42,.08,.96,'#fff4bb')
       for(let k=0;k<3;k++)put(glass,column,.47+k*.16,facing,.26,.064,.26,'#ffba3c')
       // Signal flags distinguish side streets from the four district avenues.
       put(posts,column-.45,4.14,facing+dir*.044,.81,1.69,.033,blossom[1])
       put(glass,column-.45,4.26,facing+dir*.074,.44,.44,.036,'#fff3df',0,.785)
       put(posts,column-.47,5.06,facing,.94,.062,.062,'#171936')
       continue
     }
     if(!small&&quality===0&&side===1)continue
     const px=small?column:x+side*w*.37
     const pz=facing+dir*.016
     const h=(small?3.14:4.8)+rand()*1.3
     put(stems,px,h*.5,pz,.29,h,.29,'#4b3d50')
     put(posts,px,.23,pz,.73,.46,.32,'#232d4a')
     put(posts,px,.49,pz,.76,.087,.36,'#a4918f')
     const base=h-1.3
     for(let k=-1;k<=1;k+=2)put(stems,px-k*.39,base+.51,pz+dir*.22,.172,1.69,.172,'#4e3a4d',0,k*.65)
     const spread=small?1.36:2.53
     for(let n=0;n<(quality>0?7:4);n++){
       const a=n*2.4
       const r=n*spread*.137
       const grow=spread*(.55+rand()*.36)
       put(canopies,px+r*Math.cos(a),h+.46-(n*.115)+rand()*.4,pz+dir*(.63+r*Math.sin(a)),grow,grow*.77,grow*.79,blossom[Math.max(0,3-Math.floor(n*.54))],a,.21*Math.sin(a))
     }
   }
 }
}
