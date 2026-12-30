import { combine, genes, type Picks, type Source, type Cross } from './breeding.ts'
import '@fontsource-variable/manrope/index.css'
import './style.css'
import {
  Box,
  Dna,
  GitBranch,
  LayoutGrid,
  Heart,
  Download,
  Rotate3d,
  Sparkles,
  Scan,
  ZoomIn,
  Contrast,
  Shuffle,
  SlidersHorizontal,
  RotateCcw,
  Dices,
  X,
  Leaf,
  Flame,
  Snowflake,
  Zap,
  Waves,
  ChevronDown,
  Link,
  Upload,
  Pencil,
  Network,
  Egg,
  Volume2,
  Camera,
  ClipboardPaste,
  Palette,
  PawPrint,
  BicepsFlexed,
  Brush,
  Smile,
  Crown,
  BookOpen,
  Clock,
  TrendingUp,
  ArrowDownAZ,
  Footprints,
  Gauge,
  Shield,
  Swords,
  SkipForward,
  Image as Picture,
  createIcons,
} from 'lucide'
import {
  traits,
  name,
  generate,
  hatchlings,
  bases,
  portraitStudies,
  specimens,
  stageNames,
  level,
  growth,
  mutationChance,
  inheritanceChance,
  mutationLevel,
  mutations,
  coatChance,
  unlocked,
  knob,
  knobs,
  offered,
  type Knob,
  starters,
  valid,
  type DNA,
} from './dna.ts'
import { style } from './dragon.ts'
import { comparison } from './comparison.ts'
import { adjusts, look } from './shape.ts'
import { dials, type Dial } from './dials.ts'
import {
  clean,
  dragonOf,
  finds,
  key,
  known,
  lineage,
  pages,
  tidy,
  type Notes,
} from './ledger.ts'
import { earns, keep, lucky, recall } from './line.ts'
import { link, linked, open, pack, unpack } from './share.ts'
import { cardFile, cardPose, paintBack, paintCard, portraitSize } from './card.ts'
import type { Card } from './cardcode.ts'
import { coach, type Advice } from './coach.ts'
import { readPicture, watch, type Glimpse } from './reader.ts'
import { chime, knock, sound, sounding } from './sound.ts'
import { closeExposures, exposures, studio, type Detail, type Focus, type Shot } from './stage.ts'
import { tiers } from './tiers.ts'
import { scenes, shapes, type Scene, type Shape } from './backdrop.ts'
import { closeOf, poses, posesOf, type PoseName } from './poses.ts'

const el = (id: string) => document.getElementById(id)!
let timer: number
function notify(text: string, time = 2600) {
  // An open window covers the page, so speak from inside it.
  const shell = document.querySelector('dialog')!,
    home = shell.open ? shell : document.body
  if (el('status').parentElement !== home) home.append(el('status'))
  el('status').textContent = text
  clearTimeout(timer)
  timer = window.setTimeout(() => (el('status').textContent = ''), time)
}
// The tier of detail that ran smoothly on this device last time, and the one a person chose
// instead. `?detail=2` in the address holds one as well, until another is chosen.
const detail = (() => {
  const known = (text: string | null) => (text && /^\d$/.test(text) && Number(text) < tiers.length ? Number(text) : undefined),
    asked = known(new URLSearchParams(location.search).get('detail')),
    last = 'dragon-lab:1:detail',
    choice = last + ':held'
  let start: number | undefined, held: number | undefined
  try {
    start = known(localStorage.getItem(last))
    held = known(localStorage.getItem(choice))
  } catch {}
  return {
    start,
    hold: asked ?? held,
    changed(tier: number) {
      showDetail(tier)
      if (detail.hold !== undefined) return
      try {
        localStorage.setItem(last, String(tier))
      } catch {}
    },
    choose(tier?: number) {
      detail.hold = tier
      try {
        if (tier === undefined) localStorage.removeItem(choice)
        else localStorage.setItem(choice, String(tier))
      } catch {}
      try {
        const to = new URL(location.href)
        to.searchParams.delete('detail')
        if (to.href !== location.href) history.replaceState(history.state, '', to)
      } catch {}
      view.hold(tier)
    },
  }
})()
// Five bars are everything, one is the least.
const amounts = ['Most', 'More', 'Medium', 'Less', 'Least']
const bars = (tier: number) =>
  `<svg class="bars" viewBox="0 0 24 24" aria-hidden="true">${amounts
    .map((_, i) => `<rect x="${1.5 + 4.5 * i}" y="${16 - 3.5 * i}" width="3" height="${5 + 3.5 * i}" rx="1.2"${i < 5 - tier ? '' : ' class="off"'}/>`)
    .join('')}</svg>`
function showDetail(tier: number) {
  const auto = detail.hold === undefined,
    button = el('detail')
  button.querySelector('i,svg')!.outerHTML = bars(tier)
  button.classList.toggle('auto', auto)
  button.title = `Detail: ${amounts[tier]}${auto ? ', chosen for you' : ''}`
  button.setAttribute('aria-label', button.title)
  for (const o of el('detail-options').querySelectorAll('button')) {
    const its = o.dataset.value === 'auto' ? undefined : Number(o.dataset.value)
    o.setAttribute('aria-pressed', String(its === detail.hold))
    o.classList.toggle('picked', auto && its === tier)
  }
  el('detail-note').innerHTML = auto
    ? `Auto picked <b>${amounts[tier]}</b> for this device.`
    : `You picked <b>${amounts[tier]}</b>. Auto is off.`
}
function setup() {
  try {
    return studio(
      el('stage'),
      (done, total) => {
        const button = el('fidelity')
        const busy = done < total
        button.setAttribute('aria-busy', String(busy))
        button.style.setProperty('--progress', (total ? (100 * done) / total : 0) + '%')
        button.querySelector('span')!.textContent =
          busy && done ? 'Refining ' + done + '/' + total : 'High fidelity'
        const download = el('download') as HTMLButtonElement
        // Photo mode renders its export separately.
        download.disabled = busy && !posing
        download.title = busy ? 'Finishing high fidelity render' : 'Download transparent PNG'
      },
      attend,
      detail,
    )
  } catch (e) {
    el('stage').textContent = 'The 3D viewer needs WebGL 2. Enable hardware acceleration and reload.'
    throw e
  }
}
let posing = false
const view = setup()
el('detail-options').innerHTML =
  `<button data-value="auto"><i data-lucide="gauge"></i>Auto</button>` +
  amounts.map((word, tier) => `<button data-value="${tier}">${bars(tier)}${word}</button>`).join('')
showDetail(view.tier)
function openDetail(on: boolean) {
  el('detail-menu').hidden = !on
  el('detail').setAttribute('aria-expanded', String(on))
}
el('detail').onclick = () => openDetail(!!el('detail-menu').hidden)
el('detail-options').onclick = (event) => {
  const { value } = (event.target as Element).closest('button')?.dataset ?? {}
  if (value) detail.choose(value === 'auto' ? undefined : Number(value))
}
// It stays open while the dragon is turned, to see and feel the difference.
window.addEventListener('pointerdown', ({ target }) => {
  if (!el('viewer').contains(target as Node)) openDetail(false)
})
window.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || el('detail-menu').hidden) return
  if (el('detail-menu').contains(document.activeElement)) el('detail').focus()
  openDetail(false)
})
const storage = 'dragon-lab:1'
const fresh = () => generate(Math.floor(Math.random() * 1e6))
let saved: DNA[] = []
try {
  saved = JSON.parse(localStorage.getItem(storage) || '[]')
    .map((v: DNA) => ({ ...v, build: v?.build ?? 2 }))
    .filter(valid)
} catch {
  notify('Could not load saved dragons.')
}
// Names and parents of this session's dragons. Those of saved dragons and their
// ancestors are stored beside the collection.
const stash = (name: string) => {
  try {
    return JSON.parse(localStorage.getItem(name) || 'null')
  } catch {
    return
  }
}
const notes: Notes = clean(stash(storage + ':notes'))
const found = known(stash(storage + ':found'))
for (const v of saved) for (const p of finds(v)) found.add(p)
function keepNotes() {
  try {
    // The line being bred keeps its family too, saved or not.
    const roots = [...saved, ...(begun ? [parents.A, parents.B] : [])].map(key)
    localStorage.setItem(storage + ':notes', JSON.stringify(lineage(notes, roots)))
    localStorage.setItem(storage + ':found', JSON.stringify([...found]))
  } catch {
    notify('Browser storage is unavailable or full.')
  }
}
// Whatever is hatched, generated or saved enters the discovery book.
function discover(v: DNA) {
  const news = finds(v).filter((p) => !found.has(p))
  if (!news.length) return
  for (const p of news) found.add(p)
  keepNotes()
  return news
}
const called = (v: DNA) => notes[key(v)]?.name ?? name(v)
const secondRow: DNA[] = [
  [71237, 2, 1, 3, 0, 5, 1, 3, -4],
  [84516, 0, 2, 0, 4, 1, 4, 0, 19],
  [61877, 1, 3, 1, 2, 0, 6, 1, 13],
  [5670, 2, 0, 3, 3, 3, 0, 1, -19],
  [68225, 0, 4, 2, 5, 2, 2, 0, -44],
  [34195, 1, 1, 0, 1, 1, 4, 1, 18],
].map(([seed, body, element, face, crown, wings, tail, pattern, hue]) => ({
  ...generate(seed),
  build: seed % 3,
  body,
  element,
  face,
  crown,
  wings,
  tail,
  pattern,
  hue,
}))
const atlas = [...hatchlings, ...specimens]
let extra = [...starters.slice(3), ...secondRow.slice(0, 3)]
let original = hatchlings[0],
  d = { ...original },
  batch = [...hatchlings, ...starters.slice(0, 3)]
const symbols = ['leaf', 'flame', 'snowflake', 'zap', 'waves'],
  colors = ['#8ee4aa', '#ff8564', '#8bddff', '#c89aff', '#58d9e6']
