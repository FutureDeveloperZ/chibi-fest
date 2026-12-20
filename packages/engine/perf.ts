import type { WebGLRenderer } from 'three'
import { buildId, readBuildVersion } from '../assets/version'

declare const __BUILD_COMMIT__: string

const buckets = ['frame', 'sim', 'events', 'net', 'draw', 'ui', 'gpu', 'idle'] as const
type Bucket = (typeof buckets)[number]
type Timed = Exclude<Bucket, 'frame' | 'gpu' | 'idle'>
export type FrameSample = Record<Exclude<Bucket, 'gpu'>, number> & {
  gpu?: number
  at: number
  steps: number
  calls: number
  triangles: number
}
type TimerExtension = { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number }

const format = (n?: number) => (n === undefined ? 'n/a' : n.toFixed(2))
export function summarize(samples: FrameSample[], key: Bucket | 'steps' | 'calls' | 'triangles') {
  const values = samples.flatMap((s) => (s[key] === undefined ? [] : [s[key]])).sort((a, b) => a - b)
  if (!values.length) return {}
  const percentile = (p: number) => values[Math.ceil(p * values.length) - 1]
  return {
    mean: values.reduce((sum, n) => sum + n, 0) / values.length,
    p50: percentile(0.5),
    p95: percentile(0.95),
    p99: percentile(0.99),
    worst: values.at(-1),
  }
}

export class Perf {
  private gl: WebGL2RenderingContext
  private timer: TimerExtension | null = null
  private free: WebGLQuery[] = []
  private pending = new Map<WebGLQuery, FrameSample>()
  private active?: WebGLQuery
  private originalAutoReset: boolean
  private history: FrameSample[] = []
  private current?: FrameSample
  private last?: number
  private refresh = 0
  private gpuName = 'n/a'
  private commit = __BUILD_COMMIT__
  private overlay = document.createElement('div')
  private layout = document.createElement('style')
  private metrics = document.createElement('div')
  private counters = document.createElement('div')
  private output = document.createElement('pre')
  private copy = document.createElement('button')
  private result?: string
  onSample?: (sample: FrameSample) => void

  constructor(private renderer: WebGLRenderer) {
    this.gl = renderer.getContext() as WebGL2RenderingContext
    if (buildId && this.commit === 'unknown') {
      void readBuildVersion(AbortSignal.timeout?.(5000))
        .then((info) => {
          if (info?.version === buildId && info.commit) this.commit = info.commit
        })
        .catch(() => {})
    }
    this.originalAutoReset = renderer.info.autoReset
    renderer.info.autoReset = false
    this.restoreContext()
    renderer.domElement.addEventListener('webglcontextlost', this.loseContext)
    renderer.domElement.addEventListener('webglcontextrestored', this.restoreContext)
    document.addEventListener('visibilitychange', this.reset)
    this.overlay.id = 'perf-overlay'
    this.layout.textContent = `
      #perf-overlay {
        position: fixed; bottom: max(5px, env(safe-area-inset-bottom)); left: 5px;
        width: max-content; max-width: calc(100vw - 10px); box-sizing: border-box;
        z-index: 10000; pointer-events: none; background: #111e; color: white;
        padding: 4px 7px; border-radius: 5px; font: 10px/1.3 monospace; overflow-wrap: anywhere;
      }
      @media (pointer: coarse) {
        #perf-overlay {
          top: max(3px, env(safe-area-inset-top)); bottom: auto; left: 48%;
          transform: translateX(-50%); max-width: 56vw; font-size: 9px; text-align: center;
        }
        #perf-overlay[data-result] { left: 50%; max-width: 94vw; }
      }
      @media (pointer: coarse) and (orientation: landscape) and (max-width: 660px) {
        #perf-overlay:not([data-result]) {
          max-width: min(56vw, max(90px, calc(100vw - 310px))); font-size: 8px; line-height: 1.1;
        }
        #perf-overlay:not([data-result]) > button { position: absolute; right: calc(100% + 4px); top: 0; }
      }
    `
    document.head.append(this.layout)
    this.copy.style.cssText =
      'pointer-events:auto;font:inherit;width:max-content;white-space:nowrap;padding:3px 8px;margin-top:1px'
    this.copy.type = 'button'
    this.copy.textContent = 'COPY'
    this.copy.onclick = () => void this.copyReport()
    this.output.style.cssText =
      'margin:3px 0;white-space:pre-wrap;overflow-wrap:anywhere;text-align:left'
    this.output.hidden = true
    this.overlay.append(this.metrics, this.counters, this.output, this.copy)
    document.body.append(this.overlay)
    window.perf = { report: this.report }
  }

