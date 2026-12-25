import * as T from 'three'
import { lightShader, MuzzleLights } from '../rendering/lighting'
import { surfaceShader } from '../rendering/surface'
import type { WorldUniforms } from '../rendering/world-light'
import { worldOutput } from '../rendering/world-post'

/** One draw per theater assembly. The Blender baker stores linear diffuse
 * irradiance in UV charts for the architecture and in vertex colors for trim.
 * COLOR_0.a encodes the tile index, with 16 reserved for luminous glass. */
export function theaterFinish(
  surface: T.Texture,
  light: T.Texture,
  grit: T.Texture,
  cloth: T.Texture,
  industry: T.Texture,
  tracks: T.Texture,
  quality: number,
  lights: MuzzleLights | undefined,
  world: WorldUniforms,
) {
  return new T.ShaderMaterial({
    uniforms: {
      ...(lights ?? new MuzzleLights()).uniforms,
      ...world,
      surface: { value: surface },
      bake: { value: light },
      grit: { value: grit },
      cloth: { value: cloth },
      industry: { value: industry },
      tracks: { value: tracks },
      time: { value: 0 },
      power: { value: 0 },
    },
    defines: quality >= 2 ? { DETAIL: 1 } : {},
    vertexColors: true,
    side: T.DoubleSide,
    vertexShader: `
      uniform float time;
      varying vec3 site,albedo;
      varying vec2 chart;
      flat varying float finish;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        if(abs(color.a*255.-17.)<.5) p.xz+=.043*uv.y*uv.y*vec2(sin(time+3.*p.y+p.z),cos(time*.81+2.*p.y+p.x));
        site=p.xyz;
        chart=uv;
        finish=floor(color.a*255.+.5);
        albedo=color.rgb*color.rgb;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader: `
      ${lightShader}
      ${surfaceShader}
      uniform sampler2D surface,bake,grit,cloth,industry,tracks;
      uniform float time;
      uniform float power;
      varying vec3 site,albedo;
      varying vec2 chart;
      flat varying float finish;
      void main(){
        vec3 n=normalize(cross(dFdx(site),dFdy(site)));
        vec3 dir=normalize(cameraPosition-site);
        vec3 absN=abs(n);
        bool up=absN.y>max(absN.x,absN.z);
        vec2 p=up?site.xz:vec2(absN.x>absN.z?site.z:site.x,site.y);
        float scale=finish==12.? .29:finish==5.? 3.1:finish==1.?2.1:finish==7.?2.5:4.;
        vec2 st=p/scale;
        vec2 at=(vec2(mod(finish,4.),floor(finish/4.))+mix(vec2(.002),vec2(.998),fract(st)))*.25;
        vec3 detail=textureGrad(surface,at,dFdx(st)*.25,dFdy(st)*.25).rgb;
        vec3 light=texture2D(bake,chart).rgb;
        vec3 c=albedo*4.;
        if(chart.x>0.)c*=light*light;
        vec3 wear=texture2D(grit,p*.123).rgb;
        vec3 chips=texture2D(grit,p*.837).rgb;
        float dust=wear.r;
        float d=length(site-cameraPosition);
        float edge=1.-clamp(dot(n,dir),0.,1.);
        float patina=.56+.45*dust+.19*chips.g;
        float flake=.68*wear.g+.32*texture2D(grit,p*.069+site.zy*.042).r+.27*(chips.r-.5);
        #ifdef DETAIL
          float drip=texture2D(grit,p*vec2(.69,.081)).r;
          if(!up){
            patina*=.60+.48*drip+.15*chips.b;
            patina*=.4+.6*smoothstep(.01,1.19,site.y+.49*drip);
            flake+=.085*drip;
          }
          patina*=1.-.61*smoothstep(.51,.67,wear.b);
        #endif
        // Water marks, exposed substrate, and ragged patches in the threadbare runner.
        float erosion=surfaceDetail*smoothstep(.718,.79,flake);
        c*=mix(vec3(.76),detail*detail*1.26*patina,surfaceDetail);
        if(finish==8.||finish==0.||finish==15.){
          vec2 brick=p/3.1;
          vec3 masonry=textureGrad(surface,vec2(.25,.25)+(.002+.996*fract(brick))*.25,dFdx(brick)*.25,dFdy(brick)*.25).rgb;
          c=mix(c,vec3(.36,.275,.188)*masonry*masonry*max(light*light*4.,vec3(.075)),erosion);
          c*=1.-.41*smoothstep(.58,.74,flake)*(1.-erosion);
        }else if(finish==7.){
          c=mix(c,vec3(.15,.113,.074)*max(light*light*3.,vec3(.09))*(.43+chips.g),erosion*.95);
          c*=.47+.54*smoothstep(.11,.67,dust);
        }else if(finish==1.||finish==3.||finish==11.){
          c*=1.-.42*erosion;
          c*=mix(vec3(1.),vec3(.73,.54,.31),smoothstep(.74,.934,flake+.35*(chips.r-.5)));
        }
        if(finish==3.||finish==11.||finish==10.||finish==4.||finish==14.){
          vec3 reflection=reflect(-dir,n);
          float a=max(0.,dot(reflection,normalize(vec3(.33,.8,-.45))));
          float b=max(0.,dot(reflection,normalize(vec3(-.67,.42,.64))));
          float glint=(pow(a,16.)+.48*pow(b,26.)+.33*edge*edge);
          c+=glossyReflections*glint*(finish==3.?vec3(.38,.245,.128):vec3(.083,.089,.102))*(.18+dust);
        }
        if(up && n.y>.92 && (abs(site.y)<.04||abs(site.y-3.2)<.04)){
          float trail=texture2D(tracks,site.xz/64.+.5).r;
          c*=mix(vec3(.04,.026,.072),vec3(1.),pow(trail,1.6));
        }
        float brightness=dot(c,vec3(.22,.70,.08));
        c=mix(c,vec3(brightness),.21);
        c*=mix(vec3(.54,.66,.88),vec3(.87,.86,.91),smoothstep(.01,.31,brightness));
        c*=mix(.68,1.05,power);
        c=c/(1.+c*.37);
        if(finish==17.){
          vec3 fabric=texture2D(cloth,chart).rgb;
          vec3 fold=clamp(albedo*4.,vec3(.28),vec3(1.1));
          c=fabric*mix(fold,vec3(.64),.38)*(.69+.35*dust)*(1.-.31*smoothstep(.71,.92,flake));
        }
        if(finish==18.){
          vec3 ink=texture2D(industry,chart).rgb;
          vec3 metal=clamp(albedo*3.,vec3(.33),vec3(.98));
          c=ink*mix(metal,vec3(.77),.22)*patina;
          if(chart.y>.875){
            float scan=.95+.04*sin(time*15.+site.z)+.01*sin(time*34.+site.x);
            c=ink*scan*(.76+.27*power)+vec3(.016,.002,.026);
          }
        }
        if(finish==16.)c=albedo*(1.08+.38*power);
        float gloss=finish==3.?.85:finish==1.||finish==11.?.58:finish==4.||finish==10.||finish==14.?.38:0.;
        if(finish<16.)c=roomSurface(c,site,n,gloss,chips.g);
        float fog=worldFog*(1.-exp(-.00069*d*d));
        c=mix(c,vec3(.038,.053,.069),fog);
        gl_FragColor=vec4(illuminate(c,site,n,mix(vec3(.71,.65,.76),vec3(.83,.76,.82),power),float(finish==16.)),1.);
        ${worldOutput}
      }`,
  })
}
