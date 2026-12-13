import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type {Match} from '../simulation/types'
import {coverHeight} from '../simulation/arena'
import {shopSigns} from './city-signs'
import type {Surfaces} from './surfaces'

function glazing(){
 const mat=new T.MeshStandardMaterial({metalness:.24,roughness:.19})
 mat.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec2 vEyeWindow;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 pane=(instanceMatrix*vec4(position,1.)).xyz;
      vEyeWindow=vec2(abs(normal.z)>.7?pane.x:pane.z,pane.y);
   `)
   shader.fragmentShader='varying vec2 vEyeWindow;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
     vec3 reflected=reflect(-normalize(vViewPosition),normal);
     float edge=pow(max(0.,1.-abs(dot(normalize(vViewPosition),normal))),3.);
     vec3 glass=mix(vec3(.012,.036,.078),vec3(.2,.49,.61),smoothstep(-.48,.39,reflected.y));
     vec2 facade=vEyeWindow;
    float panes=smoothstep(.018,.024,abs(fract(facade.x*.78)-.5));
    float glint=.07*smoothstep(.75,.85,fract(facade.x*.84+facade.y*.51));
    float band=step(.5,fract(facade.y*7.))*smoothstep(.24,.79,fract(facade.y*.53));
    glass+=vec3(glint+band*.03);
    glass=mix(vec3(.028,.04,.06),glass,panes);
    outgoingLight+=glass*(.34+edge*.55);
     #include <opaque_fragment>
   `)
 }
 mat.customProgramCacheKey=()=>'city-glass'
 return mat
}

function contact(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=128
 const c=canvas.getContext('2d')!
 c.fillStyle='#03071b'
 for(let i=1;i<=15;i++){
  c.globalAlpha=.074
  c.fillRect(i,i,128-i*2,128-i*2)
 }
 return new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false,opacity:.74})
}