  private async copyReport() {
    const report = this.report()
    try {
      await navigator.clipboard.writeText(report)
      this.copy.textContent = 'COPIED'
    } catch {
      this.output.textContent = report
      this.output.hidden = false
      const selection = window.getSelection()
      const range = document.createRange()
      range.selectNodeContents(this.output)
      selection?.removeAllRanges()
      selection?.addRange(range)
      this.copy.textContent = document.execCommand('copy') ? 'COPIED' : 'REPORT SELECTED'
      if (this.copy.textContent === 'COPIED' && !this.result) this.output.hidden = true
    }
  }

  private releaseQueries() {
    if (this.active) this.gl.endQuery(this.timer!.TIME_ELAPSED_EXT)
    for (const query of this.free) this.gl.deleteQuery(query)
    for (const query of this.pending.keys()) this.gl.deleteQuery(query)
    if (this.active) this.gl.deleteQuery(this.active)
    this.active = undefined
    this.free = []
    this.pending.clear()
  }

  private loseContext = () => {
    this.releaseQueries()
    this.timer = null
    this.reset()
  }

  private restoreContext = () => {
    this.timer = this.gl.getExtension('EXT_disjoint_timer_query_webgl2')
    if (this.timer) {
      for (let i = 0; i < 4; i++) {
        const query = this.gl.createQuery()
        if (query) this.free.push(query)
      }
    }
    const debug = this.gl.getExtension('WEBGL_debug_renderer_info')
    this.gpuName = debug ? this.gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : 'n/a'
  }

  reset = () => {
    this.current = undefined
    this.history.length = 0
    this.last = undefined
    this.refresh = 0
    if (!this.result) {
      this.metrics.textContent = 'Waiting for gameplay'
      this.counters.textContent = ''
    }
  }

  private poll() {
    if (!this.timer || !this.pending.size) return
    const completed = Array.from(this.pending.keys()).filter((query) =>
      this.gl.getQueryParameter(query, this.gl.QUERY_RESULT_AVAILABLE),
    )
    const disjoint = this.gl.getParameter(this.timer.GPU_DISJOINT_EXT)
    for (const [query, sample] of this.pending) {
      if (!completed.includes(query)) {
        if (disjoint) this.gl.deleteQuery(query)
        else continue
        const replacement = this.gl.createQuery()
        if (replacement) this.free.push(replacement)
      } else {
        if (!disjoint) sample.gpu = this.gl.getQueryParameter(query, this.gl.QUERY_RESULT) / 1e6
        this.free.push(query)
      }
      this.pending.delete(query)
    }
  }

  beginFrame() {
    const now = performance.now()
    this.poll()
    const previous = this.current
    const interval = this.last === undefined ? 0 : now - this.last
    if (interval > 500) this.reset()
    if (previous && interval > 0 && interval <= 500) {
      previous.frame = interval
      previous.idle = Math.max(
        0,
        interval - previous.sim - previous.events - previous.net - previous.draw - previous.ui,
      )
      previous.at = now
      this.history.push(previous)
      this.onSample?.(previous)
    }
    while (this.history.length && this.history[0].at < now - 10_000) this.history.shift()
    this.last = now
    this.current = undefined
    this.renderer.info.reset()
  }

  beginMatch() {
    this.current = {
      at: 0,
      frame: 0,
      sim: 0,
      events: 0,
      net: 0,
      draw: 0,
      ui: 0,
      idle: 0,
      steps: 0,
      calls: 0,
      triangles: 0,
    }
  }

  start() {
    return this.current ? performance.now() : undefined
  }

  end(bucket: Timed, since?: number, steps = 0) {
    if (!this.current || since === undefined) return
    this.current[bucket] += performance.now() - since
    if (bucket === 'sim') {
      this.current.sim -= this.current.events
      this.current.steps = steps
    }
  }

