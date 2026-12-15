import * as T from 'three'
import {halos} from '../bunker-light'
import {B,U,coinDecks,walls,fittings,rooms,outline} from '../../simulation/coin'

export const gold=0xe4a155,brass=0x926343,black=0x211925,wine=0x89273b,red=0xf94435,cream=0xffde8d,mint=0x62ffdf,steel=0x566579
export const tau=Math.PI*2
export const metal=3,lamp=16,cloth=7
export type XYZ=[number,number,number]
type UV=[number,number,number,number]
const full:UV=[0,0,1,1]
function canvas(w:number,h:number){
 const c=document.createElement('canvas')
 c.width=w;c.height=h
 return c.getContext('2d')!
}

// One texture for the theatre cards, lettering, and mechanical readouts.
function printing(){
 const ctx=canvas(3072,2048),labels=new Map<string,UV>()
 const tex=new T.CanvasTexture(ctx.canvas)
 tex.flipY=false;tex.anisotropy=4
 function sign(title:string,tint=cream,base=0x1d0f19):UV{
   const k=[title,tint,base].join(':')
   if(labels.has(k))return labels.get(k)!
   const i=labels.size,x=i%6*512,y=Math.floor(i/6)*96
   if(y>=2048)throw Error('Coin Rush sign sheet full')
   const col='#'+tint.toString(16).padStart(6,'0')
   ctx.fillStyle='#'+base.toString(16).padStart(6,'0')
   ctx.fillRect(x,y,512,96)
   ctx.strokeStyle=col;ctx.lineWidth=2
   ctx.strokeRect(x+6,y+6,500,84)
   ctx.save();ctx.translate(x+256,y+48)
   ctx.fillStyle=col
   ctx.shadowBlur=12;ctx.shadowColor=col
   ctx.textAlign='center';ctx.textBaseline='middle'
   ctx.font='bold 59px "DejaVu Serif", serif'
   ctx.fillText(title.toUpperCase(),0,2,454)
   for(const a of [-1,1]){ctx.beginPath();ctx.moveTo(a*242,-9);ctx.lineTo(a*249,0);ctx.lineTo(a*242,9);ctx.lineTo(a*235,0);ctx.fill()}
   ctx.restore()
   const uv:UV=[(x+2)/3072,(y+2)/2048,(x+510)/3072,(y+94)/2048]
   labels.set(k,uv);tex.needsUpdate=true;return uv
 }
 return {tex,sign}
}

