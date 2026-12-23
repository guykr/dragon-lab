import { random } from './dna.ts'

// The painted world behind the dragon on a card, one for every element. Each is
// cut from flat layers like paper, and the seed moves its pieces around.
export type Palette = {
  ink: string
  deep: string
  main: string
  light: string
  accent: string
  paper: string
  sky: [string, string, string]
  sun: string
  far: string
  mid: string
  near: string
  ground: [string, string]
}
export const palettes: Palette[] = [
  {
    ink: '#0b2a24', deep: '#13473c', main: '#2f9f7c', light: '#c3f5cf', accent: '#ff93b2', paper: '#f1fae9',
    sky: ['#12665f', '#6fcfa6', '#fdf0c0'], sun: '#fff9dc', far: '#8fd8ae', mid: '#46a583', near: '#1d6b57', ground: ['#a5dc8f', '#2c7a5c'],
  },
  {
    ink: '#2a0d13', deep: '#571a1d', main: '#dc4f2c', light: '#ffd09a', accent: '#ffd95a', paper: '#fff1e0',
    sky: ['#3a1030', '#b0342c', '#ffb75e'], sun: '#ffe7ad', far: '#c65238', mid: '#7f2430', near: '#431324', ground: ['#d98a5c', '#581b26'],
  },
  {
    ink: '#0f1c40', deep: '#1f3b7c', main: '#4d8de0', light: '#d3f0ff', accent: '#c3b0ff', paper: '#eef8ff',
    sky: ['#1b2f78', '#5a9fe6', '#e2f6ff'], sun: '#ffffff', far: '#a4cff2', mid: '#6ea6e2', near: '#3767b4', ground: ['#eefaff', '#7fb2e4'],
  },
  {
    ink: '#160e33', deep: '#34216e', main: '#8157da', light: '#e2d0ff', accent: '#86f0ff', paper: '#f6f0ff',
    sky: ['#150d3a', '#4b2f9e', '#d0a6f4'], sun: '#f3e6ff', far: '#8a68cf', mid: '#5b3cab', near: '#2f1d68', ground: ['#a68ade', '#38246f'],
  },
  {
    ink: '#07233a', deep: '#0d4664', main: '#1698b4', light: '#b4f5ee', accent: '#ff9f86', paper: '#ecfbf8',
    sky: ['#0a3563', '#1a8fae', '#c4f6e2'], sun: '#f4fff2', far: '#63c8cc', mid: '#2596b0', near: '#0f5a7d', ground: ['#f3deb0', '#3a8f9f'],
  },
]
type Ctx = CanvasRenderingContext2D
export type Box = { x: number; y: number; w: number; h: number }

const TAU = Math.PI * 2
function blob(ctx: Ctx, x: number, y: number, r: number, ry = r) {
  ctx.beginPath()
  ctx.ellipse(x, y, r, ry, 0, 0, TAU)
  ctx.fill()
}
function shape(ctx: Ctx, points: [number, number][]) {
  ctx.beginPath()
  for (const p of points) ctx.lineTo(...p)
  ctx.closePath()
  ctx.fill()
}

