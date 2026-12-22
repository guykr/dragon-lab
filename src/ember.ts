import { PART, hex, rgb, type Coating, type Kit, type Palette, type Sculpt, type Sheet } from './adult.ts'
import type { Style } from './dragon.ts'
import type { DNA } from './dna.ts'
import type { Field } from './field.ts'
import type { V } from './mesh.ts'
import { add, dim, mixC, mixV, spiker, step, thorn, unit, type Hide, type Rgb } from './plating.ts'

// Wolfkin, grown: a heavy-shouldered quadruped with a horned, spiked wedge of
// a head. Landmarks come from docs/references/adult-ember-turnaround.png.
const sheet: Sheet = { k: 0.01, x0: 760, ground: 805, nape: [588, 530], chest: [700, 618] }

function palette(d: DNA, c: Style, age: number): Palette {
  const fire = d.element === 1
  const skin = rgb(c.skin),
    dark = rgb(c.dark),
    light = rgb(c.light)
  const base: Palette = {
    skin,
    deep: mixC(dark, skin, 0.3),
    warm: mixC(skin, light, 0.35),
    belly: rgb(c.belly),
    shade: mixC(rgb(c.belly), dark, 0.6),
    horn: hex('8a7a5e'),
    tip: mixC(light, rgb(c.belly), 0.4),
    claw: hex('3a3029'),
    web: mixC(skin, light, 0.3),
    bone: mixC(dark, skin, 0.5),
    glow: rgb(c.accent),
  }
  if (!fire) return base
  const native: Palette = {
    skin: hex('783425'),
    deep: hex('35180f'),
    warm: hex('b45530'),
    belly: hex('b08a5c'),
    shade: hex('4a3222'),
    horn: hex('8b7a62'),
    tip: hex('c98658'),
    claw: hex('40372f'),
    web: hex('953c1c'),
    bone: hex('6a3022'),
    glow: hex('ff7a1c'),
  }
  // Keep inherited hue shifts and echoes readable on the native colors.
  return Object.fromEntries(
    Object.entries(native).map(([key, v]) => [
      key,
      mixC(base[key as keyof Palette], v, (d.echo === undefined ? 1 : 0.55) * (0.5 + 0.5 * age)),
    ]),
  ) as unknown as Palette
}

