import type { Field } from '../field.ts'
import type { V } from '../mesh.ts'
import { add, cross, dim, mixC, mixV, Hide, step, sub, thorn, tongue, unit, type Rgb } from '../plating.ts'
import { across, bar, brass, chimney, copper, facets, flat, gauge, gear, iron, lathe, pipe, plate, rivet, steel, valve } from './forge.ts'
import { cuff, type Tone } from './roots.ts'
import { blaze, type TailEnd } from './tails.ts'
import { hex } from './tones.ts'
import type { Kit, WingShape } from './types.ts'

// Everything a dragon could have built for itself: brass, copper and steel, with enamel in
// the colors of its skin.

const { abs, cos, sin, PI } = Math
// A wing is laid out flat, back and up from the shoulder, on a plane that leans outward.
const e1 = unit([0.97, 0.04, 0.24]),
  e2 = unit([-0.03, 0.9, 0.44]),
  face = unit(cross(e1, e2))

export function clockwork(kit: Kit): WingShape {
  const { preview, age } = kit
  const P = kit.trim
  return {
    socket: [0, 0, 0],
    root: { to: [2, -7, 12], r: 30, dress: 'plate' },
    k: 0.01,
    ornaments(plain, w) {
      const out = plain.forged()
      const u = Math.hypot(...w(100, 0, 0))
      const at = (x: number, y: number, h = 0): V => add(add(add([0, 0, 0], e1, x * u), e2, y * u), face, h * u)
      const shoulder: V = [0.02, 0.1, 0.1],
        elbow: V = [0.42, 1.36, 0.1],
        wrist: V = [0.3, 2.62, 0.1]
      const spot = (p: V, h = 0) => at(p[0], p[1], p[2] + h)
      // Flight blades fan out from the wrist down to the shoulder, over a shorter row in copper.
      const rows = [
        { n: preview ? 9 : 13, long: 1, wide: 0.17, h: -0.06, from: 1.42, to: -0.42, tone: steel, tip: P.web },
        { n: preview ? 8 : 12, long: 0.52, wide: 0.15, h: 0.03, from: 1.3, to: -0.34, tone: copper, tip: brass },
      ]
      for (const [r, { n, long, wide, h, from, to, tone, tip }] of rows.entries())
        for (let i = 0; i < n; i++) {
          const t = i / (n - 1)
          const root = t < 0.55 ? mixV(wrist, elbow, t / 0.55) : mixV(elbow, shoulder, (t - 0.55) / 0.45)
          const a = from + (to - from) * t ** 0.86
          const L = long * (2.1 - 0.75 * t + 0.35 * sin(PI * t)) * u
          const dir = add(mixV([0, 0, 0], e1, cos(a)), e2, sin(a)),
            side = add(mixV([0, 0, 0], e1, -sin(a)), e2, cos(a))
          const o = spot(root, h + 0.016 * (i % 2) + 0.004 * i)
          plate(out, o, dir, side, L, (q) => wide * u * (0.42 + 0.58 * step(q, 0, 0.3)) * (q > 0.78 ? 1 - ((q - 0.78) / 0.22) * 0.94 : 1), 0.05 * u, (q, x) => {
            // A stripe of enamel near the tip, and worn metal toward the root.
            const base = mixC(dim(tone, 0.66), tone, step(q, 0, 0.4))
            return q > 0.55 && q < 0.8 && Math.abs(x) < 0.9 ? mixC(tip, base, 0.12) : base
          }, { rows: preview ? 5 : 9, bend: 0.03, anchor: [0, 0, 0] })
          if (!preview) rivet(out, add(o, add(dir, face, 0), 0.22 * u * long + 0.05 * u), face, 0.034 * u, brass)
          if (!preview && r) rivet(out, add(o, dir, 0.44 * u), face, 0.028 * u, steel)
        }
      // The arm: two girders with cross braces, and a piston that lifts them.
      const girder = (a: V, b: V, wide: number) => {
        const d = unit(sub(spot(b), spot(a))),
          s = unit(cross(face, d)),
          n = 4
        for (const k of [1, -1]) bar(out, add(spot(a, 0.05), s, k * wide * u), add(spot(b, 0.05), s, k * wide * 0.72 * u), face, 0.07 * u, 0.11 * u, brass, [0, 0, 0])
        for (let i = 0; i < n; i++) {
          const [p, q] = [i / n, (i + 1) / n].map((t) => mixV(spot(a, 0.05), spot(b, 0.05), t))
          const k = i % 2 ? 1 : -1
          bar(out, add(p, s, k * wide * u), add(q, s, -k * wide * 0.86 * u), face, 0.045 * u, 0.06 * u, dim(copper, 0.9), [0, 0, 0])
        }
      }
      girder(shoulder, elbow, 0.12)
      girder(elbow, wrist, 0.095)
      const [p0, p1] = [at(0.52, 0.18, 0.2), spot(mixV(elbow, wrist, 0.3), 0.14)],
        rod = sub(p1, p0),
        len = Math.hypot(...rod)
      lathe(out, p0, rod, [[-0.05 * u, 0], [-0.05 * u, 0.1 * u], [0.52 * len, 0.1 * u], [0.52 * len, 0.12 * u], [0.58 * len, 0.12 * u], [0.58 * len, 0]], (i) => (i > 2 ? brass : dim(mixC(P.skin, steel, 0.25), 0.95)), { sides: preview ? 8 : 14, anchor: [0, 0, 0] })
      pipe(out, [add(p0, rod, 0.5), p1], 0.045 * u, steel, { steps: 1, anchor: [0, 0, 0] })
      pipe(out, [at(-0.14, 0.05, 0.12), at(-0.12, 0.7, 0.2), at(0.2, 1.3, 0.24), at(0.12, 2, 0.2), spot(wrist, 0.1)], 0.03 * u, copper, { steps: preview ? 12 : 26, sides: 6, anchor: [0, 0, 0] })
      // Wheels at every joint, which turn against each other. Each one that moves is drawn
      // by itself, so with four wings only the largest does.
      const wheel = (p: V, R: number, teeth: number, speed: number, tone: Rgb) => {
        const hide = new Hide(),
          fixed = kit.d.mutation === 'Seraph wings' && R < 0.4
        gear(fixed ? out : hide.forged(), fixed ? p : [0, 0, 0], face, R * u, 0.1 * u, tone, { teeth: preview ? Math.round(teeth * 0.75) : teeth, spokes: R > 0.3 ? 5 : 4, hub: iron, anchor: [0, 0, 0] })
        if (!fixed) kit.turning.push({ hide, at: p, axis: face, speed })
      }
      lathe(out, spot(shoulder, -0.32), face, [[0, 0.3 * u], [0.34 * u, 0.3 * u], [0.4 * u, 0.24 * u], [0.4 * u, 0]], (i) => dim(iron, 1 + 0.3 * i), { sides: preview ? 10 : 18, anchor: [0, 0, 0] })
      wheel(spot(shoulder, 0.17), 0.42, 14, 0.1, brass)
      wheel(at(0.56, 0.42, 0.29), 0.215, 7, -0.2, steel)
      wheel(spot(elbow, 0.2), 0.32, 11, -0.13, copper)
      lathe(out, spot(wrist, -0.05), face, [[0, 0.17 * u], [0.2 * u, 0.17 * u], [0.24 * u, 0.12 * u]], () => brass, { sides: 12, anchor: [0, 0, 0] })
      // A lamp burns at the wrist.
      lathe(plain, spot(wrist, 0.17), face, [[0, 0.115 * u], [0.06 * u, 0.1 * u], [0.1 * u, 0.055 * u], [0.115 * u, 0]], (i) => mixC(P.glow, [1.3, 1.25, 1.15], 0.25 + 0.2 * i), { sides: 12, soft: true, finish: 'light', anchor: [0, 0, 0] })
      // The boiler on the shoulder: a banded barrel, its chimney, a gauge and a valve.
      const boil = at(-0.2, 0.62, 0.3),
        shell = mixC(P.skin, copper, 0.45)
      lathe(out, boil, e2, [[-0.42, 0], [-0.4, 0.12], [-0.33, 0.2], [-0.3, 0.235], [-0.24, 0.235], [-0.23, 0.215], [0.18, 0.215], [0.19, 0.235], [0.25, 0.235], [0.29, 0.19], [0.36, 0.08], [0.37, 0]].map(([x, r]) => [x * u, r * u] as [number, number]), (i) => (i === 5 || i === 6 ? shell : i > 2 && i < 9 ? brass : copper), { sides: preview ? 12 : 24, anchor: [0, 0, 0] })
      chimney(out, add(boil, e2, 0.3 * u), unit(add(e2, e1, -0.16)), 0.72 * u, 0.1 * u, iron, P.glow, { preview, anchor: [0, 0, 0] })
      gauge(out, add(boil, face, 0.2 * u), face, e2, 0.16 * u, 0.62, P.glow, { preview, anchor: [0, 0, 0] })
      valve(out, add(add(boil, e2, -0.3 * u), add(face, e1, -0.7), 0.16 * u), add(face, e1, -0.7), 0.1 * u, mixC(P.warm, hex('b4281c'), 0.6), { preview, anchor: [0, 0, 0] })
      pipe(out, [add(boil, e2, -0.36 * u), at(-0.12, 0.1, 0.26), at(0.02, 0.06, 0.12)], 0.05 * u, copper, { steps: 10, anchor: [0, 0, 0] })
      // A hooked claw in steel ahead of the wrist.
      thorn(out, [spot(wrist), at(0.06, 2.92, 0.1), at(-0.16, 2.98, 0.1), at(-0.34, 2.8, 0.1)], [0.1, 0.085, 0.05, 0].map((q) => q * u * (0.6 + 0.4 * age)), (t) => mixC(iron, steel, t), { steps: 10, sides: 7 })
    },
  }
}

