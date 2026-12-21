import * as T from 'three'
import { festival } from './festival'
import type { Lineup } from './layout'
import { operations } from './operations'
import { stage } from './stage'
import { waterfront } from './waterfront'

/** Adds the festival pier without changing caller-owned camera, fog or lighting. Time is in seconds. */
export function createPlaza(scene: T.Scene) {
  const plaza = new T.Group()
  plaza.name = 'Lantern Pier'
  scene.add(plaza)
  let seed = 752
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const time = { value: 0 }
  const pier = new T.Group()
  const { room, texture } = operations(time)
  plaza.add(pier, room)
  const panorama = waterfront(pier, time)
  const arrange = stage(plaza, time)
  const animate = festival(pier, random)
  animate(0)
  return {
    configure(layout: Lineup, command: boolean, showSquad: boolean) {
      pier.visible = !command
      room.visible = command
      arrange(layout, command, showSquad)
    },
    update(t: number) {
      time.value = t
      if (pier.visible) animate(t)
    },
    dispose() {
      scene.remove(plaza)
      plaza.traverse((obj) => {
        if (obj instanceof T.Mesh) {
          obj.geometry.dispose()
          obj.material.map?.dispose()
          obj.material.dispose()
          if (obj instanceof T.InstancedMesh) obj.dispose()
        }
      })
      panorama.dispose()
      texture.dispose()
    },
  }
}
