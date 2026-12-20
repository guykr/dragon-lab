import '@fontsource-variable/manrope/index.css'
import './style.css'
import {
  Box,
  LayoutGrid,
  Heart,
  Download,
  Rotate3d,
  Scan,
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
  createIcons,
} from 'lucide'
import { traits, name, generate, starters, valid, type DNA } from './dna.ts'
import { studio } from './stage.ts'

const el = (id: string) => document.getElementById(id)!
let timer: number
function notify(text: string) {
  el('status').textContent = text
  clearTimeout(timer)
  timer = window.setTimeout(() => (el('status').textContent = ''), 2600)
}
function setup() {
  try {
    return studio(el('stage'))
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
  saved = JSON.parse(localStorage.getItem(storage) || '[]').map((v:DNA)=>({...v,build:v?.build??2})).filter(valid)
} catch {
  notify('Could not load saved dragons.')
}
const secondRow: DNA[] = [
  [71237, 2, 1, 3, 0, 5, 1, 3, -4],
  [84516, 0, 2, 0, 4, 1, 3, 0, 19],
  [61877, 1, 3, 1, 2, 0, 5, 2, 13],
  [5670, 2, 0, 3, 3, 3, 0, 1, -19],
  [68225, 0, 4, 2, 5, 2, 2, 2, -44],
  [34195, 1, 1, 0, 1, 1, 4, 1, 18],
].map(([seed, body, element, face, crown, wings, tail, pattern, hue]) => ({
  ...generate(seed),
  build:seed%3,body,
  element,
  face,
  crown,
  wings,
  tail,
  pattern,
  hue,
}))
let extra = secondRow
let original = starters[0],
  d = { ...original },
  batch = starters
const symbols = ['leaf', 'flame', 'snowflake', 'zap', 'waves'],
  colors = ['#8ee4aa', '#ff8564', '#8bddff', '#c89aff', '#58d9e6']
const forms = [
  'M2 21 4 13 3 5 8 9 13 7 11 13 15 16 21 16 31 8 28 16 36 15 31 21 39 24 45 17 43 26 34 28 30 26 31 32 26 32 23 26 15 26 13 32 8 32 9 21 5 23Z',
  'M2 18 6 11 5 6 11 10 15 8 12 15 17 18 18 7 33 1 27 8 39 6 30 13 36 14 24 21 32 24 44 19 40 26 28 27 32 32 25 32 20 25 15 32 11 32 16 23 9 17 4 20Z',
  'M2 14 7 8 6 2 11 7 17 3 15 10 20 11 17 15 Q10 24 22 24 T37 12 L34 8 42 9 44 4 Q48 35 18 31 Q4 29 9 16 L5 17Z',
]
const icon = (s: string) => '<i data-lucide="' + s + '"></i>'
function icons() {
  createIcons({
    icons: {
      Box,
      LayoutGrid,
      Heart,
      Download,
      Rotate3d,
      Scan,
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
    },
  })
}
const menus = ['build','face', 'crown', 'wings', 'tail', 'pattern'] as const
const sliders = { size: 'Body mass', horns: 'Crown size', span: 'Wingspan', hue: 'Hue shift' }
const ranges = Object.keys(sliders) as (keyof typeof sliders)[]
el('fields').innerHTML =
  (['body', 'element'] as const)
    .map(
      (k) =>
        '<div><h3>' +
        k +
        '</h3><div class="opts ' +
        k +
        '">' +
        traits[k]
          .map(
            (t, i) =>
              '<button data-key="' +
              k +
              '" data-i="' +
              i +
              '" style="--tone:' +
              (k === 'element' ? colors[i] : '#c0afff') +
              '">' +
              (k === 'body'
                ? '<svg viewBox="0 0 48 36"><path fill="currentColor" d="' + forms[i] + '"/></svg>'
                : icon(symbols[i])) +
              t +
              '</button>',
          )
          .join('') +
        '</div></div>',
    )
    .join('') +
  '<div class="menus">' +
  menus
    .map(
      (k) =>
        '<label>' +
        k +
        '<span><select id="' +
        k +
        '">' +
        traits[k].map((t, i) => '<option value="' + i + '">' + t + '</option>').join('') +
        '</select>' +
        icon('chevron-down') +
        '</span></label>',
    )
    .join('') +
  '</div>' +
  '<div class="ranges">' +
  ranges
    .map(
      (k) =>
        '<label>' +
        sliders[k] +
        '<output id="' +
        k +
        'Val"></output><input type="range" id="' +
        k +
        '" min="' +
        (k === 'hue' ? -60 : 60) +
        '" max="' +
        (k === 'hue' ? 60 : 140) +
        '"></label>',
    )
    .join('') +
  '</div>'
const get = (k: string) => el(k) as HTMLInputElement
const updateSaved = () => {
  const active = saved.some((v) => key(v) === key(d))
  el('save').classList.toggle('active', active)
  el('save').setAttribute('aria-label', active ? 'Unsave dragon' : 'Save dragon')
  el('save').querySelector('span')!.textContent = active ? 'Saved' : 'Save'
  el('count').textContent = String(saved.length)
}
let draw = 0
function update(reset = true) {
  document.querySelector('h1')!.textContent = name(d)
  el('subtitle').innerHTML =
    icon(symbols[d.element]) + traits.element[d.element] + ' <b>·</b> ' + traits.body[d.body]
  el('subtitle').style.color = colors[d.element]
  el('code').textContent = 'SEED ' + String(d.seed).padStart(6, '0')
  document.querySelectorAll<HTMLButtonElement>('.opts button').forEach((b) => {
    b.setAttribute(
      'aria-pressed',
      String(d[b.dataset.key as 'body' | 'element'] === Number(b.dataset.i)),
    )
  })
  for (const k of menus) get(k).value = String(d[k])
  for (const k of ranges) {
    const field = get(k)
    field.value = String(d[k])
    field.disabled = k === 'span' && d.wings === 5
    field.style.setProperty(
      '--percent',
      ((d[k] - Number(field.min)) / (Number(field.max) - Number(field.min))) * 100 + '%',
    )
    el(k + 'Val').textContent = field.disabled ? '—' : d[k] + (k === 'hue' ? '°' : '%')
  }
  for (const b of el('lineup').querySelectorAll('button'))
    b.setAttribute('aria-pressed', String(b.dataset.key === key(original)))
  updateSaved()
  icons()
  cancelAnimationFrame(draw)
  draw = requestAnimationFrame(() => view.show(d, reset))
}
function choose(v: DNA) {
  original = v
  d = { ...v }
  update()
}
el('fields')
  .querySelectorAll<HTMLButtonElement>('button')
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
    update()
  }
