import { random } from '../dna.ts'
import type { Field } from '../field.ts'
import type { V } from '../mesh.ts'
import { add, cross, crystal, curve, dim, mixC, mixV, step, thorn, tongue, unit, vane, type Hide, type Rgb } from '../plating.ts'
import { plumed, train } from './chick.ts'
import { lantern, propeller, windup } from './clockwork.ts'
import { fluke } from './finery.ts'
import { comet, peacock } from './magic.ts'
import { coverts, type Tone } from './roots.ts'
import { hex } from './tones.ts'
import { PART, type Kit } from './types.ts'
import { blossom, fan, leaf, sheet } from './webs.ts'

export interface TailEnd {
  p: V // on the axis, where the ornament takes over
  tip: V
  dir: V
  r: number
  back: (x: number) => V // on the axis, this far before the tip
}
export const tailSize = (kit: Kit, r: number) => (0.5 + 0.5 * kit.age) * Math.min(1.6, Math.max(1.2, r * 14))
// Two directions across the end of a tail, sideways and up.
function cross2(dir: V): [V, V] {
  let side = cross(dir, [0, 1, 0])
  side = unit(Math.hypot(...side) < 0.2 ? [0, 0, 1] : side)
  return [side, unit(cross(side, dir))]
}
const aim = ([side, up]: [V, V], phi: number) => add(mixV([0, 0, 0], side, Math.cos(phi)), up, Math.sin(phi))
// The bones of a fluke: two halves that rise like a whale's, around an upright fin.
function flukeRays({ tip, dir, r }: TailEnd, size: number) {
  const [side, up] = cross2(dir)
  const ground = (q: V): V => [q[0], Math.max(0.015, q[1]), q[2]]
  return [1, -1, 0].map((s) =>
    Array.from({ length: 5 }, (_, i) => {
      const t = i / 4,
        a = 1.12 - 1.0 * t
      const L = (s ? 1.35 - 0.62 * t : 1.2 - 0.62 * Math.sin(Math.PI * Math.min(1, t * 0.72)) + 0.1 * t) * size
      const out1 = s
        ? unit(add(add(mixV([0, 0, 0], unit(dir), Math.cos(a)), side, s * Math.sin(a)), [0, 1, 0], 0.34 * Math.sin(a)))
        : unit(add(mixV([0, 0, 0], unit(dir), Math.cos(1.45 * a - 0.1) + 0.12), up, Math.sin(1.45 * a - 0.1)))
      // The first ones leave the tail early, so it fans out instead of ending.
      const root = add(add(tip, dir, (0.34 * t - 0.36) * size), side, s * r * 0.35)
      return [root, ground(add(add(root, out1, L * 0.5), [0, 1, 0], 0.13 * size)), ground(add(add(add(root, out1, L), dir, 0.16 * size * (1 - t)), [0, 1, 0], 0.18 * size))] as V[]
    }),
  )
}
const spurs = (dir: V) => Array.from({ length: 7 }, (_, i) => aim(cross2(dir), (i / 7) * Math.PI * 2 + 0.3))
const flukes = (kit: Kit) => kit.d.tail === 2 && !(kit.plan.fins && kit.youth > 0.5)
// Fire takes the color of its element, white hot at the root.
export const blaze = (glow: Rgb, element: number) => (t: number): Rgb => {
  const rim: Rgb = element === 1 ? [0.95, 0.13, 0.01] : dim(glow, 0.95)
  const core: Rgb = element === 1 ? [1, 0.55, 0.08] : mixC(glow, [1, 1, 1], 0.4)
  return mixC(core, rim, step(t, 0.05, 0.8))
}

