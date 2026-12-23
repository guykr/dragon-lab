import type { Field } from '../field.ts'
import type { V } from '../mesh.ts'
import { add, clamp, cross, dim, mixC, step, thorn, unit, vane, type Hide, type Rgb } from '../plating.ts'
import { knob, type DNA } from '../dna.ts'
import { cubLens, eyeSpace, gazeAxis } from './gaze.ts'
import { hex } from './tones.ts'
import { PART, type Kit } from './types.ts'

// The first two levels. A hatchling wears a round skull of its own instead of a
// grown one bent young. At level two the back of the head is averaged with the
// grown skull, while the muzzle stays one shape and only draws out: the average of
// two muzzles that end in different places is a beak. The skull is
// drawn in the space of the eyes, which every face shares: facing -x, one unit
// from the middle of the head to the crown.

const { abs, exp, hypot, max, min, PI, sin, sqrt } = Math
const smin = (a: number, b: number, k: number) => {
  const h = max(k - abs(a - b), 0) / k
  return min(a, b) - h * h * k * 0.25
}

export interface Skull {
  at: (x: number, y: number, z: number) => number
  reach: number // how far the muzzle stands out
  front: number // and with the length it inherited, or zero behind a bill
  lip: (x: number) => number
  corner: number
  smile: boolean
  leather: (e: V) => number
  nostril: (e: V) => number
}

