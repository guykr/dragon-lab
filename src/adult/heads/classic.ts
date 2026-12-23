import type { Field } from '../../field.ts'
import type { V } from '../../mesh.ts'
import { add, dim, mixC, mixV, step, thorn, unit, type Hide, type Rgb } from '../../plating.ts'
import { hex } from '../tones.ts'
import { lingering, milk } from '../youth.ts'
import { earFin, frill } from '../finery.ts'
import { fan } from '../webs.ts'
import { PART, type Coating, type Head, type HeadPlan, type Kit } from '../types.ts'

const eye: V = [589, 358.5, 26.5]

// Classic: a long, clean dragon's head with a closed smirk.
// Landmarks come from docs/references/adult-tide-turnaround.png.
function build(kit: Kit): Head {
  const { h, hj, hk, age, palette: P, spike, bone, spikes } = kit
  const lead = lingering(kit),
    smile = 4 * lead
  // Its cheeks stay as pale as a cub's, below a line from the nostril to the frill.
  const cheeks = (q: V) => 0.85 * lead * step(q[1] + 0.27 * (q[0] - 530), 388, 402)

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
      f.cone(hj(528, 403.5, z(5), 3.4), hj(557, 397 - smile, z(15), 3.6), { ...face, blend: 0.03 })
      f.cone(hj(557, 397 - smile, z(15), 3.6), hj(585, 383.5 - 1.5 * smile, z(27), 4), { ...face, blend: 0.03 })
      f.cone(hj(585, 383.5 - 1.5 * smile, z(27), 4), hj(626, 369 - 2 * smile, z(42), 5.5), { ...face, blend: 0.03 })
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
      f.cone(hj(525, 391, z(11), 2.6), hj(535, 382, z(19), 4), { ...face, blend: 0.012, cut: true })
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
      f.cone(hj(628, 381 - 2 * smile, 41 * s, 5), hj(586, 395.5 - 1.5 * smile, 26 * s, 3.6), { ...face, blend: 0.025 })
      f.cone(hj(586, 395.5 - 1.5 * smile, 26 * s, 3.6), hj(558, 408 - smile, 14 * s, 3.2), { ...face, blend: 0.025 })
      f.cone(hj(558, 408 - smile, 14 * s, 3.2), hj(533, 412.5, 4 * s, 3), { ...face, blend: 0.025 })
    }
    f.cone(hj(632, 372, 0, 18), hj(541, 402, 0, 5), { ...face, blend: 0.012, cut: true, squash: [[0, 0, 1], 1.7] })
  }

  const inside = hex('4d2630')
  const nostril = (q: V) => Math.hypot((q[0] - 530.5) * 0.7, q[1] - 387, Math.abs(q[2]) - 14.5)
  // Lip line on the profile: a long smile.
  const lip = (x: number) => 409 - 6.5 * step(x, 528, 560) - 29 * step(x, 548, 634) ** 1.15
  const palate = (n: V, q: V) =>
    n[1] < -0.35 && q[0] > 530 && q[0] < 628 && q[1] > lip(q[0]) - 5 && Math.abs(q[2]) < 40 - 0.36 * (620 - q[0])
  const paint: Coating['paint'] = (p, n, s, q, open) => {
    const lit = step(open, 0.4, 0.96)
    // Pale muzzle and jaw, darker crown.
    const muzzle = step(-q[0], -600, -540)
    let top = mixC(mixC(P.deep, P.skin, 0.15 + 0.85 * lit), P.warm, lit * (0.42 + 0.4 * muzzle))
    if (lead) top = mixC(top, dim(mixC(P.skin, P.tip, 0.12), 0.7 + 0.35 * lit), 0.7 * lead)
    top = mixC(top, P.belly, 0.4 * lit * step(q[1], lip(q[0]) - 16, lip(q[0]) + 6))
    top = mixC(top, P.deep, 0.3 * step(-q[1], -335, -308))
    // Kohl around the eye and along the mouth.
    const eye = Math.hypot((q[0] - 587) * 0.6, q[1] - 358 + (q[0] - 587) * 0.27) + (Math.abs(q[2]) < 16 ? 9 : 0)
    top = mixC(top, dim(P.deep, 0.7), 0.75 * (1 - 0.6 * lead) * (1 - step(eye, 5, 11)))
    if (lead) top = mixC(top, dim(P.belly, 0.72 + 0.28 * lit), cheeks(q))
    return { top, groove: mixC(dim(P.deep, 0.6), top, 0.2), edge: mixC(top, P.tip, 0.4) }
  }
  const base: Head['base'] = (p, n, s, q) => {
    if (nostril(q) < 4.2) return dim(P.deep, 0.25)
    if (palate(n, q) && (kit.youth < 0.3 || q[0] < 590)) return dim(inside, 0.5)
  }
  const mouthSide = (n: V, q: V) =>
    n[1] > 0.2 && q[1] < lip(q[0]) + 14 && Math.abs(q[2]) < 38 - 0.36 * (620 - q[0])
  const jawCoat: Coating = {
    size: () => 0,
    paint: (p, n, s, q, open) => {
      const lit = step(open, 0.35, 0.95)
      const top = mixC(mixC(P.deep, P.skin, 0.15 + 0.85 * lit), P.warm, 0.65 * lit)
      const own = mixC(top, P.belly, 0.35 * lit + 0.35 * step(-n[1], 0.3, 0.9))
      return { top: lead ? mixC(own, dim(P.belly, 0.72 + 0.28 * lit), cheeks(q)) : own, groove: mixC(P.deep, dim(P.belly, 0.5), lead * 0.7) }
    },
    base: (p, n, s, q) => (mouthSide(n, q) ? inside : undefined),
  }

  // The horns of a young swimmer still have the blue of the fins they grew from.
  const blue = kit.plan.fins ? 0.6 * step(kit.youth, 0.4, 0.66) : 0
  const silver = (t: number): Rgb => mixC(mixC(dim(P.horn, 0.62), mixC(P.horn, P.tip, 0.45), t ** 0.7), mixC(P.skin, P.deep, 0.5 * t), blue)
  const ivory = (t: number): Rgb => mixC(hex('cfcab8'), hex('f3efdf'), step(t, 0, 0.45))

  // Long horns, keeled in front, with a few old growth steps.
  function scimitar(out: Hide) {
    const horns = kit.crown
    for (const s of [1, -1]) {
      const H = (x: number, y: number, z: number) =>
        h(646 + (x - 646) * horns, 316 + (y - 316) * horns + 14 * kit.youth, s * (30 + (z - 30) * horns))
      // Swimmers hatch with soft, ear-like fins that turn to horn.
      const fin = kit.plan.fins ? Math.max(kit.cub, 0.24 * step(kit.youth, 0.4, 0.66)) : 0
      const hr = hk * (0.55 + 0.45 * horns) * (1 + 0.2 * kit.cub)
      const path = [H(634, 326, 27), H(664, 299, 42), H(702, 274, 58), H(744, 248, 71), H(778, 224, 76), H(799, 208, 73)],
        thick = [16, 16.5, 15, 11, 5.6, 0.3].map((r) => r * hr)
      if (fin) {
        earFin(out, kit, s, fin, { path, r: thick, color: silver })
        continue
      }
      thorn(
        out,
        path,
        thick,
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
    }
  }
  function ornaments(out: Hide, f: Field) {
    const bald = kit.plan.fins && kit.cub === 1
    for (const s of [1, -1]) {
      // Webbed cheek frill.
      const web = kit.plan.fins
      const F = (x: number, y: number, z: number) => h(x, y, z * s)
      const root = (x: number, y: number, z: number) => {
        const p = f.settle(F(x, y, z))
        return add(p, f.normal(...p), -4 * hk)
      }
      const grow = (0.45 + 0.55 * age) * (web ? 1 : 0.62)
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
      if (web && kit.cub) frill(out, f, kit, s, rays, [6 * hk, 0, -7 * hk * s])
      else rays.forEach((r, i) =>
        thorn(out, r, [5.8 - 0.6 * i, 3.4 - 0.35 * i, 0].map((x) => x * hk), web ? (t) => mixC(mixC(P.skin, P.warm, 0.5), P.tip, t) : silver, {
          steps: 10,
          sides: 7,
          finish: web ? 'slick' : 'claw',
          anchor: r[0],
        }),
      )
      if (web && !kit.cub)
        fan(
          out,
          rays,
          [6 * hk, 0, -7 * hk * s],
          (u, v) => mixC(mixC(P.skin, P.warm, 0.5), mixC(P.web, hex('8f9ccf'), 0.55), 0.2 + 0.6 * step(v, 0.1, 0.8)),
          { scallop: 0.34, preview: kit.preview },
        )
      // Spines below the frill and along the jaw muscle, none of which a cub has.
      if (!kit.cub) for (const [x, y, zz, len, r] of [
        [640, 384, 44, 26, 4.4],
        [630, 389, 43, 20, 3.8],
        [646, 372, 48, 15, 3.4],
        [634, 372, 47, 11, 3],
        [622, 374, 45, 8, 2.6],
        [640, 360, 48, 11, 3],
      ])
        spike(out, f, h(x, y, zz * s), [0.84, -0.32, 0.45 * s], len * hk * spikes, r * hk, [0.2, 0.1, 0])
      // Ragged brow and a fringe of points under the eye.
      for (let i = kit.cub ? 7 : 0; i < 7; i++) {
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
      for (let i = bald ? 5 : 0; i < 5; i++) {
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
      teeth(out, s, false)
    }
    // Center line of the crest.
    for (let i = bald ? 6 : 0; i < 6; i++) {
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
  }
  function teeth(out: Hide, s: number, lower: boolean) {
    const n = 15
    if (age < 0.45) return
    for (let i = lower ? 2 : 0; i < n; i++) {
      const t = i / (n - 1)
      const x = 530 + 72 * t,
        z = 4 + 27 * t ** 0.95
      const L = (i === 1 || i === 4 ? 7.6 : 5 + 0.8 * Math.sin(i * 2.4)) * hk * (lower ? 0.8 : 1) * milk(age)
      const o = h(x, lip(x) + (lower ? 3.5 : -2.5), s * (z + (lower ? 0.6 : 1.6)))
      const dir: V = [0.08, lower ? 1 : -1, 0.05 * s]
      thorn(out, [add(o, unit(dir), -1.5 * hk), add(o, dir, L * 0.5), add(o, dir, L)], [1.8 * hk, 1.4 * hk, 0], ivory, {
        steps: 4,
        sides: 5,
      })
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

  return {
    skull,
    jaw,
    hinge: [640, 374],
    bite: 0.15,
    shut: 0.07,
    cheek: [612 + 4 * lead, 383 - 9 * lead, 29, 15 - 2 * lead],
    eye: { at: eye, r: 8.8 * (1 + 0.16 * lead), tilt: 0.3, open: [0.36, 0.56], glow: 1.5 },
    paint,
    base,
    jawCoat,
    ornaments,
    jawOrnaments,
    seat: { horn: [642, 320, 28], ear: [652, 336, 40], brow: [600, 322, 0], back: [664, 314, 0], u: 1.48 },
    scimitar,
    rooted: !!kit.plan.fins && !!kit.cub,
  }
}

export const classic: HeadPlan = {
  k: 0.0074,
  nape: [676, 352],
  girth: 0.25,
  eye,
  box: [505, 745, 260, 450, 62],
  portrait: [618, 344, 112],
  build,
}