// A swept wing of riveted panels under a jet, with a rudder at the end.
export function rocket(kit: Kit): WingShape {
  const { preview, age, d } = kit
  const P = kit.trim
  return {
    socket: [0, 0, 0],
    root: { to: [2, -7, 12], r: 30, dress: 'plate' },
    k: 0.01,
    ornaments(plain, w) {
      const out = plain.forged()
      const u = Math.hypot(...w(100, 0, 0))
      const up = unit([0.1, 0.78, 0.64]),
        back: V = [1, 0, 0],
        n = unit(cross(back, up))
      const o0: V = [0, 0, 0]
      const at = (x: number, y: number, h = 0): V => add(add(add(o0, back, x * u), up, y * u), n, h * u)
      // Leading edge, chord and thickness from the root to the tip.
      const span = 3.05
      const lead = (t: number) => -0.42 + 0.3 * t + 1.25 * t * t,
        chord = (t: number) => 1.95 - 1.18 * t ** 0.8
      const section: [number, number][] = [[0, 0], [0.06, 0.6], [0.28, 1], [0.58, 0.8], [0.8, 0.42], [1, 0], [0.8, -0.34], [0.58, -0.62], [0.28, -0.74], [0.06, -0.5]]
      const S = section.length,
        N = preview ? 8 : 16
      const spot = (t: number, k: number) => {
        const [x, h] = section[k % S]
        return at(lead(t) + chord(t) * x, 0.1 + span * t, h * 0.15 * (1 - 0.55 * t) - 0.18 * t * t)
      }
      const paint = mixC(P.skin, P.warm, 0.35),
        trim = mixC(P.tip, [1, 1, 1], 0.25)
      const faces: V[][] = [],
        tones: Rgb[] = []
      const panel = (i: number, k: number): Rgb => {
        const t = (i + 0.5) / N
        if (k === 0 || k === S - 1) return dim(steel, 1.1)
        if (k === 4 || k === 5) return dim(P.web, 0.95)
        // Two pale stripes, and a dark tip.
        if ((t > 0.62 && t < 0.69) || (t > 0.75 && t < 0.82)) return trim
        if (t > 0.92) return dim(P.deep, 1.2)
        return dim(paint, 0.92 + 0.13 * ((i * 7 + k * 3) % 3))
      }
      for (let i = 0; i < N; i++)
        for (let k = 0; k < S; k++) {
          faces.push([spot(i / N, k), spot((i + 1) / N, k), spot((i + 1) / N, k + 1), spot(i / N, k + 1)])
          tones.push(panel(i, k))
        }
      faces.push(section.map((_, k) => spot(1, k)), section.map((_, k) => spot(0, k)))
      tones.push(steel, iron)
      facets(out, faces, (f) => tones[f], o0, 'claw', (f, q) => (f >= N * S ? sub(q, at(0.4, 1.4)) : sub(q, mixV(mixV(spot((Math.floor(f / S) + 0.5) / N, 0), spot((Math.floor(f / S) + 0.5) / N, 5), 0.4), q, 0))))
      // A riveted fairing widens from the joint on the shoulder into the whole root.
      const loft = preview ? 10 : 20
      const hoop = (q: number, j: number) => {
        const phi = (j / loft) * 2 * PI,
          s = step(q, 0, 1)
        return at(0.02 + 0.42 * s + (0.26 + 0.5 * s) * cos(phi), -0.16 + 0.36 * q, 0.04 * (1 - s) + (0.26 - 0.13 * s) * sin(phi))
      }
      const levels = [0, 0.3, 0.6, 1],
        wall: V[][] = []
      for (let k = 0; k < 3; k++) for (let j = 0; j < loft; j++) wall.push([hoop(levels[k], j), hoop(levels[k], j + 1), hoop(levels[k + 1], j + 1), hoop(levels[k + 1], j)])
      facets(out, wall, (f) => (f < loft ? steel : dim(paint, 0.94 + 0.05 * (f % 3))), o0, 'claw', (f, q) => sub(q, at(0.02 + 0.42 * step((Math.floor(f / loft) + 0.5) / 3, 0, 1), 0)))
      if (!preview) for (let j = 0; j < loft; j += 2) rivet(out, hoop(0.38, j), sub(hoop(0.38, j), at(0.1, -0.05)), 0.022 * u, brass, o0)
      // Seams between the panels, and rows of rivets beside them.
      for (const t of [0.22, 0.46, 0.7]) {
        for (const s of [[1, 2, 3, 4], [9, 8, 7, 6]])
          pipe(out, s.map((k) => add(spot(t, k), n, s[0] === 1 ? 0.004 * u : -0.004 * u)), 0.012 * u, iron, { steps: 6, sides: 4, anchor: o0 })
        if (!preview)
          for (const k of [1.6, 2.2, 2.8, 3.4, 3.9]) {
            const i = Math.floor(k),
              p = mixV(spot(t + 0.025, i), spot(t + 0.025, i + 1), k - i)
            rivet(out, p, n, 0.022 * u, steel, o0)
          }
      }
      // A rudder stands across the tip.
      const tip = at(lead(1) + chord(1) * 0.45, 0.1 + span, -0.18)
      const fin = (s: number, L: number) =>
        plate(out, add(tip, back, 0.05 * u), unit(add(mixV(o0, n, s), back, 0.75)), back, L * u, (q) => 0.34 * u * (1 - 0.62 * q), 0.06 * u, (q) => (q > 0.7 ? trim : paint), { rows: 5, anchor: o0 })
      fin(1, 0.72)
      fin(-1, 0.46)
      // The jet hangs below the wing: a lipped intake, a painted barrel and a bell.
      const jet = at(0.14, 1.32, 0.36)
      const R = 0.31 * u
      bar(out, at(0.5, 1.32, 0.05), at(0.4, 1.32, 0.3), back, 0.12 * u, 0.6 * u, dim(steel, 0.8), o0)
      const sides = preview ? 12 : 22
      const shell = (profile: [number, number][], color: (i: number) => Rgb) => lathe(out, jet, back, profile.map(([x, r]) => [x * u, r * R] as [number, number]), (i) => color(i), { sides, anchor: o0 })
      shell([[-0.44, 0.8], [-0.56, 0.86], [-0.6, 0.95], [-0.54, 1.06], [-0.42, 1.09]], () => dim(steel, 1.15))
      shell([[-0.42, 1.06], [-0.1, 1.12], [0.2, 1.1]], () => paint)
      shell([[0.2, 1.13], [0.3, 1.13]], () => brass)
      shell([[0.3, 1.06], [0.62, 0.9]], () => paint)
      shell([[0.62, 0.86], [0.7, 0.72], [0.98, 0.92], [1, 0.86], [0.72, 0.62], [0.6, 0.55]], (i) => (i < 2 ? iron : dim(copper, 0.9)))
      shell([[-0.44, 0.8], [-0.2, 0.74], [-0.2, 0]], () => dim(iron, 0.45))
      // The fan turns behind the lip.
      const fan = new Hide(),
        metal = fan.forged()
      const blades = preview ? 7 : 11
      const [a, b] = [up, n]
      for (let i = 0; i < blades; i++) {
        const phi = (i / blades) * PI * 2,
          ray = add(mixV(o0, a, cos(phi)), b, sin(phi)),
          turn = add(mixV(o0, a, -sin(phi)), b, cos(phi))
        const twist = (s: number, r: number): V => add(add(mixV(o0, ray, r * R), turn, s * 0.17 * R), back, s * 0.12 * R)
        facets(metal, [[twist(-1, 0.2), twist(-1, 0.76), twist(1, 0.76), twist(1, 0.2)]], (_, c) => dim(steel, c === 1 || c === 2 ? 1.05 : 0.6), o0)
      }
      lathe(metal, [-0.12 * u, 0, 0], back, [[0, 0], [0.05 * u, 0.12 * R], [0.14 * u, 0.24 * R], [0.2 * u, 0.26 * R]], (i, phi) => (Math.sin(phi) > 0.3 && i < 3 ? trim : dim(P.deep, 1.3)), { sides: 12, soft: true })
      kit.turning.push({ hide: fan, at: add(jet, back, -0.36 * u), axis: back, speed: 0.55 })
      // Thrust, in the color of its fire.
      const element = d.echo ?? d.element,
        fire = blaze(P.glow, element),
        o = add(jet, back, 0.8 * u)
      const power = 0.55 + 0.45 * age
      for (let i = 0; i < (preview ? 4 : 7); i++) {
        const phi = i * 2.4,
          off = add(mixV(o0, a, cos(phi)), b, sin(phi)),
          spread = i ? 0.42 * R : 0,
          L = (i ? 0.75 + 0.16 * sin(i * 1.7) : 1.35) * power * u
        tongue(plain, [add(o, off, spread), add(add(o, back, 0.45 * L), off, spread * 1.15), add(add(o, back, L), off, spread * 0.3)], (i ? 0.42 : 0.62) * R, fire, o0)
      }
      // Navigation light, and the bolted flange it all hangs from.
      lathe(plain, add(tip, up, 0.05 * u), up, [[0, 0.075 * u], [0.06 * u, 0.06 * u], [0.1 * u, 0]], () => mixC(P.glow, [1.35, 1.3, 1.2], 0.35), { sides: 10, soft: true, anchor: o0 })
      lathe(out, at(0.28, -0.12), up, [[0, 0.34 * u], [0.12 * u, 0.34 * u], [0.24 * u, 0.24 * u], [0.24 * u, 0]], (i) => (i ? brass : dim(brass, 0.7)), { sides: preview ? 10 : 18, anchor: o0 })
      for (let i = 0; i < 6; i++) {
        const q = flat(at(0.28, -0.12 + 0.13), back, n)
        rivet(out, q(cos((i * PI) / 3) * 0.28 * u, sin((i * PI) / 3) * 0.28 * u), up, 0.035 * u, steel, o0)
      }
    },
  }
}