  beginDraw() {
    if (!this.current || !this.timer) return
    this.active = this.free.pop()
    if (this.active) this.gl.beginQuery(this.timer.TIME_ELAPSED_EXT, this.active)
  }

  endGpu() {
    if (this.active) {
      this.gl.endQuery(this.timer!.TIME_ELAPSED_EXT)
      if (this.current) this.pending.set(this.active, this.current)
      else this.gl.deleteQuery(this.active)
      this.active = undefined
    }
  }

  endDraw(drawn: boolean) {
    if (!drawn) this.current = undefined
    if (!this.current) return
    const { calls, triangles } = this.renderer.info.render
    Object.assign(this.current, { calls, triangles })
  }

  render(resolution: number, adaptive: number) {
    if (this.result || this.last === undefined || this.last < this.refresh) return
    this.refresh = this.last + 500
    const samples = this.history.filter((s) => s.at >= this.last! - 2000)
    if (!samples.length) {
      this.metrics.textContent = 'Waiting for gameplay'
      this.counters.textContent = ''
      return
    }
    const mean = (key: Bucket | 'steps' | 'calls' | 'triangles') => summarize(samples, key).mean
    this.metrics.textContent = [
      `${format(1000 / mean('frame')!)} FPS`,
      ...buckets.map((k) => `${k} ${format(mean(k))}`),
    ].join(' · ')
    const { memory, programs } = this.renderer.info
    const canvas = this.renderer.domElement
    const heap = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory
    this.counters.textContent = [
      `worst ${format(summarize(samples, 'frame').worst)} ms`,
      `${format(mean('steps'))} steps/frame`,
      `${Math.round(mean('calls')!)} calls`,
      `${Math.round(mean('triangles')!)} tris`,
      `${memory.textures} tex`,
      `${memory.geometries} geo`,
      `${programs?.length ?? 0} prog`,
      `DPR×res×adaptive ${format(Math.min(devicePixelRatio, 2))} × ${format(resolution)} × ${format(adaptive)}`,
      `canvas ${canvas.width}×${canvas.height}`,
      `heap ${heap ? (heap.usedJSHeapSize / 1048576).toFixed(1) + ' MiB' : 'n/a'}`,
      this.gpuName.length > 43 ? this.gpuName.slice(0, 42) + '…' : this.gpuName,
    ].join(' · ')
  }

  deviceHeader() {
    return [
      navigator.userAgent,
      `Cores ${navigator.hardwareConcurrency ?? 'n/a'} | Device memory ${(navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 'n/a'} GiB | Screen ${screen.width}×${screen.height} | DPR ${devicePixelRatio}`,
      `Canvas ${this.renderer.domElement.width}×${this.renderer.domElement.height} | GPU ${this.gpuName} | Commit ${this.commit} | Build ${buildId || 'dev'}`,
    ].join('\n')
  }

  report = () => {
    if (this.result) return this.result
    const samples = this.history.filter((s) => s.at >= performance.now() - 10_000)
    return [
      this.deviceHeader(),
      `Last 10 s · ${samples.length} gameplay frames · milliseconds`,
      'bucket | p50 | p95 | worst',
      ...buckets.map((key) => {
        const { p50, p95, worst } = summarize(samples, key)
        return `${key} | ${format(p50)} | ${format(p95)} | ${format(worst)}`
      }),
    ].join('\n')
  }

  progress(message: string) {
    this.output.textContent = message
    this.output.hidden = false
  }

  finish(message: string) {
    this.result = message
    this.overlay.dataset.result = ''
    this.metrics.textContent = ''
    this.counters.textContent = ''
    Object.assign(this.output.style, { maxHeight: '66dvh', overflow: 'auto', pointerEvents: 'auto' })
    this.progress(message)
    console.log(message)
  }

  dispose() {
    this.releaseQueries()
    this.renderer.info.autoReset = this.originalAutoReset
    this.renderer.domElement.removeEventListener('webglcontextlost', this.loseContext)
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.restoreContext)
    document.removeEventListener('visibilitychange', this.reset)
    this.overlay.remove()
    this.layout.remove()
    delete window.perf
  }
}

declare global {
  interface Window {
    perf?: { report(): string }
  }
}
