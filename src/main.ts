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
  createIcons,
} from 'lucide'
import {
  traits,
  name,
  generate,
  hatchlings,
  portraitStudies,
  specimens,
  level,
  growth,
  mutationChance,
  inheritanceChance,
  mutationLevel,
  knob,
  knobs,
  offered,
  type Knob,
  starters,
  valid,
  type DNA,
} from './dna.ts'
import { sculpted } from './adult.ts'
import { comparison } from './comparison.ts'
import { adjusts } from './shape.ts'
import { link, linked, open, pack, unpack } from './share.ts'
import { studio, type Focus } from './stage.ts'

const el = (id: string) => document.getElementById(id)!
let timer: number
function notify(text: string) {
  el('status').textContent = text
  clearTimeout(timer)
  timer = window.setTimeout(() => (el('status').textContent = ''), 2600)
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
        download.disabled = busy
        download.title = busy ? 'Finishing high fidelity render' : 'Download transparent PNG'
      },
      attend,
    )
  } catch (e) {
    el('stage').textContent = 'The 3D viewer needs WebGL 2. Enable hardware acceleration and reload.'
    throw e
  }
}
const view = setup()
const storage = 'dragon-lab:1'
const key = (d: DNA) => JSON.stringify(d, Object.keys(d).sort())
const fresh = () => generate(Math.floor(Math.random() * 1e6))
let saved: DNA[] = []
try {
  saved = JSON.parse(localStorage.getItem(storage) || '[]')
    .map((v: DNA) => ({ ...v, build: v?.build ?? 2 }))
    .filter(valid)
} catch {
  notify('Could not load saved dragons.')
}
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
    },
  })
}
const menus = ['body', 'build', 'face', 'crown', 'wings', 'tail', 'pattern'] as const
type Slider = Knob | 'size' | 'horns' | 'span' | 'hue'
const sliders: Record<Slider, { title: string; min: number; max: number }> = {
  size: { title: 'Body mass', min: 60, max: 140 },
  horns: { title: 'Crown size', min: 60, max: 140 },
  span: { title: 'Wingspan', min: 60, max: 140 },
  hue: { title: 'Hue shift', min: -60, max: 60 },
  ...knobs,
}
const ranges = Object.keys(sliders) as Slider[]
const optional = (k: Slider): k is Knob => k in knobs
const amount = (k: Slider) => (optional(k) ? knob(d, k) : d[k])
// Each framing of the dragon brings its own controls.
const panels: Record<Focus, { menus: readonly (typeof menus)[number][]; ranges: Slider[] }> = {
  body: {
    menus: ['body', 'build', 'wings', 'tail', 'pattern'],
    ranges: ['size', 'arms', 'legs', 'span', 'sweep'],
  },
  face: { menus: ['face', 'crown'], ranges: ['horns', 'muzzle', 'eyes', 'iris', 'skull'] },
}
const rangeField = (k: Slider) =>
  '<label>' +
  sliders[k].title +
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
  '<div><h3>Element</h3><div class="opts element">' +
  traits.element
    .map(
      (t, i) =>
        '<button data-key="element" data-i="' +
        i +
        '" style="--tone:' +
        colors[i] +
        '">' +
        icon(symbols[i]) +
        t +
        '</button>',
    )
    .join('') +
  '</div><div class="ranges tint">' +
  rangeField('hue') +
  '</div></div><div><div class="focus" role="group" aria-label="Controls for">' +
  '<button id="focus-body" title="Zoom out to the whole body">Body</button>' +
  '<button id="focus-face" title="Zoom in on the face">Face</button></div><div class="panels">' +
  (Object.keys(panels) as Focus[])
    .map(
      (part) =>
        '<div class="panel" id="panel-' +
        part +
        '"><div class="menus">' +
        panels[part].menus
          .map(
            (k) =>
              '<label>' +
              k +
              '<span><select id="' +
              k +
              '"></select>' +
              icon('chevron-down') +
              '</span></label>',
          )
          .join('') +
        '</div><div class="ranges">' +
        panels[part].ranges.map(rangeField).join('') +
        '</div></div>',
    )
    .join('') +
  '</div></div>'
