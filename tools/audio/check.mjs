// Route real simulation events through the client mixer on an offline Web Audio clock.
// The exported preview is the first 21 seconds. The tail tests pause, overlap and mute.

import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const out = process.env.UI_OUTPUT || 'artifacts/ui'
mkdirSync(out, { recursive: true })
const app = await createServer({
  server: { host: '127.0.0.1', port: 5298, hmr: false },
  logLevel: 'error',
})
await app.listen()
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().includes('unavailable')) errors.push(m.text())
  })
  await page.route('**/audio-test', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<link rel="icon" href="data:,">' }),
  )
  await page.goto(app.resolvedUrls.local[0] + 'audio-test')
  const result = await page.evaluate(async () => {
    const { Sound } = await import('/packages/audio/index.ts')
    const { createMatch } = await import('/packages/simulation/index.ts')
    const { pickups } = await import('/packages/simulation/objectives.ts')
    const { waves } = await import('/packages/simulation/zombies.ts')
    const { defaults } = await import('/packages/progression/index.ts')
    const { default: cues } = await import('/packages/audio/clips/cues.json')
    const rate = 32000
    const ctx = new OfflineAudioContext(2, rate * 33, rate)
    const resume = ctx.resume.bind(ctx)
    ctx.resume = async () => {}
    window.AudioContext = () => ctx
    const starts = []
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (when, offset, duration) {
      if (!this.loop) starts.push({ voice: this.buffer.numberOfChannels === 1, when, offset, duration })
      return start.call(this, when, offset, duration)
    }
    const decode = ctx.decodeAudioData.bind(ctx)
    let decoded = 0
    ctx.decodeAudioData = async (bytes) => {
      const buffer = await decode(bytes)
      decoded++
      return buffer
    }
    const sound = new Sound(defaults)
    sound.unlock()
    sound.track = 'zombies'
    const match = (characters, map) =>
      createMatch({ mode: 'zombies', map, humans: characters.length, characters })
    const a = match(['c010_00', 'c011_00', 'c012_00', 'c013_00'], 1)
    const b = match(['c022_00', 'c020_00'], 2)
    for (let i = 0; decoded < 10 && i < 300; i++) await new Promise((resolve) => setTimeout(resolve, 30))
    if (decoded !== 10) throw Error('Expected both banks, gunfire and score, decoded ' + decoded)
    function drop(s, who, kinds) {
      const p = s.players[who]
      // A teammate beyond the ordinary positional sound range.
      p.x = 22
      s.pickups = kinds.map((kind) => ({ kind, x: p.x, z: p.z, cd: 0 }))
      pickups(s)
    }
    function play(s) {
      for (const e of s.events) sound.event(s, e, 0)
      s.events = []
    }
    const timeline = [
      [
        0.4,
        () => {
          a.time = 0
          waves(a)
          play(a)
        },
      ],
      [
        3.2,
        () => {
          drop(a, 1, ['ammo'])
          play(a)
        },
      ],
      [
        5.45,
        () => {
          drop(a, 2, ['double'])
          play(a)
        },
      ],
      [
        7.9,
        () => {
          drop(a, 3, ['purge'])
          play(a)
        },
      ],
      [
        10.6,
        () => {
          drop(b, 1, ['repair'])
          play(b)
        },
      ],
      [
        13.2,
        () => {
          b.phase = 'live'
          b.pending = 0
          waves(b)
          play(b)
        },
      ],
      [
        16.4,
        () => {
          Object.assign(a, { round: 5, phase: 'break', time: 0 })
          waves(a)
          play(a)
        },
      ],
      [
        21,
        () => {
          sound.prefs = { ...defaults, music: 0 }
          drop(a, 1, ['ammo', 'double', 'purge', 'repair'])
          play(a)
        },
      ],
      [
        21.72,
        () => {
          sound.paused = true
          drop(a, 1, ['ammo'])
          play(a)
        },
      ],
      [
        24,
        () => {
          sound.paused = false
          sound.prefs = { ...defaults, music: 0, voice: 0 }
          drop(a, 1, ['ammo'])
          play(a)
        },
      ],
      [
        26,
        () => {
          sound.prefs = { ...defaults, music: 0, sfx: 0 }
          drop(a, 2, ['double'])
          play(a)
        },
      ],
      [
        29,
        () => {
          sound.prefs = { ...defaults, volume: 0 }
          drop(a, 2, ['double'])
          play(a)
        },
      ],
      [
        31,
        () => {
          sound.track = 'Play'
        },
      ],
    ]
    const pauses = timeline.map(([at]) => ctx.suspend(at))
    const render = ctx.startRendering()
    for (const [i, [, act]] of timeline.entries()) {
      await pauses[i]
      act()
      await new Promise((resolve) => setTimeout(resolve, 0))
      await resume()
    }
    const data = await render
    const left = data.getChannelData(0),
      right = data.getChannelData(1)
    const rms = (lo, hi) =>
      Math.sqrt(
        left.slice(rate * lo, rate * hi).reduce((s, v) => s + v * v, 0) / Math.round((hi - lo) * rate),
      )
    let peak = 0
    const audio = new Int16Array(rate * 21 * 2)
    for (let i = 0; i < audio.length / 2; i++) {
      peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]))
      audio[2 * i] = Math.round(32767 * left[i])
      audio[2 * i + 1] = Math.round(32767 * right[i])
    }
    let bytes = ''
    const arr = new Uint8Array(audio.buffer)
    for (let i = 0; i < arr.length; i += 16384)
      bytes += String.fromCharCode(...arr.subarray(i, i + 16384))
    const expected = [
      cues.announcer.first,
      cues.announcer.ammo,
      cues.announcer.double,
      cues.announcer.purge,
      cues.announcer.repair,
      cues.announcer.clear,
      cues.announcer.alert,
    ]
    const voices = starts.filter((c) => c.voice && c.when < 21)
    const overlap = starts
      .filter((c) => c.voice)
      .some((c, i, list) => i > 0 && c.when < list[i - 1].when + list[i - 1].duration && c.when < 21.7)
    return {
      audio: btoa(bytes),
      peak,
      expected,
      voices,
      overlap,
      starts,
      paused: rms(22, 23.9),
      muted: rms(29.5, 30.9),
      fx: rms(24, 24.5),
      speech: rms(26.6, 27.2),
    }
  })
  const { audio, expected, voices, overlap, starts, ...stats } = result
  console.log(stats, starts.length, 'scheduled cues')
  assert.deepEqual(errors, [])
  assert.deepEqual(
    voices.map((v) => [v.offset, v.duration]),
    expected,
  )
  assert.equal(overlap, false)
  assert.equal(starts.filter((s) => !s.voice && s.when >= 21 && s.when < 22).length, 4)
  assert.deepEqual(
    starts.filter((s) => s.when >= 24).map((s) => s.voice),
    [false, true],
  )
  assert(stats.peak < 0.98 && stats.peak > 0.14)
  assert(stats.paused < 0.0001 && stats.muted < 0.0001 && stats.fx > 0.01 && stats.speech > 0.015)
  execFileSync(
    'ffmpeg',
    [
      '-loglevel',
      'error',
      '-y',
      '-f',
      's16le',
      '-ac',
      '2',
      '-ar',
      '32000',
      '-i',
      '-',
      '-af',
      'afade=t=in:d=0.16,afade=t=out:st=20.2:d=0.8',
      '-b:a',
      '160k',
      out + '/zombies-radio.mp3',
    ],
    { input: Buffer.from(audio, 'base64') },
  )
  console.log(
    'Shared announcer, shared pickups, wave changes, rapid pickups, pause and volume buses passed',
  )
} finally {
  await browser.close()
  await app.close()
}
