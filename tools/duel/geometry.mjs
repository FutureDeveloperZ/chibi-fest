import { Triangle, Vector3 } from 'three'

// Clip two coplanar triangles to their common polygon (shared edges have no area).
function commonArea(first, second) {
  const side = (p, a, b) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])
  let poly = first
  const sign = Math.sign(side(second[2], second[0], second[1]))
  for (let j = 0; j < 3; j++) {
    const a = second[j],
      b = second[(j + 1) % 3]
    const output = []
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i],
        q = poly[(i + 1) % poly.length]
      const u = sign * side(p, a, b),
        v = sign * side(q, a, b)
      if (u >= 0) output.push(p)
      if (u < 0 !== v < 0) {
        const t = u / (u - v)
        output.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])])
      }
    }
    poly = output
    if (poly.length < 3) return 0
  }
  let area = 0
  for (let i = 2; i < poly.length; i++) area += Math.abs(side(poly[i], poly[0], poly[i - 1]))
  return area * 0.5
}

export function coincidentFaces(meshes) {
  const planes = new Map()
  const normal = new Vector3()
  const triangle = new Triangle()
  for (const mesh of meshes) {
    const {
      attributes: { position, color },
      index,
    } = mesh.geometry
    const points = Array.from({ length: position.count }, (_, i) =>
      new Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld),
    )
    for (let i = 0; i < index.count; i += 3) {
      const p = points[index.getX(i)],
        q = points[index.getX(i + 1)],
        r = points[index.getX(i + 2)]
      triangle.set(p, q, r)
      triangle.getNormal(normal)
      if (triangle.getArea() < 0.00001) continue
      const axis = [Math.abs(normal.x), Math.abs(normal.y), Math.abs(normal.z)]
      const drop = axis.indexOf(Math.max(...axis))
      const key = [...normal.toArray(), normal.dot(p)].map((n) => Math.round(n * 1e5)).join(',')
      const plane = planes.get(key) ?? []
      const vertices = [p, q, r].map((v) => v.toArray().filter((_, d) => d !== drop))
      plane.push({
        vertices,
        center: triangle.getMidpoint(new Vector3()).toArray(),
        tile: Math.round(color.getW(index.getX(i)) * 255),
        min: Math.min(...vertices.map((p) => p[0])),
        max: Math.max(...vertices.map((p) => p[0])),
        name: mesh.name,
      })
      planes.set(key, plane)
    }
  }
  const intersections = []
  for (const triangles of planes.values()) {
    triangles.sort((a, b) => a.min - b.min)
    for (let i = 0; i < triangles.length; i++) {
      const a = triangles[i]
      for (let j = i + 1; j < triangles.length && triangles[j].min < a.max; j++) {
        const b = triangles[j]
        const area = commonArea(a.vertices, b.vertices)
        if (area > 0.00001) intersections.push({ area, a, b })
      }
    }
  }
  return intersections.sort((a, b) => b.area - a.area)
}
