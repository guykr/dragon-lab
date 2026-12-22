import * as T from 'three'
import { fan } from './hatchling.ts'
import { lights } from './elements.ts'
import { Part, grad, lerp, plus, times, vec, type V } from './mesh.ts'
import type { Sculpt } from './sculpt.ts'
import type { Style } from './dragon.ts'
import type { Slot } from './legs.ts'
const { sin, cos, PI, abs, max, min } = Math

// Hatchling anatomy that belongs to one lineage and foreshadows its grown body
// in src/adult/bodies/.

const curve = (points: V[]) => new T.CatmullRomCurve3(points.map(vec), false, 'catmullrom', 0.46)
const smooth = T.MathUtils.smoothstep

// Find the sculpted skin along a ray that starts inside the body, so details sit
// on it whatever the inherited mass.
type Spot = { p: V; n: V }
export function surface(p: Part) {
  const { position, normal } = p.batches.get('hide')![0].attributes
  return (o: V, dir: V): Spot => {
    const [dx, dy, dz] = vec(dir).normalize().toArray()
    let best = -1,
      score = -Infinity,
      reach = 0
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i) - o[0],
        y = position.getY(i) - o[1],
        z = position.getZ(i) - o[2]
      const t = x * dx + y * dy + z * dz
      if (t <= 0) continue
      const off = Math.sqrt(max(0, x * x + y * y + z * z - t * t))
      const s = off < 0.05 ? t : -off
      if (s > score) {
        score = s
        best = i
        reach = t
      }
    }
    if (best < 0) return { p: o, n: dir }
    return {
      p: plus(o, [dx * reach, dy * reach, dz * reach]),
      n: [normal.getX(best), normal.getY(best), normal.getZ(best)],
    }
  }
}
// A light that keeps the hue of the coat it shines through.
export const glowOf = (c: Style) => {
  const g = c.light.clone()
  const { h, s } = g.getHSL({ h: 0, s: 0, l: 0 })
  return g.setHSL(h, max(0.85, s), 0.6)
}

// ---- Leviathan: a round pup on four flippers, sail up, with lights of the deep.
const fore: V[] = [
  [-0.6, 0.84, 0.46],
  [-0.76, 0.47, 0.95],
  [-0.72, 0.23, 1.38],
  [-0.49, 0.14, 1.74],
  [-0.12, 0.1, 1.99],
]
const hind: V[] = [
  [0.95, 0.6, 0.3],
  [1.1, 0.31, 0.68],
  [1.3, 0.15, 1.02],
  [1.62, 0.09, 1.28],
]
export const swimmer = {
  spine: [
    [-1.4, 1.71, 0],
    [-1.1, 1.24, 0],
    [-0.5, 0.94, 0],
    [0.3, 0.82, 0],
    [1.02, 0.68, -0.05],
    [1.72, 0.51, -0.12],
    [2.33, 0.53, 0.02],
    [2.77, 0.86, 0.24],
    [3.0, 1.36, 0.36],
  ] as V[],
  radii: [0.5, 0.52, 0.62, 0.73, 0.68, 0.52, 0.36, 0.25, 0.17, 0.1],
}
// Hip to toe on the near side, as in `src/legs.ts`.
export const paddling: [Slot, V[]][] = [
  ['fore', fore],
  ['hind', [...hind.slice(0, 3), lerp(hind[2], hind[3], 0.5), hind[3]]],
]
export function paddles(field: Sculpt, bulk: number) {
  field.oval([-0.56, 0.93, 0], [0.72 * bulk, 0.66 * bulk, 0.68 * bulk], 0.26)
  for (const s of [-1, 1])
    for (const [row, r] of [
      [fore, [0.36, 0.27, 0.23, 0.18, 0.05]],
      [hind, [0.31, 0.21, 0.17, 0.05]],
    ] as [V[], number[]][]) {
      const side = row.map(([x, y, z]): V => [x, y, z * s])
      field.stroke(side.slice(0, 3), r.slice(0, 3), 0.15, [1, 0.8, 1])
      field.stroke(side.slice(1), r.slice(1), 0.07, [1.08, 0.42, 1])
    }
}

