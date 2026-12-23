import lettering from '@fontsource/almendra/files/almendra-latin-700-normal.woff2?inline'
import { BicepsFlexed, Feather, Flame, Heart, Leaf, Rabbit, Shield, Snowflake, WandSparkles, Waves, Zap } from 'lucide'
import { checksum, inscribe, type Card } from './cardcode.ts'
import { level, name as born, random, stageNames, traits, weaned, type DNA } from './dna.ts'
import { look } from './shape.ts'
import type { PoseName } from './poses.ts'
import { air, palettes, sky, type Box, type Palette } from './scenery.ts'
import type { Sitting } from './stage.ts'
import { moves, power, rarities, rarity, statNames, stats, statsOf, type Stat } from './stats.ts'
import { bites, cardSize, carve, eye, eyes, girth, jaw, slots } from './teeth.ts'

// A playing card is two and a half by three and a half inches. The card has 600
// dots to the inch.
const [W, H] = cardSize
// The teeth take up the edge. Everything else stays inside them.
const mouth = jaw.rim + jaw.cell * jaw.cells
const page: Box = { x: mouth, y: mouth, w: W - 2 * mouth, h: H - 2 * mouth }
const art: Box = { x: 148, y: 274, w: 1204, h: 1070 }
// The dragon is exposed for this box, which is larger than the window in the
// frame, so wings and horns can reach over its edge.
const room: Box = { x: 118, y: 244, w: 1264, h: 1100 }
export const portraitSize = [room.w, room.h] as const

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

// The dragon of the logo, as in the header of the page.
const logo = new Path2D(
  'M4 27 14 12 10 3 24 10 39 4 31 15 45 12 35 22 43 24 35 32Q26 28 19 36L31 33 18 45 7 41 14 31 26 25 17 22 10 29 5 30ZM14 18 21 19 21 15Z',
)
function drawLogo(ctx: Ctx, x: number, y: number, size: number, fill: string | CanvasGradient) {
  const path = new Path2D()
  path.addPath(logo, new DOMMatrix([size / 48, 0, 0, size / 48, x - size / 2, y - size / 2]))
  ctx.fillStyle = fill
  ctx.fill(path, 'evenodd')
}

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

// A tooth from its root at the origin to its tip. Along its middle it is as wide
// as `girth` says, which is all that a reader looks at. The rest is up to it:
// fangs, hooks, chisels and stumps.
function tooth(long: number, pitch: number, roll: () => number) {
  const path = new Path2D(),
    size = long / jaw.cell,
    kind = roll(),
    steps = 22,
    tip = long + 0.2 * jaw.cell
  const plump = 0.86 + 0.24 * roll(),
    hook = (roll() < 0.5 ? -1 : 1) * (0.03 + 0.05 * roll())
  // Half the width on one side, as a share of the pitch.
  const width = (t: number, side: number) => {
    const blunt = girth(t)
    if (size > 2.5 && kind < 0.62) {
      // A fang, fuller on one side.
      const fang = 0.45 * plump * (1 - t ** 1.7) ** 0.72
      return fang * (1 + side * hook * 4 * t)
    }
    // A chisel with straight sides and a worn edge.
    if (kind > 0.8) return Math.min(0.41, 0.47 * plump * (1 - 0.35 * t)) * (1 - t ** 14) ** 0.5
    return blunt * (0.92 + 0.12 * plump)
  }
  const points: [number, number][] = []
  for (const side of [-1, 1])
    for (let i = 0; i <= steps; i++) {
      const t = side < 0 ? i / steps : 1 - i / steps
      points.push([side * pitch * width(t, side), tip * t])
    }
  path.moveTo(points[0][0], -4)
  for (const q of points) path.lineTo(...q)
  path.lineTo(points.at(-1)![0], -4)
  path.closePath()
  return path
}