// ---- Tails ----
type End = TailEnd & { size: number; side: V; skin: Tone }
// Where a moving part turns, high enough to clear the ground.
const raised = ({ p, dir, size }: End, along: number, clear: number): V => {
  const o = add(p, dir, along * size)
  return [o[0], Math.max(o[1], clear * size), o[2]]
}

export function windup(plain: Hide, f: Field, kit: Kit, end: End) {
  const out = plain.forged()
  const { p, tip, dir, size } = end
  const hub = raised(end, 0.62, 0.66),
    axis = unit(add(sub(hub, p), dir, 0.8 * size))
  // The shaft goes on in the direction of the tail and bends up from there.
  const shaft = cuff(out, f, kit, end, size, [add(mixV(tip, hub, 0.5), dir, 0.07 * size), add(hub, axis, -0.05 * size)], 0.062 * size)
  pipe(out, [0.55, 0.7, 0.85, 1].map((t) => shaft.getPoint(t).toArray() as V), 0.062 * size, steel, { steps: 8, sides: 10, anchor: p })
  // The key: a stem, two open wings and a stone where they meet.
  const hide = new Hide(),
    key = hide.forged()
  const s = unit(cross(axis, [0, 1, 0])),
    lift = unit(cross(s, axis))
  lathe(key, [0, 0, 0], axis, [[-0.1 * size, 0], [-0.1 * size, 0.1 * size], [0, 0.12 * size], [0.13 * size, 0.09 * size], [0.13 * size, 0]], (i) => (i === 1 ? copper : brass), { sides: 12 })
  for (const k of [1, -1]) {
    const loop = Array.from({ length: 19 }, (_, i) => {
      const a = (i / 18) * PI * 2
      // A heart-shaped wing, wider away from the stem.
      const x = 0.33 - 0.27 * cos(a),
        y = 0.25 * sin(a) * (0.62 + 0.62 * ((x - 0.06) / 0.54))
      return add(add(add([0, 0, 0], lift, k * x * size), s, y * size), axis, (0.09 + 0.1 * x) * size)
    })
    thorn(key, loop, [0.058 * size, 0.058 * size], (t) => dim(brass, 0.92 + 0.2 * sin(t * 9)), { steps: kit.preview ? 16 : 40, sides: kit.preview ? 6 : 9 })
    rivet(key, add(add([0, 0, 0], lift, k * 0.62 * size), axis, 0.16 * size), axis, 0.05 * size, copper)
  }
  lathe(key, mixV([0, 0, 0], axis, 0.12 * size), axis, [[0, 0.085 * size], [0.05 * size, 0.06 * size], [0.075 * size, 0]], (i) => mixC(kit.trim.glow, [1.2, 1.2, 1.1], 0.2 * i), { sides: 8 })
  kit.turning.push({ hide, at: hub, axis, speed: 0.22, on: 'tail' })
}

