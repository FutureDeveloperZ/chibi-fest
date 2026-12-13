import '@fontsource/barlow/latin-600.css'
import '@fontsource/barlow/latin-800.css'
import '@fontsource/kanit/latin-900-italic.css'
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { roster } from '../../packages/characters'
import { rules, type Mode } from '../../packages/simulation/types'
import { qualities } from '../../packages/progression'
import { preview } from './scene'
import { inspectSave } from './save'
import { download, button, select, input } from './shared'

const pane = document.querySelector<HTMLElement>('#view')!
const canvas = document.querySelector<HTMLCanvasElement>('#live')!
const reference = document.querySelector<HTMLCanvasElement>('#reference')!
const compare = document.querySelector<HTMLElement>('#compare')!
const title = document.querySelector('#title')!
const metric = document.querySelector('#metric')!
const sim = document.querySelector('#sim')!
const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
renderer.shadowMap.type = T.PCFShadowMap
const camera = new T.PerspectiveCamera(34, 1, 0.02, 3000)
const controls = new OrbitControls(camera, canvas)
const studio = preview(camera)
const inspect = inspectSave()
const presets = qualities.slice(0, 5)
const modes = Object.keys(rules) as Mode[]
const mode = () => modes[select('mode').selectedIndex]
let page = 'actor',
  paused = false,
  scale = 1,
  filename = 'character'
