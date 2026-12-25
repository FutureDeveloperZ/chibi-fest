import * as T from 'three'
import { lightShader, MuzzleLights } from '../../rendering/lighting'
import { surfaceShader } from '../../rendering/surface'
import type { WorldUniforms } from '../../rendering/world-light'
import { worldOutput } from '../../rendering/world-post'
import {
  B,
  coinDecks,
  devices,
  fittings,
  footprint,
  outline,
  rooms,
  U,
  walls,
} from '../../simulation/coin'
import { halos } from '../bunker-light'
import { billUV } from './bills'
import { streetShader } from './exterior'
import { type Ink, inkUV } from './ink'

export const gold = 0xf0b858,
  brass = 0xb57c45,
  black = 0x261618,
  wine = 0x9b1f2e,
  red = 0xf94435,
  cream = 0xffe49c,
  mint = 0x62ffdf,
  steel = 0x566579,
  ivory = 0xe4d2b2
export const tau = Math.PI * 2
export const metal = 3,
  lamp = 16,
  cloth = 7
export type XYZ = [number, number, number]
type UV = [number, number, number, number]
const full: UV = [0, 0, 1, 1]
function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c.getContext('2d')!
}

// One texture for the theatre cards, lettering, and mechanical readouts.
function printing(quality: number) {
  const scale = quality === 1 ? 0.5 : 1
  const sheetH = 3072
  const ctx = canvas(3072 * scale, sheetH * scale),
    labels = new Map<string, UV>()
  ctx.scale(scale, scale)
  const tex = new T.CanvasTexture(ctx.canvas)
  tex.flipY = false
  tex.anisotropy = 4
  function sign(title: string, tint = cream, base = 0x1d0f19): UV {
    const k = [title, tint, base].join(':')
    if (labels.has(k)) return labels.get(k)!
    const i = labels.size,
      x = (i % 6) * 512,
      y = Math.floor(i / 6) * 96
    if (y >= sheetH) throw Error('Coin Rush sign sheet full')
    const col = '#' + tint.toString(16).padStart(6, '0')
    ctx.fillStyle = '#' + base.toString(16).padStart(6, '0')
    ctx.fillRect(x, y, 512, 96)
    ctx.strokeStyle = col
    ctx.lineWidth = 2
    ctx.strokeRect(x + 6, y + 6, 500, 84)
    ctx.save()
    ctx.translate(x + 256, y + 48)
    ctx.fillStyle = col
    ctx.shadowBlur = 12
    ctx.shadowColor = col
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = 'bold 59px "DejaVu Serif", serif'
    if (title === 'acanthus') {
      ctx.shadowBlur = 0
      ctx.fillStyle = '#9e5624'
      ctx.fillRect(-256, -48, 512, 96)
      for (const a of [-1, 1]) {
        ctx.save()
        ctx.scale(a, 1)
        for (const tone of [false, true]) {
          ctx.fillStyle = tone ? '#ffd77d' : '#582619'
          ctx.translate(0, tone ? -5 : 4)
          for (let j = 0; j < 5; j++) {
            const x = j * 48
            ctx.beginPath()
            ctx.moveTo(x, 32 - j * 4)
            ctx.quadraticCurveTo(x + 27, 8 - j * 4, x + 12, -14 - j * 4)
            ctx.bezierCurveTo(x + 46, -29, x + 50, 11, x + 18, 20 - j * 4)
            ctx.quadraticCurveTo(x + 42, 10, x + 67, 12 - j * 4)
            ctx.lineTo(x + 68, 17 - j * 4)
            ctx.closePath()
            ctx.fill()
          }
          ctx.beginPath()
          ctx.ellipse(0, 1, 10, 33, 0, 0, tau)
          ctx.fill()
        }
        ctx.restore()
      }
    } else ctx.fillText(title.toUpperCase(), 0, 2, 454)
    for (const a of [-1, 1]) {
      ctx.beginPath()
      ctx.moveTo(a * 242, -9)
      ctx.lineTo(a * 249, 0)
      ctx.lineTo(a * 242, 9)
      ctx.lineTo(a * 235, 0)
      ctx.fill()
    }
    ctx.restore()
    const uv: UV = [(x + 2) / 3072, (y + 2) / sheetH, (x + 510) / 3072, (y + 94) / sheetH]
    labels.set(k, uv)
    tex.needsUpdate = true
    return uv
  }
  return { tex, sign }
}

