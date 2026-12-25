// Shared by the three arena materials. These do not opt into Three's full light loop.
// Sampling the light's WebGL2 comparison texture also includes animated, skinned casters.
export const environmentShader = /* glsl */ `
uniform vec3 keyDirection, diffuseSH[4];
uniform vec2 skyRotation;
uniform float imageLighting, glossyReflections, surfaceDetail, keyStrength, worldFog;
uniform sampler2D radianceMap;

vec3 probeDirection(vec3 dir) {
  return vec3(dot(dir.xz, vec2(skyRotation.x,-skyRotation.y)), dir.y, dot(dir.xz,skyRotation.yx));
}

vec3 irradianceAt(vec3 normal) {
  vec3 n = probeDirection(normal);
  return max(vec3(.025), diffuseSH[0] + diffuseSH[1]*n.x + diffuseSH[2]*n.y + diffuseSH[3]*n.z);
}

vec3 radianceAt(vec3 ray, float lod) {
  vec3 d = probeDirection(ray);
  vec2 uv = vec2(atan(d.z,d.x+1e-7)*.15915494+.5, acos(clamp(d.y,-1.,1.))*.31830989);
  // Decode the log-radiance transfer from tools/lighting/materials.mjs.
  return (exp2(textureLod(radianceMap,uv,lod).rgb*8.)-1.)*.125;
}
`

export const surfaceShader = /* glsl */ `
${environmentShader}
uniform highp sampler2DShadow keyDepth;
uniform mat4 keyMatrix;
uniform float keyTexel, keyShadows;

float visibilityAt(vec3 site, vec3 normal) {
  if (keyShadows < .5) return 1.;
  float bias = .012 + keyTexel * 21.;
  vec3 q = (keyMatrix * vec4(site + normal*bias, 1.)).xyz;
  if (any(lessThan(q,vec3(0.))) || any(greaterThan(q,vec3(1.)))) return 1.;
  q.z -= .00024;
  vec2 d = vec2(.78,.32) * keyTexel;
  vec3 a = vec3(d,0.), b = vec3(-d.y,d.x,0.);
  float pc = .25 * (texture(keyDepth,q+a) + texture(keyDepth,q-a)
                   + texture(keyDepth,q+b) + texture(keyDepth,q-b));
  // Fade out the local interior projection before the edge of the shadow camera.
  return mix(pc,1.,smoothstep(.46,.5,max(abs(q.x-.5),abs(q.y-.5))));
}

vec3 fresnelAt(vec3 f0, float facing, float roughness) {
  float edge = 1.-clamp(facing,0.,1.);
  return f0 + (max(vec3(1.-roughness),f0)-f0) * edge*edge*edge*edge*edge;
}

// Modulate the room's existing light charts, so power-off areas stay dark. Rough
// fabric and plaster get ambient light without picking up a polished reflection.
vec3 roomSurface(vec3 color, vec3 site, vec3 n, float gloss, float grain) {
  float shadow = visibilityAt(site,n);
  float facing = max(0.,dot(n,keyDirection));
  vec3 result = color*(.961 + .074*keyStrength*facing);
  if (imageLighting > .5) {
    vec3 bounce = irradianceAt(n) * vec3(1.08,1.12,1.14);
    result *= mix(vec3(1.), clamp(bounce,.48,1.48), .21);
  }
  if (glossyReflections > .5 && gloss > 0.) {
    vec3 view = normalize(cameraPosition-site);
    float rough = clamp(.87-.65*gloss + .15*(grain-.5)*surfaceDetail,.12,.94);
    vec3 sheen = fresnelAt(vec3(.04),dot(view,n),rough);
    vec3 image = radianceAt(reflect(-view,n),rough*6.5);
    result += min(image,vec3(3.)) * sheen * gloss * (.075+.55*min(color,vec3(.55)));
  }
  return result * mix(.54,1.,shadow);
}
`
