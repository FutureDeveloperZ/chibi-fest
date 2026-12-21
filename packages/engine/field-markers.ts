import * as T from 'three'
import { isKino } from '../simulation/kino'
import type { Match, Player } from '../simulation/types'

function marker(name: string, color: string) {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 64
  const g = c.getContext('2d')!
  g.fillStyle = '#0b1638ee'
  g.beginPath()
  g.roundRect(1, 1, 254, 62, 16)
  g.fill()
  g.font = 'bold 37px sans-serif'
  g.textAlign = 'center'
  g.fillStyle = color
  g.fillText(name, 128, 45, 238)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  const m = new T.Sprite(new T.SpriteMaterial({ map, depthWrite: false }))
  m.scale.set(2.15, 0.54, 1)
  return m
}

function ring(size: number, color: number) {
  const m = new T.Mesh(
    new T.RingGeometry(size - 0.06, size, 48),
    new T.MeshBasicMaterial({ color, side: T.DoubleSide }),
  )
  m.rotation.x = -Math.PI / 2
  return m
}

/** Manages teammate/contrast rings, health bars and downed teammate badges. */
export class FieldMarkers {
  private marks = new Map<number, T.Group>()
  private downedMarks = new Map<number, T.Sprite>()

  constructor(private scene: T.Scene) {}

  updateDowned(p: Player, showDowned: boolean) {
    let downed = this.downedMarks.get(p.id)
    if (showDowned && !downed) {
      downed = marker('DOWNED', '#ff9a88')
      downed.material.sizeAttenuation = false
      downed.scale.set(0.19, 0.0475, 1)
      this.downedMarks.set(p.id, downed)
      this.scene.add(downed)
    }
    if (downed) {
      downed.visible = showDowned
      if (showDowned) downed.position.set(p.x, p.deck + 0.98, p.z)
    }
  }

  updateActorMark(
    s: Match,
    p: Player,
    me: Player,
    slot: number,
    show: boolean,
    fp: boolean,
    contrast: boolean,
    cam: T.Camera,
  ) {
    const ally = p.team === me.team
    const color = p.id === slot ? 0xffff7a : ally ? 0x52f6ff : contrast ? 0xff922b : 0xff4078
    let g = this.marks.get(p.id)
    if (!g) {
      g = new T.Group()
      const tag = ring(0.67, color)
      const bar = new T.Mesh(new T.PlaneGeometry(1.34, 0.094), new T.MeshBasicMaterial({ color }))
      bar.position.y = 1.84
      bar.rotation.x = -0.94
      g.add(tag, bar)
      this.marks.set(p.id, g)
      this.scene.add(g)
    }
    g.visible = show && p.hp > 0 && !p.downed && (!fp || p !== me) && (ally || contrast)
    g.children[0].visible = p.breach < 0
    g.children[1].visible = (!s.lift && !isKino(s)) || p.breach < 0
    if (show && p.hp > 0) {
      g.position.set(p.x, p.deck + p.jumpHeight + 0.05, p.z)
      g.children[1].quaternion.copy(cam.quaternion)
      g.children[1].scale.x = Math.min(1, p.hp / 100)
    }
  }

  dispose() {
    this.downedMarks.clear()
    this.marks.clear()
  }
}