export function propeller(plain: Hide, f: Field, kit: Kit, end: End) {
  const out = plain.forged()
  const { p, tip, dir, size } = end
  const P = kit.trim
  // It pushes backward and up, so the blades never touch the ground.
  const axis = unit([dir[0] * 0.8, Math.max(dir[1], 0) * 0.5 + 0.62, dir[2] * 0.8]),
    R = 0.86 * size,
    hub = raised(end, 0.42, 0.78)
  hub[1] += 0.1 * size
  const mast = add(hub, axis, -0.3 * size)
  const shaft = cuff(out, f, kit, end, size, [add(add(tip, dir, 0.14 * size), axis, 0.03 * size), mast], 0.075 * size)
  pipe(out, [0.55, 0.7, 0.85, 1].map((t) => shaft.getPoint(t).toArray() as V), 0.075 * size, dim(steel, 0.85), { steps: 8, sides: 9, anchor: p })
  lathe(out, mast, axis, [[-0.16 * size, 0], [-0.12 * size, 0.1 * size], [0, 0.17 * size], [0.16 * size, 0.17 * size], [0.16 * size, 0.2 * size], [0.21 * size, 0.2 * size], [0.21 * size, 0]], (i) => (i < 3 ? mixC(P.skin, P.warm, 0.4) : brass), { sides: kit.preview ? 12 : 20, anchor: p })
  const hide = new Hide(),
    metal = hide.forged()
  const a = unit(cross(axis, [0.2, 0, 1])),
    b = cross(axis, a),
    blades = 4
  for (let i = 0; i < blades; i++) {
    const phi = (i / blades) * PI * 2,
      ray = add(mixV([0, 0, 0], a, cos(phi)), b, sin(phi)),
      turn = add(mixV([0, 0, 0], a, -sin(phi)), b, cos(phi))
    plate(metal, mixV([0, 0, 0], ray, 0.06 * size), ray, unit(add(turn, axis, 0.42)), R * 0.94, (t) => size * (0.045 + 0.13 * Math.sin(PI * Math.min(1, 0.12 + 0.76 * t)) ** 0.8), 0.045 * size, (t) => (t > 0.8 ? mixC(P.tip, [1, 1, 1], 0.2) : t > 0.68 ? P.glow : mixC(copper, brass, 0.55 * t)), { rows: kit.preview ? 6 : 12, anchor: [0, 0, 0] })
  }
  lathe(metal, [0, 0, 0], axis, [[-0.08 * size, 0.13 * size], [0.05 * size, 0.13 * size], [0.13 * size, 0.09 * size], [0.19 * size, 0]], (i) => (i ? brass : steel), { sides: 14, soft: true })
  kit.turning.push({ hide, at: hub, axis, speed: 0.7, on: 'tail' })
}

