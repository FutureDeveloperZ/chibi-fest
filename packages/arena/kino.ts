import {sky} from './sky'
import {devices} from './kino-devices'
import {projection,dust} from './kino-atmosphere'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import type {Match} from '../simulation/types'
import {powerName} from '../simulation/kino'
import {theaterFinish} from './kino-finish'
import {halos} from './bunker-light'

type SetData={
  art:[string,number,number,number,number,number,number,number][]
  lights:[number,number,number,number,number,number,number,number,number][]
}

export function kinoScene(scene:T.Scene,s:Match,quality=3){
  const root=new T.Group(),bg=scene.background,oldFog=scene.fog
  root.name='Nino Theater'
  scene.add(root)
  scene.background=new T.Color(0x52657a)
  const wind=sky(scene,s,root)
  scene.fog=new T.FogExp2(0x44505e,.025)
  const textures=new Set<T.Texture>()
  const layers=new Map<string,T.Group>()
  const doors=s.stations.map((q,i)=>q.kind==='door'&&q.cost?i:-1).filter(i=>i>=0)
  const boxes=s.stations.map((q,i)=>q.device==='box'?i:-1).filter(i=>i>=0)
  const machine=devices(root,s)
  const projector=typeof document==='undefined'?undefined:projection(root,textures)
  const motes=dust(root,quality>=2?975:300)
  let disposed=false,finish:T.ShaderMaterial|undefined
  function layer(name:string){
    if(!layers.has(name)){
      const g=new T.Group();g.name=name;layers.set(name,g);root.add(g)
    }
    return layers.get(name)!
  }
  const released=new Set<T.Material|T.BufferGeometry>()
  function free(item:T.Material|T.BufferGeometry){
    if(released.has(item))return
    item.dispose()
    released.add(item)
  }
  function release(o:T.Object3D){
    if(o instanceof T.Mesh||o instanceof T.Points||o instanceof T.Line){
      free(o.geometry)
      if(Array.isArray(o.material))o.material.forEach(free)
      else free(o.material)
      if(o instanceof T.InstancedMesh)o.dispose()
    }else if(o instanceof T.Light)o.dispose()
  }
  async function texture(file:string){
    const tex=await new T.TextureLoader().loadAsync('/environment/'+file+'.webp')
    tex.flipY=false
    tex.anisotropy=quality>=3?4:1
    if(disposed)tex.dispose()
    else textures.add(tex)
    return tex
  }
  async function load(){
    const [glb,surface,baked,grit,gallery,portraits,cloth,industry,tracks,data]=await Promise.all([
      new GLTFLoader().loadAsync('/environment/kino.glb'),
      texture('kino-surfaces'),texture('kino-light'),texture('patina'),texture('kino-gallery'),texture('kino-portraits'),texture('missilis'),texture('kino-industry'),texture('kino-wear'),
      new T.FileLoader().setResponseType('json').loadAsync('/environment/kino.json') as unknown as Promise<SetData>
    ])
    if(disposed){glb.scene.traverse(release);return}
    baked.generateMipmaps=false
    baked.minFilter=T.LinearFilter
    grit.wrapS=grit.wrapT=T.RepeatWrapping
    gallery.colorSpace=portraits.colorSpace=cloth.colorSpace=industry.colorSpace=T.SRGBColorSpace
    finish=theaterFinish(surface,baked,grit,cloth,industry,tracks,quality)
    for(const part of [...glb.scene.children]){
      if(!(part instanceof T.Mesh))continue
      free(part.material)
      part.material=finish
      layer(part.name).add(part)
    }
    const prints=new T.MeshBasicMaterial({map:gallery,color:0xa19482})
    const patrons=new T.MeshBasicMaterial({map:portraits,color:0xe3d5c6})
    for(const [name,x,y,z,index,w,h,angle] of data.art){
      const geo=new T.PlaneGeometry(w,h)
      const uv=geo.attributes.uv
      const cols=index<4?4:2
      for(let i=0;i<4;i++)uv.setXY(i,(index%cols+.009+uv.getX(i)*.982)/cols,(Math.floor((index%4)/cols)+.009+(1-uv.getY(i))*.982)/2)
      const m=new T.Mesh(geo,index<4?prints:patrons)
      m.position.set(x,y,z);m.rotation.y=angle
      layer(name).add(m)
    }
    const flare=halos()
    for(const [x,y,z,r,g,b,,,size] of data.lights){
      flare.add(x,y,z,size,size,'#'+new T.Color(r,g,b).multiplyScalar(.47).getHexString())
    }
    root.add(flare.build())
  }
  const ready=typeof document==='undefined'?Promise.resolve():load()
  return {
    ready,
    update(t:number,cam:T.Camera,match=s){
      const grid=match.stations.find(q=>q.name===powerName)
      const power=Boolean(grid?.open)
      const opening=power?(t===0||grid?.openedAt===undefined?1:T.MathUtils.smoothstep(match.tick-grid.openedAt,0,52)):0
      if(finish){finish.uniforms.power.value=opening;finish.uniforms.time.value=t}
      projector?.(match,t,opening>.85)
      machine(match,t,power)
      wind(t,cam)
      motes(t)
      const {x,z}=cam.position
      const lobby=z>11 && Math.abs(x)<17
      const sealed=lobby&&!power&&!doors.some(i=>match.stations[i].open)
      const booth=z<-25.5
      for(const [name,g] of layers){
        if(booth)g.visible=['Booth','Bench','Return'].includes(name)
        else if(['Booth','Bench','Return'].includes(name))g.visible=false
        else if(sealed)g.visible=['Lobby','LobbyPad','Vendor0','MainDoors','Gate0','Gate4','Portal0','Portal4','Street','Window0','Window1','Mystery8'].includes(name)
        else g.visible=true
      }
      const main=layers.get('MainDoors')
      if(main){
        main.visible &&= opening<1
        main.scale.y=1-.99*opening
        main.position.y=2.923*opening
      }
      for(const name of ['CurtainL','CurtainR']){
        const panel=layers.get(name)
        if(panel){
          panel.scale.x=1-.87*opening
          panel.position.x=opening*(name==='CurtainL'?-6.53:6.53)
        }
      }
      doors.forEach((q,i)=>{
        const g=layers.get('Gate'+i)
        if(g)g.visible &&= !match.stations[q].open
      })
      boxes.forEach((q,i)=>{
        const g=layers.get('Mystery'+i)
        if(g)g.visible &&= !match.stations[q].open
      })
    },
    dispose(){
      disposed=true
      root.removeFromParent()
      root.traverse(release)
      textures.forEach(t=>t.dispose())
      root.clear();layers.clear()
      scene.background=bg;scene.fog=oldFog
    }
  }
}
