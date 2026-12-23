import type { Field } from '../field.ts'
import type { V } from '../mesh.ts'
import { add, cross, crystal, curve, dim, mixC, mixV, step, thorn, tongue, unit, vane, type Hide, type Rgb } from '../plating.ts'
import { fluke } from './finery.ts'
import { plumes } from './pelt.ts'
import { hex } from './tones.ts'
import { PART, type Kit } from './types.ts'
import { blossom, fan, leaf, sheet } from './webs.ts'

export interface TailEnd {
  p: V // on the axis, where the ornament takes over
  tip: V
  dir: V
  r: number
}
// Fire takes the color of its element, white hot at the root.
export const blaze = (glow: Rgb, element: number) => (t: number): Rgb => {
  const rim: Rgb = element === 1 ? [0.95, 0.13, 0.01] : dim(glow, 0.95)
  const core: Rgb = element === 1 ? [1, 0.55, 0.08] : mixC(glow, [1, 1, 1], 0.4)
  return mixC(core, rim, step(t, 0.05, 0.8))
}

// Heavy ends are part of the body field.
export function tailField(f: Field, kit: Kit, { tip, dir, r }: TailEnd) {
  if (kit.d.tail !== 6) return
  const R = Math.max(0.33, r * 2.9) * (0.6 + 0.4 * kit.age)
  const o = add(tip, dir, R * 0.35)
  o[1] = Math.max(R * 0.86, o[1])
  const knob = { part: PART.tail, blend: 0.1, scale: 0.13 }
  const side = unit(cross(dir, [0, 1, 0]))
  f.ball([...o, R] as [number, number, number, number], { ...knob, squash: [[0, 1, 0], 0.86] })
  for (const s of [1, -1]) f.ball([...add(o, side, s * R * 0.72), R * 0.68] as [number, number, number, number], knob)
}

