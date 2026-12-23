import type { Field, Joint } from '../../field.ts'
import type { V } from '../../mesh.ts'
import { add, cross, dim, dot, mixC, mixV, step, sub, thorn, unit, vane, type Hide, type Rgb } from '../../plating.ts'
import { lock } from '../pelt.ts'
import { hex } from '../tones.ts'
import { PART, type Coating, type Head, type HeadPlan, type Kit } from '../types.ts'

export const eye: V = [537, 519, 19.5]

// What the other faces change about the wolf. Everything else is shared.
export interface Breed {
  // The muzzle ahead of the eyes, relative to a grey wolf's. `rise` lifts the nose.
  muzzle?: { long: number; wide: number; deep: number; rise?: number }
  smile?: number // how far the corner of the mouth curls up the cheek
  ear?: { back: number; out: number; size: number }
  // A bill in place of the muzzle.
  billed?: boolean
  dress: (kit: Kit, look: Look) => {
    ornaments?: (out: Hide, f: Field) => void
    jawOrnaments?: (out: Hide, f: Field) => void
    scimitar?: (out: Hide, f: Field) => void
    mask?: (top: Rgb, q: V, n: V) => Rgb
  }
}
export interface Look {
  skull?: Field // set once the skull is sculpted
  dark: Rgb
  mid: Rgb
  pale: Rgb
  // One lock growing out of the skin nearest to a landmark.
  tuft: (out: Hide, f: Field, at: V, dir: V, length: number, width: number, opts?: { curl?: V; root?: Rgb; tip?: Rgb; kind?: number }) => void
}
export const seat: Head['seat'] = { horn: [586, 502, 15], ear: [582, 508, 30], brow: [556, 494, 0], back: [592, 502, 0], u: 0.98 }
// The nose of a wolf without pigment.
export const pink = hex('dca3a3')
const F = 530 // the muzzle starts ahead of this line

// The wolf's landmarks, bent to the muzzle of a breed, and back again for its colors.
function bend(kit: Kit, { long, wide, deep, rise = 0 }: NonNullable<Breed['muzzle']>) {
  const ahead = (x: number) => step(F + 6 - x, 0, 34)
  const to = (x: number, y: number, z: number): V => {
    const m = ahead(x)
    return [x < F ? F - (F - x) * long : x, y - (rise * Math.max(0, F - x)) / 50, z * (1 + (wide - 1) * m)]
  }
  const back = ([X, y, z]: V): V => {
    const x = X < F ? F - (F - X) / long : X
    return [x, y + (rise * Math.max(0, F - x)) / 50, z / (1 + (wide - 1) * ahead(x))]
  }
  const own: Kit = {
    ...kit,
    h: (x, y, z = 0) => kit.h(...to(x, y, z)),
    hj: (x, y, z, r) => kit.hj(...to(x, y, z), r * (1 + (deep - 1) * ahead(x))),
  }
  const finish = (head: Head): Head => ({
    ...head,
    paint: (p, n, s, q, open) => head.paint(p, n, s, back(q), open),
    base: (p, n, s, q) => head.base(p, n, s, back(q)),
    leather: (q) => head.leather!(back(q)),
    fur: (q) => head.fur!(back(q)),
    nap: (q) => head.nap!(back(q)),
    jawCoat: {
      size: (p, n, s, q) => head.jawCoat.size(p, n, s, back(q)),
      paint: (p, n, s, q, open) => head.jawCoat.paint(p, n, s, back(q), open),
      base: (p, n, s, q) => head.jawCoat.base!(p, n, s, back(q)),
    },
  })
  return { own, finish }
}

