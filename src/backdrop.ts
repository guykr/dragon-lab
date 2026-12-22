import * as T from 'three'

// What stands behind a dragon in a picture. The viewer and the exported file
// paint it with the same code, so both show the same thing.
export const scenes = {
  stage: 'Stage',
  light: 'Light',
  color: 'Color',
  none: 'None',
} as const
export type Scene = keyof typeof scenes
// Width over height, and the pixels of the exported file. Larger ones would
// lose sharpness to the pixel limit of the high fidelity render.
export const shapes = {
  square: { title: 'Square', size: [2048, 2048] },
  portrait: { title: 'Portrait', size: [1640, 2050] },
  wide: { title: 'Wide', size: [2560, 1440] },
  story: { title: 'Story', size: [1440, 2560] },
} as const
export type Shape = keyof typeof shapes
export const ratio = (shape: Shape) => shapes[shape].size[0] / shapes[shape].size[1]

const blend = (a: string, b: string, t: number) =>
  '#' + new T.Color(a).lerpColors(new T.Color(a), new T.Color(b), t).getHexString()

export function paint(ctx: CanvasRenderingContext2D, w: number, h: number, scene: Scene, glow: string, aura: string) {
  ctx.clearRect(0, 0, w, h)
  if (scene === 'none') return
  const fill = (g: CanvasGradient, stops: [number, string][]) => {
    for (const [at, color] of stops) g.addColorStop(at, color)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
  }
  const round = (x: number, y: number, r: number) => {
    const reach = Math.hypot(w, h) * r
    return ctx.createRadialGradient(x * w, y * h, 0, x * w, y * h, reach)
  }
  if (scene === 'stage') {
    fill(ctx.createLinearGradient(0.2 * w, 0, 0.8 * w, h), [
      [0, '#191b2c'],
      [0.45, '#191931'],
      [0.88, '#10111a'],
    ])
    const center = blend('#27263d', glow, 0.28)
    fill(round(0.5, 0.47, 0.5), [
      [0, center],
      [1, center + '00'],
    ])
  } else if (scene === 'light')
    fill(round(0.47, 0.43, 0.62), [
      [0, '#ffffff'],
      [0.45, '#ffffff'],
      [1, '#e9e4e0'],
    ])
  else
    fill(round(0.5, 0.42, 0.66), [
      [0, blend(aura, '#ffffff', 0.86)],
      [0.45, blend(aura, '#ffffff', 0.62)],
      [1, blend(aura, '#ffffff', 0.18)],
    ])
}
