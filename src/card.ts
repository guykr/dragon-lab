import lettering from '@fontsource/almendra/files/almendra-latin-700-normal.woff2?inline'
import { BicepsFlexed, Feather, Flame, Heart, Leaf, Rabbit, Shield, Snowflake, WandSparkles, Waves, Zap } from 'lucide'
import { checksum, inscribe, type Card } from './cardcode.ts'
import { level, name as born, stageNames, traits, weaned, type DNA } from './dna.ts'
import type { PoseName } from './poses.ts'
import { encode } from './qr.ts'
import { palettes, scenery, type Box, type Palette } from './scenery.ts'
import type { Sitting } from './stage.ts'
import { moves, power, rarities, rarity, statNames, stats, statsOf, type Stat } from './stats.ts'

// A playing card is two and a half by three and a half inches. This is 600 dots
// to the inch.
export const cardSize = [1500, 2100] as const
const [W, H] = cardSize
// The dragon is exposed for this box, which is larger than the window in the
// frame, so wings and horns can reach over the edge.
const room: Box = { x: 30, y: 200, w: 1440, h: 984 }
export const portraitSize = [room.w, room.h] as const
const art: Box = { x: 76, y: 232, w: 1348, h: 1010 }
const tablet: Box = { x: 988, y: 1572, w: 436, h: 436 }

type Ctx = CanvasRenderingContext2D
type Icon = typeof Flame
const symbols: Icon[] = [Leaf, Flame, Snowflake, Zap, Waves]
const marks: Record<Stat, Icon> = { might: BicepsFlexed, speed: Rabbit, sky: Feather, guard: Shield, magic: WandSparkles, charm: Heart }

const display = '"Almendra"',
  plain = '"Manrope Variable", sans-serif'
let fonts: Promise<unknown> | undefined
const ready = () =>
  (fonts ??= new FontFace('Almendra', `url(${lettering})`)
    .load()
    .then((face) => document.fonts.add(face))
    .then(() => Promise.all([500, 800].map((w) => document.fonts.load(w + ' 40px "Manrope Variable"'))))
    // Any other font still makes a card.
    .catch(() => {}))

function drawIcon(ctx: Ctx, icon: Icon, x: number, y: number, size: number, color: string, weight = 2) {
  ctx.save()
  ctx.translate(x - size / 2, y - size / 2)
  ctx.scale(size / 24, size / 24)
  ctx.strokeStyle = color
  ctx.lineWidth = weight
  ctx.lineCap = ctx.lineJoin = 'round'
  for (const [tag, a] of icon)
    if (tag === 'path') ctx.stroke(new Path2D(String(a.d)))
  ctx.restore()
}
// Write on one line, smaller if it has to be, and cut only as a last resort.
function write(ctx: Ctx, text: string, x: number, y: number, max: number, size: number, font: string, weight = 800, least = 0.45) {
  let fitted = text,
    at = size
  const set = () => (ctx.font = `${weight} ${at}px ${font}`)
  set()
  const wide = ctx.measureText(text).width
  if (wide > max) at = Math.max(least * size, (size * max) / wide)
  set()
  const letters = [...text]
  while (letters.length > 1 && ctx.measureText(fitted).width > max + 1) {
    letters.pop()
    fitted = letters.join('').trimEnd() + '…'
  }
  ctx.fillText(fitted, x, y)
  return ctx.measureText(fitted).width
}
const poly = (points: [number, number][]) => {
  const path = new Path2D()
  points.forEach((p, i) => (i ? path.lineTo(...p) : path.moveTo(...p)))
  path.closePath()
  return path
}
const hex = (x: number, y: number, r: number) =>
  poly(Array.from({ length: 6 }, (_, i) => [x + r * Math.sin((i * Math.PI) / 3), y - r * Math.cos((i * Math.PI) / 3)]))