function houseLight(){
 const ctx=canvas(1536,1152)
 for(const [i,deck] of coinDecks.entries()){
   ctx.save()
   ctx.translate(i*512+256,576);ctx.scale(5,12)
   ctx.beginPath();ctx.rect(-51,-48,102,96);ctx.clip()
   ctx.fillStyle=deck===B?'#495878':'#635372';ctx.fillRect(-51,-48,102,96)
   function pool(x:number,z:number,r:number,tint:string){
     const g=ctx.createRadialGradient(x,z,0,x,z,r)
     g.addColorStop(0,tint);g.addColorStop(.47,tint+'82');g.addColorStop(1,tint+'00')
     ctx.fillStyle=g;ctx.fillRect(x-r,z-r,r*2,r*2)
   }
   for(const [,y,x,z] of rooms)if(y===deck)pool(x,z,12,deck===B?'#6593aa':'#db9d76')
   for(const {deck:y,x,z,X,Z} of walls)if(y===deck){
     const len=Math.hypot(x-X,z-Z)
     for(let j=2;j<len;j+=5)pool(x+(X-x)*j/len,z+(Z-z)*j/len,4.6,deck===B?'#598295':'#ffb464')
   }
   if(!deck){pool(0,3,15,'#ffe096');pool(0,22,6,'#ff8050');pool(-40,0,11,'#37baca')}
   if(deck===U)pool(0,-30,11,'#e782ac')
   ctx.lineCap='round'
   for(const {deck:y,x,z,X,Z} of walls)if(y===deck){
     ctx.beginPath();ctx.moveTo(x,z);ctx.lineTo(X,Z)
     for(const k of [2.5,1.25,.65]){
       ctx.lineWidth=k;ctx.strokeStyle='#09051449';ctx.stroke()
     }
   }
   for(const q of fittings)if(q.deck===deck){
     ctx.save();ctx.translate(q.x,q.z);ctx.scale(q.w/2+.85,q.d/2+.85)
     const g=ctx.createRadialGradient(0,0,0,0,0,1)
     g.addColorStop(0,'#070512');g.addColorStop(.55,'#100815cd');g.addColorStop(1,'#09051400')
     ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore()
   }
   ctx.restore()
 }
 const t=new T.CanvasTexture(ctx.canvas);t.flipY=false
 return t
}
export function houseMaterial(prints:T.Texture,textures:T.Texture[]){
 return new T.ShaderMaterial({
   uniforms:{sheet:{value:prints},illum:{value:houseLight()},tile:{value:textures[0]},wear:{value:textures[1]},paint:{value:textures[2]},time:{value:0},power:{value:0}},
   side:T.DoubleSide,
   vertexShader:`
   attribute vec4 paintID;
   varying vec3 site,base;
   varying vec2 st;
   flat varying float kind;
   void main(){
     vec4 world=modelMatrix*vec4(position,1.);
     site=world.xyz;st=uv;base=paintID.rgb/255.;kind=paintID.a;
     gl_Position=projectionMatrix*viewMatrix*world;
   }`,
   fragmentShader:`
   uniform sampler2D sheet,illum,tile,wear,paint;
   uniform float time,power;
   varying vec3 site,base;
   varying vec2 st;
   flat varying float kind;
   void main(){
     if(site.y>5.848&&site.y<5.852&&abs(site.x)<25.&&site.z> -15.&&site.z<14.)discard;
     vec3 n=normalize(cross(dFdx(site),dFdy(site))+1e-8);
     vec3 eye=normalize(cameraPosition-site);
     vec2 p=abs(n.y)>.65?site.xz:vec2(abs(n.x)>.6?site.z:site.x,site.y);
     float y=mod(site.y+.2,6.)-.2;
     float level=site.y<-.2?1.:site.y>5.79?2.:0.;
     vec3 light=texture2D(illum,vec2((level+.5+p.x*0.+site.x/102.4)/3.,.5+site.z/96.)).rgb;
     vec3 dirt=texture2D(wear,p*.175).rgb;
     float dust=texture2D(wear,p*1.31).g;
     float dist=length(site-cameraPosition);
     vec3 col=base;
     if(kind<16.){
       float k=kind==18.?4.:kind;
       vec2 t=p/(k==4.?4.4:k==7.?2.:k==8.?2.9:3.5);
       vec2 at=(vec2(mod(k,4.),floor(k/4.))+.006+.988*fract(t))*.25;
       vec3 texel=textureGrad(tile,at,dFdx(t)*.25,dFdy(t)*.25).rgb;
       col*=.28+texel*1.02;
       float exposure=.67+power*.19+.15*max(0.,dot(n,normalize(vec3(.52,.9,-.4))));
       float alt=abs(n.y)>.8?.42:.74;
       col*=mix(vec3(alt),light*1.8,abs(n.y)>.8&&abs(y)<.15?.93:.54)*exposure;
       if(abs(n.y)<.65)col*=.57+.43*smoothstep(-.1,.85,y);
       col*=.48+.56*dirt.r+.39*dust;
       float flake=smoothstep(.65,.83,dirt.r*.65+dirt.g*.28+.25*dust);
       col=mix(col,col*.48+vec3(.078,.05,.056),flake*.86);
       if(k==3.||k==11.||k==4.){
          vec3 R=reflect(-eye,n);
          float a=pow(max(.0001,dot(R,normalize(vec3(.65,.62,.23)))),18.);
          float b=pow(max(.0001,dot(R,normalize(vec3(-.4,.5,-.78)))),24.);
          float edge=pow(1.-clamp(dot(n,eye),0.,1.),3.);
          col+=(a+b+edge*.38)*mix(vec3(.35,.38,.47),vec3(.9,.64,.31),float(k==3.))*(.3+dust);
       }
     }else if(kind==17.||kind==18.){
       vec3 printColor=kind==17.?texture2D(sheet,st).rgb:texture2D(paint,st).rgb;
       col=printColor*base*(kind==17.?1.09:.87)*(.84+.24*dust+.1*power);
     }else{
       col*=1.16+.12*power+.03*sin(time*11.+site.z);
     }
     float fog=1.-exp(-dist*dist*.00091);
     col=mix(col,vec3(.117,.089,.157),fog*.96);
     gl_FragColor=vec4(col*col,1.);
     #include <colorspace_fragment>
   }`
 })
}

