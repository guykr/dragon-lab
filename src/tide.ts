import { PART, hex, rgb, type Coating, type Kit, type Palette, type Sculpt, type Sheet } from './adult.ts'
import type { Style } from './dragon.ts'
import type { DNA } from './dna.ts'
import type { Field } from './field.ts'
import type { V } from './mesh.ts'
import { add, curve, dim, mixC, mixV, spiker, step, thorn, unit, type Hide, type Rgb } from './plating.ts'

// Skipper, grown: an upright, long-necked wader with a webbed cheek frill.
// Landmarks come from docs/references/adult-tide-turnaround.png.
const sheet: Sheet = { k: 0.0074, x0: 700, ground: 915, nape: [676, 352], chest: [672, 548] }

function palette(d: DNA, c: Style, age: number): Palette {
  const water = d.element === 4
  const skin = rgb(c.skin),
    dark = rgb(c.dark),
    light = rgb(c.light)
  const base: Palette = {
    skin,
    deep: mixC(dark, skin, 0.3),
    warm: mixC(skin, light, 0.4),
    belly: rgb(c.belly),
    shade: mixC(rgb(c.belly), dark, 0.55),
    horn: hex('939eb2'),
    tip: mixC(light, hex('ffffff'), 0.25),
    claw: hex('45464c'),
    web: mixC(skin, light, 0.5),
    bone: mixC(dark, skin, 0.6),
    glow: rgb(c.accent),
  }
  if (!water) return base
  const native: Palette = {
    skin: hex('2c70a8'),
    deep: hex('123a5c'),
    warm: hex('58a6d4'),
    belly: hex('a4c6c8'),
    shade: hex('44747f'),
    horn: hex('8f9cb2'),
    tip: hex('acd9ef'),
    claw: hex('45464c'),
    web: hex('62b7c2'),
    bone: hex('3a7fa8'),
    glow: hex('7fdcff'),
  }
  return Object.fromEntries(
    Object.entries(native).map(([key, v]) => [
      key,
      mixC(base[key as keyof Palette], v, (d.echo === undefined ? 1 : 0.55) * (0.5 + 0.5 * age)),
    ]),
  ) as unknown as Palette
}

