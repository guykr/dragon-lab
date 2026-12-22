import type { Field } from '../../field.ts'
import type { V } from '../../mesh.ts'
import { add, curve, dim, mixC, mixV, step, thorn, unit, type Hide, type Rgb } from '../../plating.ts'
import { hex } from '../tones.ts'
import { PART, type Body, type Kit, type Plan } from '../types.ts'

// Skipper, grown: an upright, long-necked wader with capable hands.
// Landmarks come from docs/references/adult-tide-turnaround.png.
function build(kit: Kit): Body {
  const { at, near, j, d, age, cub, palette: P, rng, spike, spikes, arms } = kit
  // Arms hang from the shoulder and lengthen away from it.
  const A = (x: number, y: number, z: number): [number, number, number] => [
    684 + (x - 684) * arms,
    536 + (y - 536) * arms,
    z,
  ]
  // A hatchling holds its short tail up behind it.
  const drawn: [number, number, number][] = [[785, 724, 0], [850, 775, 0], [918, 834, 6], [968, 876, 38], [985, 893, 92], [905, 899, 146], [824, 905, 178], [764, 911, 192]]
  const held: [number, number, number][] = [[785, 730, 0], [845, 782, 0], [905, 812, 4], [955, 808, 10], [995, 780, 16], [1024, 742, 20], [1044, 706, 22], [1058, 676, 22]]
  // On the way down it trails straight behind, since halfway between the two it
  // would fold against the thigh.
  const trailing: V[] = [[785, 727, 0], [850, 779, 0], [918, 824, 4], [976, 850, 10], [1030, 862, 16], [1078, 862, 22], [1116, 852, 27], [1144, 838, 30]]
  const raised = Math.max(0, 2 * cub - 1),
    behind = Math.min(1, 2.2 * cub)
  const swing = (points: V[], up = 0) =>
    points.map((p, i) => mixV(mixV(p, add(trailing[i], [0, up, 0]), behind), add(held[i], [0, up, 0]), raised) as [number, number, number])
  const line = swing(drawn)
  function field(f: Field) {
    const neck = { part: PART.neck, blend: 0.14, scale: 0.08 }
    const trunk = { part: PART.body, scale: 0.082 }
    // Deep keeled chest carried upright over the pelvis.
    f.chain([j(672, 560, 0, 78), j(694, 632, 0, 70), j(742, 698, 0, 64)], {
      ...trunk,
      blend: 0.18,
      squash: [[0, 0, 1], 0.8],
      flow: [0.3, -1, 0],
    })
    f.chain([j(682, 360, 0, 33), j(684, 430, 0, 38), j(672, 498, 0, 50), j(668, 552, 0, 70)], {
      ...neck,
      squash: [[0, 0, 1], 0.96],
    })
    f.cone(j(742, 698, 0, 62), j(790, 728, 0, 54), { ...trunk, blend: 0.16 })
    // A round tummy.
    if (cub) f.cone(j(672, 640, 0, 84 * cub), j(716, 704, 0, 92 * cub), { ...trunk, blend: 0.2 })
    const tail = line.map((p, i) => j(...p, [55, 44, 32, 23, 17, 13.5, 8.5, 1.5][i] + [0, 4, 5, 5, 4, 2, 4, 9][i] * cub))
    tail.slice(1).forEach((p, i) =>
      f.cone(tail[i], p, { part: PART.tail, blend: 0.09, scale: [0.1, 0.095, 0.085, 0.072, 0.067, 0.05, 0.045][i] }),
    )
    for (const s of [1, -1]) {
      const limb = { part: PART.limb, scale: 0.05 }
      // Collar and breast.
      f.cone(j(676, 478, 36 * s, 22), j(688, 526, 58 * s, 26), { ...trunk, blend: 0.1 })
      f.cone(j(640, 560, 26 * s, 42), j(668, 596, 40 * s, 34), { ...trunk, blend: 0.1 })
      // Deltoid, upper arm, elbow and forearm.
      f.cone(j(690, 510, 58 * s, 24), j(676, 546, 80 * s, 33), {
        ...limb,
        blend: 0.09,
        scale: 0.13,
        flow: [0.2, -1, 0],
      })
      f.cone(j(...A(678, 556, 80 * s), 26), j(...A(706, 620, 92 * s), 18), { ...limb, blend: 0.04, scale: 0.085 })
      f.cone(j(...A(696, 556, 80 * s), 19), j(...A(712, 612, 92 * s), 15), { ...limb, blend: 0.035, scale: 0.07 })
      f.cone(j(...A(706, 624, 94 * s), 19), j(...A(638, 682, 97 * s), 11.5), { ...limb, blend: 0.045, scale: 0.072 })
      f.cone(j(...A(696, 638, 100 * s), 15), j(...A(664, 662, 101 * s), 11), { ...limb, blend: 0.03, scale: 0.072 })
      hand(f, s)
      // Haunch, thigh and knee.
      f.cone(j(768, 690, 38 * s, 58), j(722, 742, 74 * s, 40), {
        ...limb,
        blend: 0.11,
        scale: 0.125,
        flow: [-0.25, -1, 0],
      })
      f.cone(j(778, 716, 58 * s, 42), j(738, 768, 80 * s, 28), { ...limb, blend: 0.05, scale: 0.08 })
      f.cone(j(722, 742, 74 * s, 38), j(698, 776, 84 * s, 26), { ...limb, blend: 0.06, scale: 0.095 })
      // Calf, raised hock and long metatarsus.
      f.cone(j(706, 776, 84 * s, 27), j(770, 830, 86 * s, 13), { ...limb, blend: 0.06 })
      f.cone(j(740, 786, 86 * s, 20), j(768, 822, 86 * s, 12), { ...limb, blend: 0.035 })
      f.cone(j(770, 832, 86 * s, 14), j(744, 886, 90 * s, 17), { ...limb, blend: 0.05 })
      f.cone(j(768, 836, 86 * s, 10), j(758, 892, 90 * s, 12), { ...limb, blend: 0.03 })
      foot(f, s)
    }
  }
  // Three fingers and a thumb hang relaxed in front of the thighs.
  function finger(i: number, s: number): V[] {
    if (i === 3)
      return [
        A(634, 692, 84 * s),
        A(628, 714, 74 * s),
        A(632, 733, 69 * s),
      ]
    const z = (108 - 12 * i) * s
    return [
      A(626 - 2 * i, 700, z),
      A(608 - 4 * i + 3 * i * i, 722 + 3 * i, z + 2 * s),
      A(612 - 4 * i + 3 * i * i, 746 + 2 * i, z - 5 * s),
    ]
  }
  function hand(f: Field, s: number) {
    const palm = { part: PART.paw, scale: 0.04 }
    f.cone(j(...A(640, 681, 97 * s), 11.5), j(...A(626, 700, 98 * s), 12), { ...palm, blend: 0.05 })
    f.cone(j(...A(627, 700, 88 * s), 8.5), j(...A(624, 701, 107 * s), 8.5), { ...palm, blend: 0.04 })
    for (let i = 0; i < 4; i++) {
      const [a, b, c] = finger(i, s)
      f.cone(j(a[0], a[1], a[2], 7.6), j(b[0], b[1], b[2], 6.8), { ...palm, blend: 0.025 })
      f.ball(j(b[0], b[1], b[2], 7.2), { ...palm, blend: 0.02 })
      f.cone(j(b[0], b[1], b[2], 6.6), j(c[0], c[1], c[2], 5), { ...palm, blend: 0.02 })
    }
  }
  function toe(i: number, s: number): V[] {
    if (i === 3)
      return [
        [752, 894, 78 * s],
        [762, 900, 66 * s],
        [768, 904, 58 * s],
      ]
    const spread = i - 1
    return [
      [722, 898, (92 + spread * 10) * s],
      [688 + 7 * Math.abs(spread), 899, (96 + spread * 23) * s],
      [660 + 11 * Math.abs(spread), 907, (99 + spread * 34) * s],
    ]
  }
  function foot(f: Field, s: number) {
    const palm = { part: PART.paw, scale: 0.045 }
    f.cone(j(748, 892, 90 * s, 17), j(716, 899, 93 * s, 14), { ...palm, blend: 0.06 })
    for (let i = 0; i < 4; i++) {
      const [a, b, c] = toe(i, s),
        r = i === 3 ? 0.55 : 1
      f.cone(j(a[0], a[1], a[2], 12 * r), j(b[0], b[1], b[2], 11.5 * r), { ...palm, blend: 0.035 })
      f.cone(j(b[0], b[1], b[2], 11.5 * r), j(c[0], c[1], c[2], 7.4 * r), { ...palm, blend: 0.025 })
    }
  }

  const scute = (s: { part: number }) => s.part === PART.limb || s.part === PART.paw
  const coat: Body['coat'] = {
    size: (p, n, s) => (s.scale < 0.062 ? 0 : s.scale),
    paint(p, n, s, q, open) {
      const back = step(n[0], 0.1, 0.95) * (scute(s) ? 0.35 : 1)
      const v = 0.5 + 0.5 * Math.sin(p[0] * 4.1 + Math.sin(p[1] * 3.3) * 1.7 + p[2] * 3.7)
      const lit = step(open, 0.4, 0.96)
      let top = mixC(P.deep, P.skin, 0.12 + 0.88 * lit)
      top = mixC(top, P.warm, lit * (0.08 + 0.5 * v) * (1 - back))
      top = mixC(top, P.deep, 0.5 * back + 0.3 * step(-n[1], 0, 0.9))
      const groove = mixC(dim(P.deep, 0.6), top, 0.2)
      return { top, groove, edge: mixC(top, P.tip, 0.4) }
    },
  }
  const silver = (t: number): Rgb => mixC(dim(P.horn, 0.62), mixC(P.horn, P.tip, 0.45), t ** 0.7)
  const nail = (t: number): Rgb => mixC(P.claw, hex('9a938a'), t ** 2 * 0.7)
  function ornaments(out: Hide, f: Field) {
    for (const s of [1, -1]) {
      // Silver blades behind the elbow.
      for (let i = 0; i < 4; i++)
        spike(
          out,
          f,
          at(...A(714 - 11 * i, 628 + 11 * i, 99 * s)),
          [0.86, 0.5 - 0.14 * i, 0.28 * s],
          (0.27 - 0.05 * i) * spikes,
          0.056 - 0.007 * i,
          [0, 0.4, 0],
          silver,
        )
      for (let i = 0; i < 4; i++) {
        talon(out, finger(i, s), i === 3 ? 0.13 : 0.16, 0.036, [0.25, -1, -0.12 * s], [0.75, -0.2, 0])
        const [, b, c] = toe(i, s)
        const dir = i === 3 ? ([0.7, -0.1, -0.7 * s] as V) : unit([-1, 0.12, (i - 1) * 0.3 * s])
        talon(out, [b, c], i === 3 ? 0.11 : 0.25, i === 3 ? 0.032 : 0.056, dir, [0, -0.75, 0])
      }
    }
    if (d.element === 4 && d.tail === 2 && !cub) splash(out)
  }
  function talon(out: Hide, digit: V[], L: number, r: number, dir: V, curl: V) {
    const c = digit[digit.length - 1],
      b = digit[digit.length - 2]
    const o = at(...(mixV(b, c, 0.86) as [number, number, number]))
    const size = L * (0.8 + 0.2 * age)
    const tip = add(add(o, dir, size), curl, size * 0.45)
    tip[1] = Math.max(0.012, tip[1])
    thorn(out, [o, add(add(o, dir, size * 0.55), curl, size * 0.06), tip], [r, r * 0.8, 0], nail, {
      steps: 7,
      sides: 8,
      keel: 0.12,
    })
  }
  // Water breaks off the tail in tongues, trailing drops.
  function splash(out: Hide) {
    const line = curve([
      [962, 880, 118],
      [905, 890, 152],
      [840, 898, 176],
      [775, 908, 192],
    ])
    const tint = (t: number): Rgb => mixC([0.16, 0.46, 0.66], [0.5, 0.82, 0.95], t)
    const count = kit.preview ? 8 : 26
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count
      const p = at(...(line.getPoint(t).toArray() as [number, number, number]))
      const side = i % 3 === 0 ? -1 : 1
      const L = (0.24 + 0.4 * Math.sin(Math.PI * t) * rng() + 0.12 * rng()) * age
      const dir = unit([-0.55 + 0.5 * rng(), 0.5 + 0.5 * rng(), side * (0.35 + 0.5 * rng())])
      const end = add(p, dir, L)
      const fall: V = [-0.16 * L, -0.3 * L, side * 0.2 * L]
      thorn(
        out,
        [add(p, dir, -0.04), add(p, dir, L * 0.55), add(end, fall)],
        [0.12 * L + 0.05, 0.1 * L + 0.02, 0.012],
        tint,
        { finish: 'water', flat: 0.3, axis: [dir[2], 0.2, -dir[0]], sides: 8, steps: 10, anchor: p },
      )
      for (let k = 0; k < 2; k++) {
        const c = add(add(end, fall, 0.7), [rng() - 0.6, rng() * 0.9, rng() - 0.5], 0.28)
        const r = (0.011 + 0.026 * rng() ** 2) * age
        c[1] = Math.max(r, c[1])
        thorn(out, [add(c, [0, 1, 0], -r), c, add(c, [0, 1, 0], r)], [0, 0.75 * r, r, 0.75 * r, 0], () => tint(0.8), {
          finish: 'water',
          sides: 7,
          steps: 8,
          anchor: p,
        })
      }
    }
  }

  return {
    field,
    coat,
    plate: {
      thick: 0.17,
      stretch: (s) => (s.part === PART.neck ? 1.02 : s.part === PART.tail ? 0.85 : 1.08),
      keel: 0.12,
      lift: 0.5,
    },
    belly: {
      path: [
        at(680, 372),
        at(684, 432),
        at(666, 500),
        at(668, 560),
        at(690, 630),
        at(735, 696),
        at(782, 734),
        ...swing([[782, 734, 0], [845, 780, 0], [912, 836, 5], [962, 876, 34], [984, 894, 88]]).slice(1).map((p) => at(...p)),
      ],
      down: [
        [-0.8, -0.6, 0],
        [-1, -0.12, 0],
        [-1, 0.02, 0],
        [-1, -0.1, 0],
        [-0.95, -0.35, 0],
        [-0.72, -0.7, 0],
        [-0.5, -0.86, 0],
        [-0.62, -0.78, 0],
        [-0.62, -0.78, 0],
        [-0.4, -0.9, 0],
        [0, -1, 0],
      ],
      wide: [0.8, 0.82, 0.86, 0.84, 0.74, 0.56, 0.7, 0.86, 0.9, 0.9, 0.85],
      bands: 40,
      chevron: 2.9,
      lift: 0.8,
    },
    spine: {
      path: [
        near(-34, -26),
        near(0, -6),
        at(698, 420),
        at(700, 490),
        at(716, 560),
        at(740, 640),
        at(780, 696),
        ...swing([[780, 696, 0], [850, 760, 0], [918, 824, 6], [970, 868, 38], [986, 886, 92], [905, 893, 146]], -8).slice(1).map((p) => at(...p)),
      ],
      count: 23,
      size: (t) => {
        const w = 0.2 * (1 - step(t, 0.6, 1)) + 0.05
        return { width: 0.62 * w, length: 0.3 - 0.13 * t, height: 0.04 }
      },
      blade: (t) => {
        const wings = Math.exp(-(((t - 0.36) / 0.08) ** 2))
        const r = (1 - 0.6 * step(t, 0.62, 1)) * (1 - 0.65 * wings) * (0.6 + 0.4 * step(t, 0, 0.1)) * spikes
        return { length: 0.3 * r, height: 0.31 * r, width: 0.105 * r }
      },
      flanks: [
        { angle: 0.55, from: 0.06, to: 0.3, count: 9, size: 0.13, rise: 0.28 },
        { angle: 0.6, from: 0.46, to: 0.9, count: 14, size: 0.13, rise: 0.3 },
      ],
    },
    tail: [at(775, 716), ...line.slice(1).map((p) => at(...p))],
    limbs: [
      ['hind', [[768, 690, 40], [702, 772, 82], [770, 831, 86], [716, 899, 93], [660, 907, 99]]],
      ['arm', [A(686, 536, 72), A(708, 622, 93), A(639, 682, 97), A(626, 700, 98), A(612, 746, 90)]],
    ],
    tip: 0.09,
    bareTail: d.element === 4 && !cub ? [2] : [],
    ornaments,
    still: { yaw: 0.05, pitch: 0, roll: 0 },
  }
}

export const skipper: Plan = {
  k: 0.0074,
  x0: 700,
  ground: 915,
  nape: [676, 352],
  chest: [672, 548],
  girth: 0.25,
  span: 78,
  horns: 92,
  skin: 'slick',
  fins: true,
  wing: { at: [728, 508, 44], size: 1 },
  build,
}
