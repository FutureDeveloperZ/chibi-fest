import * as T from 'three'

/** Preserve geometry in the shadow pass. Only suppress color and depth for the local eye. */
export function shadowOnly(root: T.Object3D, camera: T.Camera) {
  const original = new Map<T.Mesh, T.Material | T.Material[]>()
  const copies: T.Material[] = []
  root.traverse((node) => {
    if (!(node instanceof T.Mesh)) return
    original.set(node, node.material)
    const mats = [node.material].flat().map((m) => m.clone())
    copies.push(...mats)
    node.material = Array.isArray(node.material) ? mats : mats[0]
    node.onBeforeRender = (_r, _s, eye) => {
      mats.forEach((m) => {
        m.colorWrite = m.depthWrite = eye !== camera
      })
    }
  })
  return () => {
    original.forEach((mat, node) => {
      node.material = mat
      node.onBeforeRender = () => {}
    })
    copies.forEach((m) => m.dispose())
  }
}
