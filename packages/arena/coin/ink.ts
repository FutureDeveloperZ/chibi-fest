import * as T from 'three'

// Cut-out decals and small props. A seeded press keeps spills, scratches and
// ticket piles identical across clients, and avoids a separate draw per prop.
export enum Ink {
  Spill,
  Print,
  Split,
  Warning,
  Escape,
  Admit,
  Blanc,
  Noir,
  Felt,
  Reels,
  Ace,
  Queen,
  Screen = 12,
}
export function inkUV(id: Ink): [number, number, number, number] {
  const x = (id % 4) * 0.25,
    y = Math.floor(id / 4) * 0.25
  return [x + 0.002, y + 0.002, x + 0.248, y + 0.248]
}
export function ink(blanc: HTMLImageElement, noir: HTMLImageElement) {
  const sheet = document.createElement('canvas')
  sheet.width = sheet.height = 1024
  const c = sheet.getContext('2d')!
  let seed = 844
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  function at(id: Ink, draw: () => void) {
    c.save()
    c.translate((id % 4) * 256, Math.floor(id / 4) * 256)
    c.beginPath()
    c.rect(2, 2, 252, 252)
    c.clip()
    draw()
    c.restore()
  }
  function spot(x: number, y: number, w: number, h: number, r = 0) {
    c.beginPath()
    c.ellipse(x, y, w, h, r, 0, Math.PI * 2)
    c.fill()
  }
  function distress(amount: number) {
    c.save()
    c.globalCompositeOperation = 'destination-out'
    for (let j = 0; j < amount; j++) {
      c.globalAlpha = rand() * 0.72 + 0.23
      spot(rand() * 256, rand() * 256, 0.5 + rand() * 1.6, rand() * rand() * 8 + 0.3, rand() * 0.55)
    }
    c.restore()
  }
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  at(Ink.Spill, () => {
    for (let j = 0; j < 280; j++) {
      const a = rand() * 6.28,
        r = rand() ** 1.2,
        w = rand() ** 2 * (1 - r) ** 1.6 * 37 + rand() * 3
      c.fillStyle = j % 3 ? '#440d19' : '#621323'
      spot(127 + Math.cos(a) * 111 * r, 128 + Math.sin(a) * 101 * r, w, w * (0.45 + rand() * 0.6), a)
    }
    distress(770)
  })
  at(Ink.Print, () => {
    c.fillStyle = '#8d171c'
    spot(130, 124, 43, 47, -0.19)
    spot(159, 140, 23, 38, -0.49)
    for (const [x, y, w, h, r] of [
      [75, 58, 10, 37, -0.29],
      [107, 43, 11, 39, -0.15],
      [140, 45, 10, 37, 0.05],
      [169, 65, 9, 28, 0.18],
      [202, 108, 12, 38, 0.79],
    ]) {
      spot(x, y, w, h, r)
      for (let i = 0; i < 4; i++)
        spot(x + rand() * w, y + 65 + rand() * 19, 0.8 + rand() * 2, rand() * 66, -0.09)
    }
    for (let j = 0; j < 55; j++)
      spot(44 + rand() * 170, 37 + rand() * 179, 0.4 + rand() * 2.4, 0.5 + rand() * 3)
    for (const x of [103, 109, 144, 162]) spot(x, 169, rand() * 3 + 1, rand() * 55 + 15, -0.12)
    distress(2100)
  })
  at(Ink.Split, () => {
    for (let j = 0; j < 10; j++) {
      const a = rand() * 6.28
      let x = 114,
        z = 143
      for (let i = 0; i < 8; i++) {
        c.beginPath()
        c.moveTo(x, z)
        const r = a + rand() - 0.5
        x += Math.sin(r) * (rand() * 19 + 5)
        z += Math.cos(r) * (rand() * 19 + 5)
        c.lineTo(x, z)
        c.lineWidth = Math.max(0.4, 4 - i * 0.5)
        c.strokeStyle = '#20151c'
        c.stroke()
        if (rand() > 0.7) {
          c.beginPath()
          c.moveTo(x, z)
          c.lineTo(x + rand() * 31 - 15, z + rand() * 31 - 15)
          c.stroke()
        }
      }
    }
  })
  at(Ink.Warning, () => {
    c.fillStyle = '#d2c0a3'
    c.fillRect(0, 0, 256, 256)
    c.fillStyle = '#90151a'
    c.fillRect(10, 16, 236, 67)
    c.fillStyle = '#ffdfaf'
    c.font = '900 48px sans-serif'
    c.fillText('EVACUATE', 128, 51, 221)
    c.fillStyle = '#321413'
    c.font = 'bold 37px sans-serif'
    c.fillText('INFECTED', 128, 114, 211)
    c.font = 'bold 21px sans-serif'
    c.fillText('DO NOT ENTER', 128, 152)
    for (let i = 0; i < 6; i++) c.fillRect(24, 174 + i * 7, 205 - rand() * 54, 3)
    c.fillStyle = '#713222'
    c.font = 'bold 15px monospace'
    c.fillText('T E T R A   /   7 7 7', 128, 235)
    distress(700)
  })
  at(Ink.Escape, () => {
    c.fillStyle = '#dcb384'
    c.translate(125, 114)
    c.rotate(-0.09)
    c.font = 'italic 900 80px sans-serif'
    c.fillText('NO', 0, -39, 222)
    c.fillText('EXIT', 0, 33, 224)
    for (let i = 0; i < 14; i++) c.fillRect(rand() * 204 - 102, 44, 0.8 + rand() * 3, rand() * 63)
    c.resetTransform()
    c.translate(0, 256)
    distress(1250)
  })
  at(Ink.Admit, () => {
    c.fillStyle = '#e6c797'
    c.fillRect(0, 0, 256, 256)
    c.strokeStyle = '#6d2a23'
    c.lineWidth = 5
    c.strokeRect(16, 12, 224, 232)
    c.fillStyle = '#671626'
    c.font = 'bold 71px serif'
    c.fillText('COIN RUSH', 128, 80, 215)
    c.font = 'bold 46px monospace'
    c.fillText('ADMIT ONE', 128, 153, 208)
    for (let i = 0; i < 29; i++) c.fillRect(36 + i * 6.5, 187, 1 + rand() * 4, 32)
  })
  for (const [i, photo] of [blanc, noir].entries())
    at(i ? Ink.Noir : Ink.Blanc, () => {
      c.fillStyle = '#f1e0bf'
      c.fillRect(0, 0, 256, 256)
      c.fillStyle = i ? '#123233' : '#64152a'
      c.fillRect(10, 6, 236, 212)
      c.drawImage(photo, 10, 6, 236, 212)
      c.fillStyle = '#341423'
      c.font = 'italic bold 34px serif'
      c.fillText(i ? 'Noir' : 'Blanc', 128, 235)
    })
  at(Ink.Felt, () => {
    c.fillStyle = '#114936'
    spot(128, 128, 126, 126)
    c.strokeStyle = '#e9be76'
    c.fillStyle = '#f9d785'
    c.lineWidth = 2
    c.font = 'bold 21px serif'
    c.fillText('COIN RUSH', 128, 111)
    c.font = 'bold 19px serif'
    c.fillText('♦ 7 7 7 ♦', 128, 144)
    c.translate(128, 128)
    for (let i = 0; i < 8; i++) {
      c.rotate(Math.PI / 4)
      c.strokeRect(-14, -107, 28, 32)
      c.beginPath()
      c.arc(0, 0, 116, 0, Math.PI * 2)
      c.stroke()
    }
  })
  at(Ink.Reels, () => {
    c.fillStyle = '#f4deb4'
    c.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 3; i++) {
      c.fillStyle = '#861322'
      c.font = 'bold 141px serif'
      c.fillText('7', 44 + 84 * i, 130, 72)
      c.fillStyle = '#3c0f1e'
      c.fillRect(83 + i * 84, 0, 6, 256)
      c.fillStyle = '#d88735'
      for (const y of [22, 234]) spot(44 + i * 84, y, 17, 25)
    }
    c.fillStyle = '#ba3730'
    c.fillRect(0, 123, 256, 5)
  })
  for (const id of [Ink.Ace, Ink.Queen])
    at(id, () => {
      c.fillStyle = '#f6dcb6'
      c.fillRect(0, 0, 256, 256)
      c.fillStyle = id === Ink.Ace ? '#251f29' : '#9b1c2b'
      c.font = 'bold 65px serif'
      c.fillText(id === Ink.Ace ? 'A' : 'Q', 41, 42)
      c.font = '156px serif'
      c.fillText(id === Ink.Ace ? '♠' : '♥', 128, 141)
    })
  for (let i = 0; i < 4; i++)
    at(Ink.Screen + i, () => {
      const hue = ['#ff3962', '#b336ef', '#f68e2a', '#109aca'][i]
      const glow = c.createRadialGradient(126, 128, 8, 128, 128, 155)
      glow.addColorStop(0, hue)
      glow.addColorStop(0.8, '#160e30')
      glow.addColorStop(1, '#070616')
      c.fillStyle = glow
      c.fillRect(0, 0, 256, 256)
      c.save()
      c.translate(128, 128)
      c.globalAlpha = 0.25
      for (let j = 0; j < 20; j++) {
        c.rotate(Math.PI / 10)
        c.fillStyle = hue
        c.beginPath()
        c.moveTo(0, 0)
        c.lineTo(4, 204)
        c.lineTo(23, 204)
        c.fill()
      }
      c.restore()
      c.fillStyle = '#ffde8f'
      c.font = '900 19px monospace'
      c.fillText('♦ C O I N  R U S H ♦', 128, 25)
      c.fillStyle = '#fff0b8'
      c.font = 'italic 900 58px sans-serif'
      c.shadowBlur = 8
      c.shadowColor = '#33001c'
      c.fillText(['JACK', 'START', '★ 777 ★', 'HIGH'][i], 126, 92, 239)
      c.fillText(['POT', 'GAME', 'BONUS', 'SCORE'][i], 126, 155, 233)
      c.fillStyle = '#f8d7ff'
      c.font = '900 22px monospace'
      c.fillText(i % 2 ? 'INSERT COIN' : 'CREDIT  00', 128, 213)
      c.fillStyle = '#e88f34'
      for (let j = 0; j < 16; j++) c.fillRect(11 + j * 15, 237, 9, 4)
    })
  const t = new T.CanvasTexture(sheet)
  t.flipY = false
  t.anisotropy = 2
  return t
}
