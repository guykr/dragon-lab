import * as T from 'three'
import type { DNA } from './dna.ts'

// Rare coats repaint a dragon at every age. A trace of the inherited color stays
// in, so element, hue and echo still tell. Channels a coat leaves out, such as
// the eyes of a midnight dragon, keep their element.
type Channels = Record<string, string>
const infant: Record<string, Channels> = {
  Albino: { dark: 'd3bdbd', skin: 'f0e6e2', light: 'fffaf6', belly: 'fff4ee', accent: 'f4aab6', iris: 'f2415f', ink: 'b2959a' },
  Midnight: { dark: '07070d', skin: '1a1b27', light: '3b3d55', belly: '2b2c3d', ink: '050509' },
  Gilded: { dark: '71420d', skin: 'cf9626', light: 'f5ce62', belly: 'ffedb6', accent: 'fff0b8', ink: '4c2c0b' },
}
const grown: Record<string, Channels> = {
  Albino: { skin: 'fdf8f5', deep: 'ead9d5', warm: 'fffaf6', belly: 'fffaf5', shade: 'e6d5d1', horn: 'd9c6b7', tip: 'fffaf5', claw: '9c8783', web: 'eebfc2', bone: 'd6c3c1', glow: 'ffb0be', eye: 'f23a58' },
  Midnight: { skin: '191a25', deep: '08080e', warm: '2a2c3d', belly: '353749', shade: '13131b', horn: '24242f', tip: '5b6080', claw: '0f0f15', web: '20213a', bone: '181924' },
  Gilded: { skin: 'ae7c20', deep: '4c2d0b', warm: 'd9aa44', belly: 'efd290', shade: '795316', horn: 'e4be62', tip: 'ffe9a4', claw: '6a4918', web: 'c88c2a', bone: '936519', glow: 'ffd873' },
}
const strength = 0.88

export function tintInfant(d: DNA, colors: Record<string, T.Color>) {
  for (const [k, hex] of Object.entries(infant[d.mutation ?? ''] ?? {})) colors[k].lerp(new T.Color('#' + hex), strength)
}
export function tintGrown(d: DNA, palette: object) {
  const colors = palette as Record<string, [number, number, number]>
  for (const [k, hex] of Object.entries(grown[d.mutation ?? ''] ?? {})) {
    const { r, g, b } = new T.Color('#' + hex)
    colors[k] = [r, g, b].map((v, i) => colors[k][i] + (v - colors[k][i]) * strength) as [number, number, number]
  }
}
// White hair scatters light instead of losing it between the strands. Values
// above one glow, and a vane past 4 along uv.y is a lock of fur.
export function scatter(d: DNA, fur?: { col: number[]; uv: number[] }) {
  if (d.mutation !== 'Albino' || !fur) return
  for (let i = 0; i < fur.col.length; i++)
    if (fur.uv[Math.floor(i / 3) * 2 + 1] >= 4) fur.col[i] += (1.14 - fur.col[i]) * 0.6
}