// Heavy ends are part of the body field, and so is the root of whatever grows there.
export function tailField(f: Field, kit: Kit, end: TailEnd) {
  const { tip, dir, r, p } = end,
    size = tailSize(kit, r)
  const flesh = { part: PART.tail, blend: 0.08 * size, scale: 0.05 }
  const cone = (a: V, b: V, ra: number, rb: number, blend = flesh.blend) => f.cone([...a, ra] as [number, number, number, number], [...b, rb] as [number, number, number, number], { ...flesh, blend })
  if (flukes(kit)) {
    for (const rays of flukeRays(end, size))
      for (const [i, [root, middle, tip]] of rays.entries()) cone(root, mixV(mixV(root, middle, 0.66), mixV(middle, tip, 0.66), 0.4), Math.max(0.6 * r, 0.075 * size), (0.034 - 0.002 * i) * size)
  } else if (kit.d.tail === 1) {
    for (const ray of spurs(dir)) cone(add(add(p, dir, -0.34 * size), ray, r * 0.45), add(add(p, dir, 0.08 * size), ray, r * 1.4 + 0.05 * size), 0.6 * r + 0.02 * size, 0.045 * size)
  } else if (kit.d.tail === 4) {
    for (const { o, ray } of thorns(end, size)) cone(add(o, ray, 0.2 * r), add(o, ray, r + 0.07 * size), 0.1 * size, 0.075 * size, 0.1 * size)
    cone(p, add(p, dir, 0.3 * size), r, Math.max(0.055 * size, r * 0.62))
  } else if (kit.d.tail === 10) {
    // It thins out into a stalk that ends inside a star.
    const o = add(p, dir, 0.55 * size)
    o[1] = Math.max(o[1], 0.62 * size)
    const bend = add(mixV(tip, o, 0.42), dir, 0.05 * size)
    cone(p, bend, r, Math.max(0.5 * r, 0.06 * size))
    cone(bend, o, Math.max(0.5 * r, 0.06 * size), 0.035 * size)
  } else if (kit.d.tail === 12 || kit.d.tail === 0) {
    // The fleshy root of a train.
    const much = kit.d.tail ? 1 : 0.6
    const [side] = cross2(dir)
    f.cone([...add(p, dir, -0.42 * size), r * 1.02] as [number, number, number, number], [...add(p, dir, 0.04 * size), r * (1 + 0.45 * much) + 0.035 * size * much] as [number, number, number, number], { ...flesh, blend: 0.16 * size, squash: [side, 1 + 0.3 * much] })
  }
  if (kit.d.tail !== 6) return
  const R = Math.max(0.33, r * 2.9) * (0.6 + 0.4 * kit.age)
  const o = add(tip, dir, R * 0.35)
  o[1] = Math.max(R * 0.86, o[1])
  const knob = { part: PART.tail, blend: 0.1, scale: 0.13 }
  const side = unit(cross(dir, [0, 1, 0]))
  f.ball([...o, R] as [number, number, number, number], { ...knob, squash: [[0, 1, 0], 0.86] })
  for (const s of [1, -1]) f.ball([...add(o, side, s * R * 0.72), R * 0.68] as [number, number, number, number], knob)
}

function thorns({ p, dir }: TailEnd, size: number) {
  const [side, up] = cross2(dir)
  return Array.from({ length: 10 }, (_, k) => {
    const i = k >> 1,
      s = k % 2 ? -1 : 1
    return { i, o: add(p, dir, (-0.85 + 0.21 * i) * size), ray: add(mixV([0, 0, 0], side, s * 0.86), up, 0.62) as V }
  })
}