// The frame: a jaw with the dragon written in its teeth, and an eye in every
// corner that shows a reader where to look.
function drawJaw(ctx: Ctx, card: Card, p: Palette, metal: CanvasGradient) {
  const roll = random(card.dragon.seed ^ 0x7ee7)
  for (let i = 0; i < 4; i++) roll()
  const deep = jaw.cell * jaw.cells
  // The dark of the mouth.
  const band = new Path2D()
  band.rect(0, 0, W, H)
  band.rect(page.x, page.y, page.w, page.h)
  ctx.save()
  ctx.clip(band, 'evenodd')
  ctx.fillStyle = p.ink
  ctx.fillRect(jaw.rim, jaw.rim, W - 2 * jaw.rim, H - 2 * jaw.rim)
  ctx.restore()
  // Gums swell around the roots.
  const gum = (s: (typeof slots)[number], inner: boolean, color: string, reach: number) => {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.ellipse(0, inner ? deep + 5 : -5, 0.56 * s.pitch, reach, 0, 0, 7)
    ctx.fill()
  }
  const teeth = carve(inscribe(card))
  const each = (draw: (s: (typeof slots)[number], bite: number) => void) => {
    for (const [i, s] of slots.entries()) {
      ctx.save()
      ctx.transform(s.along[0], s.along[1], s.out[0], s.out[1], s.x, s.y)
      draw(s, teeth[i])
      ctx.restore()
    }
  }
  each((s) => {
    for (const inner of [false, true]) {
      gum(s, inner, p.gum, 9)
      gum(s, inner, p.main, 5.5)
    }
  })
  each((s, bite) => {
    for (const [k, cells] of bites[bite].entries()) {
      const long = cells * jaw.cell,
        path = tooth(long, s.pitch, roll),
        g = ctx.createLinearGradient(0, 0, 0, long)
      // Old at the root and white at the tip.
      const age = roll()
      g.addColorStop(0, age < 0.3 ? '#d8b98a' : '#e6cfa6')
      g.addColorStop(Math.min(0.5, 7 / long), '#f4e7cc')
      g.addColorStop(1, '#fffdf6')
      ctx.save()
      if (k) ctx.transform(1, 0, 0, -1, 0, deep)
      ctx.lineWidth = 3.5
      ctx.strokeStyle = p.ink
      ctx.stroke(path)
      ctx.fillStyle = g
      ctx.fill(path)
      // One side lies in shade, whichever way the edge runs.
      ctx.clip(path)
      const lit = s.along[0] + s.along[1] > 0 ? 1 : -1
      ctx.fillStyle = '#8a6a4a38'
      ctx.fillRect(lit > 0 ? 0.2 * s.pitch : -0.6 * s.pitch, -5, 0.4 * s.pitch, long + 10)
      ctx.fillStyle = '#ffffffc0'
      ctx.fillRect(-lit * 0.2 * s.pitch - 1.5, 6, 3, Math.max(0, long - 16))
      ctx.restore()
    }
  })
  // The rim, and the edge of the page.
  ctx.fillStyle = metal
  const rim = new Path2D()
  rim.rect(0, 0, W, H)
  rim.roundRect(jaw.rim, jaw.rim, W - 2 * jaw.rim, H - 2 * jaw.rim, 62)
  ctx.fill(rim, 'evenodd')

  const u = eye.unit
  for (const { x, y } of eyes) {
    const disk = (r: number, fill: string | CanvasGradient) => {
      ctx.fillStyle = fill
      ctx.beginPath()
      ctx.arc(x, y, r * u, 0, 7)
      ctx.fill()
    }
    // Lids of scales, pale like horn.
    disk(4.9, p.gum)
    const lid = ctx.createLinearGradient(x - 50, y - 50, x + 50, y + 50)
    lid.addColorStop(0, '#fffdf2')
    lid.addColorStop(1, '#eadcbd')
    disk(4.6, lid)
    ctx.strokeStyle = '#b99a6e80'
    ctx.lineWidth = 2
    for (let i = 0; i < 20; i++) {
      const a = (i * Math.PI) / 10
      ctx.beginPath()
      ctx.arc(x + 4.6 * u * Math.cos(a), y + 4.6 * u * Math.sin(a), 8.4, a + 1.6, a + 4.68)
      ctx.stroke()
    }
    disk(3.5, p.ink)
    const iris = ctx.createRadialGradient(x, y, 1.4 * u, x, y, 2.5 * u)
    iris.addColorStop(0, '#fff6cf')
    iris.addColorStop(1, p.iris)
    disk(2.5, iris)
    ctx.strokeStyle = p.main + '70'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    for (let i = 0; i < 36; i++) {
      const a = (i * Math.PI) / 18
      ctx.moveTo(x + 1.9 * u * Math.cos(a), y + 1.9 * u * Math.sin(a))
      ctx.lineTo(x + 2.45 * u * Math.cos(a), y + 2.45 * u * Math.sin(a))
    }
    ctx.stroke()
    disk(1.5, p.ink)
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(x + 0.86 * u, y - 0.86 * u, 0.3 * u, 0, 7)
    ctx.fill()
  }
}

