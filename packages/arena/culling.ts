import * as T from 'three'

/** Compact static instances by street block. Frustum padding keeps nearby off-screen
 * shadow casters and avoids updating GPU buffers on tiny camera changes. */
function partition(mesh:T.InstancedMesh){
 const source=mesh.instanceMatrix.array.slice()
 const tint=mesh.instanceColor?.array.slice()
 const blocks=new Map<number,{bounds:T.Sphere,indices:number[]}>()
 const radius=mesh.name?72:54
 for(let i=0;i<mesh.count;i++){
   const x=Math.floor(source[i*16+12]/40)
   const z=Math.floor(source[i*16+14]/40)
   const id=x+z*100
   if(!blocks.has(id))blocks.set(id,{bounds:new T.Sphere(new T.Vector3(x*40+20,9,z*40+20),radius),indices:[]})
   blocks.get(id)!.indices.push(i)
 }
 mesh.frustumCulled=false
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
 return (frustum:T.Frustum,eye:T.Vector3,range:number)=>{
   let out=0
   for(const cell of blocks.values()){
     const r=range+cell.bounds.radius
     if(cell.bounds.center.distanceToSquared(eye)>r*r||!frustum.intersectsSphere(cell.bounds))continue
     for(const index of cell.indices){
       for(let j=0;j<16;j++)mesh.instanceMatrix.array[out*16+j]=source[index*16+j]
       if(tint&&mesh.instanceColor)
         for(let j=0;j<3;j++)mesh.instanceColor.array[out*3+j]=tint[index*3+j]
       out++
     }
   }
   mesh.count=out
   for(const a of [mesh.instanceMatrix,mesh.instanceColor]){
     if(!a||!out)continue
     a.clearUpdateRanges();a.addUpdateRange(0,out*a.itemSize)
     a.needsUpdate=true
   }
 }
}

export function cityCulling(root:T.Group){
 const batches=new Map<T.InstancedMesh,ReturnType<typeof partition>>()
 const frustum=new T.Frustum(),last=new T.Vector3(Infinity,0,0),view=new T.Quaternion()
 const projection=new T.Matrix4()
 let aspect=0
 return (cam:T.Camera)=>{
   let added=false
   root.traverse(m=>{
     if(m instanceof T.InstancedMesh&&m.count>45&&!m.userData.dynamic&&!m.geometry.getAttribute('panel')&&!batches.has(m)){
       batches.set(m,partition(m));added=true
     }
   })
   const width=cam.projectionMatrix.elements[0]
   if(!added&&width===aspect&&last.distanceToSquared(cam.position)<16&&Math.abs(view.dot(cam.quaternion))>.997)return
   last.copy(cam.position);view.copy(cam.quaternion);aspect=width
   cam.updateMatrixWorld()
   frustum.setFromProjectionMatrix(projection.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
   const range=216+240*T.MathUtils.smoothstep(last.y,4,52)
   for(const update of batches.values())update(frustum,last,range)
 }
}