// ---- Crowns ----
// `skin` finds the head's surface from the middle of its skull and `q` is one percent of
// the head's length, at every age. See `crown`.
export interface Brow {
  skin: (dir: V) => V
  q: number
  anchor: V
}

// Pushed up on the forehead: two brass lenses on a leather strap, held by wheels at the temples.
export function goggles(plain: Hide, f: Field, kit: Kit, { skin, q, anchor }: Brow) {
  const out = plain.forged(),
    { preview } = kit
  const P = kit.palette
  const leather = mixC(hex('6b3f22'), P.deep, 0.18)
  const over = (dir: V, h: number) => {
    const p = skin(dir)
    return add(p, f.normal(...p), h * q)
  }
  // Strap: along the brow, over both lenses, to the temples.
  const N = preview ? 16 : 44
  const pos: number[] = [],
    idx: number[] = []
  const col: Rgb[] = []
  for (let i = 0; i <= N; i++) {
    const v = (2 * i) / N - 1,
      s = abs(v)
    const dir: V = [-0.86 * cos(s * 1.55) + 0.24 * s, 0.86 - 0.42 * s * s, 1.15 * sin(v * 1.5)]
    ;[-1, -0.82, 0, 0.82, 1].forEach((x, j) => {
      const tilt: V = [dir[0] + 0.105 * x, dir[1] + 0.13 * x, dir[2]]
      pos.push(...over(tilt, abs(x) === 1 ? -0.4 : 1.5))
      const seam = abs(x) === 0.82 && i % 2 ? 1.7 : 1
      col.push(dim(leather, (abs(x) === 1 ? 0.6 : 1) * seam))
      const k = i * 5 + j
      if (i && j) idx.push(k - 6, k - 5, k, k - 6, k, k - 1)
    })
  }
  plain.put('claw', pos, idx, (i) => col[i], { anchor })
  const R = 12.5 * q
  const lens = (s: number) => {
    const at = over([-0.72, 0.84, 0.44 * s], 1)
    const n = f.normal(...at)
    return { at, axis: unit(add(n, [-0.55, 0.12, 0.1 * s])) }
  }
  for (const s of [1, -1]) {
    const { at, axis } = lens(s)
    lathe(out, at, axis, [[-5, 0.8], [0, 1.06], [2, 1.06], [2.4, 0.94], [6.5, 0.9], [7, 1.04], [9.2, 1.04], [9.8, 0.92], [9.2, 0.76], [6, 0.74]].map(([x, r]) => [x * q, r * R] as [number, number]), (i) => (i < 2 ? leather : i === 3 || i === 4 ? copper : dim(brass, i > 7 ? 0.7 : 1)), { sides: preview ? 14 : 28, anchor })
    // Glass, domed and tinted by the element.
    lathe(plain, add(at, axis, 7 * q), axis, [[0, 0.78 * R], [0.09 * R, 0.6 * R], [0.15 * R, 0.32 * R], [0.17 * R, 0]], (i) => mixC(dim(P.glow, 0.5), P.glow, i / 3), { sides: preview ? 12 : 24, soft: true, finish: 'gem', anchor })
    const [a, b] = across(axis)
    for (let i = 0; i < (preview ? 0 : 8); i++) {
      const phi = (i / 8) * 2 * PI + 0.2
      rivet(out, add(add(add(at, axis, 9.6 * q), a, cos(phi) * 0.95 * R), b, sin(phi) * 0.95 * R), axis, 0.9 * q, steel, anchor)
    }
    // The wheel at the temple tightens the strap.
    const temple = over([0.14, 0.42, 1.05 * s], 3.4),
      n = f.normal(...temple)
    lathe(out, add(temple, n, -4 * q), n, [[0, 8.5 * q], [2.6 * q, 8.5 * q], [3.4 * q, 6.5 * q], [3.4 * q, 0]], () => dim(iron, 1.1), { sides: preview ? 10 : 18, anchor })
    const hide = new Hide(),
      hub = add(temple, n, 1.2 * q),
      fixed = kit.d.mutation === 'Seraph wings' && s < 0
    gear(fixed ? out : hide.forged(), fixed ? hub : [0, 0, 0], n, 8.6 * q, 2.4 * q, brass, { teeth: 10, spokes: 4, hub: copper, anchor: fixed ? anchor : [0, 0, 0] })
    if (!fixed) kit.turning.push({ hide, at: hub, axis: n, speed: 0.12 * s, on: 'head' })
  }
  const [l, r] = [lens(1), lens(-1)].map(({ at, axis }) => add(at, axis, 5 * q))
  pipe(out, [mixV(l, r, 0.3), add(mixV(l, r, 0.5), [-0.4, 1, 0], 2.4 * q), mixV(l, r, 0.7)], 1.7 * q, brass, { steps: 8, anchor })
}
// A steam organ of three short stacks on either side, behind the goggles.
export function stacks(plain: Hide, kit: Kit, { skin, q }: Brow, s: number) {
  const o = skin([0.42, 0.95, 0.42 * s]),
    lean = unit([0.62, 0.95, 0.34 * s]),
    size = 0.45 + 0.55 * kit.crown
  for (const [i, [x, L]] of ([[0, 46], [9, 34], [17, 24]] as const).entries())
    chimney(plain.forged(), add(add(o, [1, -0.12, 0], x * q * size), lean, -7 * q), lean, L * q * size, (5.2 - 0.6 * i) * q * size, i % 2 ? copper : mixC(kit.palette.skin, copper, 0.55), kit.palette.glow, { preview: kit.preview, anchor: o })
}

