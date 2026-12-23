import type { Field } from '../../field.ts'
import type { V } from '../../mesh.ts'
import { add, curve, dim, mixC, mixV, step, thorn, unit, type Hide, type Rgb } from '../../plating.ts'
import { thornlets } from '../finery.ts'
import { hex } from '../tones.ts'
import { PART, type Body, type Kit, type Plan } from '../types.ts'

// Skipper, grown: an upright, long-necked wader with capable hands.
// Landmarks come from docs/references/adult-tide-turnaround.png.
function build(kit: Kit): Body {
  const { at, near, j, d, age, youth, cub, palette: P, rng, spike, spikes, arms } = kit
  // Arms hang from the shoulder and lengthen away from it.
  const A = (x: number, y: number, z: number): [number, number, number] => [
    684 + (x - 684) * arms,
    536 + (y - 536) * arms,
    z,
  ]
  // A hatchling is a chubby, upright little thing that only stretches into the wader
  // later. Its own landmarks are given in model units, with the feet on zero, and
  // turned into body pixels here, so every proportion still bends them.
  const px = (x: number, y: number, z = 0, r = 0) => [700 + x / 0.00503, 915 - y / 0.004588, z / 0.0071, r / 0.00888]
  type Four = [number, number, number, number]
  const g = (own: number[], young: number[]): Four => {
    if (!cub) return own as Four
    const y = px(...(young as Four))
    return own.map((v, i) => v + (y[i] - v) * cub) as Four
  }
  const J = (own: number[], young: number[]) => j(...g(own, young))
  // Arms are measured from the shoulder.
  const AJ = (own: number[], young: number[]) => {
    const [x, y, z, r] = g(own, young)
    return j(...A(x, y, z), r)
  }
  const AP = (own: V, young: V): V => {
    const [x, y, z] = g([...own, 0], [...young, 0])
    return A(x, y, z)
  }
  // It holds its short tail up behind it.
  const drawn: [number, number, number][] = [[785, 724, 0], [850, 775, 0], [918, 834, 6], [968, 876, 38], [985, 893, 92], [905, 899, 146], [824, 905, 178], [764, 911, 192]]
  const hold = [[0.3, 0.7, 0.42], [0.62, 0.62, 0.37], [0.92, 0.58, 0.3], [1.16, 0.6, 0.235], [1.36, 0.65, 0.185], [1.52, 0.71, 0.14], [1.65, 0.77, 0.105], [1.76, 0.83, 0.07]]
  const held = hold.map(([x, y]) => px(x, y).slice(0, 3) as V)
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
    const wide = (own: number, young: number) => own + (young - own) * cub
    // Deep keeled chest carried upright over the pelvis, or a round tummy.
    // A round tummy in one bare tone shows every crease, so it is a fine string of
    // masses along a curve.
    if (raised === 1) {
      const way = curve([[-0.08, 1.46, 0], [-0.13, 0.98, 0], [0.04, 0.78, 0], [0.3, 0.7, 0]]),
        girth = curve([[0.46, 0, 0], [0.69, 0, 0], [0.585, 0, 0], [0.45, 0, 0]])
      const n = 18
      const beads = Array.from({ length: n + 1 }, (_, i) => {
        const p = way.getPoint(i / n)
        return j(...(px(p.x, p.y, 0, girth.getPoint(i / n).x) as Four))
      })
      f.chain(beads, { ...trunk, blend: 0.02, flow: [0.3, -1, 0] })
    } else f.chain([J([672, 560, 0, 78], [-0.08, 1.46, 0, 0.5]), J([694, 632, 0, 70], [-0.13, 0.98, 0, 0.7]), J([742, 698, 0, 64], [0.06, 0.78, 0, 0.56])], {
      ...trunk,
      blend: 0.18,
      squash: [[0, 0, 1], wide(0.8, 1)],
      flow: [0.3, -1, 0],
    })
    f.chain([J([682, 360, 0, 33], [-0.06, 2.1, 0, 0.3]), J([684, 430, 0, 38], [-0.06, 1.95, 0, 0.36]), J([672, 498, 0, 50], [-0.06, 1.76, 0, 0.41]), J([668, 552, 0, 70], [-0.07, 1.5, 0, 0.46])], {
      ...neck,
      squash: [[0, 0, 1], 0.96],
    })
    f.cone(J([742, 698, 0, 62], [0.08, 0.76, 0, 0.55]), J([790, 728, 0, 54], [0.3, 0.7, 0, 0.45]), { ...trunk, blend: 0.16 })
    // Halfway to the wader the tummy is still there.
    const tummy = cub * (1 - raised)
    if (tummy) f.cone(j(672, 640, 0, 84 * tummy), j(716, 704, 0, 92 * tummy), { ...trunk, blend: 0.2 })
    const tail = line.map((p, i) => {
      const r = [55, 44, 32, 23, 17, 13.5, 8.5, 1.5][i] + [0, 4, 5, 5, 4, 2, 4, 9][i] * cub
      return j(...p, r + (px(0, 0, 0, hold[i][2])[3] - r) * raised)
    })
    tail.slice(1).forEach((p, i) =>
      f.cone(tail[i], p, { part: PART.tail, blend: 0.09, scale: [0.1, 0.095, 0.085, 0.072, 0.067, 0.05, 0.045][i] }),
    )
    for (const s of [1, -1]) {
      const limb = { part: PART.limb, scale: 0.05 }
      // Collar and breast.
      f.cone(J([676, 478, 36 * s, 22], [0, 1.66, 0.2 * s, 0.24]), J([688, 526, 58 * s, 26], [0.02, 1.52, 0.32 * s, 0.22]), { ...trunk, blend: 0.1 })
      f.cone(J([640, 560, 26 * s, 42], [-0.2, 1.3, 0.16 * s, 0.34]), J([668, 596, 40 * s, 34], [-0.16, 1.1, 0.2 * s, 0.4]), { ...trunk, blend: 0.1 })
      // Deltoid, upper arm, elbow and forearm.
      f.cone(J([690, 510, 58 * s, 24], [0.02, 1.54, 0.34 * s, 0.2]), J([676, 546, 80 * s, 33], [0.05, 1.38, 0.5 * s, 0.235]), {
        ...limb,
        blend: 0.09,
        scale: 0.13,
        flow: [0.2, -1, 0],
      })
      const soft = 1 + cub, // no muscle to part the leg yet
        // The arm hangs clear of the round tummy, or lifting it would drag the skin along.
        free = 1 + 0.2 * cub
      f.cone(AJ([678, 556, 80 * s, 26], [0.05, 1.38, 0.54 * s, 0.215]), AJ([706, 620, 92 * s, 18], [0.11, 1.21, 0.925 * s, 0.185]), { ...limb, blend: 0.04 * free, scale: 0.085 })
      f.cone(AJ([696, 556, 80 * s, 19], [0.1, 1.38, 0.57 * s, 0.18]), AJ([712, 612, 92 * s, 15], [0.13, 1.25, 0.89 * s, 0.155]), { ...limb, blend: 0.035 * free, scale: 0.07 })
      f.cone(AJ([706, 624, 94 * s, 19], [0.07, 1.16, 0.96 * s, 0.19]), AJ([638, 682, 97 * s, 11.5], [-0.17, 1.05, 0.945 * s, 0.16]), { ...limb, blend: 0.045 * free - 0.02 * cub, scale: 0.072 })
      f.cone(AJ([696, 638, 100 * s, 15], [0.04, 1.13, 0.965 * s, 0.18]), AJ([664, 662, 101 * s, 11], [-0.08, 1.09, 0.95 * s, 0.17]), { ...limb, blend: 0.03 * free, scale: 0.072 })
      hand(f, s)
      // Haunch, thigh and knee.
      f.cone(J([768, 690, 38 * s, 58], [0.22, 0.7, 0.4 * s, 0.38]), J([722, 742, 74 * s, 40], [0.0, 0.56, 0.56 * s, 0.35]), {
        ...limb,
        blend: 0.11 - 0.075 * cub,
        scale: 0.125,
        flow: [-0.25, -1, 0],
      })
      f.cone(J([778, 716, 58 * s, 42], [0.24, 0.6, 0.42 * s, 0.33]), J([738, 768, 80 * s, 28], [0.08, 0.44, 0.54 * s, 0.27]), { ...limb, blend: 0.05 * soft, scale: 0.08 })
      f.cone(J([722, 742, 74 * s, 38], [0, 0.55, 0.52 * s, 0.33]), J([698, 776, 84 * s, 26], [-0.02, 0.46, 0.55 * s, 0.28]), { ...limb, blend: 0.06 * soft, scale: 0.095 })
      // Calf, raised hock and long metatarsus.
      f.cone(J([706, 776, 84 * s, 27], [0, 0.38, 0.5 * s, 0.25]), J([770, 830, 86 * s, 13], [0.1, 0.21, 0.51 * s, 0.2]), { ...limb, blend: 0.06 * soft - 0.085 * cub })
      f.cone(J([740, 786, 86 * s, 20], [0.05, 0.34, 0.5 * s, 0.22]), J([768, 822, 86 * s, 12], [0.1, 0.2, 0.51 * s, 0.18]), { ...limb, blend: 0.035 * soft })
      f.cone(J([770, 832, 86 * s, 14], [0.1, 0.21, 0.51 * s, 0.2]), J([744, 886, 90 * s, 17], [0.02, 0.16, 0.51 * s, 0.165]), { ...limb, blend: 0.05 * soft })
      f.cone(J([768, 836, 86 * s, 10], [0.12, 0.19, 0.51 * s, 0.18]), J([758, 892, 90 * s, 12], [0.12, 0.15, 0.51 * s, 0.15]), { ...limb, blend: 0.03 * soft })
      foot(f, s)
    }
  }
  // Three fingers and a thumb hang relaxed in front of the thighs.
  function finger(i: number, s: number): V[] {
    if (i === 3)
      return [
        AP([634, 692, 84 * s], [-0.27, 0.97, 0.79 * s]),
        AP([628, 714, 74 * s], [-0.34, 0.91, 0.76 * s]),
        AP([632, 733, 69 * s], [-0.38, 0.87, 0.75 * s]),
      ]
    const z = (108 - 12 * i) * s,
      w = 0.97 - 0.078 * i
    return [
      AP([626 - 2 * i, 700, z], [-0.31, 0.98, w * s]),
      AP([608 - 4 * i + 3 * i * i, 722 + 3 * i, z + 2 * s], [-0.42, 0.92, (w + 0.01) * s]),
      AP([612 - 4 * i + 3 * i * i, 746 + 2 * i, z - 5 * s], [-0.465, 0.85, w * s]),
    ]
  }
  // Small and stubby at first.
  const thick = (own: number, young: number) => own + (young / 0.00888 - own) * cub
  function hand(f: Field, s: number) {
    const palm = { part: PART.paw, scale: 0.04 }
    f.cone(AJ([640, 681, 97 * s, 11.5], [-0.2, 1.02, 0.91 * s, 0.13]), AJ([626, 700, 98 * s, 12], [-0.3, 0.98, 0.89 * s, 0.135]), { ...palm, blend: 0.05 - 0.028 * cub })
    f.cone(AJ([627, 700, 88 * s, 8.5], [-0.31, 0.97, 0.83 * s, 0.1]), AJ([624, 701, 107 * s, 8.5], [-0.31, 0.97, 0.95 * s, 0.1]), { ...palm, blend: 0.04 })
    for (let i = 0; i < 4; i++) {
      const [a, b, c] = finger(i, s)
      f.cone(j(...a, thick(7.6, 0.068)), j(...b, thick(6.8, 0.064)), { ...palm, blend: 0.025 })
      f.ball(j(...b, thick(7.2, 0.064)), { ...palm, blend: 0.02 })
      f.cone(j(...b, thick(6.6, 0.062)), j(...c, thick(5, 0.05)), { ...palm, blend: 0.02 })
    }
  }
  function toe(i: number, s: number): V[] {
    const G = (own: V, young: V) => g([...own, 0], [...young, 0]).slice(0, 3) as V
    if (i === 3)
      return [
        G([752, 894, 78 * s], [0.06, 0.12, 0.46 * s]),
        G([762, 900, 66 * s], [0.02, 0.1, 0.42 * s]),
        G([768, 904, 58 * s], [-0.02, 0.09, 0.42 * s]),
      ]
    const spread = i - 1
    return [
      G([722, 898, (92 + spread * 10) * s], [-0.12, 0.12, (0.53 + spread * 0.11) * s]),
      G([688 + 7 * Math.abs(spread), 899, (96 + spread * 23) * s], [-0.27 + 0.03 * Math.abs(spread), 0.105, (0.54 + spread * 0.15) * s]),
      G([660 + 11 * Math.abs(spread), 907, (99 + spread * 34) * s], [-0.37 + 0.05 * Math.abs(spread), 0.085, (0.55 + spread * 0.18) * s]),
    ]
  }
  function foot(f: Field, s: number) {
    const palm = { part: PART.paw, scale: 0.045 }
    f.cone(J([748, 892, 90 * s, 17], [0.06, 0.15, 0.51 * s, 0.155]), J([716, 899, 93 * s, 14], [-0.1, 0.13, 0.53 * s, 0.15]), { ...palm, blend: 0.06 })
    for (let i = 0; i < 4; i++) {
      const [a, b, c] = toe(i, s),
        r = i === 3 ? 0.55 : 1
      f.cone(j(...a, thick(12, 0.105) * r), j(...b, thick(11.5, 0.098) * r), { ...palm, blend: 0.035 })
      f.cone(j(...b, thick(11.5, 0.098) * r), j(...c, thick(7.4, 0.075) * r), { ...palm, blend: 0.025 })
    }
  }

  const scute = (s: { part: number }) => s.part === PART.limb || s.part === PART.paw
  const coat: Body['coat'] = {
    // Fresh scales are small, and stay so until they cover him.
    size: (p, n, s) => (s.scale < 0.062 ? 0 : s.scale * (1 - 0.42 * step(youth, 0.4, 0.66))),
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
  const nail = (t: number): Rgb => mixC(mixC(P.claw, hex('9a938a'), t ** 2 * 0.7), mixC(hex('8a5a34'), hex('5c3a22'), t), cub)
  function ornaments(out: Hide, f: Field) {
    for (const s of [1, -1]) {
      // Silver blades behind the elbow.
      for (let i = 0; i < 4; i++)
        spike(
          out,
          f,
          at(...A(714 - 11 * i, 628 + 11 * i, 99 * s)),
          [0.86, 0.5 - 0.14 * i, 0.28 * s],
          (0.27 - 0.05 * i) * spikes * (1 - cub),
          (0.056 - 0.007 * i) * (1 - cub),
          [0, 0.4, 0],
          silver,
        )
      for (let i = 0; i < 4; i++) {
        const neat = 1 - 0.36 * cub
        talon(out, finger(i, s), (i === 3 ? 0.13 : 0.16) * neat, 0.036, [0.25, -1, -0.12 * s], [0.75, -0.2, 0])
        const [, b, c] = toe(i, s)
        const dir = i === 3 ? ([0.7, -0.1, -0.7 * s] as V) : unit([-1, 0.12, (i - 1) * 0.3 * s])
        talon(out, [b, c], (i === 3 ? 0.11 * (1 - cub) : 0.25) * neat, (i === 3 ? 0.032 : 0.056) * (1 - 0.12 * cub), dir, [0, -0.75, 0])
      }
    }
    if (cub) thornlets(out, f, kit, spine)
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

  // The way down the back, over the tail.
  const P3 = (own: number[], young: number[]) => at(...(g([...own, 0, 0], [...young, 0, 0]).slice(0, 3) as V))
  const spine = [
    near(-34, -26),
    near(0, -6),
    P3([698, 420], [0.12, 1.9]),
    P3([700, 490], [0.18, 1.6]),
    P3([716, 560], [0.22, 1.3]),
    P3([740, 640], [0.26, 1.02]),
    P3([780, 696], [0.36, 0.78]),
    ...swing([[780, 696, 0], [850, 760, 0], [918, 824, 6], [970, 868, 38], [986, 886, 92], [905, 893, 146]], -8).slice(1).map((p) => at(...p)),
  ]
  const wide = [0.8, 0.82, 0.86, 0.84, 0.74, 0.56, 0.7, 0.86, 0.9, 0.9, 0.85]
  const round = [1.05, 1.0, 0.98, 0.98, 1.0, 1.02, 1.0, 1.0, 1.08, 1.14, 1.1]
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
        P3([680, 372], [-0.05, 2.05]),
        P3([684, 432], [-0.05, 1.86]),
        P3([666, 500], [-0.06, 1.66]),
        P3([668, 560], [-0.08, 1.42]),
        P3([690, 630], [-0.1, 1.12]),
        P3([735, 696], [-0.02, 0.86]),
        P3([782, 734], [0.24, 0.7]),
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
      wide: wide.map((w, i) => w + (round[i] - w) * cub),
      bands: 40,
      chevron: 2.9,
      lift: 0.8,
    },
    spine: {
      path: spine,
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
      [
        'hind',
        [
          g([768, 690, 40, 0], [0.2, 0.7, 0.3, 0]),
          g([702, 772, 82, 0], [-0.02, 0.4, 0.5, 0]),
          g([770, 831, 86, 0], [0.1, 0.21, 0.51, 0]),
          g([716, 899, 93, 0], [-0.1, 0.13, 0.53, 0]),
          g([660, 907, 99, 0], [-0.37, 0.085, 0.55, 0]),
        ].map((p) => p.slice(0, 3) as V),
      ],
      ['arm', [AP([686, 536, 72], [0.03, 1.46, 0.42]), AP([708, 622, 93], [0.09, 1.18, 0.945]), AP([639, 682, 97], [-0.18, 1.04, 0.94]), AP([626, 700, 98], [-0.3, 0.98, 0.89]), AP([612, 746, 90], [-0.465, 0.85, 0.88])]],
    ],
    tip: 0.09,
    bareTail: d.element === 4 && youth < 0.5 ? [2] : [],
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
  cub: { perched: true, head: 0.92, seat: [0.24, -0.5], wing: [775, 555, 40] },
  build,
}