export function leviathan(p: Part, c: Style, spine: V[]) {
  const { skin, light, belly } = c
  const find = surface(p)
  const glow = glowOf(c)
  const halos: V[] = [],
    sizes: number[] = []
  const web = { ...c, light: light.clone().lerp(skin, 0.15), belly: light.clone().lerp(belly, 0.45) }
  // One sail from the nape to the flukes, tallest over the shoulders.
  const back = curve(spine),
    n = 15
  const roots: V[] = [],
    tips: V[] = [],
    bows: V[] = []
  for (let i = 0; i < n; i++) {
    const t = 0.15 + (0.77 * i) / (n - 1)
    const o = back.getPoint(t).toArray() as V,
      along = back.getTangent(t)
    const up: V = [-along.y, along.x, 0]
    const length = Math.hypot(up[0], up[1])
    const root = plus(find(o, up).p, times(up, -0.05))
    const H =
      (0.28 + 1.02 * Math.exp(-(((t - 0.46) / 0.17) ** 2)) + 0.16 * Math.exp(-(((t - 0.15) / 0.07) ** 2)))
    const lean = 0.42 + 0.35 * t
    roots.push(root)
    tips.push(plus(root, [((up[0] + along.x * lean) * H) / length, ((up[1] + along.y * lean) * H) / length, 0]))
    bows.push([-0.05 * H, 0.05 * H, 0])
  }
  fan(p, roots, tips, bows, 1, web, 0.24, true)

  for (const s of [-1, 1]) {
    // Webbing fans out behind each flipper.
    for (const [row, count, reach] of [
      [fore, 8, 1.12],
      [hind, 6, 0.8],
    ] as [V[], number, number][]) {
      const line = curve(row.map(([x, y, z]): V => [x, y, z * s]))
      const from: V[] = [],
        to: V[] = []
      for (let i = 0; i < count; i++) {
        const u = i / (count - 1)
        const a = line.getPoint(0.3 + 0.68 * u).toArray() as V
        const L = reach * (0.55 + 0.45 * sin(PI * (0.14 + 0.72 * u)))
        from.push(a)
        to.push([a[0] + L * (1 - 0.3 * u), 0.05, a[2] + s * L * (0.62 * u - 0.12)])
      }
      fan(p, from, to, from.map(() => [0, 0.09, 0]), s, web, 0.26, true)
    }
    // Two rows of lights: large ones along the flank, small ones between.
    const { position, color } = p.batches.get('hide')![0].attributes
    const lamps: [V, number][] = []
    const tone = new T.Color()
    for (let i = 0; i < 19; i++) {
      const t = 0.17 + 0.76 * (i / 18)
      const o = back.getPoint(t).toArray() as V
      const big = i % 2 === 0
      const { p: q, n } = find(o, [0, big ? 0.44 : 0.72, s])
      const r = (big ? 0.062 : 0.034) * (1 - 0.5 * smooth(t, 0.6, 1))
      lamps.push([q, r])
      const turn = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), vec(n))
      p.add(
        new T.SphereGeometry(1, 14, 10)
          .scale(r, r, r * 0.4)
          .applyQuaternion(turn)
          .translate(...q),
        glow.clone().lerp(c.white, 0.55),
        'light',
      )
      halos.push(plus(q, times(n, 0.05)))
      sizes.push(r * 6.4)
    }
    // They shine on the skin around them.
    for (let i = 0; i < position.count; i++) {
      if (position.getZ(i) * s < 0) continue
      let lit = 0
      for (const [q, r] of lamps) {
        const far = Math.hypot(position.getX(i) - q[0], position.getY(i) - q[1], position.getZ(i) - q[2])
        lit = max(lit, Math.exp(-((far / (r * 2.6)) ** 2)))
      }
      if (lit < 0.02) continue
      tone.fromBufferAttribute(color as T.BufferAttribute, i).lerp(glow, 0.72 * lit)
      color.setXYZ(i, tone.r, tone.g, tone.b)
    }
  }
  // Light runs down the flanks in a slow wave.
  const { points } = lights(halos, [...sizes], halos.flatMap(() => glow.toArray()))
  const size = points.geometry.getAttribute('size')
  const tick = (t: number) => {
    for (let i = 0; i < size.count; i++) size.setX(i, sizes[i] * (1 + 0.42 * sin(t * 2.1 - (i % 19) * 0.55)))
    size.needsUpdate = true
  }
  tick(0)
  return { points, tick }
}

