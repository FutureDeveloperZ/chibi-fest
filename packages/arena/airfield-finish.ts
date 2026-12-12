import * as T from 'three'
import type { Match } from '../simulation/types'

/** The hangar roof blocks direct sun. Bake soft floor contacts even without shadow maps. */
export function contacts(s: Match) {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 640
  const g = c.getContext('2d')!
  g.fillStyle = '#fff'
  g.fillRect(0, 0, c.width, c.height)
  g.scale(c.width / s.width, c.height / s.depth)
  g.translate(s.width / 2, s.depth / 2)
  g.fillStyle = '#000'
  g.shadowColor = 'black'
  for (const { x, z, w, d } of s.cover) {
    if (s.stations.some((q) => q.kind === 'door' && q.x === x && q.z === z)) continue
    g.globalAlpha = 0.53
    g.shadowBlur = 22
    g.fillRect(x - w / 2, z - d / 2, w, d)
    g.globalAlpha = 0.47
    g.shadowBlur = 5
    g.fillRect(x - w / 2, z - d / 2, w, d)
  }
  const texture = new T.CanvasTexture(c)
  texture.flipY = false
  return texture
}

/** Project tileable finishes in metres onto the Blender export. Color textures are sRGB. */
export function finish(
  node: T.Mesh,
  m: T.MeshStandardMaterial,
  cement: T.Texture,
  grain: T.Texture,
  normal: T.Texture | null,
  ao: T.Texture,
) {
  const floor = m.name === 'Tarmac'
  const { position: p, normal: n } = node.geometry.attributes
  const uv = new Float32Array(p.count * 2)
  for (let i = 0; i < p.count; i++) {
    const up = Math.abs(n.getY(i)) > 0.65
    uv[i * 2] = (up || Math.abs(n.getZ(i)) > 0.65 ? p.getX(i) : p.getZ(i)) * 0.294
    uv[i * 2 + 1] = (up ? p.getZ(i) : p.getY(i)) * 0.294
  }
  node.geometry.setAttribute('uv', new T.BufferAttribute(uv, 2))
  m.map = floor ? grain : cement
  m.normalMap = normal
  m.normalScale.setScalar(floor ? 0.38 : 0.12)
  m.onBeforeCompile = (shader) => {
    shader.uniforms.grit = { value: grain }
    shader.uniforms.contactAtlas = { value: ao }
    shader.vertexShader =
      'varying vec3 site;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      site=position;
    `,
      )
    shader.fragmentShader =
      'varying vec3 site; uniform sampler2D grit,contactAtlas;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        floor
          ? `
      vec3 stone=texture2D(map,vMapUv).rgb;
      float contact=texture2D(contactAtlas,site.xz/vec2(60.,44.)+.5).r;
      diffuseColor.rgb*=clamp(stone*6.7+.19,.26,1.6)*contact;
    `
          : `
      float dirt=texture2D(grit,vMapUv*1.63).r;
      float seam=texture2D(map,vMapUv).r;
      float streak=texture2D(grit,vMapUv*vec2(1.2,.11)).r;
      float ground=.31+.69*smoothstep(0.,.64,site.y<-.24?site.y+5.:site.y);
      float patina=.27+.45*smoothstep(.054,.104,seam)+.25*smoothstep(.03,.15,dirt);
      patina*=.75+.31*smoothstep(.02,.11,streak);
      diffuseColor.rgb*=ground*patina;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.22,.12,.066),.45*smoothstep(.31,.56,dirt));
    `,
      )
    if (!floor)
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      float shelter=1.-smoothstep(-5.,-2.,site.x);
      outgoingLight*=mix(vec3(.79,.87,1.),vec3(.61,.54,.66),shelter);
      outgoingLight*=1.-.44*smoothstep(4.1,6.4,site.y)*shelter*(1.-step(7.4,site.y));
      #include <opaque_fragment>
    `,
      )
  }
  m.customProgramCacheKey = () => (floor ? 'apron' : 'weathering')
}