const icon = (s: string) => '<i data-lucide="' + s + '"></i>'
function icons() {
  createIcons({
    icons: {
      Box,
      Dna,
      GitBranch,
      LayoutGrid,
      Heart,
      Download,
      Rotate3d,
      Footprints,
      Gauge,
      Sparkles,
      Scan,
      ZoomIn,
      Contrast,
      Shuffle,
      SlidersHorizontal,
      RotateCcw,
      Dices,
      X,
      Leaf,
      Flame,
      Snowflake,
      Zap,
      Waves,
      ChevronDown,
      Link,
      Upload,
      Pencil,
      Network,
      Egg,
      Volume2,
      Camera,
      ClipboardPaste,
      Palette,
      PawPrint,
      BicepsFlexed,
      Brush,
      Smile,
      Crown,
      BookOpen,
      Clock,
      TrendingUp,
      ArrowDownAZ,
      Shield,
      Swords,
      SkipForward,
      Image: Picture,
    },
  })
}
const menus = ['body', 'face', 'crown', 'wings', 'tail', 'pattern'] as const
type Slider = Dial
const sliders: Record<Slider, { title: string; min: number; max: number }> = {
  size: { title: 'Body size', min: 60, max: 140 },
  horns: { title: 'Crown size', min: 60, max: 140 },
  span: { title: 'Wing size', min: 60, max: 140 },
  hue: { title: 'Shade', min: -60, max: 60 },
  ...knobs,
}
const ranges = Object.keys(sliders) as Slider[]
const optional = (k: Slider): k is Knob => k in knobs
const amount = (k: Slider) => (optional(k) ? knob(d, k) : d[k])
// One tab per part. Each shows pictures of this dragon wearing every option, and
// only the sliders that belong to the part. The camera follows to the body or face.
type Menu = (typeof menus)[number]
type Part = {
  title: string
  icon: string
  focus?: Focus
  menu?: Menu
  detail?: Detail
  cols?: number
  ranges: Slider[]
}
const drawing = (path: string) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
  path +
  '</svg>'
const parts = {
  color: { title: 'Color', icon: icon('palette'), ranges: ['hue'] },
  body: { title: 'Type', icon: icon('paw-print'), focus: 'body', menu: 'body', cols: 4, ranges: [] },
  build: { title: 'Body', icon: icon('biceps-flexed'), focus: 'body', ranges: ['size', 'trunk', 'neck', 'chest', 'belly', 'hips', 'limbs', 'arms', 'legs'] },
  pattern: { title: 'Skin', icon: icon('brush'), focus: 'body', menu: 'pattern', ranges: [] },
  face: { title: 'Face', icon: icon('smile'), focus: 'face', menu: 'face', detail: 'head', cols: 2, ranges: ['muzzle', 'eyes', 'iris', 'skull'] },
  crown: { title: 'Crown', icon: icon('crown'), focus: 'face', menu: 'crown', detail: 'head', cols: 4, ranges: ['horns'] },
  wings: {
    title: 'Wings',
    icon: drawing('<path d="M3 20C3 10 9 4 21 3c-1 4-3 6-6 7 1 3-1 5-4 5 0 3-3 5-8 5Z"/><path d="M3 20C7 14 11 10 15 10"/>'),
    focus: 'body',
    menu: 'wings',
    cols: 4,
    ranges: ['span', 'sweep'],
  },
  tail: {
    title: 'Tail',
    icon: drawing('<path d="M3 9c1 8 6 11 11 9 4-2 4-7 2-10"/><path d="M16 8c-3-1-4-3-3-6 2 1 3 1 4 0 1 1 2 1 4 0 1 4-1 6-5 6Z"/>'),
    focus: 'body',
    menu: 'tail',
    cols: 4,
    detail: 'tail',
    ranges: ['heft'],
  },
} satisfies Record<string, Part>
type PartName = keyof typeof parts
const partNames = Object.keys(parts) as PartName[]
const partOf = (k: PartName): Part => parts[k]
const rangeField = (k: Slider) =>
  '<label>' +
  dials[k] +
  '<span>' +
  sliders[k].title +
  '</span>' +
  '<output id="' +
  k +
  'Val"></output><input type="range" id="' +
  k +
  '" min="' +
  sliders[k].min +
  '" max="' +
  sliders[k].max +
  '"></label>'
el('fields').innerHTML =
  '<div id="parts" role="group" aria-label="Part to change">' +
  partNames
    .map((k) => '<button id="part-' + k + '" aria-controls="panel-' + k + '">' + parts[k].icon + parts[k].title + '</button>')
    .join('') +
  '</div><div class="panels">' +
  partNames
    .map((k) => {
      const { title, menu, cols = 3, ranges } = partOf(k)
      const choices = menu
        ? '<div id="' + menu + '" class="tiles" role="group" aria-label="' + title + '" style="--cols:' + cols + '"></div>'
        : k !== 'color'
        ? ''
        : '<div class="opts element" role="group" aria-label="Element">' +
          traits.element
            .map((t, i) => '<button data-key="element" data-i="' + i + '" style="--tone:' + colors[i] + '">' + icon(symbols[i]) + t + '</button>')
            .join('') +
          '</div>'
      return (
        '<div class="panel" id="panel-' + k + '">' + choices +
        (ranges.length ? '<div class="ranges">' + ranges.map(rangeField).join('') + '</div>' : '') +
        '</div>'
      )
    })
    .join('') +
  '</div>'
let part: PartName = 'body',
  framing: Focus = 'body'
// The part to return to when the camera moves between the body and the face.
const latest: Record<Focus, PartName> = { body: 'body', face: 'face' }
function openPart(next: PartName) {
  part = next
  const { focus } = partOf(next)
  if (focus) latest[focus] = next
  for (const k of partNames) {
    el('panel-' + k).hidden = k !== next
    el('part-' + k).setAttribute('aria-pressed', String(k === next))
  }
}
// The view reports whether it frames the body or the face, by zoom or button.
function attend(focus: Focus) {
  framing = focus
  el('portrait').setAttribute('aria-pressed', String(focus === 'face'))
  const { focus: mine } = partOf(part)
  if (mine && mine !== focus) {
    openPart(latest[focus])
    stock()
  }
}
openPart('body')
for (const k of partNames)
  el('part-' + k).onclick = () => {
    openPart(k)
    stock()
    const { focus } = partOf(k)
    if (focus && focus !== framing) view.portrait(focus === 'face')
  }
// List what is on offer, plus a retired shape this dragon already has. Going
// without comes first.
function options(k: Menu) {
  const bare = (traits[k] as readonly string[]).indexOf('None')
  const list = traits[k]
    .map((_, i) => i)
    .filter((i) => i !== bare && (offered(k).includes(i) || i === d[k]))
  if (bare >= 0) list.unshift(bare)
  const box = el(k)
  if (box.dataset.list !== list.join()) {
    box.dataset.list = list.join()
    box.replaceChildren(
      ...list.map((i) => {
        const b = document.createElement('button'),
          img = new Image()
        b.dataset.value = String(i)
        img.alt = ''
        b.append(img, traits[k][i])
        b.onclick = () => {
          if (d[k] === i) return
          d[k] = i
          update()
        }
        return b
      }),
    )
  }
  box.dataset.value = String(d[k])
  for (const b of box.children) b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.value === String(d[k])))
}
// Color sliders show the colors they pass through.
function rainbow(k: 'hue' | 'iris', at: (n: number) => { getStyle(): string }) {
  const { min, max } = sliders[k]
  const stops = Array.from({ length: 13 }, (_, i) => at(min + ((max - min) * i) / 12).getStyle())
  el(k).style.backgroundImage = 'linear-gradient(to right, ' + stops.join(', ') + ')'
}
// Previews show this dragon at the level on display, with every other part as it
// is. Proportions stay out, so sliders never redraw them.
const snaps = new Map<string, string>()
let stocking = 0
function stock(wait = 0) {
  clearTimeout(stocking)
  stocking = window.setTimeout(() => {
    const { menu, detail = 'whole' } = partOf(part)
    if (!menu || el('studio-controls').hidden) return
    const model: DNA = { ...project(ages.valueAsNumber), size: 100, span: 100, horns: 100 }
    for (const k of Object.keys(knobs) as Knob[]) delete model[k]
    // Folded wings would hide the tail and crowd the face.
    if (detail !== 'whole') model.wings = 5
    for (const b of el(menu).children as HTMLCollectionOf<HTMLElement>) {
      const v = { ...model, [menu]: Number(b.dataset.value) },
        id = detail + key(v),
        img = b.querySelector('img')!
      if (img.dataset.of === id) continue
      img.dataset.of = id
      const show = (url: string) => {
        if (img.dataset.of === id) img.src = url
      }
      if (snaps.has(id)) show(snaps.get(id)!)
      else
        queue.push(async () => {
          // Skip what is no longer on screen. Opening its tab asks again.
          if (img.dataset.of !== id) return
          if (partOf(part).menu !== menu || el('studio-controls').hidden) return void delete img.dataset.of
          const url = await view.peek(v, detail)
          if (snaps.size > 160) snaps.delete(snaps.keys().next().value!)
          snaps.set(id, url)
          show(url)
        })
    }
    pump()
  }, wait)
}
const get = (k: string) => el(k) as HTMLInputElement
const updateSaved = () => {
  const shown = project(ages.valueAsNumber)
  const active = saved.some((v) => key(v) === key(shown))
  el('save').classList.toggle('active', active)
  el('save').setAttribute('aria-label', active ? 'Unsave dragon' : 'Save dragon')
  el('save').querySelector('span')!.textContent =
    (active ? 'Saved' : 'Save') + (shown === d ? '' : ' Lv ' + level(shown))
  el('count').textContent = String(saved.length)
  el('edit-name').hidden = !active || !el('rename').hidden
}
// The level slider shows a copy. Save keeps that copy as displayed, while
// breeding starts from the original DNA.
const ages = el('age') as HTMLInputElement
function resetAge() {
  ages.max = String(Math.max(stageNames.length, level(d)))
  ages.value = String(level(d))
}
function project(n: number): DNA {
  return n === level(d)
    ? d
    : { ...d, generation: n - 1, mutation: n >= level(d) || unlocked(d.mutation, 1) ? d.mutation : undefined }
}
let draw = 0,
  pendingAge = 0,
  afresh = false
