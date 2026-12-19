// Face framing for full-body artwork in source pixels (left, top, square side).
// Leave the original bust portraits and the underlying artwork untouched.
const crops: Record<string, [number, number, number]> = {
  c018_01: [12, 11, 92],
  c019_00: [100, 16, 60],
  c019_01: [103, 23, 60],
  c023_01: [89, 25, 77],
  c030_03: [12, 25, 112],
  c034_00: [76, 30, 102],
  c223_02: [86, 5, 80],
  c280_02: [99, 3, 73],
  c355_01: [77, 22, 101],
  c471_01: [102, 20, 65],
  c472_00: [50, 18, 76],
  c473_00: [94, 21, 61],
  c522_00: [87, 7, 86],
  c530_00: [89, 4, 91],
}

export function portraitStyle(id: string) {
  const crop = crops[id]
  if (!crop) return
  const [x, y, size] = crop
  return { objectViewBox: `xywh(${x}px ${y}px ${size}px ${size}px)` }
}
