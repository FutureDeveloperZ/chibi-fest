import {coinScene} from './coin'
import {isCoin} from '../simulation/coin'
import {kinoScene} from './kino'
import {isKino} from '../simulation/kino'
import {airfieldScene} from './airfield'
import {isAirfield} from '../simulation/airfield'
import {cityCulling} from "./culling"
import {avenue} from "./avenue"
import {city} from "./city"
import * as T from 'three'
import type { Match } from '../simulation/types'
import {bunkerInterior} from './bunker'
import {Surfaces} from './surfaces'
import {sky} from './sky'
import {scenery} from './scenery'
import { banners } from './banners'
import { architecture } from './architecture'
import { deck } from './deck'
import { palette } from './palette'

/** Arena owns its static meshes and streamed textures. Match view owns actors and stations. */
export function createArena(scene:T.Scene,s:Match,quality=2){
  if(isCoin(s))return coinScene(scene,s,quality)
  if(isKino(s))return kinoScene(scene,s,quality)
  if(isAirfield(s))return airfieldScene(scene,s,quality)
  const root=new T.Group()
  scene.add(root)
  const bg=scene.background,fog=scene.fog
  const surfaces=new Surfaces(quality)
  const colors=palette(s)
  scene.background=new T.Color(colors.trim)
  const field=deck(s,colors)
  root.add(field)
  const interior=s.mode==='zombies'?bunkerInterior(root,s,colors,surfaces):undefined
  if(s.mode!=='zombies'&&s.mode!=='royale')root.add(banners(s,colors))
  const streets=s.mode==="royale"?city(root,s,surfaces):undefined
  const cull=streets?cityCulling(root):undefined
  if(streets)avenue(root,s,surfaces)
  if(!streets)architecture(root,s,colors,surfaces)
  const fps=s.mode==='zombies'||s.mode==='royale'||s.mode==='strike'
  const wind=fps?sky(scene,s,root):undefined
  if(fps){
    const old=field.material
    const ground=new T.Mesh(field.geometry,surfaces.material(s.mode==='zombies'?'concrete':'asphalt',old.map))
    ground.receiveShadow=true
    old.dispose()
    root.remove(field)
    root.add(ground)
    if(s.mode!=='strike')scenery(root,s)
  }
  return {
    ready:Promise.resolve(),
    update(t:number,cam:T.Camera){wind?.(t,cam);interior?.(t,cam);streets?.(t,cam);cull?.(cam)},
    dispose(){
      root.removeFromParent()
      root.traverse(obj=>{
       if(obj instanceof T.Mesh){
         obj.geometry.dispose()
         obj.material.map?.dispose()
         obj.material.dispose()
         if(obj instanceof T.InstancedMesh)obj.dispose()
       }else if(obj instanceof T.Light)obj.dispose()
      })
      surfaces.dispose()
      root.clear()
      scene.background=bg;scene.fog=fog
    }
  }
}
