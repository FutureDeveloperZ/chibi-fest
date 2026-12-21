/** Compare full frame intervals. Hysteresis prevents oscillation at the target. */
export class ResolutionBudget {
  scale = 1
  private seconds = 0
  private frames = 0
  reset() {
    this.scale = 1
    this.seconds = this.frames = 0
  }
  sample(seconds: number) {
    if (seconds <= 0 || seconds > 0.5) return false
    this.seconds += seconds
    this.frames++
    if (this.seconds < 1.8) return false
    const fps = this.frames / this.seconds
    this.frames = this.seconds = 0
    const previous = this.scale
    if (fps < 44) this.scale = Math.max(0.55, this.scale * (fps < 23 ? 0.72 : 0.9))
    if (fps > 57) this.scale = Math.min(1, this.scale + 0.05)
    return previous !== this.scale
  }
}