function houseLight() {
  const ctx = canvas(1536, 1152)
  for (const [i, deck] of coinDecks.entries()) {
    ctx.save()
    ctx.translate(i * 512 + 256, 576)
    ctx.scale(5, 12)
    ctx.beginPath()
    ctx.rect(-51, -48, 102, 96)
    ctx.clip()
    ctx.fillStyle = deck === B ? '#495878' : '#72503c'
    ctx.fillRect(-51, -48, 102, 96)
    function pool(x: number, z: number, r: number, tint: string) {
      const g = ctx.createRadialGradient(x, z, 0, x, z, r)
      g.addColorStop(0, tint)
      g.addColorStop(0.47, tint + '82')
      g.addColorStop(1, tint + '00')
      ctx.fillStyle = g
      ctx.fillRect(x - r, z - r, r * 2, r * 2)
    }
    for (const [, y, x, z] of rooms) if (y === deck) pool(x, z, 13, deck === B ? '#6593aa' : '#f2b372')
    for (const { deck: y, x, z, X, Z } of walls)
      if (y === deck) {
        const len = Math.hypot(x - X, z - Z)
        for (let j = 2; j < len; j += 5)
          pool(x + ((X - x) * j) / len, z + ((Z - z) * j) / len, 4.8, deck === B ? '#598295' : '#ffc86e')
      }
    if (!deck) {
      pool(0, 3, 13, '#ffe79f')
      pool(0, 24, 9, '#ffbb66')
      pool(-40, 0, 11, '#37baca')
      pool(-37.5, -7, 7, '#39d6e4')
      pool(-37.8, 15, 7, '#39d6e4')
      pool(-44.5, -13.5, 8, '#ffbc62')
      pool(-41, -22, 9, '#ffad58')
      pool(30, 31, 11, '#ffb55e')
      pool(24, 31, 6.5, '#ff8c4a')
      pool(35, 31, 6.5, '#ffca6a')
      pool(-18, -31.5, 7.5, '#ffcf82')
      pool(18, -31.5, 7.5, '#9cd4e0')
      pool(18, -25.5, 6, '#7bc6d8')
      pool(0, -8, 8, '#ffb35c')
      pool(-30, 30, 11, '#b8c7d4')
      pool(-30, 36, 7, '#ffd38a')
      pool(40, 4, 11, '#7ed6a8')
      pool(36, 12, 7, '#ffe08e')
      pool(40, -19, 11, '#ffc670')
      pool(35, -19, 7, '#ff9a68')
      for (const a of [-1, 1]) {
        pool(a * 19, 8, 7, '#ffba70')
        pool(a * 9, -3, 5.8, '#f6b578')
      }
    }
    if (deck === B) {
      pool(0, 0, 13, '#e8954a')
      pool(0, 29, 12, '#5ce0ff')
      pool(-7, 29, 7, '#ff9b55')
      pool(7, 29, 7, '#ff9b55')
      pool(-35, 27, 12, '#d4a26a')
      pool(-45, 27, 7, '#ffbe6b')
      pool(35, 27, 12, '#7aa8c8')
      pool(44, 27, 7, '#ffbf70')
      pool(-35, -6, 11, '#52c8e8')
      pool(35, -6, 11, '#e6a856')
      pool(21, -31, 10, '#e8b85c')
    }
    if (deck === U) {
      pool(0, -30, 12, '#f2a07a')
      pool(0, -13.5, 13, '#ffc674')
      pool(-20, -11, 10, '#ffab50')
      pool(22, -10, 10, '#ff9266')
      pool(0, 27, 11, '#ffca78')
      pool(37, -26, 10, '#ffaa68')
      pool(-37, -26, 10, '#9ec6e4')
    }
    ctx.lineCap = 'round'
    for (const { deck: y, x, z, X, Z } of walls)
      if (y === deck) {
        ctx.beginPath()
        ctx.moveTo(x, z)
        ctx.lineTo(X, Z)
        for (const k of [2.5, 1.25, 0.65]) {
          ctx.lineWidth = k
          ctx.strokeStyle = '#09051449'
          ctx.stroke()
        }
      }
    const props = devices.flatMap((q) => {
      const size = footprint(q)
      return size ? [{ ...q, w: size[0], d: size[1], angle: Math.atan2(q.normal!.x, q.normal!.z) }] : []
    })
    for (const q of [...fittings, ...props])
      if (q.deck === deck) {
        ctx.save()
        ctx.translate(q.x, q.z)
        if (q.angle) ctx.rotate(-q.angle)
        ctx.scale(q.w / 2 + 0.97, q.d / 2 + 0.97)
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
        g.addColorStop(0, '#090610')
        g.addColorStop(0.5, '#110915db')
        g.addColorStop(0.74, '#140b1956')
        g.addColorStop(1, '#09051400')
        ctx.fillStyle = g
        ctx.fillRect(-1, -1, 2, 2)
        ctx.restore()
      }
    ctx.restore()
  }
  const t = new T.CanvasTexture(ctx.canvas)
  t.flipY = false
  return t
}
export function houseMaterial(
  prints: T.Texture,
  textures: T.Texture[],
  lights: MuzzleLights | undefined,
  world: WorldUniforms,
) {
  return new T.ShaderMaterial({
    uniforms: {
      ...(lights ?? new MuzzleLights()).uniforms,
      ...world,
      sheet: { value: prints },
      illum: { value: houseLight() },
      tile: { value: textures[0] },
      wear: { value: textures[1] },
      paint: { value: textures[2] },
      marks: { value: textures[3] },
      time: { value: 0 },
      power: { value: 0 },
    },
    side: T.DoubleSide,
    vertexShader: `
   attribute vec4 paintID;
   varying vec3 site,base;
   varying vec2 st;
   flat varying float kind;
   void main(){
     vec4 world=modelMatrix*vec4(position,1.);
     site=world.xyz;st=uv;base=paintID.rgb/255.;kind=paintID.a;
     vec4 view=viewMatrix*world;
     // A slab vertex on the eye plane can project across the whole screen on
     // SwiftShader. Keep it behind the near clip, away from a zero divisor.
     if(abs(view.z)<.001) view.z=-.001;
     gl_Position=projectionMatrix*view;
   }`,
    fragmentShader: `
      ${lightShader}
      ${surfaceShader}
   uniform sampler2D sheet,illum,tile,wear,paint,marks;
   uniform float time,power;
   varying vec3 site,base;
   varying vec2 st;
   flat varying float kind;
   ${streetShader}
   void main(){
     if(kind==44.){
       vec3 normal=normalize(cross(dFdx(site),dFdy(site)));
       vec3 hall=serviceHall(site,st,base,normal);
       gl_FragColor=vec4(illuminate(roomSurface(hall*hall,site,normal,0.,.5),site,normal,vec3(1.),0.),1.);
       ${worldOutput}
       return;
     }
     if(kind==42.||kind==43.){
       vec3 outdoor=streetView(site,st,base);
       vec3 rgb=outdoor*outdoor;
       if(kind==43.)rgb=illuminate(rgb,site,vec3(0.,1.,0.),vec3(1.),0.);
       gl_FragColor=vec4(rgb,1.);
       ${worldOutput}
       return;
     }
     if(kind>=30.&&kind<42.){
       if(kind==41.&&site.y>11.7&&abs(site.x)>23.5&&site.z>15.)discard;
       if(abs(site.x)<2.12&&site.z< -36.26&&site.z> -39.8&&site.y> -5.9&&site.y<11.)discard;
       if(site.y>5.84&&site.y<5.86&&abs(site.x)<24.25&&site.z> -21.&&site.z<19.)discard;
     }
     vec3 n=normalize(cross(dFdx(site),dFdy(site))+1e-8);
     vec3 eye=normalize(cameraPosition-site);
     vec2 p=abs(n.y)>.65?site.xz:vec2(abs(n.x)>.6?site.z:site.x,site.y);
     float y=mod(site.y+.2,6.)-.2;
     float level=site.y<-.2?1.:site.y>5.79?2.:0.;
     vec3 light=texture2D(illum,vec2((level+.5+site.x/102.4)/3.,.5+site.z/96.)).rgb;
     vec3 dirt=mix(vec3(.54),texture2D(wear,p*.175).rgb,surfaceDetail);
     float dust=mix(.5,texture2D(wear,p*1.31).g,surfaceDetail);
     float dist=length(site-cameraPosition);
     vec3 col=base;
     vec2 sun=site.xz-vec2(0.,3.);
     float radial=length(sun);
     float house=float(site.y>-.15&&abs(site.x)<28.&&site.z<20.&&site.z> -17.6);
     float key=house*exp(-.085*radial)*(.96+power*.16);
     if(kind<16.||kind>=30.){
       float k=kind>=30.?kind-30.:kind;
       if(kind==34.||kind==40.){if(n.y<0.){k=11.;col=vec3(.22,.13,.11);}}
       vec2 t=p/(k==4.?4.4:k==7.?2.:k==8.?2.9:3.5);
       vec2 at=(vec2(mod(k,4.),floor(k/4.))+.006+.988*fract(t))*.25;
       vec3 texel=textureGrad(tile,at,dFdx(t)*.25,dFdy(t)*.25).rgb;
       col*=mix(vec3(.94),.28+texel*1.02,surfaceDetail);
       float exposure=.67+power*.19+.15*keyStrength*max(0.,dot(n,normalize(vec3(.52,.9,-.4))));
       float alt=abs(n.y)>.8?.44:.76;
       col*=mix(vec3(alt),light*1.8,abs(n.y)>.8&&abs(y)<.15?.93:.54)*exposure;
       if(abs(n.y)<.65)col*=.57+.43*smoothstep(-.1,.85,y);
       col*=.48+.56*dirt.r+.39*dust;
       float flake=surfaceDetail*smoothstep(.65,.83,dirt.r*.65+dirt.g*.28+.25*dust);
       col=mix(col,col*.48+vec3(.078,.05,.056),flake*.86);
       if(kind==34.&&n.y>.65){
          // Honed two-tone marble. Keep the veins much quieter than the
          // checker so a second, conflicting tile grid never shows through.
          vec2 uv=site.xz*.846;
          vec2 edge=min(fract(uv),1.-fract(uv));
          float chk=mod(floor(uv.x)+floor(uv.y),2.);
          float joint=smoothstep(.0,.018,min(edge.x,edge.y));
          vec3 stone=mix(vec3(.18,.138,.14),vec3(.274,.223,.206),chk);
          stone*=.76+.28*dirt.r+.18*dust+.077*texel.g;
          stone*=.57+.43*joint;
          col=stone*(vec3(.35,.36,.41)+light*1.02)*(.78+.22*power);
          float sheen=pow(1.-max(.0,dot(n,eye)),4.);
          col+=light*glossyReflections*sheen*.092+vec3(.22,.142,.081)*key;
          col=mix(col,col*.52,flake*.53);
       }else if(k==7.&&base.r>base.b*2.&&abs(n.y)>.68&&site.y>=0.){
          // The crimson carpet and stair runner take a softer pool of light.
          col=base*(.46+light*.47+.088*power+key*.18)*(.74+.39*dirt.r+.14*dust);
       }else if(k==3.||k==11.||k==4.){
          vec3 R=reflect(-eye,n);
          float a=pow(max(.0001,dot(R,normalize(vec3(.65,.62,.23)))),18.);
          float b=pow(max(.0001,dot(R,normalize(vec3(-.4,.5,-.78)))),24.);
          float edge=pow(1.-clamp(dot(n,eye),0.,1.),3.);
          col+=glossyReflections*(a+b+edge*.38)*mix(vec3(.35,.38,.47),vec3(.9,.64,.31),float(k==3.))*(.3+dust);
       }
       if(kind<16.&&k!=4.){
          float rim=max(.0,dot(n,normalize(vec3(-sun.x,4.6-site.y,-sun.y))));
          col+=key*rim*vec3(.31,.175,.048)*(.58+base.r);
       }
     }else if(kind==29.){
       // Frosted glass and diffuse candlelight inside the wall bays.
       float lampGlow=exp(-length((st-.5)*vec2(6.,4.6)));
       col=base*(.68+.47*dirt.r+.125*dust)+vec3(.86,.47,.17)*lampGlow;
       col*=.82+power*.155;
     }else if(kind==28.){
       vec2 joint=min(fract(site.xz*.921),1.-fract(site.xz*.921));
       col=vec3(.54,.322,.151)*(.82+dirt.g*.16+.14*dust);
       col*=.56+.44*smoothstep(.0,.018,min(joint.x,joint.y));
       col+=vec3(.51,.358,.124)*exp(-pow(abs(radial-2.1)*.92,2.));
       float beam=pow(max(.0,cos(atan(sun.y,sun.x)*8.)),3.);
       col+=vec3(.27,.17,.1)*beam;
     }else if(kind==27.){
       // Distance behind the smoked glass is suggested by a second layer
       // of much smaller windows and a view-dependent reflection.
       vec3 R=reflect(-eye,n);
       float h=site.y-st.x*6.;
       float u=st.x*14.+.46*R.x*glossyReflections;
       col=mix(vec3(.26,.12,.185),vec3(.058,.062,.151),smoothstep(1.,9.,h));
       for(int i=0;i<2;i++){
         float lane=(u+float(i)*2.71)*(1.37-.62*float(i));
         float level=fract(sin(floor(lane)*81.25+182.43)*4563.21);
         float top=3.3+level*4.66-float(i)*2.15;
         vec2 uv=vec2(lane*7.,h*(4.53-1.83*float(i)));
         float lit=step(.57,fract(sin(dot(floor(uv),vec2(93.74,87.5)))*6425.53));
         float pane=step(.316,fract(uv.x))*step(.624,fract(uv.y));
         vec3 tint=mix(vec3(.284,.411,.608),vec3(.764,.474,.276),level);
         if(h<top&&fract(lane)>.083)col=vec3(.054,.032,.097)+tint*lit*pane*(.45+.25*float(i));
       }
       col+=glossyReflections*vec3(.187,.12,.054)*smoothstep(.65,1.,sin(R.x*12.+R.z*4.+R.y*3.))+.046*dirt.r;
     }else if(kind==26.){
       float scan=sin(site.y*286.+time*2.);
       col=texture2D(marks,st).rgb*(.91+power*.28+.062*scan+.05*sin(time*4.+site.x));
       col+=vec3(.09,.055,.108)*pow(max(0.,sin(site.y*3.-time*1.9)),12.);
     }else if(kind==25.){
       col*=1.08+.31*sin(site.x*4.+site.z*2.89+time*5.53);
     }else if(kind==24.){
       if(abs(n.y)>.65){
         col=vec3(.048,.044,.09)+base*.09*(.5+dirt.r);
       }else{
         vec2 coord=p*vec2(.92,.78);
         vec2 cell=floor(coord),f=fract(coord);
         float towerSeed=floor(p.x*.12)+floor(site.z*.08)*17.;
         float floorBand=fract(sin(cell.y*12.9898+towerSeed*4.1414)*43758.5453);
         float rnd=fract(sin(dot(cell,vec2(127.1,311.7))+towerSeed)*43758.5453);
         float rnd2=fract(sin(dot(cell,vec2(269.5,183.3))+towerSeed)*19283.71);
         float bayX=smoothstep(.08,.12,f.x)*(1.-smoothstep(.88,.92,f.x));
         float mullion=1.-smoothstep(.45,.49,f.x)*(1.-smoothstep(.51,.55,f.x));
         float paneY=smoothstep(.26,.31,f.y)*(1.-smoothstep(.84,.89,f.y));
         float glass=bayX*mullion*paneY;
         float lit=max(step(.84,floorBand)*step(.28,rnd),step(.58,rnd));
         vec3 warm=mix(vec3(1.,.74,.44),vec3(.96,.88,.72),rnd2);
         vec3 accent=mix(warm,base,step(.66,rnd2)*.66);
         float interior=.64+.36*smoothstep(.28,.82,f.y);
         float pilaster=smoothstep(.02,.08,min(f.x,1.-f.x));
         vec3 facade=mix(vec3(.078,.066,.126),vec3(.048,.044,.092),pilaster);
         facade+=vec3(.032,.028,.062)*glass*(.35+.65*smoothstep(-10.,35.,site.y));
         float uplift=exp(-max(0.,site.y+10.)*.065);
         facade+=vec3(.13,.068,.095)*uplift;
         col=facade+accent*lit*glass*interior*(.72+.28*rnd2);
       }
     }else if(kind==23.){
       vec3 R=reflect(-eye,n);
       float fresnel=pow(1.-clamp(dot(n,eye),0.,1.),2.4);
       float az=atan(R.z,R.x);
       vec2 wallUV=vec2(az*2.8+(site.x+site.z)*.11,R.y*3.2+site.y*.16);
       vec2 df=abs(fract(wallUV*vec2(.9,.65))-.5);
       float diamond=1.-smoothstep(.008,.045,abs(df.x+df.y-.34));
       float trim=1.-smoothstep(.008,.04,abs(fract(R.y*1.9+.18)-.5));
       vec3 refl=vec3(.19,.055,.085)+vec3(.68,.46,.16)*(diamond*.55+trim*.32);
       float archBand=smoothstep(.36,.44,abs(fract(az*1.85+site.z*.08)-.5));
       refl=mix(refl,vec3(.24,.28,.34)+vec3(.38,.31,.22)*fresnel,archBand*.38);
       float floorMask=1.-smoothstep(-.24,-.04,R.y);
       vec2 fuv=R.xz/max(.14,-R.y)*1.25+site.xz*.32;
       float fchk=mod(floor(fuv.x)+floor(fuv.y),2.);
       vec3 floorCol=mix(vec3(.12,.09,.1),vec3(.26,.2,.17),fchk);
       refl=mix(refl,floorCol,floorMask*.82);
       float ceilMask=smoothstep(.12,.38,R.y);
       float glint=pow(max(0.,cos(az*5.+site.x*.45)*cos(R.y*6.-1.6)),10.);
       float sconce=pow(max(0.,sin(az*7.+site.z*.55)),16.)*smoothstep(-.05,.25,R.y)*(1.-smoothstep(.25,.5,R.y));
       refl=mix(refl,vec3(.16,.09,.08),ceilMask*.55);
       refl+=vec3(1.,.78,.42)*(glint*1.05+sconce*.75)*(.72+.28*power);
       float sweep=smoothstep(.55,.95,sin(R.x*6.+R.z*5.+R.y*3.+site.y*.5));
       vec3 mirror=mix(refl,vec3(.78,.84,.9)+vec3(.2,.16,.08)*sweep,.24+.34*fresnel);
       mirror=mix(mirror,mirror*.72+vec3(.12,.11,.13),dirt.g*.22+.08*dust);
       col=base*mix(vec3(.36,.33,.37),mirror*1.28,glossyReflections);
     }else if(kind==22.){
       if(abs(n.y)<.5&&site.y<5.){
         // Stylized living casino aquarium tank (strictly deck 0 vertical panes; pool water unaffected).
         float u=st.x,v=1.-st.y;
         float tankOff=step(0.,site.z)*.37;
         float lit=.80+.20*power;
         // Deep turquoise-to-aqua water column + shimmering overhead caustic rays.
         vec3 water=mix(vec3(.045,.20,.31),vec3(.16,.63,.76),smoothstep(0.,1.,v));
         float rayA=sin(u*17.+v*4.2-time*.85+sin(v*6.+time*.4)*.7)*.5+.5;
         float rayB=sin(u*27.-v*5.5+time*1.05+tankOff*6.)*.5+.5;
         float rays=pow(rayA*.65+rayB*.35,2.2)*smoothstep(.15,.98,v);
         water+=vec3(.14,.44,.48)*rays;
         // Sandy seabed & layered coral/reef silhouettes.
         float sandH=.065+.018*sin(u*13.+.6+tankOff*5.)+.01*cos(u*23.);
         float reefBack=.12+.055*sin(u*7.5+1.1+tankOff*4.)+.035*sin(u*19.+2.4);
         float reefFront=.085+.042*cos(u*11.-.4+tankOff*7.)+.028*sin(u*27.);
         water=mix(water,vec3(.05,.24,.32),1.-smoothstep(reefBack-.015,reefBack+.015,v));
         water=mix(water,vec3(.07,.28,.34),1.-smoothstep(reefFront-.012,reefFront+.012,v));
         water=mix(water,vec3(.34,.42,.38),1.-smoothstep(sandH-.01,sandH+.01,v));
         // Swaying wispy kelp & sea-grass ribbons in two depth layers.
         for(int layer=0;layer<2;layer++){
           float freq=layer==0?15.:10.;
           float idx=floor(u*freq+.5);
           float hRnd=fract(sin(idx*73.1+float(layer)*19.7+tankOff*31.)*43758.5);
           float bladeH=(layer==0?.24:.30)+hRnd*(layer==0?.30:.36);
           float sway=(.018+.024*v)*sin(v*11.-time*(1.4+hRnd*.8)+idx*1.7);
           float dx=abs((u*freq-idx)/freq+sway);
           float width=(layer==0?.008:.011)*(1.-smoothstep(.0,bladeH,v)*.75);
           float blade=(1.-smoothstep(width*.35,width,dx))*(1.-smoothstep(bladeH-.05,bladeH,v))*smoothstep(.02,.08,v);
           vec3 kelpCol=layer==0?vec3(.08,.36,.36):mix(vec3(.09,.48,.35),vec3(.26,.68,.42),smoothstep(.05,.55,v));
           water=mix(water,kelpCol,blade*(layer==0?.58:.82));
         }
         // Vibrant colorful schooling fish in two counter-swimming depth layers.
         // Time=0 keeps every fish cleanly distributed across the tank.
         for(int j=0;j<10;j++){
           float fj=float(j);
           float nearL=step(4.5,fj);
           float dir=nearL>.5?1.:-1.;
           float spd=(nearL>.5?.055:.036)+fract(fj*.37)*.020;
           float baseU=fract(.13+fj*.197+tankOff+.06*sin(fj*2.3));
           float fx=fract(baseU+dir*time*spd);
           float fy=.22+.62*fract(.19+fj*.317+tankOff*.5)+.028*sin(time*(1.3+fract(fj*.41))+fj*1.9);
           float sc=nearL>.5?1.08:0.74;
           float du=fract(u-fx+.5)-.5;
           vec2 dp=vec2(du*1.72,v-fy)/sc;
           dp.x*=dir;
           float wag=sin(time*7.5+fj*2.1-dp.x*18.)*.012*smoothstep(-.01,.09,-dp.x);
           dp.y+=wag;
           // Tapered body oval + forked tail fin + small dorsal fin.
           float body=1.-smoothstep(.038,.048,length(vec2(dp.x*.70,dp.y*1.68)));
           float tailSpan=.009+max(0.,-dp.x-.032)*.78;
           float tail=step(dp.x,-.030)*step(-.092,dp.x)*(1.-smoothstep(0.,.012,abs(dp.y)-tailSpan));
           float notch=step(dp.x,-.068)*(1.-smoothstep(.003,.014,abs(dp.y)));
           float fin=tail*(1.-notch*.7);
           float dorsal=step(-.022,dp.x)*step(dp.x,.018)*(1.-smoothstep(.005,.013,abs(dp.y-.024-(dp.x+.022)*.22)));
           float fish=max(body,max(fin*.92,dorsal*.75));
           float cPick=mod(fj,4.);
           vec3 fCol=cPick<.5?vec3(1.0,.46,.14):cPick<1.5?vec3(1.0,.85,.22):cPick<2.5?vec3(.98,.32,.56):vec3(.34,.94,1.0);
           float stripe=1.-smoothstep(.006,.013,abs(dp.x-.004));
           fCol=mix(fCol,vec3(1.,.96,.88),stripe*body*(cPick<.5?.88:.34));
           fCol*=.80+.26*smoothstep(-.025,.025,dp.y);
           float eyeDot=1.-smoothstep(.004,.008,length(dp-vec2(.033,.006)));
           fCol=mix(fCol,vec3(.04,.05,.08),eyeDot*body);
           vec3 tinted=mix(mix(water,fCol,.64),fCol,nearL);
           water=mix(water,tinted,fish*(nearL>.5?.96:.76));
         }
         // Rising shimmering aerator bubble streams.
         for(int b=0;b<3;b++){
           float fb=float(b);
           float bx=.18+fb*.32+.014*sin(v*18.+time*2.1+fb*2.+tankOff*6.);
           float by=fract(v*5.-time*(.42+fb*.09)+fb*.37+tankOff);
           float bDist=length(vec2((u-bx)*2.2,(by-.5)*.2));
           float bub=(1.-smoothstep(.010,.020,bDist))*smoothstep(.05,.18,v);
           water+=vec3(.55,.92,1.)*bub*.80;
         }
         // Subtle underwater meniscus shimmer, Fresnel glass sheen & soft bezel shadow.
         float meniscus=smoothstep(.93,.99,v)*(.6+.4*sin(u*28.+time*2.4));
         float fresnel=pow(max(0.,1.-abs(dot(n,eye))),2.4);
         float diagGlint=pow(max(0.,sin(u*5.5+v*3.8-dot(eye.xz,vec2(1.4,1.1)))),10.);
         water+=vec3(.35,.88,.98)*meniscus*.42+glossyReflections*vec3(.24,.52,.64)*(fresnel*.45+diagGlint*.18);
         float frameVig=smoothstep(.0,.045,min(u,1.-u))*smoothstep(.0,.05,min(v,1.-v));
         col=water*lit*(.76+.24*frameVig);
       }else{
         float wave=sin(p.x*7.+p.y*5.+time*.79+sin(p.x*4.-time*.58)*1.43);
         float ripple=sin(p.x*11.-p.y*9.-time*1.12)*.5+.5;
         col*=vec3(.5,.9,1.)*(.48+.23*power+.16*wave+.12*ripple+.54*pow(dirt.g,3.));
         if(abs(n.y)>.65){
           float fresnel=pow(1.-clamp(dot(n,eye),0.,1.),3.);
           col+=glossyReflections*vec3(.22,.48,.62)*fresnel+vec3(.18,.26,.34)*pow(ripple,4.)*.55;
         }
       }
     }else if(kind==21.){
       vec3 R=reflect(-eye,n);
       float shine=pow(max(.0,dot(R,normalize(vec3(.36,.89,.32)))),9.);
       float gleam=pow(max(.0,dot(R,normalize(vec3(-.6,.6,-.57)))),17.);
       float edge=pow(1.-clamp(dot(n,eye),0.,1.),3.);
       col*=.95+.12*n.y+.094*power+.11*sin((R.x+R.z)*5.+time*.44);
       col+=vec3(.19,.16,.05)*max(0.,.86-abs(n.y));
       col+=vec3(1.,.75,.27)*(.52*edge+shine+gleam)*glossyReflections+vec3(.09,.04,.0);
     }else if(kind==19.){
       vec4 decal=texture2D(marks,st);
       if(decal.a<.38)discard;
       col=base*decal.rgb*(.69+.30*dust+.09*power);
     }else if(kind==17.||kind==18.){
       vec3 printColor=kind==17.?texture2D(sheet,st).rgb:texture2D(paint,st).rgb;
       col=printColor*base*(kind==17.?1.09:.87)*(.84+.24*dust+.1*power);
     }else{
       if(kind==20.)col=mix(vec3(.44,.095,.07),col,power);
       col*=1.16+.12*power+.03*sin(time*11.+site.z);
     }
     float fog=worldFog*(1.-exp(-dist*dist*(kind==24.?.000085:.00057)));
     col=mix(col,kind==24.?vec3(.135,.088,.148):vec3(.135,.076,.064),fog*(kind==24.?.88:.95));
     // Roll off the highlights on the gold. Preserve detail in the sconces.
     col=max(col,vec3(0.));
     col=min(col,vec3(.79))+.26*(1.-exp(-max(col-.79,vec3(0.))*3.84));
     float materialID=kind>=30.?kind-30.:kind;
     float gloss=(materialID==3.||materialID==11.||kind==21.)?.76:
                  (kind==23.||kind==22.||kind==27.)?.9:materialID==4.?.42:0.;
     vec3 linear=col*col;
     if(kind==16.) linear*=1.38;
     else if(kind<16.||kind>=30.||gloss>0.)linear=roomSurface(linear,site,n,gloss,dust);
     gl_FragColor=vec4(illuminate(linear,site,n,vec3(.66,.63,.74),float(kind==16.)),1.);
     ${worldOutput}
   }`,
  })
}

