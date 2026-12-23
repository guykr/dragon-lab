import type { Field } from '../../field.ts'
import type { V } from '../../mesh.ts'
import { add, cross, dim, mixC, step, thorn, unit, vane, type Hide, type Rgb } from '../../plating.ts'
import { hex } from '../tones.ts'
import { milk } from '../youth.ts'
import { PART, type Coating, type Head, type HeadPlan, type Kit } from '../types.ts'

const eye: V = [570.5, 388, 24.5]

// Eastern: a river dragon's long face, with a proud nose, flaming brows,
// trailing whiskers and a beard. Drawn at 100 pixels to the unit.
function build(kit: Kit): Head {
  const { h, hj, hk, d, age, palette: P, rng, spikes, youth } = kit
  const fire = d.element === 1
  const lip = (x: number) => 428 - 5 * Math.sin((x - 500) * 0.075) - 14 * step(x, 545, 612)

  function skull(f: Field) {
    const face = { part: PART.head, scale: 0.035, blend: 0.05, flow: [1, -0.1, 0] as V }
    f.cone(hj(632, 392, 0, 29), hj(596, 380, 0, 25), { ...face, blend: 0.1, squash: [[0, 0, 1], 1.18] })
    // Forehead drops to a dished bridge and lifts again into the nose.
    f.cone(hj(592, 378, 0, 20), hj(560, 394, 0, 13), { ...face, squash: [[0, 0, 1], 1.3] })
    f.cone(hj(560, 396, 0, 13), hj(520, 402, 0, 10.5), { ...face, squash: [[0, 0, 1], 1.35] })
    f.ball(hj(511, 398, 0, 10.5), { ...face, blend: 0.05, squash: [[0, 0, 1], 1.25] })
    for (const s of [1, -1]) {
      const z = (n: number) => n * s
      f.cone(hj(592, 398, z(16), 19), hj(522, 412, z(9), 11), { ...face, blend: 0.05 })
      // Flared nostril wings.
      f.ball(hj(511, 401, z(11), 8), { ...face, blend: 0.03 })
      f.cone(hj(515, 395, z(13), 3.4), hj(528, 397, z(17), 2.6), { ...face, blend: 0.025 })
      f.cone(hj(501, 403, z(10), 2.4), hj(512, 400, z(19), 3.2), { ...face, blend: 0.012, cut: true })
      // Heavy, wavy upper lip.
      f.cone(hj(505, 416, z(6), 6), hj(534, 418, z(17), 6.4), { ...face, blend: 0.035 })
      f.cone(hj(534, 418, z(17), 6.4), hj(566, 415, z(23), 5.6), { ...face, blend: 0.035 })
      f.cone(hj(566, 415, z(23), 5.6), hj(604, 407, z(33), 6.6), { ...face, blend: 0.035 })
      // Round cheek and cheekbone.
      f.cone(hj(602, 398, z(30), 14), hj(628, 402, z(31), 18), { ...face, blend: 0.06 })
      f.cone(hj(546, 402, z(17), 3.6), hj(576, 398, z(31), 6), { ...face, blend: 0.025 })
      f.cone(hj(576, 398, z(31), 6), hj(608, 388, z(39), 7), { ...face, blend: 0.035 })
      // Bulging brow over a deep-set eye.
      f.cone(hj(556, 385, z(12), 6), hj(576, 371, z(26), 9), { ...face, blend: 0.035 })
      f.cone(hj(576, 371, z(26), 9), hj(604, 366, z(35), 7), { ...face, blend: 0.04 })
      f.cone(hj(560, 391, z(23), 4), hj(582, 384.5, z(36), 5), { ...face, blend: 0.013, cut: true })
      // Folds along the muzzle.
      f.cone(hj(528, 406, z(19), 2), hj(552, 408, z(25), 2.2), { ...face, blend: 0.03, cut: true })
      f.cone(hj(572, 406, z(34), 2.2), hj(596, 402, z(43), 2.6), { ...face, blend: 0.03, cut: true })
    }
    // A cub's lip is whole below the nose.
    if (youth) f.cone(hj(514, 409, 0, 13 * youth), hj(548, 412, 0, 15 * youth), { ...face, squash: [[0, 0, 1], 1.3] })
    // Ridges wrinkling the bridge.
    for (const x of [532, 543, 554]) f.cone(hj(x, 390 - (x - 532) * 0.12, -7, 2), hj(x, 390 - (x - 532) * 0.12, 7, 2), { ...face, blend: 0.03 })
    f.cone(hj(503, 440, 0, 13), hj(586, 432, 0, 19), { ...face, blend: 0.014, cut: true, squash: [[0, 0, 1], 1.6] })
  }
  function jaw(f: Field) {
    const face = { part: PART.head, scale: 0.035, blend: 0.045, flow: [1, 0.2, 0] as V }
    f.cone(hj(618, 423, 0, 16), hj(528, 446, 0, 7), { ...face, squash: [[0, 0, 1], 1.55] })
    f.ball(hj(520, 445, 0, 8), { ...face, squash: [[0, 0, 1], 1.35] })
    for (const s of [1, -1]) {
      f.cone(hj(620, 414, 31 * s, 14), hj(566, 432, 20 * s, 8.4), face)
      f.cone(hj(566, 432, 20 * s, 8.4), hj(522, 443, 9 * s, 6), face)
      f.cone(hj(604, 413, 34 * s, 4.6), hj(560, 426, 21 * s, 4), { ...face, blend: 0.025 })
      f.cone(hj(560, 426, 21 * s, 4), hj(516, 439, 8 * s, 3.8), { ...face, blend: 0.025 })
    }
    f.cone(hj(612, 403, 0, 17), hj(524, 432, 0, 6.5), { ...face, blend: 0.014, cut: true, squash: [[0, 0, 1], 1.65] })
  }

  const inside: Rgb = hex('6a2530')
  const gullet = (q: V): Rgb =>
    fire ? mixC(inside, [1.5, 0.5, 0.09], step(q[0], 530, 596) * age) : dim(inside, 1 - 0.55 * step(q[0], 530, 600))
  const nostril = (q: V) => Math.hypot((q[0] - 507) * 0.75, q[1] - 401, Math.abs(q[2]) - 15.5)
  const palate = (n: V, q: V) =>
    n[1] < -0.3 && q[0] > 507 && q[0] < 612 && q[1] > lip(q[0]) - 10 && Math.abs(q[2]) < 34 - 0.3 * (606 - q[0])
  const paint: Coating['paint'] = (p, n, s, q, open) => {
    const lit = step(open, 0.4, 0.96)
    let top = mixC(mixC(P.deep, P.skin, 0.2 + 0.8 * lit), P.warm, lit * (0.25 + 0.4 * step(-q[0], -570, -515)))
    // Pale lips and a dark, noble crown.
    top = mixC(top, P.belly, 0.55 * lit * step(q[1], lip(q[0]) - 15, lip(q[0]) + 2))
    top = mixC(top, P.deep, 0.4 * step(-q[1], -384, -356))
    const eye = Math.hypot((q[0] - 571) * 0.55, q[1] - 388 + (q[0] - 571) * 0.28) + (Math.abs(q[2]) < 14 ? 9 : 0)
    top = mixC(top, dim(P.deep, 0.65), 0.75 * (1 - step(eye, 5, 11)))
    return { top, groove: dim(P.deep, 0.6), edge: mixC(top, P.tip, 0.35) }
  }
  const base: Head['base'] = (p, n, s, q) => {
    if (nostril(q) < 3.6) return dim(P.deep, 0.22)
    if (palate(n, q) && (kit.youth < 0.3 || q[0] < 572)) return gullet(q)
  }
  const jawCoat: Coating = {
    size: () => 0,
    paint: (p, n, s, q, open) => {
      const lit = step(open, 0.35, 0.95)
      const top = mixC(mixC(P.deep, P.skin, 0.2 + 0.8 * lit), P.warm, 0.5 * lit)
      return { top: mixC(top, P.belly, 0.45 * lit), groove: P.deep }
    },
    base: (p, n, s, q) =>
      n[1] > 0.2 && q[1] < lip(q[0]) + 16 && Math.abs(q[2]) < 32 - 0.3 * (606 - q[0]) ? gullet(q) : undefined,
  }
  const ivory = (t: number): Rgb => mixC(hex('b59a6a'), hex('f3ead2'), step(t, 0, 0.45))
  const mane = mixC(P.tip, P.glow, 0.25)
  const lock = (t: number, x: number): Rgb => dim(mixC(mixC(P.deep, mane, 0.35), mane, step(t, 0.05, 0.75)), 0.94 + 0.12 * x)

  function hair(out: Hide, f: Field, p: V, dir: V, len: number, w: number, curl: V) {
    const o = f.settle(p),
      n = f.normal(...o)
    const L = len * hk * (0.5 + 0.5 * spikes) * (0.85 + 0.3 * rng())
    vane(out, add(o, n, -1.5 * hk), add(unit(dir), n, 0.12), cross(n, unit(dir)), L, w * hk, lock, {
      kind: 2,
      seed: Math.floor(rng() * 16),
      rows: 9,
      point: 0.9,
      curl,
      camber: 0.3,
      wave: 0.35,
      anchor: o,
    })
  }
  function teeth(out: Hide, s: number, lower: boolean) {
    if (age < 0.45) return
    const n = 11
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1)
      const fang = lower ? i === 1 : i === 1 || i === 3
      const x = (lower ? 519 : 508) + 66 * t
      const L = (fang ? (lower ? 11 : 13) : 5 + Math.sin(i * 2.4)) * (1 - 0.3 * t) * hk * milk(age)
      const o = h(x, lip(x) + (lower ? 9 : -4), s * ((lower ? 6 : 7) + 16 * t ** 0.7))
      const dir: V = [lower ? -0.1 : 0.06, lower ? 1 : -1, 0.08 * s]
      thorn(
        out,
        [add(o, unit(dir), -2.5 * hk), add(o, dir, L * 0.5), add(add(o, dir, L), [1, 0, 0], 0.16 * L)],
        [(fang ? 2.5 : 1.9) * hk, (fang ? 1.9 : 1.4) * hk, 0],
        ivory,
        { steps: 5, sides: 6 },
      )
    }
  }
  function ornaments(out: Hide, f: Field) {
    for (const s of [1, -1]) {
      teeth(out, s, false)
      // Whiskers float back from the nose in one long wave.
      const W = (0.45 + 0.55 * age) * (1 - 0.2 * youth)
      const w0: V = [517, 404, 18]
      const at = (x: number, y: number, z: number) =>
        h(w0[0] + (x - w0[0]) * W, w0[1] + (y - w0[1]) * W, s * (w0[2] + (z - w0[2]) * W))
      // On a softened face the root has to look for the skin.
      const root = youth ? add(f.cast(h(520, 404), [0, 0, s]), [0, 0, s], -4 * hk) : undefined
      thorn(
        out,
        [root ?? at(517, 404, 15), at(503, 400, 38), at(522, 412, 62), at(562, 430, 72), at(604, 426, 84), at(640, 404, 98), at(676, 402, 104)],
        [3.4, 3, 2.5, 2, 1.5, 0.9, 0.15].map((r) => r * hk),
        (t) => mixC(P.warm, mane, t),
        { steps: 40, sides: 6, finish: 'slick', anchor: h(517, 404, 10 * s) },
      )
      // Brows burn upward, cheek hair streams back.
      for (let i = 0; i < 7; i++) {
        const t = i / 6
        hair(out, f, h(560 + 44 * t, 381 - 15 * t, (17 + 18 * t) * s), [0.8, 0.5, 0.35 * s], 18 + 16 * t, 3.4, [0.05, 0.28, 0])
      }
      for (let i = 0; i < 16; i++) {
        const t = rng(),
          u = rng()
        hair(
          out,
          f,
          h(606 + 24 * u, 380 + 44 * t, (36 + 3 * u) * s),
          [0.95, 0.24 - 0.6 * t, 0.42 * s],
          38 + 26 * rng(),
          4.6,
          [0, 0.16 - 0.3 * t, 0],
        )
      }
    }
    // Mane over the poll.
    for (let i = 0; i < 18; i++) {
      const z = (rng() * 2 - 1) * 26
      hair(out, f, h(602 + 34 * rng(), 364, z), [0.92, 0.42, 0.014 * z], 44 + 24 * rng(), 5, [0, -0.1, 0])
    }
  }
  function jawOrnaments(out: Hide, f: Field) {
    for (const s of [1, -1]) {
      teeth(out, s, true)
      for (let i = 0; i < 7; i++) {
        const t = i / 6
        hair(out, f, h(548 + 66 * t, 444 - 12 * t, (12 + 20 * t) * s), [0.75, -0.5, 0.25 * s], 16 + 18 * t, 3.4, [0.12, -0.05, 0])
      }
    }
    // Beard.
    for (let i = 0; i < 15; i++) {
      const z = (rng() * 2 - 1) * 9
      hair(out, f, h(521 + 20 * rng(), 454, z), [0.35, -1, 0.03 * z], 30 + 24 * rng() - Math.abs(z), 3.6, [0.3, 0.05, 0])
    }
    if (kit.cub) return
    thorn(
      out,
      [h(612, 418), h(582, 427), h(548, 436), h(520, 438)],
      [10, 9.5, 7, 1.5].map((r) => r * hk),
      () => (fire ? [1.3, 0.45, 0.12] : hex('97495a')),
      { finish: 'slick', flat: 1.5, axis: [0, 0, 1], sides: 10, steps: 10 },
    )
  }
  // Slender horns lying back along the neck.
  function scimitar(out: Hide) {
    const horns = kit.crown
    for (const s of [1, -1]) {
      const H = (x: number, y: number, z: number) =>
        h(604 + (x - 604) * horns, 366 + (y - 366) * horns + 14 * kit.youth, s * (22 + (z - 22) * horns))
      const hr = hk * (0.55 + 0.45 * horns)
      thorn(
        out,
        [H(596, 372, 18), H(618, 350, 32), H(652, 334, 48), H(690, 322, 58), H(722, 300, 60), H(742, 270, 54)],
        [11, 11.5, 10, 7.6, 4.6, 0.3].map((r) => r * hr),
        (t, a) => dim(mixC(dim(P.horn, 0.7), mixC(P.horn, P.tip, 0.5), t), 0.88 + 0.12 * Math.abs(Math.cos(a))),
        { sides: kit.preview ? 8 : 14, steps: kit.preview ? 16 : 56, rings: 13, ringDepth: 0.09, keel: 0.14, anchor: h(604, 374, 20 * s) },
      )
    }
  }
  return {
    skull,
    jaw,
    hinge: [616, 412],
    bite: 0.18,
    shut: 0.24,
    cheek: [594, 418, 27, 14],
    eye: { at: eye, r: 7.8, tilt: 0.26, open: [0.46, 0.58], glow: 1.7 },
    paint,
    base,
    jawCoat,
    ornaments,
    jawOrnaments,
    seat: { horn: [604, 364, 22], ear: [616, 376, 36], brow: [578, 362, 0], back: [626, 362, 0], u: 1.25 },
    scimitar,
  }
}

export const eastern: HeadPlan = {
  k: 0.0088,
  nape: [640, 400],
  girth: 0.28,
  eye,
  box: [482, 720, 330, 480, 62],
  portrait: [592, 384, 104],
  build,
}
