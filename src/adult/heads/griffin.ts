import type { Field } from '../../field.ts'
import type { V } from '../../mesh.ts'
import { add, cross, dim, mixC, step, thorn, unit, vane, type Hide, type Rgb } from '../../plating.ts'
import { circlet } from '../crowns.ts'
import { hex } from '../tones.ts'
import { PART, type Coating, type Head, type HeadPlan, type Kit } from '../types.ts'

const eye: V = [567.5, 443.5, 24.5]

// Griffin: a narrow raptor's face with a smooth hooked beak and plumed cheeks.
// Landmarks come from docs/references/adult-storm-turnaround.png.
function build(kit: Kit): Head {
  const { h, hj, hk, age, palette: P, rng, spikes } = kit
  // Mouth line, from the beak to a long, level smile under the eye.
  const lip = (x: number) => 494 - 5 * step(x, 526, 548) - 30 * step(x, 545, 604)

  function skull(f: Field) {
    const face = { part: PART.head, scale: 0.035, blend: 0.05, flow: [1, -0.2, 0] as V }
    f.cone(hj(645, 446, 0, 37), hj(612, 428, 0, 30), { ...face, blend: 0.1, squash: [[0, 0, 1], 1.08] })
    f.cone(hj(606, 425, 0, 25), hj(552, 455, 0, 11), { ...face, squash: [[0, 0, 1], 1.15] })
    // Beak: a deep upper bill over a narrow tip.
    f.cone(hj(548, 464, 0, 13), hj(524, 472, 0, 10.5), { ...face, blend: 0.05, squash: [[0, 0, 1], 1.12] })
    f.cone(hj(524, 472, 0, 10.5), hj(518, 486, 0, 6.5), { ...face, blend: 0.05, squash: [[0, 0, 1], 1.02] })
    f.cone(hj(518, 486, 0, 6.5), hj(517.5, 503, 0, 1.2), { ...face, blend: 0.04, squash: [[0, 0, 1], 0.85] })
    f.cone(hj(515, 466, 0, 4), hj(510, 457, 0, 0.8), { ...face, blend: 0.045, squash: [[0, 0, 1], 0.7] })
    for (const s of [1, -1]) {
      const z = (n: number) => n * s
      f.cone(hj(600, 440, z(13), 24), hj(546, 468, z(5), 11), { ...face, blend: 0.05 })
      f.cone(hj(604, 450, z(20), 18), hj(552, 474, z(8), 9), { ...face, blend: 0.05 })
      // Cheek and the raised corner of the mouth.
      f.cone(hj(606, 448, z(27), 15), hj(640, 456, z(28), 20), { ...face, blend: 0.07 })
      f.cone(hj(532, 486, z(6), 3.4), hj(562, 479, z(15), 3.6), { ...face, blend: 0.03 })
      f.cone(hj(562, 479, z(15), 3.6), hj(602, 458, z(32), 4.6), { ...face, blend: 0.03 })
      // Cheekbone, long and shallow.
      f.cone(hj(546, 460, z(13), 3), hj(576, 452, z(29), 4.6), { ...face, blend: 0.03 })
      f.cone(hj(576, 452, z(29), 4.6), hj(612, 440, z(37), 6), { ...face, blend: 0.035 })
      // Brow: a hooded, elegant line sweeping back.
      f.cone(hj(548, 448, z(12), 3), hj(572, 432, z(27), 4.4), { ...face, blend: 0.04 })
      f.cone(hj(572, 432, z(27), 4.4), hj(612, 419, z(36), 5), { ...face, blend: 0.05 })
      // Almond eye opening.
      f.cone(hj(554, 448, z(22), 3.4), hj(576, 439.5, z(35), 4.6), { ...face, blend: 0.013, cut: true })
      // Nostril slit at the root of the bill.
      f.cone(hj(516, 474, z(10), 2.1), hj(526, 469, z(12.5), 2.6), { ...face, blend: 0.012, cut: true })
      f.cone(hj(556, 474, z(23), 2.4), hj(588, 459, z(37), 2.6), { ...face, blend: 0.035, cut: true })
    }
    // Room for the lower bill.
    f.cone(hj(531, 503, 0, 8), hj(592, 482, 0, 19), { ...face, blend: 0.012, cut: true, squash: [[0, 0, 1], 1.7] })
  }
  function jaw(f: Field) {
    const face = { part: PART.head, scale: 0.035, blend: 0.045, flow: [1, 0, 0] as V }
    f.cone(hj(618, 470, 0, 19), hj(546, 492, 0, 7), { ...face, squash: [[0, 0, 1], 1.45] })
    f.cone(hj(546, 492, 0, 7), hj(526, 493, 0, 4.4), { ...face, squash: [[0, 0, 1], 1.1] })
    for (const s of [1, -1]) {
      f.cone(hj(618, 462, 27 * s, 15), hj(566, 485, 14 * s, 7.4), face)
      f.cone(hj(566, 485, 14 * s, 7.4), hj(532, 495, 4 * s, 3.6), face)
      f.cone(hj(600, 463, 32 * s, 3.8), hj(564, 482, 16 * s, 3.2), { ...face, blend: 0.025 })
    }
    f.cone(hj(606, 455, 0, 17), hj(538, 486, 0, 4), { ...face, blend: 0.012, cut: true, squash: [[0, 0, 1], 1.6] })
  }

  const inside = hex('5a2a35')
  // A pale yellow bill darkens with age.
  const bill = mixC(mixC(P.horn, hex('8a4a2c'), 0.7), hex('e0a24c'), 0.85 * kit.youth)
  const beak = (q: V) => 1 - step(q[0] + 0.55 * Math.abs(q[2]) - 0.25 * (q[1] - 470), 527, 547)
  const horny = (q: V, open: number): Rgb => {
    // Ridge and tip wear pale, the sides stay warm.
    const wear = step(-q[0], -524, -508)
    return dim(mixC(mixC(bill, hex('b87646'), 0.4 * wear), dim(bill, 0.5), 0.6 * step(q[1], 492, 506)), 0.6 + 0.4 * open)
  }
  const nostril = (q: V) => Math.hypot((q[0] - 520) * 0.55, q[1] - 471.5 + (q[0] - 520) * 0.4, Math.abs(q[2]) - 9.5)
  const palate = (n: V, q: V) =>
    n[1] < -0.3 && q[0] > 528 && q[0] < 610 && q[1] > lip(q[0]) - 6 && Math.abs(q[2]) < 34 - 0.4 * (606 - q[0])
  const paint: Coating['paint'] = (p, n, s, q, open) => {
    const lit = step(open, 0.4, 0.96)
    let top = mixC(mixC(P.deep, P.skin, 0.2 + 0.8 * lit), P.warm, lit * (0.35 + 0.35 * step(-q[0], -590, -545)))
    top = mixC(top, P.deep, 0.3 * step(-q[1], -430, -400))
    // A pale stripe down the bridge and dusk around the eye.
    top = mixC(top, P.belly, 0.4 * lit * (1 - step(Math.abs(q[2]), 3, 12)) * step(-q[1], -470, -440))
    const eye = Math.hypot((q[0] - 566) * 0.55, q[1] - 444 + (q[0] - 566) * 0.36) + (Math.abs(q[2]) < 14 ? 9 : 0)
    top = mixC(top, dim(P.deep, 0.6), 0.8 * (1 - step(eye, 4, 11)))
    top = mixC(top, horny(q, open), step(beak(q), 0.02, 0.6))
    return { top, groove: dim(P.deep, 0.6), edge: mixC(top, P.tip, 0.3) }
  }
  const base: Head['base'] = (p, n, s, q) => {
    if (nostril(q) < 2.6) return hex('140a0c')
    if (palate(n, q)) return dim(inside, 0.5)
    if (beak(q) > 0.55) return horny(q, 1)
  }
  const jawCoat: Coating = {
    size: () => 0,
    paint: (p, n, s, q, open) => {
      const lit = step(open, 0.35, 0.95)
      const top = mixC(mixC(P.deep, P.skin, 0.2 + 0.8 * lit), P.warm, 0.5 * lit)
      return { top: mixC(top, horny(q, open), 1 - step(q[0], 532, 562)), groove: P.deep }
    },
    base: (p, n, s, q) =>
      n[1] > 0.2 && q[1] < lip(q[0]) + 10 && Math.abs(q[2]) < 30 - 0.36 * (606 - q[0]) ? inside : undefined,
  }

  const plume = (t: number, x: number): Rgb =>
    dim(mixC(mixC(P.deep, P.skin, 0.75), mixC(P.warm, P.tip, 0.35), step(t, 0.1, 1)), 0.94 + 0.12 * x)
  function ornaments(out: Hide, f: Field) {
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
    for (const s of [1, -1])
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
    thorn(
      out,
      [h(612, 466), h(584, 477), h(556, 487), h(540, 490)],
      [8, 7.5, 5, 1].map((r) => r * hk),
      () => hex('8d4753'),
      { finish: 'slick', flat: 1.4, axis: [0, 0, 1], sides: 9, steps: 9 },
    )
  }
  const seat: Head['seat'] = { horn: [606, 412, 27], ear: [622, 424, 34], brow: [574, 412, 0], back: [636, 409, 0], u: 1.35 }
  // Bronze crescents that nearly close over the crest.
  function scimitar(out: Hide, f: Field) {
    circlet(out, f, kit, seat, 1)
    const horns = kit.crown
    const bronze = (t: number, a: number): Rgb =>
      dim(mixC(dim(P.horn, 0.5), mixC(P.horn, hex('d9a45c'), 0.45), (0.5 + 0.5 * Math.cos(a + 0.8)) ** 1.3), 0.95 - 0.35 * step(t, 0.6, 1))
    for (const s of [1, -1]) {
      const H = (x: number, y: number, z: number) =>
        h(602 + (x - 602) * horns, 415 + (y - 415) * horns + 14 * kit.youth, s * (28 + (z - 28) * horns))
      const hr = hk * (0.55 + 0.45 * horns)
      thorn(
        out,
        [h(578, 434, 6 * s), H(600, 413, 27), H(624, 390, 46), H(662, 366, 67), H(694, 334, 82), H(708, 296, 85), H(700, 254, 72), H(676, 221, 50)],
        [6, 12, 13.6, 12.8, 10.6, 7.8, 4.2, 0.3].map((r) => r * hr),
        bronze,
        { sides: kit.preview ? 9 : 16, steps: kit.preview ? 20 : 64, rings: 15, ringDepth: 0.1, keel: 0.2, anchor: h(600, 420, 22 * s) },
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
