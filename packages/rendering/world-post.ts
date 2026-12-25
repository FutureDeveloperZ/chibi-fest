import * as T from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import type { Profile } from '../progression'

// Three defines TONE_MAPPING only when drawing to the screen. Use the same
// shoulder in direct map draws and the final composite, keeping the baked
// interiors intact below 0.6. Working targets stay linear and uncompressed.
export const worldOutput = /* glsl */ `
  #ifdef TONE_MAPPING
  {
    vec3 radiance = max(gl_FragColor.rgb, vec3(0.));
    float peak = max(max(radiance.r, radiance.g), radiance.b);
    float shoulder = max(peak - .6, 0.);
    float mapped = min(peak, .6) + shoulder / (1. + 2.5 * shoulder);
    gl_FragColor.rgb = mix(radiance * (mapped / max(peak, .00001)),
                           vec3(mapped), .22 * smoothstep(.5, 3., shoulder));
  }
  #endif
  #include <colorspace_fragment>
`

function screen(uniforms: Record<string, T.IUniform>, fragment: string) {
  return new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    blending: T.NoBlending,
    vertexShader: 'varying vec2 vUv; void main(){vUv = uv; gl_Position = vec4(position.xy, 0., 1.);}',
    fragmentShader: 'varying vec2 vUv; uniform sampler2D source;\n' + fragment,
  })
}

// Quarter-resolution bright pass. Threshold each bilinear pair before the
// average so thin emissive strips survive against a dark background.
const extract = /* glsl */ `
  uniform vec2 pixel;
  vec3 bright(vec2 p) {
    vec3 c = texture2D(source, p).rgb;
    float peak = max(max(c.r, c.g), c.b);
    float energy = mix(dot(c, vec3(.2126, .7152, .0722)), peak, .65);
    return min(c, vec3(5.)) * smoothstep(.68, 1.32, energy);
  }
  void main() {
    vec2 d = pixel * vec2(1., -1.);
    gl_FragColor = vec4(.25 * (bright(vUv + pixel) + bright(vUv - pixel)
                              + bright(vUv + d) + bright(vUv - d)), 1.);
  }
`

const gaussian = /* glsl */ `
  uniform vec2 stepUv;
  vec3 pairAt(float offset) {
    return texture2D(source, vUv + stepUv * offset).rgb + texture2D(source, vUv - stepUv * offset).rgb;
  }
  void main() {
    vec3 c = texture2D(source, vUv).rgb * .227027;
    gl_FragColor = vec4(c + pairAt(1.384615) * .316216 + pairAt(3.230769) * .070270, 1.);
  }
`

const composite = /* glsl */ `
  uniform sampler2D depth, glow;
  uniform float blur, bloom;
  uniform vec2 pixel;
  uniform mat4 previousClip;
  void main() {
    vec4 color = texture2D(source, vUv);
    if (blur > 0.) {
      float z = texture2D(depth, vUv).r;
      vec4 old = previousClip * vec4(vec3(vUv, z) * 2. - 1., 1.);
      vec2 velocity = (old.xy / max(old.w, .001) * .5 + .5 - vUv) / pixel;
      // Hold detail near the reticle and limit even a fast pan to four
      // pixels on either side. No color history means no trails on cuts.
      float speed = length(velocity) * blur * mix(.35, 1., smoothstep(0., .3, length(vUv - .5)));
      if (speed > .35 && old.w > 0.) {
        vec2 d = normalize(velocity) * pixel * min(speed * .25, 2.);
        color = .4 * color
              + .2 * (texture2D(source, vUv + d) + texture2D(source, vUv - d))
              + .1 * (texture2D(source, vUv + 2. * d) + texture2D(source, vUv - 2. * d));
      }
    }
    if (bloom > 0.) color.rgb += texture2D(glow, vUv).rgb * bloom;
    gl_FragColor = color;
    ${worldOutput}
  }
`

// A multisampled canvas doesn't antialias offscreen draws. Check the actual
// HDR format once and avoid a second large MSAA surface on mobile/HiDPI.
function samples(r: T.WebGLRenderer, hdr: boolean) {
  if (!r.capabilities.samples || navigator.maxTouchPoints > 0) return 0
  const gl = r.getContext() as WebGL2RenderingContext
  const counts: Int32Array | null = gl.getInternalformatParameter(
    gl.RENDERBUFFER,
    hdr ? gl.RGBA16F : gl.SRGB8_ALPHA8,
    gl.SAMPLES,
  )
  return counts?.find((n) => n <= Math.min(4, r.capabilities.samples)) ?? 0
}

class WorldBuffers {
  private readonly world: T.WebGLRenderTarget
  private readonly glow: T.WebGLRenderTarget
  private readonly temp: T.WebGLRenderTarget
  private readonly quad: FullScreenQuad
  private readonly lights: T.ShaderMaterial
  private readonly soften: T.ShaderMaterial
  private readonly output: T.ShaderMaterial
  private readonly pixel = new T.Vector2()
  private readonly stepUv = new T.Vector2()
  private readonly previous = new T.Matrix4()
  private readonly previousClip = new T.Matrix4()
  private readonly position = new T.Vector3()
  private readonly rotation = new T.Quaternion()
  private readonly antialias: number
  private previousFov = NaN

