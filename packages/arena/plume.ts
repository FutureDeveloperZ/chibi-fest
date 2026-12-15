import * as T from 'three'

/** Wind carries the smoke and cinders from the split hull out over the apron. */
export function plume(root:T.Group,quality:number) {
  const time={value:0}
  const noise=`
    float rand(vec2 p){
      vec3 v=fract(vec3(p.xyx)*.1031);
      v+=dot(v,v.yzx+33.33);
      return fract((v.x+v.y)*v.z);
    }
    float noise(vec2 p){
      vec2 a=floor(p), f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(rand(a),rand(a+vec2(1.,0.)),f.x),
        mix(rand(a+vec2(0.,1.)),rand(a+1.),f.x),f.y);
    }
    float turbulence(vec2 p){return .56*noise(p)+.29*noise(p*2.1)+.15*noise(p*4.82);}
  `
  const smoke = new T.InstancedMesh(new T.PlaneGeometry(),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{time},
    vertexShader:`
      varying vec2 p;
      varying float age,seed;
      uniform float time;
      void main(){
        seed=float(gl_InstanceID)*.6180339;
        age=fract(seed+time*.115);
        float wobble=age*age;
        float turn=seed*33.+age*1.6;
        p=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*(uv*2.-1.);
        vec3 center=vec3(8.73+wobble*5.2+sin(seed*24.)*.31,1.6+age*8.9,5.49-wobble*5.4+sin(seed*15.)*.46);
        vec4 eye=modelViewMatrix*vec4(center,1.);
        eye.xy+=position.xy*(1.34+age*5.2);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec2 p;
      varying float age,seed;
      ${noise}
      void main(){
        float outline=1.-dot(p,p);
        if(outline<0.)discard;
        float f=turbulence(p*3.91+vec2(age*1.2,seed*88.));
        float density=smoothstep(.26,.91,f+outline*.5-.21)*outline;
        vec3 soot=mix(vec3(.42,.084,.029),vec3(.009,.013,.024),smoothstep(.00,.28,age));
        soot+=vec3(.055,.087,.128)*smoothstep(.48,.9,f)*age;
        gl_FragColor=vec4(soot,.56*density*(1.-age)*smoothstep(0.,.06,age));
        #include <colorspace_fragment>
      }`,
  }),quality>=2?28:13)
  smoke.frustumCulled=false
  smoke.renderOrder=1
  root.add(smoke)
  const fire=new T.InstancedMesh(new T.PlaneGeometry(),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{time},
    vertexShader:`
      varying vec2 st;
      varying float seed;
      uniform float time;
      void main(){
        seed=float(gl_InstanceID);
        st=uv;
        float x=seed/10.;
        vec3 center=vec3(8.43+1.12*x+.17*cos(4.*seed),1.04+.24*sin(seed*9.),4.54+1.99*x);
        float scale=.84+.2*sin(18.*seed+time*7.);
        if(seed>10.){
          center=vec3(7.42+.42*sin(seed*4.),.009,3.89+1.91*cos(seed*11.));
          scale*=.49;
        }
        vec4 eye=modelViewMatrix*vec4(center,1.);
        eye.xy+=(position.xy+vec2(0.,.5))*vec2(.89,1.84)*scale;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec2 st;
      varying float seed;
      uniform float time;
      ${noise}
      void main(){
        float rush=time*1.98+seed*4.;
        vec2 p=vec2(st.x-.5,st.y);
        float f=turbulence(p*vec2(3.4,3.8)-vec2(seed,rush*1.96));
        float wave=turbulence(p*vec2(1.32,3.)+vec2(seed*4.,-rush));
        float x=p.x+.29*st.y*sin(st.y*6.+rush)+.29*(f-.5);
        float edge=1.-smoothstep(.2,.49,abs(p.x));
        float heat=1.-st.y*1.18-abs(x)*2.68+(wave-.5)*.99+(f-.5)*.83;
        float alpha=smoothstep(.038,.44,heat)*edge*smoothstep(0.,.14,p.y)*(1.-smoothstep(.75,1.,p.y));
        vec3 c=mix(vec3(1.,.027,.002),vec3(1.,.59,.061),smoothstep(.29,1.12,heat));
        gl_FragColor=vec4(c,alpha*.83);
        #include <colorspace_fragment>
      }`
  }),15)
  fire.renderOrder=2
  fire.frustumCulled=false
  root.add(fire)
  return (t:number)=>{time.value=t}
}
