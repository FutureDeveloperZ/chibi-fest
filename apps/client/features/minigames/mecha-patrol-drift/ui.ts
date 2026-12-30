import {
  buy,
  claim,
  claimable,
  MISSIONS,
  nextCost,
  persist,
  type RunResult,
  resetUpgrades,
  save,
  spentTotal,
} from '../../../../../packages/progression/minigames'
import {
  rankFor,
  SLEIGHS,
  type SleighId,
  STORM,
  UPGRADES,
} from '../../../../../packages/simulation/minigames/mecha-patrol-drift'
import { asset } from './assets'
import type { Sound } from './audio'

const img = (path: string, cls = '', alt = '') =>
  `<img src="${asset(path)}" class="${cls}" alt="${alt}" draggable="false">`
const ui = (name: string, cls = '', alt = '') => img(`ui/${name}.png`, cls, alt)
const num = (n: number) => Math.floor(n).toLocaleString('en-US')
const back = '<button class="mpd-exit" data-a="exit">Back to Chibi Fest</button>'
const star = ui('icn_star', 'mpd-star')
const art = (i: number) => `album/${String(i + 1).padStart(2, '0')}.webp`

const SCENES: { title: string; quote: string }[] = [
  { title: 'Rosanna, worn out', quote: '“That was only the warm-up.”' },
  { title: 'Rosanna, satisfied', quote: '“That should be plenty, right?”' },
  { title: 'Queen of the night sky', quote: '“Merry Christmas. Nobody drives like me.”' },
  { title: 'Quiry, buried in gifts', quote: '“The, the presents got me…”' },
  { title: 'Quiry, applauded', quote: '“See that? A perfect patrol!”' },
  { title: 'Right on schedule', quote: '“Delivery confirmed. Please hold still.”' },
  { title: 'Bready, comfort eating', quote: '“Bread first. Then I try again.”' },
  { title: 'Bready, snack intake', quote: '“Everything in range is mine!”' },
  { title: 'Present unboxed', quote: '“Surprise. Did you bring something tasty?”' },
]
const GUIDE: [string, string][] = [
  [
    'Mecha Patrol Drift',
    'An endless snowy road is ahead. Drift through every corner, pick an arm where the road splits, travel as far as you can and aim for a new high score.',
  ],
  [
    'Drift controls',
    'The sleigh drives by itself toward the upper left. Hold the screen, mouse button or SPACE to drift to the upper right. Release to drift back.',
  ],
  [
    'Pick a sleigh',
    'Mecha Drift corners tightly but uses more fuel. Mecha Magnet pulls in items for fewer points each. Mecha Patrol saves fuel and earns extra points.',
  ],
  [
    'Items',
    'Coins give points and cans refill your fuel. Gifts fill the Fever gauge. Filling it starts Fever at once: a rainbow road packed with coins.',
  ],
  [
    'Upgrades',
    'Spend Star Gears from missions and runs on upgrades. Reset returns every Star Gear you spent.',
  ],
  [
    'Road conditions',
    'Normal road is steady. Ice makes the sleigh slip. Snow slows it down. A snowstorm hides everything but a small circle around you. Leaving the road or running out of fuel ends the run.',
  ],
]

export interface UiActions {
  start: (sleigh: SleighId) => void
  retry: () => void
  home: () => void
  exit: () => void
  reload: () => void
  resume: () => void
  pause: () => void
  preview: (canvas: HTMLCanvasElement | null, sleigh?: SleighId) => void
}

export class Ui {
  private readonly root: HTMLElement
  private readonly screen: HTMLElement
  private readonly layer: HTMLElement
  private readonly refs: Record<string, HTMLElement> = {}
  private popup: { close: () => void; back: HTMLElement | null } | null = null
  private lastScore = -1
  scale = 1
  height = 1920