  constructor(r: T.WebGLRenderer, size: T.Vector2) {
    const hdr =
      r.extensions.has('EXT_color_buffer_float') || r.extensions.has('EXT_color_buffer_half_float')
    const type = hdr ? T.HalfFloatType : T.UnsignedByteType
    this.antialias = samples(r, hdr)
    this.world = new T.WebGLRenderTarget(size.x, size.y, {
      type,
      colorSpace: hdr ? T.NoColorSpace : T.SRGBColorSpace,
      depthTexture: new T.DepthTexture(size.x, size.y, T.UnsignedIntType),
      storeMultisampledColorBuffer: false,
      storeMultisampledDepthBuffer: false,
    })
    this.glow = new T.WebGLRenderTarget(1, 1, { type, depthBuffer: false })
    this.temp = this.glow.clone()
    const source = { value: this.world.texture }
    const pixel = { value: this.pixel }
    this.lights = screen({ source, pixel }, extract)
    this.soften = screen({ source: { value: null }, stepUv: { value: this.stepUv } }, gaussian)
    this.output = screen(
      {
        source,
        pixel,
        depth: { value: this.world.depthTexture },
        previousClip: { value: this.previousClip },
        glow: { value: null },
        bloom: { value: 0 },
        blur: { value: 0 },
      },
      composite,
    )
    this.quad = new FullScreenQuad(this.output)
  }

  private draw(r: T.WebGLRenderer, material: T.ShaderMaterial, target: T.WebGLRenderTarget | null) {
    this.quad.material = material
    r.setRenderTarget(target)
    this.quad.render(r)
  }

  render(
    r: T.WebGLRenderer,
    scene: T.Scene,
    camera: T.PerspectiveCamera,
    size: T.Vector2,
    bloom: number,
    blur: number,
    dt: number,
  ) {
    const { x: w, y: h } = size
    const resized = this.world.width !== w || this.world.height !== h
    this.world.setSize(w, h)
    this.world.samples = w * h <= 2_500_000 ? this.antialias : 0
    this.pixel.set(1 / w, 1 / h)
    r.autoClear = true
    r.setRenderTarget(this.world)
    r.render(scene, camera)
    r.autoClear = false
    const u = this.output.uniforms
    if (bloom > 0) {
      const width = Math.ceil(w / 4),
        height = Math.ceil(h / 4)
      this.glow.setSize(width, height)
      this.temp.setSize(width, height)
      this.draw(r, this.lights, this.glow)
      this.stepUv.set(1 / width, 0)
      this.soften.uniforms.source.value = this.glow.texture
      this.draw(r, this.soften, this.temp)
      this.stepUv.set(0, 1 / height)
      this.soften.uniforms.source.value = this.temp.texture
      this.draw(r, this.soften, this.glow)
    } else if (u.bloom.value > 0) {
      this.glow.dispose()
      this.temp.dispose()
    }
    u.bloom.value = bloom
    u.glow.value = bloom > 0 ? this.glow.texture : null
    const continuous =
      Math.abs(this.previousFov - camera.fov) < 5 &&
      !resized &&
      dt > 0 &&
      dt < 0.12 &&
      this.position.distanceToSquared(camera.position) < 4 &&
      Math.abs(this.rotation.dot(camera.quaternion)) > 0.97
    u.blur.value = continuous ? blur / Math.max(60 * dt, 0.33) : 0
    if (blur > 0) {
      this.previousClip
        .copy(this.previous)
        .multiply(camera.matrixWorld)
        .multiply(camera.projectionMatrixInverse)
      this.previous.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      this.position.copy(camera.position)
      this.rotation.copy(camera.quaternion)
    }
    this.previousFov = blur > 0 ? camera.fov : NaN
    this.draw(r, this.output, null)
  }

  dispose() {
    this.world.dispose()
    this.temp.dispose()
    this.glow.dispose()
    this.lights.dispose()
    this.soften.dispose()
    this.output.dispose()
    this.quad.dispose()
  }
}

/** Render the match before the separate viewmodel pass. No offscreen targets for tone mapping alone. */
export class WorldPost {
  private buffers?: WorldBuffers
  private readonly size = new T.Vector2()
  private readonly reducedMotion =
    typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : undefined

  render(r: T.WebGLRenderer, scene: T.Scene, camera: T.PerspectiveCamera, prefs: Profile, dt: number) {
    if (r.getRenderTarget()) return r.render(scene, camera)
    const bloom = prefs.reducedFlashes ? 0 : prefs.bloom
    const blur = prefs.motion && !this.reducedMotion?.matches ? prefs.motionBlur : 0
    const tone = r.toneMapping,
      clear = r.autoClear
    try {
      r.toneMapping = prefs.toneMapping ? T.LinearToneMapping : T.NoToneMapping
      if (!bloom && !blur) {
        this.dispose()
        r.render(scene, camera)
        return
      }
      r.getDrawingBufferSize(this.size)
      if (this.size.x < 1 || this.size.y < 1) return
      this.buffers ??= new WorldBuffers(r, this.size)
      this.buffers.render(r, scene, camera, this.size, bloom, blur, dt)
    } finally {
      if (r.getRenderTarget()) r.setRenderTarget(null)
      r.autoClear = clear
      r.toneMapping = tone
    }
  }

  dispose() {
    this.buffers?.dispose()
    this.buffers = undefined
  }
}