// The four faces at hatching. `furry` lineages carry a nose pad on any of them.
// `t` is how much of a hatchling is left.
export function cubSkull(d: DNA, furry: boolean, t: number): Skull {
  const bill = d.face === 1,
    long = d.face === 3,
    blunt = d.face === 2 || (furry && !bill && !long)
  const smile = d.face === 0 && !furry
  const nose = long ? 1.13 : blunt ? 0.823 : 0.924
  const reach = 1.415 * nose
  const pad = blunt || (furry && !bill)
  // Tapered ovals, blended in order: middle, radii and width of the crease.
  const list: number[][] = []
  const oval = (x: number, y: number, z: number, a: number, b: number, c: number, blend: number) => {
    list.push([x, y, z, a, b, c, blend])
    if (z) list.push([x, y, -z, a, b, c, blend])
  }
  oval(0, 0, 0, 0.914, 0.834, 0.919, 0.13)
  // Full cheeks, and a cushion of cheekbone and brow around each eye.
  oval(-0.253, -0.215, 0.606, 0.449, 0.345, 0.316, 0.16)
  oval(-0.456, 0.036, 0.43, 0.317, 0.368, 0.344, 0.09)
  oval(-0.455, 0.293, 0.445, 0.303, 0.172, 0.301, 0.1)
  oval(-0.471, -0.207, 0.569, bill ? 0.25 : 0.367, 0.247, 0.271, 0.121)
  oval(-0.372, 0.304, 0.569, 0.32, 0.194, 0.233, 0.12)
  // Behind a bill the cheeks run on under the eyes and meet.
  if (bill) oval(-0.46, -0.33, 0.28, 0.3, 0.25, 0.42, 0.16)
  else {
    oval(-nose * 0.813, -0.406, 0, nose * 0.561, blunt ? 0.202 : 0.237, blunt ? 0.47 : 0.566, 0.125)
    // Whisker pads, or a broad flat lip.
    if (blunt) oval(-1.125 * nose, -0.226, 0.213, 0.278, 0.186, 0.216, 0.107)
    else oval(-0.954 * nose, -0.203, 0.377, 0.342, 0.176, 0.233, 0.107)
    // The chin of a furry cub falls back behind its nose.
    oval(-nose * (pad ? 1.06 : 1.154), -0.34, 0, nose * 0.24, 0.188, blunt ? 0.303 : 0.432, 0.118)
    oval(-nose * 0.79, -0.176, 0, nose * 0.635, blunt ? 0.298 : 0.327, blunt ? 0.51 : 0.615, 0.149)
    oval(-nose * 0.669, 0.026, 0, 0.508, blunt ? 0.261 : 0.308, 0.277, 0.193)
    oval(-nose * 1.186, -0.197, 0, nose * 0.251, 0.232, blunt ? 0.382 : 0.491, 0.102)
  }
  // Each eye rests in a low swelling that meets the rim of its lens.
  const lens = cubLens(d),
    wide = 1.6 * lens,
    flat = 0.5
  const depth = flat * sqrt(wide ** 2 - (1.12 * lens) ** 2) + 0.06 * lens
  const [nx, ny, nz] = gazeAxis
  const bed: V = [eyeSpace.x - nx * depth, eyeSpace.y - ny * depth, eyeSpace.z - nz * depth]
  // The mouth, from its corner to the nose. Swimmers and dragons grin.
  const corner = pad ? -0.7 : -0.5 - 0.16 * (1 - t)
  const calm = 1 - t
  const seam = (x: number) => {
    const t = clamp((-x - 0.44) / (reach - 0.44))
    if (smile) return -0.262 - 0.07 * calm - 0.136 * (1 - 0.5 * calm) * step(t, 0.1, 0.96) - 0.036 * sin(PI * t * 2.27)
    if (blunt) return -0.285 - 0.109 * step(t, 0.24, 0.86) + 0.018 * step(t, 0.77, 1)
    return -0.27 - 0.1 * sin(t * 2.42) - 0.032 * t + 0.024 * Math.cos(t * 3 * PI)
  }
  const gain = 1 + 1.25 * (knob(d, 'muzzle') / 100 - 1) + (long ? -0.35 : pad ? 0.95 : 0.6) * (1 - t),
    slim = (pad ? 0.5 : 0.3) * (1 - t),
    snout = 1 + 0.4 * (1 - t)
  const tip = -reach
  // How far along the muzzle a point was before it was drawn out. The bridge
  // stretches, the nose keeps its shape.
  const rigid = min(0.2, 0.4 * (reach - 0.72)),
    bridge = reach - 0.72 - rigid,
    longer = bridge + (reach - 0.72) * (gain - 1)
  const draw = (x: number) =>
    x > -0.72 ? x
    : gain <= 1 ? -0.72 + (x + 0.72) / gain
    : x > -0.72 - longer ? -0.72 + ((x + 0.72) * bridge) / longer
    : x + longer - bridge
  const lip = (x: number) => seam(draw(x))
  // It narrows on the way, and gets shallower below.
  const taper = (x: number) => 1 - slim * step(-x, 0.62, 1.2)
  // Hide grows a deep snout with nostrils on its sides, and the grin settles.
  const heavy = pad || bill ? 0 : 1 - t
  const button = (e: V) => hypot((draw(e[0]) - tip - 0.02) / 0.125, (e[1] + 0.13) / 0.105, e[2] / 0.15) / snout
  const leather = (e: V) => (pad ? 1 - step(button(e), 1.02, 1.3) : 0)
  const nostril = (e: V) => {
    if (bill) return 9
    const x = draw(e[0]),
      z = abs(e[2])
    return pad ? hypot((x - tip) * 0.4, e[1] + 0.145, z - 0.078) / 0.03 : hypot((x - tip * 0.95) * 0.6, (e[1] + 0.075 + 0.05 * (1 - t)) * 1.25, z - 0.31 * (1 - 0.1 * (1 - t))) / 0.056
  }
  const at = (X: number, y: number, z: number) => {
    const x = draw(X),
      thin = taper(X),
      side = z / thin,
      deep = -0.2 + (y + 0.2) / (y < -0.2 ? 0.25 + 0.75 * thin ** 0.6 : (0.8 + 0.2 * thin) * (1 + 0.75 * heavy * step(-X, 0.6, 1)))
    let v = 3
    for (const [cx, cy, cz, a, b, c, blend] of list) v = smin(v, (sqrt(((x - cx) / a) ** 2 + ((deep - cy) / b) ** 2 + ((side - cz) / c) ** 2) - 1) * min(a, b, c), blend)
    v *= thin
    const ox = X - bed[0],
      oy = y - bed[1],
      oz = abs(z) - bed[2]
    const along = ox * nx + oy * ny + oz * nz
    const off = max(0, ox * ox + oy * oy + oz * oz - along * along)
    const bedding = (sqrt(off + (along / flat) ** 2) - wide) * flat
    v = smin(v, bedding, 0.1)
    // Brow and cheek give way right around the lens.
    if (along > -0.1) v += (bedding - v) * (1 - step(sqrt(off), 1.05 * lens, 1.42 * lens))
    if (pad) {
      // Nose leather, with a cleft running down into the lip.
      v = smin(v, (button([X, y, z]) - 1) * 0.105, 0.03)
      v += 0.02 * exp(-((z / 0.026) ** 2)) * step(-x, reach - 0.16, reach) * step(-y, 0.24, 0.3)
    }
    if (bill) return v
    if (v < 0.4) {
      const q: V = [X, y, z]
      v += (pad ? 0.026 : 0.05) * exp(-(nostril(q) ** 2) * 0.8) * step(-x, 0.7, 0.9)
      // The lips meet in a soft fold that fades out at the corner.
      const open = step(-x, -corner, -corner + 0.24)
      if (open) {
        const dy = y - seam(x)
        v += open * (0.04 * exp(-((dy / 0.03) ** 2)) - 0.01 * exp(-(((dy + 0.075) / 0.05) ** 2)))
      }
    }
    return v
  }
  return { at, reach, front: bill ? 0 : 0.72 + (reach - 0.72) * gain, lip, corner, smile, leather, nostril }
}