function build(kit: Kit): Sculpt {
  const { at, j, h, hj, hk, d, age, youth, palette: P, rng } = kit
  const fire = d.element === 1
  const horns = (d.horns / 113) ** 0.6 * (0.45 + 0.55 * age)
  const spikes = 0.35 + 0.65 * age
  const hot = (heat: number): Rgb => {
    const glow = fire ? ([1, 0.24, 0.035] as Rgb) : P.glow
    return [glow[0] * (1 + heat), glow[1] * (1 + heat), glow[2] * (1 + heat)]
  }

  function body(f: Field) {
    const neck = { part: PART.neck, blend: 0.16, scale: 0.092 }
    const trunk = { part: PART.body, scale: 0.055 }
    // Ribcage, withers and loin. Wider than deep at the shoulders.
    f.chain([j(692, 628, 0, 59), j(752, 640, 0, 52), j(818, 642, 0, 44)], {
      ...trunk,
      blend: 0.2,
      squash: [[0, 0, 1], 1.12],
      flow: [1, -0.12, 0],
    })
    f.ball(j(708, 584, 0, 42), { ...trunk, blend: 0.22, squash: [[0, 0, 1], 1.25], flow: [1, 0, 0] })
    f.chain([j(588, 526, 0, 31), j(634, 537, 0, 40), j(680, 588, 0, 52)], { ...neck, squash: [[0, 0, 1], 0.94] })
    f.ball(j(655, 640, 0, 42), { ...trunk, blend: 0.2, squash: [[0, 0, 1], 1.15], flow: [0.6, -0.8, 0] })
    f.chain([j(815, 640, 0, 45), j(882, 662, 0, 35)], { ...trunk, part: PART.body, blend: 0.18 })
    // Tail: thick at the root, sweeping aside along the ground.
    const tail = [
      j(875, 660, 0, 35),
      j(935, 706, -12, 27),
      j(985, 750, -38, 19),
      j(1030, 777, -76, 13),
      j(1068, 790, -122, 8),
      j(1098, 796, -176, 1.5),
    ]
    tail.slice(1).forEach((p, i) =>
      f.cone(tail[i], p, { part: PART.tail, blend: 0.1, scale: [0.12, 0.115, 0.09, 0.06, 0.05][i] }),
    )
    for (const s of [1, -1]) {
      const limb = { part: PART.limb, scale: 0.05 }
      // Neck strap and breast muscle.
      f.cone(j(612, 545, 20 * s, 18), j(676, 606, 46 * s, 26), { ...neck, blend: 0.1 })
      f.cone(j(655, 628, 34 * s, 30), j(692, 668, 54 * s, 24), { ...trunk, blend: 0.1, flow: [0.7, -0.6, 0] })
      // Shoulder blade, deltoid, biceps and triceps.
      f.cone(j(716, 566, 44 * s, 26), j(698, 616, 76 * s, 37), {
        ...limb,
        blend: 0.1,
        scale: 0.165,
        flow: [0.25, -1, 0],
      })
      f.cone(j(694, 622, 82 * s, 31), j(702, 672, 88 * s, 19), { ...limb, blend: 0.04, scale: 0.05 })
      f.cone(j(726, 630, 78 * s, 23), j(722, 688, 86 * s, 18), { ...limb, blend: 0.04, scale: 0.05 })
      f.cone(j(684, 655, 90 * s, 19), j(700, 694, 90 * s, 15), { ...limb, blend: 0.035 })
      // Forearm: bulky below the elbow, narrow at the wrist.
      f.cone(j(712, 690, 87 * s, 25), j(668, 762, 91 * s, 15), { ...limb, blend: 0.06 })
      f.cone(j(700, 698, 100 * s, 21), j(678, 742, 97 * s, 13), { ...limb, blend: 0.035, scale: 0.085 })
      f.cone(j(694, 704, 80 * s, 19), j(674, 744, 85 * s, 13), { ...limb, blend: 0.035 })
      paw(f, [668, 762, 91 * s], [642, 788, 92 * s], s, 1)
      // Haunch, thigh, calf and a raised hock.
      f.cone(j(838, 640, 38 * s, 42), j(822, 690, 58 * s, 34), {
        ...limb,
        blend: 0.13,
        scale: 0.1,
        flow: [-0.2, -1, 0],
      })
      f.cone(j(856, 662, 56 * s, 33), j(822, 712, 68 * s, 20), { ...limb, blend: 0.05 })
      f.cone(j(812, 712, 66 * s, 21), j(864, 742, 74 * s, 12), { ...limb, blend: 0.05 })
      f.cone(j(836, 714, 76 * s, 18), j(860, 738, 75 * s, 11), { ...limb, blend: 0.035 })
      f.cone(j(866, 742, 74 * s, 13), j(850, 782, 78 * s, 14), { ...limb, blend: 0.05 })
      paw(f, [850, 782, 78 * s], [822, 792, 80 * s], s, 0.78)
    }
    skull(f)
  }

  function paw(f: Field, wrist: number[], ball: number[], s: number, size: number) {
    const palm = { part: PART.paw, scale: 0.05 }
    const [x, y, z] = ball
    f.cone(j(wrist[0], wrist[1], wrist[2], 17 * size), j(x, y, z, 16 * size), { ...palm, blend: 0.07 })
    f.cone(j(x + 4, y + 1, z - 17 * size, 11 * size), j(x + 4, y + 1, z + 17 * size, 11 * size), {
      ...palm,
      blend: 0.06,
      flow: [-1, -0.3, 0],
    })
    for (let i = 0; i < 4; i++) {
      const [a, b, c] = toe(ball, i, s, size)
      f.cone(j(a[0], a[1], a[2], 11 * size), j(b[0], b[1], b[2], 9.6 * size), { ...palm, blend: 0.035 })
      f.cone(j(b[0], b[1], b[2], 9.6 * size), j(c[0], c[1], c[2], 7 * size), { ...palm, blend: 0.03 })
    }
  }
  function toe(ball: number[], i: number, s: number, size: number): V[] {
    const spread = (i - 1.5) * s
    const lead = [-3, 4, 3, -5][i]
    const [x, y, z] = ball
    return [
      [x + 2 * size, y - 3 * size, z + spread * 11 * size],
      [x - (20 + lead) * size, y - 5 * size, z + spread * 19 * size],
      [x - (43 + lead) * size, y + 6 * size, z + spread * 25 * size],
    ]
  }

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
      f.cone(hj(536, 511, z(15), 9), hj(562, 497, z(28), 12), { ...face, blend: 0.045 })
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
  const coat: Coating = {
    // Plates grow on the neck, shoulder, forearm and thigh. The rest is hide.
    size: (p, n, s) => (s.part === PART.head || s.scale < 0.066 ? 0 : s.scale),
    paint(p, n, s, q, open) {
      const back = step(n[1], 0.15, 0.95)
      const v = 0.5 + 0.5 * Math.sin(p[0] * 4.1 + Math.sin(p[1] * 3.3) * 1.7 + p[2] * 3.7)
      // Creases go dark and full muscle glows warm.
      const lit = step(open, 0.42, 0.97)
      let top = mixC(P.deep, P.skin, 0.12 + 0.88 * lit)
      top = mixC(top, P.warm, lit * (0.15 + 0.6 * v) * (1 - back))
      top = mixC(top, P.deep, 0.62 * back + 0.4 * (1 - back) * step(-v, -0.4, 0))
      let groove = s.part === PART.limb ? mixC(P.deep, top, 0.3) : dim(P.deep, 0.6)
      if (s.part === PART.head) {
        const muzzle = step(-q[0], -548, -508)
        top = mixC(mixC(P.deep, P.skin, 0.2 + 0.8 * lit), P.warm, lit * (0.22 + 0.4 * muzzle))
        // Dark crown and bridge, bright brow edges.
        top = mixC(top, P.deep, 0.35 * step(-q[1], -518, -498))
        const socketGlow = fire ? 1 - step(socket(q), 3, 9) : 0
        top = mixC(top, dim([0.98, 0.2, 0.03], 1 / open), 0.85 * socketGlow * age)
      } else if (s.scale > 0.105) {
        // Charred plates split over molten skin on the shoulder.
        const char = step(s.scale, 0.105, 0.135) * age
        top = mixC(top, hex('2b2322'), (0.35 + 0.5 * v) * char * (fire ? 1 : 0.3))
        if (fire) groove = mixC(groove, hot(0.25), char * step(0.5 + 0.5 * Math.sin(p[0] * 9 + 2 * Math.sin(p[1] * 7) + p[2] * 3), 0.3, 0.9))
      }
      return { top, groove, edge: mixC(top, P.tip, 0.34) }
    },
    base(p, n, s, q) {
      if (s.part !== PART.head) return
      if (nostril(q) < 3.2) return hex('120605')
      if (palate(n, q)) return gullet(q)
    },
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

  const bone = (t: number): Rgb => mixC(mixC(P.deep, P.skin, 0.4), P.tip, t ** 0.8)
  const ivory = (t: number): Rgb => mixC(hex('a5814f'), hex('f1e2bd'), step(t, 0, 0.45))

  const spike = spiker(rng, bone)

  function ornaments(out: Hide, f: Field) {
    for (const s of [1, -1]) {
      // Horns sweep back from the crown, bow outward and turn up at the tip.
      const H = (x: number, y: number, z: number) => {
        const base = [578, 494, 30]
        return h(
          base[0] + (x - base[0]) * horns,
          base[1] + (y - base[1]) * horns,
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
      // Long cheek horn and the fan of smaller spikes beneath it.
      const tan = (t: number) => mixC(mixC(P.deep, P.horn, 0.45), hex('a48a68'), t)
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
      // Rough points behind the elbow.
      for (let i = 0; i < 4; i++)
        spike(
          out,
          f,
          at(736 - 10 * i, 686 + 13 * i, 96 * s),
          [0.88, 0.36 - 0.06 * i, 0.3 * s],
          (0.36 - 0.06 * i) * spikes,
          0.082 - 0.008 * i,
          [0, 0.5, 0],
          tan,
        )
      for (let i = 0; i < 3; i++)
        spike(out, f, at(872 - 4 * i, 728 + 13 * i, 76 * s), [1, 0.35, 0.1 * s], 0.15 * spikes, 0.045)
      // Shoulder studs.
      for (let i = 0; i < 3; i++)
        spike(
          out,
          f,
          at(716 + 10 * i, 578 + 18 * i, (68 + 10 * i) * s),
          [0.6, 0.7, 0.6 * s],
          (0.2 - 0.03 * i) * spikes,
          0.07,
          [0.4, 0, 0],
        )
      claws(out, [642, 788, 92 * s], s, 1)
      claws(out, [822, 792, 80 * s], s, 0.78)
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
  function claws(out: Hide, ball: number[], s: number, size: number) {
    for (let i = 0; i < 4; i++) {
      const [, b, c] = toe(ball, i, s, size)
      const o = at(...(mixV(b, c, 0.8) as [number, number, number]))
      const dir = unit([-1, 0, (i - 1.5) * 0.16 * s])
      const L = 0.29 * size * (0.8 + 0.2 * age)
      const tip = add(add(o, dir, L), [0, 1, 0], -0.055 * size)
      tip[1] = Math.max(0.012, tip[1])
      thorn(
        out,
        [add(o, dir, -0.03), add(add(o, dir, L * 0.5), [0, 1, 0], 0.045 * size), tip],
        [0.078 * size, 0.062 * size, 0],
        (t) => mixC(P.claw, hex('8d7a62'), t ** 2 * 0.7),
        { steps: 7, sides: 8, keel: 0.1 },
      )
    }
  }
  function teeth(out: Hide, s: number, lower: boolean) {
    const n = 13
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1)
      const canine = lower ? i === 1 : i === 1 || i === 4
      const L = (canine ? (lower ? 10 : 12) : 5 + 1.8 * Math.sin(i * 2.4)) * (1 - 0.35 * t) * hk
      const o = lower
        ? h(510 + 54 * t, 584 - 31 * t, s * (6 + 24 * t ** 0.7))
        : h(495 + 60 * t, 562 - 14 * t, s * (5 + 24 * t ** 0.75))
      const dir: V = lower ? [-0.12, 1, 0.1 * s] : [0.1, -1, 0.06 * s]
      thorn(
        out,
        [add(o, unit(dir), -2.5 * hk), add(o, dir, L * 0.5), add(add(o, dir, L), [1, 0, 0], 0.18 * L)],
        [(canine ? 2.4 : 1.8) * hk, (canine ? 1.8 : 1.3) * hk, 0],
        ivory,
        { steps: 5, sides: 6 },
      )
    }
  }
  function jawOrnaments(out: Hide, f: Field) {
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

  const web = (u: number, v: number, panel: number): Rgb => {
    const arch = Math.sin(Math.PI * u)
    const ember = arch * step(v, 0.12, 0.5) * (1 - 0.65 * step(v, 0.72, 1))
    const base = mixC(P.bone, P.web, 0.1 + 0.9 * ember)
    if (!fire) return base
    const lit = ember * (0.5 + 0.5 * Math.sin(v * 9 + panel * 2 + u * 4)) * age
    return mixC(base, [1.05, 0.33, 0.05], 0.5 * lit)
  }

  return {
    finish: 'crust',
    body,
    jaw,
    hinge: [586, 545],
    bite: 0.2,
    eye: { at: [532.5, 526, 23.5], r: 6.8, tilt: 0.4, open: [0.5, 0.6], glow: fire ? 2 : 1.1, tint: fire ? [1, 0.2, 0.012] : undefined, age: fire ? 1.2 : 1 },
    coat,
    jawCoat,
    plate: {
      thick: 0.22,
      // Broad bands wrap the neck, long shields follow the limbs.
      stretch: (s) => (s.part === PART.neck ? 0.66 : s.part === PART.tail ? 0.6 : 1.15),
      keel: 0.2,
      lift: 0.6,
    },
    belly: {
      path: [
        at(604, 545),
        at(640, 575),
        at(672, 622),
        at(720, 640),
        at(790, 645),
        at(850, 655),
        at(905, 685),
        at(960, 730, -25),
        at(1010, 766, -58),
        at(1055, 787, -104),
      ],
      down: [
        [-0.55, -0.85, 0],
        [-0.8, -0.6, 0],
        [-0.72, -0.7, 0],
        [-0.1, -1, 0],
        [0, -1, 0],
        [0.05, -1, 0],
        [-0.4, -0.9, 0],
        [-0.4, -0.9, 0],
        [-0.25, -1, 0],
        [0, -1, 0],
      ],
      wide: [0.95, 0.95, 0.86, 0.78, 0.74, 0.8, 0.9, 0.95, 0.95, 0.9],
      bands: 34,
      chevron: 2.1,
    },
    spine: {
      path: [
        h(596, 520),
        at(640, 536),
        at(700, 580),
        at(770, 622),
        at(835, 636),
        at(885, 658),
        at(938, 704, -12),
        at(988, 750, -39),
        at(1034, 778, -80),
        at(1070, 790, -124),
      ],
      count: 19,
      size: (t) => {
        const w = 0.3 * (1 - step(t, 0.55, 1)) + 0.06
        return { width: (0.3 + 0.55 * step(t, 0, 0.3)) * w + 0.04, length: 0.36 - 0.17 * t, height: 0.05 }
      },
      blade: (t) => {
        const under = Math.exp(-(((t - 0.36) / 0.09) ** 2)) // low between the wings
        const r = (1 - 0.62 * step(t, 0.62, 1)) * (1 - 0.6 * under) * spikes
        return { length: 0.42 * r, height: 0.31 * r, width: 0.12 * r }
      },
      flanks: [
        { angle: 0.62, from: 0.02, to: 0.27, count: 7, size: 0.17 },
        { angle: 1.15, from: 0.05, to: 0.24, count: 5, size: 0.15 },
        { angle: 0.8, from: 0.55, to: 0.95, count: 9, size: 0.21 },
      ],
    },
    tail: [at(860, 655), at(935, 706, -12), at(985, 750, -38), at(1030, 777, -76), at(1068, 790, -122), at(1098, 796, -176)],
    ornaments,
    jawOrnaments,
    wing: {
      socket: [742, 572, 44],
      arm(f, w, k) {
        const J = (x: number, y: number, z: number, r: number) =>
          [...w(x, y, z), r * k] as [number, number, number, number]
        const skin = { part: PART.wing, blend: 0.1, scale: 0.052 }
        f.cone(J(736, 580, 36, 27), J(772, 524, 66, 23), skin)
        f.cone(J(772, 524, 66, 23), J(793, 484, 86, 16), skin)
        f.cone(J(752, 540, 62, 17), J(786, 500, 84, 14), { ...skin, blend: 0.06 })
        f.cone(J(793, 484, 86, 16), J(752, 408, 102, 14), skin)
        f.cone(J(752, 408, 102, 14), J(722, 350, 114, 12), skin)
        // Flexor along the back of the forearm.
        f.cone(J(797, 470, 92, 15), J(762, 408, 108, 10), { ...skin, blend: 0.03 })
        f.cone(J(762, 408, 108, 10), J(730, 356, 117, 7), { ...skin, blend: 0.03 })
        f.cone(J(782, 500, 74, 17), J(800, 482, 80, 11), { ...skin, blend: 0.05 })
        f.ball(J(724, 350, 114, 16), skin)
        f.cone(J(722, 350, 114, 13), J(700, 340, 114, 10), skin)
      },
      fingers: [
        [
          [724, 350, 114],
          [892, 394, 205],
          [994, 492, 222],
          [1046, 674, 176],
        ],
        [
          [726, 352, 114],
          [858, 420, 174],
          [934, 512, 184],
          [984, 626, 148],
        ],
        [
          [728, 354, 114],
          [822, 455, 146],
          [874, 535, 142],
          [910, 608, 112],
        ],
      ],
      inner: [
        [728, 356, 113],
        [752, 408, 102],
        [788, 476, 87],
        [800, 520, 72],
        [810, 560, 58],
        [822, 600, 46],
      ],
      claws: 40,
      thickness: 9.5,
      knuckles: [0.38, 0.65],
      web,
      ornaments(out, w) {
        const q = w(712, 344, 114)
        thorn(
          out,
          [q, add(q, w(690, 332, 112), 1), w(684, 330, 112), w(662, 354, 108)].filter((_, i) => i !== 1),
          [0.115, 0.085, 0].map((r) => r * (0.6 + 0.4 * age)),
          (t) => mixC(P.claw, hex('8d7a62'), t ** 1.5 * 0.7),
          { steps: 10, sides: 9 },
        )
        for (let i = 0; i < 6; i++) {
          const t = i / 5
          const o = mixV(w(748, 398, 104), w(790, 478, 88), t)
          thorn(
            out,
            [o, add(o, [-0.13, 0.05, 0.03]), add(o, [-0.2, 0.15, 0.04])].map((v) => v as V),
            [0.05, 0.036, 0].map((r) => r * spikes),
            bone,
            { steps: 5 },
          )
        }
      },
    },
    still: { yaw: 0.14, pitch: 0.02 + 0.05 * youth, roll: 0 },
  }
}

export const ember = { sheet, palette, build, scale: 1, span: 84 }
