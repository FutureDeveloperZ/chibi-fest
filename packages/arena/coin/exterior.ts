import { coinReveal, coinSide, hallSlabs, hallWalls } from '../../simulation/entrance'
import type { Station } from '../../simulation/types'
import type { Kit } from './kit'

// Clip the distant streets to each breach. A full city mesh behind one
// window would protrude through neighbouring rooms on the other decks.
export function windowApproach({ quad, box }: Kit, q: Station) {
  const n = q.normal!
  // Constant UVs store the window origin. RGB stores a cardinal axis and deck.
  const indoor = q.serviceHall,
    side = coinSide(q)
  // Store the direction toward the hidden turn for hall finishes.
  const axis = indoor ? { x: n.z * coinSide(q), z: -n.x * coinSide(q) } : n
  const frame = ((axis.x + 1) << 16) | ((axis.z + 1) << 8) | (q.deck! + 6)
  const origin: [number, number, number, number] = [q.x, q.z, q.x, q.z]
  const { offset, width, height: h, depth } = coinReveal
  if (indoor) {
    for (const [u, a, v, b] of hallWalls)
      quad([side * u, 0, -a], [side * v, 0, -b], [side * v, h, -b], [side * u, h, -a], frame, 44, origin)
    for (const [u, a, v, b] of hallSlabs)
      for (const y of [0, h])
        quad(
          [side * u, y, -a],
          [side * v, y, -a],
          [side * v, y, -b],
          [side * u, y, -b],
          frame,
          44,
          origin,
        )
    return
  }
  const left = side < 0 ? -5.5 : -offset,
    right = side > 0 ? 5.5 : offset,
    d = 3.1
  const finish = 42
  for (const a of [-offset, offset]) box(a, h / 2, -depth / 2, width, h, depth, 0x484354, 11)
  for (const a of [left, right])
    quad([a, 0, 0], [a, 0, -d], [a, h, -d], [a, h, 0], frame, finish, origin)
  quad([left, h, -d], [right, h, -d], [right, 0, -d], [left, 0, -d], frame, finish, origin)
  for (const y of [0, h]) {
    const kind = y === 0 ? 43 : finish
    quad([left, y, 0], [right, y, 0], [right, y, -d], [left, y, -d], frame, kind, origin)
  }
}