ages.oninput = () => update(false, true)
ages.onchange = () => {
  if (pendingAge) update()
}
// Changing a dragon leaves the camera where it is. Only another dragon is framed afresh, with `reset`,
// also when the next change comes before it was drawn.
function update(reset = false, scrubbing = false, hatched?: () => void) {
  if (posing) endPhoto()
  afresh ||= reset
  const n = ages.valueAsNumber
  const model = project(n)
  const stage = stageNames[n - 1] ?? 'Adult'
  ages.style.setProperty('--percent', ((n - 1) / (Number(ages.max) - 1)) * 100 + '%')
  ages.setAttribute('aria-valuetext', 'Level ' + n + ', ' + stage + (model === d ? '' : ', preview'))
  el('age-label').textContent = 'Lv ' + n + ' · ' + stage
  el('viewer').classList.toggle('forecast', model !== d)
  document.querySelector('h1')!.textContent = notes[key(model)]?.name ?? called(d)
  el('kin').hidden = !notes[key(model)]?.parents && !notes[key(d)]?.parents
  el('subtitle').innerHTML =
    icon(symbols[d.element]) + traits.element[d.element] + ' <b>·</b> ' + traits.body[d.body]
  el('subtitle').style.color = colors[d.element]
  el('level').textContent = model === d ? 'Level ' + level(d) : 'Preview'
  el('scale').textContent = '+' + Math.round(100 * (growth(d) - 1)) + '% size'
  el('scale').hidden = level(d) === 1 || model !== d
  el('rare').textContent = model.mutation ? '✦ ' + model.mutation : ''
  el('code').textContent =
    (d.generation ? 'GEN ' + d.generation + '  /  ' : '') + 'SEED ' + String(d.seed).padStart(6, '0')
  document.querySelectorAll<HTMLButtonElement>('.opts [data-key]').forEach((b) => {
    b.setAttribute(
      'aria-pressed',
      String(d.element === Number(b.dataset.i)),
    )
  })
  menus.forEach(options)
  for (const k of ranges) {
    const field = get(k)
    const n = amount(k),
      { min, max } = sliders[k]
    field.value = String(n)
    field.disabled = (optional(k) || k === 'span' || k === 'horns') && !adjusts(model, k)
    field.style.setProperty('--percent', ((n - min) / (max - min)) * 100 + '%')
    el(k + 'Val').textContent = field.disabled ? '—' : n + (min < 0 ? '°' : '%')
  }
  for (const b of el('lineup').querySelectorAll('button'))
    b.setAttribute('aria-pressed', String(b.dataset.key === key(original)))
  if (d.echo !== undefined && d.echo !== d.element)
    el('subtitle').innerHTML +=
      '<span style="color:' + colors[d.echo] + '"> + ' + traits.element[d.echo] + ' tail</span>'
  el('fields').style.setProperty('--tone', colors[d.element])
  rainbow('hue', (hue) => style({ ...model, hue }).skin)
  rainbow('iris', (iris) => style({ ...model, generation: 0, iris }).iris)
  updateSaved()
  icons()
  // Let the dragon itself appear before its previews.
  stock(450)
  cancelAnimationFrame(draw)
  view.invalidate()
  // Update the readout immediately. Skip intermediate mesh builds during a drag.
  clearTimeout(pendingAge)
  const render = () => {
    pendingAge = 0
    draw = requestAnimationFrame(async () => {
      const anew = afresh
      afresh = false
      if (!hatched) return view.show(model, anew)
      knock()
      if (await view.hatch(model, () => chime(model.element, !!model.mutation, true))) hatched()
    })
  }
  if (scrubbing) pendingAge = window.setTimeout(render, 110)
  else render()
}
function choose(v: DNA, reset = true) {
  original = v
  d = { ...v }
  resetAge()
  update(reset)
}
el('fields')
  .querySelectorAll<HTMLButtonElement>('[data-key]')
  .forEach(
    (b) =>
      (b.onclick = () => {
        d.element = Number(b.dataset.i)
        update()
      }),
  )
for (const k of ranges) {
  get(k).oninput = () => {
    const n = Number(get(k).value)
    if (optional(k) && n === knobs[k].rest && original[k] === undefined) delete d[k]
    else d[k] = n
    // A dragon takes a while to build, so wait for the drag to pause.
    update(false, true)
  }
  get(k).onchange = () => {
    if (pendingAge) update()
  }
}
const cache = new Map<string, string>()
const dialog = document.querySelector('dialog')!
function gallery(
  id: string,
  list: DNA[],
  onSelect?: (v: DNA, i: number) => void,
  unhatched = (_: number) => false,
  dress?: (b: HTMLButtonElement, v: DNA, i: number) => void,
) {
  const section = el(id)
  section.replaceChildren()
  list.forEach((v, i) => {
    const b = document.createElement('button'),
      img = new Image(),
      k = key(v)
    section.append(b)
    b.dataset.key = k
    const whole = unhatched(i)
    b.classList.toggle('egg', whole)
    b.title = whole ? 'Tap to hatch' : called(v)
    b.setAttribute('aria-label', whole ? 'Hatch egg ' + (i + 1) : label(v))
    if (v.mutation && !whole) {
      b.classList.add('mutant')
      b.title += ' · ' + v.mutation
      const mark = document.createElement('small')
      mark.textContent = '✦ Rare'
      b.append(mark)
    }
    b.setAttribute('aria-pressed', String(k === key(original)))
    b.style.setProperty('--tone', colors[v.element])
    b.onclick = () => {
      if (onSelect) {
        onSelect(v, i)
        if (dialog.open) dialog.close()
        return
      }
      if (id === 'collection' && !batch.some((item) => key(item) === k)) {
        extra = extra.map((item) => (key(item) === k ? batch[5] : item))
        batch = [v, ...batch.slice(0, 5)]
        gallery('lineup', batch)
      }
      choose(v)
      if (id === 'lineup' && studyIndex >= 0 && portraitStudies.includes(v)) {
        ages.value = '8'
        update()
      }
      dialog.close()
    }
    img.alt = whole ? '' : called(v)
    b.append(img)
    if (dress) dress(b, v, i)
    else if (id === 'collection') {
      b.append(dialog.classList.contains('atlas') ? name(v) : label(v))
      if (dialog.classList.contains('atlas')) {
        const desc = document.createElement('span')
        desc.textContent = descriptions[i]
        b.append(desc)
      }
    }
    const render = async () => {
      if (!b.isConnected || (id === 'collection' && !dialog.open)) return
      img.src = whole ? view.eggThumb(v) : await picture(v)
      img.hidden = false
    }
    // Leave the frame empty until its portrait is ready.
    img.hidden = whole || !cache.has(k)
    if (cache.has(k) && !whole) img.src = cache.get(k)!
    else queue.push(render)
  })
  if (!list.length)
    section.textContent =
      id === 'collection' && saved.length
        ? 'No saved dragon matches.'
        : 'Save a dragon in the studio to keep its traits here.'
  pump()
}
const queue: (() => Promise<void>)[] = []
let busy = false
function pump() {
  if (!busy && queue.length) {
    busy = true
    requestAnimationFrame(async () => {
      try {
        await queue.shift()?.()
      } finally {
        busy = false
        pump()
      }
    })
  }
}
const descriptions = [
  'Shaggy coat · Bat wings',
  'Upright · Paddle tail',
  'Golden plumage · Crown',
  'Rhino armor · Stone hammer',
  'Sky serpent · Floating gems',
  'Striking arms · Opal shell',
  'Lion mane · Sliding claws',
  'Glass lure · Glowing flanks',
  'Basalt crater · Lava',
  'Living forest · Mushrooms',
]
el('growth').onclick = () => {
  el('collection').hidden = true
  el('more').hidden = true
  el('progression').hidden = false
  el('dialog-title').textContent = called(d) + ' · Growth preview'
  el('mutation-guide').textContent =
    'From level ' +
    mutationLevel +
    ', each offspring has an ' +
    mutationChance * 100 +
    '% chance of twin tails, a solar halo or seraph wings. A rare coat (albino, midnight or gilded) has a ' +
    coatChance * 100 +
    '% chance at any level. A parent’s mutation has a ' +
    inheritanceChance * 100 +
    '% chance to pass down first.'
  const now = level(d)
  const stages = [1, 2, now > 2 && now < 8 ? now : 4, Math.max(8, now)]
  const rows = stages.map(project)
  el('portraits').replaceChildren()
  dialog.showModal()
  const cards = rows.map((row) => {
    const card = document.createElement('button')
    card.onclick = () => {
      ages.value = String(level(row))
      dialog.close()
      update()
    }
    card.classList.toggle('actual', level(row) === now)
    const img = new Image()
    img.style.visibility = 'hidden'
    img.alt = traits.body[d.body] + ' at level ' + level(row)
    const caption = document.createElement('span')
    caption.textContent = 'Level ' + level(row) + ' · ' + (stageNames[level(row) - 1] ?? 'Adult')
    card.append(img, caption)
    el('portraits').append(card)
    return img
  })
  void view.portraits(rows).then((urls) =>
    cards.forEach((img, i) => {
      img.src = urls[i]
      img.style.visibility = ''
    }),
  )
}
const comparisons = comparison(el('comparison'), view.study, picture, (v, age, face) => {
  dialog.close()
  loadInStudio(v)
  ages.value = String(age)
  update()
  for (const [id, on] of [
    ['light', true],
    ['portrait', face],
    ['silhouette', false],
  ] as const) {
    if (el(id).getAttribute('aria-pressed') !== String(on)) el(id).click()
  }
})
el('growth-gallery').onclick = () => {
  el('dialog-title').textContent = 'Growth gallery'
  el('more').hidden = el('collection').hidden = true
  dialog.classList.add('comparing')
  dialog.showModal()
  comparisons.open()
}
dialog.addEventListener('close', () => {
  comparisons.close()
  document.body.append(el('status'))
  leaveCard()
  dialog.classList.remove('comparing')
  el('collection').hidden = false
  el('progression').hidden = true
  el('portraits').replaceChildren()
  dialog.classList.remove('atlas', 'mating')
  el('mates').hidden = true
  el('guide').hidden = true
  el('import').hidden = el('backup').hidden = true
  el('shelf').hidden = el('book').hidden = el('family').hidden = true
  if (location.hash === '#atlas' || location.hash === '#growth-gallery') location.hash = ''
})
el('atlas').onclick = () => {
  el('guide').hidden = false
  el('dialog-title').textContent = 'Dragon atlas'
  el('more').hidden = true
  dialog.classList.add('atlas')
  dialog.showModal()
  gallery('collection', atlas, loadInStudio)
}
function openGallery(isSaved: boolean) {
  el('dialog-title').textContent = isSaved ? 'Saved dragons' : 'Dragon gallery'
  el('more').hidden = isSaved
  el('import').hidden = el('backup').hidden = !isSaved
  dialog.showModal()
  if (isSaved) return shelve(false)
  gallery('collection', [...batch, ...extra], picked())
}
const picked = () =>
  crossing
    ? (v: DNA) => {
        studioMode()
        loadInStudio(v)
      }
    : undefined
// The Saved window has two shelves: the dragons, which can be searched and
// sorted, and the discovery book.
const search = el('search') as HTMLInputElement,
  sorts = el('sort').querySelectorAll('button')