export function tailTip(out: Hide, f: Field, kit: Kit, end: TailEnd) {
  const { d, age, rng, preview } = kit
  if (d.tail === 7) return
  const P = kit.trim
  const element = d.echo ?? d.element
  const { p, dir, r } = end
  const g = 0.5 + 0.5 * age
  const size = g * Math.min(1.6, Math.max(1.2, r * 14))
  let side = cross(dir, [0, 1, 0])
  side = unit(Math.hypot(...side) < 0.2 ? [0, 0, 1] : side)
  const up = unit(cross(side, dir))
  const around = (phi: number) => add(mixV([0, 0, 0], side, Math.cos(phi)), up, Math.sin(phi))
  const ground = (q: V): V => [q[0], Math.max(0.015, q[1]), q[2]]

  if (d.tail === 0) {
    // Long plumes, layered from the outside in.
    const n = preview ? 13 : 28,
      many = plumes(kit),
      chick = kit.plan.cub?.plumes ? kit.cub : 0
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1),
        phi = i * 2.4
      const spread = 0.4 * (1 - u) + 0.05 + 0.16 * chick
      const ray = around(phi)
      const L = (0.75 + 0.75 * u) * size * (0.9 + 0.2 * rng())
      const root = add(add(p, dir, (u - 0.75) * 0.5 * size), ray, r * 0.75)
      const tone = rng()
      vane(
        out,
        root,
        add(unit(dir), ray, spread),
        cross(ray, dir),
        L,
        (0.085 + 0.03 * rng()) * size * (1 + 0.6 * chick),
        (t, x) => dim(mixC(mixC(P.deep, P.web, 0.5), mixC(mixC(P.warm, P.tip, 0.25 + 0.5 * tone), many(tone ** 0.7), chick), step(t, 0.05, 0.85)), 0.95 + 0.1 * x),
        { seed: Math.floor(rng() * 16), rows: preview ? 6 : 10, point: 0.5, camber: 0.3, curl: add(mixV([0, 0, 0], ray, -0.1), [0, 1, 0], 0.09), anchor: p, hug: ground },
      )
    }
  } else if (d.tail === 1) {
    // Flames cupped by charred spurs.
    for (let i = 0; i < 7; i++) {
      const ray = around((i / 7) * Math.PI * 2 + 0.3)
      thorn(
        out,
        [add(add(p, dir, -0.22 * size), ray, r * 0.6), add(add(p, dir, 0.08 * size), ray, r * 1.5 + 0.06 * size), add(add(p, dir, 0.36 * size), ray, r * 1.1 + 0.1 * size)],
        [0.05 * size, 0.06 * size, 0],
        (t) => mixC(dim(P.deep, 0.6), P.tip, t * 0.8),
        { steps: 8, sides: 7, anchor: p, keel: 0.2 },
      )
    }
    const fire = blaze(P.glow, element)
    const n = preview ? 6 : 13
    for (let i = 0; i < n; i++) {
      const u = i / n,
        ray = around(i * 2.4)
      const L = (1.25 - 0.8 * u) * size * (0.85 + 0.3 * rng())
      const o = add(add(p, dir, 0.04 * size), ray, (0.04 + 0.12 * u) * size)
      const lift = add(mixV(unit(dir), [0.15, 1, 0], 0.62), ray, 0.12 + 0.3 * u)
      const mid = add(o, lift, L * 0.45)
      tongue(out, [o, add(mid, ray, 0.07 * size), add(add(o, lift, L), [0.1, 0.12, 0], L * rng())], (0.17 - 0.07 * u) * size, fire, p)
    }
  } else if (d.tail === 2 && kit.plan.fins && kit.youth > 0.5) {
    // The fluke of a hatchling shrinks away until the tail ends in water or in rays.
    fluke(out, kit, p, dir, r * 1.6, 0.8 * step(kit.youth, 0.3, 0.9))
  } else if (d.tail === 2) {
    // A broad horizontal fluke on bony rays.
    for (const s of [1, -1]) {
      const rays = Array.from({ length: 5 }, (_, i) => {
        const t = i / 4
        const a = 1.12 - 1.0 * t
        const L = (1.35 - 0.62 * t) * size
        const out1 = add(mixV([0, 0, 0], unit(dir), Math.cos(a)), side, s * Math.sin(a))
        const root = add(add(p, dir, (0.1 * t - 0.2) * size), side, s * r * 0.5)
        return [
          root,
          ground(add(add(root, out1, L * 0.5), [0, 1, 0], 0.13 * size)),
          ground(add(add(add(root, out1, L), dir, 0.16 * size * (1 - t)), [0, 1, 0], 0.18 * size)),
        ]
      })
      rays.forEach((q, i) =>
        thorn(out, q, [(0.07 - 0.008 * i) * size, 0.045 * size, 0], (t) => mixC(mixC(P.deep, P.skin, 0.6), P.tip, t), {
          steps: 10,
          sides: 7,
          finish: 'slick',
          anchor: p,
        }),
      )
      fan(out, rays, [0, 0.03, 0], (u, v) => mixC(mixC(P.deep, P.web, 0.7), P.tip, 0.15 + 0.5 * step(v, 0.2, 1)), {
        scallop: 0.2,
        preview,
        anchor: p,
        tear: 0.08,
      })
    }
  } else if (d.tail === 3) {
    const tint = mixC(P.glow, P.tip, 0.25)
    const n = preview ? 9 : 16
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1),
        ray = around(i * 2.4)
      const o = add(add(p, dir, (u * 0.62 - 0.5) * size), ray, r * 0.5)
      const L = (0.26 + 0.62 * u ** 1.4) * size * (0.85 + 0.3 * rng())
      crystal(out, o, add(unit(dir), ray, 1.15 - 0.95 * u), L, (0.055 + 0.055 * u) * size, (t) => mixC(dim(tint, 0.45), tint, t), p)
    }
  } else if (d.tail === 4) {
    const bone = (t: number) => mixC(mixC(P.deep, P.horn, 0.5), mixC(P.horn, P.tip, 0.6), t)
    for (let i = 0; i < 5; i++)
      for (const s of [1, -1]) {
        const u = i / 4
        const o = add(p, dir, (-0.85 + 0.85 * u) * size)
        const ray = add(mixV([0, 0, 0], side, s * 0.86), up, 0.62)
        const L = (0.42 + 0.3 * Math.sin(Math.PI * (0.25 + 0.6 * u))) * size
        thorn(
          out,
          [add(o, ray, r * 0.2), add(add(o, ray, r + L * 0.5), dir, 0.08 * size), add(add(o, ray, r + L), dir, 0.34 * size)],
          [0.1 * size, 0.075 * size, 0],
          bone,
          { steps: 10, sides: 9, keel: 0.2, rings: 5, ringDepth: 0.06, anchor: o },
        )
        if (element === 0 && i % 2 === 0) blossom(out, kit, add(o, up, r + 0.03), up, 0.13 * size, P.glow, o)
      }
    thorn(out, [p, add(p, dir, 0.4 * size), add(add(p, dir, 0.8 * size), up, 0.1 * size)], [r * 1.05, r * 0.7, 0], bone, { steps: 10, keel: 0.2 })
  } else if (d.tail === 5) {
    // Silk streamers that ripple away from the tip.
    const n = 4
    for (let i = 0; i < n; i++) {
      const ray = around((i / n) * Math.PI * 2 + 0.6)
      const L = (2.1 - 0.25 * i) * size,
        w = (0.15 - 0.015 * i) * size
      const line = curve(
        Array.from({ length: 7 }, (_, k) => {
          const t = k / 6
          const q = add(add(p, dir, L * t * (1 - 0.18 * t)), ray, (0.05 + 0.42 * t) * size)
          return ground(add(add(q, up, 0.2 * size * Math.sin(t * 7 + i * 1.7) * t), side, 0.24 * size * Math.sin(t * 6 + i * 2.3) * t))
        }),
      )
      sheet(
        out,
        'sail',
        (t, u) => {
          const c = line.getPoint(t).toArray() as V
          const twist = t * 3.2 + i
          const across = add(mixV([0, 0, 0], side, Math.cos(twist)), up, Math.sin(twist))
          const half = w * (Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.9)) ** 0.6 + 0.12)
          return ground(add(c, across, (u - 0.5) * 2 * half))
        },
        (t, u) => mixC(mixC(P.skin, P.web, 0.6), mixC(P.tip, P.glow, 0.35), step(t, 0, 0.9) * (0.7 + 0.3 * Math.cos(u * 6.28))),
        { rows: preview ? 18 : 38, cols: 4, lanes: 2, anchor: p },
      )
    }
  } else {
    // Studs over the club.
    const R = Math.max(0.33, r * 2.9) * (0.6 + 0.4 * age)
    const o = add(end.tip, dir, R * 0.35)
    o[1] = Math.max(R * 0.86, o[1])
    for (let i = 0; i < 26; i++) {
      const y = 1 - (2 * (i + 0.5)) / 26,
        phi = i * 2.4,
        q = Math.sqrt(1 - y * y)
      const n = unit([q * Math.cos(phi), y, q * Math.sin(phi)])
      if (n[1] < -0.45 || n[0] * dir[0] + n[1] * dir[1] + n[2] * dir[2] < -0.72) continue
      const at = f.cast(o, n)
      const L = R * (0.5 + 0.3 * rng())
      thorn(out, [add(at, n, -0.05), add(at, n, L * 0.5), add(at, n, L)], [R * 0.25, R * 0.2, 0], (t) => mixC(dim(P.horn, 0.55), mixC(P.horn, hex('ffffff'), 0.3), t), {
        steps: 6,
        sides: 7,
        keel: 0.25,
        anchor: p,
      })
    }
  }
  if (element === 0 && (d.tail === 0 || d.tail === 5))
    for (let i = 0; i < 4; i++) leaf(out, kit, add(p, dir, -0.12 * i * size), add(unit(dir), around(i * 2.1 + 0.8), 1), 0.3 * size, rng(), p)
}
