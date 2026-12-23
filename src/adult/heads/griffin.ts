import type { Field } from '../../field.ts'
import type { V } from '../../mesh.ts'
import { knob } from '../../dna.ts'
import { add, cross, dim, mixC, mixV, step, thorn, unit, vane, type Hide, type Rgb } from '../../plating.ts'
import { mandible } from '../beak.ts'
import { gilding, plumed, tresses } from '../chick.ts'
import { circlet } from '../crowns.ts'
import { plumes } from '../pelt.ts'
import { hex } from '../tones.ts'
import { PART, type Coating, type Head, type HeadPlan, type Kit } from '../types.ts'

const eye: V = [567.5, 443.5, 24.5]

// The hooked bill. A chick's is gold, short and deep. It lengthens, hooks and turns
// to bronze with age, but it is always there. A `flesh` color replaces both.
export function hooked(out: Hide, kit: Kit, face: Field, inner: V, unit: number, lower: boolean, flesh?: Rgb) {
  const { youth, preview, palette: P } = kit
  const gold = mixC(hex('eda63a'), hex('f2b02a'), kit.cub),
    bronze = mixC(P.horn, hex('b8752c'), 0.72)
  const horn = flesh ?? mixC(bronze, gold, 0.95 * youth ** 0.7)
  const tone = {
    horn,
    pale: mixC(horn, hex('f6dba0'), 0.5),
    dark: flesh ? dim(flesh, 0.45) : mixC(dim(horn, 0.35), hex('24140f'), 0.5),
  }
  const hook = 1 - 0.45 * youth,
    // Under velvet the bill runs on from the bridge of the nose.
    soft = kit.plan.cub?.plumes ? kit.cub : 0
  // Plant the root behind the skin, wherever this face ends.
  // A chick's is a small one.
  const front = face.cast(mixV(inner, kit.face(-0.3, -0.24), kit.cub), [-1, 0, 0])
  const g = unit * (0.86 + 0.1 * youth) * (1 - kit.cub) + (kit.plan.cub?.plumes ? 0.0118 : 0.0097) * kit.hs * kit.cub,
    long = (1 - 0.22 * youth) * (1 + 0.8 * (knob(kit.d, 'muzzle') / 100 - 1))
  const place = (x: number, y: number, z: number): V => [
    front[0] + (x + 7) * g * (x < 0 ? long : 1),
    front[1] - y * g * (1 - 0.12 * soft),
    z * g,
  ]
  if (lower)
    mandible(
      out,
      {
        ridge: [[26, 22], [0, 32], [-14, 30.5], [-24, 26], [-30, 21.5]],
        edge: [[26, 12], [0, 18.5], [-14, 20.5], [-24, 21], [-30, 21]],
        wide: [9, 13.4, 11, 6.6, 0.2],
        lower,
      },
      place,
      tone,
      { preview, anchor: front },
    )
  else
    mandible(
      out,
      {
        ridge: [[22, -15 + 6 * soft], [0, -16 + 4 * soft], [-18, -11], [-33, 0], [-41, 15], [-40, 25 + 9 * hook]],
        edge: [[22, 12], [0, 18.5], [-14, 20.5], [-26, 20], [-34, 22], [-39.5, 25 + 9 * hook]],
        wide: [12, 15.6, 13.6, 9.6, 5, 0.1],
      },
      place,
      tone,
      { preview, anchor: front, nostril: [-9, -1 - soft, 4], flare: 1 + 0.55 * soft },
    )
}