let order = 'new'
let siftElement = -1,
  siftRare = false
function sifted() {
  const words = search.value.toLowerCase().split(/\s+/).filter(Boolean)
  const list = saved.filter((v) => {
    const text = [called(v), name(v), traits.body[v.body], v.mutation ?? ''].join(' ').toLowerCase()
    return (
      (siftElement < 0 || v.element === siftElement) &&
      (!siftRare || !!v.mutation) &&
      words.every((w) => text.includes(w))
    )
  })
  const by: Record<string, (a: DNA, b: DNA) => number> = {
    level: (a, b) => level(b) - level(a),
    name: (a, b) => called(a).localeCompare(called(b)),
    body: (a, b) => traits.body[a.body].localeCompare(traits.body[b.body]) || a.element - b.element,
  }
  return by[order] ? list.sort(by[order]) : list
}
function shelve(book: boolean) {
  el('shelf').hidden = false
  el('shelf').classList.toggle('reading', book)
  el('show-saved').setAttribute('aria-pressed', String(!book))
  el('show-book').setAttribute('aria-pressed', String(book))
  el('progress').textContent = found.size + '/' + pages.length
  el('collection').hidden = book
  el('book').hidden = !book
  if (book) return openBook()
  for (const [i, b] of [...el('sift-element').children].entries())
    b.setAttribute('aria-pressed', String(i === siftElement))
  el('sift-rare').setAttribute('aria-pressed', String(siftRare))
  gallery('collection', sifted(), picked())
}
el('sift-element').innerHTML = traits.element
  .map(
    (e, i) =>
      `<button style="--tone:${colors[i]}" title="${e}" aria-label="${e}" aria-pressed="false">${icon(symbols[i])}</button>`,
  )
  .join('')
for (const [i, b] of [...el('sift-element').children].entries())
  (b as HTMLElement).onclick = () => {
    siftElement = siftElement === i ? -1 : i
    shelve(false)
  }
el('sift-rare').onclick = () => {
  siftRare = !siftRare
  shelve(false)
}
search.oninput = () => shelve(false)
for (const b of sorts)
  b.onclick = () => {
    order = b.dataset.value!
    for (const other of sorts) other.setAttribute('aria-pressed', String(other === b))
    shelve(false)
  }
el('show-saved').onclick = () => shelve(false)
el('show-book').onclick = () => shelve(true)

function portrait(v: DNA) {
  const img = new Image()
  img.alt = ''
  img.style.visibility = 'hidden'
  queue.push(async () => {
    if (!img.isConnected || !dialog.open) return
    img.src = await picture(v)
    img.style.visibility = ''
  })
  return img
}
// Undiscovered pages show only a silhouette.
function openBook() {
  el('book-bodies').replaceChildren(
    ...bases.map((v, body) => {
      const card = document.createElement('div')
      const have = traits.element.map((_, i) => found.has(body + '-' + i))
      card.className = have.some(Boolean) ? 'page' : 'page unknown'
      const marks = document.createElement('div')
      marks.innerHTML = traits.element
        .map(
          (e, i) =>
            `<span class="${have[i] ? 'got' : ''}" style="--tone:${colors[i]}" title="${e}${have[i] ? '' : ', not found yet'}">${icon(symbols[i])}</span>`,
        )
        .join('')
      const title = document.createElement('strong')
      title.textContent = have.some(Boolean) ? traits.body[body] : '???'
      card.append(portrait(v), title, marks)
      return card
    }),
  )
  el('book-rare').replaceChildren(
    ...mutations.map((mutation, i) => {
      const card = document.createElement('div')
      card.className = found.has(mutation) ? 'page' : 'page unknown'
      const title = document.createElement('strong')
      title.textContent = found.has(mutation) ? mutation : '???'
      const hint = document.createElement('small')
      hint.textContent = unlocked(mutation, 1) ? 'Any clutch' : 'From level ' + mutationLevel
      card.append(portrait({ ...bases[[10, 0, 1, 11, 10, 0][i]], generation: 7, mutation }), title, hint)
      return card
    }),
  )
  icons()
  pump()
}