// Window and tablets have bitten corners, like a plate cut to be held by claws.
function plate({ x, y, w, h }: Box, bite: number) {
  const path = new Path2D()
  path.moveTo(x + bite, y)
  path.lineTo(x + w - bite, y)
  path.arc(x + w, y, bite, Math.PI, Math.PI / 2, true)
  path.lineTo(x + w, y + h - bite)
  path.arc(x + w, y + h, bite, -Math.PI / 2, Math.PI, true)
  path.lineTo(x + bite, y + h)
  path.arc(x, y + h, bite, 0, -Math.PI / 2, true)
  path.lineTo(x, y + bite)
  path.arc(x, y, bite, Math.PI / 2, 0, true)
  path.closePath()
  return path
}
// One scale of the hide: square at the top, pointed below.
function scale(path: Path2D | Ctx, x: number, y: number, w: number, h: number) {
  path.moveTo(x, y)
  path.lineTo(x + w, y)
  path.lineTo(x + w, y + 0.5 * h)
  path.quadraticCurveTo(x + w, y + 0.88 * h, x + w / 2, y + h)
  path.quadraticCurveTo(x, y + 0.88 * h, x, y + 0.5 * h)
  path.closePath()
}

const precious = ['', '', '#f3c95f', '#b9f0f4']
// Rims grow more precious with rarity.
function foil(ctx: Ctx, p: Palette, tier: number) {
  if (tier === 3) {
    const g = ctx.createConicGradient(0.6, W / 2, H / 2)
    const spectrum = ['#ff9ec4', '#ffd98a', '#c9f7a5', '#8df0ea', '#9db8ff', '#e0a5ff', '#ff9ec4', '#ffe9a8', '#a5f5cf', '#92d4ff', '#c7a9ff', '#ff9ec4']
    spectrum.forEach((c, i) => g.addColorStop(i / (spectrum.length - 1), c))
    return g
  }
  const g = ctx.createLinearGradient(0, 0, W, H)
  const metals = [
    [p.main, p.light, p.main, p.deep, p.main, p.light, p.main],
    ['#8c93a8', '#f6f9ff', '#aeb6c9', '#6f768c', '#c6cddd', '#ffffff', '#8c93a8'],
    ['#b37a22', '#fff0b0', '#dfa93d', '#8a5a14', '#eec25a', '#fff6c9', '#b37a22'],
  ]
  metals[tier].forEach((c, i) => g.addColorStop(i / 6, c))
  return g
}

function drawCode(ctx: Ctx, card: Card, p: Palette) {
  const code = encode(inscribe(card))!,
    { size, dark } = code,
    // A quiet margin of three cells and more lets a camera find the edge.
    cell = tablet.w / (size + 7),
    x0 = tablet.x + 3.5 * cell,
    y0 = tablet.y + 3.5 * cell
  const middle = size / 2,
    core = code.strong ? 3.4 : 0
  const inFinder = (x: number, y: number) => (x < 7 && (y < 7 || y >= size - 7)) || (x >= size - 7 && y < 7)
  ctx.fillStyle = p.ink
  const scales = new Path2D()
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      if (!dark[y * size + x] || inFinder(x, y)) continue
      if (Math.hypot(x + 0.5 - middle, y + 0.5 - middle) < core + 0.3) continue
      // Neighbors in a row touch, and every scale hangs a little over the next.
      scale(scales, x0 + (x + 0.02) * cell, y0 + (y + 0.01) * cell, 0.96 * cell, 1.06 * cell)
    }
  ctx.fill(scales)
  // The three finders are dragon eyes.
  for (const [x, y] of [[0, 0], [size - 7, 0], [0, size - 7]]) {
    const ring = new Path2D()
    ring.roundRect(x0 + x * cell, y0 + y * cell, 7 * cell, 7 * cell, 2 * cell)
    ring.roundRect(x0 + (x + 1) * cell, y0 + (y + 1) * cell, 5 * cell, 5 * cell, 1.25 * cell)
    ctx.fill(ring, 'evenodd')
    ctx.beginPath()
    ctx.roundRect(x0 + (x + 2) * cell, y0 + (y + 2) * cell, 3 * cell, 3 * cell, 1.05 * cell)
    ctx.fill()
  }
  if (core) {
    const cx = x0 + middle * cell,
      cy = y0 + middle * cell
    ctx.fill(hex(cx, cy, (core - 0.1) * cell))
    drawIcon(ctx, symbols[card.dragon.element], cx, cy, 3.7 * cell, p.light, 2.3)
  }
}