// Griffin: a narrow raptor's face with a smooth hooked beak and plumed cheeks.
// Landmarks come from docs/references/adult-storm-turnaround.png.
function build(kit: Kit): Head {
  const { h, hj, hk, age, palette: P, rng, spikes } = kit
  // The corner of the mouth, a short gape behind the bill.
  const lip = (x: number) => 487 - 16 * step(x, 546, 584)
  let face: Field

  function skull(f: Field) {
    face = f
    const mass = { part: PART.head, scale: 0.035, blend: 0.05, flow: [1, -0.2, 0] as V }
    f.cone(hj(645, 446, 0, 37), hj(612, 428, 0, 30), { ...mass, blend: 0.1, squash: [[0, 0, 1], 1.08] })
    f.cone(hj(606, 425, 0, 25), hj(560, 453, 0, 13), { ...mass, squash: [[0, 0, 1], 1.15] })
    // A blunt face for the bill to grow from.
    f.cone(hj(576, 462, 0, 19), hj(557, 468, 0, 17), { ...mass, blend: 0.06 })
    for (const s of [1, -1]) {
      const z = (n: number) => n * s
      f.cone(hj(600, 440, z(13), 24), hj(562, 466, z(4), 13), { ...mass, blend: 0.06 })
      f.cone(hj(606, 452, z(20), 19), hj(564, 473, z(6), 12), { ...mass, blend: 0.06 })
      // Cheek and jowl. The hinge of the lower bill hides inside.
      f.cone(hj(606, 448, z(27), 15), hj(640, 456, z(28), 20), { ...mass, blend: 0.07 })
      f.cone(hj(592, 468, z(15), 13), hj(636, 470, z(22), 19), { ...mass, blend: 0.07 })
      // Cheekbone, long and shallow.
      f.cone(hj(552, 460, z(14), 3), hj(576, 452, z(29), 4.6), { ...mass, blend: 0.03 })
      f.cone(hj(576, 452, z(29), 4.6), hj(612, 440, z(37), 6), { ...mass, blend: 0.035 })
      // Brow: a hooded, elegant line sweeping back.
      f.cone(hj(550, 447, z(13), 3), hj(572, 432, z(27), 4.4), { ...mass, blend: 0.04 })
      f.cone(hj(572, 432, z(27), 4.4), hj(612, 419, z(36), 5), { ...mass, blend: 0.05 })
      // Almond eye opening.
      f.cone(hj(554, 448, z(22), 3.4), hj(576, 439.5, z(35), 4.6), { ...mass, blend: 0.013, cut: true })
      // Soft fold running back from the gape.
      f.cone(hj(560, 486, z(17), 1.6), hj(588, 472, z(33), 2.2), { ...mass, blend: 0.03, cut: true })
    }
  }
  function jaw(f: Field) {
    const mass = { part: PART.head, scale: 0.035, blend: 0.045, flow: [1, 0, 0] as V }
    f.cone(hj(612, 470, 0, 17), hj(566, 486, 0, 11), { ...mass, squash: [[0, 0, 1], 1.35] })
    for (const s of [1, -1]) f.cone(hj(606, 466, 18 * s, 13), hj(568, 485, 7 * s, 9), mass)
  }

  const bill = (out: Hide, lower: boolean) => hooked(out, kit, face, h(590, 466), hk, lower)

  const paint: Coating['paint'] = (p, n, s, q, open) => {
    const lit = step(open, 0.4, 0.96)
    let top = mixC(mixC(P.deep, P.skin, 0.2 + 0.8 * lit), P.warm, lit * (0.35 + 0.35 * step(-q[0], -590, -545)))
    top = mixC(top, P.deep, 0.3 * step(-q[1], -430, -400))
    // A pale stripe down the bridge and dusk around the eye.
    top = mixC(top, P.belly, 0.4 * lit * (1 - step(Math.abs(q[2]), 3, 12)) * step(-q[1], -470, -440))
    // Pale cheeks under the bill, like the bib they run into.
    top = mixC(top, P.belly, 0.5 * lit * step(q[1], lip(q[0]) - 8, lip(q[0]) + 10))
    const eye = Math.hypot((q[0] - 566) * 0.55, q[1] - 444 + (q[0] - 566) * 0.36) + (Math.abs(q[2]) < 14 ? 9 : 0)
    top = mixC(top, dim(P.deep, 0.6), 0.8 * (1 - step(eye, 4, 11)))
    return { top, groove: dim(P.deep, 0.6), edge: mixC(top, P.tip, 0.3) }
  }
  const base: Head['base'] = () => undefined
  const jawCoat: Coating = {
    size: () => 0,
    paint: (p, n, s, q, open) => {
      const lit = step(open, 0.35, 0.95)
      const top = mixC(mixC(P.deep, P.skin, 0.2 + 0.8 * lit), P.warm, 0.5 * lit)
      return { top: mixC(top, P.belly, 0.5 * lit), groove: P.deep }
    },
  }

  const plume = (t: number, x: number): Rgb =>
    dim(mixC(mixC(P.deep, P.skin, 0.75), mixC(P.warm, P.tip, 0.35), step(t, 0.1, 1)), 0.94 + 0.12 * x)
  // Long feathers that sweep back from the cheeks and the crown of a chick.
  function sweep(out: Hide, f: Field) {
    const { cub, hs, face } = kit
    const many = plumes(kit),
      spare = rng
    const one = (x: number, y: number, z: number, dir: V, len: number, tone: number, s: number, wide = 0.15) => {
      const o = f.settle(face(x, y, z)),
        n = f.normal(...o),
        way = unit(dir),
        L = len * hs * cub * (0.92 + 0.16 * spare())
      const tip = many(tone),
        root = mixC(P.deep, tip, 0.45)
      vane(out, add(o, n, -0.03 * hs), way, add(cross(n, way), n, 0.5 * s), L, L * wide, (t, x) => dim(mixC(root, tip, step(t, 0.05, 0.6)), 0.92 + 0.14 * x), {
        seed: Math.floor(spare() * 16),
        rows: kit.preview ? 5 : 9,
        point: 0.55,
        curl: [0.02, 0.1, 0],
        camber: 0.3,
        anchor: o,
      })
    }
    for (const s of [1, -1]) {
      const rows: [x: number, y: number, z: number, dx: number, dy: number, dz: number, len: number, tone: number][] = [
        [0.12, 0.6, 0.62, 0.9, 0.52, 0.32, 0.8, 0.8],
        [0.2, 0.44, 0.76, 0.95, 0.36, 0.42, 0.88, 0.95],
        [0.24, 0.28, 0.84, 1, 0.2, 0.48, 0.84, 0.78],
        [0.24, 0.12, 0.87, 1, 0.05, 0.5, 0.78, 0.94],
        [0.22, -0.04, 0.88, 1, -0.1, 0.5, 0.74, 0.7],
        [0.18, -0.2, 0.86, 0.96, -0.24, 0.5, 0.68, 0.93],
        [0.1, -0.35, 0.8, 0.9, -0.38, 0.46, 0.72, 0.6],
        [0.0, -0.48, 0.7, 0.8, -0.5, 0.42, 0.56, 0.9],
        [0.02, 0.42, 0.8, 0.95, 0.4, 0.4, 0.62, 0.4],
        [0.06, 0.2, 0.9, 1, 0.14, 0.45, 0.66, 0.5],
        [0.05, 0.0, 0.92, 1, -0.04, 0.45, 0.6, 0.9],
        [0.0, -0.18, 0.9, 0.95, -0.24, 0.42, 0.52, 0.45],
        [-0.08, -0.34, 0.84, 0.88, -0.4, 0.4, 0.44, 0.75],
      ]
      for (const [x, y, z, dx, dy, dz, len, tone] of rows) one(x, y, s * z, [dx, dy, dz * s], len, tone, s, 0.13)
    }
    // And a loose crest behind the brow.
    for (let i = 0; i < 13; i++) {
      const z = ((i % 5) - 2) * 0.13,
        x = 0.12 + 0.13 * Math.floor(i / 5)
      one(x, 0.8, z, [0.72 + 0.4 * x, 0.72 - 0.5 * x, 0.5 * z], 0.66 - 0.14 * Math.abs(i % 5 - 2), i % 3 ? 0.25 + 0.5 * spare() : 0.93, z < 0 ? -1 : 1, 0.15)
    }
  }
  function ornaments(out: Hide, f: Field) {
    bill(out, false)
    if (plumed(kit)) tresses(out, f, kit)
    else if (kit.cub) sweep(out, f)
    if (kit.cub === 1) return
    const quill = (p: V, dir: V, len: number, w: number, bend: V = [0, 0.1, 0], turn = 0) => {
      const o = f.settle(p),
        n = f.normal(...o)
      const L = len * hk * spikes * (0.92 + 0.16 * rng())
      vane(out, add(o, n, -1.5 * hk), dir, add(cross(n, unit(dir)), n, turn), L, Math.min(w * hk, L * 0.2), plume, {
        seed: Math.floor(rng() * 16),
        rows: 8,
        point: 0.75,
        curl: bend,
        camber: 0.3,
        anchor: o,
      })
    }
    for (const s of [1, -1]) {
      // Long ear plumes above layered cheek feathers.
      for (const [x, y, z, dx, dy, dz, len, w] of [
        [612, 428, 37, 0.92, 0.42, 0.42, 92, 8.5],
        [618, 436, 38, 0.97, 0.22, 0.42, 76, 8],
        [620, 446, 39, 1, 0.02, 0.4, 62, 7],
        [614, 440, 40, 0.96, 0.12, 0.5, 44, 6],
        [606, 452, 38, 0.95, -0.12, 0.44, 36, 5.4],
        [618, 456, 38, 0.92, -0.22, 0.42, 46, 6],
        [604, 462, 35, 0.88, -0.32, 0.4, 28, 4.6],
        [618, 468, 36, 0.8, -0.45, 0.4, 36, 5.4],
        [596, 446, 37, 0.96, 0.1, 0.45, 24, 4.4],
      ])
        quill(h(x, y, z * s), [dx, dy, dz * s], len * 1.12, w * 1.25)
      // Short feathers over the brow and temple.
      for (let i = 0; i < 9; i++) {
        const t = i / 8
        quill(
          h(566 + 52 * t, 434 - 22 * t, (24 + 12 * t) * s),
          [0.86, 0.4, 0.25 * s],
          8 + 11 * t,
          2.6 + 1.6 * t,
          [0, 0.05, 0],
        )
      }
    }
    // A cowl of overlapping feathers covers the back of the skull.
    const rows = kit.preview ? 5 : 8,
      across = kit.preview ? 9 : 15
    for (let r = rows - 1; r >= 0; r--)
      for (let i = 0; i < across; i++) {
        const t = r / (rows - 1),
          a = ((i + 0.5 * (r % 2)) / (across - 1) - 0.5) * 3.3
        const ray = unit([0.35 + 0.5 * t, Math.cos(a), Math.sin(a)])
        const o = f.cast(h(606 + 34 * t, 440 + 6 * t, 0), ray),
          n = f.normal(...o)
        const dir = unit(add(unit([0.75, -0.25 - 0.55 * t, 0.12 * Math.sin(a)]), n, 0.32))
        const L = (17 + 13 * t) * hk * (0.9 + 0.2 * rng()) * (0.7 + 0.3 * kit.age)
        vane(out, add(o, n, -hk), dir, cross(n, dir), L, L * 0.27, plume, {
          seed: (i * 5 + r) % 16,
          rows: 6,
          point: 0.45,
          camber: 0.35,
          curl: [0, -0.06, 0],
          anchor: o,
        })
      }
    // Tall crest behind the brow.
    for (const [z, len, back] of [
      [0, 92, 0],
      [9, 66, 6],
      [-9, 66, 6],
      [17, 48, 10],
      [-17, 48, 10],
      [5, 60, 18],
      [-5, 60, 18],
      [12, 44, 24],
      [-12, 44, 24],
    ])
      quill(h(596 + back, 412, z), [0.52 + 0.012 * back, 0.86, 0.022 * z], len, 9.5, [0.04, 0.03, 0], z ? 0.9 * Math.sign(z) : 0.7)
    for (let i = 0; i < 26; i++) {
      const t = rng(),
        z = (rng() * 2 - 1) * 26
      quill(h(586 + 46 * t, 416 - 6 * t, z), [0.9, 0.36, 0.012 * z], 9 + 12 * t, 3.4, [0, 0.03, 0])
    }
  }
  function jawOrnaments(out: Hide, f: Field) {
    // The beard of a chick is its down.
    for (const s of kit.cub ? [] : [1, -1])
      for (let i = 0; i < 8; i++) {
        const t = i / 7
        const o = f.settle(h(566 + 52 * t, 494 - 12 * t, (11 + 17 * t) * s)),
          n = f.normal(...o)
        const L = (7 + 15 * t) * hk * spikes
        vane(out, add(o, n, -hk), [0.92, -0.32, 0.25 * s], cross(n, [1, 0, 0]), L, L * 0.2, plume, {
          seed: i,
          rows: 5,
          point: 0.75,
          anchor: o,
        })
      }
    bill(out, true)
  }
  const seat: Head['seat'] = { horn: [606, 412, 27], ear: [622, 424, 34], brow: [574, 412, 0], back: [636, 409, 0], u: 1.35 }
  // Bronze crescents that nearly close over the crest.
  function scimitar(out: Hide, f: Field) {
    circlet(out, f, kit, seat, 1)
    const horns = kit.crown,
      gilt = kit.cub === 1 ? out.gilded() : out
    if (plumed(kit)) {
      const grown = ([[578, 434, 6], [600, 413, 27], [624, 390, 46], [662, 366, 67], [694, 334, 82], [708, 296, 85], [700, 254, 72], [676, 221, 50]] as V[]).map(([x, y, z]) => h(602 + (x - 602) * horns, 415 + (y - 415) * horns + 14 * kit.youth, 28 + (z - 28) * horns))
      return gilding(out, kit, grown, [6, 12, 13.6, 12.8, 10.6, 7.8, 4.2, 0.3].map((r) => r * hk * (0.55 + 0.45 * horns)))
    }
    const bronze = (t: number, a: number): Rgb =>
      dim(mixC(dim(P.horn, 0.5), mixC(P.horn, hex('d9a45c'), 0.45), (0.5 + 0.5 * Math.cos(a + 0.8)) ** 1.3), 0.95 - 0.35 * step(t, 0.6, 1))
    for (const s of [1, -1]) {
      const H = (x: number, y: number, z: number) =>
        h(602 + (x - 602) * horns, 415 + (y - 415) * horns + 14 * kit.youth, s * (28 + (z - 28) * horns))
      const hr = hk * (0.55 + 0.45 * horns) * (1 - 0.35 * kit.cub)
      // A chick's are golden and sweep back in a long curve before they rise.
      const big = 0.35 + (0.65 * kit.d.horns) / kit.plan.horns
      const young = [[-0.2, 0.5, 0.32], [-0.03, 0.75, 0.52], [0.18, 0.84, 0.64], [0.4, 0.94, 0.74], [0.6, 1.08, 0.82], [0.75, 1.27, 0.87], [0.83, 1.5, 0.9], [0.84, 1.78, 0.92]].map(([x, y, z]) =>
        kit.face(-0.2 + (x + 0.2) * big, 0.5 + (y - 0.5) * big, s * (0.32 + (z - 0.32) * big)))
      if (kit.cub === 1)
        for (let i = 0; i < 5; i++) {
          // Small barbs along the top.
          const o = mixV(young[2 + i], young[Math.min(7, 3 + i)], 0.3),
            r = 0.05 * kit.hs * kit.cub * (1 - 0.13 * i)
          thorn(gilt, [add(o, [0, 0.4 * r, 0]), add(o, [0.4 * r, 2.4 * r, 0]), add(o, [2 * r, 4.4 * r, 0.6 * r * s])], [r, 0.7 * r, 0], (t) => mixC(hex('b0701e'), hex('ffd88a'), t), { steps: 6, sides: 6, anchor: kit.face(-0.1, 0.5, 0.35 * s) })
        }
      thorn(
        gilt,
        [h(578, 434, 6 * s), H(600, 413, 27), H(624, 390, 46), H(662, 366, 67), H(694, 334, 82), H(708, 296, 85), H(700, 254, 72), H(676, 221, 50)].map((p, i) => (kit.cub ? mixV(p, young[i], kit.cub) : p)),
        [6, 12, 13.6, 12.8, 10.6, 7.8, 4.2, 0.3].map((r, i) => r * hr + (0.165 * kit.hs * (0.4 + 0.6 * big) * (1 - (i / 7) ** 1.15) + 0.004 - r * hr) * kit.cub),
        (t, a) => mixC(bronze(t, a), dim(mixC(hex('8a5216'), hex('ffd070'), 0.3 + 0.5 * Math.abs(Math.cos(1.5 * a + 9 * t)) + 0.2 * t), 0.86 + 0.2 * Math.sin(5 * a + 40 * t)), kit.cub),
        { sides: kit.preview ? 9 : 16, steps: kit.preview ? 20 : 64, rings: 15, ringDepth: 0.1, keel: 0.2, anchor: kit.cub ? kit.face(-0.1, 0.5, 0.35 * s) : h(600, 420, 22 * s) },
      )
    }
  }
  return {
    skull,
    jaw,
    hinge: [612, 458],
    bite: 0.14,
    shut: 0,
    eye: { at: eye, r: 8.8, tilt: 0.36, open: [0.5, 0.58], glow: 2, age: 0.9 + 0.1 * age },
    paint,
    base,
    jawCoat,
    ornaments,
    jawOrnaments,
    seat,
    scimitar,
    rooted: !!kit.cub,
  }
}

export const griffin: HeadPlan = {
  k: 0.0075,
  nape: [650, 466],
  girth: 0.29,
  eye,
  box: [490, 735, 370, 560, 62],
  portrait: [602, 408, 118],
  build,
}