// Three generations at a time. Choosing an ancestor moves the tree to it.
const trail: string[] = []
function openFamily(k: string) {
  const v = dragonOf(k)
  el('collection').hidden = el('more').hidden = true
  el('family').hidden = false
  el('dialog-title').textContent = called(v) + ' · Family tree'
  const tree = (id: string, depth: number): HTMLElement => {
    const branch = document.createElement('div')
    branch.className = 'branch'
    const who = dragonOf(id),
      card = document.createElement('button')
    card.style.setProperty('--tone', colors[who.element])
    card.classList.toggle('mutant', !!who.mutation)
    const title = document.createElement('strong'),
      about = document.createElement('small')
    title.textContent = called(who)
    about.textContent = 'Lv ' + level(who) + ' · ' + traits.body[who.body]
    card.append(portrait(who), title, about)
    if (depth) {
      card.onclick = () => {
        trail.push(k)
        openFamily(id)
      }
    } else card.disabled = true
    branch.append(card)
    const parents = notes[id]?.parents
    if (parents && depth < 2) {
      const pair = document.createElement('div')
      pair.className = 'pair'
      pair.append(...parents.map((p) => tree(p, depth + 1)))
      branch.append(pair)
    }
    return branch
  }
  el('tree').replaceChildren(tree(k, 0))
  el('family-note').textContent = notes[k]?.parents
    ? 'Choose an ancestor to follow its line.'
    : 'This dragon starts its line. No parents are recorded.'
  if (trail.length) {
    const back = document.createElement('button')
    back.textContent = '← Back to ' + called(dragonOf(trail.at(-1)!))
    back.onclick = () => openFamily(trail.pop()!)
    el('family-note').append(' ', back)
  }
  el('family-open').onclick = () => {
    dialog.close()
    if (crossing) studioMode()
    loadInStudio(v)
  }
  el('family-breed').onclick = () => {
    dialog.close()
    court(v)
  }
  if (!dialog.open) dialog.showModal()
  pump()
}
el('kin').onclick = () => {
  const shown = key(project(ages.valueAsNumber))
  trail.length = 0
  openFamily(notes[shown]?.parents ? shown : key(d))
}
// Rename a saved dragon where its name stands.
const rename = el('rename') as HTMLInputElement
el('edit-name').onclick = () => {
  const title = document.querySelector('h1')!
  rename.value = title.textContent!
  title.hidden = el('edit-name').hidden = true
  rename.hidden = false
  rename.focus()
  rename.select()
}
function endRename(apply: boolean) {
  if (rename.hidden) return
  rename.hidden = true
  document.querySelector('h1')!.hidden = false
  const v = project(ages.valueAsNumber),
    k = key(v),
    wish = tidy(rename.value)
  if (apply) {
    const { name: _, ...rest } = notes[k] ?? {}
    // An empty field gives the dragon its own name back.
    notes[k] = wish && wish !== name(v) ? { ...rest, name: wish } : rest
    keepNotes()
  }
  update()
}
rename.onblur = () => endRename(true)
rename.onkeydown = (event) => {
  if (event.key === 'Enter') endRename(true)
  if (event.key === 'Escape') endRename(false)
}
el('saved').onclick = () => openGallery(true)
el('compare').onclick = () => openGallery(false)
el('more').onclick = () => {
  shuffle()
  gallery('collection', [...batch, ...extra])
}
el('close').onclick = () => dialog.close()
el('tab').onclick = () => {
  if (posing) endPhoto()
  if (crossing) studioMode()
  else view.fit()
}
function store(next: DNA[]) {
  try {
    localStorage.setItem(storage, JSON.stringify(next))
  } catch {
    notify('Browser storage is unavailable or full.')
    return false
  }
  saved = next
  for (const v of saved) for (const p of finds(v)) found.add(p)
  keepNotes()
  updateSaved()
  return true
}
const count = (n: number) => n + (n === 1 ? ' dragon' : ' dragons')
el('backup').onclick = () => {
  if (!saved.length) return notify('Save a dragon first.')
  const url = URL.createObjectURL(new Blob([pack(saved, { notes: lineage(notes, saved.map(key)), found: [...found] })], { type: 'application/json' }))
  const file = document.createElement('a')
  file.download = 'dragon-lab-collection.json'
  file.href = url
  file.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
const picker = el('backup-file') as HTMLInputElement
el('import').onclick = () => picker.click()
picker.onchange = async () => {
  const file = picker.files?.[0]
  if (!file) return
  if (file.type.startsWith('image/')) {
    picker.value = ''
    return loadCard(file)
  }
  const copy = unpack(await file.text())
  // Clear it, so choosing the same file again still counts as a change.
  picker.value = ''
  if (!copy) return notify('This file is not a Dragon Lab backup.')
  const next = unique([...saved, ...copy.dragons])
  const added = next.length - saved.length
  // Names already given here win over those in the file.
  for (const [k, note] of Object.entries(clean(copy.notes)))
    notes[k] = { ...note, ...notes[k] }
  for (const p of known(copy.found)) found.add(p)
  if (!store(next)) return
  if (!el('shelf').hidden) shelve(!el('book').hidden)
  notify(
    (added ? 'Added ' + count(added) : 'Nothing new to add') +
      (copy.skipped ? ', skipped ' + copy.skipped + ' unreadable' : '') +
      '.',
  )
}
el('share').onclick = async () => {
  const shown = project(ages.valueAsNumber)
  const url = location.href.split('#')[0] + link(shown)
  try {
    await navigator.clipboard.writeText(url)
    notify('Link to ' + called(shown) + ' copied.')
  } catch {
    location.hash = link(shown)
    notify('Copy the link from the address bar.')
  }
}
// Open a dragon that arrived as a link, on load or pasted into an open tab.
function welcome() {
  if (!linked(location.hash)) return
  const guest = open(location.hash)
  if (!guest) return notify('This dragon link is damaged.')
  if (key(guest) === key(project(ages.valueAsNumber))) return
  if (dialog.open) dialog.close()
  if (crossing) studioMode()
  loadInStudio(guest)
}
window.addEventListener('hashchange', welcome)
// Links to a screen work on load and in an open tab.
function visit() {
  const to = ['combine', 'atlas', 'growth-gallery', 'photo', 'card', 'arena-open'].find((id) => location.hash === '#' + id.split('-open')[0])
  if (!to) return
  const enter = () => {
    if (to !== 'combine' || !crossing) el(to).click()
  }
  if (!dialog.open) return enter()
  dialog.addEventListener('close', enter, { once: true })
  dialog.close()
}
window.addEventListener('hashchange', visit)
el('save').onclick = () => {
  const shown = project(ages.valueAsNumber)
  const next = saved.some((v) => key(v) === key(shown))
    ? saved.filter((v) => key(v) !== key(shown))
    : [{ ...shown }, ...saved]
  // Saved at another level, it is still the same dragon.
  if (shown !== d && notes[key(d)]) notes[key(shown)] ??= { ...notes[key(d)] }
  if (store(next)) {
    if (el('save').classList.contains('active')) {
      void view.celebrate()
      chime(shown.element, !!shown.mutation)
    }
    if (shown !== d)
      notify(
        (el('save').classList.contains('active') ? 'Saved ' : 'Removed ') +
          called(d) +
          ' at level ' +
          level(shown),
      )
  }
}
el('reset').onclick = () => choose(original, false)
el('fit').onclick = () => view.portrait(false)
el('download').onclick = () => {
  if (posing) return void shoot()
  void view.exportPNG(plainName(called(d)) + '-' + d.seed)
}
el('portrait').onclick = () => view.portrait(el('portrait').getAttribute('aria-pressed') !== 'true')
for (const k of ['walk', 'rotate', 'silhouette', 'light', 'fidelity'] as const)
  el(k).onclick = () => {
    const enabled = el(k).getAttribute('aria-pressed') !== 'true'
    if (enabled) {
      // A still exposure and either of these viewing modes are exclusive.
      const reset =
        k === 'fidelity'
          ? (['rotate', 'silhouette'] as const)
          : k === 'rotate' || k === 'silhouette'
            ? (['fidelity'] as const)
            : []
      for (const id of reset) if (el(id).getAttribute('aria-pressed') === 'true') el(id).click()
    }
    el(k).setAttribute('aria-pressed', String(enabled))
    view[k](enabled)
  }
el('generate').onclick = () => {
  const v = fresh()
  discover(v)
  batch = [v, ...batch.slice(0, 5)]
  choose(v)
  gallery('lineup', batch)
}
el('shuffle').onclick = shuffle
function shuffle() {
  const start = Math.floor(Math.random() * traits.body.length)
  const rows = Array.from({ length: 12 }, (_, i) => ({
    ...fresh(),
    body: (i + start) % traits.body.length,
    element: i % 5,
  }))
  batch = rows.slice(0, 6)
  extra = rows.slice(6)
  gallery('lineup', batch)
}
let crossing = false,
  working = d,
  parents: { A: DNA; B: DNA } = { A: d, B: starters[1] },
  element = 2,
  round = 0,
  selected = 0
let family: Cross[] = []
// A pair is under way. It returns after a reload.
let begun = false,
  luck = 1
const kept = recall(stash(storage + ':line'))
if (kept) {
  parents = { A: kept.a, B: kept.b }
  element = kept.element
  round = kept.round
  luck = kept.luck
  begun = true
}
const dice = () => Math.floor(Math.random() * 1e6)
function keepLine() {
  try {
    localStorage.setItem(
      storage + ':line',
      JSON.stringify(keep({ a: parents.A, b: parents.B, element, round, luck })),
    )
  } catch {
    return notify('Browser storage is unavailable or full.')
  }
  keepNotes()
}
// Traits assigned to a parent apply to every sibling.
let picks: Picks = {}
const previous: DNA[] = []
const label = (v: DNA) => called(v) + ' · Lv ' + level(v) + (v.mutation ? ' · ' + v.mutation : '')
async function picture(v: DNA) {
  const k = key(v)
  if (!cache.has(k)) {
    const url = await view.thumb(v)
    if (cache.size > 140) cache.delete(cache.keys().next().value!)
    cache.set(k, url)
    return url
  }
  return cache.get(k)!
}
function loadInStudio(v: DNA) {
  if (!batch.some((item) => key(item) === key(v))) batch = [v, ...batch.slice(0, 5)]
  choose(v)
  gallery('lineup', batch)
}
function mode(on: boolean) {
  slide(false)
  document.body.classList.remove('hatching')
  crossing = on
  if (location.protocol !== 'file:')
    history.replaceState(null, '', location.pathname + location.search + (on ? '#combine' : ''))
  // A file can only change its fragment. Leaving one behind would deaden the link.
  else if (on || location.hash) location.replace(on ? '#combine' : '#')
  el('tab').classList.toggle('chosen', !on)
  el('combine').classList.toggle('chosen', on)
  arrange()
}
// Studio, Combine and Photo share the viewer. Each brings a tray and a panel.
function arrange() {
  const breeding = crossing && !posing
  el('line').hidden = !crossing
  el('brood').hidden = el('breeding').hidden = !breeding
  el('explore').hidden = el('studio-controls').hidden = crossing || posing
  el('poses').hidden = el('photo-controls').hidden = !posing
  document.body.classList.toggle('breeding', breeding)
  document.body.classList.toggle('posing', posing)
  if (!el('studio-controls').hidden) stock(450)
}
// Photo mode: hold a pose, turn the dragon, pick a frame and export it.
const shot: Shot = { pose: 'regal', scene: 'stage', shape: 'square' }
function choices(id: string, list: [string, string][], key: 'scene' | 'shape') {
  el(id).replaceChildren(
    ...list.map(([value, title]) => {
      const b = document.createElement('button'),
        swatch = document.createElement('i')
      swatch.className = key + ' ' + value
      b.dataset.value = value
      b.append(swatch, title)
      b.onclick = () => {
        if (shooting) return
        if (key === 'scene') shot.scene = value as Scene
        else shot.shape = value as Shape
        showShot()
      }
      return b
    }),
  )
}
choices('shapes', Object.entries(shapes).map(([k, v]) => [k, v.title]), 'shape')
choices('scenes', Object.entries(scenes), 'scene')
// Poses of the whole body and close-ups of the head take turns in the list.
const kindOf = (name: PoseName): Focus => (closeOf(name) ? 'face' : 'body')
for (const b of el('pose-kinds').querySelectorAll('button'))
  b.onclick = () => {
    const kind = b.dataset.value as Focus
    if (shooting || kind === kindOf(shot.pose)) return
    shot.pose = kind === 'face' ? 'gaze' : 'regal'
    showShot()
    el('pose-list').scrollLeft = 0
  }
function showShot() {
  view.photo({ ...shot })
  for (const [id, value] of [['pose-list', shot.pose], ['pose-kinds', kindOf(shot.pose)], ['shapes', shot.shape], ['scenes', shot.scene]])
    for (const b of el(id).querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.value === value))
  for (const b of el('pose-list').querySelectorAll('button'))
    b.hidden = kindOf(b.dataset.value as PoseName) !== kindOf(shot.pose)
  const [w, h] = shapes[shot.shape].size
  el('shoot').title = w + ' × ' + h + ' pixels'
}
// A picture button for every pose. The answer fills in a picture once it is drawn.
function poseTiles(id: string, model: DNA, names: PoseName[], pick: (name: PoseName) => void) {
  const pictures = new Map<PoseName, HTMLImageElement>()
  el(id).replaceChildren(
    ...names.map((name) => {
      const b = document.createElement('button'),
        img = new Image()
      b.dataset.value = name
      b.classList.toggle('near', !!closeOf(name))
      b.style.setProperty('--tone', colors[model.element])
      img.alt = ''
      img.style.visibility = 'hidden'
      pictures.set(name, img)
      b.append(img, poses[name].title)
      b.onclick = () => pick(name)
      return b
    }),
  )
  return (name: PoseName, url: string) => {
    const img = pictures.get(name)!
    img.src = url
    img.style.visibility = ''
  }
}
let sitting = 0,
  shooting = false
function startPhoto() {
  if (posing || document.body.classList.contains('hatching')) return
  // These modes show something other than a posed dragon.
  for (const id of ['silhouette', 'rotate', 'walk']) if (el(id).getAttribute('aria-pressed') === 'true') el(id).click()
  slide(false)
  posing = true
  const id = ++sitting,
    model = project(ages.valueAsNumber),
    names = posesOf(model)
  if (!names.includes(shot.pose)) shot.pose = 'regal'
  const drawn = poseTiles('pose-list', model, names, (name) => {
    if (shooting) return
    shot.pose = name
    showShot()
  })
  arrange()
  showShot()
  el('pose-list').querySelector<HTMLElement>('[aria-pressed=true]')?.focus({ preventScroll: true })
  void view.stances(model, names, (name, url) => {
    if (!posing || id !== sitting) return false
    drawn(name, url)
    return true
  })
}
function endPhoto() {
  posing = false
  // The link works again after leaving.
  if (location.hash === '#photo') location.hash = ''
  arrange()
  view.photo()
}
async function shoot() {
  const button = el('shoot'),
    text = button.querySelector('span')!
  if (shooting) return
  // The picture keeps its settings until it is done. Disabling would drop the focus.
  shooting = true
  button.setAttribute('aria-disabled', 'true')
  try {
    const name = plainName(called(project(ages.valueAsNumber)))
    const done = await view.photograph(name + '-' + poses[shot.pose].title.replace(' ', '-'), (n) => {
      text.textContent = 'Rendering ' + n + '/16'
    })
    if (done) notify('Picture exported, ' + shapes[shot.shape].size.join(' × ') + '.')
  } finally {
    shooting = false
    button.removeAttribute('aria-disabled')
    text.textContent = 'Export PNG'
  }
}
el('photo').onclick = startPhoto
el('photo-done').onclick = endPhoto
el('shoot').onclick = () => void shoot()
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && posing && !dialog.open) endPhoto()
})
const plainName = (name: string) => name.replace(/[^\p{L}\p{N} _-]/gu, '')
// The card window shows a finished card of the dragon on display, and takes
// cards back in. `deal` counts the cards, so a late one never replaces a newer.
let deal = 0,
  dealt: { face: HTMLCanvasElement; name: string } | undefined,
  looking: object | undefined,
  stopCamera: (() => void) | undefined
