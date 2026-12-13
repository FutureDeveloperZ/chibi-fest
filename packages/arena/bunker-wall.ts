import * as T from 'three'
import type {Match} from '../simulation/types'
import type {Palette} from './palette'

/** Section codes, grime and guides share one 2048 × 1024 enamel atlas. Four
 * independent facings let the signs line up with the actual simulation doors. */
export function partitionFaces(s:Match,p:Palette){
  const atlas=document.createElement('canvas')
  atlas.width=2048;atlas.height=1024
  const c=atlas.getContext('2d',{alpha:false})!
  const positions:number[]=[],uvs:number[]=[]
  const plates=['SUMP','FREIGHT','WARD','AIRFIELD']
  let seed=3680
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const gates=s.stations.filter(st=>st.kind==='door')
  let row=0
  for(const gate of gates)for(const side of [-1,1]){
    const room=Math.round((gate.x+side*6)/12)+2
    const dest=Math.round((gate.x-side*6)/12)+2
    const door=(13-gate.z*side)*2048/26
    const edge=2048/13
    c.save()
    c.translate(0,256*row)
    c.beginPath();c.rect(0,0,2048,256);c.clip()
    c.fillStyle=p.casing;c.fillRect(0,0,2048,256)
    c.fillStyle=p.trim;c.fillRect(0,154,2048,102)
    c.fillStyle=p.paint;c.fillRect(0,149,2048,4)
    c.fillStyle='#f6e8c935';c.fillRect(0,162,2048,2)
    c.fillStyle='#13162a99';c.fillRect(0,228,2048,28)
    c.fillStyle='#080d188f';c.fillRect(0,0,2048,30)
    for(let k=0;k<16;k++){
      const x=k*128
      c.fillStyle='#0e12266b';c.fillRect(x,0,2,256)
      c.fillStyle='#d4eaff33';c.fillRect(x+2,0,1,256)
      c.fillStyle='#191b32'
      for(const y of [36,124,177,214]){
        c.fillRect(x+6,y,3,3);c.fillRect(x+120,y,3,3)
      }
      for(let n=0;n<11;n++){
        c.fillStyle='#8999ac44'
        c.fillRect(x+24+7*n,189,3,17)
      }
      if(k%3===0){
        c.fillStyle='#fef3cc99';c.font='bold 10px monospace'
        c.fillText('FB / A-'+(k+20),x+15,219)
      }
    }
    // Assign the widest uninterrupted stretch to a large directional insignia.
    const direction=door<1024?1:-1
    const x=door+direction*(edge+64)
    c.save()
    c.translate(x,94)
    c.scale(direction,1)
    c.fillStyle=p.paint
    for(let i=0;i<3;i++){
      c.beginPath()
      c.moveTo(0,-31);c.lineTo(-22,0);c.lineTo(0,31);c.lineTo(13,31)
      c.lineTo(-9,0);c.lineTo(13,-31);c.fill()
      c.translate(24,0)
    }
    c.restore()
    c.textAlign=direction===1?'left':'right'
    c.fillStyle='#e7eff1'
    c.font='italic 900 90px Kanit, sans-serif'
    c.fillText('0'+room,x+direction*86,128,104)
    c.fillStyle='#ffdc90'
    c.font='900 24px Kanit, sans-serif'
    c.fillText(plates[s.map-1],x+direction*206,91,132)
    c.fillStyle='#d5e2e6'
    c.font='bold 17px monospace'
    c.fillText('TO SECTOR 0'+dest,x+direction*206,114,126)
    c.fillStyle='#effbff0e'
    for(let i=0;i<600;i++)c.fillRect(random()*2048,random()*255,random()*40,1)
    c.fillStyle='#0a101932'
    for(let i=0;i<4600;i++)c.fillRect(random()*2048,random()*255,random()*4,random()*3)
    const shade=c.createLinearGradient(0,0,0,256)
    shade.addColorStop(0,'#060916ba');shade.addColorStop(.42,'#06091800');shade.addColorStop(1,'#050a1891')
    c.fillStyle=shade;c.fillRect(0,0,2048,256)
    for(let i=0;i<180;i++){
      c.fillStyle='#13142917'
      c.fillRect(random()*2048,0,random()*6,random()*170)
    }
    c.restore()
    const xFace=gate.x+side*.516
    for(const [a,b] of [[0,door-edge],[door+edge,2048]]){
      for(const [u,v] of [[a,0],[b,0],[b,1],[a,0],[b,1],[a,1]]){
        positions.push(xFace,2.91*v,side*(13-u/2048*26))
        uvs.push(u/2048,1-(row+.997-.994*v)*.25)
      }
    }
    row++
  }
  const texture=new T.CanvasTexture(atlas)
  texture.anisotropy=4
  texture.colorSpace=T.SRGBColorSpace
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2))
  return new T.Mesh(geometry,new T.MeshBasicMaterial({map:texture}))
}