export function tailTip(out: Hide, f: Field, kit: Kit, end: TailEnd, skin: Tone) {
  const { d, age, rng, preview } = kit
  if (d.tail === 7) return
  const P = kit.trim
  const element = d.echo ?? d.element
  const { p, dir, r } = end
  const size = tailSize(kit, r)
  const [side, up] = cross2(dir)
  const around = (phi: number) => aim([side, up], phi)
  const ground = (q: V): V => [q[0], Math.max(0.015, q[1]), q[2]]

  const made = [windup, propeller, comet, lantern, peacock][d.tail - 8]
  if (made) made(out, f, kit, { ...end, size, side, skin })
  else if (d.tail === 0 && plumed(kit)) train(out, kit, p, dir, r)
  else if (d.tail === 0) {
    coverts(out, f, kit, end, size, skin, (tone) => mixC(mixC(P.deep, P.web, 0.6), mixC(P.warm, P.tip, 0.5 * tone), 0.6), { long: 0.34, count: 64 })
    // Long plumes, layered from the outside in.
    const n = preview ? 13 : 28
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1),
        phi = i * 2.4
      const spread = 0.4 * (1 - u) + 0.05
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
        (0.085 + 0.03 * rng()) * size,
        (t, x) => dim(mixC(mixC(P.deep, P.web, 0.5), mixC(P.warm, P.tip, 0.25 + 0.5 * tone), step(t, 0.05, 0.85)), 0.95 + 0.1 * x),
        { seed: Math.floor(rng() * 16), rows: preview ? 6 : 10, point: 0.5, camber: 0.3, curl: add(mixV([0, 0, 0], ray, -0.1), [0, 1, 0], 0.09), anchor: p, hug: ground },
      )
    }
  } else if (d.tail === 1) {
    // Flames cupped by charred spurs.
    for (const ray of spurs(dir)) {
      thorn(
        out,
        [add(add(p, dir, -0.12 * size), ray, r * 0.9 + 0.01 * size), add(add(p, dir, 0.1 * size), ray, r * 1.42 + 0.055 * size), add(add(p, dir, 0.38 * size), ray, r * 1.1 + 0.1 * size)],
        [0.02 * size, 0.056 * size, 0],
        (t) => mixC(dim(P.deep, 0.62), P.tip, step(t, 0.45, 1) * 0.8),
        { steps: 8, sides: 7, anchor: p, keel: 0.2 },
      )
    }
    const fire = blaze(P.glow, element)
    const n = preview ? 6 : 13
    for (let i = 0; i < n; i++) {
      const u = i / n,
        ray = around(i * 2.4)
      const L = (1.25 - 0.8 * u) * size * (0.85 + 0.3 * rng())
      const o = add(add(p, dir, (0.1 * u - 0.1) * size), ray, (0.03 + 0.1 * u) * size)
      const lift = add(mixV(unit(dir), [0.15, 1, 0], 0.62), ray, 0.12 + 0.3 * u)
      const mid = add(o, lift, L * 0.45)
      tongue(out, [o, add(mid, ray, 0.07 * size), add(add(o, lift, L), [0.1, 0.12, 0], L * rng())], (0.17 - 0.07 * u) * size, fire, p)
    }
    // Small ones lick out of the skin all around, so the fire has no cut edge.
    const lick = random(d.seed ^ 0xf1a),
      m = preview ? 7 : 16
    for (let i = 0; i < m; i++) {
      const at = end.back((0.12 + 0.3 * lick()) * size),
        ray = around((i / m) * Math.PI * 2 + 0.4 * lick())
      const o = add(f.cast(at, ray), ray, -0.02 * size),
        L = (0.3 + 0.3 * lick()) * size
      const lift = unit(add(add(unit(dir), [0, 1, 0], 0.3), ray, 0.2))
      tongue(out, [o, add(add(o, lift, L * 0.5), ray, 0.05 * size), add(o, lift, L)], 0.05 * size, fire, p)
    }
  } else if (d.tail === 2 && kit.plan.fins && kit.youth > 0.5) {
    // The fluke of a hatchling shrinks away until the tail ends in water or in rays.
    fluke(out, kit, p, dir, r * 1.6, 0.8 * step(kit.youth, 0.3, 0.9))
  } else if (d.tail === 2) {
    // A broad fluke on bony rays, which leave the flesh one by one.
    for (const [k, rays] of flukeRays(end, size).entries()) {
      const s = [1, -1, 0][k]
      rays.forEach((q, i) =>
        thorn(out, q, [(0.07 - 0.008 * i) * size, 0.045 * size, 0], (t) => mixC(mixC(P.deep, P.skin, 0.6), P.tip, step(t, 0.25, 1)), {
          steps: 10,
          sides: 7,
          finish: 'slick',
          anchor: p,
        }),
      )
      fan(out, rays, s ? [0, 0.03, 0] : [0, 0, 0.02], (u, v, panel) => {
        const c = mixC(mixC(P.deep, P.web, 0.7), P.tip, 0.15 + 0.5 * step(v, 0.2, 1))
        // Spots of light in two rows, and a dark hem.
        const spot = Math.max(...[0.48, 0.72].map((q) => step(Math.hypot((u - 0.5) * 1.5, (v - q - 0.03 * panel) * 4.4), 0.42, 0.2)))
        return mixC(mixC(c, mixC(P.glow, P.tip, 0.3), 0.7 * spot), P.deep, 0.5 * step(v, 0.86, 1))
      }, {
        scallop: 0.1,
        preview,
        anchor: p,
        tear: 0.03,
      })
    }
  } else if (d.tail === 3) {
    const tint = mixC(P.glow, P.tip, 0.25)
    const n = preview ? 9 : 16
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1),
        ray = around(i * 2.4)
      const o = add(add(p, dir, (u * 0.62 - 0.5) * size), ray, r * 0.5),
        from = mixC(P.skin, tint, 0.4)
      const L = (0.26 + 0.62 * u ** 1.4) * size * (0.85 + 0.3 * rng())
      crystal(out, o, add(unit(dir), ray, 1.15 - 0.95 * u), L, (0.055 + 0.055 * u) * size, (t) => mixC(from, tint, step(t, 0, 0.5)), p)
    }
  } else if (d.tail === 4) {
    const bone = (t: number) => mixC(mixC(P.deep, P.horn, 0.5), mixC(P.horn, P.tip, 0.6), t)
    for (const { i, o, ray } of thorns(end, size)) {
        const u = i / 4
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
    thorn(out, [add(p, dir, 0.12 * size), add(p, dir, 0.45 * size), add(add(p, dir, 0.86 * size), up, 0.1 * size)], [Math.max(0.05 * size, r * 0.6), Math.max(0.05 * size, r * 0.6), 0], bone, { steps: 10, keel: 0.2 })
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