const cardHint = 'The teeth around the card hold the whole dragon. Load or paste the picture, or a sharp photo of a printed card, and it comes back to life.'
// The card lies face down while it is painted, swaying a little, and turns over
// when it is done.
const leaf = el('card-leaf')
let sway: Animation | undefined, backed: Promise<void> | undefined
function turn(up: boolean, label = 'A card, face down') {
  if (sway) {
    // Carry on from wherever the sway has got to.
    if (dialog.open) sway.commitStyles()
    sway.cancel()
    sway = undefined
    void leaf.offsetWidth
    leaf.style.rotate = leaf.style.translate = ''
  }
  leaf.classList.toggle('up', up)
  leaf.setAttribute('aria-label', label)
}
const turned = () => Promise.all(leaf.getAnimations().map((a) => a !== sway && a.finished.catch(() => {})))
function idle() {
  if (still.matches || sway || !el('card-finder').hidden) return
  const at = (y: number, lift: number) => ({ rotate: `y ${y}deg`, translate: `0 ${lift}px` })
  sway = leaf.animate([at(0, 0), at(9, -4), at(0, 0), at(-9, -4), at(0, 0)], { duration: 5200, iterations: Infinity, easing: 'ease-in-out' })
}
function openCard() {
  if (document.body.classList.contains('hatching')) return
  if (posing) endPhoto()
  const v = { ...project(ages.valueAsNumber) },
    name = notes[key(v)]?.name ?? called(d),
    card: Card = { dragon: v, name },
    names = posesOf(v)
  el('dialog-title').textContent = 'Dragon card'
  el('collection').hidden = el('more').hidden = true
  el('card-room').hidden = false
  el('card-camera').hidden = !navigator.mediaDevices?.getUserMedia
  el('card-paste').hidden = !navigator.clipboard?.read
  dialog.classList.add('carding')
  tell(cardHint)
  dialog.showModal()
  backed ??= paintBack(el('card-back') as HTMLCanvasElement)
  const drawn = poseTiles('card-poses', v, names, (pose) => void show(pose))
  const show = async (pose: PoseName) => {
    const id = ++deal,
      save = el('card-save'),
      text = save.querySelector('span')!
    closeCamera()
    for (const b of el('card-poses').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.value === pose))
    save.setAttribute('aria-disabled', 'true')
    text.textContent = 'Painting…'
    turn(false)
    const down = turned().then(() => id === deal && idle())
    const sitting = await view.sitting(v, pose, portraitSize, (n) => {
      if (id === deal && n) text.textContent = 'Painting ' + Math.round((100 * n) / (closeOf(pose) ? closeExposures : exposures)) + '%'
      return id === deal
    })
    if (!sitting) return
    const face = document.createElement('canvas')
    await Promise.all([paintCard(face, card, sitting), backed, down])
    if (id !== deal) return
    leaf.querySelector('.front')?.remove()
    face.className = 'front'
    leaf.append(face)
    dealt = { face, name: plainName(name) + '-card' }
    save.removeAttribute('aria-disabled')
    text.textContent = 'Download card'
    // The large picture has to reach the screen before it can turn smoothly.
    for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame)
    if (id !== deal) return
    turn(true, 'Card of ' + name)
    await turned()
  }
  const mine = show(cardPose(v))
  el('card-poses').scrollLeft = el('card-poses').scrollTop = 0
  el('card-poses').querySelector<HTMLElement>('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' })
  void mine.then(() => {
    const room = opened
    return view.stances(v, names, (pose, url) => {
      if (!dialog.open || room !== opened) return false
      drawn(pose, url)
      return true
    })
  })
}
// Every visit to the window. Pictures drawn for an earlier one are dropped.
let opened = 0
function tell(text: string, trouble = false) {
  el('card-note').textContent = text
  el('card-note').classList.toggle('trouble', trouble)
  // On a small phone the note may lie below the edge of the window.
  if (trouble) el('card-note').scrollIntoView({ block: 'nearest' })
}
function closeCamera() {
  stopCamera?.()
  stopCamera = undefined
  clearTimeout(freed)
  if (!el('card-finder').hidden) {
    finder(false)
    sway?.play()
    if (dialog.open && !leaf.classList.contains('up')) idle()
  }
  el('card-camera').setAttribute('aria-pressed', 'false')
  el('card-camera').querySelector('span')!.textContent = 'Camera'
}
function leaveCard() {
  deal++
  opened++
  dealt = undefined
  closeCamera()
  el('card-room').hidden = true
  dialog.classList.remove('carding')
  turn(false)
  leaf.querySelector('.front')?.remove()
  el('card-poses').replaceChildren()
  if (location.hash === '#card') location.hash = ''
}
el('card').onclick = openCard
el('card-save').onclick = async () => {
  if (!dealt || el('card-save').hasAttribute('aria-disabled')) return
  const { face, name } = dealt,
    file = await cardFile(face)
  if (!file) return tell('This browser could not make the picture. Try again.', true)
  const link = document.createElement('a'),
    url = URL.createObjectURL(file)
  link.download = name + '.png'
  link.href = url
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
  tell('Card saved as a picture. It prints at the size of a playing card, 63 × 89 mm.')
}
const troubles: Record<Extract<Glimpse, string>, string> = {
  'no picture': 'This file is not a picture I can open. Try a PNG or JPEG.',
  'no code': 'I can’t find a dragon card in this picture. All four corners have to be in it.',
  blurry: 'I can see a card but can’t read its teeth. Try a sharper picture, closer and in good light.',
  newer: 'This card comes from a newer Dragon Lab.',
  older: 'This card is from an older Dragon Lab and can’t be loaded anymore.',
  damaged: 'The teeth on this card are damaged, so its dragon can’t be loaded.',
}
// Bring in the dragon from a card, as a link does: on show, but not saved.
function admit({ dragon, name }: Card) {
  if (dialog.open) dialog.close()
  if (posing) endPhoto()
  if (crossing) studioMode()
  const k = key(dragon)
  // A name already given here wins over the one on the card.
  if (name && !notes[k]?.name) notes[k] = { ...notes[k], name }
  loadInStudio(dragon)
  notify(called(dragon) + ' came out of the card.' + (saved.some((v) => key(v) === k) ? '' : ' Press Save to keep it.'), 4200)
}
async function loadCard(file: Blob) {
  const say = (text: string, trouble = false) => (el('card-room').hidden ? notify(text, 4200) : tell(text, trouble))
  say('Reading the card…')
  await new Promise((done) => setTimeout(done, 30))
  const glimpse = await readPicture(file)
  if (typeof glimpse === 'string') return say(troubles[glimpse], true)
  admit(glimpse)
}
const cardPicker = el('card-file') as HTMLInputElement
el('card-open').onclick = () => {
  closeCamera()
  cardPicker.click()
}
cardPicker.onchange = () => {
  const file = cardPicker.files?.[0]
  cardPicker.value = ''
  if (file) void loadCard(file)
}
// A copied picture comes in with the button or the keyboard.
function paste(file?: Blob) {
  closeCamera()
  if (file) void loadCard(file)
  else tell('There is no picture to paste. Copy a dragon card first.', true)
}
el('card-paste').onclick = async () => {
  const room = opened
  let file: Blob | undefined
  try {
    for (const item of await navigator.clipboard.read()) {
      const type = item.types.find((t) => t.startsWith('image/'))
      if (type) file ??= await item.getType(type)
    }
  } catch {
    if (room !== opened) return
    closeCamera()
    return tell('The browser did not let me paste. Allow it for this page, or choose Picture instead.', true)
  }
  // The window may have closed while the browser asked for permission.
  if (room === opened) paste(file)
}
window.addEventListener('paste', (event) => {
  if (el('card-room').hidden) return
  event.preventDefault()
  paste([...(event.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/')))
})
// The camera takes over the window: hints in the picture, steps beside it, and
// nothing painted behind it.
let freed = 0
function finder(on: boolean) {
  el('card-finder').hidden = el('card-steps').hidden = !on
  el('card-room').classList.toggle('scanning', on)
  view.rest(on)
  if (on) guideBy({ step: 0, tip: 'Allow the camera if your browser asks', corners: [], whole: false })
}
function guideBy({ step, tip, corners, whole }: Advice, found = false) {
  const box = el('card-finder')
  box.classList.toggle('whole', whole)
  box.classList.toggle('found', found)
  if (el('card-tip').textContent !== tip) el('card-tip').textContent = tip
  for (const [i, row] of [...el('card-steps').children].entries()) {
    row.classList.toggle('done', found || i < step)
    if (!found && i === step) row.setAttribute('aria-current', 'step')
    else row.removeAttribute('aria-current')
  }
  const video = el('card-video') as HTMLVideoElement,
    trace = el('card-trace'),
    at = corners.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
  trace.setAttribute('viewBox', `0 0 ${video.videoWidth || 1} ${video.videoHeight || 1}`)
  // Round dots of one size on screen, however large the camera's picture is.
  trace.innerHTML = (whole ? `<polygon points="${at.join(' ')}"/>` : '') + at.map((p) => `<path d="M${p}h0"/>`).join('')
}
el('card-camera').onclick = async () => {
  if (el('card-camera').getAttribute('aria-pressed') === 'true') {
    closeCamera()
    return tell(cardHint)
  }
  const room = opened,
    video = el('card-video') as HTMLVideoElement,
    // Tells this look through the camera from a later one.
    look = {}
  looking = look
  el('card-camera').setAttribute('aria-pressed', 'true')
  el('card-camera').querySelector('span')!.textContent = 'Stop'
  tell('')
  sway?.pause()
  finder(true)
  try {
    let advise: ReturnType<typeof coach> | undefined
    const stop = await watch(video, ({ glimpse, ...sight }) => {
      if (looking !== look) return true
      const now = performance.now()
      advise ??= coach(now)
      if (glimpse && typeof glimpse !== 'string') {
        // Show for a moment that it worked, on the picture that did it.
        video.pause()
        guideBy({ step: 2, tip: 'Here comes your dragon!', corners: sight.ring ?? [], whole: true }, true)
        freed = window.setTimeout(() => {
          closeCamera()
          admit(glimpse)
        }, 600)
        return true
      }
      guideBy(advise({ ...sight, trouble: glimpse && troubles[glimpse] }, now))
      return false
    })
    // The window may have closed while the browser asked for permission.
    if (looking !== look || room !== opened || el('card-finder').hidden) stop()
    else stopCamera = stop
  } catch (error) {
    if (looking !== look || room !== opened) return
    closeCamera()
    const refused = error instanceof DOMException && error.name === 'NotAllowedError'
    tell(
      refused
        ? 'The camera is blocked. Allow it for this page in your browser, or choose a picture instead.'
        : 'The camera is not available here. Choose a picture instead.',
      true,
    )
  }
}
// A card can also be dropped anywhere on the page.
window.addEventListener('dragover', (event) => {
  if (event.dataTransfer?.types.includes('Files')) event.preventDefault()
})
window.addEventListener('drop', (event) => {
  const file = event.dataTransfer?.files[0]
  if (!file) return
  event.preventDefault()
  void loadCard(file)
})
function studioMode() {
  mode(false)
  d = working
  resetAge()
  update(true)
}
function unique(rows: DNA[]) {
  return [...new Map(rows.map((v) => [key(v), v])).values()]
}
// The line behind a dragon, oldest first. Parent A carries it.
function chain(v: DNA) {
  const line = [key(v)]
  for (let next; (next = notes[line[0]]?.parents?.[0]); ) line.unshift(next)
  return line
}
const about = (v: DNA) => traits.element[v.element] + ' ' + traits.body[v.body]
const features = (v: DNA) =>
  (['crown', 'wings', 'tail'] as const)
    .filter((k) => traits[k][v[k]] !== 'None')
    .map((k) => traits[k][v[k]] + ' ' + k)
    .join(', ')

// Parents come from four shelves. Base breeds take any element, and on the other
// shelves the same buttons filter.
type Shelf = 'base' | 'saved' | 'line' | 'wild'
type Seat = {
  title: string
  note: string
  partner: DNA
  // Offer the mate of the last clutch first.
  same?: DNA
  done: (v: DNA) => void
}
const shelves: Record<Shelf, { title: string; empty: string; list: () => DNA[] }> = {
  base: { title: 'Base breeds', empty: '', list: () => bases },
  saved: { title: 'Saved', empty: 'Save a dragon to breed with it here.', list: () => saved },
  line: {
    title: 'This line',
    empty: 'Dragons you hatch and their ancestors gather here.',
    list: () =>
      unique([
        ...(begun ? chain(parents.A).reverse().map(dragonOf) : []),
        ...family.filter((_, i) => hatched.has(i)).map((x) => x.child),
        ...previous,
      ]),
  },
  wild: {
    title: 'Wild',
    empty: 'Dragons you generate in Studio gather here.',
    list: () => {
      const known = new Set(bases.map(key))
      return unique([working, ...batch, ...extra]).filter((v) => !known.has(key(v)))
    },
  },
}
let shelf: Shelf = 'base',
  tint = -1,
  seat: Seat
const mateSearch = el('mate-search') as HTMLInputElement
function seek(next: Seat) {
  seat = next
  tint = -1
  mateSearch.value = ''
  el('dialog-title').textContent = seat.title
  el('mates-note').textContent = seat.note
  el('more').hidden = true
  el('mates').hidden = false
  dialog.classList.add('mating')
  if (!dialog.open) dialog.showModal()
  stockShelf()
}
function stockShelf() {
  const { partner, same } = seat
  const words = mateSearch.value.toLowerCase().split(/\s+/).filter(Boolean)
  el('mates').querySelector('.tabs')!.replaceChildren(
    ...(Object.keys(shelves) as Shelf[]).map((name) => {
      const b = document.createElement('button'),
        n = document.createElement('small')
      b.dataset.shelf = name
      b.setAttribute('aria-pressed', String(name === shelf))
      n.textContent = String(shelves[name].list().length)
      b.append(shelves[name].title + ' ', n)
      b.onclick = () => {
        shelf = name
        tint = -1
        stockShelf()
      }
      return b
    }),
  )
  mateSearch.hidden = shelf !== 'saved'
  el('mate-element').setAttribute('aria-label', shelf === 'base' ? 'Element of the breeds' : 'Filter by element')
  for (const [i, b] of [...el('mate-element').children].entries()) {
    b.setAttribute('aria-pressed', String(i - 1 === tint))
    if (!i) b.textContent = shelf === 'base' ? 'Native' : 'All'
  }
  let list = shelves[shelf].list()
  const total = list.length
  if (shelf === 'base') list = list.map((v) => (tint < 0 ? v : { ...v, element: tint }))
  else if (tint >= 0) list = list.filter((v) => v.element === tint)
  if (shelf === 'saved')
    list = list.filter((v) => words.every((w) => (called(v) + ' ' + about(v)).toLowerCase().includes(w)))
  const repeat = shelf === 'base' && same && tint < 0
  if (repeat) list = [same, ...list]
  gallery('collection', list, seat.done, undefined, (b, v, i) => {
    const title = document.createElement('strong'),
      line = document.createElement('span'),
      again = repeat && i === 0,
      taken = key(v) === key(partner)
    title.textContent = again
      ? 'Same mate'
      : shelf === 'base'
        ? traits.body[v.body]
        : called(v) + ' · Lv ' + level(v)
    line.textContent = taken
      ? 'Already in this pair'
      : again
        ? label(v)
        : (shelf === 'base' ? traits.element[v.element] : about(v)) + ' · ' + features(v)
    b.disabled = taken
    b.classList.toggle('again', !!again)
    b.setAttribute('aria-pressed', 'false')
    b.setAttribute('aria-label', title.textContent + ', ' + line.textContent)
    b.append(title, line)
  })
  if (!list.length) el('collection').textContent = total ? 'No dragon matches.' : shelves[shelf].empty
}
el('mate-element').innerHTML =
  '<button class="any"></button>' +
  traits.element
    .map((e, i) => `<button style="--tone:${colors[i]}" title="${e}" aria-label="${e}">${icon(symbols[i])}</button>`)
    .join('')
for (const [i, b] of [...el('mate-element').children].entries())
  (b as HTMLElement).onclick = () => {
    tint = i - 1
    stockShelf()
  }
mateSearch.oninput = stockShelf
// Any base breed in any element, other than the partner itself.
function stranger(partner: DNA): DNA {
  for (;;) {
    const v = { ...bases[dice() % bases.length], element: dice() % traits.element.length }
    if (key(v) !== key(partner)) return v
  }
}
el('surprise').onclick = () => {
  seat.done(stranger(seat.partner))
  dialog.close()
}

// Put a new pair together. A line that is left behind is saved first.
function pair(a: DNA, b: DNA) {
  const old = parents.A,
    left = key(old)
  if (begun && notes[left]?.parents && !chain(a).includes(left) && !saved.some((v) => key(v) === left)) {
    if (store([{ ...old }, ...saved])) notify('Saved ' + called(old) + ' from your last line.')
  }
  parents = { A: a, B: b }
  round = 0
}
// Carry a line on: this dragon becomes parent A and a new mate joins it.
function court(v: DNA) {
  const same = begun && key(parents.B) !== key(v) ? parents.B : undefined
  shelf = 'base'
  seek({
    title: 'Choose a mate for ' + called(v),
    note:
      'Their young will be level ' + (level(v) + 1) + '. Mix in a base breed or one of your own dragons.',
    partner: v,
    same,
    done: (mate) => {
      const earned = crossing && earns(v) && family.some((x) => key(x.child) === key(v))
      if (earned) luck++
      pair(v, mate)
      // Donors were chosen for the last pair.
      picks = {}
      if (!crossing) {
        working = d
        mode(true)
      }
      clutch()
      if (earned) notify('Three generations bred. You earned a lucky clutch ✦', 4200)
    },
  })
}
function pickParent(side: Source) {
  const other = parents[side === 'A' ? 'B' : 'A']
  shelf = side === 'A' && saved.length ? 'saved' : 'base'
  seek({
    title: side === 'A' ? 'Choose your dragon' : 'Choose a mate for ' + called(other),
    note:
      side === 'A'
        ? 'Parent A leads the bloodline. A base breed starts a new one.'
        : 'Parent B brings new traits into the line.',
    partner: other,
    done: (v) => {
      if (side === 'A') pair(v, other)
      else pair(other, v)
      clutch()
    },
  })
}

// What a sibling brought when it hatched.
let marks = new Set<string>()
// Hatched dragons fill the book.
function record(children: DNA[]) {
  const news: string[] = []
  for (const v of children) {
    const pages = discover(v)
    if (!pages) continue
    marks.add(key(v))
    news.push(about(v) + (v.mutation && pages.includes(v.mutation) ? ', ' + v.mutation : ''))
  }
  if (news.length)
    notify(news.length > 1 ? news.length + ' new discoveries.' : 'New discovery: ' + news[0] + '.')
}
// The bloodline so far, ending with the dragon on show.
function showLine() {
  const line = chain(parents.A),
    recent = line.slice(-5)
  const nodes = [...recent, key(d)].map((k, i) => {
    const v = dragonOf(k),
      b = document.createElement('button'),
      img = new Image()
    b.title = called(v) + ' · Lv ' + level(v)
    b.setAttribute('aria-label', b.title + ', family tree')
    b.style.setProperty('--tone', colors[v.element])
    b.classList.toggle('now', i === recent.length)
    b.classList.toggle('mutant', !!v.mutation)
    img.alt = ''
    img.style.visibility = 'hidden'
    void picture(v).then((url) => {
      img.src = url
      img.style.visibility = ''
    })
    b.append(img)
    b.onclick = () => {
      trail.length = 0
      openFamily(k)
    }
    return b
  })
  const more = document.createElement('small')
  more.textContent = line.length > recent.length ? '+' + (line.length - recent.length) : ''
  el('line').replaceChildren(more, ...nodes)
}
function offer() {
  const button = el('next-gen') as HTMLButtonElement
  button.disabled = document.body.classList.contains('hatching')
  button.querySelector('span')!.textContent = button.disabled ? 'Hatching…' : 'Continue with ' + called(d)
}
// A new clutch arrives as eggs. Its first sibling hatches at once and the others
// wait for a tap. Changing the element or a donor keeps what has hatched.
let nest = '',
  hatched = new Set<number>()
const still = matchMedia('(prefers-reduced-motion: reduce)')
function brood() {
  el('hatch-all').hidden = hatched.size === family.length
  gallery(
    'siblings',
    family.map((x) => x.child),
    (_, i) => {
      if (hatched.has(i)) selectChild(i)
      else hatchChild(i)
    },
    (i) => !hatched.has(i),
  )
  for (const [j, b] of [...el('siblings').querySelectorAll('button')].entries())
    b.setAttribute('aria-pressed', String(j === selected))
  for (const b of el('siblings').querySelectorAll('button')) {
    if (b.classList.contains('egg') || !marks.has(b.dataset.key!)) continue
    const mark = document.createElement('em')
    mark.textContent = 'New'
    b.append(mark)
  }
}
function hatchChild(i: number) {
  const clutchNow = nest
  document.body.classList.add('hatching')
  // Have the portrait ready by the time the shell opens.
  void picture(family[i].child)
  selectChild(i, () => {
    document.body.classList.remove('hatching')
    if (nest !== clutchNow) return
    hatched.add(i)
    record([family[i].child])
    showLine()
    offer()
    brood()
  })
}
function hatchAll() {
  hatched = new Set(family.keys())
  record(family.map((x) => x.child))
}
// On phones the inherited traits slide up from the bar of parents and actions.
function slide(open: boolean) {
  document.body.classList.toggle('sheet-open', open)
  el('sheet').setAttribute('aria-expanded', String(open))
}
el('sheet').onclick = () => slide(!document.body.classList.contains('sheet-open'))
el('hatch-all').onclick = () => {
  const midway = document.body.classList.contains('hatching')
  document.body.classList.remove('hatching')
  hatchAll()
  brood()
  if (midway) selectChild(selected)
}
el('sound').onclick = () => {
  sound(!sounding())
  el('sound').setAttribute('aria-pressed', String(sounding()))
  chime(element)
}
el('sound').setAttribute('aria-pressed', String(sounding()))
function selectChild(i: number, onHatch?: () => void, reset = true) {
  if (!onHatch) document.body.classList.remove('hatching')
  selected = i
  const { child, from, echoFrom, mutationFrom } = family[i]
  d = child
  if (!onHatch) record([child])
  resetAge()
  update(reset, false, onHatch)
  if (!onHatch) showLine()
  offer()
  const mutant = parents.A.mutation || parents.B.mutation
  el('odds').textContent =
    level(d) < mutationLevel
      ? mutationFrom
        ? mutationFrom === 'new'
          ? 'Rare coat'
          : 'Coat from ' + mutationFrom
        : coatChance * 100 + '% rare coat'
      : mutationFrom
        ? mutationFrom === 'new'
          ? 'New mutation'
          : 'Inherited from ' + mutationFrom
        : (mutant ? inheritanceChance * 100 + '% inherit, else ' : '') +
          mutationChance * 100 +
          '% mutation'
  el('odds').classList.toggle('bright', !!mutationFrom)
  el('gen').textContent = 'Generation ' + d.generation
  const row = (gene: keyof Picks, title: string, value: string, side: Source) =>
    '<div><span>' +
    (gene === 'echo' ? icon('palette') : parts[gene].icon) +
    title +
    '</span><strong>' +
    value +
    '</strong><b class="pick' +
    (picks[gene] ? ' set' : '') +
    '">' +
    (['A', 'B'] as const)
      .map(
        (s) =>
          '<button class="donor ' +
          s +
          (s === side ? ' source' : '') +
          '" data-gene="' +
          gene +
          '" data-side="' +
          s +
          '" aria-pressed="' +
          (picks[gene] === s) +
          '" aria-label="' +
          title +
          ' from parent ' +
          s +
          '" title="' +
          (picks[gene] === s ? 'Let the clutch decide' : 'Always take from parent ' + s) +
          '">' +
          s +
          '</button>',
      )
      .join('') +
    '</b></div>'
  el('source').innerHTML =
    genes.map((k) => row(k, parts[k].title, k === 'build' ? look(child) : traits[k][child[k]], from[k])).join('') +
    row('echo', 'Tail color', traits.element[child.echo!], echoFrom)
  icons()
  const all = [...genes, 'echo'] as const
  el('pick-A').setAttribute('aria-pressed', String(all.every((k) => picks[k] === 'A')))
  el('pick-B').setAttribute('aria-pressed', String(all.every((k) => picks[k] === 'B')))
  el('pick-mix').setAttribute('aria-pressed', String(!all.some((k) => picks[k])))
  for (const [j, b] of [...el('siblings').querySelectorAll('button')].entries())
    b.setAttribute('aria-pressed', String(j === i))
}
function clutch(which = 0) {
  begun = true
  for (const side of ['A', 'B'] as const) {
    const v = parents[side],
      card = el('parent' + side)
    card.innerHTML =
      `<span><b class="donor ${side}">${side}</b> ${side === 'A' ? 'Your dragon' : 'Mate'} ${icon('chevron-down')}</span>` +
      '<img alt="" hidden><strong></strong><small></small>'
    card.querySelector('strong')!.textContent = label(v)
    card.querySelector('small')!.textContent = traits.element[v.element] + ' · ' + traits.body[v.body]
    const img = card.querySelector('img')!
    const face = cache.get(key(v))
    const fill = (url: string) => {
      img.src = url
      img.hidden = false
    }
    if (face) fill(face)
    else void picture(v).then(fill)
  }
  const led = notes[key(parents.A)]?.parents
  el('line-level').hidden = !led
  el('lucky').hidden = !luck
  el('lucky').querySelector('b')!.textContent = String(luck)
  el('line-level').textContent = 'Lv ' + level(parents.A)
  for (const [i, b] of [...el('catalysts').querySelectorAll('button')].entries())
    b.setAttribute('aria-pressed', String(i === element))
  family = Array.from({ length: 6 }, (_, i) =>
    combine(parents.A, parents.B, element, round * 6 + i, picks),
  )
  const pair: [string, string] = [key(parents.A), key(parents.B)]
  for (const { child } of family) notes[key(child)] ??= { parents: pair }
  keepLine()
  const eggs = key(parents.A) + key(parents.B) + round
  if (eggs === nest) {
    brood()
    // An element or donor can change before the chosen egg has opened.
    if (hatched.has(which)) selectChild(which, undefined, false)
    else hatchChild(which)
    return
  }
  nest = eggs
  hatched = new Set()
  marks = new Set()
  if (still.matches) hatchAll()
  brood()
  if (still.matches) selectChild(which)
  else hatchChild(which)
}
el('combine').onclick = () => {
  if (posing) endPhoto()
  if (crossing) return
  const moved = key(d) !== key(working)
  working = d
  // A line that has been bred on waits here. Until then the Studio dragon leads.
  if (!begun || (moved && !notes[key(parents.A)]?.parents)) {
    parents.A = working
    if (key(parents.B) === key(working)) parents.B = starters.find((v) => key(v) !== key(working))!
  } else if (moved) notify('Back to your line. To breed ' + called(d) + ', press Breed in Studio.', 4200)
  mode(true)
  clutch()
}
el('breed').onclick = () => court(d)
el('parentA').onclick = () => pickParent('A')
el('parentB').onclick = () => pickParent('B')
el('catalysts').innerHTML = traits.element
  .map((e, i) => '<button style="--tone:' + colors[i] + '">' + icon(symbols[i]) + e + '</button>')
  .join('')
el('catalysts')
  .querySelectorAll('button')
  .forEach(
    (b, i) =>
      (b.onclick = () => {
        element = i
        clutch(selected)
      }),
  )
el('source').onclick = (event) => {
  const button = (event.target as HTMLElement).closest('button')
  if (!button) return
  const gene = button.dataset.gene as keyof Picks,
    side = button.dataset.side as Source
  const { [gene]: before, ...rest } = picks
  picks = before === side ? rest : { ...rest, [gene]: side }
  clutch(selected)
  // The rows were rebuilt, so hand the keyboard back its place.
  el('source').querySelector<HTMLElement>(`[data-gene=${gene}][data-side=${side}]`)?.focus()
}
for (const side of ['A', 'B'] as const)
  el('pick-' + side).onclick = () => {
    picks = Object.fromEntries([...genes, 'echo'].map((k) => [k, side]))
    clutch(selected)
  }
el('pick-mix').onclick = () => {
  picks = {}
  clutch(selected)
}
el('reroll').onclick = () => {
  round++
  clutch()
}
el('pair-shuffle').onclick = () => {
  pair(parents.A, stranger(parents.A))
  clutch()
}
// Spend a lucky clutch. The rare egg is left for the player to open.
el('lucky').onclick = () => {
  if (!luck) return
  const next = lucky(parents.A, parents.B, element, round, picks, found)
  if (next === undefined) return notify('This pair has nothing rare to give. Try another mate.')
  luck--
  round = next
  const rare = Array.from({ length: 6 }, (_, i) => !!combine(parents.A, parents.B, element, round * 6 + i, picks).child.mutation)
  clutch(Math.max(0, rare.indexOf(still.matches)))
  if (!still.matches) notify('Something rare is in here. Look for the gold flecks.', 4200)
}
function remember() {
  previous.unshift(d)
  if (previous.length > 30) previous.pop()
}
el('next-gen').onclick = () => {
  if (!document.body.classList.contains('hatching')) court(d)
}
el('edit').onclick = () => {
  remember()
  mode(false)
  loadInStudio(d)
}
const studyIndex = ['#ember-face', '#tide-face', '#storm-face'].indexOf(location.hash)
if (studyIndex >= 0) {
  original = portraitStudies[studyIndex]
  batch = [...portraitStudies, hatchlings[0], hatchlings[2], starters[1]]
}
// The arena is a window of its own. It looks at the dragons and leaves everything as it was.
let fighting = false
el('arena-open').onclick = async () => {
  if (fighting) return
  fighting = true
  if (posing) endPhoto()
  try {
    const { lobby } = await import('./arena/lobby.ts')
    const open: Shelf[] = saved.length ? ['saved', 'base', 'line', 'wild'] : ['base', 'saved', 'line', 'wild']
    lobby({
      view,
      first: { ...project(ages.valueAsNumber) },
      shelves: open.map((name) => ({
        title: shelves[name].title,
        empty: name === 'saved' ? 'Save a dragon to see it here.' : shelves[name].empty,
        list: shelves[name].list,
      })),
      open: 0,
      called,
      picture,
      // The card a beaten dragon turns into, with the back that all cards share.
      async card(v, wanted) {
        const back = el('card-back') as HTMLCanvasElement,
          face = document.createElement('canvas')
        backed ??= paintBack(back)
        const sitting = await view.sitting(v, cardPose(v), portraitSize, wanted, 5)
        await backed
        if (sitting) await paintCard(face, { dragon: v, name: notes[key(v)]?.name ?? called(v) }, sitting)
        return { face: sitting && face, back }
      },
      colors,
      symbols,
      icons,
      detail,
      notify,
      closed() {
        fighting = false
        el('arena-open').focus({ preventScroll: true })
      },
    })
  } catch (e) {
    fighting = false
    notify('The arena could not open.')
    throw e
  }
}
choose(original)
gallery('lineup', batch)
el('line-level').hidden = !begun || !notes[key(parents.A)]?.parents
el('line-level').textContent = 'Lv ' + level(parents.A)
welcome()

visit()

if (location.hash === '#hatchlings' || location.hash === '#fidelity') el('light').click()
if (location.hash === '#fidelity') el('fidelity').click()

if (location.hash === '#adult' || studyIndex >= 0) {
  ages.value = '8'
  update()
}

if (location.hash === '#portrait' || studyIndex >= 0) {
  el('light').click()
  el('portrait').click()
}