// Webbed ruff behind the cheeks.
export function ruff(p: Part, c: Style, s: number) {
  const Q = (x: number, y: number, z: number): V => [x, y, z * s]
  fan(
    p,
    [Q(0.02, 0.33, 0.7), Q(0.0, 0.08, 0.8), Q(0.0, -0.18, 0.8), Q(0.02, -0.42, 0.68)],
    [Q(0.86, 0.72, 1.2), Q(0.98, 0.18, 1.42), Q(0.86, -0.36, 1.32), Q(0.56, -0.74, 1.0)],
    [Q(0.02, 0.1, 0.07), Q(0, 0.05, 0.1), Q(0, 0, 0.1), Q(0, -0.03, 0.07)],
    s,
    { ...c, belly: c.light.clone().lerp(c.belly, 0.5) },
    0.3,
    true,
  )
}
// The lure is a part of its own, so it can sway from its root on the forehead.
export const lureRoot: V = [-0.24, 0.72, 0]
export function lure(p: Part, c: Style) {
  const glow = glowOf(c)
  const path: V[] = [
    [0.05, -0.1, 0],
    [0.0, 0.3, 0],
    [-0.2, 0.66, 0],
    [-0.62, 0.84, 0],
    [-1.0, 0.68, 0],
    [-1.12, 0.42, 0],
  ]
  p.tube(path, [0.1, 0.06, 0.043, 0.034, 0.026, 0.02], [c.dark, c.skin, c.light], 1, [0, 0, 1], 'satin', 10, 34)
  const o: V = [-1.13, 0.25, 0]
  const white = glow.clone().lerp(c.white, 0.7)
  // A bright kernel in a drop of glass, held by a small calyx.
  p.oval(o, [0.075, 0.095, 0.075], white, [0, 0, 0], 'light', 14)
  p.oval(plus(o, [0, -0.015, 0]), [0.135, 0.16, 0.135], glow, [0, 0, 0], 'glass', 20)
  p.tube(
    [
      [-1.12, 0.46, 0],
      [-1.125, 0.42, 0],
      [-1.13, 0.36, 0],
    ],
    [0.026, 0.055, 0.082],
    [c.skin, c.light],
    1,
    [0, 0, 1],
    'satin',
    12,
    8,
  )
  return lights([o, o], [1.25, 0.42], [...glow.toArray(), ...white.toArray()]).points
}

// ---- Shared parts
// Two swept lobes of webbed rays, spread along the direction the tail points.
export function fluke(p: Part, c: Style, o: V, dir: V) {
  const lead = Math.atan2(dir[1], dir[0])
  const n = 11
  const roots: V[] = [],
    tips: V[] = [],
    bows: V[] = []
  for (let i = 0; i < n; i++) {
    const k = (2 * i) / (n - 1) - 1,
      e = abs(k)
    const a = lead + 1.12 * k
    const L = 0.62 + 0.62 * e ** 1.5 - 0.14 * smooth(e, 0.86, 1)
    roots.push(plus(o, [-0.08 * cos(lead) - 0.07 * k * sin(lead), -0.08 * sin(lead) + 0.07 * k * cos(lead), 0]))
    tips.push(plus(o, [L * cos(a), L * sin(a), 0.1 * sin(i * 1.7)]))
    // The outer rays bend back like the tips of a crescent.
    bows.push([-0.16 * k * sin(a), 0.16 * k * cos(a), 0.03 * cos(i * 1.7)])
  }
  fan(p, roots, tips, bows, 1, { ...c, belly: c.light.clone().lerp(c.belly, 0.5) }, 0.2, true)
}
// Feathery stalks: soft gills on the axolotl, antennae on the mantis.
export function plumed(p: Part, path: V[], width: number, reach: number, c: T.Color[], across: V, count = 13) {
  p.tube(path, [width, width * 0.72, width * 0.4, 0.004], c, 1, [0, 0, 1], 'satin', 9, 20)
  const line = curve(path),
    side = vec(across).normalize()
  for (let i = 0; i < count; i++) {
    const t = 0.16 + (0.82 * i) / count
    const o = line.getPoint(t),
      along = line.getTangent(t)
    const L = reach * (0.35 + 0.65 * sin(PI * (0.12 + 0.8 * t)))
    for (const v of [-1, 1]) {
      const tip = o.clone().addScaledVector(side, v * L).addScaledVector(along, L * 0.75)
      const mid = o.clone().addScaledVector(side, v * L * 0.62).addScaledVector(along, L * 0.24)
      p.tube(
        [o, mid, tip].map((q) => q.toArray() as V),
        [width * 0.46, width * 0.36, 0.003],
        [grad(c, t), grad(c, 0.55 + 0.45 * t), grad(c, 1)],
        1,
        [0, 0, 1],
        'satin',
        5,
        5,
      )
    }
  }
}