// The view reports whether it frames the body or the face, by zoom or button.
function attend(focus: Focus) {
  for (const part of Object.keys(panels) as Focus[]) {
    el('panel-' + part).hidden = part !== focus
    el('focus-' + part).setAttribute('aria-pressed', String(part === focus))
  }
  el('portrait').setAttribute('aria-pressed', String(focus === 'face'))
}
attend('body')
el('focus-body').onclick = () => view.portrait(false)
el('focus-face').onclick = () => view.portrait(true)
// List what is on offer, plus a retired shape this dragon already has.
function options(k: (typeof menus)[number]) {
  const list = traits[k].map((_, i) => i).filter((i) => offered(k).includes(i) || i === d[k])
  const field = get(k) as unknown as HTMLSelectElement
  if (field.dataset.list !== list.join()) {
    field.dataset.list = list.join()
    field.replaceChildren(...list.map((i) => new Option(traits[k][i], String(i))))
  }
  field.value = String(d[k])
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
}
// The level slider shows a copy. Save keeps that copy as displayed, while
// breeding starts from the original DNA.
const ages = el('age') as HTMLInputElement
const stageNames = [
  'Hatchling',
  'Whelp',
  'Juvenile',
  'Adolescent',
  'Subadult',
  'Young adult',
  'Mature',
  'Adult',
]
function resetAge() {
  ages.max = String(Math.max(stageNames.length, level(d)))
  ages.value = String(level(d))
}
function project(n: number): DNA {
  return n === level(d)
    ? d
    : { ...d, generation: n - 1, mutation: n >= level(d) ? d.mutation : undefined }
}
let draw = 0,
  pendingAge = 0
ages.oninput = () => update(true, true)
ages.onchange = () => {
  if (pendingAge) update()
}
function update(reset = true, scrubbing = false) {
  const n = ages.valueAsNumber
  const model = project(n)
  const stage = stageNames[n - 1] ?? 'Adult'
  ages.style.setProperty('--percent', ((n - 1) / (Number(ages.max) - 1)) * 100 + '%')
  ages.setAttribute('aria-valuetext', 'Level ' + n + ', ' + stage + (model === d ? '' : ', preview'))
  el('age-label').textContent = 'Lv ' + n + ' · ' + stage
  el('viewer').classList.toggle('forecast', model !== d)
  document.querySelector('h1')!.textContent = name(d)
  el('subtitle').innerHTML =
    icon(symbols[d.element]) + traits.element[d.element] + ' <b>·</b> ' + traits.body[d.body]
  el('subtitle').style.color = colors[d.element]
  el('level').textContent = model === d ? 'Level ' + level(d) : 'Preview'
  el('scale').textContent = '+' + Math.round(100 * (growth(d) - 1)) + '% size'
  el('scale').hidden = level(d) === 1 || model !== d
  el('rare').textContent = model.mutation ? '✦ ' + model.mutation : ''
  el('code').textContent =
    (d.generation ? 'GEN ' + d.generation + '  /  ' : '') + 'SEED ' + String(d.seed).padStart(6, '0')
  document.querySelectorAll<HTMLButtonElement>('.opts button').forEach((b) => {
    b.setAttribute(
      'aria-pressed',
      String(d[b.dataset.key as 'body' | 'element'] === Number(b.dataset.i)),
    )
  })
  menus.forEach(options)
  for (const k of ranges) {
    const field = get(k)
    const n = amount(k),
      { min, max } = sliders[k]
    field.value = String(n)
    field.disabled = (optional(k) || k === 'span') && !adjusts(model, k)
    field.style.setProperty('--percent', ((n - min) / (max - min)) * 100 + '%')
    el(k + 'Val').textContent = field.disabled ? '—' : n + (min < 0 ? '°' : '%')
  }
  for (const b of el('lineup').querySelectorAll('button'))
    b.setAttribute('aria-pressed', String(b.dataset.key === key(original)))
  if (d.echo !== undefined && d.echo !== d.element)
    el('subtitle').innerHTML +=
      '<span style="color:' + colors[d.echo] + '"> + ' + traits.element[d.echo] + ' tail</span>'
  updateSaved()
  icons()
  cancelAnimationFrame(draw)
  view.invalidate()
  // Update the readout immediately. Skip intermediate mesh builds during a drag.
  clearTimeout(pendingAge)
  const render = () => {
    pendingAge = 0
    draw = requestAnimationFrame(() => view.show(model, reset))
  }
  if (scrubbing) pendingAge = window.setTimeout(render, 110)
  else render()
}
function choose(v: DNA) {
  original = v
  d = { ...v }
  resetAge()
  update()
}
el('fields')
  .querySelectorAll<HTMLButtonElement>('[data-key]')
  .forEach(
    (b) =>
      (b.onclick = () => {
        const k = b.dataset.key as 'body' | 'element'
        d[k] = Number(b.dataset.i)
        update(k === 'body')
      }),
  )
for (const k of menus)
  get(k).onchange = () => {
    d[k] = Number(get(k).value)
    // Keep the camera on a face that is being worked on.
    update(!panels.face.menus.includes(k))
  }
