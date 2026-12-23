import type { Field } from '../../field.ts'
import type { V } from '../../mesh.ts'
import { add, dim, mixC, step, thorn, unit, type Hide, type Rgb } from '../../plating.ts'
import { hex } from '../tones.ts'
import { PART, type Coating, type Head, type HeadPlan, type Kit } from '../types.ts'

const eye: V = [532.5, 526, 23.5]

// Lynx: a broad, spiked wedge with an open, toothy jaw.
// Landmarks come from docs/references/adult-ember-turnaround.png.
function build(kit: Kit): Head {
  const { h, hj, hk, d, age, palette: P, spike, bone, spikes } = kit
  const fire = d.element === 1

  // Skull. Pixels again, but relative to the nape so cubs can rescale it.
  function skull(f: Field) {
    const face = { part: PART.head, scale: 0.035, blend: 0.045, flow: [1, 0.12, 0] as V }
    f.cone(hj(594, 524, 0, 28), hj(566, 512, 0, 23), { ...face, blend: 0.12, squash: [[0, 0, 1], 1.2] })
    // Steep forehead, rising from the bridge to the crown.
    f.cone(hj(560, 507, 0, 18), hj(521, 528, 0, 8), { ...face, squash: [[0, 0, 1], 1.25] })
    for (const s of [1, -1]) {
      const z = (n: number) => n * s
      // Long muzzle with a tall blunt end.
      f.cone(hj(550, 531, z(9), 14), hj(506, 542, z(5.5), 9.5), { ...face, blend: 0.05 })
      f.cone(hj(552, 538, z(18), 12), hj(503, 551, z(6.5), 9.5), { ...face, blend: 0.05 })
      // Nose pad, with a rim around the nostril.
      f.ball(hj(499, 540, z(7.5), 7.6), { ...face, blend: 0.05 })
      // Upper lip climbs toward the corner of the mouth.
      f.cone(hj(496, 558, z(5.5), 5), hj(528, 551, z(18), 5), { ...face, blend: 0.03 })
      f.cone(hj(528, 551, z(18), 5), hj(560, 543, z(31), 6.5), { ...face, blend: 0.03 })
      // Jaw muscle and cheek.
      f.cone(hj(562, 538, z(29), 12), hj(590, 543, z(33), 17), { ...face, blend: 0.06 })
      // Cheekbone, a hard shelf below the eye.
      f.cone(hj(516, 536, z(14), 3.6), hj(543, 533, z(31), 5.4), { ...face, blend: 0.022 })
      f.cone(hj(543, 533, z(31), 5.4), hj(574, 526, z(42), 8), { ...face, blend: 0.03 })
      // Heavy brow, plunging toward the nose.
      f.cone(hj(534, 512, z(15), 10.5), hj(562, 497, z(28), 13), { ...face, blend: 0.045 })
      f.cone(hj(513, 526.5, z(8), 3.6), hj(528, 516, z(24), 6.2), { ...face, blend: 0.025 })
      f.cone(hj(528, 516, z(24), 6.2), hj(552, 499, z(38), 3.4), { ...face, blend: 0.035 })
      // Narrow eye slit between brow and cheekbone.
      f.cone(hj(521, 529, z(21), 3.4), hj(541, 522.5, z(36), 4.2), { ...face, blend: 0.012, cut: true })
      // Folds: behind the nostril, below the cheekbone and along the lip.
      f.cone(hj(508, 540, z(17), 2.6), hj(528, 541, z(27), 2.4), { ...face, blend: 0.03, cut: true })
      f.cone(hj(545, 542, z(36), 2.6), hj(572, 538, z(47), 3), { ...face, blend: 0.03, cut: true })
      // Nostril, opening forward and to the side.
      f.cone(hj(490, 546, z(9.5), 2), hj(501, 538, z(16), 2.9), { ...face, blend: 0.012, cut: true })
      // Ribs fan over the forehead and carry the crown spikes.
      f.cone(hj(526, 516, z(6), 1.8), hj(560, 487, z(13), 2.6), { ...face, blend: 0.03 })
      f.cone(hj(536, 508, z(15), 1.6), hj(566, 486, z(25), 2.6), { ...face, blend: 0.03 })
    }
    f.cone(hj(502, 545, 0, 11), hj(497, 556, 0, 7), { ...face, blend: 0.03, squash: [[0, 0, 1], 1.15] })
    f.cone(hj(508, 531, 0, 2.2), hj(526, 516, 0, 2.4), { ...face, blend: 0.03 })
    f.cone(hj(526, 516, 0, 2.4), hj(562, 484, 0, 3), { ...face, blend: 0.03 })
    // Hollow the palate behind the teeth.
    f.cone(hj(497, 577, 0, 13), hj(566, 562, 0, 20), { ...face, blend: 0.016, cut: true, squash: [[0, 0, 1], 1.6] })
  }
  function jaw(f: Field) {
    const face = { part: PART.head, scale: 0.035, blend: 0.045, flow: [1, 0.35, 0] as V }
    f.cone(hj(588, 558, 0, 15), hj(520, 595, 0, 5.5), { ...face, squash: [[0, 0, 1], 1.5] })
    f.ball(hj(513, 594, 0, 7.6), { ...face, squash: [[0, 0, 1], 1.25] })
    for (const s of [1, -1]) {
      f.cone(hj(588, 549, 33 * s, 13), hj(550, 569, 24 * s, 8), face)
      f.cone(hj(550, 569, 24 * s, 8), hj(514, 590, 8.5 * s, 5.4), face)
      // Lower lip and the fold under it.
      f.cone(hj(570, 551, 34 * s, 5), hj(512, 586, 10 * s, 4), { ...face, blend: 0.025 })
      f.cone(hj(566, 569, 37 * s, 2.4), hj(524, 595, 19 * s, 2), { ...face, blend: 0.03, cut: true })
    }
    f.cone(hj(585, 541, 0, 18), hj(515, 581, 0, 6.5), { ...face, blend: 0.016, cut: true, squash: [[0, 0, 1], 1.6] })
  }

  const inside: Rgb = fire ? hex('6b1d10') : hex('5a2430')
  function gullet(q: V): Rgb {
    // Heat builds toward the throat.
    if (!fire) return inside
    const heat = step(q[0], 500, 572) * age
    return mixC(mixC(inside, [1.15, 0.2, 0.03], step(heat, 0, 0.45)), [1.9, 1.05, 0.22], step(heat, 0.35, 1))
  }
  const nostril = (q: V) => Math.hypot((q[0] - 495.5) * 0.7, q[1] - 542, Math.abs(q[2]) - 13)
  const socket = (q: V) => Math.hypot((q[0] - 531) * 0.55, q[1] - 526 + (q[0] - 531) * 0.33, 0) + (Math.abs(q[2]) < 14 ? 9 : 0)
  const palate = (n: V, q: V) => n[1] < -0.2 && q[0] > 504 && q[1] > 540 && q[0] < 590 && Math.abs(q[2]) < 35 - 0.42 * (560 - q[0])
  const leather = (q: V) => 1 - step(Math.hypot((q[0] - 491) / 9.5, (q[1] - 540.5) / 7.5, q[2] / 11.5), 0.8, 1.05)
  const paint: Coating['paint'] = (p, n, s, q, open) => {
    const back = step(-q[1], -518, -498)
    const lit = step(open, 0.42, 0.97)
    const muzzle = step(-q[0], -548, -508)
    let top = mixC(mixC(P.deep, P.skin, 0.2 + 0.8 * lit), P.warm, lit * (0.22 + 0.4 * muzzle))
    // Dark crown and bridge, bright brow edges.
    top = mixC(top, P.deep, 0.35 * back)
    const socketGlow = fire ? 1 - step(socket(q), 3, 9) : 0
    top = mixC(top, dim([0.98, 0.2, 0.03], 1 / open), 0.85 * socketGlow * age)
    // Cubs keep the dark nose leather they hatched with.
    top = mixC(top, hex('17120f'), 0.92 * leather(q) * step(kit.youth, 0.2, 0.6))
    return { top, groove: dim(P.deep, 0.6), edge: mixC(top, P.tip, 0.34) }
  }
  const base: Head['base'] = (p, n, s, q) => {
    if (nostril(q) < 3.2 && (kit.youth < 0.2 || leather(q) > 0)) return hex('120605')
    if (kit.youth > 0.45 && leather(q) > 0.45) return mixC(hex('0d0b0c'), hex('453f42'), step(n[1], 0.2, 0.95))
    if (palate(n, q) && (kit.youth < 0.3 || q[0] < 536)) return gullet(q)
  }
  const mouthSide = (n: V, q: V) => n[1] - n[0] * 0.3 > 0.25 && Math.abs(q[2]) < 33 - 0.36 * (575 - q[0])
  const jawCoat: Coating = {
    size: () => 0,
    paint: (p, n, s, q, open) => {
      const lit = step(open, 0.4, 0.95)
      const top = mixC(mixC(P.deep, P.skin, 0.2 + 0.8 * lit), P.warm, 0.5 * lit)
      return { top: mixC(top, P.belly, 0.3 * step(-n[1], 0.3, 0.9)), groove: dim(P.deep, 0.6) }
    },
    base: (p, n, s, q) => (mouthSide(n, q) ? gullet(q) : undefined),
  }

  const ivory = (t: number): Rgb => mixC(hex('a5814f'), hex('f1e2bd'), step(t, 0, 0.45))
  const tan = (t: number) => mixC(mixC(P.deep, P.horn, 0.45), mixC(P.horn, P.tip, 0.35), t)

  // Horns sweep back from the crown, bow outward and turn up at the tip.
  function scimitar(out: Hide) {
    const horns = kit.crown
    for (const s of [1, -1]) {
      const H = (x: number, y: number, z: number) => {
        const base = [578, 494, 30]
        return h(
          base[0] + (x - base[0]) * horns,
          base[1] + (y - base[1]) * horns + 14 * kit.youth,
          s * (base[2] + (z - base[2]) * horns),
        )
      }
      const hr = hk * (0.55 + 0.45 * horns)
      thorn(
        out,
        [H(560, 500, 26), H(582, 480, 44), H(608, 463, 64), H(631, 443, 69), H(645, 419, 58), H(653, 393, 57)],
        [17, 16.4, 14, 10.4, 6, 0.3].map((r) => r * hr),
        (t, a) =>
          dim(
            mixC(mixC(P.horn, hex('4b3d30'), 0.4 * (1 - step(t, 0, 0.25))), hex('5e4f3f'), step(t, 0.6, 1)),
            0.86 + 0.1 * Math.sin(a * 5 + t * 30),
          ),
        {
          sides: kit.preview ? 9 : 16,
          steps: kit.preview ? 24 : 92,
          rings: 17,
          ringDepth: 0.13,
          keel: 0.12,
          anchor: h(570, 505, 20 * s),
        },
      )
    }
  }
  function ornaments(out: Hide, f: Field) {
    for (const s of [1, -1]) {
      // Long cheek horn and the fan of smaller spikes beneath it.
      const cheek: [V, V, number, number][] = [
        [[566, 523, 42], [0.86, 0.22, 0.48], 60, 7.6],
        [[584, 541, 44], [0.9, 0.12, 0.42], 38, 6.8],
        [[588, 553, 42], [0.88, -0.2, 0.42], 30, 5.8],
        [[582, 562, 39], [0.72, -0.5, 0.42], 22, 4.8],
        [[560, 531, 41], [0.8, 0.02, 0.62], 17, 4.2],
        [[552, 535, 38], [0.8, -0.12, 0.62], 12, 3.4],
        [[572, 548, 43], [0.72, -0.1, 0.66], 16, 4],
      ]
      for (const [p, dir, len, r] of cheek)
        spike(
          out,
          f,
          h(p[0], p[1], p[2] * s),
          [dir[0], dir[1], dir[2] * s],
          len * hk * spikes,
          r * hk,
          [0.25, 0.4, 0],
          len > 25 ? tan : bone,
        )
      // Overlapping points turn the brow into a ragged V.
      for (let i = 0; i < 6; i++) {
        const t = i / 5
        for (const [lift, len, r] of [
          [0, 13, 4.4],
          [6, 8, 3.2],
        ])
          spike(
            out,
            f,
            h(518 + 34 * t + lift * 0.3, 521 - 22 * t - lift, (15 + 26 * t - lift * 0.4) * s),
            [0.78, 0.5 - 0.06 * t, (0.34 + 0.12 * t) * s],
            (0.65 + 0.75 * t) * len * hk * spikes,
            (0.75 + 0.45 * t) * r * hk,
            [0.2, 0.25, 0],
          )
      }
      // Crown spikes finish the forehead ribs.
      for (const [x, y, zz, len, r] of [
        [556, 490, 12, 19, 4],
        [542, 502, 9, 11, 3],
        [563, 487, 25, 24, 4.4],
        [548, 499, 19, 12, 3],
        [574, 487, 14, 24, 4.6],
      ])
        spike(out, f, h(x, y, zz * s), [0.62, 0.78, 0.2 * s], len * hk * spikes, r * hk, [0.3, 0, 0])
      teeth(out, s, false)
    }
    // Saw-toothed center line, tallest at the crown.
    for (let i = 0; i < 6; i++) {
      const t = i / 5
      spike(
        out,
        f,
        h(519 + 46 * t, 521 - 36 * t, 0),
        [0.72, 0.68, 0],
        (7 + 19 * t) * hk * spikes,
        (3 + 2.6 * t) * hk,
        [0.2, 0.1, 0],
      )
    }
  }
  function teeth(out: Hide, s: number, lower: boolean) {
    if (age < 0.45) return
    const n = 13,
      milk = 0.02 + 0.98 * step(age, 0.3, 0.9)
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1)
      const canine = lower ? i === 1 : i === 1 || i === 4
      const L = (canine ? (lower ? 10 : 12) : 5 + 1.8 * Math.sin(i * 2.4)) * (1 - 0.35 * t) * hk * milk
      const o = lower
        ? h(510 + 54 * t, 584 - 31 * t, s * (6 + 24 * t ** 0.7))
        : h(495 + 60 * t, 562 - 14 * t, s * (5 + 24 * t ** 0.75))
      const dir: V = lower ? [-0.12, 1, 0.1 * s] : [0.1, -1, 0.06 * s]
      thorn(
        out,
        [add(o, unit(dir), -2.5 * hk), add(o, dir, L * 0.5), add(add(o, dir, L), [1, 0, 0], 0.18 * L)],
        [(canine ? 2.4 : 1.8) * hk * milk, (canine ? 1.8 : 1.3) * hk * milk, 0],
        ivory,
        { steps: 5, sides: 6 },
      )
    }
  }
  function jawOrnaments(out: Hide, f: Field) {
    if (kit.cub) return
    for (const s of [1, -1]) {
      teeth(out, s, true)
      for (let i = 0; i < 5; i++) {
        const t = i / 4
        spike(
          out,
          f,
          h(530 + 52 * t, 594 - 32 * t, (17 + 24 * t) * s),
          [0.7, -0.6 + 0.35 * t, 0.42 * s],
          (9 + 11 * t) * hk * spikes,
          (3 + 1.4 * t) * hk,
          [0.3, 0.1, 0],
        )
      }
      spike(out, f, h(519, 604, 5 * s), [0.35, -1, 0.12 * s], 13 * hk * spikes, 3.6 * hk, [0.3, 0, 0])
    }
    spike(out, f, h(526, 604, 0), [0.45, -1, 0], 20 * hk * spikes, 5 * hk, [0.3, 0, 0])
    // Tongue, lit from behind.
    thorn(
      out,
      [h(590, 551), h(562, 562), h(538, 573), h(521, 577)],
      [10, 9, 7, 1.5].map((r) => r * hk),
      (t) => (fire ? mixC([1.9, 1.15, 0.3], [1.35, 0.42, 0.06], t) : hex('8a3b46')),
      { finish: 'crust', flat: 1.5, axis: [0, 0, 1], sides: 10, steps: 12 },
    )
    if (fire)
      thorn(
        out,
        [h(600, 546), h(580, 550), h(566, 554)],
        [17, 15, 2].map((r) => r * hk),
        (t) => mixC([1.9, 1.35, 0.5], [1.4, 0.5, 0.08], t),
        { finish: 'light', sides: 10, steps: 8 },
      )
  }

  return {
    skull,
    jaw,
    hinge: [586, 545],
    bite: 0.2,
    shut: 0.56,
    cheek: [558, 549, 26, 15],
    eye: { at: eye, r: 6.8, tilt: 0.4, open: [0.5, 0.6], glow: fire ? 2.1 : 1.5, age: fire ? 1.2 : 1 },
    paint,
    base,
    leather,
    jawCoat,
    ornaments,
    jawOrnaments,
    seat: { horn: [572, 498, 25], ear: [582, 512, 37], brow: [549, 492, 0], back: [588, 500, 0], u: 0.98 },
    scimitar,
  }
}

export const lynx: HeadPlan = {
  k: 0.01,
  nape: [588, 530],
  girth: 0.31,
  eye,
  box: [458, 648, 440, 640, 75],
  portrait: [562, 508, 112],
  build,
}
