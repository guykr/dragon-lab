import { random } from './dna.ts'

// The colors of a card, and the sky and the air of each element. What stands on
// the ground is built in diorama.ts. The seed moves everything around.
export type Palette = {
  ink: string
  deep: string
  main: string
  light: string
  accent: string
  gum: string
  iris: string
  sky: [string, string, string]
  sun: string
}
export const palettes: Palette[] = [
  {
    ink: '#0b2a24', deep: '#13473c', main: '#2f9f7c', light: '#c3f5cf', accent: '#ff93b2', gum: '#1f6e52', iris: '#ffd54a',
    sky: ['#12665f', '#6fcfa6', '#fdf0c0'], sun: '#fff9dc',
  },
  {
    ink: '#2a0d13', deep: '#571a1d', main: '#dc4f2c', light: '#ffd09a', accent: '#ffd95a', gum: '#8e2a24', iris: '#ffb648',
    sky: ['#3a1030', '#b0342c', '#ffb75e'], sun: '#ffe7ad',
  },
  {
    ink: '#0f1c40', deep: '#1f3b7c', main: '#4d8de0', light: '#d3f0ff', accent: '#c3b0ff', gum: '#2f5aa8', iris: '#9fe6ff',
    sky: ['#1b2f78', '#5a9fe6', '#e2f6ff'], sun: '#ffffff',
  },
  {
    ink: '#160e33', deep: '#34216e', main: '#8157da', light: '#e2d0ff', accent: '#86f0ff', gum: '#5a379f', iris: '#8ef2ff',
    sky: ['#150d3a', '#4b2f9e', '#d0a6f4'], sun: '#f3e6ff',
  },
  {
    ink: '#07233a', deep: '#0d4664', main: '#1698b4', light: '#b4f5ee', accent: '#ff9f86', gum: '#12708c', iris: '#7df0d8',
    sky: ['#0a3563', '#1a8fae', '#c4f6e2'], sun: '#f4fff2',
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
function puff(ctx: Ctx, x: number, y: number, r: number, color: string, strength: string, ry = r) {
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
  g.addColorStop(0, color + strength)
  g.addColorStop(0.7, color + strength)
  g.addColorStop(1, color + '00')
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(r, ry)
  ctx.fillStyle = g
  blob(ctx, 0, 0, 1)
  ctx.restore()
}
const dice = (seed: number) => {
  const roll = random(seed)
  for (let i = 0; i < 4; i++) roll()
  return (a = 0, b = 1) => a + (b - a) * roll()
}

export function sky(ctx: Ctx, { x, y, w, h }: Box, element: number, seed: number) {
  const p = palettes[element],
    any = dice(seed ^ 0xca2d)
  const down = ctx.createLinearGradient(0, y, 0, y + 0.72 * h)
  p.sky.forEach((c, i) => down.addColorStop(i / 2, c))
  ctx.fillStyle = down
  ctx.fillRect(x, y, w, h)
  const [sx, sy] = [x + w * any(0.4, 0.6), y + 0.34 * h]
  if (element === 3)
    for (let i = 0; i < 260; i++) {
      ctx.globalAlpha = any(0.2, 1)
      ctx.fillStyle = i % 5 ? '#ffffff' : p.accent
      blob(ctx, x + any() * w, y + any() ** 1.5 * 0.7 * h, any(0.8, 2.6))
    }
  ctx.globalAlpha = 1
  puff(ctx, sx, sy, 0.72 * w, p.sun, '18')
  // Light fans out behind the head and wings.
  ctx.save()
  ctx.globalCompositeOperation = 'soft-light'
  const spin = any(0, TAU)
  for (let i = 0; i < 22; i++) {
    const a = spin + (i * TAU) / 22 + any(-0.06, 0.06),
      wide = any(0.03, 0.1),
      g = ctx.createRadialGradient(sx, sy, 0, sx, sy, 0.95 * w)
    g.addColorStop(0, '#ffffff70')
    g.addColorStop(1, '#ffffff00')
    ctx.fillStyle = g
    shape(ctx, [[sx, sy], [sx + 2 * w * Math.cos(a - wide), sy + 2 * w * Math.sin(a - wide)], [sx + 2 * w * Math.cos(a + wide), sy + 2 * w * Math.sin(a + wide)]])
  }
  ctx.restore()
  puff(ctx, sx, sy, 0.34 * w, p.sun, element === 3 ? '30' : '58')

  // Curtains of northern light.
  if (element === 2)
    for (let k = 0; k < 3; k++) {
      const [a, b, top] = [any(0, TAU), any(3, 6), y + h * any(0.04, 0.2)]
      for (let i = 0; i < 180; i++) {
        const u = i / 180,
          ax = x + u * w,
          ay = top + 0.09 * h * Math.sin(a + b * u) + 0.03 * h * Math.sin(2.7 * a + 13 * u),
          long = h * (0.2 + 0.09 * Math.sin(a + 21 * u) + 0.04 * Math.sin(55 * u))
        const g = ctx.createLinearGradient(0, ay, 0, ay + long),
          tone = ['#8dffd9', '#9ad8ff', '#d3b0ff'][k]
        g.addColorStop(0, tone + '00')
        g.addColorStop(0.72, tone + '58')
        g.addColorStop(1, tone + '00')
        ctx.fillStyle = g
        ctx.fillRect(ax, ay, w / 180 + 1, long)
      }
    }

  // Clouds are heaps of puffs, lit from above.
  const cloud = (cx: number, cy: number, wide: number, shade: string, lit: string, strength: string) => {
    const heap = Array.from({ length: 64 }, () => {
      const u = any(-1, 1),
        lift = any() * (1 - u * u)
      return [cx + 0.5 * wide * u, cy - 0.2 * wide * lift, wide * any(0.045, 0.125) * (1.15 - 0.6 * Math.abs(u)), lift] as const
    })
    for (const [px, py, r] of heap) puff(ctx, px, py, r, shade, strength, 0.8 * r)
    for (const [px, py, r, lift] of heap) if (lift > 0.12) puff(ctx, px - 0.18 * r, py - 0.24 * r, 0.76 * r, lit, strength, 0.56 * r)
  }
  const [shade, lit, strength, many] = (
    [
      ['#b9dfcf', '#ffffff', '66', 8],
      ['#4a1530', '#e8683f', '58', 13],
      ['#a9cdf2', '#ffffff', '4a', 6],
      ['#2b1b63', '#9b80e0', '60', 13],
      ['#9fdcdc', '#ffffff', '70', 9],
    ] as const
  )[element]
  for (let i = 0; i < many; i++) {
    const t = i / (many - 1)
    cloud(x + w * ((i * 0.618 + any(0, 0.25)) % 1), y + h * (0.06 + 0.42 * t), w * any(0.3, 0.52) * (1.1 - 0.55 * t), shade, lit, strength)
  }
  if (element === 3)
    for (const side of [any(0.06, 0.16), any(0.84, 0.94)]) {
      const strike = (bx: number, by: number, until: number, wide: number, way: number) => {
        const path: [number, number][] = []
        while (by < until) {
          path.push([bx, by])
          bx += (path.length % 2 ? 1 : -0.7) * way * any(14, 46)
          by += any(26, 62)
        }
        ctx.save()
        ctx.lineJoin = 'miter'
        for (const [size, color, blur] of [[wide * 2.4, p.accent + '66', 50], [wide, '#f4feff', 18]] as const) {
          ctx.shadowColor = p.accent
          ctx.shadowBlur = blur
          ctx.lineWidth = size
          ctx.strokeStyle = color
          ctx.beginPath()
          for (const q of path) ctx.lineTo(...q)
          ctx.stroke()
        }
        ctx.restore()
        return path
      }
      const way = side < 0.5 ? 1 : -1,
        main = strike(x + side * w, y - 10, y + 0.52 * h, 6, way)
      for (const k of [3, 6]) if (main[k]) strike(...main[k], main[k][1] + 0.16 * h, 3, -way * 1.2)
    }
}

// What drifts between the viewer and the dragon: petals, embers, snow, sparks
// and bubbles. The nearest are large and out of focus.
export function air(ctx: Ctx, { x, y, w, h }: Box, element: number, seed: number) {
  const p = palettes[element],
    any = dice(seed ^ 0xa1e)
  for (let i = 0; i < 84; i++) {
    // They leave the middle, where the face is, mostly free.
    const u = any(-1, 1),
      px = x + w * (0.5 + 0.5 * Math.sign(u) * Math.abs(u) ** 0.6),
      py = y + any() * h,
      close = i % 14 === 0,
      s = close ? any(20, 36) : any(4, 12)
    const tone = [i % 3 ? '#ffb3c9' : '#ffffff', i % 3 ? p.accent : '#ff8a3c', '#ffffff', p.accent, '#ffffff'][element]
    ctx.globalAlpha = close ? 0.3 : any(0.5, 1)
    if (close) {
      puff(ctx, px, py, s, tone, 'a0')
      continue
    }
    ctx.save()
    ctx.translate(px, py)
    ctx.rotate(any(0, TAU))
    ctx.fillStyle = tone
    if (element === 0) {
      ctx.scale(s, 0.62 * s)
      ctx.beginPath()
      ctx.moveTo(-1, 0)
      ctx.bezierCurveTo(-0.6, -1.1, 0.7, -1, 1, -0.25)
      ctx.quadraticCurveTo(0.72, 0, 1, 0.25)
      ctx.bezierCurveTo(0.7, 1, -0.6, 1.1, -1, 0)
      ctx.fill()
      ctx.fillStyle = '#d9507e40'
      blob(ctx, -0.5, 0, 0.45, 0.3)
    } else if (element === 1) {
      puff(ctx, 0, 0, 2.2 * s, '#ff6a1e', '40')
      shape(ctx, [[0, -s], [0.45 * s, 0], [0, 0.8 * s], [-0.4 * s, 0.1 * s]])
    } else if (element === 2) {
      if (s < 8) puff(ctx, 0, 0, 0.8 * s, tone, 'f0')
      else {
        ctx.strokeStyle = tone
        ctx.lineWidth = 0.16 * s
        ctx.lineCap = 'round'
        ctx.beginPath()
        for (let k = 0; k < 6; k++) {
          const at = (r: number, a: number) => [r * Math.cos((k * TAU) / 6 + a), r * Math.sin((k * TAU) / 6 + a)] as const
          ctx.moveTo(0, 0)
          ctx.lineTo(...at(1.3 * s, 0))
          ctx.moveTo(...at(0.75 * s, 0))
          ctx.lineTo(...at(1.15 * s, 0.35))
          ctx.moveTo(...at(0.75 * s, 0))
          ctx.lineTo(...at(1.15 * s, -0.35))
        }
        ctx.stroke()
      }
    } else if (element === 3) {
      puff(ctx, 0, 0, 1.8 * s, p.accent, '40')
      ctx.fillStyle = '#f0fdff'
      shape(ctx, [[0, -1.3 * s], [0.16 * s, -0.16 * s], [1.3 * s, 0], [0.16 * s, 0.16 * s], [0, 1.3 * s], [-0.16 * s, 0.16 * s], [-1.3 * s, 0], [-0.16 * s, -0.16 * s]])
    } else {
      ctx.rotate(0)
      puff(ctx, 0, 0, s, '#ffffff', '28')
      ctx.strokeStyle = '#ffffffd0'
      ctx.lineWidth = 0.13 * s
      ctx.beginPath()
      ctx.arc(0, 0, s, 0, TAU)
      ctx.stroke()
      blob(ctx, -0.38 * s, -0.38 * s, 0.17 * s)
    }
    ctx.restore()
  }
  ctx.globalAlpha = 1
  // Dusk gathers toward the frame.
  const g = ctx.createRadialGradient(x + w / 2, y + 0.46 * h, 0.4 * h, x + w / 2, y + 0.5 * h, 0.8 * h)
  g.addColorStop(0, p.ink + '00')
  g.addColorStop(1, p.ink + '98')
  ctx.fillStyle = g
  ctx.fillRect(x, y, w, h)
}
