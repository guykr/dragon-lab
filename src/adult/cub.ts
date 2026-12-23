import type { Field } from '../field.ts'
import type { V } from '../mesh.ts'
import { blush, smirk } from './chick.ts'
import { plumes } from './pelt.ts'
import { add, clamp, cross, dim, dot, mixC, step, sub, thorn, unit, vane, type Hide, type Rgb } from '../plating.ts'
import { knob, type DNA } from '../dna.ts'
import { dressing } from '../tape.ts'
import { cubEye, cubLens, eyeSpace } from './gaze.ts'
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
  part: (x: number) => number // how far the lips part in a grin
  smile: boolean
  broad: boolean // a wide, flat snout that runs into the forehead
  chin: number // where the skin of the trunk takes over below the jaw
  leather: (e: V) => number
  nostril: (e: V) => number
  mouth: (e: V) => number // above zero inside an open grin
}

// The four faces at hatching. `furry` lineages carry a nose pad on any of them.
// `t` is how much of a hatchling is left.
export function cubSkull(d: DNA, furry: boolean, t: number, swims = false, shark = false): Skull {
  const bill = d.face === 1,
    long = d.face === 3,
    blunt = d.face === 2 || (furry && !bill && !long)
  const smile = d.face === 0 && !furry,
    broad = smile && shark
  // Swimmers show their milk teeth in an open grin. It narrows as the jaw forms.
  const grin = smile && swims ? step(t, 0.35, 1) : 0
  const nose = long ? 1.13 : 0.924,
    low = blunt ? 0.12 : 0 // how much lower the nose sits
  const reach = smile ? 1.42 : blunt ? 1.21 : 1.415 * nose
  const pad = blunt || (furry && !bill)
  // Tapered ovals, blended in order: middle, radii and width of the crease.
  const list: number[][] = []
  const oval = (x: number, y: number, z: number, a: number, b: number, c: number, blend: number) => {
    list.push([x, y, z, a, b, c, blend])
    if (z) list.push([x, y, -z, a, b, c, blend])
  }
  if (smile) oval(0.1, 0.05, 0, 0.9, 0.89, 0.97, 0.13)
  else oval(0, 0, 0, 0.914, 0.834, 0.919, 0.13)
  // Full cheeks, and a cushion of cheekbone and brow around each eye. A grin sits in
  // rounder ones that run on into a deep jaw.
  // One broad, smooth forehead between the brows.
  if (smile) oval(-0.4, 0.36, 0, 0.46, 0.34, 0.6, 0.3)
  if (smile) oval(-0.14, -0.42, 0.44, 0.62, 0.52, 0.52, 0.2)
  else if (blunt) oval(-0.2, -0.32, 0.46, 0.56, 0.46, 0.46, 0.18)
  else oval(-0.253, -0.215, 0.606, 0.449, 0.345, 0.316, 0.16)
  const eye = cubEye(d.face, t, broad, d.body === 12),
    ex = 0.6 * (eye.at.x - eyeSpace.x),
    ez = 0.8 * (eye.at.z - eyeSpace.z)
  oval(-0.456 + ex, 0.036, 0.43 + ez, 0.317, 0.368, 0.344, 0.09)
  oval(-0.455 + ex, 0.293, 0.445 + ez, 0.303, 0.172, 0.301, 0.1)
  oval(-0.471 + 0.5 * ex, -0.207, 0.569 + 0.5 * ez, bill ? 0.25 : 0.367, 0.247, 0.271, 0.121)
  oval(-0.372, 0.304, 0.569, 0.32, 0.194, 0.233, 0.12)
  // Behind a bill the cheeks run on under the eyes and meet.
  if (bill) {
    oval(-0.46, -0.33, 0.28, 0.3, 0.25, 0.42, 0.16)
    // The brow slopes down to it, and the cheeks run out to its corners.
    oval(-0.7, 0.02, 0, 0.42, 0.26, 0.3, 0.24)
    oval(-0.76, -0.24, 0, 0.42, 0.22, 0.32, 0.16)
    // A gryphon's face runs out to the bill in one gentle wedge, under a high forehead.
    if (d.body === 12) {
      oval(-0.46, 0.32, 0, 0.6, 0.5, 0.58, 0.2)
      oval(-0.8, -0.2, 0, 0.48, 0.28, 0.32, 0.2)
      oval(-0.7, -0.42, 0, 0.5, 0.22, 0.4, 0.16)
    }
  }
  else if (smile) {
    // A short, broad muzzle over a round chin.
    if (broad) {
      // Seen from above the snout is a wide bow, and its bridge fills the dip below the brow.
      oval(-0.6, -0.6, 0, 0.64, 0.4, 0.7, 0.2)
      oval(-0.88, -0.66, 0, 0.38, 0.27, 0.58, 0.16)
      oval(-0.7, -0.42, 0, 0.62, 0.22, 0.72, 0.18)
      oval(-0.66, 0.06, 0, 0.5, 0.32, 0.3, 0.3)
      oval(-1.06, -0.29, 0, 0.35, 0.23, 0.5, 0.2)
    } else {
    oval(-0.62, -0.6, 0, 0.64, 0.4, 0.64, 0.2)
    oval(-0.92, -0.66, 0, 0.36, 0.27, 0.48, 0.14)
    oval(-0.76, -0.24, 0, 0.6, 0.31, 0.62, 0.17)
    oval(-0.62, 0.06, 0, 0.46, 0.32, 0.36, 0.24)
    oval(-1.11, -0.27, 0, 0.3, 0.27, 0.5, 0.13)
    }
  } else if (blunt) {
    // A kitten's: short and soft, with the nose low above a small closed smile.
    oval(-0.48, -0.47, 0, 0.5, 0.34, 0.5, 0.18)
    oval(-0.84, -0.36, 0.15, 0.36, 0.2, 0.24, 0.12)
    oval(-0.89, -0.54, 0, 0.27, 0.15, 0.23, 0.12)
    oval(-0.66, -0.25, 0, 0.48, 0.27, 0.42, 0.2)
    oval(-0.96, -0.3, 0, 0.27, 0.17, 0.19, 0.12)
  } else {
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
  const depth = flat * sqrt(wide ** 2 - (1.12 * lens) ** 2) + (broad ? -0.04 : 0.06) * lens
  const [nx, ny, nz] = eye.axis
  const bed: V = [eye.at.x - nx * depth, eye.at.y - ny * depth, eye.at.z - nz * depth]
  // The mouth, from its corner to the nose. Swimmers and dragons grin.
  // Its crease runs on below the eye and curls up into the cheek.
  const corner = smile ? -0.2 - 0.3 * (1 - t) : pad ? -0.74 : (furry && blunt ? -0.58 : -0.5) - (furry && blunt ? 0.08 : 0.16) * (1 - t)
  const seam = (x: number) => {
    if (smile) return -0.42 - 0.14 * step(-x, 0.55, 1.35) + 0.3 * step(x, -0.62, 0.05)
    const t = clamp((-x - 0.44) / (reach - 0.44))
    if (blunt) return -0.37 - 0.14 * step(t, 0.26, 0.74) + 0.04 * step(t, 0.76, 1) + (furry ? 0.07 * (1 - step(t, 0.3, 0.6)) : 0)
    return -0.27 - 0.1 * sin(t * 2.42) - 0.032 * t + 0.024 * Math.cos(t * 3 * PI)
  }
  const gain = 1 + 1.25 * (knob(d, 'muzzle') / 100 - 1) + (long ? -0.35 : pad ? 0.95 : smile ? 0.4 : 0.6) * (1 - t),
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
  // How far the lips part, and how deep the mouth is.
  const part = (x: number) => grin * 0.095 * step(-x, 0.64, 1.02) * (1 - 0.35 * step(-x, 1.05, 1.36)),
    deep = 0.2
  // It narrows on the way, and gets shallower below.
  const taper = (x: number) => 1 - slim * step(-x, 0.62, 1.2)
  // Hide grows a deep snout with nostrils on its sides, and the grin settles.
  const heavy = pad || bill ? 0 : 1 - t
  // A pad drawn down to a point, like a cat's.
  const button = (e: V) => {
    const v = e[1] + 0.13 + low
    return hypot((draw(e[0]) - tip - 0.02) / 0.125, v / 0.105, e[2] / (blunt ? max(0.05, 0.135 + 0.75 * min(0.05, v)) : 0.15)) / snout / (furry && blunt ? 1 + 0.08 * t : 1)
  }
  const leather = (e: V) => (pad ? 1 - step(button(e), 1.02, 1.18) : 0)
  const nostril = (e: V) => {
    if (bill) return 9
    const x = draw(e[0]),
      z = abs(e[2])
    return pad ? hypot((x - tip) * 0.4, e[1] + (furry && blunt ? 0.125 : 0.145) + low, z - (blunt ? (furry ? 0.082 : 0.066) : 0.078)) / (blunt ? (furry ? 0.047 : 0.036) : 0.03) : hypot((x - tip * 0.95) * 0.6, (e[1] + (broad ? 0.235 : smile ? 0.17 : 0.075) + 0.05 * (1 - t)) * 1.25, z - (broad ? 0.31 : smile ? 0.23 : 0.31) * (1 - 0.1 * (1 - t))) / (smile ? 0.045 : 0.056)
  }
  // The same ovals in one row of numbers, with the least radius of each.
  const ovals = new Float64Array(list.flatMap(([x, y, z, a, b, c, blend]) => [x, y, z, a, b, c, min(a, b, c), blend]))
  const lash = 0.07 * lens / 0.295
  const brow: number[][] = [[-0.7, 0.44, 0.3, 0], [-0.7, 0.46, 0.42, 0], [-0.64, 0.42 + lash, 0.53, 0.02], [-0.5, 0.4 + lash, 0.65, 0.04], [-0.31, 0.32 + lash, 0.75, 0.05], [-0.1, 0.16, 0.86, 0.05]].map(([x, y, z, r], i) => [x + ex * (1 - i / 5), y, z + ez * (1 - i / 5), r])
  // Each stretch of the brow: its start, the way to its end and that length squared.
  const stretches = new Float64Array(brow.slice(1).flatMap(([bx, by, bz, br], i) => {
    const [ax, ay, az, ar] = brow[i]
    return [ax, ay, az, ar, bx - ax, by - ay, bz - az, br - ar, (bx - ax) ** 2 + (by - ay) ** 2 + (bz - az) ** 2]
  }))
  // Only what comes closer than `most` counts.
  const ridge = (x: number, y: number, z: number, most: number) => {
    let best = 9
    const S = stretches
    for (let o = 0; o < S.length; o += 9) {
      const px = x - S[o],
        py = y - S[o + 1],
        pz = z - S[o + 2]
      const u = clamp((px * S[o + 4] + py * S[o + 5] + pz * S[o + 6]) / S[o + 8])
      const dx = px - u * S[o + 4],
        dy = py - u * S[o + 5],
        dz = pz - u * S[o + 6]
      const reach = min(best, most) + S[o + 3] + u * S[o + 7] + 1e-6
      if (reach < 0 || dx * dx + dy * dy + dz * dz > reach * reach) continue
      best = min(best, hypot(dx, dy, dz) - S[o + 3] - u * S[o + 7])
    }
    return best
  }
  let within = 0
  const at = (X: number, y: number, z: number) => {
    within = 0
    const x = draw(X),
      thin = taper(X),
      side = z / thin,
      tall = -0.2 + (y + 0.2) / (y < -0.2 ? 0.25 + 0.75 * thin ** 0.6 : (0.8 + 0.2 * thin) * (1 + (smile ? 0.3 : 0.75) * heavy * step(-X, 0.6, 1)))
    let v = 3
    for (let o = 0; o < ovals.length; o += 8) {
      const p = (x - ovals[o]) / ovals[o + 3],
        q = (tall - ovals[o + 1]) / ovals[o + 4],
        r = (side - ovals[o + 2]) / ovals[o + 5],
        least = ovals[o + 6],
        blend = ovals[o + 7],
        far = p * p + q * q + r * r
      // Most are too far away to change anything here.
      const clear = (v + blend) / least + 1
      if (clear > 0 && far > clear * clear * 1.000001) continue
      v = smin(v, (sqrt(far) - 1) * least, blend)
    }
    v *= thin
    const ox = X - bed[0],
      oy = y - bed[1],
      oz = abs(z) - bed[2]
    const along = ox * nx + oy * ny + oz * nz
    const off = max(0, ox * ox + oy * oy + oz * oz - along * along)
    const bedding = (sqrt(off + (along / flat) ** 2) - wide) * flat
    v = smin(v, bedding, broad ? 0.24 : 0.1)
    // Brow and cheek give way right around the lens.
    if (broad) v += (bedding - v) * step(along, -0.34, -0.04) * (1 - step(sqrt(off), 0.98 * lens, 1.75 * lens))
    else if (smile) v += (bedding - v) * step(along, -0.34, -0.04) * (1 - step(sqrt(off), 1.02 * lens, 1.5 * lens))
    else if (along > -0.1) v += (bedding - v) * (1 - step(sqrt(off), 1.05 * lens, 1.42 * lens))
    // A soft brow leans over the eye and runs back to the temple.
    if (smile) v = smin(v, ridge(X, y, abs(z), v + 0.25), 0.25)
    if (pad) {
      // Nose leather, with a cleft running down into the lip.
      if (((x - tip - 0.02) / 0.136 / snout - 1) * 0.105 < v + 0.031) v = smin(v, (button([X, y, z]) - 1) * 0.105, 0.03)
      const cleft = step(-x, reach - 0.16, reach)
      if (cleft) v += 0.02 * exp(-((z / 0.026) ** 2)) * cleft * step(-y, 0.24 + low, 0.3 + low) * (blunt ? 1 - step(-y, 0.42, 0.47) : 1)
    }
    if (bill) return v
    if (v < 0.4) {
      const q: V = [X, y, z]
      const ahead = step(-x, 0.7, 0.9)
      if (ahead) v += (pad ? 0.026 : 0.05) * exp(-(nostril(q) ** 2) * 0.8) * ahead
      // The lips meet in a soft fold that fades out at the corner.
      const open = step(-x, -corner, -corner + (smile ? 0.4 : 0.24))
      if (open) {
        const dy = y - seam(x)
        v += open * ((smile ? 0.03 : blunt ? 0.028 : 0.04) * exp(-((dy / 0.03) ** 2)) - 0.01 * exp(-(((dy + 0.075) / 0.05) ** 2)))
        const gap = part(x)
        if (gap > 0.004) {
          const slot = max(abs(dy + gap / 2) - gap / 2, -(v + deep))
          within = slot < 0.03 ? -v : 0
          v = -smin(-v, slot, 0.03)
        }
      }
    }
    return v
  }
  const mouth = (e: V) => {
    if (!grin || e[0] > -0.6) return 0
    at(...e)
    return within
  }
  return { at, reach, front: bill ? 0 : 0.72 + (reach - 0.72) * gain, lip, corner, part: (x) => part(draw(x)), smile, broad, chin: smile ? 1.06 : 0.95, leather, nostril, mouth }
}

// How a cub's face is dressed: soft tones over the whole skull, a dark line where
// the lips meet and dusk around the eyes. `t` is how much of a hatchling is left.
export function cubFace(kit: Kit, skull: Skull, toEye: (p: V) => V, t: number, eyeR: number) {
  const { palette: P, d, plan } = kit
  const { lip, corner, smile, broad, leather, nostril, mouth } = skull
  const downy = !!plan.down || !!plan.soft
  const ink = mixC(dim(P.deep, 0.3), hex('120c12'), 0.5),
    line = smile ? mixC(ink, hex('421c16'), 0.5) : ink,
    dusk = plan.fins ? mixC(ink, P.deep, 0.75) : ink
  const black: Rgb = d.mutation === 'Albino' ? hex('dca3a3') : hex('121012')
  const { at: eye } = cubEye(d.face, t, broad, !!plan.cub?.plumes)
  const socket = (e: V) => hypot(e[0] - eye.x + 0.02, e[1] - eye.y, abs(e[2]) - eye.z) / eyeR
  // Still soft and grey-brown on a pup.
  const pup = plan.pelt && d.face !== 1 && d.mutation !== 'Albino' ? 0.72 * step(t, 0.5, 1) : 0
  const nose = (n: V) => mixC(mixC(black, dim(mixC(P.skin, hex('4a3a34'), 0.6), 0.86), pup), hex('55504f'), 0.4 * step(n[1], 0.3, 1))
  return {
    toEye,
    leather: (p: V) => leather(toEye(p)),
    // What stays bare of markings and down, painted flat.
    base: (p: V, n: V): Rgb | undefined => {
      const e = toEye(p)
      if (nostril(e) < (smile ? 0.6 : 0.8)) return dim(ink, smile ? 0.25 : 0.5)
      if (leather(e) > 0.9) return nose(n)
    },
    // The coat under any markings.
    tone(p: V, n: V, open: number): Rgb {
      const [x, y, z] = toEye(p)
      if (plan.cub?.plumes && d.face === 1) return dim(blush(kit, [x, y, z], n, eyeR, t), 0.8 + 0.2 * step(open, 0.35, 0.9))
      const lit = 0.72 + 0.28 * step(open, 0.35, 0.9)
      let top = mixC(P.skin, P.tip, downy ? (plan.pelt ? 0.5 : 0.34) : (plan.fins ? 0.12 : 0.3) * step(y, 0.1, 0.95))
      if (plan.pelt) {
        top = dim(mixC(top, P.belly, 0.2 * t), 1.34 - 0.75 * t)
        // Ashen rather than sandy.
        const grey = 0.3 * top[0] + 0.55 * top[1] + 0.15 * top[2]
        top = mixC(top, [grey * 1.01, grey * 0.99, grey * 1.02], 0.72 * t)
        top = dim(top, 1 - t * (0.1 + 0.24 * step(x, -0.45, 0.6)))
        // An ear stands clear of the skull. Its skin is bare and brown inside.
        const ear = t === 1 ? step(skull.at(x, y, z), 0.05, 0.12) : 0
        if (ear) return dim(mixC(mixC(top, P.deep, 0.35 + 0.45 * step(hypot(x, y, z), 1.25, 1.6)), hex('5c4036'), 0.8 * step(-0.55 * n[0] - 0.2 * n[1] + 0.8 * n[2] * Math.sign(z), 0.25, 0.7)), lit)
      }
      // Swimmers hatch bright and darken later.
      if (plan.fins) {
        const cloud = sin(4.3 * x + 1.9 * sin(3.1 * y)) * sin(3.7 * abs(z) + 2.1 * sin(2.9 * x) + 1)
        top = mixC(dim(top, 1 + 0.42 * min(1, 1.8 * t)), P.deep, (0.1 + 0.12 * cloud) * (1 - 0.5 * t) * (0.4 + 0.6 * step(y, -0.1, 0.8)))
      }
      top = mixC(top, P.tip, 0.24 * step(-x, 0.83, 1.3))
      // Pale from the lip down over the cheeks and throat.
      const edge = x < corner ? lip(x) : lip(corner) - 0.35 * (x - corner) * (smile ? 0.35 : 1)
      const pale = smile ? 1 - step(y - edge, -0.02, 0.27) : 1 - step(y - edge, -0.12, 0.08)
      top = mixC(top, P.belly, (plan.pelt ? 0.6 - 0.45 * t : downy ? 0.6 : 0.92) * clamp(pale) * (smile ? 1 - t + t * step(socket([x, y, z]), 1.15, 1.75) : 1) * (1 - (smile ? step(x, 0.12, 0.5) : step(x, 0.35, 0.85))))
      // A wolf pup has a pale muzzle.
      if (plan.pelt && d.face !== 1) top = mixC(top, P.belly, (0.34 - 0.24 * t) * step(-x, 0.72, 1.02))
      if (d.face === 1) top = mixC(top, P.belly, 0.5 * step(-y, 0.2, 0.55) * step(-x, 0.13, 0.77))
      // Further back it takes on the tone of the ruff.
      if (plan.pelt && t < 1) top = mixC(top, dim(mixC(P.skin, P.tip, 0.12), 0.7), 0.95 * step(hypot(x, y, z), 0.95, 1.25) * step(x, 0, 0.4))
      return dim(top, lit * (0.93 + 0.1 * n[1]) * (1 - 0.06 * abs(z)))
    },
    // Whatever lies over them.
    trim(top: Rgb, p: V, n: V): Rgb {
      const e = toEye(p),
        [x, y] = e
      const r = socket(e)
      // A chick wears softer shades of its own, and a smile that runs on from the bill.
      if (plan.cub?.plumes && d.face === 1) return mixC(mixC(top, dusk, 0.8 * exp(-((max(0, r - 1) / 0.09) ** 2))), mixC(line, P.deep, 0.2), 0.95 * smirk(e))
      const upper = step(y, -0.16, 0.17)
      const near = d.face === 1 ? 1 : 1 - 0.85 * step(-x, 0.8, 1.02)
      top = mixC(top, dusk, near * (broad ? 0.12 : plan.fins ? 0.26 : plan.pelt ? 1 - 0.12 * t : 1) * (0.62 + 0.3 * upper) * t ** 0.5 * exp(-(max(0, r - 0.85) ** 2) / (plan.pelt ? 0.045 + 0.06 * t : 0.07 + 0.06 * upper)))
      if (d.face !== 1) {
        const seam = (broad ? 0.35 * step(-x, -corner - 0.04, -corner + 0.12) + 0.65 * step(-x, -corner + 0.1, -corner + 0.5) : step(-x, -corner - 0.04, -corner + 0.12)) * exp(-(((y - lip(x)) / (broad ? 0.022 + 0.01 * (1 - t) : plan.fins ? 0.04 : smile ? 0.026 : 0.02 - 0.004 * t)) ** 2))
        // In fur the fold is only a shade.
        top = mixC(top, plan.pelt ? mixC(line, P.deep, 0.35 * t) : line, (plan.pelt ? 0.93 - 0.32 * t : 0.93) * seam)
      }
      const inside = mouth(e)
      if (inside > 0.004) top = mixC(top, mixC(hex(broad ? '9c3c33' : 'c0604e'), hex(broad ? '4a1614' : '7a2c28'), step(inside, 0.05, 0.16)), step(inside, 0.008, 0.03))
      if (smile) {
        // Nostrils with a soft, slightly paler edge.
        const hole = nostril(e)
        top = mixC(mixC(top, P.belly, 0.22 * step(hole, 0.9, 1.2) * (1 - step(hole, 1.2, 1.7))), dim(ink, 0.25), 1 - step(hole, 0.6, 1.1))
      }
      return mixC(top, nose(n), leather(e))
    },
    // Too close to the nose or the lips for velvet.
    bare(p: V) {
      const e = toEye(p)
      return leather(e) > 0.02 || nostril(e) < 1.15 || (d.face !== 1 && e[0] < corner + 0.05 && e[1] - lip(e[0]) < 0.08 && e[1] - lip(e[0]) > -0.1)
    },
    // Length of the down: none around the eyes, short on the muzzle, longer behind.
    down(p: V) {
      const e = toEye(p)
      if (leather(e) > 0.02 || nostril(e) < 1.1) return 0
      const r = socket(e)
      if (r < 1.24) return 0
      // The throat below the chin wears the coat of the breast.
      if (plan.pelt && t === 1 && -e[1] + 0.42 * step(e[0], 0, 0.7) > skull.chin - 0.12) return 0.066
      // Fur is velvet on a small face, and too short to draw. The ears are bare.
      if (plan.cub?.plumes && d.face === 1) return 0 // it has a velvet of its own
      // The longer head of the next level has room behind the face for a shaggy coat.
      if (plan.pelt && t < 1) return hypot(e[0] - 0.42, e[1] - 0.52, abs(e[2]) - 1.1) < 0.3 ? 0 : 0.066 * max(step(e[0], -0.1, 0.35), step(-e[1], 0.62, 0.8))
      if ((plan.cub?.plumes || (plan.pelt && t === 1)) && (e[0] < 0.2 || r < 1.6 || skull.at(...e) > 0.05)) return 0
      return 0.012 + 0.009 * step(e[0], -0.95, -0.6) + 0.03 * step(e[0], -0.75, 0.1) * step(r, 1.3, 2.4)
    },
    flat: (p: V) => 1 - 0.85 * step(toEye(p)[0], -0.6, 0.15),
  }
}

// The skin of the trunk before it knows muscle: one soft tone, deeper along the
// back and pale below. `under` is one along the belly.
export function cubHide(kit: Kit, p: V, n: V, part: number, open: number, under: number): Rgb {
  const { palette: P } = kit
  // Arms lift off a swimmer's round tummy, so it carries little of their shadow.
  const clear = kit.plan.fins ? 0.75 : 0
  const lit = 0.74 + 0.26 * (clear + (1 - clear) * step(open, 0.35, 0.9))
  let top = mixC(P.skin, P.tip, 0.16 * step(n[1], -0.2, 0.7))
  top = mixC(top, P.deep, 0.22 * step(-n[1], 0.1, 0.9) * (part === PART.limb || part === PART.paw ? 1 : 0.4))
  if (part === PART.paw) top = mixC(top, P.tip, 0.18)
  if (kit.plan.fins) top = mixC(dim(top, 1.24), P.deep, 0.1 * (1 + sin(4.1 * p[0] + 2 * sin(3.3 * p[1])) * sin(3.9 * p[1] + 1.7 * sin(3 * p[2]))) + 0.12 * step(n[0] * 0.8 + n[1] * 0.4, 0.2, 0.9))
  // Under its down a pup is dark, and hardly paler below.
  if (kit.plan.pelt) return dim(mixC(mixC(top, P.deep, 0.3 * kit.cub), P.belly, (0.92 - 0.66 * kit.cub) * under), lit * (1 - 0.16 * kit.cub))
  // Between pale feathers it has the tone of their roots.
  return dim(mixC(top, kit.plan.cub?.plumes ? mixC(P.belly, P.warm, 0.55 * min(1, 2 * kit.cub)) : P.belly, 0.92 * under), lit)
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

// What the coat of a pup's head needs to know about the skin below it.
export interface Scalp {
  tint: (p: V, n: V) => Rgb // its color, with any markings
  bare: (p: V) => boolean // nose, nostrils and lips
}

// The coat of a pup's head: velvet from the rims of the eyes and the nose, longer and
// longer over brow and cheeks, tousled over the crown and the back.
function tousle(out: Hide, f: Field, kit: Kit, { tint, bare }: Scalp) {
  const { cub, hs, face, palette: P, preview, rng } = kit
  const count = preview ? 2600 : cub < 1 ? 7000 : 9600,
    lens = cubLens(kit.d),
    { at: eye } = cubEye(kit.d.face, cub, false, !!kit.plan.cub?.plumes),
    o0 = face(0, 0)
  // How far back on the head a root lies. Below zero grows velvet, and from one on the
  // longest locks.
  const zone = (e: V) => e[0] + 0.62 * step(e[1], 0.15, 1) + 0.3 * step(-e[1], -0.05, 0.5) * step(e[2], 0.45, 0.8) + 0.5
  // Which way they are combed: back from the nose, up over the brow, down the cheeks.
  const comb = (ray: V, n: V, away: V, clear: number, s: number): V => {
    const lie: V = add([0.85, 0.1 + 0.75 * ray[1], 0.3 * ray[2]], [away[0], away[1], away[2] * s], 0.7 / clear)
    return unit(add(lie, n, -(lie[0] * n[0] + lie[1] * n[1] + lie[2] * n[2])))
  }
  // The longer locks gather in tufts that are drawn to a point. Each has a middle and an end.
  const tufts: { o: V; end: V; L: number }[] = []
  const many = preview ? 170 : 290
  for (let i = 0; i < many; i++) {
    const y = 1 - (2 * (i + 0.5)) / many,
      a = i * 2.399963 + 0.4 * rng(),
      r = sqrt(1 - y * y),
      size = rng(),
      turn = rng() - 0.5
    const ray: V = [r * Math.cos(a), y, r * sin(a)]
    const o = f.cast(o0, ray),
      e: V = [(o[0] - o0[0]) / hs, (o[1] - o0[1]) / hs, abs(o[2]) / hs]
    const long = step(zone(e), 0.02, 0.95)
    if (!long || hypot(...e) > 1.35 + 1.4 * (1 - cub)) continue
    const n = f.normal(...o),
      away: V = [e[0] - eye.x, e[1] - eye.y, e[2] - eye.z]
    const lie = comb(ray, n, away, hypot(...away) / lens, Math.sign(o[2])),
      crown = step(ray[1], 0.3, 0.85) * (1 - 0.5 * step(abs(ray[2]), 0.35, 0.7))
    const dir = unit(add(add(lie, n, 0.3 + 0.35 * long + 0.45 * crown * size), cross(n, lie), turn * 0.5))
    const L = (0.13 + 0.2 * long + 0.12 * size + 0.72 * crown * long * size * size) * hs * (0.45 + 0.55 * cub)
    tufts.push({ o, L, end: add(add(o, dir, L), [0.16 * L * crown, -0.1 * L, 0]) })
  }
  for (let i = 0; i < count; i++) {
    const y = 1 - (2 * (i + 0.5)) / count,
      a = i * 2.399963,
      r = sqrt(1 - y * y)
    const ray: V = [r * Math.cos(a), y, r * sin(a)]
    const tone = rng(),
      turn = rng() - 0.5,
      size = rng()
    if (y < -0.86) continue
    const o = f.cast(o0, ray)
    // Straight back a ray runs on through the body.
    if (hypot(...add(o, o0, -1)) > (ray[0] < -0.3 ? 1.6 : 1.35 + 1.4 * (1 - cub)) * hs || f.sample(...o).part !== PART.head) continue
    const e: V = [(o[0] - o0[0]) / hs, (o[1] - o0[1]) / hs, abs(o[2]) / hs]
    const away: V = [e[0] - eye.x, e[1] - eye.y, e[2] - eye.z],
      clear = hypot(...away) / lens
    if (clear < 1.2 || bare(o)) continue
    if (cub < 1 ? hypot(e[0] - 0.22, e[1] - 0.56, e[2] - 0.98) < 0.2 : hypot(...e) > 1.07 && e[0] > 0.05 && e[2] > 0.6) continue // the ears
    const start = zone(e) + 0.22 * turn
    const fuzz = step(start, -0.35, 0.3),
      long = step(start, 0.05, 1)
    // The longer they are, the fewer it takes.
    if (i % 2 && cub === 1 && fuzz > 0.35 + 0.65 * tone) continue
    const n = f.normal(...o)
    const crown = step(ray[1], 0.3, 0.8)
    const lie = comb(ray, n, away, clear, Math.sign(o[2]))
    let dir = unit(add(add(lie, n, 0.22 + 0.04 * fuzz + 0.26 * long + 0.5 * crown * long * (0.5 + size)), cross(n, lie), turn * (0.5 + 0.5 * long))),
      L = (0.075 + 0.045 * fuzz + 0.2 * long + 0.2 * crown * long * size * size) * hs * (0.8 + 0.4 * size) * (0.45 + 0.55 * cub) * (1 - 0.35 * step(-e[0], 0.85, 1.1)),
      deep = 0
    if (long > 0.04) {
      let best = 9,
        at = tufts[0]
      for (const c of tufts) {
        const d = hypot(c.o[0] - o[0], c.o[1] - o[1], c.o[2] - o[2])
        if (d < best) [best, at] = [d, c]
      }
      // Locks at the edge of a tuft are shorter and lie in its shade.
      const off = best / at.L,
        much = step(long, 0.04, 0.3) * (1 - step(off, 0.7, 1.1)),
        to = add(at.end, o, -1)
      dir = unit(add(dir, unit(to), 2 * much))
      L += (hypot(...to) * (1 - 0.35 * off) * (0.8 + 0.2 * size) - L) * much
      deep = much * step(off, 0.12, 0.55)
    }
    const own = tint(o, n)
    const tip = dim(mixC(own, P.tip, 0.1 + 0.3 * long * (0.4 + 0.6 * tone)), 1.04 + 0.26 * (tone - 0.5) * (1 - 0.4 * long)),
      base = dim(mixC(own, P.deep, 0.06 + (cub === 1 ? 0.6 : 0.25) * long), 0.96 - (cub === 1 ? 0.56 : 0.18) * long),
      dusk = 1 - 0.5 * deep
    vane(out, add(o, n, -0.004), dir, add(cross(n, dir), n, turn * 0.5 * long), L, L * (0.4 - 0.23 * step(start, -0.1, 0.7)) * (preview ? 1.5 : 1) * (cub === 1 ? 1 : 1 + 0.35 * step(long, 0, 0.3)), (t) => dim(mixC(base, tip, step(t, 0.05, 0.85)), dusk), {
      kind: 3,
      skin: n,
      seed: Math.floor(rng() * 16),
      rows: long < 0.3 ? 2 : preview ? 3 : 4,
      point: 0.35 + 0.5 * long,
      camber: 0.3,
      curl: [0.05 * fuzz + 0.12 * crown, -0.12 * fuzz + 0.02 * crown, 0],
      anchor: o,
      // Toward level three the back of the head flares out into the neck, and locks
      // follow it there.
      hug: cub < 1 && long > 0.05 ? (p) => { const d = f.at(...p), up = 0.012 + 0.16 * hypot(...sub(p, o)); return d < up && dot(sub(p, o), dir) > 0.2 * L ? add(p, n, up - d) : p } : undefined,
    })
  }
}

// Down stands up in soft spikes over the back of a furry or feathered cub's head.
export const ruffle = (out: Hide, f: Field, kit: Kit, scalp: Scalp) => dressing(kit, (kit) => (kit.plan.pelt ? tousle : spikes)(out, f, kit, scalp))
function spikes(out: Hide, f: Field, kit: Kit, scalp: Scalp) {
  const { cub, hs, face, palette: P, plan, preview, rng } = kit
  const fur = !!plan.pelt
  const count = Math.round((plan.cub?.plumes ? 2800 + 1200 * step(cub, 0.5, 1) : 1700) * (preview ? 0.4 : 1)),
    lens = cubLens(kit.d),
    { at: eye } = cubEye(kit.d.face, cub, false, !!kit.plan.cub?.plumes)
  const many = plumes(kit)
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
    const from: V = [(o[0] - face(0, 0)[0]) / hs - eye.x, (o[1] - face(0, 0)[1]) / hs - eye.y, abs(o[2]) / hs - eye.z]
    const clear = hypot(...from) / lens
    // Straight back a ray runs on through the body.
    if (hypot(...add(o, face(0, 0), -1)) > 1.3 * hs || f.sample(...o).part !== PART.head) continue
    if (clear < (plan.cub?.plumes ? 1.26 : 1.34) || (back < 0 && !chin && from[0] < (from[1] > 0 ? (fur ? -0.2 : plan.cub?.plumes ? -1.1 : -0.7) : plan.cub?.plumes ? -0.5 : -0.05))) continue
    const near = 1 - step(clear, 1.5, 2.6)
    const away: V = [from[0] / lens, from[1] / lens, (from[2] * Math.sign(o[2])) / lens]
    // It lies along the skin, combed back and away from the eyes.
    let lie = add([0.8, 0.12 + 0.35 * ray[1], 0.35 * ray[2]], away, 0.6 * near)
    lie = unit(add(lie, n, -(lie[0] * n[0] + lie[1] * n[1] + lie[2] * n[2])))
    // A lion cub already shows a ring of mane.
    const ring = (plan.cub?.ruff ?? 0) * step(back, 0.08, 0.3) * (1 - step(back, 0.7, 1))
    const top = fur ? step(ray[1], 0.25, 0.8) : 0 // tousled above
    const dir = unit(add(add(lie, n, (fur ? 0.22 + 0.5 * top : 0.3 - (plan.cub?.plumes ? 0.05 * cub * (1 - step(back, -0.1, 0.3)) : 0)) + 0.35 * grown + 0.9 * ring), cross(n, lie), turn * (0.5 + 0.7 * top)))
    const L = (0.13 + 0.3 * grown + 0.13 * top + 0.5 * ring) * (1 - 0.3 * near) * hs * (0.75 + 0.5 * rng()) * (0.35 + 0.65 * cub)
    const below = step(-ray[1], 0.2, 0.6)
    let tip = dim(mixC(mixC(mixC(P.skin, P.tip, 0.35 + 0.5 * tone), P.warm, 0.5 * ring), P.belly, fur ? 0.3 * cub + 0.35 * below : 0.75 * below), fur ? 1 + 0.35 * cub : 1)
    if (plan.cub?.plumes) tip = mixC(tip, mixC(many(tone), P.belly, 0.7 * below), 0.85 * grown + 0.15)
    // On the face it hardly differs from the skin.
    const face1 = plan.cub?.plumes ? cub * (1 - step(back, -0.1, 0.3)) : 0
    const base = fur ? mixC(root, P.skin, 0.6 * cub) : mixC(dim(mixC(root, P.skin, 0.6 + 0.4 * face1), 1 + 0.3 * face1), P.belly, 0.65 * below)
    vane(out, add(o, n, 0.004 * face1 - 0.004), dir, add(cross(n, dir), n, turn * 0.6), L, L * (fur ? 0.15 : 0.2 - 0.08 * ring + 0.1 * face1) * (preview ? 1.5 : 1), (t) => mixC(base, tip, step(t, 0.05, 0.8)), {
      kind: fur || ring || back < -0.1 ? 2 : 0, // streaks on the brow of a chick
      seed: Math.floor(rng() * 16),
      rows: preview ? 4 : plan.cub?.plumes && back < 0 ? 4 : 6,
      point: 0.8,
      camber: 0.3,
      curl: [0.08, -0.12, 0],
      anchor: o,
    })
  }
}

// A swimmer's grin shows two rows of tiny teeth, set back behind the lips.
export function milkTeeth(out: Hide, f: Field, kit: Kit, { lip, part }: Skull) {
  const { hs, face } = kit
  const n = kit.preview ? 16 : 27
  for (const down of [1, -1])
    for (let i = 0; i < n; i++) {
      const a = ((i + (down > 0 ? 0.5 : 0)) / n - 0.5) * PI * 0.96
      let x = -1.2,
        p: V = [0, 0, 0]
      // The lip rises and falls along the way, so look for the skin a few times.
      const edge = (x: number) => lip(x) - (down > 0 ? 0 : part(x))
      for (let k = 0; k < 5; k++) {
        p = f.cast(face(-0.62, edge(x) + 0.05 * down), [-Math.cos(a), 0, sin(a)])
        x = (p[0] - face(0, 0)[0]) / hs
      }
      const gap = part(x)
      if (gap < (down > 0 ? 0.075 : 0.045) || (down > 0 && x > -1)) continue
      const full = min(1, gap / 0.09),
        L = (0.017 + 0.024 * abs(sin(i * 1.9 + down))) * hs * full,
        r = (0.014 + 0.007 * abs(sin(i * 2.7))) * hs
      const inward = unit([Math.cos(a), 0, -sin(a)])
      const o = add([p[0], face(0, edge(x))[1] + (down > 0 ? -0.012 : -0.02) * hs, p[2]], inward, (down > 0 ? 0.035 : 0.05) * hs)
      thorn(out, [o, add(o, [0, -down, 0], 0.02 * hs * full + 0.5 * L), add(add(o, [0, -down, 0], 0.02 * hs * full + L), inward, -0.2 * L)], [r, 0.72 * r, 0], () => hex('f1e7d3'), { steps: 4, sides: 6, anchor: p })
    }
}
