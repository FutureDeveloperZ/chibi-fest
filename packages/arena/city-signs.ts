import * as T from 'three'

const brands=[
  ['NIGHT SHIFT','#181746','#7effcf'],
  ['ARK • TRANSIT','#243253','#ffda5d'],
  ['STAR POP','#e34174','#fff7df'],
  ['MIZU  24','#12668d','#9affff'],
  ['TETRA LINE','#49338a','#ffacda'],
  ['HARBOR  07','#9c4733','#fff4c2'],
  ['KITE  FM','#303553','#ff9756'],
  ['CHIBI FEST','#24387b','#80f4ff']
]
/** One local atlas for all street-front signs. No web font fetch or per-shop texture. */
export function shopSigns(root:T.Group){
 const canvas=document.createElement('canvas');canvas.width=768;canvas.height=1024
 const c=canvas.getContext('2d')!
 for(const [index,[name,bg,accent]] of brands.entries()){
   c.save()
   c.translate(0,index*128)
   c.fillStyle=bg;c.fillRect(0,0,768,128)
   c.fillStyle=accent
   for(const y of [7,115])c.fillRect(10,y,748,5)
   for(let k=0;k<3;k++){
     c.save();c.translate(44+18*k,64);c.rotate(.31)
     c.fillRect(-5,-29,10,58);c.restore()
   }
   c.font='italic 900 85px Kanit, sans-serif'
   c.textAlign='center';c.textBaseline='middle'
   c.fillText(name,379,67,529)
   c.beginPath()
   for(let i=0;i<10;i++){
    const a=i*Math.PI*.2-Math.PI/2,r=i%2?14:33
    c.lineTo(705+r*Math.cos(a),64+r*Math.sin(a))
   }
   c.fill()
   c.fillStyle='#0d134220'
   for(let i=0;i<128;i+=4)c.fillRect(0,i,768,1)
   c.restore()
 }
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const mat=new T.MeshBasicMaterial({map,toneMapped:false})
 const brightness={value:1}
 mat.onBeforeCompile=shader=>{
   shader.uniforms.uPower=brightness
   shader.vertexShader='attribute float panel;\n'+shader.vertexShader.replace('#include <uv_vertex>',`
    #include <uv_vertex>
    vMapUv.y=(7.-panel+.008+.984*uv.y)*.125;
   `)
   shader.fragmentShader='uniform float uPower;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
    #include <map_fragment>
    diffuseColor.rgb*=uPower;
   `)
 }
 mat.customProgramCacheKey=()=>'street-enamel-1'
 const plane=new T.PlaneGeometry()
 const labels=new T.InstancedBufferAttribute(new Float32Array(1024),1)
 plane.setAttribute('panel',labels)
 const signs=new T.InstancedMesh(plane,mat,1024)
 signs.count=0
 root.add(signs)
 const obj=new T.Object3D()
 return {
  place(x:number,y:number,z:number,angle:number,w:number,h:number,id:number){
    obj.position.set(x,y,z);obj.scale.set(w,h,1);obj.rotation.y=angle;obj.updateMatrix()
    labels.setX(signs.count,id%brands.length)
    signs.setMatrixAt(signs.count++,obj.matrix)
  },
  animate(t:number){
   brightness.value=1.24+.063*Math.sin(t*2.2)+.067*Math.sin(t*5.1)
  }
 }
}