function build(kit: Kit): Sculpt {
  const { at, j, h, hj, hk, d, age, palette: P, rng } = kit
  const horns = (d.horns / 92) ** 0.6 * (0.45 + 0.55 * age)
  const spikes = 0.35 + 0.65 * age

  function body(f: Field) {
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
    const tail = [
      j(785, 724, 0, 55),
      j(850, 775, 0, 44),
      j(918, 834, 6, 32),
      j(968, 876, 38, 23),
      j(985, 893, 92, 17),
      j(905, 899, 146, 13.5),
      j(824, 905, 178, 8.5),
      j(764, 911, 192, 1.5),
    ]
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
      f.cone(j(678, 556, 80 * s, 26), j(706, 620, 92 * s, 18), { ...limb, blend: 0.04, scale: 0.085 })
      f.cone(j(696, 556, 80 * s, 19), j(712, 612, 92 * s, 15), { ...limb, blend: 0.035, scale: 0.07 })
      f.cone(j(706, 624, 94 * s, 19), j(638, 682, 97 * s, 11.5), { ...limb, blend: 0.045, scale: 0.072 })
      f.cone(j(696, 638, 100 * s, 15), j(664, 662, 101 * s, 11), { ...limb, blend: 0.03, scale: 0.072 })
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
    skull(f)
  }

  // Three fingers and a thumb hang relaxed in front of the thighs.
  function finger(i: number, s: number): V[] {
    if (i === 3)
      return [
        [634, 692, 84 * s],
        [628, 714, 74 * s],
        [632, 733, 69 * s],
      ]
    const z = (108 - 12 * i) * s
    return [
      [626 - 2 * i, 700, z],
      [608 - 4 * i + 3 * i * i, 722 + 3 * i, z + 2 * s],
      [612 - 4 * i + 3 * i * i, 746 + 2 * i, z - 5 * s],
    ]
  }
  function hand(f: Field, s: number) {
    const palm = { part: PART.paw, scale: 0.04 }
    f.cone(j(640, 681, 97 * s, 11.5), j(626, 700, 98 * s, 12), { ...palm, blend: 0.05 })
    f.cone(j(627, 700, 88 * s, 8.5), j(624, 701, 107 * s, 8.5), { ...palm, blend: 0.04 })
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

  function skull(f: Field) {
    const face = { part: PART.head, scale: 0.035, blend: 0.045, flow: [1, -0.25, 0] as V }
    f.cone(hj(664, 344, 0, 33), hj(622, 338, 0, 27), { ...face, blend: 0.1, squash: [[0, 0, 1], 1.16] })
    // Long slope from the crown to the nose.
    f.cone(hj(616, 334, 0, 22), hj(566, 362, 0, 12), { ...face, squash: [[0, 0, 1], 1.3] })
    for (const s of [1, -1]) {
      const z = (n: number) => n * s
      f.cone(hj(606, 358, z(12), 20), hj(542, 387, z(6), 10), { ...face, blend: 0.05 })
      f.cone(hj(614, 368, z(21), 17), hj(540, 394, z(6), 9.5), { ...face, blend: 0.05 })
      // Raised nostril rims at the end of a dished bridge.
      f.ball(hj(535, 384, z(10), 8.6), { ...face, blend: 0.025 })
      // The upper lip curls up into the cheek.
      f.cone(hj(528, 403.5, z(5), 3.4), hj(557, 397, z(15), 3.6), { ...face, blend: 0.03 })
      f.cone(hj(557, 397, z(15), 3.6), hj(585, 383.5, z(27), 4), { ...face, blend: 0.03 })
      f.cone(hj(585, 383.5, z(27), 4), hj(626, 369, z(42), 5.5), { ...face, blend: 0.03 })
      f.cone(hj(622, 358, z(34), 17), hj(652, 366, z(36), 20), { ...face, blend: 0.06 })
      // Cheekbone below the eye.
      f.cone(hj(566, 370, z(20), 3.6), hj(596, 370, z(35), 5), { ...face, blend: 0.022 })
      f.cone(hj(596, 370, z(35), 5), hj(632, 352, z(45), 7), { ...face, blend: 0.03 })
      // Heavy brow plate.
      f.cone(hj(588, 342, z(18), 12), hj(620, 325, z(29), 16), { ...face, blend: 0.045 })
      f.cone(hj(563, 360, z(17), 2.4), hj(584, 347.5, z(33), 5.4), { ...face, blend: 0.03 })
      f.cone(hj(584, 347.5, z(33), 5.4), hj(616, 332, z(45), 3.6), { ...face, blend: 0.035 })
      // Almond eye opening.
      f.cone(hj(573, 361.5, z(26), 4), hj(599, 354.5, z(41), 5), { ...face, blend: 0.012, cut: true })
      // Folds under the cheekbone and behind the nostril.
      f.cone(hj(546, 388, z(20), 2.6), hj(572, 383, z(33), 2.4), { ...face, blend: 0.03, cut: true })
      f.cone(hj(526, 391, z(11), 2), hj(536, 382, z(18.5), 3), { ...face, blend: 0.012, cut: true })
      // Forehead ribs.
      f.cone(hj(576, 351, z(8), 1.8), hj(618, 311, z(17), 2.6), { ...face, blend: 0.03 })
    }
    f.cone(hj(539, 392, 0, 12), hj(530, 401, 0, 6.5), { ...face, blend: 0.03, squash: [[0, 0, 1], 1.2] })
    f.cone(hj(546, 373, 0, 2.2), hj(570, 353, 0, 2.6), { ...face, blend: 0.03 })
    f.cone(hj(570, 353, 0, 2.6), hj(622, 308, 0, 3.4), { ...face, blend: 0.03 })
    // Room for the lower jaw.
    f.cone(hj(531, 419, 0, 9), hj(598, 404, 0, 17), { ...face, blend: 0.012, cut: true, squash: [[0, 0, 1], 1.75] })
  }
  function jaw(f: Field) {
    const face = { part: PART.head, scale: 0.035, blend: 0.045, flow: [1, 0.1, 0] as V }
    f.cone(hj(640, 392, 0, 19), hj(540, 412.5, 0, 6), { ...face, squash: [[0, 0, 1], 1.5] })
    f.ball(hj(535, 411.5, 0, 6), { ...face, squash: [[0, 0, 1], 1.3] })
    for (const s of [1, -1]) {
      f.cone(hj(642, 383, 32 * s, 17), hj(586, 402, 19 * s, 9.5), face)
      f.cone(hj(586, 402, 19 * s, 9.5), hj(538, 412, 6.5 * s, 5.8), face)
      // Lower lip follows the curl of the upper one.
      f.cone(hj(628, 381, 41 * s, 5), hj(586, 395.5, 26 * s, 3.6), { ...face, blend: 0.025 })
      f.cone(hj(586, 395.5, 26 * s, 3.6), hj(558, 408, 14 * s, 3.2), { ...face, blend: 0.025 })
      f.cone(hj(558, 408, 14 * s, 3.2), hj(533, 412.5, 4 * s, 3), { ...face, blend: 0.025 })
    }
    f.cone(hj(632, 372, 0, 18), hj(541, 402, 0, 5), { ...face, blend: 0.012, cut: true, squash: [[0, 0, 1], 1.7] })
  }

  const inside = hex('4d2630')
  const nostril = (q: V) => Math.hypot((q[0] - 530.5) * 0.7, q[1] - 387, Math.abs(q[2]) - 14.5)
  // Lip line on the profile: a long smile.
  const lip = (x: number) => 409 - 6.5 * step(x, 528, 560) - 29 * step(x, 548, 634) ** 1.15
  const palate = (n: V, q: V) =>
    n[1] < -0.35 && q[0] > 530 && q[0] < 628 && q[1] > lip(q[0]) - 5 && Math.abs(q[2]) < 40 - 0.36 * (620 - q[0])
  const scute = (s: { part: number }) => s.part === PART.limb || s.part === PART.paw
  const coat: Coating = {
    size: (p, n, s) => (s.part === PART.head || s.scale < 0.062 ? 0 : s.scale),
    paint(p, n, s, q, open) {
      const back = step(n[0], 0.1, 0.95) * (scute(s) ? 0.35 : 1)
      const v = 0.5 + 0.5 * Math.sin(p[0] * 4.1 + Math.sin(p[1] * 3.3) * 1.7 + p[2] * 3.7)
      const lit = step(open, 0.4, 0.96)
      let top = mixC(P.deep, P.skin, 0.12 + 0.88 * lit)
      top = mixC(top, P.warm, lit * (0.08 + 0.5 * v) * (1 - back))
      top = mixC(top, P.deep, 0.5 * back + 0.3 * step(-n[1], 0, 0.9))
      let groove = mixC(dim(P.deep, 0.6), top, 0.2)
      if (s.part === PART.head) {
        // Pale teal muzzle and jaw, darker crown.
        const muzzle = step(-q[0], -600, -540)
        top = mixC(mixC(P.deep, P.skin, 0.15 + 0.85 * lit), P.warm, lit * (0.42 + 0.4 * muzzle))
        top = mixC(top, P.belly, 0.4 * lit * step(q[1], lip(q[0]) - 16, lip(q[0]) + 6))
        top = mixC(top, P.deep, 0.3 * step(-q[1], -335, -308))
        // Kohl around the eye and along the mouth.
        const eye = Math.hypot((q[0] - 587) * 0.6, q[1] - 358 + (q[0] - 587) * 0.27) + (Math.abs(q[2]) < 16 ? 9 : 0)
        top = mixC(top, dim(P.deep, 0.7), 0.75 * (1 - step(eye, 5, 11)))
      }
      return { top, groove, edge: mixC(top, P.tip, 0.4) }
    },
    base(p, n, s, q) {
      if (s.part !== PART.head) return
      if (nostril(q) < 3.2) return hex('0b1720')
      if (palate(n, q)) return dim(inside, 0.5)
    },
  }
  const mouthSide = (n: V, q: V) =>
    n[1] > 0.2 && q[1] < lip(q[0]) + 14 && Math.abs(q[2]) < 38 - 0.36 * (620 - q[0])
  const jawCoat: Coating = {
    size: () => 0,
    paint: (p, n, s, q, open) => {
      const lit = step(open, 0.35, 0.95)
      const top = mixC(mixC(P.deep, P.skin, 0.15 + 0.85 * lit), P.warm, 0.65 * lit)
      return { top: mixC(top, P.belly, 0.35 * lit + 0.35 * step(-n[1], 0.3, 0.9)), groove: P.deep }
    },
    base: (p, n, s, q) => (mouthSide(n, q) ? inside : undefined),
  }

  const bone = (t: number): Rgb => mixC(mixC(P.deep, P.skin, 0.6), P.tip, t ** 0.8)
  const silver = (t: number): Rgb => mixC(dim(P.horn, 0.62), mixC(P.horn, P.tip, 0.45), t ** 0.7)
  const ivory = (t: number): Rgb => mixC(hex('b0a98f'), hex('f3efdf'), step(t, 0, 0.45))
  const nail = (t: number): Rgb => mixC(P.claw, hex('9a938a'), t ** 2 * 0.7)
  const spike = spiker(rng, bone)

  // Skin stretched over bony rays, scalloped between their tips.
  function fan(out: Hide, rays: V[][], sag: V, color: (u: number, v: number) => Rgb, scallop = 0.3) {
    const lines = rays.map((r) => curve(r))
    const U = kit.preview ? 5 : 11,
      N = kit.preview ? 5 : 10
    for (let i = 1; i < lines.length; i++) {
      const pos: number[] = [],
        uv: number[] = [],
        idx: number[] = [],
        col: Rgb[] = []
      for (let a = 0; a <= U; a++)
        for (let b = 0; b <= N; b++) {
          const u = a / U,
            arch = Math.sin(Math.PI * u)
          const v = (b / N) * (0.95 - scallop * arch ** 0.75)
          const p = mixV(
            lines[i - 1].getPoint(v).toArray() as V,
            lines[i].getPoint(v).toArray() as V,
            u,
          )
          pos.push(...add(p, sag, arch * v))
          uv.push(i + u * 0.99, v)
          col.push(color(u, b / N))
          const k = a * (N + 1) + b
          if (a && b) idx.push(k - N - 2, k - N - 1, k, k - N - 2, k, k - 1)
        }
      out.put('sail', pos, idx, (k) => col[k], { uv, anchor: rays[0][0] })
    }
  }

  function ornaments(out: Hide, f: Field) {
    for (const s of [1, -1]) {
      // Long silver horns, keeled in front, with a few old growth steps.
      const H = (x: number, y: number, z: number) =>
        h(646 + (x - 646) * horns, 316 + (y - 316) * horns, s * (30 + (z - 30) * horns))
      const hr = hk * (0.55 + 0.45 * horns)
      thorn(
        out,
        [H(634, 326, 27), H(664, 299, 42), H(702, 274, 58), H(744, 248, 71), H(778, 224, 76), H(799, 208, 73)],
        [16, 16.5, 15, 11, 5.6, 0.3].map((r) => r * hr),
        (t, a) => dim(silver(step(t, 0.15, 0.95)), 0.86 + 0.16 * Math.abs(Math.cos(a)) + 0.05 * Math.sin(a * 9 + t * 14)),
        {
          sides: kit.preview ? 8 : 16,
          steps: kit.preview ? 16 : 56,
          rings: 6,
          ringDepth: 0.06,
          keel: 0.24,
          flat: 0.82,
          anchor: h(640, 322, 26 * s),
        },
      )
      // Webbed cheek frill.
      const F = (x: number, y: number, z: number) => h(x, y, z * s)
      const root = (x: number, y: number, z: number) => {
        const p = f.settle(F(x, y, z))
        return add(p, f.normal(...p), -4 * hk)
      }
      const grow = 0.45 + 0.55 * age
      const ray = (a: V, x: number, y: number, z: number, bow: number): V[] => {
        const tip = mixV(a, F(x, y, z), grow)
        const mid = add(mixV(a, tip, 0.52), [0, bow * hk, 2 * hk * s])
        return [a, mid, tip]
      }
      const rays = [
        ray(root(640, 338, 44), 736, 296, 88, -5),
        ray(root(646, 353, 47), 730, 347, 88, -3),
        ray(root(646, 367, 47), 706, 390, 78, 3),
        ray(root(640, 379, 45), 675, 408, 63, 4),
      ]
      rays.forEach((r, i) =>
        thorn(out, r, [5.8 - 0.6 * i, 3.4 - 0.35 * i, 0].map((x) => x * hk), (t) => mixC(mixC(P.skin, P.warm, 0.5), P.tip, t), {
          steps: 10,
          sides: 7,
          finish: 'slick',
          anchor: r[0],
        }),
      )
      fan(
        out,
        rays,
        [6 * hk, 0, -7 * hk * s],
        (u, v) => mixC(mixC(P.skin, P.warm, 0.5), hex('8fa6cf'), 0.2 + 0.6 * step(v, 0.1, 0.8)),
        0.34,
      )
      // Spines below the frill and along the jaw muscle.
      for (const [x, y, zz, len, r] of [
        [640, 384, 44, 26, 4.4],
        [630, 389, 43, 20, 3.8],
        [646, 372, 48, 15, 3.4],
        [634, 372, 47, 11, 3],
        [622, 374, 45, 8, 2.6],
        [640, 360, 48, 11, 3],
      ])
        spike(out, f, h(x, y, zz * s), [0.84, -0.32, 0.45 * s], len * hk * spikes, r * hk, [0.2, 0.1, 0])
      // Ragged brow and a fringe of points under the eye.
      for (let i = 0; i < 7; i++) {
        const t = i / 6
        spike(
          out,
          f,
          h(568 + 50 * t, 351.5 - 25 * t, (19 + 27 * t) * s),
          [0.82, 0.42, (0.2 + 0.2 * t) * s],
          (8 + 9 * t) * hk * spikes,
          (3 + 1.5 * t) * hk,
          [0.2, 0.2, 0],
        )
        spike(
          out,
          f,
          h(586 + 48 * t, 372 - 17 * t, (34 + 13 * t) * s),
          [0.9, -0.1 + 0.2 * t, 0.4 * s],
          (4 + 4 * t) * hk * spikes,
          (1.8 + 0.8 * t) * hk,
        )
      }
      // Small teeth on the crown between the horns.
      for (let i = 0; i < 5; i++) {
        const t = i / 4
        spike(
          out,
          f,
          h(582 + 50 * t, 341 - 33 * t, (9 + 9 * t) * s),
          [0.78, 0.6, 0.1 * s],
          (7 + 9 * t) * hk * spikes,
          (2.8 + 1.4 * t) * hk,
          [0.2, 0, 0],
        )
      }
      // Silver blades behind the elbow.
      for (let i = 0; i < 4; i++)
        spike(
          out,
          f,
          at(714 - 11 * i, 628 + 11 * i, 99 * s),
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
      teeth(out, s, false)
    }
    // Center line of the crest.
    for (let i = 0; i < 6; i++) {
      const t = i / 5
      spike(
        out,
        f,
        h(570 + 58 * t, 350 - 44 * t, 0),
        [0.74, 0.66, 0],
        (7 + 27 * t) * hk * spikes,
        (2.8 + 2.8 * t) * hk,
        [0.2, 0.15, 0],
        bone,
        0.5,
      )
    }
    if (d.element === 4) splash(out)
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
  function teeth(out: Hide, s: number, lower: boolean) {
    const n = 15
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1)
      const x = 530 + 72 * t,
        z = 4 + 27 * t ** 0.95
      const L = (i === 1 || i === 4 ? 7.6 : 5 + 0.8 * Math.sin(i * 2.4)) * hk * (lower ? 0.8 : 1)
      const o = h(x, lip(x) + (lower ? 3.5 : -2.5), s * (z + (lower ? 0.6 : 1.6)))
      const dir: V = [0.08, lower ? 1 : -1, 0.05 * s]
      thorn(out, [add(o, unit(dir), -1.5 * hk), add(o, dir, L * 0.5), add(o, dir, L)], [1.8 * hk, 1.4 * hk, 0], ivory, {
        steps: 4,
        sides: 5,
      })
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
          h(588 + 50 * t, 408 - 13 * t, (24 + 19 * t) * s),
          [0.85, -0.45 + 0.2 * t, 0.36 * s],
          (5 + 14 * t) * hk * spikes,
          (2.2 + 1.9 * t) * hk,
          [0.2, 0.1, 0],
        )
      }
      spike(out, f, h(556, 417, 11 * s), [0.45, -1, 0.15 * s], 11 * hk * spikes, 3 * hk, [0.3, 0, 0])
    }
    spike(out, f, h(547, 419, 0), [0.35, -1, 0], 19 * hk * spikes, 4.6 * hk, [0.35, 0, 0])
    thorn(
      out,
      [h(632, 385), h(600, 396), h(566, 405), h(545, 408)],
      [9, 9, 6, 1.5].map((r) => r * hk),
      () => hex('93505a'),
      { finish: 'slick', flat: 1.5, axis: [0, 0, 1], sides: 10, steps: 10 },
    )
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
        thorn(out, [add(c, [0, 1, 0], -r), c, add(c, [0, 1, 0], r)], [0, r, 0], () => tint(0.8), {
          finish: 'water',
          sides: 7,
          steps: 6,
          anchor: p,
        })
      }
    }
  }

  const web = (u: number, v: number, panel: number): Rgb => {
    const arch = Math.sin(Math.PI * u)
    // Teal light in the middle of each panel, lavender toward the body.
    const teal = arch * step(v, 0.15, 0.45) * (1 - 0.5 * step(v, 0.7, 1))
    const lilac = mixC(P.web, hex('8d90bd'), 0.6 * step(Math.sin(v * 5 + panel * 1.7 + u * 2), -0.3, 1))
    return mixC(mixC(P.bone, lilac, 0.25 + 0.55 * arch + 0.3 * v), mixC(P.web, P.tip, 0.2), 0.7 * teal)
  }

  return {
    finish: 'slick',
    body,
    jaw,
    hinge: [640, 374],
    bite: 0.15,
    eye: { at: [589, 358.5, 26.5], r: 8.8, tilt: 0.3, open: [0.52, 0.62], glow: 1.5, tint: hex('3f8fe8') },
    coat,
    jawCoat,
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
        at(845, 780),
        at(912, 836, 5),
        at(962, 876, 34),
        at(984, 894, 88),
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
      chevron: 2.3,
    },
    spine: {
      path: [
        h(642, 326),
        h(676, 346),
        at(698, 420),
        at(700, 490),
        at(716, 560),
        at(740, 640),
        at(780, 696),
        at(850, 760),
        at(918, 824, 6),
        at(970, 868, 38),
        at(986, 886, 92),
        at(905, 893, 146),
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
    tail: [
      at(775, 716),
      at(850, 775),
      at(918, 834, 6),
      at(968, 876, 38),
      at(985, 893, 92),
      at(905, 899, 146),
      at(824, 905, 178),
      at(764, 911, 192),
    ],
    ornaments,
    jawOrnaments,
    wing: {
      socket: [728, 508, 44],
      arm(f, w, k) {
        const J = (x: number, y: number, z: number, r: number) =>
          [...w(x, y, z), r * k] as [number, number, number, number]
        const skin = { part: PART.wing, blend: 0.08, scale: 0.056 }
        f.cone(J(716, 510, 34, 24), J(762, 496, 66, 21), skin)
        f.cone(J(762, 496, 66, 21), J(804, 478, 86, 15), skin)
        f.cone(J(744, 488, 60, 13), J(798, 468, 84, 10), { ...skin, blend: 0.03 })
        f.cone(J(804, 478, 86, 15), J(800, 408, 108, 16), skin)
        f.cone(J(800, 408, 108, 16), J(786, 336, 130, 11), skin)
        f.cone(J(812, 462, 90, 11), J(806, 392, 115, 9), { ...skin, blend: 0.03 })
        f.ball(J(787, 332, 130, 13), skin)
        f.cone(J(787, 332, 130, 11), J(775, 316, 130, 8), skin)
      },
      fingers: [
        [
          [787, 332, 130],
          [884, 386, 186],
          [958, 496, 213],
          [952, 740, 190],
        ],
        [
          [789, 334, 130],
          [858, 400, 165],
          [910, 505, 178],
          [912, 702, 152],
        ],
        [
          [790, 336, 130],
          [832, 420, 146],
          [864, 512, 148],
          [856, 642, 116],
        ],
      ],
      inner: [
        [792, 340, 129],
        [803, 408, 108],
        [806, 474, 87],
        [798, 530, 72],
        [794, 584, 58],
        [796, 640, 36],
      ],
      claws: 40,
      thickness: 8.6,
      knuckles: [0.33, 0.62],
      web,
      ornaments(out, w) {
        thorn(
          out,
          [w(778, 320, 130), w(767, 306, 129), w(752, 305, 127)],
          [7.5, 6, 0].map((r) => r * sheet.k * (0.6 + 0.4 * age)),
          nail,
          { steps: 10, sides: 9 },
        )
      },
    },
    still: { yaw: 0.05, pitch: 0, roll: 0 },
  }
}

export const tide = { sheet, palette, build, scale: 1, span: 78 }