export async function paintCard(target: HTMLCanvasElement, card: Card, sitting?: Sitting) {
  await ready()
  const d = card.dragon,
    ctx = target.getContext('2d')!,
    p = palettes[d.element],
    tier = rarity(d),
    metal = foil(ctx, p, tier),
    all = statsOf(d)
  target.width = W
  target.height = H
  ctx.textBaseline = 'alphabetic'

  // The hide of the card: overlapping scales inside a rim of foil.
  const outer = new Path2D()
  outer.roundRect(0, 0, W, H, 75)
  ctx.save()
  ctx.clip(outer)
  ctx.fillStyle = metal
  ctx.fillRect(0, 0, W, H)
  const inner = new Path2D()
  inner.roundRect(26, 26, W - 52, H - 52, 52)
  ctx.clip(inner)
  const hide = ctx.createLinearGradient(0, 0, 0, H)
  for (const [at, c] of [[0, p.deep], [0.5, p.ink], [1, p.deep]] as const) hide.addColorStop(at, c)
  ctx.fillStyle = hide
  ctx.fillRect(0, 0, W, H)
  ctx.lineWidth = 3
  for (let row = Math.ceil(H / 46); row >= -1; row--)
    for (let col = -1; col < 26; col++) {
      const path = new Path2D()
      scale(path, (col + (row % 2 ? 0.5 : 0)) * 60, row * 46, 60, 74)
      ctx.globalAlpha = 0.1
      ctx.strokeStyle = p.light
      ctx.stroke(path)
    }
  ctx.globalAlpha = 1
  ctx.restore()

  // The window, and the dragon stepping out of it.
  const window = plate(art, 44)
  ctx.save()
  ctx.clip(window)
  scenery(ctx, art, d.element, d.seed, sitting?.floor === undefined ? (sitting ? undefined : art.y + 0.84 * art.h) : room.y + sitting.floor * room.h)
  // The sky of a legend shimmers.
  if (tier === 3) {
    ctx.globalCompositeOperation = 'soft-light'
    ctx.fillStyle = metal
    ctx.fillRect(art.x, art.y, art.w, art.h)
    ctx.globalCompositeOperation = 'source-over'
  }
  if (sitting) ctx.drawImage(sitting.shadow, room.x, room.y)
  ctx.restore()
  ctx.lineWidth = 12
  ctx.strokeStyle = p.ink
  ctx.stroke(window)
  ctx.lineWidth = 7
  ctx.strokeStyle = metal
  ctx.stroke(window)
  if (sitting) {
    ctx.save()
    // Clear of the title above and the rim at the sides.
    ctx.beginPath()
    ctx.rect(26, 196, W - 52, art.y + art.h - 196)
    ctx.clip()
    ctx.shadowColor = p.ink + 'b0'
    ctx.shadowBlur = 22
    ctx.shadowOffsetY = 5
    ctx.drawImage(sitting.figure, room.x, room.y)
    ctx.restore()
  }

  // Title: element, name and level.
  const badge = hex(142, 128, 78)
  ctx.fillStyle = p.main
  ctx.fill(badge)
  ctx.lineWidth = 9
  ctx.strokeStyle = metal
  ctx.stroke(badge)
  drawIcon(ctx, symbols[d.element], 142, 128, 82, '#ffffff', 2.2)
  ctx.textAlign = 'right'
  ctx.fillStyle = p.light
  const digits = write(ctx, String(level(d)), 1418, 176, 330, 132, plain, 800)
  ctx.fillStyle = p.light + 'b8'
  write(ctx, 'LV', 1418 - digits - 14, 176, 90, 44, plain, 800)
  ctx.textAlign = 'left'
  ctx.fillStyle = '#ffffff'
  ctx.shadowColor = p.ink
  ctx.shadowBlur = 14
  write(ctx, card.name || born(d), 246, 166, 1418 - digits - 110 - 246, 124, display + ', ' + plain, 700, 0.4)
  ctx.shadowBlur = 0

  // The nameplate of its kind, with one claw for every step of rarity.
  const label: Box = { x: 210, y: 1188, w: 1080, h: 112 }
  const kind = plate(label, 30)
  ctx.fillStyle = p.ink
  ctx.fill(kind)
  ctx.lineWidth = 6
  ctx.strokeStyle = metal
  ctx.stroke(kind)
  ctx.textAlign = 'center'
  ctx.fillStyle = '#ffffff'
  write(ctx, traits.element[d.element] + ' ' + traits.body[d.body], W / 2, 1239, 800, 48, plain, 800)
  ctx.fillStyle = p.light
  const echo = d.echo !== undefined && d.echo !== d.element ? ' · ' + traits.element[d.echo] + ' tail' : ''
  write(ctx, [traits.build[d.build], stageNames[level(d) - 1] ?? 'Adult', traits.pattern[d.pattern] + ' skin'].join(' · ') + echo, W / 2, 1281, 940, 31, plain, 600)

  // Moves
  moves(d, all).forEach((move, i) => {
    const y = 1350 + 104 * i
    ctx.textAlign = 'left'
    const bubble = hex(122, y + 38, 44)
    ctx.fillStyle = move.rare ? precious[tier] : p.main
    ctx.fill(bubble)
    drawIcon(ctx, i ? marks[move.from] : symbols[d.element], 122, y + 38, 46, move.rare ? p.ink : '#ffffff', 2.3)
    ctx.fillStyle = '#ffffff'
    write(ctx, (move.rare ? '✦ ' : '') + move.title, 190, y + 32, 900, 48, plain, 800)
    ctx.fillStyle = p.light
    write(ctx, move.about, 190, y + 77, 1000, 34, plain, 500)
    ctx.textAlign = 'right'
    ctx.fillStyle = p.accent
    write(ctx, String(move.power), 1418, y + 62, 200, 78, plain, 800)
  })

  // Stats, measured in ten scales each.
  statNames.forEach((k, i) => {
    const y = 1572 + 73 * i,
      n = all[k]
    drawIcon(ctx, marks[k], 106, y + 36, 50, p.light, 2.1)
    ctx.textAlign = 'left'
    ctx.fillStyle = '#ffffff'
    write(ctx, stats[k], 156, y + 50, 190, 42, plain, 700)
    for (let j = 0; j < 10; j++) {
      const path = new Path2D()
      scale(path, 336 + 48 * j, y + 14, 42, 48)
      ctx.fillStyle = p.light + '26'
      ctx.fill(path)
      const share = Math.min(1, Math.max(0, n / 10 - j))
      if (!share) continue
      ctx.save()
      ctx.clip(path)
      ctx.fillStyle = k === 'charm' ? p.accent : p.main
      ctx.fillRect(336 + 48 * j, y + 14, 42 * share, 48)
      ctx.restore()
    }
    ctx.textAlign = 'right'
    ctx.fillStyle = '#ffffff'
    write(ctx, String(n), 936, y + 54, 100, 54, plain, 800)
  })

  const slab = plate({ x: tablet.x - 10, y: tablet.y - 10, w: tablet.w + 20, h: tablet.h + 20 }, 20)
  ctx.fillStyle = p.paper
  ctx.fill(slab)
  ctx.lineWidth = 6
  ctx.strokeStyle = metal
  ctx.stroke(slab)
  drawCode(ctx, card, p)

  ctx.textAlign = 'left'
  ctx.fillStyle = p.light + 'd0'
  for (let i = 0; i < 4; i++) {
    const claw = new Path2D()
    scale(claw, 82 + 30 * i, 2020, 24, 30)
    ctx.fillStyle = i <= tier ? metal : p.light + '30'
    ctx.fill(claw)
  }
  ctx.fillStyle = p.light
  write(ctx, rarities[tier] + (d.mutation ? ' · ' + d.mutation : '') + ' · Power ' + power(all), 214, 2045, 740, 29, plain, 700)
  ctx.textAlign = 'right'
  write(ctx, 'Dragon Lab · Gen ' + (d.generation ?? 0) + ' · No. ' + String(d.seed).padStart(6, '0'), 1424, 2045, 460, 24, plain, 600)
}

// Tell printers the size of the card, which a canvas leaves out: a pHYs chunk
// of dots per meter, right after the header.
export async function cardFile(canvas: HTMLCanvasElement): Promise<Blob | undefined> {
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'))
  if (!blob) return
  const chunk = new Uint8Array(21),
    view = new DataView(chunk.buffer),
    dots = Math.round(600 / 0.0254)
  view.setUint32(0, 9)
  chunk.set([112, 72, 89, 115], 4)
  view.setUint32(8, dots)
  view.setUint32(12, dots)
  chunk[16] = 1
  view.setUint32(17, checksum(chunk.subarray(4, 17)))
  return new Blob([blob.slice(0, 33), chunk, blob.slice(33)], { type: 'image/png' })
}

// The pose a card starts with. Hatchlings show both of their big eyes.
export const cardPose = (d: DNA): PoseName => (weaned(d) ? 'regal' : 'portrait')
