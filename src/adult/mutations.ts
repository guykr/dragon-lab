import * as T from 'three'
import type { Materials, V } from '../mesh.ts'
import { Hide, curve, mixC, thorn, type Rgb } from '../plating.ts'
import { hex } from './tones.ts'
import type { Head, Kit } from './types.ts'

// A sunburst of beaten gold that floats behind the head and slowly turns. It
// faces forward, so it is drawn in the plane across the body.
export function halo(kit: Kit, head: Head, materials: Materials) {
  const { hk, preview } = kit
  const u = head.seat.u * hk
  const out = new Hide()
  const gold = (t: number, a: number): Rgb => mixC(hex('8a5618'), hex('ffd883'), 0.35 + 0.4 * Math.abs(Math.cos(a)) + 0.25 * t)
  const ray = (a: number, r: number): V => [0, Math.cos(a) * r * u, Math.sin(a) * r * u]
  const ring = (r: number, w: number, finish: 'claw' | 'light', color: (t: number, a: number) => Rgb) =>
    thorn(out, curve(Array.from({ length: 33 }, (_, i) => ray((i / 32) * Math.PI * 2, r))).getPoints(48).map((p) => p.toArray() as V), [w * u, w * u], color, {
      steps: preview ? 40 : 96,
      sides: preview ? 5 : 8,
      finish,
    })
  ring(74, 2.6, 'claw', gold)
  ring(82, 0.9, 'light', () => [1.5, 1.05, 0.5])
  ring(90, 1.5, 'claw', gold)
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2
    const long = i % 2 ? 18 : i % 4 ? 30 : 44
    thorn(out, [ray(a, 91), ray(a, 91 + long * 0.45), ray(a, 91 + long)], [2.2 * u, (i % 2 ? 2.2 : 3.4) * u, 0], gold, {
      flat: 0.4,
      axis: [1, 0, 0],
      sides: 6,
      steps: 6,
      keel: 0.3,
    })
  }
  const g = out.finish(materials)
  const [x, y] = head.seat.back
  g.position.set(...kit.h(x + 18 * head.seat.u, y - 16 * head.seat.u))
  g.name = 'Halo'
  return g
}
