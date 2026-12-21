import { type Box3, type Camera, Frustum, Matrix4, type Mesh, type Vector3 } from 'three'

// Axis-aligned solid rectangles extracted from the same Blender faces as the bake.
type Wall = [plane: number, left: number, right: number, top: number, bottom: number]
export type Walls = [across: Wall[], along: Wall[]]

// Project the entire box onto a wall from the eye. Both depth extremes
// must lie inside the same solid rectangle, otherwise keep the batch.
function blocked(
  walls: Wall[],
  eye: number,
  lateral: number,
  height: number,
  near: number,
  far: number,
  lo: number,
  hi: number,
  bottom: number,
  top: number,
) {
  for (const [plane, left, right, ceiling, floor] of walls) {
    if (!((eye < plane && near > plane) || (eye > plane && far < plane))) continue
    const a = (plane - eye) / (near - eye),
      b = (plane - eye) / (far - eye)
    if (
      lateral + (lo - lateral) * a > left &&
      lateral + (lo - lateral) * b > left &&
      lateral + (hi - lateral) * a < right &&
      lateral + (hi - lateral) * b < right &&
      height + (bottom - height) * a > floor &&
      height + (bottom - height) * b > floor &&
      height + (top - height) * a < ceiling &&
      height + (top - height) * b < ceiling
    )
      return true
  }
  return false
}

export function hiddenByWall(eye: Vector3, { min, max }: Box3, [across, along]: Walls) {
  return (
    blocked(across, eye.z, eye.x, eye.y, min.z, max.z, min.x, max.x, min.y, max.y) ||
    blocked(along, eye.x, eye.z, eye.y, min.x, max.x, min.z, max.z, min.y, max.y)
  )
}

export function theaterVisibility(walls: Walls) {
  const batches = new Map<Mesh, Box3>()
  const frustum = new Frustum(),
    matrix = new Matrix4()
  return {
    add(mesh: Mesh) {
      mesh.updateMatrix()
      mesh.geometry.computeBoundingBox()
      // The finish shader displaces hanging fabric by up to 43 mm.
      batches.set(
        mesh,
        mesh.geometry.boundingBox!.clone().applyMatrix4(mesh.matrix).expandByScalar(0.05),
      )
    },
    update(cam: Camera) {
      cam.updateMatrixWorld()
      frustum.setFromProjectionMatrix(
        matrix.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
      )
      for (const [mesh, box] of batches)
        mesh.visible = frustum.intersectsBox(box) && !hiddenByWall(cam.position, box, walls)
    },
    clear() {
      batches.clear()
    },
  }
}