export const streetShader = `
// Orient the finish toward the turn on either deck, including mirrored halls.
vec3 serviceHall(vec3 site,vec2 origin,vec3 encoded,vec3 n){
  vec3 axis=floor(encoded*255.+.5)-vec3(1.,1.,6.);
  vec2 delta=site.xz-origin;
  vec2 p=vec2(dot(delta,axis.xy),abs(dot(delta,vec2(axis.y,-axis.x))));
  float y=site.y-axis.z;
  bool back=abs(dot(n.xz,axis.xy))<.5;
  vec2 uv=abs(n.y)>.5?p:vec2(back?p.x:p.y,y);
  float wearMask=texture2D(wear,uv*.28).r;
  float grit=texture2D(wear,uv*1.35).g;
  vec2 lamp=p-vec2(0.,1.35);
  vec2 spill=p-vec2(1.45,4.35);
  float pool=exp(-.58*dot(lamp,lamp));
  vec3 col=vec3(.56,.49,.45);
  if(abs(n.y)>.5){
    vec2 seam=abs(fract(p*1.33)-.5);
    col=y<1.?vec3(.36,.29,.28):vec3(.26,.22,.23);
    col*=1.-.45*smoothstep(.48,.5,max(seam.x,seam.y));
    if(y>2. && abs(lamp.x)<.82 && abs(lamp.y)<.18)
      return abs(lamp.y)<.11?vec3(1.,.8,.5):vec3(.1,.075,.06);
  }else{
    if(y<1.02)col=vec3(.38,.105,.13);
    if(y<.14||y>2.62)col=vec3(.15,.1,.11);
    if(abs(y-1.02)<.043||abs(y-.88)<.014)col=vec3(.84,.55,.24);
    if(back && abs(y-1.65)<.21 && abs(p.x-.72)<.62){
      float arrow=p.x-.85+.68*abs(y-1.65);
      if(abs(arrow)<.065||abs(arrow+.31)<.065)col=vec3(.58,.07,.075);
    }
    col*=.62+.38*smoothstep(0.,.6,y);
  }
  col*=.55+.58*wearMask+.31*grit;
  vec3 ambient=mix(vec3(.52,.47,.49),vec3(.23,.22,.3),smoothstep(1.,5.55,p.y));
  return col*(ambient+vec3(.96,.72,.48)*pool+vec3(.72,.18,.08)*exp(-.48*dot(spill,spill)));
}
float streetHash(vec2 p){
  return fract(sin(dot(p,vec2(83.31,127.17)))*12471.32);
}
vec3 paving(vec2 p,float deck){
  vec2 uv=p*vec2(.78,1.0);
  vec2 seam=abs(fract(uv+.5)-.5);
  float wet=texture2D(wear,p*.19).r;
  vec3 col=vec3(.24,.29,.37)*(.63+wet*.62+.15*streetHash(floor(uv)));
  col*=.68+.32*smoothstep(.0,.018,min(seam.x,seam.y));
  if(deck<0.){
    col*=vec3(.56,.63,.69);
    if(abs(p.y-5.6)<.052||abs(p.y-5.86)<.052)col+=vec3(.52,.31,.08);
  }else if(p.y>5.96){
    col=vec3(.095,.123,.18)*(.76+.65*wet);
    if(abs(p.y-6.25)<.055||abs(p.y-10.)<.065&&fract(p.x*.28)<.6)col+=vec3(.5,.36,.14);
    col+=vec3(.18,.12,.07)*pow(wet,3.)*max(0.,sin(p.x*2.1));
  }
  col*=.52+.48*smoothstep(.0,1.68,p.y);
  return col;
}
vec3 streetView(vec3 site,vec2 origin,vec3 encoded){
  vec3 axis=floor(encoded*255.+.5)-vec3(1.,1.,6.);
  vec2 side=vec2(axis.y,-axis.x);
  vec3 cam=cameraPosition-vec3(origin.x,axis.z,origin.y);
  vec3 ray=normalize(site-cameraPosition);
  vec3 o=vec3(dot(cam.xz,side),cam.y,-dot(cam.xz,axis.xy));
  vec3 v=vec3(dot(ray.xz,side),ray.y,-dot(ray.xz,axis.xy));
  float seed=dot(origin,vec2(.7,.23));
  // Sky Club looks over a rooftop edge. Vault Works opens into a sunken
  // service yard. The same row of buildings starts at street elevation.
  float streetDepth=17.+3.*sin(seed);
  float facade=(streetDepth-o.z)/max(.001,v.z);
  float edge=(axis.z>0.?7.6:axis.z<0.?11.:streetDepth);
  float edgeT=(edge-o.z)/max(.001,v.z);
  if(v.y<-.001 && -o.y/v.y<edgeT)return paving(o.xz-v.xz*(o.y/v.y),axis.z);
  vec2 rim=o.xy+v.xy*edgeT;
  if(axis.z>0. && rim.y<.76){
    float seam=step(.025,fract(rim.x*.47));
    return rim.y>.66?vec3(.38,.42,.51):vec3(.12,.15,.22)*(.76+.24*seam);
  }
  if(axis.z<0. && rim.y< -axis.z){
    vec2 concrete=vec2(rim.x,rim.y);
    float grit=texture2D(wear,concrete*.18).r;
    vec2 joint=fract(concrete*vec2(.33,.5));
    vec3 wallColor=vec3(.21,.26,.34)*(.55+.8*grit);
    wallColor*=.65+.35*step(.012,min(joint.x,joint.y));
    if(abs(rim.y-1.)<.16)wallColor=mix(vec3(.055),vec3(.76,.52,.14),step(.5,fract(rim.x+rim.y)))*(.4+grit);
    if(rim.y>5.72)wallColor*=.49;
    return wallColor;
  }
  vec2 hit=o.xy+v.xy*facade;
  hit.y+=axis.z;
  float haze=smoothstep(.0,.56,v.y);
  vec3 sky=mix(vec3(.56,.48,.55),vec3(.13,.21,.4),haze);
  sky+=.13*(texture2D(wear,ray.xz*.65+ray.y*.17).r-.5);
  float x=hit.x+seed;
  float block=floor(x/8.);
  float style=streetHash(vec2(block,floor(seed)));
  float height=3.6+floor(style*4.)*2.85;
  // Roof coping and silhouetted rooftop stacks.
  float roof=fract(x/8.);
  if(roof>.69&&roof<.8)height+=.74;
  if(roof>.52&&roof<.555)height+=1.06;
  if(hit.y>height||fract(x/8.)<.045||v.z<.04){
    float az=atan(v.x,v.z);
    float tower=floor(az*15.);
    float top=.06+.29*streetHash(vec2(tower,seed));
    vec2 farUV=vec2(az*96.,v.y*74.);
    if(v.y<top)sky=vec3(.18,.21,.32)+vec3(.4,.29,.13)*step(.72,streetHash(floor(farUV)))*
      step(.48,fract(farUV.x))*step(.54,fract(farUV.y));
    return sky;
  }
  vec2 uv=vec2(x/2.,hit.y/2.85);
  vec2 f=fract(uv);
  float noise=texture2D(wear,hit*.15).g;
  vec3 col=mix(vec3(.22,.24,.31),vec3(.34,.23,.22),style)*(.7+.53*noise);
  // Stone courses, window sills and cornices catch the sky.
  col*=.88+.12*step(.04,fract(hit.y*4.));
  if(f.y<.08||hit.y>height-.21||roof<.09)col*=.53;
  if(roof>.951)col*=.69;
  if(hit.y<.46)col*=.49;
  if(f.y>.92||hit.y>height-.08)col+=vec3(.065,.08,.095);
  if(f.x>.13&&f.x<.87&&f.y>.23&&f.y<.28)col*=1.4;
  if(f.x>.18&&f.x<.82&&f.y>.28&&f.y<.88){
    float lit=step(.54,streetHash(floor(uv)+floor(seed)));
    col=mix(vec3(.065,.108,.18),vec3(1.,.71,.37),lit)*(.65+.35*f.y);
    float blind=streetHash(floor(uv)+vec2(71.,96.));
    if(f.y>.52+.46*blind)col*=.37;
    if(abs(f.x-.5)<.019||abs(f.y-.68)<.016||f.y<.31)col=vec3(.06,.065,.1);
  }
  if(hit.y>height-.24)col=vec3(.131,.16,.22);
  return mix(col,sky,.105);
}
`
