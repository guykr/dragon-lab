import { portraitStudies, starters, specimens, traits, type DNA } from './dna.ts'

type Study = { url: string; above: number; below: number }
const roster = [...portraitStudies, ...starters.slice(0, 3), ...specimens]
const levels = [1, 4, 8]
export function comparison(
  panel: HTMLElement,
  render: (d: DNA, face: boolean) => Promise<Study>,
  inspect: (d: DNA, level: number, face: boolean) => void,
) {
  const scroller = panel.querySelector<HTMLElement>('.study-scroll')!
  const jump = panel.querySelector('select')!
  const buttons = panel.querySelectorAll('button')
  let face = false,
    frame = 0,
    busy = false
  const cache = new Map<string, Study>()
  const visible = new Set<HTMLImageElement>()
  const cells = new Map<HTMLImageElement, { dna: DNA; age: number }>()
  const key = (img: HTMLImageElement) => img.alt + Number(face)
  // Equalise pixels per world unit and align the projected floor in each row.
  // The full-body render already contains everything we need for this view.
  function align(row: HTMLElement) {
    const images = Array.from(row.querySelectorAll('img'))
    const studies = images.map((img) => cache.get(key(img)))
    if (!studies.every((v): v is Study => v !== undefined)) return
    const top = Math.max(...studies.map((v) => v.above))
    const height = top + Math.max(...studies.map((v) => v.below))
    images.forEach((img, i) => {
      const { above, below } = studies[i]
      img.style.setProperty('--fit', String((above + below) / height))
      img.style.setProperty('--drop', (100 * (top - above)) / height + '%')
    })
  }
  function fill(img: HTMLImageElement) {
    const url = cache.get(key(img))?.url
    if (url) img.src = url
    else img.removeAttribute('src')
  }
  // One full mesh per frame. Cancel pending work on close or when scrolling
  // past a row. Encoded portraits also serve the silhouette view.
  function schedule() {
    if (frame || busy || panel.hidden) return
    frame = requestAnimationFrame(async () => {
      frame = 0
      const next = Array.from(visible).find((img) => !img.hasAttribute('src'))
      if (!next) return
      const { dna, age } = cells.get(next)!
      const slot = key(next),
        close = face
      busy = true
      try {
        cache.set(slot, await render({ ...dna, generation: age - 1 }, close))
      } finally {
        busy = false
      }
      // The view may have switched between faces and bodies meanwhile.
      if (slot === key(next)) fill(next)
      if (!close) align(next.closest('section')!)
      schedule()
    })
  }
  const observer = new IntersectionObserver(
    (entries) => {
      for (const item of entries) {
        const img = item.target as HTMLImageElement
        if (item.isIntersecting) visible.add(img)
        else visible.delete(img)
      }
      schedule()
    },
    { root: scroller },
  )
  buttons.forEach(
    (button, index) =>
      (button.onclick = () => {
        buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === button)))
        panel.classList.toggle('shadow-only', index === 2)
        panel.classList.toggle('shared-scale', index === 3)
        scroller.querySelector('p')!.textContent =
          index === 3
            ? 'Each row uses a shared scale. Select a dragon to inspect that age in 3D.'
            : 'Each row follows the same dragon. Portraits fit the frame. Select one to inspect it in 3D.'
        if (face !== (index === 1)) {
          face = index === 1
          cells.forEach((_, img) => fill(img))
          schedule()
        }
      }),
  )
  const rows = roster.map((dna, i) => {
    const label = traits.body[dna.body]
    jump.add(new Option(label, String(i)))
    const row = document.createElement('section')
    const title = document.createElement('h3')
    title.textContent = label
    const element = document.createElement('span')
    element.textContent = traits.element[dna.element]
    title.append(element)
    row.append(title)
    levels.forEach((age) => {
      const cell = document.createElement('button')
      const img = new Image()
      img.alt = label + ' · Level ' + age
      cell.title = 'Inspect ' + img.alt
      cell.onclick = () => inspect(dna, age, face)
      cell.append(img)
      row.append(cell)
      cells.set(img, { dna, age })
    })
    scroller.append(row)
    return row
  })
  jump.onchange = () => {
    if (jump.value === '') return
    rows[Number(jump.value)].scrollIntoView({ block: 'start' })
    jump.value = ''
  }
  return {
    open() {
      panel.hidden = false
      scroller.scrollTop = 0
      cells.forEach((_, img) => observer.observe(img))
    },
    close() {
      panel.hidden = true
      observer.disconnect()
      visible.clear()
      cancelAnimationFrame(frame)
      frame = 0
    },
  }
}
