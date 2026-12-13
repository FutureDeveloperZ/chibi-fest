import * as T from "three";

const vertexShader = /* glsl */ `
varying vec3 p;
void main(){
  p = (modelMatrix * vec4(position, 1.)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`;

const common = /* glsl */ `
uniform sampler2D panorama;
uniform float time;
uniform float ready;
uniform float width;
varying vec3 p;

float hash(vec2 uv){
  vec3 p3 = fract(vec3(uv.xyx) * .1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec3 sampleShore(vec2 uv){
  vec3 col = texture2D(panorama,uv).rgb;
  vec3 dusk = mix(vec3(1.,.31,.2),vec3(.05,.065,.46),smoothstep(.27,1.,uv.y));
  return mix(dusk,col,ready);
}
`;

/** Illustrated distant scenery, integrated with a rippling lake and a wet lacquer deck. */
export function waterfront(group: T.Group, time: T.IUniform<number>) {
  const ready = { value: 0 };
  const width = { value: 27 };
  const panorama = new T.TextureLoader().load("/plaza/twilight.webp", () => {
    ready.value = 1;
  });
  panorama.colorSpace = T.SRGBColorSpace;
  panorama.wrapS = T.MirroredRepeatWrapping;
  const uniforms = { panorama: { value: panorama }, time, ready, width };
  function surface(geometry: T.BufferGeometry, fragment: string) {
    const material = new T.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader:
        common +
        fragment +
        `
        gl_FragColor = vec4(col,1.);
        #include <colorspace_fragment>
      }
      `,
    });
    const mesh = new T.Mesh(geometry, material);
    group.add(mesh);
    return mesh;
  }
  const sky = surface(
    new T.PlaneGeometry(96, 52),
    /* glsl */ `
    void main(){
      vec2 uv=vec2(.5+p.x/width, .366+p.y*mix(.088,.080,smoothstep(5.,6.8,cameraPosition.z)));
      float ripple=sin(uv.y*590.+time*1.55+sin(uv.x*60.))+sin(uv.y*1374.-time);
      uv.x += ripple*.0022*(1.-smoothstep(.18,.316,uv.y));
      vec3 col=sampleShore(uv);
      col *= 1.-.38*smoothstep(.72,1.,uv.y);
    `,
  );
  sky.position.z = -20;
  sky.onBeforeRender = (_r, _s, camera) => {
    // Keep both landmarks visible at desktop aspect ratios without stretching the portrait crop.
    if (camera instanceof T.PerspectiveCamera) {
      width.value = Math.max(24.5, 16.1 * camera.aspect);
    }
  };
  const deck = surface(
    new T.PlaneGeometry(44, 14).rotateX(-Math.PI / 2),
    /* glsl */ `
    void main(){
      vec2 board=vec2(p.x*.6,p.z*3.);
      board.x+=floor(board.y)*.371;
      float grain=hash(floor(board*vec2(11.,130.)));
      float coat=hash(floor(board));
      vec2 seam=abs(fract(board)-.5);
      float grooves=smoothstep(.479,.495,seam.y)+smoothstep(.496,.5,seam.x);
      vec2 uv=vec2(.5+p.x/max(.3,cameraPosition.z-p.z)*.86, .19-p.z*.019);
      uv+=vec2((grain-.5)*.005, coat*.024);
      vec3 reflection = sampleShore(uv);
      vec3 col=mix(vec3(.078,.042,.175),reflection,.32+.2*coat+grain*.08);
      col*=.74-.18*grooves;
      col+=vec3(.007,.008,.023)*smoothstep(.456,.48,seam.y);
      float d=length(p.xz);
      float party=length(vec2(abs(p.x)-2.05,p.z+1.));
      col*=.4+.6*smoothstep(.6,1.05,min(d,party));
      col+=vec3(.07,.35,.67)*exp(-abs(d-.745)*10.);
      col+=vec3(.38,.08,.21)*exp(-abs(party-.62)*12.);
      col+=vec3(.35,.066,.07)*exp(-abs(p.z+4.57)*4.);
    `,
  );
  deck.position.set(0, -0.128, 2.35);
  return panorama;
}