// ---- Prismantis: a big-eyed mantis nymph with folded arms and an opal shell.
export function mantis(p: Part, c: Style, h: number) {
  const limbs: [Slot, V[]][] = []
  const { ink, dark, skin, light, gold } = c
  for (const s of [-1, 1]) {
    const Q = (x: number, y: number, z: number): V => [x, y, z * s]
    // Four walking legs, thick at the thigh and fine at the foot.
    for (const [root, knee, foot] of [
      [Q(-0.18, h, 0.24), Q(-0.36, 1.5, 1.0), Q(-0.72, 0.05, 1.32)],
      [Q(0.32, h + 0.02, 0.2), Q(0.86, 1.56, 0.92), Q(1.32, 0.05, 1.22)],
    ]) {
      if (s > 0) {
        const shin = plus(plus(times(knee, 0.45), times(foot, 0.55)), Q(0, 0.1, 0.09))
        limbs.push([foot[0] < 0 ? 'fore' : 'hind', [root, knee, shin, foot, plus(foot, Q(-0.2, -0.025, 0.04))]])
      }
      p.tube(
        [root, plus(root, times(plus(knee, times(root, -1)), 0.5)), knee],
        [0.13, 0.135, 0.062],
        [dark, skin, light],
        1,
        [0, 0, 1],
        'pearl',
        14,
      )
      const shin = plus(times(knee, 0.45), times(foot, 0.55))
      p.tube(
        [knee, plus(shin, Q(0, 0.1, 0.09)), foot, plus(foot, Q(-0.2, -0.025, 0.04))],
        [0.07, 0.062, 0.046, 0.004],
        [light, skin, dark, gold],
        1,
        [0, 0, 1],
        'pearl',
      )
      p.oval(knee, [0.09, 0.085, 0.09], [skin, light], [0, 0, 0], 'pearl', 14)
    }
    // Striking arms, folded in front of the chest as if in prayer.
    const shoulder = Q(-0.72, 1.52, 0.3),
      elbow = Q(-1.12, 0.98, 0.74),
      wrist = Q(-1.62, 1.42, 0.5),
      tip = Q(-1.42, 0.84, 0.34)
    if (s > 0) limbs.push(['arm', [shoulder, elbow, wrist, Q(-1.6, 1.08, 0.41), tip]])
    p.tube([shoulder, Q(-0.86, 1.2, 0.62), elbow], [0.13, 0.12, 0.085], [dark, skin, skin], 1, [0, 0, 1], 'pearl', 14)
    p.tube([elbow, Q(-1.34, 1.14, 0.7), wrist], [0.09, 0.15, 0.07], [skin, light, skin], 0.72, [0, 0, 1], 'pearl', 16)
    p.tube([wrist, Q(-1.68, 1.16, 0.42), tip], [0.07, 0.062, 0.002], [skin, dark, gold], 0.8, [0, 0, 1], 'pearl', 12)
    for (let i = 0; i < 5; i++) {
      const a = plus(times(elbow, 0.82 - 0.15 * i), times(wrist, 0.18 + 0.15 * i))
      const o = plus(a, Q(-0.07, -0.08, -0.03))
      p.tube([o, plus(o, Q(-0.05, -0.1, -0.02)), plus(o, Q(-0.05, -0.18, -0.03))], [0.03, 0.02, 0.001], [ink, gold], 1, [0, 0, 1], 'satin', 7, 5)
    }
  }
  return limbs
}
// Overlapping plates over the abdomen. Each turns a little further through the
// colors of mother of pearl.
export function opal(p: Part, c: Style, spine: V[], radii: number[]) {
  const line = curve(spine),
    n = 8,
    last = radii.length - 1
  for (let i = 0; i < n; i++) {
    const t = i / n
    const at = (v: number) => {
      const u = 0.57 + 0.41 * min(1, t + v * 0.19)
      const x = u * last,
        k = Math.floor(x)
      const r = T.MathUtils.lerp(radii[k], radii[min(last, k + 1)], x - k)
      return { o: line.getPoint(u), d: line.getTangent(u), r }
    }
    const pos: number[] = [],
      uv: number[] = [],
      idx: number[] = []
    const A = 24,
      B = 7
    for (let j = 0; j <= B; j++)
      for (let k = 0; k <= A; k++) {
        const v = j / B,
          a = ((k / A) * 2 - 1) * 2.05
        const { o, d, r } = at(v)
        // Each plate lifts toward its rear edge and ends in a soft point.
        const R = r * (1.05 + 0.13 * smooth(v, 0, 0.9)) + 0.02 - (j === B ? 0.03 : 0)
        const up = new T.Vector3(-d.y, d.x, 0).normalize()
        const q = o
          .addScaledVector(up, cos(a) * R)
          .add(new T.Vector3(0, 0, sin(a) * R))
          .addScaledVector(d, 0.1 * v * cos(a / 2) ** 6)
        pos.push(q.x, q.y, q.z)
        uv.push(k / A, v)
        const m = j * (A + 1) + k
        if (j * k) idx.push(m - A - 2, m, m - A - 1, m - A - 2, m - 1, m)
      }
    p.surface(
      pos,
      uv,
      idx,
      (u, v) => {
        const base = grad([c.dark, c.skin, c.light, c.accent, c.light.clone().offsetHSL(0.24, 0, 0)], 0.16 + 0.6 * t + 0.24 * v)
        return base.offsetHSL(0.07 * sin(u * 9 + t * 7), 0.04, 0.05 * v - 0.12 * (1 - v)).multiplyScalar(0.8 + 0.3 * v)
      },
      'gloss',
    )
  }
}

