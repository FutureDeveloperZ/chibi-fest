import * as T from 'three'

/** Detail repeats in world space while court paint stays registered to the collider layout. */
export function addDetail(material:T.MeshLambertMaterial,ground:boolean){
  const texture=new T.TextureLoader().load(ground?'/environment/asphalt.webp':'/environment/plate.webp',()=>{
    material.onBeforeCompile=shader=>{
      shader.uniforms.uFinish={value:texture}
      shader.vertexShader='varying vec2 vTile;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 point=(instanceMatrix*vec4(position,1.)).xyz;
          vTile=(abs(normal.y)>.8?point.xz:vec2(abs(normal.z)>.8?point.x:point.z,point.y))*.43;
        #else
          vTile=position.xz*.146;
        #endif
      `)
      shader.fragmentShader='varying vec2 vTile; uniform sampler2D uFinish;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        float grain=dot(texture2D(uFinish,vTile).rgb,vec3(.33));
        diffuseColor.rgb*=clamp(.41+grain*1.85,.52,1.58);
      `)
    }
    material.customProgramCacheKey=()=>ground?'asphalt':'plate'
    material.needsUpdate=true
  })
  texture.anisotropy=4
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  material.addEventListener('dispose',()=>texture.dispose())
}