// Two springs with a lamp on each, for a dragon that receives far-off stations.
export function antenna(plain: Hide, f: Field, kit: Kit, { skin, q }: Brow) {
  const out = plain.forged(),
    { preview, palette: P } = kit
  const size = (0.5 + 0.5 * kit.crown) * 1.1
  for (const s of [1, -1]) {
    const o = skin([-0.02, 1, 0.42 * s]),
      n = unit(add(f.normal(...o), [0.1, 0.9, 0.12 * s])),
      e = q * size
    lathe(out, o, n, [[-4, 9.5], [1.5, 9.5], [2.6, 8.4], [2.6, 6.2], [6, 5.6], [6.8, 4.2], [6.8, 0]].map(([x, r]) => [x * e, r * e] as [number, number]), (i) => (i < 3 ? mixC(P.skin, steel, 0.35) : i < 5 ? steel : iron), { sides: preview ? 12 : 22, anchor: o })
    const [a, b] = across(n)
    for (let i = 0; i < (preview ? 0 : 6); i++) {
      const phi = (i / 6) * 2 * PI
      rivet(out, add(add(add(o, n, 2.4 * e), a, cos(phi) * 7.4 * e), b, sin(phi) * 7.4 * e), n, 0.9 * e, brass, o)
    }
    // The rod bows outward, and the spring climbs its lower half.
    const rod = [add(o, n, 5 * e), add(o, n, 28 * e), add(add(o, n, 52 * e), [-0.1, 0, s], 6 * e), add(add(o, n, 74 * e), [-0.5, 0, s], 17 * e)] as V[]
    pipe(out, rod, 1.25 * e, steel, { steps: preview ? 8 : 18, sides: 7, anchor: o })
    const turns = 6,
      K = turns * (preview ? 7 : 12)
    const coil = Array.from({ length: K + 1 }, (_, i) => {
      const t = i / K,
        phi = t * turns * 2 * PI
      const R = (4.6 - 1.9 * t) * e
      return add(add(add(o, n, (6.5 + 29 * t) * e), a, cos(phi) * R), b, sin(phi) * R)
    })
    thorn(out, coil, [1.15 * e, 0.9 * e], (_, g) => dim(copper, 0.85 + 0.2 * cos(g)), { steps: K, sides: preview ? 5 : 7, anchor: o })
    const top = rod[3],
      d = unit(sub(rod[3], rod[2]))
    lathe(out, add(top, d, -3 * e), d, [[0, 1.6], [1, 4], [4, 4], [5, 3.2]].map(([x, r]) => [x * e, r * e] as [number, number]), () => brass, { sides: 12, anchor: o })
    lathe(plain, add(top, d, 1 * e), d, Array.from({ length: 7 }, (_, i) => [(1 - cos((i / 6) * PI)) * 6.6 * e, sin((i / 6) * PI) * 6.6 * e] as [number, number]), (i) => mixC(P.glow, [1.3, 1.25, 1.2], 0.12 + 0.07 * i), { sides: preview ? 10 : 18, soft: true, finish: 'light', anchor: o })
  }
}

