import * as T from 'three'
export type Finish='asphalt'|'plate'|'concrete'

/** Each room owns one set of tileable albedo, OpenGL normals and packed maps per surface.
 * Paint, stencils and team cues remain registered separately to the simulation. */
export class Surfaces {
 private loader=new T.TextureLoader()
 private tiles=new Map<string,Promise<T.Texture>>()
 private closed=false
 private resident=new Set<T.Texture>()
 constructor(readonly quality:number){}
 private tile(path:string){
   const existing=this.tiles.get(path)
   if(existing)return existing
   const loaded=this.loader.loadAsync('/environment/'+path+'.webp').then(texture=>{
     texture.anisotropy=this.quality>2?8:this.quality>0?4:1
     texture.wrapS=texture.wrapT=T.RepeatWrapping
     if(this.closed)texture.dispose();else this.resident.add(texture)
     return texture
   })
   this.tiles.set(path,loaded)
   return loaded
 }
 material(surface:Finish,paint:T.Texture|null=null,facade=false){
   const metal=surface==='plate'
   const mat=new T.MeshStandardMaterial({map:paint,metalness:metal?.25:.016,roughness:metal?.72:.94})
   const full=this.quality>=2
   const density={asphalt:.16,plate:.54,concrete:.29}[surface]
   const gain={asphalt:4.1,plate:5.5,concrete:5.1}[surface]
   Promise.all([this.tile(surface),full?this.tile(surface+'-normal'):null,full?this.tile(surface+'-orm'):null]).then(([albedo,normal,orm])=>{
     if(this.closed)return
     albedo.colorSpace=T.SRGBColorSpace
     mat.normalMap=normal
     mat.normalScale.setScalar(metal?.47:.64)
     mat.aoMap=orm
     mat.aoMapIntensity=.71
     mat.roughnessMap=orm
     mat.metalnessMap=orm
     mat.onBeforeCompile=shader=>{
      shader.uniforms.uFinish={value:albedo}
      shader.vertexShader='varying vec2 vTile; varying float vAltitude;\n'+shader.vertexShader.replace('#include <uv_vertex>',`
        #include <uv_vertex>
        #ifdef USE_INSTANCING
          vec3 point=(instanceMatrix*vec4(position,1.)).xyz;
          vec3 axis=normalize(mat3(instanceMatrix)*normal);
          vTile=(abs(axis.y)>.8?vec2(point.x,-point.z):vec2(abs(axis.z)>.8?point.x:-point.z,point.y))*${density};
          vAltitude=point.y;
        #else
          vTile=vec2(position.x,-position.z)*${density};
          vAltitude=1.;
        #endif
        #ifdef USE_NORMALMAP
         vNormalMapUv=vTile;
         vAoMapUv=vTile;
         vRoughnessMapUv=vTile;
         vMetalnessMapUv=vTile;
        #endif
      `)
      shader.fragmentShader='varying vec2 vTile; varying float vAltitude; uniform sampler2D uFinish;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        vec3 grain=texture2D(uFinish,vTile).rgb;
        diffuseColor.rgb*=clamp(.37+grain*${gain},vec3(.48),vec3(1.65));
        diffuseColor.rgb*=.53+.47*smoothstep(0.,.61,vAltitude);
      `)
     }
     if(facade){
       const previous=mat.onBeforeCompile
       mat.onBeforeCompile=(shader,r)=>{
         previous(shader,r)
         shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
           if(vAltitude>4.08 && abs(normal.y)<.98) {
            vec2 cell=vec2(vTile.x*2.43,(vAltitude-4.1)*.42);
            vec2 st=fract(cell);
            vec2 edge=abs(st-.5);
            float pane=(1.-smoothstep(.46,.475,edge.x))*(1.-smoothstep(.26,.28,edge.y));
            float windowID=fract(sin(dot(floor(cell),vec2(23.5,74.1)))*4375.);
            vec3 glass=mix(vec3(.025,.059,.117),vec3(.14,.28,.47),st.y);
            glass+=vec3(.54,.29,.091)*smoothstep(.86,.91,windowID);
            glass+=.08*smoothstep(.76,.82,fract(st.x+st.y*.58));
            outgoingLight=mix(outgoingLight,glass,pane*.88);
           }
           #include <opaque_fragment>
         `)
       }
     }
     mat.customProgramCacheKey=()=>surface+'-world-tile-'+facade
     mat.needsUpdate=true
   }).catch(()=>{/* Uncached detail can be absent offline. Preserve the painted base. */})
   return mat
 }
 dispose(){
   this.closed=true
   this.resident.forEach(t=>t.dispose())
   this.resident.clear()
   this.tiles.clear()
 }
}