/** Main silhouettes stay resident. Refill nearby trim buffers only after the camera changes street. */
export function city(root:T.Group,s:Match,tiles:Surfaces){
 const quality=tiles.quality
 const shape=new T.BoxGeometry()
 const stone=tiles.material('concrete')
 const steel=tiles.material('plate')
 const dark='#1b253e',aluminium='#94a4be'
 const object=new T.Object3D(),color=new T.Color()
 function batch(geometry:T.BufferGeometry,mat:T.Material,n:number,shadow=false){
   const mesh=new T.InstancedMesh(geometry,mat,n)
   mesh.count=0
   mesh.frustumCulled=false
   mesh.receiveShadow=!mat.transparent
   mesh.castShadow=shadow&&quality>=2
   root.add(mesh)
   return mesh
 }
 const buildings=batch(quality>=2?new RoundedBoxGeometry(1,1,1,1,.017):shape,tiles.material('concrete',null,true),480,true)
 const shade=batch(new T.PlaneGeometry().rotateX(-Math.PI/2),contact(),455)
 const windows=batch(shape,glazing(),1900)
 const concrete=batch(shape,stone,3900)
 const detail=batch(shape,steel,3600,true)
 const neon=batch(shape,new T.MeshBasicMaterial({toneMapped:false}),1100)
 const pipes=batch(new T.CylinderGeometry(.5,.5,1,9),steel,740)
 for(const pool of [detail,pipes,neon])pool.userData.dynamic=true
 const signs=shopSigns(root)
 function put(pool:T.InstancedMesh,x:number,y:number,z:number,w:number,h:number,d:number,hex:string,turn=0,slope=0){
   if(pool.count===pool.instanceMatrix.count)return
   object.position.set(x,y,z);object.scale.set(w,h,d);object.rotation.set(0,turn,slope,'YXZ');object.updateMatrix()
   pool.setMatrixAt(pool.count,object.matrix)
   pool.setColorAt(pool.count++,color.set(hex))
 }
 const structures=s.cover.map(c=>{
  const {x,z,w,d}=c,h=coverHeight(s,c)
  const district=x<0?(z<0?0:1):(z<0?2:3)
  const seed=Math.floor(Math.abs(x)/50)*3+Math.floor(Math.abs(z)/50)*7+district*2
  const base=['#67948a','#9280b0','#7a9dab','#bf8879'][district]
  const accent=['#7effcf','#ff82e3','#ffbb51','#92efff'][district]
  const small=w<8
  put(buildings,x,h/2,z,w-.18,h,d-.18,base)
  put(shade,x,.014,z,w+3,1,d+3,'#ffffff')
  put(concrete,x,.26,z,w,.52,d,dark)
  put(concrete,x,h-.19,z,w,.31,d,dark)
  put(concrete,x,2.79,z,w+.06,.23,d+.06,aluminium)
  if(!small)put(concrete,x,3.87,z,w+.16,.22,d+.16,dark)
  for(const sign of [-1,1]){
    put(windows,x,1.62,z+sign*(d/2-.046),w-.87,1.85,.16,dark)
    put(windows,x+sign*(w/2-.046),1.6,z,.16,1.78,d-.76,dark)
    if(!small){
      put(windows,x,h-1.58,z+sign*(d/2-.044),w-1.04,1.44,.18,dark)
      put(windows,x+sign*(w/2-.044),h-1.58,z,.18,1.44,d-1.04,dark)
    }
    signs.place(x,3.29,z+sign*(d/2+.049),sign<0?Math.PI:0,5.21,.78,seed)
    for(const b of [-1,1])put(concrete,x+sign*(w/2-.24),h*.5,z+b*(d/2-.24),.5,h,.5,seed%3===1?aluminium:dark)
  }
  return {x,z,w,d,h,seed,small,accent}
 })
 function furnish(b:typeof structures[number]){
   const {x,z,w,d,h,small,seed,accent}=b
   for(const sign of [-1,1]){
     const edge=z+d/2*sign,side=x+w/2*sign
     put(neon,x,2.64,edge,5.28,.072,.22,accent)
     put(detail,x,2.84,edge,.88*w,.21,1.23,dark)
     for(const b of [-1,1]){
      put(detail,x+b*(w*.5-.72),1.47,edge,.11,2.32,.187,aluminium)
      put(detail,x+b*(w*.25),1.47,edge,.087,2.32,.14,dark)
      put(detail,x+b*(w*.31),.72,edge,w*.32,.071,.18,aluminium)
    }
    put(detail,x,1.36,edge,2.03,2.72,.16,steelColor(seed))
     put(detail,x,1.37,edge+sign*.094,1.82,2.52,.068,dark)
     for(const a of [-1,1]){
       put(detail,x+a*.44,1.38,edge+sign*.137,.82,2.41,.038,'#425770')
       put(neon,x+a*.44,1.59,edge+sign*.17,.54,.064,.018,accent)
     }
     for(let j=0;j<6;j++){
       put(detail,side+sign*.028,1.61, z+(j-2.5)*(d-.87)/6,.11,1.96,.086,aluminium)
       if(!small)put(detail,x+(j-2.5)*(w-.86)/6,h-1.6,edge,.1,1.53,.13,dark)
     }
     // Downspouts, electrical cabinet, fins and a shielded status lamp.
     const water=side+sign*.125
     put(pipes,water,h/2,z-d*.32,.15,h,.15,aluminium)
     put(detail,water,1.24,z+d*.1,.27,1.78,1.21,dark)
     for(let j=0;j<7;j++)put(detail,side+sign*.272,1+j*.116,z+d*.1,.06,.05,.98,aluminium)
     put(neon,side+sign*.274,1.91,z+d*.1,.08,.09,.78,accent)
     if(!small){
       // High service walkways and guard rails mounted above the route.
       put(detail,side,3.19,z,1.37,.13,d-.36,dark)
       for(const y of [3.67,4.1])put(detail,side+sign*.65,y,z,.065,.068,d-.36,accent)
       for(let j=-3;j<=3;j++)put(detail,side+sign*.65,3.67,z+j*(d-.45)/6,.07,.95,.07,aluminium)
       if(seed%2===0){
        for(let j=0;j<10;j++)put(detail,x-w*.32+j*.38,3.36+.195*j,edge+sign*.32,.4,.089,.71,aluminium)
        put(detail,x-w*.32+1.72,5.12,edge+sign*.66,4.12,.061,.062,accent,0,.477)
       }
     }
   }
   if(seed%3!==1){
    const x1=x+w*.25
    put(detail,x1,h+.31,z,2.04,.62,1.51,aluminium)
    put(pipes,x1,h+.64,z,1.25,.11,1.25,dark)
    for(let i=-3;i<=3;i++)put(detail,x1+.15*i,h+.72,z,.042,.05,1.24,aluminium)
   }
 }
 function steelColor(seed:number){return ['#a6b4bd','#484565','#c7774b'][seed%3]}
 let lastX=Infinity,lastZ=Infinity
 const range=quality===0?38:quality===1?50:77
 return (t:number,cam:T.Camera)=>{
   signs.animate(t)
   const {x,z}=cam.position
   if(Math.abs(lastX-x)+Math.abs(lastZ-z)<6)return
   lastX=x;lastZ=z
   detail.count=neon.count=pipes.count=0
   for(const b of structures)if((b.x-x)**2+(b.z-z)**2<range*range)furnish(b)
   for(const pool of [detail,neon,pipes]){
     pool.instanceMatrix.needsUpdate=true
     if(pool.instanceColor)pool.instanceColor.needsUpdate=true
   }
 }
}