// ---- A lantern on a hook, lit by the dragon's own element ----
export function lantern(plain: Hide, f: Field, kit: Kit, end: End) {
  const out = plain.forged()
  const { p, tip, dir, size } = end
  const P = kit.trim
  const top: V = [p[0] + dir[0] * 0.62 * size, Math.max(p[1] + 0.95 * size, 1.05 * size), p[2] + dir[2] * 0.62 * size]
  // A wrought hook, curled at its end.
  const back = unit([dir[0], 0, dir[2]])
  const stem = cuff(out, f, kit, end, size, [add(add(tip, dir, 0.16 * size), [0, 1, 0], 0.1 * size), add(add(top, back, -0.36 * size), [0, 1, 0], -0.4 * size)], 0.085 * size)
  const hook = [stem.getPoint(0.55).toArray() as V, stem.getPoint(0.78).toArray() as V, add(add(top, back, -0.36 * size), [0, 1, 0], -0.2 * size), add(add(top, back, -0.2 * size), [0, 1, 0], 0.13 * size), add(add(top, back, 0.03 * size), [0, 1, 0], 0.14 * size), add(top, back, 0.07 * size), add(top, back, -0.05 * size)]
  thorn(out, hook, [0.085 * size, 0.066 * size, 0.055 * size, 0.045 * size, 0.022 * size], (_, a) => dim(iron, 1.1 + 0.25 * cos(a)), { steps: kit.preview ? 16 : 36, sides: 8, anchor: p })
  const o = add(top, back, 0.03 * size),
    down: V = [0, -1, 0],
    e = size,
    sides = 6
  const turn = (list: [number, number][], tone: (i: number) => Rgb) => lathe(out, o, down, list.map(([x, q]) => [x * e, q * e] as [number, number]), (i) => tone(i), { sides, anchor: p })
  pipe(out, [o, add(o, down, 0.13 * e)], 0.018 * e, brass, { steps: 1, anchor: p })
  turn([[0.08, 0], [0.1, 0.05], [0.13, 0.07], [0.2, 0.2], [0.24, 0.235], [0.27, 0.235], [0.27, 0.15]], (i) => (i < 3 ? brass : mixC(P.skin, copper, 0.5)))
  turn([[0.68, 0.15], [0.68, 0.21], [0.73, 0.21], [0.78, 0.13], [0.8, 0]], (i) => (i > 1 ? brass : dim(copper, 0.95)))
  const [a, b] = across(down)
  for (let i = 0; i < sides; i++) {
    const phi = (i / sides) * 2 * PI,
      ray = add(mixV([0, 0, 0], a, cos(phi)), b, sin(phi))
    pipe(out, [add(add(o, down, 0.26 * e), ray, 0.19 * e), add(add(o, down, 0.47 * e), ray, 0.215 * e), add(add(o, down, 0.7 * e), ray, 0.18 * e)], 0.017 * e, brass, { steps: 6, sides: 6, anchor: p })
  }
  // The light inside: a glowing heart within a flame.
  lathe(plain, add(o, down, 0.3 * e), down, Array.from({ length: 7 }, (_, i) => [(1 - cos((i / 6) * PI)) * 0.17 * e, sin((i / 6) * PI) * 0.06 * e] as [number, number]), (i) => mixC(P.glow, [1.35, 1.2, 0.95], 0.45 + 0.08 * i), { sides: 12, soft: true, finish: 'light', anchor: p })
  const fire = blaze(P.glow, kit.d.echo ?? kit.d.element)
  tongue(plain, [add(o, down, 0.67 * e), add(o, down, 0.46 * e), add(o, down, 0.25 * e)], 0.17 * e, fire, p)
}
