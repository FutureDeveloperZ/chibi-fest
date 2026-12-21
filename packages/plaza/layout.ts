/** Share screen fractions between the 3D pedestals and the interactive squad labels. */
export function lineup(width: number, height: number, party: boolean, members: number) {
  const aspect = width / Math.max(1, height)
  const tall = aspect <= 1
  const compact = aspect < 1.5 || height <= 540 || width < 1000
  const full = members >= 3
  // In landscape the party panel shares the stage. Leave room for its inner edge
  // even when the minimum panel width is in effect.
  const panel =
    width <= 740 ? 0.48 : height <= 580 ? Math.max(300 / width, 0.38) : Math.max(338 / width, 0.3)
  const space = party && !tall ? 0.96 - Math.min(0.48, panel) : 1
  const focus = party && !tall ? space * (full ? 0.38 : 0.5) : tall && full ? 0.39 : 0.5
  let distance = compact ? 5.85 : 5.21
  if (tall) distance = party ? 12.9 : Math.max(height < 670 ? 9.55 : 7.9, (full ? 4.7 : 4.1) / aspect)
  else if (full) distance = Math.max(distance, (party ? 4.55 / space : 8.2) / aspect)
  const feet =
    party && tall ? (height < 730 ? 0.352 : 0.405) : tall ? (height < 670 ? 0.561 : 0.642) : 0.866
  const center = distance * (feet - 0.5) * 0.608
  const cameraX = (0.5 - focus) * distance * aspect * 0.596
  const spread = tall
    ? full
      ? [0.12, 0.647, 0.88]
      : [0.15, 0.85]
    : party
      ? (full ? [0.13, 0.645, 0.875] : [0.18, 0.82]).map((x) => x * space)
      : compact
        ? full
          ? [0.365, 0.656, 0.818]
          : [0.363, 0.698]
        : [0.325, 0.675, 0.829]
  const positions = spread.map((fraction, i) => {
    const z = i === 2 ? -2.15 : -1.24
    const scale = tall ? (full ? 0.46 : 0.62) : compact ? (full ? 0.59 : 0.66) : i === 2 ? 0.77 : 0.8
    return { fraction, z, scale, x: cameraX + (fraction - 0.5) * (distance - z) * aspect * 0.596 }
  })
  return { positions, distance, center, focus, x: cameraX }
}
export type Lineup = ReturnType<typeof lineup>
