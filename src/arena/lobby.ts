import './arena.css'
import { bases, generate, level, traits, unlocked, type DNA } from '../dna.ts'
import { moves, statNames, stats, statsOf } from '../stats.ts'
import { battle, sound, sounding } from '../sound.ts'
import type { studio } from '../stage.ts'
import { matchup } from './repertoire.ts'
import { duel, other, type Corner, type Fight } from './duel.ts'
import type { Faces } from './keepsake.ts'
import type { Words } from './show.ts'
import { stadium, type Moment, type Stadium } from './stadium.ts'

// The window around a fight: choosing two dragons, the bars over the picture and the result.
// Nothing here is ever written into a dragon or into the collection.

export type Shelves = { title: string; empty: string; list: () => DNA[] }[]
export type Guests = {
  view: ReturnType<typeof studio>
  // Who stands in the studio, and which shelf to open first.
  first: DNA
  shelves: Shelves
  open: number
  called: (d: DNA) => string
  picture: (d: DNA) => Promise<string>
  // Paints the card of a dragon, for as long as `wanted` says so.
  card: (d: DNA, wanted: () => boolean) => Promise<Faces>
  colors: string[]
  symbols: string[]
  // Turns `<i data-lucide>` into drawings.
  icons: () => void
  detail: { hold?: number }
  notify: (text: string) => void
  closed: () => void
}
// The same dragon at another level, as the level slider of the studio shows it.
export const aged = (d: DNA, n: number): DNA =>
  n === level(d) ? d : { ...d, generation: n - 1, mutation: n >= level(d) || unlocked(d.mutation, 1) ? d.mutation : undefined }
// Who is likely to win, from a few hundred fights nobody watches.
export function odds(a: DNA, b: DNA, fights = 240) {
  let won = 0
  for (let i = 0; i < fights; i++) won += +(duel(a, b, 7919 * i + 5).winner === 0)
  return won / fights
}
const dice = () => Math.floor(Math.random() * 0x7fffffff)
const icon = (s: string) => `<i data-lucide="${s}"></i>`
const sides = ['left', 'right'] as const
// A card fills only a part of the screen here.
function reduced(card: HTMLCanvasElement) {
  const small = Object.assign(document.createElement('canvas'), { width: 900, height: 1260 }),
    ctx = small.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(card, 0, 0, 900, 1260)
  return small
}
const escape = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)