// How Wolfkin wear the Lynx face: a grey wolf's head. A straight, tapering muzzle
// breaks from the forehead in a clear stop, the mouth is shut and the ears stand.
function build(kit: Kit, breed?: Breed): Head {
  const { smile = 0, billed = false, ear: pose = { back: 0, out: 0, size: 1 } } = breed ?? {}
  const { h, hj, hk, d, age, youth, palette: P, preview, rng } = kit
  const fire = d.element === 1
  const black = hex('121012')
  // Without pigment the skin around the eyes and mouth is rosy.
  const albino = d.mutation === 'Albino',
    rims = albino ? hex('b9807f') : black

  // Edge of the upper lip, with half the width of the muzzle along it.
  const seam = (x: number) =>
    549 - smile * step(x, 526, 572) ** 1.3 + 2.2 * Math.exp(-(((x - 500) / 9) ** 2)) + (5.5 - 13 * youth) * step(x, 512, 546)
  const lipline = [[486, 4.8], [499, 8], [514, 11], [530, 14.5], [546, 18]]
  if (smile) lipline.push([558, 22], [570, 26.5])
  function skull(f: Field) {
    look.skull = f
    const face = { part: PART.head, scale: 0.035, blend: 0.05, flow: [1, 0.05, 0] as V }
    f.cone(hj(596, 526, 0, 27), hj(566, 515, 0, 24), { ...face, blend: 0.12, squash: [[0, 0, 1], 1.18] })
    // A broad, flat forehead that ends in the stop.
    f.cone(hj(564, 509, 0, 17), hj(541, 512, 0, 11), { ...face, squash: [[0, 0, 1], 1.5], flow: [1, 0.35, 0] })
    // A blunt face for a bill to grow from.
    if (billed) f.cone(hj(546, 531, 0, 19), hj(529, 536, 0, 16.5), { ...face, blend: 0.06, squash: [[0, 0, 1], 1.1] })
    // Straight bridge, narrowing all the way to the nose.
    else f.cone(hj(537, 528, 0, 14.5), hj(485, 532.5, 0, 8.6), { ...face, blend: 0.04 })
    for (const s of [1, -1]) {
      const z = (n: number) => n * s
      const out = (y: number, w = 0.35): V => [1, y, w * s]
      if (billed) f.cone(hj(556, 540, z(19), 14), hj(532, 541, z(7), 13), { ...face, blend: 0.06, flow: out(-0.05, 0.2) })
      else f.cone(hj(543, 537, z(13), 13), hj(489, 540, z(5.6), 8), { ...face, blend: 0.045, flow: out(-0.05, 0.2) })
      // Upper lip. It hangs over the canine, then runs back to the corner of the mouth.
      if (!billed) f.chain(
        lipline.map(([x, w]) => hj(x, seam(x) - 4.8, z(w), 4.8)),
        { ...face, blend: 0.035, flow: out(-0.08, 0.2) },
      )
      // Cheekbone runs from below the eye to the ear, over a lean cheek.
      f.cone(hj(536, 531, z(17), 5), hj(570, 524, z(33), 9), { ...face, blend: 0.05, flow: out(-0.15) })
      f.cone(hj(560, 538, z(24), 12), hj(590, 541, z(29), 17), { ...face, blend: 0.07, flow: out(-0.4) })
      // Heavy brow, plunging toward the bridge.
      f.cone(hj(525, 517, z(8), 4.8), hj(541, 507, z(20.5), 7.4), { ...face, blend: 0.035, flow: out(0.3, 0.2) })
      f.cone(hj(541, 507, z(20.5), 7.4), hj(563, 499.5, z(30), 6.4), { ...face, blend: 0.045, flow: out(0.3, 0.2) })
      // The eye lies deep between them.
      f.cone(hj(528, 523, z(14), 2.6), hj(546, 517, z(30), 3.4), { ...face, blend: 0.014, cut: true })
    }
    if (billed) return
    // Nose pad, squared off ahead of the lip.
    f.cone(hj(480, 529.5, 0, 5), hj(479.5, 534, 0, 4), { ...face, blend: 0.02, squash: [[0, 0, 1], 1.5] })
    for (const s of [1, -1])
      f.cone(hj(473.5, 532, 3.4 * s, 1.5), hj(482, 533, 9.5 * s, 1.4), { ...face, blend: 0.01, cut: true })
    // Room for the tongue when it yawns.
    f.cone(hj(488, 554, 0, 5), hj(548, 558, 0, 11), { ...face, blend: 0.014, cut: true, squash: [[0, 0, 1], 1.3] })
  }
  // Ears are carved after the cub's face is softened, so they stand at every age.
  // A hatchling's are small and swept out to the sides.
  const { cub } = kit
  const low = Math.min(1, 1.7 * cub) // how far they still hang
  const small = (1 - 0.16 * youth) * pose.size
  // A small pointed one from its root to its tip, on the round skull.
  const pup: V[] = [[0.1, 0.34, 0.76], [0.42, 0.5, 1.18], [0.72, 0.66, 1.36]]
  const hang = (p: V, s: number, t: number): V => {
    if (!cub) return p
    const [a, b] = t < 0.5 ? [pup[0], pup[1]] : [pup[1], pup[2]]
    const [x, y, z] = mixV(a, b, (t < 0.5 ? t : t - 0.5) * 2)
    return mixV(p, kit.face(x, y, s * z), low)
  }
  const ear = (s: number, x: number, y: number, z: number) => {
    const from: V = [566, 503, 22]
    const up = Math.max(0, from[1] - y)
    const { back, out } = pose
    x += back * up
    y += (0.3 * back + 0.45 * out) * up
    z += out * up
    return [from[0] + (x - from[0]) * small, from[1] + (y - from[1]) * small, s * (from[2] + (z - from[2]) * small)] as V
  }
  const faces = (s: number) => unit(mixV([-0.8, 0.08, 0.6 * s], [-0.55, -0.2, 0.8 * s], low))
  function ears(f: Field) {
    for (const s of [1, -1]) {
      const n = faces(s)
      const shell = { part: PART.head, scale: 0.03, flow: [0.25, 1, 0.15 * s] as V }
      const J = (x: number, y: number, z: number, r: number, t: number, young: number, sunk = 0) => {
        const [a, b, c, R] = hj(...ear(s, x, y, z), r * small)
        return [...add(hang([a, b, c], s, t), n, sunk * low * kit.hs), R + (young * kit.hs - R) * low] as Joint
      }
      f.cone(J(566, 501, 22, 15, 0, 0.17), J(574, 474, 29, 9.5, 0.5, 0.125), { ...shell, blend: 0.05, squash: [n, 0.42 + 0.16 * low] })
      f.cone(J(574, 474, 29, 9.5, 0.5, 0.125), J(579, 449, 33, 1.4, 1 - 0.16 * low, 0.052), { ...shell, blend: 0.03, squash: [n, 0.42 + 0.16 * low] })
      const inner = (x: number, y: number, z: number, r: number, t: number, young: number) => J(x + n[0] * 5, y, z + n[2] * s * 5, r, t, young, 0.096)
      f.cone(inner(566, 495, 23, 9, 0.12, 0.075), inner(577, 457, 32, 1.4, 0.8 - 0.28 * low, 0.02), { ...shell, blend: 0.012, squash: [n, 0.5], cut: true })
    }
  }
  function jaw(f: Field) {
    const face = { part: PART.head, scale: 0.035, blend: 0.05, flow: [1, -0.1, 0] as V }
    if (billed) {
      f.cone(hj(582, 552, 0, 16), hj(538, 555, 0, 10), { ...face, squash: [[0, 0, 1], 1.3] })
      for (const s of [1, -1]) f.cone(hj(582, 547, 22 * s, 13), hj(538, 553, 7 * s, 9), face)
      return
    }
    // The lower lip follows a smile up into the cheek.
    if (smile) for (const s of [1, -1]) f.cone(hj(546, seam(546) + 4, 17 * s, 6), hj(570, seam(570) + 5, 26 * s, 7), face)
    f.cone(hj(582, 556, 0, 16), hj(497, 554, 0, 6.4), { ...face, squash: [[0, 0, 1], 1.35] })
    for (const s of [1, -1])
      f.chain([hj(584, 549, 26 * s, 13), hj(544, 552.5, 14.5 * s, 8), hj(496, 551, 4 * s, 5)], face)
    // A trough for the tongue, hidden while the mouth is shut.
    f.cone(hj(566, 545, 0, 10), hj(500, 547, 0, 4), { ...face, blend: 0.014, cut: true, squash: [[0, 0, 1], 1.25] })
  }

  // Dark lips, soft at the edge and fading out at the corner.
  const lip = (q: V) => (billed ? 0 : 1) * step(q[0], 481, 487) * (1 - step(q[0], smile ? 556 : 526, smile ? 574 : 545)) * (1 - step(Math.abs(q[1] - seam(q[0]) + 0.3), 0.5, 2.1))
  const nose = (q: V) => billed ? 0 : 1 - step(Math.hypot((q[0] - 478) / 7.6, (q[1] - 531) / 7, q[2] / 9), 0.86, 1.04)
  const leather = (q: V) => Math.max(nose(q), 0.6 * lip(q))
  const lips = mixC(rims, mixC(P.deep, P.skin, 0.4), 0.34)
  // Where the hollow of the ear shows.
  const hollow = (q: V, n: V) => {
    if (q[1] > 500) return 0
    const s = Math.sign(q[2]) || 1,
      a = faces(s)
    return step(n[0] * a[0] + n[1] * a[1] + n[2] * a[2], 0.45, 0.8) * step(500 - q[1], 0, 9)
  }

  // A grey wolf's mask: dark crown, bridge and rims, pale muzzle, cheeks and brows.
  const dark = albino ? mixC(P.deep, P.skin, 0.4) : mixC(dim(P.deep, 0.75), P.skin, 0.16),
    mid = mixC(P.skin, P.tip, 0.12),
    pale = dim(mixC(mixC(P.belly, P.tip, 0.6), P.skin, 0.06), 1.12)
  const tuft: Look['tuft'] = (out, f, at, dir, length, width, { curl = [0, 0, 0] as V, root = dark, tip = pale, kind = 2 } = {}) => {
    const o = f.settle(h(...at)),
      n = f.normal(...o),
      tone = rng()
    const d = unit(add(unit(dir), n, Math.max(0.1, 0.35 - dot(unit(dir), n))))
    const L = length * hk * (0.85 + 0.3 * rng()) * (0.5 + 0.5 * age)
    vane(out, add(o, n, -1.5 * hk), d, add(cross(n, d), n, 0.5 * (rng() - 0.5)), L, Math.min(width * hk, L * 0.22), (t, x) => lock(root, tip)(t, x, tone), {
      kind,
      seed: Math.floor(rng() * 16),
      rows: 7,
      point: kind ? 0.88 : 0.7,
      curl,
      camber: 0.28,
      wave: kind ? 0.25 : 0,
      anchor: o,
    })
  }
  const look: Look = { dark, mid, pale, tuft }
  const dress = breed?.dress(kit, look) ?? {}
  function mask(q: V, n: V): Rgb {
    const [ex, ey, ez] = eye
    const z = Math.abs(q[2])
    let top = mid
    const bridge = (1 - step(z, 4, 10)) * (1 - step(q[1], 526, 534)) * step(530 - q[0], 0, 14)
    const crown = (1 - step(q[1], 500, 515)) * step(q[0], 536, 552)
    top = mixC(top, dark, 0.8 * Math.max(0.8 * bridge, crown))
    // Sides of the muzzle and the cheeks below a line that climbs to the ear.
    const line = 533 - 0.2 * Math.max(0, q[0] - 545) - 1.5
    top = mixC(top, pale, 0.86 * step(q[1], line - 3, line + 7) * (1 - 0.35 * step(q[0], 578, 604)))
    top = mixC(top, pale, 0.7 * (1 - step(Math.hypot((q[0] - 532) / 1.2, q[1] - 509, z - 12), 3, 8)))
    // Rims, drawn out toward the nose and the ear.
    const along = (q[0] - ex) * 0.9 + (z - ez) * 0.45,
      across = q[1] - ey + 0.34 * (q[0] - ex)
    const rim = Math.hypot(along / 1.75, across)
    top = mixC(top, rims, 0.94 * (1 - step(rim, 6.6, 10)))
    if (q[1] < 500) top = mixC(mixC(top, dark, 0.5 * step(500 - q[1], 0, 40)), mixC(pale, hex('8a6a5e'), 0.35), 0.8 * hollow(q, n))
    if (dress.mask) top = dress.mask(top, q, n)
    return mixC(dim(mixC(top, P.tip, 0.3 * youth), 1 + 0.2 * youth), lips, 0.9 * lip(q))
  }
  const paint: Coating['paint'] = (p, n, s, q, open) => {
    const top = dim(mask(q, n), 0.72 + 0.28 * step(open, 0.35, 0.9))
    return { top, groove: mixC(dim(P.deep, 0.7), top, 0.7 + 0.3 * nap(q)), edge: mixC(top, P.tip, 0.2) }
  }
  const [leathery, sheen] = albino ? [pink, hex('f8dcd8')] : [black, hex('4a4448')]
  const wet = (n: V) => mixC(leathery, sheen, 0.7 * step(n[1], 0.3, 0.95))
  // Walls that face the middle belong to the mouth.
  const inward = (n: V, q: V) => n[2] * Math.sign(q[2]) < -0.12
  const gum = (q: V) => mixC(hex('6b343a'), hex('351619'), step(q[0], 515, 575))
  const base: Head['base'] = (p, n, s, q) => {
    if (billed) return
    if (nose(q) > 0.5) return wet(n)
    // The roof of the mouth, inside the lips.
    const inside = 3.6 + 0.235 * (q[0] - 486) - Math.abs(q[2])
    if ((n[1] < 0.15 || inward(n, q)) && q[0] > 484 && q[0] < 566 && q[1] > 540 && inside > 0) return gum(q)
    if (n[1] < -0.3 && q[0] > 484 && q[0] < 552 && q[1] > 543 && inside > -4) return lips
  }
  const mouth = (n: V, q: V) =>
    !billed && ((inward(n, q) && q[0] > 494 && q[1] < 568) || (n[1] > 0.3 && q[1] < 554 && Math.abs(q[2]) < 7.6 + 0.23 * (q[0] - 496)))
  const jawCoat: Coating = {
    size: (p, n, s, q) => (mouth(n, q) || (!billed && n[1] > 0.35 && q[1] < 556) || lip(q) > 0.55 ? 0 : fur([q[0], 560, q[2]])),
    paint: (p, n, s, q, open) => {
      const top = mixC(dim(pale, 0.7 + 0.3 * step(open, 0.35, 0.9)), lips, 0.9 * lip(q))
      return { top, groove: mixC(dim(P.deep, 0.7), top, 0.7 + 0.3 * nap(q)) }
    },
    base: (p, n, s, q) => (mouth(n, q) ? gum(q) : !billed && n[1] > 0.35 && q[1] < 556 ? lips : undefined),
  }
  // Sleek on the muzzle, longer over the skull, longest on the cheeks.
  const nap = (q: V) => (q[1] < 498 ? 0 : 1 - step(q[0], 528, 566))
  const fur = (q: V) => {
    if (leather(q) > 0.3) return 0
    const lid = Math.hypot(q[0] - eye[0], q[1] - eye[1], Math.abs(q[2]) - eye[2]) / 6.4
    if (lid < 1.25) return 0
    if (q[1] < 498) return 0.024
    return 0.0135 + 0.0155 * step(q[0], 522, 552) * step(lid, 1.3, 2.4) + 0.028 * step(q[0], 555, 580) * step(q[1], 505, 525)
  }

  // Long canines, small incisors between them and shearing teeth behind. The lips
  // cover them all until the mouth opens.
  const ivory = (t: number): Rgb => mixC(hex('c9b48c'), hex('f4ead2'), step(t, 0, 0.5))
  function teeth(out: Hide, s: number, lower: boolean) {
    if (age < 0.45) return
    const milk = 0.3 + 0.7 * age
    const row: [x: number, z: number, length: number, r: number][] = lower
      ? [[492.5, 1.6, 3, 1], [493.5, 4, 3.4, 1.1], [497, 6.2, 9, 1.9], [509, 8.6, 3.4, 1.5], [517, 10.4, 4.4, 1.9], [527, 12.6, 5.2, 2.3]]
      : [[487, 1.4, 3, 1], [488, 3.9, 3.6, 1.2], [501, 7.2, 10.5, 2.1], [512, 9.2, 3.6, 1.6], [520, 11, 4.6, 2], [530, 13.2, 5.6, 2.4]]
    for (const [x, w, length, r] of row) {
      const L = length * hk * milk,
        way = lower ? 1 : -1
      const o = h(x, lower ? 548.5 : seam(x) - 2.5, w * s)
      thorn(out, [add(o, [0, -way * 2 * hk, 0]), add(o, [-0.04 * L, way * 0.5 * L, 0]), add(o, [0.12 * L, way * L, 0])], [r, 0.75 * r, 0].map((q) => q * hk * milk), ivory, {
        steps: 5,
        sides: preview ? 5 : 7,
      })
    }
  }
  function jawOrnaments(out: Hide, f: Field) {
    dress.jawOrnaments?.(out, f)
    if (billed || kit.cub) return
    for (const s of [1, -1]) teeth(out, s, true)
    thorn(
      out,
      [h(572, 551), h(546, 552), h(522, 551), h(502, 549.5)],
      [9, 8.6, 7, 2].map((r) => r * hk),
      (t, a) => dim(mixC(hex('7d3340'), hex('b8606a'), t), 0.9 + 0.1 * Math.cos(a)),
      { finish: 'crust', flat: 0.36, axis: [0, 1, 0], sides: 12, steps: 12 },
    )
  }
  function ornaments(out: Hide, f: Field) {
    dress.ornaments?.(out, f)
    for (const s of [1, -1]) {
      // Cheek fur sweeps back and down into the ruff.
      // The coat of a pup covers both, see `tousle`.
      const count = cub ? 0 : preview ? 26 : 70
      for (let i = 0; i < count; i++) {
        const t = (i + rng()) / count,
          w = rng(),
          tone = rng()
        const p = f.cast(h(562 + 26 * w, 520 + 34 * t, 0), [0, 0, s])
        const n = f.normal(...p)
        const dir = unit(add([0.9, -0.1 - 0.75 * t, 0.12 * s], n, 0.42))
        const L = (17 + 17 * w) * hk * (0.85 + 0.3 * rng()) * (0.7 + 0.3 * age)
        vane(out, add(p, n, -0.02), dir, add(cross(n, dir), n, rng() - 0.5), L, L * (preview ? 0.15 : 0.11), (k, x) => lock(mixC(dark, mid, 0.6), mixC(pale, mid, 0.55 * w))(k, x, tone), {
          kind: 2,
          seed: Math.floor(rng() * 16),
          rows: 5,
          point: 0.85,
          curl: [0.05, -0.16, 0],
          wave: 0.2,
          anchor: p,
        })
      }
      // Pale tufts inside the ear.
      for (let i = 0; i < 11; i++) {
        const t = i / 10,
          tone = rng()
        const n = faces(s)
        const o = hang(h(...add(ear(s, 563 + 5 * t, 499 - 9 * t, 14 + 17 * t), [n[0] * 3, 0, n[2] * 3])), s, 0.2 * t)
        const dir = unit([-0.15 + 0.3 * t, 1, (0.45 - 0.5 * t) * s])
        vane(out, o, dir, cross(n, dir), (15 + 6 * Math.sin(3 * t)) * hk * small, 1.8 * hk * (1 + cub), (k, x) => lock(mid, pale)(k, x, tone), { kind: cub ? 3 : 2, skin: cub ? n : undefined, seed: i, rows: 5, point: 0.9, wave: 0.2, anchor: o })
      }
      // Its tip is too fine for the mesh of the head.
      if (cub) {
        const n = faces(s),
          along = (t: number, r: number): V => add(hang(h(...ear(s, 566 + 13 * t, 501 - 52 * t, 22 + 11 * t)), s, t), n, r * kit.hs)
        thorn(out, [along(0.66, 0), along(0.86, 0), along(1.12, 0)], [0.07, 0.05, 0].map((r) => r * low * kit.hs), (t) => dim(mixC(mixC(P.skin, hex('5c4036'), 0.55), P.deep, 0.75 * t), 0.8), { finish: 'crust', flat: 0.55, axis: n, sides: 10, steps: 7, anchor: hang(h(...ear(s, 566, 501, 22)), s, 0) })
      }
      // The back of a pup's ear is as downy as the head, to just short of its tip.
      if (cub)
        for (let i = 0, count = preview ? 44 : 120; i < count; i++) {
          // The last ones close the tip to a point.
          const end = i >= count * 0.9,
            t = end ? 0.86 : i / (0.9 * count),
            tone = rng(),
            n = faces(s)
          const line = hang(h(...ear(s, 566 + 13 * t, 501 - 52 * t, 22 + 11 * t)), s, t),
            tip = hang(h(...ear(s, 579, 449, 33)), s, 1)
          const along = unit(sub(tip, line)),
            across = cross(n, along)
          const o = f.settle(add(add(line, n, -0.09 * kit.hs), across, (rng() - 0.5) * (end ? 0.02 : 0.3 * (1 - 0.8 * t)) * kit.hs))
          const m = f.normal(...o)
          if (!end && dot(m, n) > 0.35) continue
          const dir = unit(add(add(along, m, 0.16), across, (rng() - 0.5) * (end ? 0.12 : 0.35)))
          vane(out, add(o, m, -0.006), dir, cross(m, dir), (end ? 0.24 : 0.17 - 0.07 * t) * kit.hs, 0.03 * kit.hs * (preview ? 1.4 : 1), (k) => dim(mixC(P.skin, P.tip, (0.1 + 0.3 * tone) * k), 0.62 + 0.2 * k), { kind: 3, skin: m, seed: Math.floor(rng() * 16), rows: 3, point: 0.6, camber: 0.3, anchor: o })
        }
      if (!billed) teeth(out, s, false)
    }
  }

  // Horns rise behind the ears and sweep back along the neck.
  function scimitar(out: Hide) {
    // They never shrink on the way from a pup's to a wolf's.
    const grow = kit.crown * (1 + 0.5 * step(youth, 0.4, 0.66)),
      pup = Math.min(1, 1.8 * cub)
    for (const s of [1, -1]) {
      const from: V = [586, 500, 15]
      const H = (x: number, y: number, z: number) =>
        h(from[0] + (x - from[0]) * grow, from[1] + (y - from[1]) * grow + 8 * youth, s * (from[2] + (z - from[2]) * grow))
      const hr = hk * (0.55 + 0.45 * grow)
      // A pup's sit high on the crown and sweep up at the tip.
      const big = (0.35 + (0.65 * d.horns) / kit.plan.horns) * (1 + 0.3 * (1 - cub))
      const young = [[-0.02, 0.36, 0.26], [0.26, 0.84, 0.66], [0.66, 0.98, 0.92], [1.02, 1.1, 1.08], [1.26, 1.32, 1.14], [1.33, 1.6, 1.08]].map(([x, y, z]) =>
        kit.face(0.02 + (x - 0.02) * big, 0.5 + (y - 0.5) * big, s * (0.34 + (z - 0.34) * big)))
      const thick = [0.24, 0.235, 0.195, 0.14, 0.075, 0.004]
      thorn(
        out,
        [H(580, 508, 13), H(596, 488, 20), H(620, 471, 32), H(646, 458, 40), H(668, 436, 38), H(680, 412, 32)].map((p, i) => mixV(p, young[i], pup)),
        [13, 12.6, 11, 8.2, 4.8, 0.3].map((r, i) => r * hr + (thick[i] * kit.hs * (0.4 + 0.6 * big) - r * hr) * pup),
        // Pale lines run along the edge of each ring of a pup's.
        (t, a) => mixC(dim(mixC(mixC(P.horn, mixC(hex('4b3d30'), hex('5a5f75'), pup), Math.max(0.4 * (1 - step(t, 0, 0.25)), 0.62 * pup)), mixC(hex('5e4f3f'), hex('6d625c'), pup), step(t, 0.6, 1)), (0.86 + 0.1 * Math.sin(a * 5 + t * 30)) * (1 - 0.24 * pup)), hex('a08d7e'), 0.3 * pup * step((t * (17 - 2 * pup)) % 1, 0.78, 0.98) * (1 - 0.6 * t)),
        { sides: preview ? 9 : 16, steps: preview ? 24 : pup ? 120 : 80, rings: 17 - 2 * pup, ringDepth: 0.13 + 0.05 * pup, keel: 0.12, anchor: cub ? kit.face(0, 0.5, 0.4 * s) : h(584, 508, 12 * s) },
      )
    }
  }

  return {
    skull,
    ears,
    jaw,
    hinge: [582, 546],
    bite: 0.14,
    shut: 0.055,
    cheek: [552, 546, 20, 12],
    eye: { at: eye, r: 6.4, tilt: 0.42, open: [0.42, 0.52], glow: fire ? 1.7 : 1.35 },
    paint,
    base,
    leather,
    fur,
    nap,
    jawCoat,
    ornaments,
    jawOrnaments,
    seat,
    scimitar: dress.scimitar ?? scimitar,
    rooted: !dress.scimitar && !!kit.cub,
  }
}

export const wolf: HeadPlan = {
  k: 0.01,
  nape: [588, 530],
  girth: 0.31,
  eye,
  box: [456, 648, 436, 640, 75],
  portrait: [552, 512, 106],
  build: (kit) => build(kit),
}
export const wolfish = (breed: Breed): HeadPlan => ({
  ...wolf,
  build: (kit) => {
    if (!breed.muzzle) return build(kit, breed)
    const { own, finish } = bend(kit, breed.muzzle)
    return finish(build(own, breed))
  },
})