  constructor(
    private readonly column: HTMLElement,
    private readonly sound: Sound,
    private readonly act: UiActions,
    signal: AbortSignal,
  ) {
    this.root = document.createElement('div')
    this.root.className = 'mpd-ui'
    this.root.innerHTML =
      '<div class="mpd-screen"></div><div class="mpd-layer"></div><div class="mpd-fade mpd-on"></div>'
    column.append(this.root)
    this.screen = this.root.querySelector('.mpd-screen')!
    this.layer = this.root.querySelector('.mpd-layer')!
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Escape' && this.popup) {
          e.preventDefault()
          this.popup.close()
        }
        if (e.key === 'Tab' && this.popup) this.trap(e)
      },
      { signal },
    )
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.column.parentElement!
    this.scale = Math.min(w / 1080, h / 1920)
    this.height = h / this.scale
    this.column.style.width = `${Math.min(w, 1080 * this.scale)}px`
    this.root.style.height = `${this.height}px`
    this.root.style.transform = `scale(${this.scale})`
  }

  loading(ratio: number) {
    if (!this.refs.load?.isConnected) {
      this.screen.innerHTML = `<div class="mpd-loading">${back}${ui('main_title', 'mpd-logo', 'Mecha Patrol Drift')}<div class="mpd-bar"><i></i></div><p>Loading</p></div>`
      this.refs.load = this.screen.querySelector('i')!
      this.bindExit(this.screen)
      this.fade(false)
    }
    this.refs.load.style.width = `${ratio * 100}%`
  }
  failed() {
    this.screen.innerHTML = `<div class="mpd-loading">${back}<p>Mecha Patrol Drift could not load. Check your connection and try again.</p><button class="mpd-btn" data-a="reload">Try Again</button></div>`
    this.bindExit(this.screen)
    this.on(this.screen, '[data-a=reload]', () => this.act.reload())
    this.fade(false)
  }
  private bindExit(root: ParentNode) {
    this.on(root, '[data-a=exit]', () => this.act.exit(), null)
  }
  fade(on: boolean) {
    this.root.querySelector('.mpd-fade')!.classList.toggle('mpd-on', on)
  }

  private on(
    root: ParentNode,
    selector: string,
    fn: (el: HTMLElement) => void,
    sfx: string | null = 'ui_btn',
  ) {
    root.querySelectorAll<HTMLElement>(selector).forEach((el) =>
      el.addEventListener('click', () => {
        if (sfx) this.sound.sfx(sfx)
        fn(el)
      }),
    )
  }

  private trap(e: KeyboardEvent) {
    const items = [...this.layer.querySelectorAll<HTMLElement>('button:not(:disabled), input')]
    if (!items.length) return
    const i = items.indexOf(document.activeElement as HTMLElement)
    e.preventDefault()
    items[(i + (e.shiftKey ? -1 : 1) + items.length) % items.length].focus()
  }

  // Title ------------------------------------------------------------------
  title() {
    this.closePopup()
    this.vision(null)
    this.screen.innerHTML = `<section class="mpd-title">
      ${back}
      ${ui('main_title', 'mpd-logo', 'Mecha Patrol Drift')}
      <div class="mpd-best"><span>High score</span>${star}<b>${num(save.best)}</b></div>
      <button class="mpd-round mpd-guide" data-a="guide" aria-label="How to play">${ui('btn_guide')}</button>
      <button class="mpd-side mpd-mission" data-a="mission">${ui('btn_mission')}<span>Missions</span>${claimable().length ? '<em class="mpd-dot"></em>' : ''}</button>
      <button class="mpd-side mpd-album" data-a="album">${ui('btn_album')}<span>Album</span></button>
      <button class="mpd-start" data-a="start" aria-label="Start">${ui('btn_start')}${ui('deco_snow_01', 'mpd-s1')}${ui('deco_snow_02', 'mpd-s2')}</button>
      <button class="mpd-upgrade" data-a="upgrade"><span>Upgrade</span><b>${star}${num(save.gears)}</b></button>
    </section>`
    this.bindExit(this.screen)
    this.on(this.screen, '[data-a=guide]', () => this.guide())
    this.on(this.screen, '[data-a=mission]', () => this.missions())
    this.on(this.screen, '[data-a=album]', () => this.album())
    this.on(this.screen, '[data-a=upgrade]', () => this.upgrades())
    this.on(this.screen, '[data-a=start]', () => this.select(), 'ui_enter1_btn')
  }

  // Popups -----------------------------------------------------------------
  private closePopup() {
    if (!this.popup) return
    const back = this.popup.back
    this.popup = null
    this.layer.innerHTML = ''
    this.act.preview(null)
    if (back?.isConnected) back.focus({ preventScroll: true })
  }

  private frame(o: {
    title: string
    desc?: string
    body: string
    foot?: string
    cls?: string
    x?: boolean
    onClose?: () => void
  }) {
    const back = this.popup?.back ?? (document.activeElement as HTMLElement | null)
    this.layer.innerHTML = `<div class="mpd-dim"></div><div class="mpd-popup ${o.cls ?? ''}" role="dialog" aria-modal="true" aria-label="${o.title}">
      <div class="mpd-paper"><h2><span>${o.title}</span></h2>${o.desc ? `<p class="mpd-desc">${o.desc}</p>` : ''}<div class="mpd-body">${o.body}</div></div>
      <div class="mpd-foot">${o.foot ?? ''}</div>${o.x === false ? '' : `<button class="mpd-x" aria-label="Close">${ui('btn_x')}</button>`}</div>`
    const close = () => {
      this.closePopup()
      o.onClose?.()
    }
    this.popup = { close, back }
    this.on(this.layer, '.mpd-x, .mpd-close', close, 'ui_x_btn')
    ;(
      this.layer.querySelector<HTMLElement>('.mpd-foot .mpd-btn.mpd-main') ??
      this.layer.querySelector<HTMLElement>('.mpd-x')
    )?.focus({ preventScroll: true })
    return this.layer.querySelector<HTMLElement>('.mpd-popup')!
  }

  select() {
    let i = Math.max(
      0,
      SLEIGHS.findIndex((s) => s.id === save.sleigh),
    )
    const stat = (label: string, v: number) =>
      `<li><span>${label}</span><i>${[1, 2, 3, 4, 5].map((n) => `<b class="${n <= v ? 'mpd-on' : ''}"></b>`).join('')}</i></li>`
    const stats: Record<SleighId, [number, number, number]> = {
      drift: [5, 2, 2],
      magnet: [3, 3, 5],
      patrol: [3, 5, 2],
    }
    const p = this.frame({
      title: 'Select Sleigh',
      desc: 'Choose the sleigh you want to use.',
      cls: 'mpd-select',
      body: `<div class="mpd-turn"><canvas></canvas><button class="mpd-arrow mpd-left" aria-label="Previous sleigh">${ui('btn_arrow')}</button><button class="mpd-arrow mpd-right" aria-label="Next sleigh">${ui('btn_arrow')}</button></div>
        <div class="mpd-plate"></div><div class="mpd-nav">${SLEIGHS.map(() => '<i></i>').join('')}</div><div class="mpd-card"></div>`,
      foot: '<button class="mpd-btn mpd-main mpd-cyan" data-a="go">Start Game</button>',
    })
    const canvas = p.querySelector('canvas')!
    const show = () => {
      const s = SLEIGHS[i],
        [turn, fuel, reach] = stats[s.id]
      p.querySelector('.mpd-plate')!.textContent = s.name
      p.querySelectorAll('.mpd-nav i').forEach((n, k) => n.classList.toggle('mpd-on', k === i))
      p.querySelector('.mpd-card')!.innerHTML =
        `<h3>${s.rider}’s sleigh</h3><p>${s.ability}</p><ul>${stat('Cornering', turn)}${stat('Fuel economy', fuel)}${stat('Item reach', reach)}</ul>`
      this.act.preview(canvas, s.id)
    }
    const step = (d: number) => {
      i = (i + d + SLEIGHS.length) % SLEIGHS.length
      show()
    }
    this.on(p, '.mpd-left', () => step(-1), 'ui_select_btn')
    this.on(p, '.mpd-right', () => step(1), 'ui_select_btn')
    p.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') step(-1)
      if (e.key === 'ArrowRight') step(1)
    })
    this.on(
      p,
      '[data-a=go]',
      () => {
        save.sleigh = SLEIGHS[i].id
        persist()
        this.closePopup()
        this.act.start(save.sleigh)
      },
      'ui_enter2_btn',
    )
    show()
  }

  upgrades() {
    let top = 0
    const draw = (raised?: string) => {
      const rows = UPGRADES.map((u) => {
        const lv = save.levels[u.id],
          cost = nextCost(u.id),
          poor = cost !== null && cost > save.gears
        return `<article class="mpd-slot ${raised === u.id ? 'mpd-raised' : ''}"><div class="mpd-icon">${img(`icons/${u.id}.png`)}</div>
          <div class="mpd-info"><header><b>LV. ${lv}/${u.max}</b><strong>${u.name}</strong></header><p>${u.now(lv)}</p></div>
          <button class="mpd-buy" data-id="${u.id}" ${cost === null || poor ? 'disabled' : ''}>${cost === null ? '<span>MAX</span>' : `<span>Upgrade</span><b class="${poor ? 'mpd-poor' : ''}">${star}${cost}</b>`}</button>
          <footer>${cost === null ? 'Fully upgraded.' : u.next}</footer></article>`
      }).join('')
      const p = this.frame({
        title: 'Upgrade',
        desc: 'You can upgrade the sleigh.',
        cls: 'mpd-upgrades',
        body: `<div class="mpd-wallet"><b>${star}${num(save.gears)}</b></div><div class="mpd-scroll">${rows}</div>`,
        foot: `<button class="mpd-btn mpd-navy mpd-close">Close</button><button class="mpd-btn mpd-cyan" data-a="reset" ${spentTotal() ? '' : 'disabled'}>Reset</button>`,
        onClose: () => this.title(),
      })
      const scroll = p.querySelector('.mpd-scroll')!
      scroll.scrollTop = top
      this.on(
        p,
        '.mpd-buy',
        (b) => {
          top = scroll.scrollTop
          if (buy(b.dataset.id as never)) {
            this.sound.sfx('ui_upgrade_btn')
            draw(b.dataset.id)
            this.layer
              .querySelector<HTMLElement>(`.mpd-buy[data-id=${b.dataset.id}]`)
              ?.focus({ preventScroll: true })
          }
        },
        null,
      )
      this.on(p, '[data-a=reset]', () => {
        top = scroll.scrollTop
        resetUpgrades()
        draw()
      })
    }
    draw()
  }

  missions() {
    let top = 0
    const draw = () => {
      const order = (m: (typeof MISSIONS)[number]) =>
        save.claimed.includes(m.id) ? 2 : m.now(save) >= m.goal ? 0 : 1
      const rows = [...MISSIONS]
        .sort((a, b) => order(a) - order(b))
        .map((m) => {
          const have = Math.min(m.goal, m.now(save)),
            done = save.claimed.includes(m.id),
            ready = !done && have >= m.goal
          return `<article class="mpd-slot mpd-mission ${done ? 'mpd-done' : ''}"><div class="mpd-icon mpd-gear">${star}<b>${m.gears}</b></div>
          <div class="mpd-info"><strong>${m.text}</strong><div class="mpd-progress"><i style="width:${(have / m.goal) * 100}%"></i><span>${num(have)} / ${num(m.goal)}</span></div></div>
          ${done ? ui('txt_clear', 'mpd-clear', 'Clear') : `<button class="mpd-buy" data-id="${m.id}" ${ready ? '' : 'disabled'}><span>${ready ? 'Claim' : 'In progress'}</span></button>`}</article>`
        })
        .join('')
      const p = this.frame({
        title: 'Mission',
        desc: 'Complete missions to earn Star Gears.',
        cls: 'mpd-missions',
        body: `<div class="mpd-scroll">${rows}</div>`,
        foot: `<button class="mpd-btn mpd-navy mpd-close">Close</button><button class="mpd-btn mpd-cyan" data-a="all" ${claimable().length ? '' : 'disabled'}>Claim All</button>`,
        onClose: () => this.title(),
      })
      const scroll = p.querySelector('.mpd-scroll')!
      scroll.scrollTop = top
      this.on(
        p,
        '.mpd-buy',
        (b) => {
          top = scroll.scrollTop
          if (claim(b.dataset.id!)) {
            this.sound.sfx('ui_upgrade_btn')
            draw()
          }
        },
        null,
      )
      this.on(
        p,
        '[data-a=all]',
        () => {
          claimable().forEach((m) => claim(m.id))
          this.sound.sfx('ui_upgrade_btn')
          draw()
        },
        null,
      )
    }
    draw()
  }

  album() {
    const has = (i: number) => save.showAll || save.album.includes(i)
    const riders = ['Rosanna · Mecha Drift', 'Quiry · Mecha Patrol', 'Bready · Mecha Magnet'],
      need = ['any score', 'B rank', 'S rank']
    const p = this.frame({
      title: 'Album',
      desc: 'Finish runs with each sleigh to collect its scenes.',
      cls: 'mpd-album-popup',
      body: `<div class="mpd-photos">${SCENES.map(
        (
          s,
          i,
        ) => `${i % 3 ? '' : `<h3>${riders[i / 3]}</h3>`}<button class="mpd-photo" data-i="${i}" ${has(i) ? '' : 'disabled'} aria-label="${has(i) ? s.title : `Locked. Reach ${need[i % 3]}.`}">
        ${ui('deco_pin', 'mpd-pin')}${has(i) ? img(art(i), 'mpd-pic') : `<span class="mpd-locked">${ui('icn_lock_album')}<small>${need[i % 3]}</small></span>`}</button>`,
      ).join('')}</div>`,
      foot: `<button class="mpd-btn mpd-navy mpd-close">Close</button><button class="mpd-btn mpd-cyan" data-a="all" aria-pressed="${save.showAll}">${save.showAll ? 'Earned Only' : 'Unlock All'}</button>`,
    })
    this.on(p, '.mpd-photo', (b) => this.viewer(Number(b.dataset.i), has), 'ui_photo_popup')
    this.on(p, '[data-a=all]', () => {
      save.showAll = !save.showAll
      persist()
      this.album()
    })
  }

  private viewer(start: number, has: (i: number) => boolean) {
    const list = SCENES.map((_, i) => i).filter(has)
    let at = list.indexOf(start)
    const box = document.createElement('div')
    box.className = 'mpd-viewer'
    box.setAttribute('role', 'dialog')
    box.setAttribute('aria-label', 'Album viewer')
    box.innerHTML = `<div class="mpd-frame">${ui('deco_02', 'mpd-wreath')}<img class="mpd-pic" alt=""><h3></h3><p></p></div><button class="mpd-arrow mpd-left" aria-label="Previous scene">${ui('btn_arrow')}</button><button class="mpd-arrow mpd-right" aria-label="Next scene">${ui('btn_arrow')}</button><button class="mpd-x" aria-label="Close">${ui('btn_x')}</button><small></small>`
    // Only the viewer may take focus while it covers the album.
    const under = [...this.layer.children] as HTMLElement[]
    under.forEach((e) => {
      e.inert = true
    })
    const outer = this.popup!,
      from = document.activeElement as HTMLElement | null
    const close = () => {
      box.remove()
      under.forEach((e) => {
        e.inert = false
      })
      this.popup = outer
      from?.focus({ preventScroll: true })
    }
    const show = () => {
      const i = list[at],
        pic = box.querySelector<HTMLImageElement>('.mpd-pic')!
      pic.src = asset(art(i))
      pic.alt = SCENES[i].title
      box.querySelector('h3')!.textContent = SCENES[i].title
      box.querySelector('p')!.textContent = SCENES[i].quote
      box.querySelector('small')!.textContent = `${at + 1} / ${list.length}`
    }
    const step = (d: number) => {
      at = (at + d + list.length) % list.length
      show()
    }
    this.layer.append(box)
    this.popup = { close, back: outer.back }
    this.on(box, '.mpd-left', () => step(-1), 'ui_select_btn')
    this.on(box, '.mpd-right', () => step(1), 'ui_select_btn')
    this.on(box, '.mpd-x', close, 'ui_x_btn')
    box.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') step(-1)
      if (e.key === 'ArrowRight') step(1)
    })
    show()
    box.querySelector<HTMLElement>('.mpd-x')!.focus()
  }

  guide(done?: () => void) {
    let i = 0
    save.guideSeen = true
    persist()
    GUIDE.forEach((_, k) => {
      new Image().src = asset(`guide/0${k + 1}.webp`)
    })
    const p = this.frame({
      title: 'Game Guide',
      cls: 'mpd-guide-popup',
      onClose: done,
      body: `<div class="mpd-slide"><img alt=""><button class="mpd-arrow mpd-left" aria-label="Previous page">${ui('btn_arrow')}</button><button class="mpd-arrow mpd-right" aria-label="Next page">${ui('btn_arrow')}</button></div><div class="mpd-plate"></div><div class="mpd-nav">${GUIDE.map(() => '<i></i>').join('')}</div><p class="mpd-card mpd-text"></p>`,
      foot: '<button class="mpd-btn mpd-main mpd-cyan" data-a="next"></button>',
    })
    const show = () => {
      p.querySelector<HTMLImageElement>('.mpd-slide img')!.src = asset(`guide/0${i + 1}.webp`)
      p.querySelector('.mpd-plate')!.textContent = GUIDE[i][0]
      p.querySelector('.mpd-text')!.textContent = GUIDE[i][1]
      p.querySelectorAll('.mpd-nav i').forEach((n, k) => n.classList.toggle('mpd-on', k === i))
      p.querySelector('[data-a=next]')!.textContent = i === GUIDE.length - 1 ? 'Got It' : 'Next'
      p.querySelector<HTMLElement>('.mpd-left')!.style.visibility = i ? '' : 'hidden'
      p.querySelector<HTMLElement>('.mpd-right')!.style.visibility = i < GUIDE.length - 1 ? '' : 'hidden'
    }
    const step = (d: number) => {
      i = Math.min(GUIDE.length - 1, Math.max(0, i + d))
      show()
    }
    this.on(p, '.mpd-left', () => step(-1), 'ui_select_btn')
    this.on(p, '.mpd-right', () => step(1), 'ui_select_btn')
    this.on(
      p,
      '[data-a=next]',
      () => {
        if (i === GUIDE.length - 1) this.popup!.close()
        else step(1)
      },
      'ui_select_btn',
    )
    p.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') step(-1)
      if (e.key === 'ArrowRight') step(1)
    })
    show()
  }

  paused(score: number) {
    const p = this.frame({
      title: 'Pause',
      cls: 'mpd-pause',
      onClose: () => this.act.resume(),
      body: `<div class="mpd-score-box"><h3>${ui('txt_score', '', 'Score')}</h3><b>${num(score)}</b></div>
        <div class="mpd-toggles"><button class="mpd-toggle" data-k="music" aria-pressed="${save.music}">Music <b>${save.music ? 'On' : 'Off'}</b></button><button class="mpd-toggle" data-k="sfx" aria-pressed="${save.sfx}">Sound effects <b>${save.sfx ? 'On' : 'Off'}</b></button></div>
        <button class="mpd-btn mpd-navy mpd-wide" data-a="retry">Restart Run</button>
        <button class="mpd-btn mpd-navy mpd-wide" data-a="exit">Exit to Chibi Fest</button>`,
      foot: '<button class="mpd-btn mpd-navy" data-a="home">Quit</button><button class="mpd-btn mpd-main mpd-cyan mpd-close">Resume</button>',
    })
    this.on(p, '.mpd-toggle', (b) => {
      const k = b.dataset.k as 'music' | 'sfx'
      save[k] = !save[k]
      persist()
      this.sound.applyVolume()
      b.setAttribute('aria-pressed', String(save[k]))
      b.querySelector('b')!.textContent = save[k] ? 'On' : 'Off'
    })
    this.bindExit(p)
    this.on(p, '[data-a=home]', () => {
      this.closePopup()
      this.act.home()
    })
    this.on(p, '[data-a=retry]', () => {
      this.closePopup()
      this.act.retry()
    })
  }

  result(r: RunResult) {
    const rank = rankFor(r.score)
    const p = this.frame({
      title: r.reason === 'fuel' ? 'Out of Fuel' : 'Off the Road',
      cls: 'mpd-result',
      x: false,
      onClose: () => this.act.home(),
      body: `${ui('txt_result', 'mpd-head', 'Result')}<div class="mpd-photo mpd-big">${ui('deco_pin', 'mpd-pin')}${img(art(r.art), 'mpd-pic', SCENES[r.art].title)}${r.newArt ? '<em>New scene</em>' : ''}</div><p class="mpd-quote">${SCENES[r.art].quote}</p>
        <div class="mpd-score-box"><h3>${ui('txt_score', '', 'Score')}</h3><b>0</b>${ui(`rank_stamp_${rank.toLowerCase()}`, 'mpd-stamp', `${rank} rank`)}</div>
        <ul class="mpd-tally"><li>Distance<b>${num(r.distance)} m</b></li><li>Coins<b>${num(r.coins)}</b></li><li>Fever<b>${r.fevers}</b></li><li class="mpd-gain">Star Gears<b>${star}+${r.gears}</b></li></ul>
        <p class="mpd-record">${r.best ? 'New high score!' : `High score ${num(save.best)}`}</p>`,
      foot: '<button class="mpd-btn mpd-navy mpd-close">Back</button><button class="mpd-btn mpd-main mpd-cyan" data-a="again">Try Again</button>',
    })
    this.on(
      p,
      '[data-a=again]',
      () => {
        this.closePopup()
        this.act.retry()
      },
      'ui_enter1_btn',
    )
    if (r.newArt) this.sound.sfx('ui_photo_popup')
    const out = p.querySelector('.mpd-score-box b')!,
      t0 = performance.now()
    const tick = () => {
      if (!out.isConnected) return
      const t = Math.min(1, (performance.now() - t0) / 900)
      out.textContent = num(r.score * (1 - (1 - t) ** 3))
      if (t < 1) requestAnimationFrame(tick)
    }
    tick()
  }

  // Run --------------------------------------------------------------------
  hud() {
    this.closePopup()
    this.lastScore = -1
    this.screen.innerHTML = `<section class="mpd-hud"><div class="mpd-vision"></div><div class="mpd-vignette"></div>
      <div class="mpd-board"><b data-r="score">0</b></div><div class="mpd-fever"><div><i data-r="fever"></i></div><span>FEVER</span></div>
      <button class="mpd-pause-btn" aria-label="Pause"><i></i><i></i><small>ESC</small></button>
      <div class="mpd-fuel"><i data-r="fuel"></i></div><div class="mpd-ready">${ui('txt_driftready', '', 'Drift ready')}</div>
      <div class="mpd-shout">${ui('deco_fever', 'mpd-l')}${ui('txt_fever', '', 'Fever')}${ui('deco_fever', 'mpd-r')}</div><div class="mpd-count" aria-live="assertive"></div></section>`
    for (const el of this.screen.querySelectorAll<HTMLElement>('[data-r]')) this.refs[el.dataset.r!] = el
    for (const c of ['hud', 'vision', 'vignette', 'ready', 'shout', 'count'])
      this.refs[c] = this.screen.querySelector(`.mpd-${c}`)!
    this.on(this.screen, '.mpd-pause-btn', () => this.act.pause())
  }
  get inRun() {
    return !!this.screen.querySelector('.mpd-hud')
  }

  live(s: { score: number; fuel: number; low: boolean; gauge: number; fever: boolean; ready: boolean }) {
    const score = Math.floor(s.score)
    if (score !== this.lastScore) {
      this.lastScore = score
      this.refs.score.textContent = num(score)
    }
    this.refs.fuel.style.width = `${s.fuel * 100}%`
    this.refs.fever.style.width = `${s.gauge * 100}%`
    const c = this.refs.hud.classList
    c.toggle('mpd-low', s.low)
    c.toggle('mpd-fevering', s.fever)
    c.toggle('mpd-full', s.gauge >= 1)
    c.toggle('mpd-drift-ready', s.ready)
  }

  /** Storm and revival vision: everything outside a soft circle goes dark. */
  vision(v: { x: number; y: number; size: number; alpha: number; soft: boolean } | null) {
    const el = this.refs.vision
    if (!el?.isConnected) return
    el.style.opacity = v ? String(v.alpha) : '0'
    if (!v) return
    const r = (STORM.diameter / 2) * v.size,
      edge = v.soft ? STORM.border : 4,
      dark = v.soft ? '#030308' : '#171a2e'
    el.style.background = `radial-gradient(circle at ${v.x * 1080}px ${v.y * this.height}px, transparent ${r - edge / 2}px, ${dark} ${r + edge / 2}px)`
  }

  shout() {
    const e = this.refs.shout
    e.classList.remove('mpd-go')
    void e.offsetWidth
    e.classList.add('mpd-go')
  }
  count(n: number | 'start' | null) {
    const el = this.refs.count
    el.className = `mpd-count ${n === null ? '' : 'mpd-on'} ${n === 'start' ? 'mpd-banner' : ''}`
    el.innerHTML =
      n === null ? '' : n === 'start' ? ui('txt_start', '', 'Start') : ui(`txt_0${n}`, '', String(n))
  }
}