// ---- Caldera: a small volcano. Basalt columns climb to an open crater.
const lavaDeep = new T.Color(0xe02c08),
  lavaBright = new T.Color(0xffa62b)
export function volcano(p: Part, c: Style, h: number, bulk: number, seed: () => number) {
  const find = surface(p)
  const rock = [new T.Color(0x15121b), new T.Color(0x2c2632), new T.Color(0x584c58)]
  const middle: V = [-0.02, h, 0]
  const L = 1.06 * bulk,
    W = 0.86 * bulk
  const roof = find(middle, [0, 1, 0]).p[1]
  // How high the cone stands above the back, and the hollow at its top.
  const cone = (r: number) => 0.6 * bulk * (1 - r) ** 1.1 + 0.09
  // Molten rock lies under the columns and shows between them.
  const step = 0.205 * bulk,
    w = step * 0.62
  for (let row = -5; row <= 5; row++)
    for (let col = -6; col <= 6; col++) {
      const x = (col + 0.5 * (row & 1)) * step,
        z = row * step * 0.866
      const r = Math.hypot(x / L, z / W)
      const chance = seed(),
        rough = seed(),
        shade = seed()
      if (r > 1 || (r > 0.86 && chance < 0.4)) continue
      const at = find([middle[0] + x, h - 0.05, z * 0.86], [0, 1, 0.3 * (z / W)]).p
      // Columns splay a little toward the rim.
      const out: V = [0.3 * (x / L), 1, 0.62 * (z / W)]
      const lit = r < 0.3
      const rise = lit ? 0.24 * bulk : cone(r) * (0.72 + 0.46 * rough)
      const foot = plus(at, times(out, -0.24)),
        top = plus(at, times(out, rise))
      const tone = 0.7 + 0.55 * shade
      if (!lit)
        p.tube(
          [foot, plus(top, times(out, -0.035)), top],
          [w, w * (0.98 - 0.1 * r), w * 0.76],
          rock.map((q) => q.clone().multiplyScalar(tone)),
          1,
          [1, 0, 0],
          'facet',
          6,
          5,
        )
      // The seams glow from below, hottest beside the crater.
      const heat = lavaDeep.clone().lerp(lavaBright, 0.75 * (1 - r))
      if (r > 0.8) continue
      p.tube(
        [foot, plus(at, times(out, lit ? rise : rise * (0.3 + 0.45 * (1 - r))))],
        [w * 1.12, w * 1.08],
        [heat.clone().multiplyScalar(0.5), heat],
        1,
        [1, 0, 0],
        'light',
        6,
        2,
      )
    }
  p.oval([middle[0], roof + 0.24 * bulk, 0], [0.33 * L, 0.07, 0.33 * W], [lavaDeep, lavaBright, new T.Color(0xffe08a), lavaBright], [0, 0, 0], 'light', 20)
}

