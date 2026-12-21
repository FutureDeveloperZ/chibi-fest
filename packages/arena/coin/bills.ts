import * as T from 'three'

// All ten designs share a single sampler. Keep the supplied transparent
// portraits at their natural aspect ratio, with the type outside their faces.
export function bills([sisters, logo, host, portraits]: HTMLImageElement[], quality: number) {
  const sheet = document.createElement('canvas')
  const scale = quality === 1 ? 0.5 : 1
  sheet.width = sheet.height = 2048 * scale
  const c = sheet.getContext('2d')!
  c.scale(scale, scale)
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.imageSmoothingQuality = 'high'
  const gold = '#ffdb8e'
  function type(text: string, y: number, size: number, width: number, color = gold, face = 'serif') {
    c.fillStyle = color
    c.font = 'bold ' + size + 'px ' + face
    c.fillText(text, 0, y, width)
  }
  function rule(x: number, y: number, width: number, height: number, color = gold) {
    c.fillStyle = color
    c.fillRect(x, y, width, height)
  }
  function diamond(x: number, y: number, r: number, color = gold) {
    c.save()
    c.translate(x, y)
    c.rotate(Math.PI / 4)
    rule(-r, -r, r * 2, r * 2, color)
    c.restore()
  }
  function rays(x: number, y: number, r: number, n: number) {
    c.save()
    c.translate(x, y)
    c.strokeStyle = gold
    for (let i = 0; i < n; i++) {
      c.rotate((2 * Math.PI) / n)
      c.globalAlpha = i % 4 === 0 ? 0.82 : 0.32
      c.lineWidth = i % 4 === 0 ? 5 : 2
      c.beginPath()
      c.moveTo(0, 0)
      c.lineTo(0, r)
      c.stroke()
      if (i % 4 === 0) diamond(0, r * 0.72, 9)
    }
    c.globalAlpha = 0.65
    for (const a of [0.63, 0.66, 0.82, 1]) {
      c.beginPath()
      c.arc(0, 0, r * a, 0, Math.PI * 2)
      c.stroke()
    }
    c.restore()
  }
  const hues = [
    ['#bc3947', '#430d25'],
    ['#078078', '#061e2a'],
    ['#a63481', '#280d32'],
    ['#7a3767', '#140829'],
  ]
  for (let i = 0; i < 4; i++) {
    c.save()
    c.translate(256 + 512 * i, 0)
    c.beginPath()
    c.rect(-256, 0, 512, 1024)
    c.clip()
    const g = c.createRadialGradient(0, 420, 75, 0, 420, 605)
    g.addColorStop(0, hues[i][0])
    g.addColorStop(0.78, hues[i][1])
    g.addColorStop(1, '#110818')
    c.fillStyle = g
    c.fillRect(-256, 0, 512, 1024)
    rays(0, 432, 350, 64)
    if (i === 2) {
      c.drawImage(host, -248, 97, 496, (496 * host.height) / host.width)
    } else if (i === 3) {
      c.shadowColor = '#ff9737'
      c.shadowBlur = 26
      diamond(0, 430, 160, '#270e29')
      c.drawImage(logo, -164, 252, 328, 328)
      c.shadowBlur = 0
      type('S Q U A D', 770, 44, 358)
    } else {
      const w = sisters.width / 2
      c.drawImage(sisters, w * i + 1, 0, w - 2, sisters.height, -256, 0, 512, 1024)
    }
    for (const top of [false, true]) {
      const shade = c.createLinearGradient(0, top ? 0 : 1010, 0, top ? 164 : 704)
      shade.addColorStop(0, '#120716')
      shade.addColorStop(0.38, hues[i][1])
      shade.addColorStop(1, hues[i][1] + '00')
      c.fillStyle = shade
      c.fillRect(-256, top ? 0 : 704, 512, top ? 164 : 320)
    }
    for (const margin of [12, 22]) {
      c.lineWidth = margin === 12 ? 5 : 2
      c.strokeStyle = gold
      c.strokeRect(-256 + margin, margin, 512 - margin * 2, 1024 - margin * 2)
    }
    for (const a of [-1, 1]) {
      for (const y of [53, 971]) diamond(a * 210, y, 8)
      rule(a === 1 ? 57 : -204, 89, 147, 2)
      diamond(a * 193, 907, 6)
    }
    c.drawImage(logo, -56, 23, 112, 112)
    type(i === 3 ? 'T E T R A   L I N E' : 'C O I N   R U S H', 945, 28, 350, '#ffcf8c', 'sans-serif')
    type(['BLANC', 'NOIR', 'MUSTANG', '777'][i], 853, i === 3 ? 137 : 95, 427, '#fff0bc')
    c.restore()
  }
  for (let i = 0; i < 4; i++) {
    const w = portraits.width / 2,
      h = portraits.height / 2
    c.drawImage(
      portraits,
      w * (i % 2) + 2,
      Math.floor(i / 2) * h + 2,
      w - 4,
      h - 4,
      512 * i,
      1024,
      512,
      682,
    )
  }
  // The two lower panels are the proscenium and the squad's enamel crest.
  c.save()
  c.translate(768, 1877)
  const red = c.createLinearGradient(0, -165, 0, 165)
  red.addColorStop(0, '#310c21')
  red.addColorStop(0.5, '#73192e')
  red.addColorStop(1, '#250820')
  c.fillStyle = red
  c.fillRect(-768, -171, 1536, 342)
  const bevel = c.createLinearGradient(0, -119, 0, 113)
  for (const [y, col] of [
    [0, '#ffcc68'],
    [0.32, '#fff2bc'],
    [0.58, '#ffe29b'],
    [0.6, '#db8735'],
    [0.89, '#ffc968'],
    [1, '#fffac7'],
  ] as const)
    bevel.addColorStop(y, col)
  c.font = 'bold 228px "DejaVu Serif",serif'
  c.fillStyle = '#270718'
  c.fillText('COIN RUSH', 3, 16, 1302)
  c.strokeStyle = '#fff2b8'
  c.lineWidth = 3
  c.strokeText('COIN RUSH', 0, 5, 1302)
  c.fillStyle = bevel
  c.fillText('COIN RUSH', 0, 5, 1302)
  for (const a of [-1, 1]) {
    rule(-736, a * 148, 1472, 5)
    rule(-716, a * 136, 1432, 2)
    diamond(a * 700, 0, 22)
    diamond(a * 700, 0, 15, '#59162d')
    for (const d of [-1, 1]) rule(a * 700, d === 1 ? 43 : -111, 3, 68)
  }
  c.restore()
  rule(1536, 1706, 512, 342, '#270a20')
  c.drawImage(logo, 1622, 1688, 340, 340)
  const t = new T.CanvasTexture(sheet)
  t.flipY = false
  t.anisotropy = quality === 1 ? 1 : 4
  return t
}

export function billUV(id: number): [number, number, number, number] {
  if (id === 8) return [0.002, 0.835, 0.748, 0.997]
  if (id === 9) return [0.752, 0.835, 0.998, 0.997]
  const x = (id % 4) * 0.25
  return [x + 0.002, id < 4 ? 0.002 : 0.502, x + 0.248, id < 4 ? 0.498 : 0.831]
}