// How a cub's face is dressed: soft tones over the whole skull, a dark line where
// the lips meet and dusk around the eyes. `t` is how much of a hatchling is left.
export function cubFace(kit: Kit, skull: Skull, toEye: (p: V) => V, t: number, eyeR: number) {
  const { palette: P, d, plan } = kit
  const { lip, corner, smile, leather, nostril } = skull
  const downy = !!plan.down || !!plan.soft
  const ink = mixC(dim(P.deep, 0.3), hex('120c12'), 0.5),
    line = smile ? mixC(ink, hex('421c16'), 0.5) : ink
  const black: Rgb = d.mutation === 'Albino' ? hex('dca3a3') : hex('121012')
  const socket = (e: V) => hypot(e[0] - eyeSpace.x + 0.02, e[1] - eyeSpace.y, abs(e[2]) - eyeSpace.z) / eyeR
  const nose = (n: V) => mixC(black, hex('55504f'), 0.4 * step(n[1], 0.3, 1))
  return {
    toEye,
    leather: (p: V) => leather(toEye(p)),
    // What stays bare of markings and down, painted flat.
    base: (p: V, n: V): Rgb | undefined => {
      const e = toEye(p)
      if (nostril(e) < 0.8) return dim(ink, 0.5)
      if (leather(e) > 0.98) return nose(n)
    },
    // The coat under any markings.
    tone(p: V, n: V, open: number): Rgb {
      const [x, y, z] = toEye(p)
      const lit = 0.72 + 0.28 * step(open, 0.35, 0.9)
      let top = mixC(P.skin, P.tip, downy ? (plan.pelt ? 0.5 : 0.34) : 0.3 * step(y, 0.1, 0.95))
      if (plan.pelt) top = dim(mixC(top, P.belly, 0.2 * t), 1.34 + 0.16 * t)
      // Swimmers hatch bright and darken later.
      if (plan.fins) top = dim(top, 1 + 0.38 * t)
      top = mixC(top, P.tip, 0.24 * step(-x, 0.83, 1.3))
      // Pale from the lip down over the cheeks and throat.
      const edge = x < corner ? lip(x) : lip(corner) - 0.35 * (x - corner) * (smile ? 0.35 : 1)
      const pale = smile ? 1 - step(y - edge, -0.05, 0.07) * step(-x, 0.35, 0.6) - step(y - edge, 0.02, 0.2) * (1 - step(-x, 0.35, 0.6)) : 1 - step(y - edge, -0.12, 0.08)
      top = mixC(top, P.belly, (downy ? 0.6 : 0.92) * clamp(pale) * (1 - step(x, 0.35, 0.85)))
      // A wolf pup has a pale muzzle.
      if (plan.pelt && d.face !== 1) top = mixC(top, P.belly, 0.34 * step(-x, 0.72, 1.02))
      if (d.face === 1) top = mixC(top, P.belly, 0.5 * step(-y, 0.2, 0.55) * step(-x, 0.13, 0.77))
      return dim(top, lit * (0.93 + 0.1 * n[1]) * (1 - 0.06 * abs(z)))
    },
    // Whatever lies over them.
    trim(top: Rgb, p: V, n: V): Rgb {
      const e = toEye(p),
        [x, y] = e
      const r = socket(e)
      const upper = step(y, -0.16, 0.17)
      const near = d.face === 1 ? 1 : 1 - 0.85 * step(-x, 0.8, 1.02)
      top = mixC(top, ink, near * (0.62 + 0.3 * upper) * t ** 0.5 * exp(-(max(0, r - 0.85) ** 2) / (plan.pelt ? 0.045 : 0.07 + 0.06 * upper)))
      if (d.face !== 1) {
        const seam = step(-x, -corner - 0.04, -corner + 0.12) * exp(-(((y - lip(x)) / (plan.fins ? 0.04 : smile ? 0.026 : 0.02)) ** 2))
        // In fur the fold is only a shade.
        top = mixC(top, plan.pelt ? mixC(line, P.deep, 0.35 * t) : line, (plan.pelt ? 0.93 - 0.33 * t : 0.93) * seam)
      }
      return mixC(top, nose(n), leather(e))
    },
    // Length of the down: none around the eyes, short on the muzzle, longer behind.
    down(p: V) {
      const e = toEye(p)
      if (leather(e) > 0.02 || nostril(e) < 1.1) return 0
      const r = socket(e)
      if (r < 1.24) return 0
      return 0.012 + 0.009 * step(e[0], -0.95, -0.6) + 0.03 * step(e[0], -0.75, 0.1) * step(r, 1.3, 2.4)
    },
    flat: (p: V) => 1 - 0.85 * step(toEye(p)[0], -0.6, 0.15),
  }
}