// ---- Elderwood: a mossy back with mushrooms, ferns and one round old tree.
export function grove(p: Part, c: Style, h: number, seed: () => number) {
  const { white, accent } = c
  const find = surface(p)
  const moss = new T.Color(0x4f8f38),
    deep = new T.Color(0x24502b),
    leaf = new T.Color(0x9fce4d),
    bark = new T.Color(0x5b3a2a),
    pale = new T.Color(0x9a7350),
    cap = new T.Color(0xe2493c)
  const o: V = [0.16, h, 0]
  const spot = (x: number, a: number) => find([x, h - 0.02, 0], [0, cos(a), sin(a)])
  // Moss lies in a thick, uneven mantle that thins out down the flanks.
  for (let i = 0; i < 74; i++) {
    const x = -0.78 + 1.72 * ((i * 0.618) % 1),
      a = (((i * 0.4142) % 1) * 2 - 1) * (1.2 - 0.4 * abs(x - o[0]))
    const { p: q, n } = spot(x, a)
    const r = (0.33 - 0.13 * abs(a)) * (0.75 + 0.5 * seed())
    const tint = seed()
    p.oval(
      plus(q, times(n, -0.02)),
      [r, r * 0.34, r],
      [moss, moss.clone().lerp(leaf, 0.3 * tint), moss.clone().lerp(leaf, 0.3 + 0.4 * tint)],
      [n[2], 0, -n[0]],
      'nap',
      8,
    )
  }
  for (let i = 0; i < 26; i++) {
    const { p: q, n } = spot(-0.72 + 1.6 * seed(), (seed() * 2 - 1) * 0.95)
    for (let k = 0; k < 3; k++) {
      const b = seed() * 2 * PI
      p.tube(
        [q, plus(q, plus(times(n, 0.16), [0.05 * cos(b), 0.04, 0.05 * sin(b)])), plus(q, plus(times(n, 0.24), [0.17 * cos(b), 0.05, 0.17 * sin(b)]))],
        [0.022, 0.018, 0.001],
        [deep, leaf],
        0.5,
        [0, 0, 1],
        'satin',
        5,
        5,
      )
    }
  }
  // Mushrooms in clusters of different ages.
  for (const [x, a, size] of [
    [-0.62, 0.72, 1],
    [-0.5, 0.95, 0.62],
    [-0.74, 0.5, 0.55],
    [0.78, 0.78, 0.9],
    [0.62, 1.02, 0.58],
    [-0.45, -0.85, 0.95],
    [-0.62, -0.66, 0.6],
    [0.7, -0.8, 0.8],
    [0.95, 0.3, 0.55],
  ]) {
    const { p: q, n } = spot(x, a)
    const up = vec(n).add(new T.Vector3(0, 1.1, 0)).normalize().toArray() as V
    const top = plus(q, times(up, 0.27 * size))
    p.tube([plus(q, times(up, -0.05)), plus(q, times(up, 0.13 * size)), top], [0.062, 0.042, 0.052].map((r) => r * size), [pale, white], 1, [0, 0, 1], 'satin', 9)
    const tilt = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), vec(up))
    const dome = new T.SphereGeometry(1, 18, 9, 0, 2 * PI, 0, PI * 0.58).scale(0.185 * size, 0.15 * size, 0.185 * size)
    p.add(dome.applyQuaternion(tilt).translate(...plus(top, times(up, -0.035 * size))), [white, cap, cap, cap.clone().lerp(accent, 0.5)], 'gloss')
    for (let k = 0; k < 6; k++) {
      const b = k * 2.4,
        t = 0.3 + 0.13 * k
      const dot = new T.Vector3(sin(t) * cos(b) * 0.183, cos(t) * 0.15, sin(t) * sin(b) * 0.183).multiplyScalar(size).applyQuaternion(tilt)
      p.oval(plus(plus(top, times(up, -0.035 * size)), dot.toArray() as V), [0.024 * size, 0.024 * size, 0.024 * size], white, [0, 0, 0], 'satin', 5)
    }
  }
  // The tree: gnarled roots, a leaning trunk and a crown of leafy clouds.
  const base = spot(o[0], 0).p
  const Q = (x: number, y: number, z: number): V => plus(base, [x, y, z])
  const wood = [bark.clone().multiplyScalar(0.7), bark, pale]
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + 0.3
    const foot = find([o[0] + 0.3 * cos(a), h, 0], [0, 1, 0.75 * sin(a)]).p
    p.tube([Q(0, 0.24, 0), Q(0.13 * cos(a), 0.12, 0.13 * sin(a)), plus(foot, [0.1 * cos(a), 0.03, 0.06 * sin(a)])], [0.12, 0.075, 0.012], wood, 1, [0, 0, 1], 'satin', 8, 9)
  }
  p.tube([Q(0, -0.12, 0), Q(0.05, 0.24, 0.02), Q(-0.05, 0.52, -0.02), Q(0.04, 0.82, 0)], [0.21, 0.145, 0.115, 0.08], wood, 1, [0, 0, 1], 'satin', 12, 20)
  const clouds: [V, number][] = [
    [[0.03, 1.24, 0], 0.47],
    [[-0.5, 0.96, 0.14], 0.35],
    [[0.54, 1.0, -0.1], 0.37],
    [[0.02, 0.94, 0.5], 0.33],
    [[0.06, 0.96, -0.5], 0.33],
  ]
  for (const [i, [at, r]] of clouds.entries()) {
    const m = Q(...at)
    if (i) p.tube([Q(0, 0.46, 0), Q(at[0] * 0.5, 0.64, at[2] * 0.5), m], [0.075, 0.05, 0.03], wood, 1, [0, 0, 1], 'satin', 8, 10)
    p.oval(m, [r * 0.86, r * 0.62, r * 0.86], [deep, deep, moss], [0, 0, 0], 'satin', 12)
    const count = Math.round(108 * r)
    for (let k = 0; k < count; k++) {
      // Leaves spread evenly over the cloud and shingle downward.
      const y = 1 - (2 * (k + 0.5)) / count,
        w = Math.sqrt(1 - y * y),
        b = k * 2.39996
      const n: V = [w * cos(b), y, w * sin(b)]
      const from = plus(m, [n[0] * r * 0.72, n[1] * r * 0.52, n[2] * r * 0.72])
      const L = r * (0.52 + 0.24 * seed())
      const tint = 0.4 + 0.6 * smooth(y, -0.6, 0.6)
      p.blade(
        from,
        plus(from, [n[0] * L, n[1] * L * 0.6 - 0.16 * L + 0.1 * L * seed(), n[2] * L]),
        0.1,
        [moss, moss.clone().lerp(leaf, 0.7 * tint), leaf.clone().lerp(white, 0.22 * tint)],
        [n[0] * 0.35, 1, n[2] * 0.35],
        [n[0] * 0.03, 0.04, n[2] * 0.03],
        0.22,
      )
      if (k % 9 === 4 && y > -0.35) {
        const f = plus(m, [n[0] * r * 1.16, n[1] * r * 0.9 + 0.02, n[2] * r * 1.16])
        for (let j = 0; j < 5; j++) {
          const g = (j * 2 * PI) / 5
          const side = new T.Vector3(cos(g), sin(g), 0).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), vec(n)))
          p.oval(plus(f, times(side.toArray() as V, 0.034)), [0.03, 0.03, 0.03], accent.clone().lerp(white, 0.35), [0, 0, 0], 'satin', 5)
        }
        p.oval(plus(f, times(n, 0.018)), [0.021, 0.021, 0.021], c.gold, [0, 0, 0], 'gold', 5)
      }
    }
  }
}