export function scenery(ctx: Ctx, { x, y, w, h }: Box, element: number, seed: number, floor?: number) {
  const p = palettes[element],
    rand = random(seed ^ 0xca2d)
  for (let i = 0; i < 4; i++) rand()
  const between = (a: number, b: number) => a + (b - a) * rand()
  const down = (from: number, to: number, stops: string[]) => {
    const g = ctx.createLinearGradient(0, from, 0, to)
    stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c))
    return g
  }
  // Close-ups have no ground, so their horizon sinks low.
  const feet = floor === undefined ? y + 1.12 * h : floor,
    horizon = floor === undefined ? y + 0.86 * h : Math.min(feet - 0.1 * h, y + 0.8 * h),
    bottom = y + h
  ctx.fillStyle = down(y, horizon, p.sky)
  ctx.fillRect(x, y, w, h)

  // A sun with broad rays puts light behind the head and wings.
  const sx = x + w * between(0.42, 0.56),
    sy = y + 0.4 * h,
    sr = 0.3 * h
  ctx.save()
  ctx.globalAlpha = 0.13
  ctx.fillStyle = p.sun
  const turn = rand() * TAU
  for (let i = 0; i < 16; i++) {
    const a = turn + (i * TAU) / 16
    shape(ctx, [[sx, sy], [sx + 2 * w * Math.cos(a), sy + 2 * w * Math.sin(a)], [sx + 2 * w * Math.cos(a + 0.16), sy + 2 * w * Math.sin(a + 0.16)]])
  }
  for (const [r, a] of [[1.5, 0.16], [1.24, 0.24], [1, 0.62]]) {
    ctx.globalAlpha = a
    blob(ctx, sx, sy, r * sr)
  }
  ctx.restore()

  const ridge = (color: string, base: number, height: (u: number) => number) => {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.moveTo(x, bottom)
    for (let i = 0; i <= 120; i++) ctx.lineTo(x + (w * i) / 120, base - height(i / 120))
    ctx.lineTo(x + w, bottom)
    ctx.fill()
  }
  const waves = (size: number) => {
    const [a, b, c, d] = [rand() * TAU, rand() * TAU, between(5, 8), between(10, 15)]
    return (u: number) => size * (0.6 + 0.4 * Math.sin(a + c * u) + 0.18 * Math.sin(b + d * u))
  }
  const layers = [p.far, p.mid, p.near]
  const lay = (i: number) => horizon + (i - 1.4) * 0.03 * h
  if (element === 0) {
    for (let i = 0; i < 3; i++) {
      const line = waves((0.15 - 0.03 * i) * h)
      // Round trees stand on every hill and grow with nearness.
      ctx.fillStyle = layers[i]
      for (let n = 0; n < 9 - 2 * i; n++) {
        const u = rand(),
          r = (0.025 + 0.014 * i) * h * between(0.8, 1.3),
          tx = x + u * w,
          ty = lay(i) - line(u)
        ctx.fillRect(tx - 0.12 * r, ty - 1.4 * r, 0.24 * r, 2 * r)
        blob(ctx, tx, ty - 1.9 * r, r)
        blob(ctx, tx - 0.7 * r, ty - 1.3 * r, 0.7 * r)
        blob(ctx, tx + 0.7 * r, ty - 1.4 * r, 0.75 * r)
      }
      ridge(layers[i], lay(i), line)
    }
  } else if (element === 1) {
    for (let i = 0; i < 3; i++) {
      for (let n = 0; n < 4; n++) {
        const cx = x + w * ((n + between(0.1, 0.9)) / 4),
          tall = (0.27 - 0.07 * i) * h * between(0.6, 1.1),
          wide = tall * between(0.85, 1.15),
          lip = 0.13 * wide,
          top = lay(i) - tall
        ctx.fillStyle = down(top, lay(i), [layers[i], layers[Math.min(2, i + 1)]])
        shape(ctx, [[cx - wide, lay(i) + 40], [cx - 0.42 * wide, lay(i) - 0.45 * tall], [cx - lip, top], [cx - 0.3 * lip, top + 0.05 * tall], [cx + 0.4 * lip, top + 0.03 * tall], [cx + lip, top], [cx + 0.36 * wide, lay(i) - 0.5 * tall], [cx + wide, lay(i) + 40]])
        if (n % 2 === i % 2 && i < 2) {
          ctx.fillStyle = p.accent
          shape(ctx, [[cx - 0.6 * lip, top + 0.045 * tall], [cx + 0.6 * lip, top + 0.04 * tall], [cx + 0.35 * lip, top + 0.3 * tall], [cx + 0.7 * lip, top + 0.52 * tall], [cx + 0.1 * lip, top + 0.36 * tall], [cx - 0.35 * lip, top + 0.62 * tall], [cx - 0.2 * lip, top + 0.26 * tall]])
        }
      }
      ridge(layers[i], lay(i), waves(0.03 * h))
    }
  } else if (element === 2) {
    for (let i = 0; i < 3; i++) {
      for (let n = 0; n < 5; n++) {
        const cx = x + w * ((n + between(0.1, 0.9)) / 5),
          tall = (0.33 - 0.09 * i) * h * between(0.55, 1.1),
          wide = 0.62 * tall,
          top = lay(i) - tall,
          lean = between(-0.12, 0.12) * wide
        ctx.fillStyle = layers[i]
        shape(ctx, [[cx - wide, lay(i) + 30], [cx + lean, top], [cx + wide, lay(i) + 30]])
        // The lit face, and snow with a ragged edge.
        ctx.fillStyle = '#ffffff30'
        shape(ctx, [[cx - wide, lay(i) + 30], [cx + lean, top], [cx + 0.12 * wide, lay(i) - 0.4 * tall], [cx - 0.1 * wide, lay(i) + 30]])
        ctx.fillStyle = '#ffffffd8'
        const t = 0.27
        shape(ctx, [[cx + lean, top], [cx + lean + (wide - lean) * t, top + tall * t], [cx + lean + 0.1 * wide, top + 0.2 * tall], [cx + lean, top + 0.31 * tall], [cx + lean - 0.11 * wide, top + 0.2 * tall], [cx + lean - (wide + lean) * t, top + tall * t]])
      }
      ridge(layers[i], lay(i), waves(0.03 * h))
    }
  } else if (element === 3) {
    ctx.save()
    ctx.shadowColor = p.accent
    ctx.shadowBlur = 40
    for (const side of [between(0.08, 0.2), between(0.8, 0.92)]) {
      ctx.strokeStyle = '#eafdff'
      ctx.lineWidth = 9
      ctx.lineJoin = 'miter'
      ctx.beginPath()
      let bx = x + side * w
      for (let k = 0, by = y; k < 8; k++) {
        ctx.lineTo(bx, by)
        bx += (k % 2 ? 1 : -1) * between(20, 62)
        by += 0.085 * h * between(0.7, 1.3)
      }
      ctx.stroke()
    }
    ctx.restore()
    for (let i = 0; i < 3; i++) {
      const line = waves((0.12 - 0.03 * i) * h)
      ctx.fillStyle = layers[i]
      for (let n = 0; n <= 13; n++) {
        const u = n / 13
        blob(ctx, x + u * w, lay(i) - line(u), (0.055 + 0.012 * i) * h * between(0.75, 1.35))
      }
      ridge(layers[i], lay(i), line)
      ctx.fillStyle = '#ffffff18'
      for (let n = 0; n < 6; n++) {
        const u = rand()
        blob(ctx, x + u * w, lay(i) - line(u) - 0.01 * h, 0.05 * h, 0.018 * h)
      }
    }
  } else {
    // Rows of round waves, each curling over the one behind it.
    const r = 0.092 * w
    for (let row = 0; row < 5; row++)
      for (let n = -1; n < 12; n++) {
        const cx = x + (n + (row % 2) / 2) * r * 1.02,
          cy = horizon - (3.2 - row) * 0.42 * r + 0.3 * r * Math.sin(n * 1.3 + row)
        const tone = [p.far, p.far, p.mid, p.mid, p.near][row]
        for (const [k, c] of [[1, p.light], [0.93, tone], [0.7, p.light], [0.63, tone], [0.4, p.light], [0.33, tone]] as const) {
          ctx.fillStyle = c
          blob(ctx, cx, cy, k * 0.62 * r)
        }
      }
    ridge(p.near, horizon + 0.02 * h, () => 0)
  }

  // Ground under the feet, brightest where the dragon stands.
  if (floor !== undefined) {
    const top = horizon + 0.035 * h
    ctx.fillStyle = down(top, bottom, p.ground)
    ctx.beginPath()
    ctx.moveTo(x, bottom)
    for (let i = 0; i <= 60; i++) ctx.lineTo(x + (w * i) / 60, top + 0.02 * h * Math.cos(((i / 60) * 2 - 1) * 1.6 + 3.14) + 5 * Math.sin(i * 0.9))
    ctx.lineTo(x + w, bottom)
    ctx.fill()
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    glow.addColorStop(0, '#ffffff70')
    glow.addColorStop(1, '#ffffff00')
    ctx.save()
    ctx.translate(x + w / 2, feet)
    ctx.scale(0.46 * w, 0.12 * h)
    ctx.fillStyle = glow
    blob(ctx, 0, 0, 1)
    ctx.restore()
  }

  // Something light drifts in the air: petals, embers, snow, sparks, bubbles.
  for (let i = 0; i < 46; i++) {
    const px = x + rand() * w,
      py = y + rand() * h * 0.86,
      s = between(5, 15) * (i % 7 ? 1 : 1.7)
    ctx.save()
    ctx.translate(px, py)
    ctx.rotate(rand() * TAU)
    ctx.globalAlpha = between(0.45, 0.95)
    ctx.fillStyle = [p.accent, i % 3 ? p.accent : p.light, '#ffffff', p.accent, p.light][element]
    if (element === 0) blob(ctx, 0, 0, s, 0.55 * s)
    else if (element === 1) shape(ctx, [[0, -s], [0.5 * s, 0], [0, s], [-0.5 * s, 0]])
    else if (element === 2) blob(ctx, 0, 0, 0.5 * s)
    else if (element === 3) shape(ctx, [[0, -1.3 * s], [0.22 * s, -0.22 * s], [1.3 * s, 0], [0.22 * s, 0.22 * s], [0, 1.3 * s], [-0.22 * s, 0.22 * s], [-1.3 * s, 0], [-0.22 * s, -0.22 * s]])
    else {
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 2.5
      ctx.beginPath()
      ctx.arc(0, 0, s, 0, TAU)
      ctx.stroke()
      blob(ctx, -0.35 * s, -0.35 * s, 0.2 * s)
    }
    ctx.restore()
  }
}
