import * as T from 'three'
import type { Match } from '../simulation/types'

// A broken, warm-white chalk line. No opaque rectangle behind the drawing.
function drawing(kind: string, price: number) {
  const rifle = kind === 'AR'
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 224
  const c = canvas.getContext('2d')!
  const outline = rifle
    ? 'M37 65 L104 69 L126 59 L155 59 L160 47 L170 47 L170 58 L211 58 L216 52 L325 52 L325 58 L366 58 L371 43 L377 43 L380 66 L447 66 L451 62 L481 62 L481 77 L451 77 L447 73 L377 73 L377 88 L328 88 L317 94 L260 94 Q263 119 280 137 L247 145 Q230 126 227 97 L205 97 Q201 114 176 109 L163 139 L143 132 L157 94 L126 94 L113 85 L96 86 L45 113 L37 113 Z'
    : 'M64 67 L92 67 L145 79 L160 79 L160 58 L175 58 L175 47 L188 47 L188 57 L320 57 L324 46 L333 46 L333 57 L351 57 L351 65 L402 65 L406 60 L446 60 L446 76 L406 76 L402 72 L351 72 L351 91 L295 91 Q294 122 309 142 L282 149 Q265 125 266 91 L224 91 Q223 116 194 108 L185 140 L162 136 L173 93 L148 93 L74 118 L64 118 Z M77 80 L77 106 L133 88 Z'
  const details = rifle
    ? 'M125 63 L125 90 M177 67 H216 M231 68 H310 M233 104 L245 133 M340 66 H361 M186 96 Q182 101 189 105'
    : 'M173 69 H228 M256 68 H324 M242 62 V85 M201 92 Q197 99 204 102 M274 101 L281 129'
  const shotgun =
    'M34 83 L120 74 L151 58 H237 L242 65 H449 V56 H455 V65 H482 V75 H410 V83 H366 V99 H246 V91 H202 Q195 114 164 105 L147 98 L119 99 L47 140 Z M165 91 Q164 109 195 93 Z M258 83 H353 M266 87 V97 M280 87 V97 M294 87 V97 M308 87 V97 M322 87 V97 M336 87 V97'
  const path = new Path2D(kind === 'SG' ? shotgun : outline + ' ' + details)
  c.lineJoin = 'round'
  c.lineCap = 'round'
  c.shadowBlur = 5
  c.shadowColor = '#130f0b'
  c.strokeStyle = '#fff3d9'
  c.lineWidth = 4.5
  c.stroke(path)
  c.shadowBlur = 0
  c.translate(1.6, -1.5)
  c.lineWidth = 2
  c.setLineDash([8, 6, 15, 5, 3, 9])
  c.stroke(path)
  c.setLineDash([])
  c.textAlign = 'center'
  c.font = 'italic bold 38px serif'
  c.fillStyle = '#ffefcf'
  c.fillText(kind + '   ·   ' + price, 256, 199)
  c.globalCompositeOperation = 'destination-out'
  let seed = 29
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 9000; i++) c.fillRect(rand() * 512, rand() * 224, rand() * 3, rand() * 1.7)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}

// Static instances share a drawing per price. Field.dispose releases the scene tree.
export function paintAmmo(scene: T.Scene, s: Match) {
  const groups = new Map<string, Match['stations']>()
  for (const q of s.stations) {
    if (!q.chalkHeight) continue
    const key = q.kind + q.cost
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push(q)
  }
  for (const marks of groups.values()) {
    const mat = new T.MeshBasicMaterial({
      map: drawing(marks[0].kind, marks[0].cost),
      transparent: true,
      depthWrite: false,
    })
    const mesh = new T.InstancedMesh(new T.PlaneGeometry(1.65, 0.722), mat, marks.length)
    marks.forEach((q, i) => {
      const n = q.normal!
      const matrix = new T.Matrix4().makeRotationY(Math.atan2(n.x, n.z))
      if (q.chalkWidth) matrix.scale(new T.Vector3(q.chalkWidth / 1.65, q.chalkWidth / 1.65, 1))
      const back = q.chalkBack ?? (s.map === 2 ? 0.092 : 0.265)
      matrix.setPosition(q.x - back * n.x, q.deck! + q.chalkHeight!, q.z - back * n.z)
      mesh.setMatrixAt(i, matrix)
    })
    scene.add(mesh)
  }
}