// The back that every card shares. It says nothing about the dragon on the other
// side, and is only seen on screen, so no reader ever looks at it.
const night: Palette = { ...palettes[0], main: '#8d72e6', light: '#d3c6ff', deep: '#3a2d70', ink: '#120e22', gum: '#4a2a5e' }
export async function paintBack(target: HTMLCanvasElement) {
  await ready()
  const ctx = target.getContext('2d')!,
    p = night,
    roll = random(48),
    [x, y] = [W / 2, 930]
  target.width = W
  target.height = H
  const metal = foil(ctx, p, 0)
  ctx.beginPath()
  ctx.roundRect(0, 0, W, H, 75)
  ctx.clip()
  ctx.fillStyle = metal
  ctx.fillRect(0, 0, W, H)
  // Scales, lit from the middle.
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(jaw.rim, jaw.rim, W - 2 * jaw.rim, H - 2 * jaw.rim, 62)
  ctx.clip()
  ctx.fillStyle = p.ink
  ctx.fillRect(0, 0, W, H)
  ctx.lineWidth = 4
  for (let row = Math.ceil(H / 62); row >= -1; row--)
    for (let col = -1; col < 19; col++) {
      const left = (col + (row % 2 ? 0.5 : 0)) * 82,
        top = row * 62,
        glow = Math.max(0, 1 - Math.hypot(left + 41 - x, top + 50 - y) / 1250),
        path = new Path2D(),
        g = ctx.createLinearGradient(0, top + 30, 0, top + 100)
      scale(path, left, top, 82, 100)
      g.addColorStop(0, p.ink)
      g.addColorStop(1, p.deep)
      ctx.fillStyle = p.ink
      ctx.fill(path)
      ctx.globalAlpha = 0.12 + 0.88 * glow
      ctx.fillStyle = g
      ctx.fill(path)
      ctx.globalAlpha = 0.06 + 0.5 * glow ** 1.6
      ctx.strokeStyle = p.main
      ctx.stroke(path)
      ctx.globalAlpha = 1
    }
  ctx.restore()
  ctx.lineWidth = 7
  ctx.strokeStyle = metal
  ctx.stroke(plate({ x: 62, y: 62, w: W - 124, h: H - 124 }, 74))

  // An open mouth around the logo.
  const disk = (r: number, fill: string | CanvasGradient) => {
    ctx.fillStyle = fill
    ctx.beginPath()
    ctx.arc(x, y, r, 0, 7)
    ctx.fill()
  }
  ctx.save()
  ctx.shadowColor = '#000000b0'
  ctx.shadowBlur = 60
  ctx.shadowOffsetY = 18
  disk(520, metal)
  ctx.restore()
  disk(506, p.gum)
  const dark = ctx.createRadialGradient(x, y, 0, x, y, 480)
  dark.addColorStop(0, p.deep)
  dark.addColorStop(1, p.ink)
  disk(484, dark)
  const teeth = 40
  for (let i = 0; i < teeth; i++) {
    const long = jaw.cell * (i % 2 ? 5 : 8),
      path = tooth(long, 70, roll),
      g = ctx.createLinearGradient(0, 0, 0, long)
    g.addColorStop(0, '#e0c9a4')
    g.addColorStop(0.4, '#f4e7cc')
    g.addColorStop(1, '#fffdf6')
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate((2 * Math.PI * i) / teeth)
    ctx.translate(0, -492)
    ctx.lineWidth = 6
    ctx.strokeStyle = p.ink
    ctx.stroke(path)
    ctx.fillStyle = g
    ctx.fill(path)
    ctx.restore()
  }
  ctx.save()
  ctx.shadowColor = p.main
  ctx.shadowBlur = 70
  const shine = ctx.createLinearGradient(x - 250, y - 250, x + 250, y + 250)
  shine.addColorStop(0, '#ffffff')
  shine.addColorStop(0.5, p.light)
  shine.addColorStop(1, p.main)
  drawLogo(ctx, x, y, 580, shine)
  ctx.shadowColor = p.ink
  ctx.shadowBlur = 40
  ctx.textAlign = 'center'
  ctx.fillStyle = '#ffffff'
  write(ctx, 'Dragon Lab', x, 1720, 1100, 210, display + ', ' + plain, 700)
  ctx.restore()
}