for (const k of ranges) {
  get(k).oninput = () => {
    const n = Number(get(k).value)
    if (optional(k) && n === knobs[k].rest && original[k] === undefined) delete d[k]
    else d[k] = n
    // Sculpted adults take longer to build, so wait for the drag to pause.
    update(false, sculpted(project(ages.valueAsNumber)))
  }
  get(k).onchange = () => {
    if (pendingAge) update(false)
  }
}
const cache = new Map<string, string>()
const dialog = document.querySelector('dialog')!
function gallery(id: string, list: DNA[], onSelect?: (v: DNA, i: number) => void) {
  const section = el(id)
  section.replaceChildren()
  list.forEach((v, i) => {
    const b = document.createElement('button'),
      img = new Image(),
      k = key(v)
    section.append(b)
    b.dataset.key = k
    b.title = name(v)
    b.setAttribute('aria-label', label(v))
    if (v.mutation) {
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
    img.alt = name(v)
    b.append(img)
    if (id === 'collection') {
      b.append(dialog.classList.contains('atlas') ? name(v) : label(v))
      if (dialog.classList.contains('atlas')) {
        const desc = document.createElement('span')
        desc.textContent = descriptions[i]
        b.append(desc)
      }
    }
    const render = async () => {
      if (!b.isConnected || (id === 'collection' && !dialog.open)) return
      img.src = await picture(v)
      img.hidden = false
    }
    // Leave the frame empty until its portrait is ready.
    img.hidden = !cache.has(k)
    if (cache.has(k)) img.src = cache.get(k)!
    else queue.push(render)
  })
  if (!list.length) section.textContent = 'Save a dragon in the studio to keep its traits here.'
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
  el('dialog-title').textContent = name(d) + ' · Growth preview'
  el('mutation-guide').textContent =
    'From level ' +
    mutationLevel +
    ', each offspring has an ' +
    mutationChance * 100 +
    '% chance of twin tails, a solar halo or seraph wings. A parent’s mutation has a ' +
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
const comparisons = comparison(el('comparison'), view.study, (v, age, face) => {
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
  dialog.classList.remove('comparing')
  el('collection').hidden = false
  el('progression').hidden = true
  el('portraits').replaceChildren()
  dialog.classList.remove('atlas')
  el('guide').hidden = true
  el('import').hidden = el('backup').hidden = true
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
  gallery(
    'collection',
    isSaved ? saved : [...batch, ...extra],
    crossing
      ? (v) => {
          studioMode()
          loadInStudio(v)
        }
      : undefined,
  )
}
el('saved').onclick = () => openGallery(true)
el('compare').onclick = () => openGallery(false)
el('more').onclick = () => {
  shuffle()
  gallery('collection', [...batch, ...extra])
}
el('close').onclick = () => dialog.close()
el('tab').onclick = () => (crossing ? studioMode() : view.fit())
function store(next: DNA[]) {
  try {
    localStorage.setItem(storage, JSON.stringify(next))
  } catch {
    notify('Browser storage is unavailable or full.')
    return false
  }
  saved = next
  updateSaved()
  return true
}
const count = (n: number) => n + (n === 1 ? ' dragon' : ' dragons')
el('backup').onclick = () => {
  if (!saved.length) return notify('Save a dragon first.')
  const url = URL.createObjectURL(new Blob([pack(saved)], { type: 'application/json' }))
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
  const found = unpack(await file.text())
  // Clear it, so choosing the same file again still counts as a change.
  picker.value = ''
  if (!found) return notify('This file is not a Dragon Lab backup.')
  const next = unique([...saved, ...found.dragons])
  const added = next.length - saved.length
  if (added && !store(next)) return
  if (dialog.open) gallery('collection', saved)
  notify(
    (added ? 'Added ' + count(added) : 'Nothing new to add') +
      (found.skipped ? ', skipped ' + found.skipped + ' unreadable' : '') +
      '.',
  )
}
el('share').onclick = async () => {
  const shown = project(ages.valueAsNumber)
  const url = location.href.split('#')[0] + link(shown)
  try {
    await navigator.clipboard.writeText(url)
    notify('Link to ' + name(shown) + ' copied.')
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
el('save').onclick = () => {
  const shown = project(ages.valueAsNumber)
  const next = saved.some((v) => key(v) === key(shown))
    ? saved.filter((v) => key(v) !== key(shown))
    : [{ ...shown }, ...saved]
  if (store(next)) {
    if (el('save').classList.contains('active')) void view.celebrate()
    if (shown !== d)
      notify(
        (el('save').classList.contains('active') ? 'Saved ' : 'Removed ') +
          name(d) +
          ' at level ' +
          level(shown),
      )
  }
}
el('reset').onclick = () => choose(original)
el('fit').onclick = () => view.portrait(false)
el('download').onclick = () => void view.exportPNG(name(d) + '-' + d.seed)
el('portrait').onclick = () => view.portrait(el('portrait').getAttribute('aria-pressed') !== 'true')
for (const k of ['rotate', 'silhouette', 'light', 'fidelity'] as const)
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
// Traits assigned to a parent apply to every sibling.
let picks: Picks = {}
const previous: DNA[] = []
const label = (v: DNA) => name(v) + ' · Lv ' + level(v) + (v.mutation ? ' · ' + v.mutation : '')
async function picture(v: DNA) {
  const k = key(v)
  if (!cache.has(k)) {
    const url = await view.thumb(v)
    if (cache.size > 80) cache.delete(cache.keys().next().value!)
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
  crossing = on
  if (location.protocol !== 'file:')
    history.replaceState(null, '', location.pathname + location.search + (on ? '#combine' : ''))
  el('tab').classList.toggle('chosen', !on)
  el('combine').classList.toggle('chosen', on)
  el('brood').hidden = el('breeding').hidden = !on
  el('explore').hidden = el('studio-controls').hidden = on
  document.body.classList.toggle('breeding', on)
}
function studioMode() {
  mode(false)
  d = working
  resetAge()
  update()
}
function unique(rows: DNA[]) {
  return [...new Map(rows.map((v) => [key(v), v])).values()]
}
function stock() {
  return unique([
    working,
    ...previous,
    ...saved,
    ...atlas,
    ...batch,
    ...extra,
    ...starters,
    parents.A,
    parents.B,
  ])
}
function pickParent(side: Source) {
  const other = side === 'A' ? 'B' : 'A'
  el('dialog-title').textContent = 'Choose parent ' + side
  el('more').hidden = true
  dialog.showModal()
  gallery(
    'collection',
    stock().filter((v) => key(v) !== key(parents[other])),
    (v) => {
      parents[side] = v
      clutch()
    },
  )
}
function selectChild(i: number) {
  selected = i
  const { child, from, echoFrom, mutationFrom } = family[i]
  d = child
  resetAge()
  update()
  const mutant = parents.A.mutation || parents.B.mutation
  el('odds').textContent =
    level(d) < mutationLevel
      ? 'Rare traits from Lv ' + mutationLevel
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
    genes.map((k) => row(k, k, traits[k][child[k]], from[k])).join('') +
    row('echo', 'Tail element', traits.element[child.echo!], echoFrom)
  const all = [...genes, 'echo'] as const
  el('pick-A').setAttribute('aria-pressed', String(all.every((k) => picks[k] === 'A')))
  el('pick-B').setAttribute('aria-pressed', String(all.every((k) => picks[k] === 'B')))
  el('pick-mix').setAttribute('aria-pressed', String(!all.some((k) => picks[k])))
  for (const [j, b] of [...el('siblings').querySelectorAll('button')].entries())
    b.setAttribute('aria-pressed', String(j === i))
}
function clutch(which = 0) {
  for (const side of ['A', 'B'] as const) {
    const v = parents[side]
    el('parent' + side).innerHTML =
      '<span><b class="donor ' +
      side +
      '">' +
      side +
      '</b> Parent ' +
      icon('chevron-down') +
      '</span><img alt="" hidden><strong>' +
      label(v) +
      '</strong><small>' +
      traits.element[v.element] +
      ' · ' +
      traits.body[v.body] +
      '</small>'
    const img = el('parent' + side).querySelector('img')!
    const face = cache.get(key(v))
    const fill = (url: string) => {
      img.src = url
      img.hidden = false
    }
    if (face) fill(face)
    else void picture(v).then(fill)
  }
  for (const [i, b] of [...el('catalysts').querySelectorAll('button')].entries())
    b.setAttribute('aria-pressed', String(i === element))
  family = Array.from({ length: 6 }, (_, i) =>
    combine(parents.A, parents.B, element, round * 6 + i, picks),
  )
  gallery(
    'siblings',
    family.map((x) => x.child),
    (_, i) => selectChild(i),
  )
  selectChild(which)
}
el('combine').onclick = () => {
  if (crossing) return
  working = d
  parents.A = working
  if (key(parents.B) === key(working)) parents.B = starters.find((v) => key(v) !== key(working))!
  mode(true)
  clutch()
}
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
  const rows = stock(),
    n = Math.floor(Math.random() * rows.length)
  parents = {
    A: rows[n],
    B: rows[(n + 1 + Math.floor(Math.random() * (rows.length - 1))) % rows.length],
  }
  clutch()
}
function remember() {
  previous.unshift(d)
  if (previous.length > 30) previous.pop()
}
el('next-gen').onclick = () => {
  remember()
  parents.A = d
  round = 0
  clutch()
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
choose(original)
gallery('lineup', batch)
welcome()

if (location.hash === '#combine') el('combine').click()
if (location.hash === '#atlas') el('atlas').click()
if (location.hash === '#growth-gallery') el('growth-gallery').click()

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