function pause(value: boolean) {
  paused = value
  button('pause').textContent = paused ? 'Play' : 'Pause'
}
function resetCamera() {
  const isModel = page === 'actor'
  const distance = (isModel ? 4.15 : studio.extent() * 2.04) / Math.min(camera.aspect, 1)
  camera.position.set(0, isModel ? 1.05 : distance * 0.93, isModel ? distance : distance * 0.42)
  controls.target.set(0, isModel ? 1 : 0, 0)
  controls.maxDistance = distance * 3
  controls.minDistance = isModel ? 0.4 : 2
  controls.update()
}
function endComparison() {
  compare.hidden = true
  button('compareButton').textContent = 'Compare presets'
}
function resize() {
  if (page === 'save') return
  camera.aspect = pane.clientWidth / pane.clientHeight
  camera.updateProjectionMatrix()
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2) * scale)
  renderer.setSize(pane.clientWidth, pane.clientHeight, false)
}
function quality() {
  const n = select('quality').selectedIndex
  scale = [0.5, 0.68, 0.85, 1, 1.25][n]
  renderer.shadowMap.enabled = n >= 2
  document.querySelector('#labelB')!.textContent = 'B  ·  ' + presets[n]
  resize()
}
function wipe() {
  const x = input('wipe').value
  reference.style.clipPath = 'inset(0 ' + (100 - Number(x)) + '% 0 0)'
  document.querySelector<HTMLElement>('#divider')!.style.left = x + '%'
}
input('wipe').oninput = wipe
button('compareButton').onclick = () => {
  if (!compare.hidden) {
    endComparison()
    return
  }
  pause(true)
  renderer.render(studio.scene, camera)
  reference.width = canvas.width
  reference.height = canvas.height
  reference.getContext('2d')!.drawImage(canvas, 0, 0)
  document.querySelector('#labelA')!.textContent = 'A  ·  ' + select('quality').value
  select('quality').selectedIndex = select('quality').selectedIndex > 1 ? 0 : 4
  quality()
  compare.hidden = false
  wipe()
  button('compareButton').textContent = 'End comparison'
}
function rosterOptions(initial = false) {
  const query = input('query').value.toLowerCase().trim()
  const list = roster.filter((c) => (c.name + ' ' + c.id).toLowerCase().includes(query))
  const existing = select('character').value
  select('character').replaceChildren(...list.map((c) => new Option(c.name + ' · ' + c.id, c.id)))
  if (list.some((c) => c.id === existing)) select('character').value = existing
  else if (!initial) void showCharacter()
}
async function showCharacter() {
  const id = select('character').value
  const info = roster.find((c) => c.id === id)
  endComparison()
  button('thumbnail').disabled = true
  select('clip').disabled = select('material').disabled = true
  title.textContent = info ? 'Opening ' + info.name + '…' : 'No matches'
  if (!info) {
    studio.clear()
    return
  }
  try {
    const actor = await studio.character(id)
    if (!actor) return
    select('clip').replaceChildren(...actor.clips.map((name) => new Option(name)))
    select('clip').value = actor.clips.includes('talk_idle')
      ? 'talk_idle'
      : actor.clips.includes('idle')
        ? 'idle'
        : 'cover_idle'
    select('clip').onchange = () => {
      actor.play(select('clip').value)
      studio.update(0.2)
    }
    select('material').onchange = () => actor.material(select('material').value)
    actor.material(select('material').value)
    filename = id
    title.textContent = info.name + '  •  ' + actor.clips.length + ' clips'
    select('clip').disabled = select('material').disabled = button('thumbnail').disabled = false
  } catch (e) {
    if (id === select('character').value) title.textContent = String(e)
  }
}
function showMap() {
  endComparison()
  const map = select('map').selectedIndex
  filename = mode() + '-' + map
  title.textContent = rules[mode()].maps[map]
  studio.arena(mode(), map)
  studio.overlay.visible = input('collision').checked
  resetCamera()
  button('thumbnail').disabled = false
}
function chooseMode() {
  select('map').replaceChildren(...rules[mode()].maps.map((name) => new Option(name)))
  showMap()
}
function open(tab: string) {
  page = tab
  document.querySelector('aside')!.scrollTop = 0
  endComparison()
  for (const id of ['actor', 'world', 'save'])
    button(id).setAttribute('aria-pressed', String(tab === id))
  document.querySelector('main')!.hidden = page === 'save'
  document.querySelector('article')!.hidden = page !== 'save'
  document.querySelector<HTMLElement>('#model')!.hidden = page !== 'actor'
  document.querySelector<HTMLElement>('#level')!.hidden = page !== 'world'
  if (page === 'save') {
    studio.clear()
    inspect()
    return
  }
  resize()
  pause(false)
  if (page === 'actor') {
    resetCamera()
    void showCharacter()
  } else chooseMode()
}
for (const id of ['actor', 'world', 'save']) button(id).onclick = () => open(id)
button('pause').onclick = () => pause(!paused)
button('step').onclick = () => {
  pause(true)
  studio.update(1 / 60)
}
button('camera').onclick = resetCamera
button('restart').onclick = showMap
button('thumbnail').onclick = () => {
  const side = 1024
  // Use a square projection and retain the full vertical view for the saved image.
  const aspect = camera.aspect
  camera.aspect = 1
  camera.updateProjectionMatrix()
  renderer.setPixelRatio(1)
  renderer.setSize(side, side, false)
  renderer.render(studio.scene, camera)
  canvas.toBlob((blob) => {
    if (blob) download(blob, filename + '.png')
  })
  camera.aspect = aspect
  resize()
}
input('query').oninput = () => rosterOptions()
input('collision').onchange = () => {
  studio.overlay.visible = input('collision').checked
}
select('character').onchange = showCharacter
select('mode').replaceChildren(...modes.map((m) => new Option(rules[m].name, m)))
select('mode').onchange = chooseMode
select('map').onchange = showMap
select('quality').replaceChildren(...presets.map((p) => new Option(p)))
select('quality').selectedIndex = 3
select('quality').onchange = quality
window.addEventListener('resize', () => {
  endComparison()
  resize()
})
rosterOptions(true)
quality()
open('actor')
let last = 0,
  frames = 0,
  origin = 0
renderer.setAnimationLoop((now) => {
  if (document.hidden || page === 'save') return
  const dt = Math.min(0.1, (now - last) / 1000)
  last = now
  const summary = studio.update(paused ? 0 : dt * Number(select('speed').value))
  renderer.render(studio.scene, camera)
  frames++
  if (now - origin >= 500) {
    sim.textContent = summary
    const { render, memory } = renderer.info
    metric.textContent =
      Math.round((frames * 1000) / (now - origin)) +
      ' fps · ' +
      render.calls +
      ' calls · ' +
      render.triangles.toLocaleString() +
      ' tris · ' +
      memory.textures +
      ' textures'
    origin = now
    frames = 0
  }
})
