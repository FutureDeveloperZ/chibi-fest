import { WebGLRenderer } from 'three'

export function startGraphics(canvas: HTMLCanvasElement) {
  const options: WebGLContextAttributes = {
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  }
  const acceleratedOptions: WebGLContextAttributes = { ...options, failIfMajorPerformanceCaveat: true }
  let context: WebGL2RenderingContext | null = null
  try {
    const accelerated = canvas.getContext('webgl2', acceleratedOptions)
    context = accelerated ?? canvas.getContext('webgl2', options)
    if (!context) return
    return {
      renderer: new WebGLRenderer({ canvas, context, ...options }),
      limited: !accelerated,
    }
  } catch (error) {
    context?.getExtension('WEBGL_lose_context')?.loseContext()
    console.error('Unable to start WebGL 2', error)
  }
}