// The skin of the trunk before it knows muscle: one soft tone, deeper along the
// back and pale below. `under` is one along the belly.
export function cubHide(kit: Kit, n: V, part: number, open: number, under: number): Rgb {
  const { palette: P } = kit
  const lit = 0.74 + 0.26 * step(open, 0.35, 0.9)
  let top = mixC(P.skin, P.tip, 0.16 * step(n[1], -0.2, 0.7))
  top = mixC(top, P.deep, 0.22 * step(-n[1], 0.1, 0.9) * (part === PART.limb || part === PART.paw ? 1 : 0.4))
  if (part === PART.paw) top = mixC(top, P.tip, 0.18)
  if (kit.plan.fins) top = dim(top, 1.2)
  return dim(mixC(top, P.belly, 0.92 * under), lit)
}

// Put that skull in the place of the masses added since `from`. Whatever comes
// later, such as ears, grows on the result.
export function nestle(f: Field, from: number, skull: Skull, seat: V, hs: number, t: number) {
  const ahead = skull.front ? 1 - t : 0,
    long = Math.max(skull.reach, skull.front) + 0.25
  f.morph = {
    from,
    to: f.count,
    share: (x) => t + ahead * step((seat[0] - x) / hs, 0.42, 0.85),
    at: (x, y, z) => skull.at((x - seat[0]) / hs, (y - seat[1]) / hs, (z - seat[2]) / hs) * hs,
    center: [seat[0] + ((1.25 - long) / 2) * hs, seat[1] - 0.05 * hs, seat[2]],
    radius: ((1.25 + long) / 2) * hs,
    blend: 0.17,
    part: PART.head,
    scale: 0.035,
    flow: [1, -0.2, 0],
  }
}

// A cub keeps its mouth shut, so what hung from the jaw hangs from the skull.
export function closeJaw(f: Field, jaw: Field, hk: number, hinge: V, swing: number) {
  f.absorb(jaw, [hinge[0], hinge[1]], swing, 6 * hk)
}

// On a wide young body some of what grows behind the cheeks would start on the
// shoulder, or deep inside it with only a tip coming out.
export function surfaced(out: Hide, f: Field, deep: number): Hide {
  const kept: Hide = Object.create(out)
  kept.put = (finish, pos, idx, col, extra = {}) => {
    const root = extra.anchor,
      part = root && f.sample(...root).part
    if (!root || (f.at(...root) > -deep && part !== PART.body && part !== PART.limb)) out.put(finish, pos, idx, col, extra)
  }
  return kept
}

// The same parts, moved on either side of the head.
export function shifted(out: Hide, [dx, dy, dz]: V): Hide {
  const moved: Hide = Object.create(out)
  moved.put = (finish, pos, idx, col, extra = {}) => {
    const { anchor } = extra,
      s = anchor ? (abs(anchor[2]) < 1e-3 ? 0 : Math.sign(anchor[2])) : 0
    if (!s) return out.put(finish, pos, idx, col, extra)
    const at = Array.from(pos, (v, i) => v + (i % 3 === 0 ? dx : i % 3 === 1 ? dy : s * dz))
    out.put(finish, at, idx, col, { ...extra, anchor: [anchor![0] + dx, anchor![1] + dy, anchor![2] + s * dz] })
  }
  return moved
}