export function lobby(g: Guests) {
  const root = document.createElement('dialog')
  root.id = 'arena'
  root.setAttribute('aria-label', 'Arena')
  root.innerHTML = `
    <div class="arena-top">
      <h2>${icon('swords')}Arena</h2>
      <button class="arena-sound" aria-label="Sound" title="Sound">${icon('volume-2')}</button>
      <button class="arena-close" aria-label="Close the arena" title="Close">${icon('x')}</button>
    </div>
    <div class="arena-choose">
      <div class="arena-pair">
        ${sides
          .map(
            (side, i) => `<section class="corner ${side}" data-corner="${i}">
          <button class="corner-pick" aria-pressed="false"><img alt=""><span class="corner-tag"></span></button>
          <h3></h3>
          <div class="corner-level" role="group" aria-label="Level">
            <button data-by="-1" aria-label="Lower level">−</button><output></output><button data-by="1" aria-label="Higher level">+</button>
          </div>
          <ul class="corner-moves" aria-label="Moves"></ul>
        </section>`,
          )
          .join('')}
        <div class="versus">
          <b aria-hidden="true">VS</b>
          <table class="arena-stats"><caption>Card stats</caption><tbody></tbody></table>
          <p class="arena-odds"></p>
          <p class="arena-match"></p>
        </div>
      </div>
      <div class="arena-shelf">
        <div class="arena-tabs" role="group" aria-label="Where to choose from"></div>
        <button class="arena-surprise">${icon('dices')}Surprise</button>
        <div class="arena-list"></div>
      </div>
      <div class="arena-go"><button class="arena-fight">${icon('swords')}Fight!</button></div>
    </div>
    <div class="arena-show" hidden>
      <div class="arena-stage"></div>
      <div class="shade" aria-hidden="true"></div>
      <div class="lives">
        ${sides.map((side) => `<div class="life ${side}"><img alt=""><strong></strong><span class="health" role="meter" aria-valuemin="0" aria-valuemax="100"><i></i><b></b></span></div>`).join('')}
      </div>
      <div class="words" aria-hidden="true"></div>
      <div class="marks" hidden>${icon('swords')}${icon('shield')}</div>
      <div class="meet" hidden aria-hidden="true">
        <figure class="left"><img alt=""><figcaption></figcaption></figure><b>VS</b><figure class="right"><img alt=""><figcaption></figcaption></figure>
      </div>
      <button class="arena-skip">Skip${icon('skip-forward')}</button>
      <div class="arena-result" hidden>
        <div>
          <button class="again">${icon('rotate-ccw')}Rematch</button>
          <button class="others">${icon('layout-grid')}New fight</button>
          <button class="done">${icon('box')}Studio</button>
        </div>
      </div>
      <p class="arena-news" role="status"></p>
    </div>`
  document.body.append(root)
  const $ = <E extends HTMLElement = HTMLElement>(s: string) => root.querySelector<E>(s)!,
    $$ = (s: string) => [...root.querySelectorAll<HTMLElement>(s)]
  const still = matchMedia('(prefers-reduced-motion: reduce)'),
    touch = matchMedia('(pointer: coarse)').matches
  const wild = (n: number) => {
    const v = { ...(dice() % 2 ? { ...bases[dice() % bases.length], element: dice() % traits.element.length } : generate(dice() % 1e6)) }
    return aged(v, n)
  }
  const highest = (v: DNA) => Math.max(8, level(v))
  const same = (a: DNA, b: DNA) => JSON.stringify(a) === JSON.stringify(b)
  const pair: [DNA, DNA] = [g.first, wild(level(g.first))]
  while (pair[1].body === pair[0].body) pair[1] = wild(level(g.first))
  // Whose place the next choice takes.
  let active: Corner = 1,
    shelf = g.open,
    ring: Stadium | undefined,
    // Counts visits to the ring, so a late answer finds out that it is not wanted.
    visit = 0,
    fight: Fight | undefined,
    closed = false

  // Pictures are asked for one at a time, the two that fight before the shelf. Whoever was
  // changed again in the meantime is left out, so quick taps on a level cost nothing.
  type Wish = { img: HTMLImageElement; v: DNA; k: string; first: boolean }
  let wishes: Wish[] = [],
    drawing = false
  function portrait(img: HTMLImageElement, v: DNA, first = true) {
    const k = JSON.stringify(v)
    if (img.dataset.of === k) return
    img.dataset.of = k
    img.style.visibility = 'hidden'
    wishes.push({ img, v, k, first })
    if (!drawing) void draw()
  }
  async function draw() {
    drawing = true
    // Quick taps come before the first picture is started.
    await new Promise((done) => setTimeout(done, 60))
    while (!closed) {
      wishes = wishes.filter(({ img, k }) => img.dataset.of === k && img.isConnected)
      const next = wishes.find((w) => w.first) ?? wishes[0]
      if (!next) break
      wishes.splice(wishes.indexOf(next), 1)
      const { img, v, k } = next,
        url = await g.picture(v)
      if (img.dataset.of !== k) continue
      img.src = url
      img.style.visibility = ''
    }
    drawing = false
  }
  const tone = (v: DNA) => g.colors[v.element]
  function corners() {
    const both = pair.map((v) => statsOf(v))
    for (const box of $$('.corner')) {
      const i = Number(box.dataset.corner) as Corner,
        v = pair[i],
        on = i === active
      box.style.setProperty('--tone', tone(v))
      box.classList.toggle('active', on)
      const pick = box.querySelector<HTMLElement>('.corner-pick')!
      pick.setAttribute('aria-pressed', String(on))
      pick.setAttribute('aria-label', `${i ? 'Second' : 'First'} dragon: ${g.called(v)}, level ${level(v)}`)
      box.querySelector('.corner-tag')!.textContent = on ? 'Choose below' : 'Change'
      portrait(box.querySelector('img')!, v)
      box.querySelector('h3')!.innerHTML = icon(g.symbols[v.element]) + `<span>${escape(g.called(v))}</span>`
      box.querySelector('output')!.textContent = 'Level ' + level(v)
      const [less, more] = box.querySelectorAll<HTMLButtonElement>('.corner-level button')
      less.disabled = level(v) <= 1
      more.disabled = level(v) >= highest(v)
      box.querySelector('ul')!.innerHTML = moves(v, both[i])
        .map((m) => `<li class="${m.rare ? 'rare' : ''}"><span>${m.title}</span><b>${m.power}</b></li>`)
        .join('')
    }
    root.style.setProperty('--left', tone(pair[0]))
    root.style.setProperty('--right', tone(pair[1]))
    $('.arena-stats tbody').innerHTML = statNames
      .map((k) => {
        const [a, b] = both.map((s) => Math.round(s[k]))
        return `<tr><td class="${a > b ? 'more' : ''}">${a}</td><td><i style="width:${a}%"></i></td><th scope="row">${stats[k]}</th><td><i style="width:${b}%"></i></td><td class="${b > a ? 'more' : ''}">${b}</td></tr>`
      })
      .join('')
    const share = odds(...pair),
      edge = Math.abs(share - 0.5),
      better = g.called(pair[share > 0.5 ? 0 : 1])
    $('.arena-odds').textContent =
      edge < 0.07 ? 'An even match' : `${better} ${edge < 0.2 ? 'has a small edge' : edge < 0.36 ? 'is stronger' : 'is much stronger'}`
    // Whose element beats the other one's, the winning one first.
    const beats = matchup(pair[0].element, pair[1].element),
      [strong, weak] = beats < 0 ? [pair[1], pair[0]] : pair,
      name = (v: DNA) => `<span style="--tone:${tone(v)}">${icon(g.symbols[v.element])}${traits.element[v.element]}</span>`
    $('.arena-match').innerHTML = beats ? `${name(strong)} is strong against ${name(weak)}` : ''
    $('.arena-match').hidden = !beats
    g.icons()
  }
  function stock() {
    $('.arena-tabs').replaceChildren(
      ...g.shelves.map(({ title, list }, i) => {
        const b = document.createElement('button')
        b.innerHTML = `${title} <small>${list().length}</small>`
        b.setAttribute('aria-pressed', String(i === shelf))
        b.onclick = () => {
          shelf = i
          stock()
        }
        return b
      }),
    )
    const { list, empty, title } = g.shelves[shelf],
      box = $('.arena-list'),
      base = title === 'Base breeds'
    const all = list()
    if (!all.length) return void (box.textContent = empty)
    box.replaceChildren(
      ...all.map((v) => {
        const b = document.createElement('button'),
          img = new Image(),
          name = document.createElement('span')
        img.alt = ''
        b.style.setProperty('--tone', tone(v))
        portrait(img, v, false)
        name.textContent = base ? traits.body[v.body] : g.called(v)
        b.append(img, name)
        if (!base) {
          const n = document.createElement('small')
          n.textContent = 'Lv ' + level(v)
          b.append(n)
        }
        // A breed has no level of its own yet, so it comes as old as its foe.
        b.onclick = () => choose(base ? aged(v, level(pair[other(active)])) : v)
        return b
      }),
    )
  }
  function choose(v: DNA) {
    pair[active] = v
    corners()
  }
  for (const box of $$('.corner')) {
    const i = Number(box.dataset.corner) as Corner
    box.querySelector<HTMLElement>('.corner-pick')!.onclick = () => {
      active = i
      corners()
    }
    for (const b of box.querySelectorAll<HTMLElement>('.corner-level button'))
      b.onclick = () => {
        const v = pair[i]
        // Growing up again brings back what was only hidden.
        const n = level(v) + Number(b.dataset.by)
        grown[i] = grown[i] && same(aged(grown[i]!, level(v)), v) ? grown[i] : v
        pair[i] = aged(grown[i]!, n)
        corners()
      }
  }
  const grown: (DNA | undefined)[] = []
  $('.arena-surprise').onclick = () => {
    const foe = pair[other(active)]
    let v = wild(level(foe))
    while (same(v, foe) || v.body === pair[active].body) v = wild(level(foe))
    choose(v)
  }

  // The bars and words over the picture. They follow from the moment that is shown.
  let shown: Words[] = [],
    ended = false,
    news = 0
  const names = () => pair.map(g.called) as [string, string]
  function frame(m: Moment) {
    if (!fight) return
    const [a, b] = m.health
    $$('.life').forEach((bar, i) => {
      const part = [a, b][i] / fight!.health[i],
        meter = bar.querySelector<HTMLElement>('.health')!,
        now = String(Math.round(100 * part))
      if (meter.getAttribute('aria-valuenow') === now) return
      meter.setAttribute('aria-valuenow', now)
      meter.style.setProperty('--part', String(part))
      bar.classList.toggle('low', part < 0.3)
    })
    const begun = ring!.film!.begins
    root.classList.toggle('cinema', m.t < begun || m.t >= ring!.film!.turns)
    if (m.words.length !== shown.length || m.words.some((w, i) => w !== shown[i])) speak(m.words)
    if (m.over && !ended && (m.since > 3.4 || still.matches)) finish()
  }
  function speak(next: Words[]) {
    const box = $('.words'),
      fresh = next.filter((w) => !shown.includes(w)),
      gone = shown.filter((w) => !next.includes(w))
    for (const w of gone) box.querySelector(`[data-id="${id(w)}"]`)?.remove()
    for (const w of fresh) {
      const p = document.createElement('p'),
        v = pair[w.corner]
      p.className = `${w.kind} ${sides[w.corner]} ${w.tone ?? ''} ${w.rare ? 'rare' : ''}`
      p.dataset.id = id(w)
      p.style.setProperty('--tone', tone(v))
      if (w.kind === 'name') p.innerHTML = `<b>${escape(w.text)}</b><small>Level ${level(v)}${w.text === traits.body[v.body] ? '' : ' · ' + traits.body[v.body]}</small>`
      else if (w.kind === 'win') p.innerHTML = `<small>Winner</small><b>${escape(w.text)}</b>`
      else {
        p.textContent = w.text
        // Swords before every attack, a shield before every defense.
        const mark = w.kind === 'move' ? 0 : w.guard ? 1 : undefined
        if (mark !== undefined) p.prepend($('.marks').children[mark].cloneNode(true))
      }
      box.append(p)
    }
    shown = next
    // Everyone who cannot see the picture hears one sentence for every blow.
    const done = fight!.blows.length
    const landed = ring!.film!.captions.filter((w) => w.kind === 'word' && w.tone !== 'rally' && w.from <= Number($('.arena-stage').dataset.time ?? 0)).length
    if (landed > news && landed <= done) {
      const { by, attack, outcome } = fight!.blows[landed - 1]
      $('.arena-news').textContent = `${names()[by]}: ${attack.title}. ${{ hit: 'Hit', great: 'Super hit', blocked: 'Blocked', dodged: 'Dodged', charmed: 'Charmed' }[outcome]}.`
    }
    news = landed
  }
  const id = (w: Words) => w.kind + Math.round(w.from * 100)
  function finish() {
    ended = true
    const won = g.called(pair[fight!.winner]),
      lost = g.called(pair[other(fight!.winner)])
    $('.arena-skip').hidden = true
    $('.arena-result').hidden = false
    $('.arena-news').textContent = `${won} wins! ${lost} turned into its card.`
    root.dataset.phase = 'over'
    $('.again').focus({ preventScroll: true })
  }
  // The cards painted for this pair. A rematch may need the other one.
  const cards = new Map<string, Faces>()
  // Who loses is settled before the fight, so only one card has to be painted for it.
  async function cardOf(v: DNA, wanted: () => boolean) {
    const k = JSON.stringify(v)
    if (cards.has(k)) return cards.get(k)
    try {
      const { face, back } = await g.card(v, wanted)
      if (!wanted()) return
      const made: Faces = { face: face && reduced(face), back: reduced(back) }
      if (cards.size > 1) cards.delete(cards.keys().next().value!)
      cards.set(k, made)
      return made
    } catch (e) {
      // The fight goes on without it.
      console.error(e)
    }
  }
  async function begin(again: boolean) {
    const mine = ++visit
    fight = duel(...pair, dice())
    const beaten = pair[other(fight.winner)],
      wanted = () => mine === visit,
      brief = again && cards.has(JSON.stringify(beaten))
    root.dataset.phase = 'meet'
    root.dataset.winner = String(fight.winner)
    root.dataset.blows = String(fight.blows.length)
    ended = false
    shown = []
    news = 0
    $('.words').replaceChildren()
    $('.arena-result').hidden = true
    $('.arena-choose').hidden = true
    $('.arena-show').hidden = false
    $('.arena-skip').hidden = true
    $$('.life').forEach((bar, i) => {
      bar.style.setProperty('--tone', tone(pair[i]))
      bar.querySelector('strong')!.textContent = g.called(pair[i])
      bar.querySelector('.health')!.setAttribute('aria-label', 'Strength of ' + g.called(pair[i]))
      portrait(bar.querySelector('img')!, pair[i])
    })
    const meet = $('.meet')
    if (!brief) {
      meet.querySelectorAll('figure').forEach((f, i) => {
        f.style.setProperty('--tone', tone(pair[i]))
        portrait(f.querySelector('img')!, pair[i])
        f.querySelector('figcaption')!.textContent = g.called(pair[i])
      })
      meet.hidden = false
      ring?.pause(true)
      $('.arena-news').textContent = names().join(' against ') + '.'
      battle('gong')
      const wait = new Promise((done) => setTimeout(done, still.matches || again ? 700 : 1500))
      // The portraits are drawn before everything else holds its breath.
      await Promise.all(pair.map(g.picture))
      if (mine !== visit) return
      g.view.rest(true)
      const card = cardOf(beaten, wanted)
      try {
        ring ??= stadium(
          $('.arena-stage'),
          { start: Math.max(g.view.tier, touch ? 2 : 0), hold: g.detail.hold, calm: () => still.matches },
          { frame, noise: battle },
        )
        const here = again || (await ring.enter([{ ...pair[0] }, { ...pair[1] }], g.view.sculpt))
        await Promise.all([wait, card])
        if (!here || mine !== visit) return
      } catch (e) {
        console.error(e)
        if (mine !== visit) return
        back()
        return g.notify('The arena could not open on this device.')
      }
      await ring.play(fight, names(), again, await card)
      if (mine !== visit) return
      meet.hidden = true
    } else await ring!.play(fight, names(), true, await cardOf(beaten, wanted))
    root.dataset.phase = 'fight'
    $('.arena-skip').hidden = false
  }
  // Back to choosing. The ring stays ready, but nothing moves in it.
  function back() {
    visit++
    ring?.pause(true)
    g.view.rest(false)
    root.classList.remove('cinema')
    root.dataset.phase = 'choose'
    $('.meet').hidden = true
    $('.arena-show').hidden = true
    $('.arena-choose').hidden = false
    $('.arena-fight').focus({ preventScroll: true })
  }
  function close() {
    if (closed) return
    closed = true
    visit++
    ring?.dispose()
    ring = undefined
    g.view.rest(false)
    if (root.open) root.close()
    root.remove()
    g.closed()
  }
  $('.arena-fight').onclick = () => void begin(false)
  $('.again').onclick = () => void begin(true)
  $('.others').onclick = back
  $('.done').onclick = close
  $('.arena-skip').onclick = () => ring?.skip()
  $('.arena-close').onclick = () => (root.dataset.phase === 'choose' ? close() : back())
  const loud = $('.arena-sound')
  loud.setAttribute('aria-pressed', String(sounding()))
  loud.onclick = () => {
    sound(!sounding())
    loud.setAttribute('aria-pressed', String(sounding()))
    battle('heart')
  }
  // Escape leaves a fight first and the arena second.
  root.addEventListener('cancel', (event) => {
    event.preventDefault()
    if (root.dataset.phase === 'choose') close()
    else back()
  })
  // Some browsers close a window at the second Escape without asking.
  root.addEventListener('close', close)
  root.dataset.phase = 'choose'
  corners()
  stock()
  g.icons()
  root.showModal()
  $('.arena-fight').focus({ preventScroll: true })
  return { root, close, get ring() {
    return ring
  } }
}