export async function paintCard(target: HTMLCanvasElement, card: Card, sitting: Sitting) {
  await ready()
  // Painted in software. A graphics card smooths small shapes a little differently
  // the first time, and the same dragon has to give the same file.
  const d = card.dragon,
    ctx = target.getContext('2d', { willReadFrequently: true })!,
    p = palettes[d.element],
    tier = rarity(d),
    metal = foil(ctx, p, tier),
    all = statsOf(d)
  target.width = W
  target.height = H
  ctx.textBaseline = 'alphabetic'
  ctx.save()
  const outer = new Path2D()
  outer.roundRect(0, 0, W, H, 75)
  ctx.clip(outer)
  drawJaw(ctx, card, p, metal)

  // The hide of the card: overlapping scales.
  ctx.save()
  ctx.beginPath()
  ctx.rect(page.x, page.y, page.w, page.h)
  ctx.clip()
  const hide = ctx.createLinearGradient(0, page.y, 0, page.y + page.h)
  for (const [at, c] of [[0, p.deep], [0.5, p.ink], [1, p.deep]] as const) hide.addColorStop(at, c)
  ctx.fillStyle = hide
  ctx.fillRect(page.x, page.y, page.w, page.h)
  ctx.lineWidth = 3
  for (let row = Math.ceil(H / 46); row >= 1; row--)
    for (let col = 0; col < 25; col++) {
      const path = new Path2D()
      scale(path, (col + (row % 2 ? 0.5 : 0)) * 60, row * 46, 60, 74)
      ctx.globalAlpha = 0.1
      ctx.strokeStyle = p.light
      ctx.stroke(path)
    }
  ctx.globalAlpha = 1
  ctx.restore()
  ctx.lineWidth = 7
  ctx.strokeStyle = metal
  ctx.strokeRect(page.x + 3.5, page.y + 3.5, page.w - 7, page.h - 7)

  // The window, and the dragon stepping out of it.
  const window = plate(art, 40)
  ctx.save()
  ctx.clip(window)
  sky(ctx, art, d.element, d.seed)
  // The sky of a legend shimmers.
  if (tier === 3) {
    ctx.globalCompositeOperation = 'soft-light'
    ctx.fillStyle = metal
    ctx.fillRect(art.x, art.y, art.w, art.h)
    ctx.globalCompositeOperation = 'source-over'
  }
  ctx.drawImage(sitting.place, room.x, room.y)
  air(ctx, art, d.element, d.seed)
  ctx.restore()
  ctx.lineWidth = 12
  ctx.strokeStyle = p.ink
  ctx.stroke(window)
  ctx.lineWidth = 7
  ctx.strokeStyle = metal
  ctx.stroke(window)
  if (sitting.figure) {
    ctx.save()
    // Only what lies outside of the window, clear of the ground at its foot.
    const over = new Path2D()
    over.rect(room.x, room.y, room.w, 0.8 * room.h)
    over.addPath(plate({ x: art.x + 4, y: art.y + 4, w: art.w - 8, h: art.h }, 40))
    ctx.clip(over, 'evenodd')
    ctx.beginPath()
    ctx.rect(room.x, room.y, room.w, 0.8 * room.h)
    ctx.clip()
    ctx.shadowColor = p.ink + 'b0'
    ctx.shadowBlur = 16
    ctx.shadowOffsetY = 5
    ctx.drawImage(sitting.figure, room.x, room.y)
    ctx.restore()
  }

  // The logo is a watermark in the corner of the art, over all that is in it. Its
  // shade keeps it visible on snow.
  ctx.save()
  ctx.globalAlpha = 0.7
  ctx.shadowColor = p.ink
  ctx.shadowBlur = 22
  drawLogo(ctx, 1268, 1212, 124, '#ffffff')
  ctx.restore()

  // Title: element, name and level.
  const [left, right] = [148, 1352]
  const badge = hex(208, 192, 62)
  ctx.fillStyle = p.main
  ctx.fill(badge)
  ctx.lineWidth = 7
  ctx.strokeStyle = metal
  ctx.stroke(badge)
  drawIcon(ctx, symbols[d.element], 208, 192, 66, '#ffffff', 2.2)
  ctx.textAlign = 'right'
  ctx.fillStyle = p.light
  const digits = write(ctx, String(level(d)), right, 232, 280, 112, plain, 800)
  ctx.fillStyle = p.light + 'b8'
  write(ctx, 'LV', right - digits - 12, 232, 80, 38, plain, 800)
  ctx.textAlign = 'left'
  ctx.fillStyle = '#ffffff'
  ctx.shadowColor = p.ink
  ctx.shadowBlur = 14
  write(ctx, card.name || born(d), 292, 226, right - digits - 96 - 292, 108, display + ', ' + plain, 700, 0.4)
  ctx.shadowBlur = 0

  // The nameplate of its kind.
  const label: Box = { x: 250, y: 1296, w: 1000, h: 104 }
  const kind = plate(label, 28)
  ctx.fillStyle = p.ink
  ctx.fill(kind)
  ctx.lineWidth = 6
  ctx.strokeStyle = metal
  ctx.stroke(kind)
  ctx.textAlign = 'center'
  ctx.fillStyle = '#ffffff'
  write(ctx, traits.element[d.element] + ' ' + traits.body[d.body], W / 2, 1343, 780, 46, plain, 800)
  ctx.fillStyle = p.light
  const echo = d.echo !== undefined && d.echo !== d.element ? ' · ' + traits.element[d.echo] + ' tail' : ''
  write(ctx, [look(d), stageNames[level(d) - 1] ?? 'Adult', traits.pattern[d.pattern] + ' skin'].join(' · ') + echo, W / 2, 1383, 880, 30, plain, 600)

  // Moves
  moves(d, all).forEach((move, i) => {
    const y = 1428 + 100 * i
    ctx.textAlign = 'left'
    const bubble = hex(192, y + 42, 42)
    ctx.fillStyle = move.rare ? precious[tier] : p.main
    ctx.fill(bubble)
    drawIcon(ctx, i ? marks[move.from] : symbols[d.element], 192, y + 42, 44, move.rare ? p.ink : '#ffffff', 2.3)
    ctx.fillStyle = '#ffffff'
    write(ctx, (move.rare ? '✦ ' : '') + move.title, 256, y + 38, 860, 46, plain, 800)
    ctx.fillStyle = p.light
    write(ctx, move.about, 256, y + 79, 900, 32, plain, 500)
    ctx.textAlign = 'right'
    ctx.fillStyle = p.accent
    write(ctx, String(move.power), right, y + 66, 180, 74, plain, 800)
  })

  // Stats in two columns, measured in ten scales each.
  ctx.fillStyle = p.light + '30'
  ctx.fillRect(left, 1642, right - left, 3)
  statNames.forEach((k, i) => {
    const x = left + (i % 2) * 622,
      y = 1664 + 76 * Math.floor(i / 2),
      n = all[k]
    drawIcon(ctx, marks[k], x + 26, y + 36, 48, p.light, 2.1)
    ctx.textAlign = 'left'
    ctx.fillStyle = '#ffffff'
    write(ctx, stats[k], x + 64, y + 50, 124, 38, plain, 700)
    for (let j = 0; j < 10; j++) {
      const path = new Path2D()
      scale(path, x + 198 + 29 * j, y + 16, 25, 42)
      ctx.fillStyle = p.light + '26'
      ctx.fill(path)
      const share = Math.min(1, Math.max(0, n / 10 - j))
      if (!share) continue
      ctx.save()
      ctx.clip(path)
      ctx.fillStyle = k === 'charm' ? p.accent : p.main
      ctx.fillRect(x + 198 + 29 * j, y + 14, 25 * share, 46)
      ctx.restore()
    }
    ctx.textAlign = 'right'
    ctx.fillStyle = '#ffffff'
    write(ctx, String(n), x + 582, y + 54, 86, 50, plain, 800)
  })

  // One claw for every step of rarity.
  ctx.textAlign = 'left'
  for (let i = 0; i < 4; i++) {
    const claw = new Path2D()
    scale(claw, left + 30 * i, 1922, 24, 32)
    ctx.fillStyle = i <= tier ? metal : p.light + '30'
    ctx.fill(claw)
  }
  ctx.fillStyle = p.light
  write(ctx, rarities[tier] + (d.mutation ? ' · ' + d.mutation : '') + ' · Power ' + power(all), left + 134, 1948, 610, 30, plain, 700)
  ctx.textAlign = 'right'
  write(ctx, 'Dragon Lab · Gen ' + (d.generation ?? 0) + ' · No. ' + String(d.seed).padStart(6, '0'), right, 1948, 440, 24, plain, 600)
  ctx.restore()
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