// Down stands up in soft spikes over the back of a furry or feathered cub's head.
export function ruffle(out: Hide, f: Field, kit: Kit) {
  const { cub, hs, face, palette: P, plan, preview, rng } = kit
  const fur = !!plan.pelt
  const count = Math.round((fur ? 1300 : 1700) * (preview ? 0.4 : 1)),
    lens = cubLens(kit.d)
  const root = fur ? mixC(P.deep, P.skin, 0.55) : mixC(P.deep, P.skin, 0.75)
  for (let i = 0; i < count; i++) {
    // Spread evenly over the skull, leaving out the face.
    const y = 1 - (2 * (i + 0.5)) / count,
      a = i * 2.399963
    const r = sqrt(1 - y * y)
    const ray: V = [r * Math.cos(a), y, r * sin(a)]
    const back = ray[0] + 0.55 * max(0, ray[1]) - 0.12 * abs(ray[2]) + 0.05
    const grown = step(back, -0.05, 0.85),
      tone = rng(),
      turn = rng() - 0.5
    // Feathers also hang in a beard below the bill.
    const chin = !fur && ray[1] < -0.35 && ray[0] > -0.72
    if (y < -0.85) continue
    const o = f.cast(face(0, 0), ray),
      n = f.normal(...o)
    // Short ones cover brow and cheeks. They part around the eyes and stop short
    // of the muzzle.
    const from: V = [(o[0] - face(0, 0)[0]) / hs - eyeSpace.x, (o[1] - face(0, 0)[1]) / hs - eyeSpace.y, abs(o[2]) / hs - eyeSpace.z]
    const clear = hypot(...from) / lens
    // Straight back a ray runs on through the body.
    if (hypot(...add(o, face(0, 0), -1)) > 1.3 * hs || f.sample(...o).part !== PART.head) continue
    if (clear < 1.42 || (back < 0 && !chin && from[0] < (from[1] > 0 ? (fur ? -0.2 : -0.7) : -0.05))) continue
    const near = 1 - step(clear, 1.5, 2.6)
    const away: V = [from[0] / lens, from[1] / lens, (from[2] * Math.sign(o[2])) / lens]
    // It lies along the skin, combed back and away from the eyes.
    let lie = add([0.8, 0.12 + 0.35 * ray[1], 0.35 * ray[2]], away, 0.6 * near)
    lie = unit(add(lie, n, -(lie[0] * n[0] + lie[1] * n[1] + lie[2] * n[2])))
    // A lion cub already shows a ring of mane.
    const ring = (plan.cub?.ruff ?? 0) * step(back, 0.08, 0.3) * (1 - step(back, 0.7, 1))
    const top = fur ? step(ray[1], 0.25, 0.8) : 0 // tousled above
    const dir = unit(add(add(lie, n, (fur ? 0.22 + 0.5 * top : 0.3) + 0.35 * grown + 0.9 * ring), cross(n, lie), turn * (0.5 + 0.7 * top)))
    const L = (0.13 + 0.3 * grown + 0.13 * top + 0.5 * ring) * (1 - 0.3 * near) * hs * (0.75 + 0.5 * rng()) * (0.35 + 0.65 * cub)
    const below = step(-ray[1], 0.2, 0.6)
    const tip = dim(mixC(mixC(mixC(P.skin, P.tip, 0.35 + 0.5 * tone), P.warm, 0.5 * ring), P.belly, fur ? 0.3 * cub + 0.35 * below : 0.75 * below), fur ? 1 + 0.35 * cub : 1)
    const base = fur ? mixC(root, P.skin, 0.6 * cub) : mixC(mixC(root, P.skin, 0.6), P.belly, 0.65 * below)
    vane(out, add(o, n, -0.004), dir, add(cross(n, dir), n, turn * 0.6), L, L * (fur ? 0.15 : 0.2 - 0.08 * ring) * (preview ? 1.5 : 1), (t) => mixC(base, tip, step(t, 0.05, 0.8)), {
      kind: fur || ring || back < -0.1 ? 2 : 0, // streaks on the brow of a chick
      seed: Math.floor(rng() * 16),
      rows: preview ? 4 : 6,
      point: 0.8,
      camber: 0.3,
      curl: [0.08, -0.12, 0],
      anchor: o,
    })
  }
}

// A swimmer's grin shows a row of tiny teeth.
export function milkTeeth(out: Hide, f: Field, kit: Kit, { lip, corner }: Skull) {
  const { hs, cub, face } = kit
  const n = kit.preview ? 14 : 26
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n - 0.5) * PI * 1.06
    let x = -1.1,
      p: V = [0, 0, 0]
    // The lip rises and falls along the way, so look for the skin a few times.
    for (let k = 0; k < 4; k++) {
      p = f.cast(face(-0.62, lip(x) + 0.012), [-Math.cos(a), 0, sin(a)])
      x = (p[0] - face(0, 0)[0]) / hs
    }
    if (x > corner - 0.24) continue
    const r = 0.017 * hs * cub,
      L = 0.05 * hs * cub
    const o = add(p, f.normal(...p), -0.4 * r)
    thorn(out, [add(o, [0, 1, 0], 0.4 * r), add(o, [0, -1, 0], 0.5 * L), add(o, [0, -1, 0], L)], [r, 0.8 * r, 0], () => hex('f6eeda'), { steps: 4, sides: 5, anchor: p })
  }
}