for (const k of ranges) {
  get(k).oninput = () => {
    d[k] = Number(get(k).value)
    update(false)
  }
}
const cache = new Map<string, string>()
const dialog = document.querySelector('dialog')!
function gallery(id: string, list: DNA[]) {
  const section = el(id)
  section.replaceChildren()
  list.forEach((v) => {
    const b = document.createElement('button'),
      img = new Image(),
      k = key(v)
    section.append(b)
    b.dataset.key = k
    b.title = name(v)
    b.setAttribute('aria-pressed', String(k === key(original)))
    b.style.setProperty('--tone', colors[v.element])
    b.onclick = () => {
      if (id === 'collection' && !batch.some((item) => key(item) === k)) {
        extra = extra.map((item) => (key(item) === k ? batch[5] : item))
        batch = [v, ...batch.slice(0, 5)]
        gallery('lineup', batch)
      }
      choose(v)
      dialog.close()
    }
    img.alt = name(v)
    b.append(img)
    if (id === 'collection') b.append(name(v))
    const render = () => {
      if (!b.isConnected || (id === 'collection' && !dialog.open)) return
      if (!cache.has(k)) {
        if (cache.size > 80) cache.delete(cache.keys().next().value!)
        cache.set(k, view.thumb(v))
      }
      img.src = cache.get(k)!
    }
    if (cache.has(k)) render()
    else queue.push(render)
  })
  if (!list.length) section.textContent = 'Save a dragon in the studio to keep its traits here.'
  pump()
}
const queue: (() => void)[] = []
let busy = false
function pump() {
  if (!busy && queue.length) {
    busy = true
    requestAnimationFrame(() => {
      queue.shift()?.()
      busy = false
      pump()
    })
  }
}
function openGallery(isSaved: boolean) {
  el('dialog-title').textContent = isSaved ? 'Saved dragons' : 'Dragon gallery'
  el('more').hidden = isSaved
  dialog.showModal()
  gallery('collection', isSaved ? saved : [...batch, ...extra])
}
el('saved').onclick = () => openGallery(true)
el('compare').onclick = () => openGallery(false)
el('more').onclick = () => {
  shuffle()
  gallery('collection', [...batch, ...extra])
}
el('close').onclick = () => dialog.close()
el('tab').onclick = () => view.fit()
el('save').onclick = () => {
  const next = saved.some((v) => key(v) === key(d))
    ? saved.filter((v) => key(v) !== key(d))
    : [{ ...d }, ...saved]
  try {
    localStorage.setItem(storage, JSON.stringify(next))
    saved = next
    updateSaved()
  } catch {
    notify('Browser storage is unavailable or full.')
  }
}
el('reset').onclick = () => choose(original)
el('fit').onclick = () => view.fit()
el('download').onclick = () => view.exportPNG(name(d) + '-' + d.seed)
for (const k of ['rotate', 'silhouette'] as const)
  el(k).onclick = () => {
    const enabled = el(k).getAttribute('aria-pressed') !== 'true'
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
  const rows = Array.from({ length: 12 }, (_, i) => ({ ...fresh(), body: i % 3, element: i % 5 }))
  batch = rows.slice(0, 6)
  extra = rows.slice(6)
  gallery('lineup', batch)
}
choose(original)
gallery('lineup', batch)

