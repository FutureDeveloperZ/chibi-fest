import * as T from 'three'
import { lightShader, MuzzleLights } from '../../rendering/lighting'
import { environmentShader, surfaceShader } from '../../rendering/surface'
import type { WorldUniforms } from '../../rendering/world-light'
import { worldOutput } from '../../rendering/world-post'
import { skylineGLSL } from './skyline'

export function buildOverpassSky(scene: T.Scene, group: T.Group, world: WorldUniforms) {
  scene.fog = new T.Fog(0x987f83, 12, 105)
  const mat = new T.ShaderMaterial({
    uniforms: { ...world },
    side: T.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;
      }`,
    fragmentShader: `
      ${environmentShader}
      varying vec3 ray;
      void main(){
        vec3 d=normalize(ray);
        float el=max(0.,d.y);
        float toward=max(dot(d,keyDirection),0.);
        // Preserve the panorama's cloud detail above the bright horizon. A second,
        // higher bank breaks up the reflected light around the photographed sun.
        vec3 sky=radianceAt(normalize(vec3(d.x,.045+el,d.z)),0.);
        vec3 high=radianceAt(normalize(vec3(-d.z,el*.85+.075,d.x)),0.);
        vec3 weights=vec3(.21,.72,.07);
        float light=pow(toward,3.8)*keyStrength;
        float gaps=smoothstep(.46,1.22,dot(sky,weights)/(.91+.48*light));
        float bank=smoothstep(.39,1.25,dot(high,weights));
        float silver=gaps*(.45+.55*bank);
        float low=1.-smoothstep(.11,.58,el);
        float warm=pow(max(0.,1.-el),3.4);
        vec3 slate=mix(vec3(.025,.031,.070),vec3(.16,.081,.096),low);
        vec3 blue=mix(vec3(.084,.124,.255),vec3(.38,.215,.237),low);
        vec3 cloud=mix(slate,blue,gaps*.72+.28*bank);
        cloud+=vec3(.39,.132,.055)*warm*(.15+silver);
        cloud+=vec3(.97,.295,.066)*light*(.096+.904*silver)*(.24+.76*low);
        cloud+=vec3(.48,.141,.014)*low*light*smoothstep(1.14,1.85,sky.r);
        cloud*=1.-.32*smoothstep(.57,.99,el);
        vec3 color=mix(vec3(.31,.178,.179)+light*vec3(.69,.35,.13),cloud,smoothstep(-.13,.11,d.y));
        float separation=length(d-keyDirection);
        color+=keyStrength*vec3(1.,.53,.15)*(.94*exp(-11.*separation)+2.2*exp(-34.*separation));
        color+=keyStrength*vec3(5.,4.33,2.4)*(1.-smoothstep(.029,.032,separation));
        gl_FragColor=vec4(color,1.);
        ${worldOutput}
      }`,
  })
  const dome = new T.Mesh(new T.SphereGeometry(1, 32, 18), mat)
  dome.frustumCulled = false
  dome.renderOrder = 9
  group.add(dome)
}

const duskHaze = /* glsl */ `
vec3 aerialPerspective(vec3 color, vec3 point, float signal) {
  vec3 v=point-cameraPosition;
  float distanceToEye=length(v);
  vec3 dir=v/max(.0001,distanceToEye);
  float warm=pow(max(dot(dir,keyDirection),0.),4.)*keyStrength;
  float low=1.-smoothstep(.03,.60,dir.y);
  vec3 haze=mix(vec3(.061,.072,.155),vec3(.282,.166,.176),low);
  haze+=vec3(.66,.284,.061)*warm*(.18+.82*low);
  // Keep fighting distances clear. The city loses contrast in successive layers.
  float m=max(0.,distanceToEye-7.);
  float amount=1.-exp(-m*(.0016+smoothstep(10.,95.,m)*.0098));
  return mix(color,haze,worldFog*amount*(1.-.48*signal));
}
`

const stoneShader = /* glsl */ `
// The four scan pairs are packed in the same order by tools/lighting/materials.mjs.
vec3 scanTile(sampler2D sheet,vec2 tile,vec2 p){
  vec2 local=.003+.994*fract(p);
  return textureGrad(sheet,(tile+local)*.5,dFdx(p)*.5,dFdy(p)*.5).rgb;
}

vec3 pavement(vec2 p,float id,vec3 tint,vec3 dirt,vec3 grain,inout vec3 n,inout float rough){
  vec3 mask=texture2D(decay,p/vec2(44.,30.)+.5).rgb;
  vec2 crackUV=p/6.9+vec2(.37,.69);
  vec3 cracked=scanTile(stone,vec2(0.),crackUV);
  bool road=p.y < -5.5;
  vec2 field=road?vec2(1.,0.):vec2(1.,1.);
  vec2 st=road?p/15.+.37:p/4.7+.15;
  vec3 slab=scanTile(stone,field,st);
  vec3 concrete=slab*(road?vec3(.55,.57,.59):vec3(1.54,1.59,1.66));
  float damage=smoothstep(.30,.68,dirt.g*.84+grain.r*.16);
  float mixIn=clamp(.22+damage*.68+mask.b*.25,0.,1.);
  vec3 broken=cracked*(road?vec3(.59,.65,.72):vec3(1.34,1.46,1.60));
  vec3 albedo=mix(concrete,broken,mixIn);
  if(!road) {
    vec2 grid=p/(p.y<5.5?vec2(3.4,2.7):vec2(2.2,1.85))+.5;
    vec2 seam=abs(fract(grid)-.5);
    float dist=min(seam.x,seam.y);
    float joint=.43+.57*smoothstep(.0009,.006+fwidth(dist)*.5,dist);
    albedo*=mix(joint,1.,damage*.47);
    albedo*=.9+.15*fract(sin(dot(floor(grid+.5),vec2(13.77,71.911)))*2312.);
  }
  // Old edge paint has patches of exposed substrate. Keep the brass inlay distinct.
  float worn=smoothstep(.32,.57,grain.g*.66+dirt.r*.34)*(1.-mask.b);
  float paint=float(id==2.&&road);
  if(road&&id==13.&&tint.r<.045) albedo*=.38;
  float border=1.-smoothstep(.046,.065,abs(abs(p.y+10.25)-3.76));
  paint=max(paint,road?border:0.);
  vec3 stripe=border>.1?vec3(.57,.51,.385):vec3(.78,.53,.15);
  albedo=mix(albedo,stripe,worn*paint*.76);
  if(road) {
    float lane=abs(abs(p.y+10.25)-1.85);
    float tracks=1.-smoothstep(.08,.37,abs(lane-.77+.042*sin(p.x)));
    albedo*=1.-.28*tracks*smoothstep(.32,.56,dirt.r);
  }
  if(surfaceDetail>.5){
    vec3 relief=mix(scanTile(normalRoughness,field,st),scanTile(normalRoughness,vec2(0.),crackUV),mixIn);
    vec2 bump=relief.xy*2.-1.;
    n=normalize(n+vec3(bump.x,0.,-bump.y)*.74);
    rough=clamp(relief.z*.72+.21-.18*smoothstep(.56,.76,dirt.b),.38,.98);
    // Smooth, dark seepage stays close to the low edges of the old asphalt.
    float wet=road?(1.-smoothstep(.2,1.26,abs(abs(p.y+10.25)-4.02))):0.;
    wet*=smoothstep(.46,.64,dirt.b*.69+.22*dirt.g+.09*grain.r)*(1.-mask.g);
    rough=mix(rough,.214,wet);
    n=normalize(mix(n,vec3(0.,1.,0.),wet*.89));
    albedo*=1.-wet*.48;
  }
  float gravel=clamp(.71+grain.g*.41+dirt.r*.20,.56,1.28);
  albedo*=mix(1.,gravel,surfaceDetail);
  float soil=smoothstep(.0,.72,mask.b+mask.g*.6)*(.38+grain.r*.52);
  albedo=mix(albedo,vec3(.074,.049,.031)*gravel,soil);
  albedo=mix(albedo,vec3(.083,.091,.028)*(.3+grain.g),mask.g*smoothstep(.29,.68,grain.b)*.9);
  return albedo*(1.-mask.r*(.53+.43*smoothstep(.28,.7,grain.g)));
}
`

type SurfaceSet = {
  atlas: T.Texture
  patina: T.Texture
  lightmap: T.Texture
  stone: T.Texture
  normalRoughness: T.Texture
  localProbes: T.Texture
  decay: T.Texture
}

/** Physical material response for the court and the much cheaper exterior city.
 * Blender's COLOR_0 stores sRGB palette bytes plus the integer surface code in alpha. */
export function buildOverpassFinish(
  maps: SurfaceSet,
  world: WorldUniforms,
  quality: number,
  lights?: MuzzleLights,
) {
  return new T.ShaderMaterial({
    uniforms: {
      ...(lights ?? new MuzzleLights()).uniforms,
      ...world,
      ...Object.fromEntries(Object.entries(maps).map(([name, value]) => [name, { value }])),
    },
    defines: quality >= 2 ? { DETAIL: 1 } : {},
    vertexColors: true,
    vertexShader: `
      varying vec3 site,surfaceNormal,tint;
      flat varying float tile;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        site=p.xyz;
        surfaceNormal=normalize(mat3(modelMatrix)*normal);
        tint=pow(max(vec3(.001),color.rgb),vec3(2.10));
        tile=floor(color.a*255.+.5);
        vec4 view=viewMatrix*p;
        if(abs(view.z)<.001)view.z=-.001;
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader: `
      ${lightShader}
      ${surfaceShader}
      ${skylineGLSL}
      ${duskHaze}
      uniform sampler2D atlas,patina,lightmap,stone,normalRoughness,decay,localProbes;
      varying vec3 site,surfaceNormal,tint;
      flat varying float tile;
      ${stoneShader}

      // Four parallax-corrected, static court probes. Sky pixels have zero alpha,
      // leaving the original HDR values intact. Avoid sampling across atlas seams.
      vec3 reflectedCourt(vec3 sky,vec3 ray,float rough) {
        bool pad=abs(site.x)>13.5&&abs(site.z)<7.6;
        bool north=site.z < -5.6;
        vec3 origin=pad?vec3(sign(site.x)*17.,1.9,0.):vec3(0.,2.,north?-11.8:8.);
        vec2 cell=pad?vec2(step(0.,site.x),1.):vec2(north?0.:1.,0.);
        vec3 extent=vec3(22.,8.,15.);
        vec3 boxPoint=site-vec3(0.,8.,0.);
        vec3 t=(mix(-extent,extent,step(vec3(0.),ray))-boxPoint)/(ray+vec3(.000001));
        float depth=max(0.,min(t.x,min(t.y,t.z)));
        vec3 dir=normalize(site-origin+ray*depth);
        vec2 uv=vec2(atan(dir.z,dir.x+1e-7)*.15915494+.5,acos(clamp(dir.y,-1.,1.))*.31830989);
        float lod=rough*4.5;
        vec2 inset=vec2(1./512.,1./256.)*exp2(ceil(lod));
        vec4 local=textureLod(localProbes,(cell+clamp(uv,inset,1.-inset))*.5,lod);
        vec3 bounce=1.76*local.rgb*local.rgb*(.72+.28*keyStrength);
        return mix(sky,bounce,local.a*(.98-.46*rough));
      }

      void main(){
        vec3 normal=normalize(surfaceNormal);
        vec3 n=normal;
        vec3 eye=normalize(cameraPosition-site);
        vec3 axis=abs(n);
        bool up=axis.y>max(axis.x,axis.z);
        vec2 p=up?site.xz:vec2(axis.x>axis.z?site.z:site.x,-site.y);
        bool city=abs(site.x)>29.||abs(site.z)>22.;
        bool ground=n.y>.94&&site.y<.045&&site.y>-.012;
        bool pavementTile=tile==4.||tile==13.||tile==10.||tile==2.;
        vec3 dirt=texture2D(patina,p*.119).rgb;
        vec3 grain=texture2D(patina,p*.783).rgb;
        vec3 albedo=tint;
        float lamp=float(tile==16.);
        float glass=float(tile==17.);
        float metal=tile==1.?.73:tile==11.?.48:tile==15.?.6:0.;
        float rough=metal>.1?.35:.81;
        float warm=0.;
        if(tile==18.&&!up){
          albedo=facade(tint,site,n,dirt,glass,warm);
          albedo*=.48+.52*dirt.g;
          rough=mix(.79,.34,glass);
        }else if(ground&&pavementTile){
          albedo=pavement(p,tile,tint,dirt,grain,n,rough);
        }else if(lamp<.5&&glass<.5){
          float idx=min(tile,15.);
          float scale=idx==1.||idx==11.?2.1:idx==15.?1.9:idx==12.?1.1:idx==6.?1.5:3.4;
          vec2 st=p/scale;
          vec2 cell=vec2(mod(idx,4.),floor(idx/4.));
          vec3 tex=textureGrad(atlas,(cell+.012+.976*fract(st))*.25,dFdx(st)*.25,dFdy(st)*.25).rgb;
          bool stonework=tile==0.||tile==2.||tile==3.||tile==10.;
          if(stonework&&!city&&surfaceDetail>.5) {
            vec2 chart=tile==10.?vec2(0.):vec2(0.,1.);
            vec2 uv=p/3.86+.14;
            vec3 scan=scanTile(stone,chart,uv);
            vec3 rel=scanTile(normalRoughness,chart,uv);
            albedo*=clamp(scan*4.1,vec3(.18),vec3(1.68));
            vec2 bump=(rel.xy*2.-1.)*.49;
            vec3 tangent=up||axis.z>axis.x?vec3(1.,0.,0.):vec3(0.,0.,1.);
            vec3 bitangent=up?vec3(0.,0.,-1.):vec3(0.,1.,0.);
            n=normalize(n+tangent*bump.x+bitangent*bump.y);
            rough=.44+.50*rel.z;
          }else albedo*=mix(vec3(.85),.36+tex*.87,surfaceDetail);
          float wear=.65+.34*dirt.r+.19*grain.g;
          if(!up&&!city) wear*=.52+.48*smoothstep(.02,1.,site.y+.26*dirt.r);
          if(metal>.1){
            float rust=smoothstep(.60,.75,dirt.g*.64+grain.r*.36);
            albedo=mix(albedo,albedo*vec3(.79,.43,.19),surfaceDetail*rust*.6);
            rough+=surfaceDetail*(rust*.35+.17*(grain.b-.5));
          }
          #ifdef DETAIL
            if(!up){
              float streak=texture2D(patina,p*vec2(.65,.083)).g;
              wear*=.65+.6*streak;
            }
          #endif
          albedo*=mix(1.,wear,surfaceDetail);
        }else if(glass>.5){
          // Dust collects along the lower glazing. Leave a dark interior under the reflection.
          float dust=smoothstep(.45,.76,.65*dirt.b+.35*grain.r)*surfaceDetail;
          albedo*=vec3(.087,.136,.182)*(.78+.6*dirt.r);
          albedo+=dust*vec3(.072,.053,.039);
          rough=.115+.29*dust;
        }
        if(ground&&tile==1.){
          float radius=length(p);
          if(radius>3.58&&radius<4.25) {
            // Recessed brass trims and weathered coping stones around the plinth.
            float sector=atan(p.x,p.y)*5.729578;
            float joint=abs(fract(sector+.5)-.5);
            float edge=abs(radius-3.9);
            float brass=smoothstep(.218,.236,edge);
            vec3 cap=scanTile(stone,vec2(1.,1.),p/4.7+.15)*vec3(1.63,1.56,1.42);
            cap*=.83+.29*fract(sin(floor(sector+.5)*47.23)*1334.);
            cap*=.84+.32*dirt.g;
            albedo=mix(cap,albedo*.72,brass);
            albedo*=.34+.66*smoothstep(.004,.027+fwidth(joint)*.73,joint);
            metal=.12+.49*brass;
            rough=.76-.22*brass;
          }
        }
        vec3 lightPool=texture2D(lightmap,clamp((site.xz+vec2(26.,19.))/vec2(52.,38.),.005,.995)).rgb;
        vec3 bounce=mix(vec3(.27,.26,.32),vec3(.51,.54,.69),n.y*.5+.5);
        if(imageLighting>.5) bounce=mix(bounce,irradianceAt(n)*vec3(.61,.55,.56),.69);
        if(!city) bounce*=mix(vec3(1.),lightPool*vec3(1.39,1.57,1.89),.63);
        float ndl=max(0.,dot(n,keyDirection));
        float shadow=city?1.:visibilityAt(site,normal);
        vec3 key=vec3(2.77,1.89,1.13)*keyStrength*shadow;
        vec3 diffuse=bounce+key*ndl;
        if(city) diffuse*=.71;
        float facing=max(.001,dot(n,eye));
        vec3 F0=mix(vec3(.04+.125*glass),albedo,metal);
        vec3 spec=vec3(0.);
        if(glossyReflections>.5){
          vec3 f=fresnelAt(F0,facing,rough);
          vec3 reflected=reflect(-eye,n);
          vec3 env=radianceAt(reflected,rough*8.);
          if(glass>.0){
            float sunset=pow(max(0.,dot(reflected,keyDirection)),5.)*keyStrength;
            env*=mix(vec3(.64,.73,1.18),vec3(1.38,.8,.3),sunset);
          }
          env*=mix(vec3(.17,.14,.13),vec3(.88,.79,.73),smoothstep(-.42,.05,reflected.y));
          if(!city&&rough<.70&&(metal>.1||glass>.1||ground)){
            env=reflectedCourt(env,reflected,rough);
          }
          spec+=min(env,vec3(2.3))*f*(1.-rough*.69)*(city?.42:.76);
          vec3 h=normalize(eye+keyDirection+vec3(1e-6));
          float ndh=max(0.,dot(n,h));
          float alpha2=pow(max(rough,.17),4.);
          float den=ndh*ndh*(alpha2-1.)+1.;
          float D=alpha2/(3.14159*den*den);
          float k=(rough+1.)*(rough+1.)*.125;
          float visible=ndl/(mix(ndl,1.,k)*mix(facing,1.,k));
          spec+=key*fresnelAt(F0,max(0.,dot(eye,h)),0.)*min(D*.25*visible,4.)*(city?.12:.85);
        }
        // Directional and warm uplight on the gilt carving, without lighting through the plinth.
        if(tile==1.&&max(abs(site.x),abs(site.z))<2.&&site.y>1.8) {
          diffuse+=vec3(.43,.23,.081)*(.59-.41*n.y);
        }
        vec3 grade=diffuse*(1.-metal*.38);
        vec3 lit=illuminate(albedo,site,n,grade,lamp);
        lit+=brightness*(spec+vec3(1.,.49,.18)*warm);
        if(lamp>.5)lit=tint*brightness*(city?.79:2.3);
        gl_FragColor=vec4(aerialPerspective(lit,site,lamp),1.);
        ${worldOutput}
      }`,
  })
}