// Compact per-cell geometry. Each vertex belongs to exactly one material mode.
class Batch {
  pos: number[] = []
  uv: number[] = []
  color: number[] = []
  idx: number[] = []
  vert(x: number, y: number, z: number, c: number, k: number, u = 0, v = 0) {
    this.pos.push(x, y, z)
    this.uv.push(u, v)
    this.color.push(c >> 16, (c >> 8) & 255, c & 255, k)
  }
  mesh(mat: T.Material) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.setAttribute('paintID', new T.Uint8BufferAttribute(this.color, 4))
    g.setIndex(this.idx)
    return new T.Mesh(g, mat)
  }
}
export function toolkit(
  root: T.Group,
  mat: T.Material,
  sign: ReturnType<typeof printing>['sign'],
  quality = 2,
) {
  const glow = halos()
  const cells = new Map<string, Batch>()
  const cellSize = 14
  const low = quality === 1
  let batch = new Batch(),
    seed = 777
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  let cx = 0,
    cy = 0,
    cz = 0,
    cos = 1,
    sin = 0,
    deckY = 0,
    bucketDynamic = false
  function cellFor(wx: number, wz: number) {
    const key = [
      deckY,
      Math.floor((wx + cellSize / 2) / cellSize),
      Math.floor((wz + cellSize / 2) / cellSize),
    ].join('/')
    let b = cells.get(key)
    if (!b) {
      b = new Batch()
      cells.set(key, b)
    }
    return b
  }
  function selectCell(x: number, z: number) {
    if (!bucketDynamic) return
    batch = cellFor(cx + cos * x + sin * z, cz - sin * x + cos * z)
  }
  function frame(
    x: number,
    y: number,
    z: number,
    angle = 0,
    local = false,
    sky: boolean | 'shell' = false,
  ) {
    cx = x
    cy = y
    cz = z
    cos = Math.cos(angle)
    sin = Math.sin(angle)
    deckY = y
    if (local) {
      bucketDynamic = false
      batch = new Batch()
      return
    }
    if (sky) {
      bucketDynamic = false
      const key = sky === 'shell' ? '0/shell' : y + '/sky'
      if (!cells.has(key)) cells.set(key, new Batch())
      batch = cells.get(key)!
      return
    }
    bucketDynamic = true
    batch = cellFor(x, z)
  }
  function part(parent: T.Object3D = root) {
    const mesh = batch.mesh(mat)
    parent.add(mesh)
    return mesh
  }
  function vert(x: number, y: number, z: number, c: number, k: number, u = 0, v = 0) {
    batch.vert(cx + cos * x + sin * z, cy + y, cz - sin * x + cos * z, c, k, u, v)
  }
  function halo(x: number, y: number, z: number, w: number, h: number, color = '#ff9234') {
    glow.add(cx + cos * x + sin * z, cy + y, cz - sin * x + cos * z, w, h, color)
  }
  function quad(a: XYZ, b: XYZ, c: XYZ, d: XYZ, col: number, k = 0, uv = full) {
    selectCell((a[0] + b[0] + c[0] + d[0]) * 0.25, (a[2] + b[2] + c[2] + d[2]) * 0.25)
    const i = batch.pos.length / 3
    vert(...a, col, k, uv[0], uv[1])
    vert(...b, col, k, uv[2], uv[1])
    vert(...c, col, k, uv[2], uv[3])
    vert(...d, col, k, uv[0], uv[3])
    batch.idx.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    col: number,
    k = 0,
    rot = 0,
    tilt = 0,
  ) {
    selectCell(x, z)
    const i = batch.pos.length / 3,
      cr = Math.cos(rot),
      sr = Math.sin(rot),
      ct = Math.cos(tilt),
      st = Math.sin(tilt)
    for (let j = 0; j < 8; j++) {
      const a = w * ((j & 1) - 0.5),
        b = h * (((j >> 1) & 1) - 0.5),
        f = d * ((j >> 2) - 0.5)
      const u = a * ct - b * st
      vert(x + u * cr + f * sr, y + b * ct + a * st, z + f * cr - u * sr, col, k)
    }
    for (const v of boxIndices) batch.idx.push(i + v)
  }
  function tube(
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    col: number,
    k = 0,
    n = 12,
    top = r,
  ) {
    selectCell(x, z)
    const segs = low && n > 6 ? Math.max(6, Math.round(n * 0.55)) : n
    const first = batch.pos.length / 3
    for (let j = 0; j < segs; j++) {
      const a = Math.cos((j * tau) / segs),
        b = Math.sin((j * tau) / segs)
      vert(x + r * a, y - h / 2, z + r * b, col, k)
      vert(x + top * a, y + h / 2, z + top * b, col, k)
      const i = first + j * 2,
        next = first + ((j + 1) % segs) * 2
      batch.idx.push(i, i + 1, next, next, i + 1, next + 1)
      if (j > 0 && j < segs - 1) batch.idx.push(first, i, next, first + 1, i + 1, next + 1)
    }
  }
  // Rings share vertices, so curved silhouettes do not need a separate
  // Three mesh or draw call for each detail.
  function oval(
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    rz: number,
    col: number,
    k = 0,
    n = 8,
    rows = 5,
    rot = 0,
    tilt = 0,
  ) {
    selectCell(x, z)
    const segs = low && n > 5 ? Math.max(5, Math.round(n * 0.6)) : n
    const bands = low && rows > 3 ? Math.max(3, Math.round(rows * 0.6)) : rows
    const first = batch.pos.length / 3,
      cr = Math.cos(rot),
      sr = Math.sin(rot),
      ct = Math.cos(tilt),
      st = Math.sin(tilt)
    for (let j = 0; j <= bands; j++) {
      const b = Math.PI * (j / bands - 0.5),
        r = Math.cos(b),
        h = ry * Math.sin(b)
      for (let i = 0; i < segs; i++) {
        const a = (tau * i) / segs,
          u = rx * r * Math.cos(a),
          v = rz * r * Math.sin(a),
          l = u * ct - h * st
        vert(x + l * cr + v * sr, y + h * ct + u * st, z + v * cr - l * sr, col, k)
        if (j) {
          const o = first + j * segs + i,
            p = first + j * segs + ((i + 1) % segs)
          if (j > 1) batch.idx.push(o - segs, p - segs, o)
          if (j < bands) batch.idx.push(o, p - segs, p)
        }
      }
    }
  }
  function ring(
    x: number,
    y: number,
    z: number,
    r: number,
    w: number,
    col: number,
    k = 3,
    n = 48,
    start = 0,
    end = tau,
  ) {
    selectCell(x, z)
    const segs = low && n > 12 ? Math.max(12, Math.round(n * 0.5)) : n
    for (let j = 0; j <= segs; j++) {
      const a = start + ((end - start) * j) / segs,
        f = Math.cos(a),
        g = Math.sin(a),
        i = batch.pos.length / 3
      vert(x + r * f, y, z + r * g, col, k)
      vert(x + (r - w) * f, y, z + (r - w) * g, col, k)
      if (j) batch.idx.push(i - 2, i - 1, i, i, i - 1, i + 1)
    }
  }
  function panel(x: number, y: number, z: number, w: number, h: number, uv: UV, k = 17) {
    quad(
      [x - w / 2, y + h / 2, z],
      [x + w / 2, y + h / 2, z],
      [x + w / 2, y - h / 2, z],
      [x - w / 2, y - h / 2, z],
      0xffffff,
      k,
      uv,
    )
  }
  function text(
    title: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    tint = cream,
    base = 0x211020,
  ) {
    panel(x, y, z, w, h, sign(title, tint, base))
  }
  function poster(id: number, x: number, y: number, z: number, h = 3.48) {
    const w = id < 4 ? h * 0.5 : h * 0.75
    box(x, y, z, w + 0.16, h + 0.16, 0.09, gold, metal)
    box(x, y, z + 0.05, w + 0.07, h + 0.07, 0.05, black)
    panel(x, y, z + 0.08, w, h, billUV(id), 18)
    for (const a of [-1, 1]) {
      for (const b of [-1, 1])
        box(
          x + a * (w / 2 + 0.054),
          y + b * (h / 2 + 0.054),
          z + 0.09,
          0.12,
          0.12,
          0.055,
          cream,
          metal,
          0,
          Math.PI / 4,
        )
      box(x + a * (w / 2 + 0.043), y, z + 0.083, 0.036, h + 0.09, 0.04, brass, metal)
      box(x, y + a * (h / 2 + 0.043), z + 0.083, w + 0.09, 0.036, 0.04, brass, metal)
    }
  }
  function stamp(
    id: Ink,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    tilt = 0,
    floor = false,
  ) {
    const c = Math.cos(tilt),
      s = Math.sin(tilt)
    function point(i: number, j: number): XYZ {
      const u = (i * w) / 2,
        v = (j * h) / 2,
        a = u * c - v * s,
        b = v * c + u * s
      return floor ? [x + a, y, z - b] : [x + a, y + b, z]
    }
    quad(point(-1, 1), point(1, 1), point(1, -1), point(-1, -1), 0xffffff, 19, inkUV(id))
  }
  function art(id: number, x: number, y: number, z: number, w: number, h: number) {
    panel(x, y, z, w, h, billUV(id), 18)
  }
  function slab(deck: number, ceiling: boolean) {
    const rings = outline(deck).map((r) => r.map(([x, z]) => new T.Vector2(x, z)))
    const faces = T.ShapeUtils.triangulateShape(rings[0], rings.slice(1)),
      all = rings.flat()
    frame(0, deck, 0)
    bucketDynamic = false
    // One thin slab must not make all furnishings at the origin visible.
    const key = deck + '/slab'
    if (!cells.has(key)) cells.set(key, new Batch())
    batch = cells.get(key)!
    const off = batch.pos.length / 3
    for (const v of all)
      vert(
        v.x,
        ceiling ? 5.85 : 0,
        v.y,
        ceiling ? 0x482c26 : deck === B ? 0x728596 : 0xa68c78,
        ceiling ? 41 : deck === B ? 40 : 34,
      )
    for (const f of faces) batch.idx.push(off + f[0], off + f[1], off + f[2])
  }
  function finish() {
    const parts = [...cells.entries()].map(([key, b]) => {
      const m = b.mesh(mat)
      root.add(m)
      m.geometry.computeBoundingBox()
      return {
        m,
        deck: Number(key.split('/')[0]),
        bounds: m.geometry.boundingBox!,
        sky: key.endsWith('/sky'),
        shell: key.endsWith('/shell'),
        slab: key.endsWith('/slab'),
      }
    })
    root.add(glow.build())
    cells.clear()
    return parts
  }
  return {
    label: sign,
    stamp,
    frame,
    part,
    box,
    quad,
    tube,
    oval,
    ring,
    text,
    poster,
    art,
    panel,
    slab,
    halo,
    finish,
    rand,
  }
}
const boxIndices = [
  0, 1, 2, 2, 1, 3, 4, 6, 5, 5, 6, 7, 0, 2, 4, 4, 2, 6, 1, 5, 3, 3, 5, 7, 0, 4, 1, 1, 4, 5, 2, 3, 6, 6,
  3, 7,
]

export { printing }
export type Kit = ReturnType<typeof toolkit>