// Compact per-cell geometry. Each vertex belongs to exactly one material mode.
class Batch {
 pos:number[]=[];uv:number[]=[];color:number[]=[];idx:number[]=[]
 vert(x:number,y:number,z:number,c:number,k:number,u=0,v=0){
   this.pos.push(x,y,z);this.uv.push(u,v);this.color.push(c>>16,(c>>8)&255,c&255,k)
 }
 mesh(mat:T.Material){
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
   g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
   g.setAttribute('paintID',new T.Uint8BufferAttribute(this.color,4))
   g.setIndex(this.idx)
   return new T.Mesh(g,mat)
 }
}
export function toolkit(root:T.Group,mat:T.Material,sign:ReturnType<typeof printing>['sign']){
 const glow=halos()
 const cells=new Map<string,Batch>()
 let batch=new Batch(),seed=777
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 let cx=0,cy=0,cz=0,cos=1,sin=0
 function frame(x:number,y:number,z:number,angle=0,local=false){
   cx=x;cy=y;cz=z;cos=Math.cos(angle);sin=Math.sin(angle)
   if(local){batch=new Batch();return}
   const key=[y,Math.floor((x+9)/18),Math.floor((z+9)/18)].join('/')
   if(!cells.has(key))cells.set(key,new Batch())
   batch=cells.get(key)!
 }
 function part(parent:T.Object3D=root){
   const mesh=batch.mesh(mat);parent.add(mesh);return mesh
 }
 function vert(x:number,y:number,z:number,c:number,k:number,u=0,v=0){
   batch.vert(cx+cos*x+sin*z,cy+y,cz-sin*x+cos*z,c,k,u,v)
 }
 function halo(x:number,y:number,z:number,w:number,h:number,color='#ff9234'){
   glow.add(cx+cos*x+sin*z,cy+y,cz-sin*x+cos*z,w,h,color)
 }
 function quad(a:XYZ,b:XYZ,c:XYZ,d:XYZ,col:number,k=0,uv=full){
   const i=batch.pos.length/3
   vert(...a,col,k,uv[0],uv[1]);vert(...b,col,k,uv[2],uv[1]);vert(...c,col,k,uv[2],uv[3]);vert(...d,col,k,uv[0],uv[3])
   batch.idx.push(i,i+1,i+2,i,i+2,i+3)
 }
 function box(x:number,y:number,z:number,w:number,h:number,d:number,col:number,k=0,rot=0,tilt=0){
   const i=batch.pos.length/3,cr=Math.cos(rot),sr=Math.sin(rot),ct=Math.cos(tilt),st=Math.sin(tilt)
   for(let j=0;j<8;j++){
     const a=w*((j&1)-.5),b=h*(((j>>1)&1)-.5),f=d*((j>>2)-.5)
     const u=a*ct-b*st
     vert(x+u*cr+f*sr,y+b*ct+a*st,z+f*cr-u*sr,col,k)
   }
   for(const v of boxIndices)batch.idx.push(i+v)
 }
 function tube(x:number,y:number,z:number,r:number,h:number,col:number,k=0,n=12,top=r){
   const first=batch.pos.length/3
   for(let j=0;j<n;j++){
     const a=Math.cos(j*tau/n),b=Math.sin(j*tau/n)
     vert(x+r*a,y-h/2,z+r*b,col,k);vert(x+top*a,y+h/2,z+top*b,col,k)
     const i=first+j*2,next=first+((j+1)%n)*2
     batch.idx.push(i,i+1,next,next,i+1,next+1)
     if(j>0&&j<n-1)batch.idx.push(first,i,next,first+1,i+1,next+1)
   }
 }
 function ring(x:number,y:number,z:number,r:number,w:number,col:number,k=3,n=48,start=0,end=tau){
   for(let j=0;j<=n;j++){
     const a=start+(end-start)*j/n,f=Math.cos(a),g=Math.sin(a),i=batch.pos.length/3
     vert(x+r*f,y,z+r*g,col,k);vert(x+(r-w)*f,y,z+(r-w)*g,col,k)
     if(j)batch.idx.push(i-2,i-1,i,i,i-1,i+1)
   }
 }
 function panel(x:number,y:number,z:number,w:number,h:number,uv:UV,k=17){
   quad([x-w/2,y+h/2,z],[x+w/2,y+h/2,z],[x+w/2,y-h/2,z],[x-w/2,y-h/2,z],0xffffff,k,uv)
 }
 function text(title:string,x:number,y:number,z:number,w:number,h:number,tint=cream,base=0x211020){
   panel(x,y,z,w,h,sign(title,tint,base))
 }
 function poster(id:number,x:number,y:number,z:number,h=3.48){
   const w=h*.39
   box(x,y,z,w+.16,h+.16,.09,gold,metal)
   box(x,y,z+.05,w+.07,h+.07,.05,black)
   panel(x,y,z+.08,w,h,[id*.25+.003,.006,(id+1)*.25-.003,.994],18)
 }
 function slab(deck:number,ceiling:boolean){
   const rings=outline(deck).map(r=>r.map(([x,z])=>new T.Vector2(x,z)))
   const faces=T.ShapeUtils.triangulateShape(rings[0],rings.slice(1)),all=rings.flat()
   frame(0,deck,0)
   const off=batch.pos.length/3
   for(const v of all)vert(v.x,ceiling?5.85:0,v.y,ceiling?0x443748:deck===B?0x728596:0x987e78,ceiling?11:deck===B?10:4)
   for(const f of faces)batch.idx.push(off+f[0],off+f[1],off+f[2])
 }
 function finish(){
   const parts=[...cells.entries()].map(([key,b])=>{
     const m=b.mesh(mat);root.add(m)
     return {m,deck:Number(key.split('/')[0])}
   })
   root.add(glow.build())
   cells.clear()
   return parts
 }
 return {frame,part,box,quad,tube,ring,text,poster,slab,halo,finish,rand}
}
const boxIndices=[0,1,2,2,1,3,4,6,5,5,6,7,0,2,4,4,2,6,1,5,3,3,5,7,0,4,1,1,4,5,2,3,6,6,3,7]
export {printing}
export type Kit=ReturnType<typeof toolkit>
