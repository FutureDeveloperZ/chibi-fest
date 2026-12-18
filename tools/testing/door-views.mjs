export async function doorViews(page, directory) {
  const views = await page.evaluate(() => window.doorViews())
  for (const [name, view] of views) {
    await page.evaluate((args) => window.draw(args), view)
    await page.screenshot({ path: directory + '/' + name + '.jpg', quality: 87 })
  }
}

export function viewsFor(stations) {
  return stations.flatMap((q, i) => {
    if (!q.chalkHeight) return []
    const n = q.normal
    return [
      [
        'wall-' + String(i).padStart(3, '0'),
        [q.x + 2.4 * n.x, q.z + 2.4 * n.z, Math.atan2(-n.x, n.z), -0.1, true, true, q.deck],
      ],
    ]
  })
}
