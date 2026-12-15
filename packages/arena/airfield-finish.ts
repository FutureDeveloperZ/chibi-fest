import * as T from 'three'

/**
 * One material across the airfield. Large faces have lightmap charts, and
 * trim has prelit vertex colours. The last byte selects a finish from
 * tools/airfield/transport.py. All surface detail is projected in metres.
 */
export function airfieldFinish(
  cement: T.Texture, pavement: T.Texture, lightmap: T.Texture,
  patina: T.Texture, wear: T.Texture, quality: number,
) {
  return new T.ShaderMaterial({
    vertexColors: true, side:T.DoubleSide,
    defines:quality>=2?{DETAIL:1}:{},
    uniforms:{
      cement:{value:cement},pavement:{value:pavement},lightmap:{value:lightmap},
      patina:{value:patina},tracks:{value:wear},time:{value:0},
    },
    vertexShader:`
      varying vec3 site,tint;
      varying vec2 chart;
      flat varying float surface;
      void main(){
        site=(modelMatrix*vec4(position,1.)).xyz;
        chart=uv;
        surface=floor(color.a*255.+.5);
        tint=color.rgb*color.rgb;
        gl_Position=projectionMatrix*viewMatrix*vec4(site,1.);
      }`,
    fragmentShader:`
      uniform sampler2D cement,pavement,lightmap,patina,tracks;
      uniform float time;
      varying vec3 site,tint;
      varying vec2 chart;
      flat varying float surface;
      void main(){
        vec3 normal=normalize(cross(dFdx(site),dFdy(site)));
        vec3 V=normalize(cameraPosition-site);
        vec3 absN=abs(normal);
        bool up=absN.y>max(absN.x,absN.z);
        vec2 p=up?site.xz:vec2(absN.x>absN.z?site.z:site.x,site.y);
        vec3 dirt=texture2D(patina,p*.133).rgb;
        vec3 chips=texture2D(patina,p*.78).rgb;
        vec3 illuminance=texture2D(lightmap,chart).rgb;
        vec3 color=tint*4.;
        if(chart.x>0.)color*=illuminance*illuminance;
        float deck=site.y>7.32?7.4:site.y<-.3?-5.:0.;
        float base=site.y-deck;
        float erosion=smoothstep(.755,.87,dirt.g*.68+.32*chips.g+.25*(chips.r-.5));
        float gloss=.15;
        vec3 matte=texture2D(cement,p*.28).rgb;
        vec3 stone=texture2D(pavement,p*.29).rgb;
        float d=length(site-cameraPosition);
        float closeup=1.-smoothstep(12.,28.,d);
        if(surface==2.){
          float marks=texture2D(tracks,site.xz/64.+.5).r;
          color*=clamp(stone*7.1+.22,.22,1.8);
          color*=.68+.57*dirt.r+.15*chips.g;
          color*=mix(vec3(.075,.047,.038),vec3(1.),pow(marks,1.85));
          gloss=smoothstep(.15,.74,dirt.r)*(.4+.47*chips.r);
        }else if(surface==0.){
          float grain=smoothstep(.039,.19,matte.r);
          color*=.56+.78*grain+.31*dirt.r;
          color=mix(color,vec3(.85,.68,.55)*color.b*.84,erosion*.44);
          gloss=.041;
        }else if(surface==3.){
          color*=.73+.28*dirt.r+.26*chips.g;
          color*=1.-.64*erosion;
          gloss=.09;
        }else if(surface==7.||surface==8.){
          color*=vec3(.39,.61,.84);
          gloss=1.;
        }else{
          gloss=surface==4.?.73:surface==1.?.35:.04;
          color*=.67+.43*dirt.r+.31*chips.r;
          color=mix(color,color.b*vec3(1.13,.56,.19),erosion*.55);
        }
        if(!up){
          float streak=texture2D(patina,p*vec2(.66,.063)).r;
          color*=.66+.63*streak;
          color*=.56+.44*smoothstep(.08,.57,base+.31*chips.r);
        }
        #ifdef DETAIL
          color*=1.-.45*smoothstep(.5,.69,dirt.b)*closeup;
          float wear=.45*chips.g+.24*dirt.b+.32*dirt.g;
          float rust=smoothstep(.745,.828,wear)*(.46+.53*chips.b)*(surface==1.?1.:.12);
          color=mix(color,color.b*vec3(.68,.38,.17),rust);
        #endif
        vec3 R=reflect(-V,normal);
        float rim=pow(1.-clamp(dot(normal,V),0.,1.),3.);
        float moon=max(0.,dot(R,normalize(vec3(1.,.292,.315))));
        float key=max(0.,dot(R,normalize(vec3(-.44,.69,-.72))));
        float exterior=max(step(7.34,site.y),step(-.06,site.y)*step(-7.5,site.z)*step(6.,site.x));
        vec3 sky=vec3(.11,.21,.37)*(.22+.78*exterior);
        color+=gloss*(sky*(rim+.12)+pow(moon,24.)*vec3(.37,.57,1.)*(.27+exterior)+pow(key,35.)*vec3(.88,.49,.21))*(.41+.64*chips.r);
        if(surface==7.){
          // A reflected skyline and bright roof strips break up the tinted glass.
          float altitude=R.y+.033*sin(34.*R.x)+.042*sin(15.*R.z);
          float band=1.-smoothstep(.009,.027,abs(altitude-.22));
          float pane=step(.13,fract(R.x*6.9+R.z*5.4));
          color+=vec3(.068,.153,.24)*(.15+rim+max(0.,altitude));
          color+=vec3(.26,.395,.52)*band*(.21+pane*.8);
          color+=vec3(.052,.092,.137)*smoothstep(.037,.074,altitude);
        }
        // Light on the split hull follows the flickering fire; alarms breathe at the gates.
        vec3 fire=site-vec3(8.65,1.51,5.28);
        color*=1.+(.085*sin(time*13.7)+.09*sin(time*6.26))*max(0.,1.-dot(fire,fire)*.096);
        color*=vec3(.92,.947,1.03);
        color=color/(1.+color*.38);
        if(surface==16.){
          color=tint;
          if(tint.r>.84&&tint.g<.1)color*=.86+.14*sin(time*3.8);
        }
        float haze=smoothstep(6.,95.,d);
        vec3 fog=mix(vec3(.027,.049,.098),vec3(.065,.103,.176),smoothstep(39.,88.,d));
        if(surface==16.){
          // Far terminal windows retain a readable core through the mist.
          haze*=.76;
          color*=1.+.47*smoothstep(25.,63.,d);
        }
        color=mix(color,fog,haze);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  })
}
