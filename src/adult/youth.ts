import { Color } from 'three'
import type { Field, Joint } from '../field.ts'
import type { V } from '../mesh.ts'
import { add, mixC, step, type Rgb } from '../plating.ts'
import { eyeSpace, gazeAxis } from './gaze.ts'
import type { Style } from '../dragon.ts'
import { rgb } from './tones.ts'
import { knob, type DNA } from '../dna.ts'
import { figure, physique, stance } from '../shape.ts'
import { PART, type Head, type HeadPlan, type Kit, type Palette, type Plan } from './types.ts'

// Level two still has to read as the hatchling that was there a level ago.
// Everything childlike fades out with `youth`: one at hatching, zero for a
// grown dragon, whose drawing is then used exactly as it stands.

// What is left of the hatchling itself: all of it at level one, about half at level
// two and nothing from level three on, when the jaw has formed.
const WEANED = 1 - (2 / 7) ** 0.86
export const infancy = (youth: number) => Math.max(0, (youth - WEANED) / (1 - WEANED))

const BIG = 1.15 // how much larger the eyes open at hatching
const REACH = 27 // and how far around them the face makes room, in head pixels

// Bend the landmarks of a grown body and head toward a cub's, and to the build
// and proportions this dragon inherited.
export function proportions(d: DNA, plan: Plan, face: HeadPlan, youth: number, up = false) {
  const { k } = plan
  const { stout, neck, legs } = physique(d)
  const cub = infancy(youth)
  const rise = stance(d, plan.ground, legs)
  const form = figure(d, cub, up, youth)
  // A cub has little neck to lose.
  const reach = form?.neck ?? 0
  const tuck = 0.52 * youth + neck - reach * (reach < 0 ? 1.05 - 0.6 * youth : 1.05)
  const [ax, ay] = plan.chest,
    [bx, by] = plan.nape
  const nx0 = bx - ax,
    ny0 = by - ay,
    run = Math.hypot(nx0, ny0)
  // How far up the neck a body landmark sits, fading away from its axis.
  const along = (x: number, y: number) => {
    const t = ((x - ax) * nx0 + (y - ay) * ny0) / run ** 2
    const off = ((x - ax) * ny0 - (y - ay) * nx0) / run
    return Math.min(1.25, Math.max(0, t)) * Math.exp(-((off / 85) ** 2))
  }
  const at = (x: number, y: number, z = 0): V => {
    // Short neck, short legs and a compact trunk.
    const pull = tuck ? tuck * along(x, y) : 0
    const [back, high] = form?.shift(x, y) ?? [0, 0]
    return [
      (x + back - pull * nx0 - plan.x0) * k * (1 - 0.32 * youth),
      (plan.ground - y + high + pull * ny0 + rise(x, y)) * k * (1 - 0.38 * youth),
      z * k * (1 - 0.04 * youth) * (form && z ? form.width([x, y, z]) : 1),
    ]
  }
  const j = (x: number, y: number, z: number, r: number): Joint => {
    const p = at(x, y, z)
    const R = r * k * stout * (1 + 0.2 * youth)
    if (youth) {
      // Chubby feet still stand on the ground instead of sinking into it.
      const rest = Math.min(0, (plan.ground - y) * k - r * k * stout)
      if (p[1] - R < rest) p[1] = rest + R
    }
    return [...p, R]
  }

  const head = 1 + 0.7 * (knob(d, 'skull') / 100 - 1)
  // A borrowed head meets the neck it lands on halfway.
  const fit = (plan.head ?? 1) * (plan.girth / face.girth) ** 0.6 * (1 + 0.78 * youth) * head
  const nape = at(...plan.nape),
    chest = at(...plan.chest)
  const [nx, ny] = face.nape,
    [ex, ey, ez] = face.eye
  const lift = 0.1 * youth
  const snout = 1 - 0.42 * youth,
    skull = 1 - 0.12 * youth,
    dome = 1 + 0.09 * youth,
    broad = 1 + 0.2 * youth
  // A hatchling's head has a size of its own, and sits lower on the neck.
  const { head: big = 0.86, seat: [sx, sy] = [0.3, -0.45] } = plan.cub ?? {}
  const hk = face.k * fit + (((big * head * eyeSpace.z) / (ez * broad)) - face.k * fit) * cub
  const hs = (ez * broad * hk) / eyeSpace.z
  const back = cub * ((eyeSpace.x - sx) * hs - (ex - nx) * skull * hk),
    down = cub * ((eyeSpace.y - sy) * hs - (ny - ey) * hk - lift)
  // The muzzle stretches ahead of the eyes, before anything else bends it.
  const muzzle = 1 + 1.4 * (knob(d, 'muzzle') / 100 - 1),
    front = ex - 16
  const large = BIG * youth + 0.95 * (knob(d, 'eyes') / 100 - 1)
  // The face opens up around each eye.
  const swell = (x: number, y: number, z: number) => {
    if (!large) return 0
    const far = (x - ex) ** 2 + (y - ey) ** 2 + (Math.abs(z) - ez) ** 2
    return large * Math.exp(-far / REACH ** 2)
  }
  const h = (x: number, y: number, z = 0): V => {
    if (x < front) x = front + (x - front) * muzzle
    const m = swell(x, y, z)
    const u = x + (x - ex) * m,
      v = y + (y - ey) * m
    // Short muzzle, high forehead.
    const px = u < ex ? (ex - nx) * skull + (u - ex) * snout : u < nx ? (u - nx) * skull : u - nx
    const py = v < ey ? ny - ey + (ey - v) * dome : ny - v
    return [nape[0] + px * hk + back, nape[1] + py * hk + lift + down, z * hk * broad]
  }
  const hj = (x: number, y: number, z: number, r: number): Joint => [
    ...h(x, y, z),
    // The muzzle slims as it shortens, or it would end in a bulb.
    r * hk * (1 + 0.6 * swell(x, y, z)) * (1 + 0.08 * youth) * (1 - 0.26 * youth * step(ex - x, 8, 34)),
  ]
  const unhead = (p: V): V => {
    const px = (p[0] - nape[0] - back) / hk,
      py = (p[1] - nape[1] - lift - down) / hk,
      z = p[2] / hk / broad
    const draw = (x: number) => (x < front ? front + (x - front) / muzzle : x)
    if (!youth && !large) return [draw(nx + px), ny - py, z]
    const bridge = (ex - nx) * skull
    const u = px < bridge ? ex + (px - bridge) / snout : px < 0 ? nx + px / skull : nx + px
    const v = py > ny - ey ? ey - (py - ny + ey) / dome : ny - py
    // The swelling only pushes away from the eye, so undo it along that line.
    const far = (u - ex) ** 2 + (v - ey) ** 2,
      side = Math.exp(-((Math.abs(z) - ez) ** 2) / REACH ** 2) * large
    let t = 1
    if (far < (3 * REACH) ** 2)
      for (let i = 0; i < 6; i++) {
        const q = side * Math.exp((-far * t * t) / REACH ** 2)
        t -= (t * (1 + q) - 1) / (1 + q * (1 - (2 * far * t * t) / REACH ** 2))
      }
    return [draw(ex + (u - ex) * t), ey + (v - ey) * t, z]
  }
  const near = (dx: number, dy: number, dz = 0): V => {
    const u = k * (1 + 0.6 * youth) * head
    return [nape[0] + (dx < 0 ? dx * skull : dx) * u, nape[1] - dy * u + lift, dz * u]
  }
  // Spread the mass once the body is sculpted. Each piece grows by where it sits
  // and what it is, and whatever lies on the ground stays there.
  const spread = form && ((f: Field) => {
    const place = (p: V) => at(...p)
    const hip = at(...form.hip)[1]
    f.swell((p, r, part) => {
      const { near, w } = form.shares(p, place, k)
      const trunk = form.mean(w)
      let much = trunk
      if (part === PART.limb || part === PART.paw) {
        // Shoulders and thighs belong to the trunk as much as to the leg.
        const high = step(p[1] / hip, 0.4, 1)
        much = (part === PART.paw ? 1 + 0.6 * (form.limbs - 1) : form.limbs) * trunk ** ((0.6 - 0.5 * youth) * high)
      } else if (part === PART.neck) {
        const t = ((p[0] - chest[0]) * (nape[0] - chest[0]) + (p[1] - chest[1]) * (nape[1] - chest[1])) / Math.hypot(nape[0] - chest[0], nape[1] - chest[1]) ** 2
        much = trunk ** (1 - 0.72 * step(t, 0.1, 1))
      } else if (part === PART.tail) {
        const off = step(near, 25, 130) * w[2]
        much = trunk ** (1 - off) * form.tail ** off
      }
      // Several sliders can meet on one leg. Past this it would grow into its
      // neighbors, and the joined skin would tear when they move apart. The short
      // legs of the young stand closer together.
      const most = 1.4 - 0.2 * youth
      if ((part === PART.limb || part === PART.paw) && much > most) much = most + 0.25 * (much - most)
      const under = p[1] - r,
        lift = (1 - step(under, 0.02, 0.3)) * r * (much - 1)
      // A belly may sag to the ground, not into it.
      return { much, lift: Math.max(lift, Math.min(under, 0.02) - p[1] + r * much) }
    })
  })
  return { cub, at, j, h, hj, hk, nape, unhead, near, stout, spread, tail: form?.tail ?? 1, room: form?.room ?? 1, eyes: 1 + 0.8 * large + 0.3 * youth }
}

// Melt the bones of a grown skull into a round forehead and full cheeks. Brows,
// ridges and folds are thin masses that harden with age.
export function babyFace(f: Field, kit: Kit, [ex, ey, ez]: V, skull: Head) {
  const { youth, h, hj, hk } = kit
  if (!youth) return skull.skull(f)
  const soft = { part: PART.head, scale: 0.035, flow: [1, -0.2, 0] as V }
  const r = 0.35 + 0.65 * youth
  f.cone(hj(ex + 27, ey - 9, 0, 29 * r), hj(ex + 50, ey - 3, 0, 32 * r), {
    ...soft,
    blend: 0.16,
    squash: [[0, 0, 1], 1.2],
  })
  const first = f.count
  skull.skull(f)
  const eye = hj(ex, ey, ez, 1)
  f.soften(first, (a, b, blend, cut) => {
    const size = Math.max(a[3], b[3]) / hk
    const middle = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.abs(a[2] + b[2]) / 2]
    const off = Math.hypot(middle[0] - eye[0], middle[1] - eye[1], middle[2] - eye[2]) / hk
    if (cut) {
      // Large eyes fill their sockets. The mouth is only a seam under the lip
      // and hollows out as the jaw learns to open.
      const fade = off < 14 ? 0.75 * youth : size > 9 ? Math.min(0.96, 1.3 * youth) : 0.6 * youth
      return { fade, depth: 0, blend: blend * (1 + youth) }
    }
    // Ridges are the last to rise, over a brow that already carries them.
    const brow = middle[1] > eye[1] && middle[2] > 7 * hk && middle[0] > eye[0] - 45 * hk
    const thin = 1 - step(size, brow ? 18 : 6, brow ? 40 : 13)
    return { fade: (brow ? step(youth, size < 9 ? 0 : 0.15, size < 9 ? 0.32 : 0.8) : 0.8 * youth) * thin, depth: 9 * hk, blend: blend * (1 + 2.2 * youth) }
  })
  // Round cheeks swallow the back of the jaw and leave a short, soft smile.
  if (skull.cheek) {
    const [x, y, z, w] = skull.cheek,
      c = 0.3 + 0.7 * youth
    for (const s of [1, -1])
      f.cone(hj(x, y, z * s, w * c), hj(x + 28, y - 8, (z + 1) * s, (w + 3) * c), { ...soft, blend: 0.13 })
    f.cone(hj(x + 6, y + 4, 0, w * c), hj(x + 34, y - 4, 0, w * c), { ...soft, blend: 0.13, squash: [[0, 0, 1], 1.7] })
  }
  // Seat each large eye in a low, wide swelling of the face, facing the way the
  // eye does, so the lids run into brow and cheek instead of ringing a ball.
  const R = skull.eye.r * hk * kit.eyes,
    full = step(youth, 0, 0.3)
  for (const s of [1, -1]) {
    const n: V = [gazeAxis[0], gazeAxis[1], s * gazeAxis[2]]
    const wide = 1.72,
      flat = 0.5
    // Its surface meets the rim of the lens.
    const rim = flat * Math.sqrt(wide ** 2 - 1)
    const o = add(h(ex, ey, s * ez), n, -(rim + 0.1 + 0.5 * (1 - full)) * R)
    f.ball([...o, wide * R], { ...soft, blend: 0.9 * R, squash: [n, flat] })
  }
}

// A cub's chin is narrow and soft, tucked under the upper lip.
export function babyJaw(f: Field, { youth, hk }: Kit, skull: Head) {
  if (!youth) return
  f.tuck(1 - (skull.fur ? 0.16 : 0.1) * youth, (skull.fur ? 5.5 : 2.4) * youth * hk)
  f.soften(0, (a, b, blend, cut) => {
    const thin = 1 - step(Math.max(a[3], b[3]) / hk, 6, 12)
    return { fade: cut ? 0 : (0.16 + 0.74 * thin) * youth, depth: 5 * thin * hk, blend: blend * (1 + 1.6 * youth) }
  })
}

// Teeth come through late. Before that a closed mouth hides them.
export const milk = (age: number) => step(age, 0.3, 1)

// Colors of the hatchling, settling into the lineage's own.
export function nursery(own: Palette & { eye: Rgb }, c: Style, plan: Plan, youth: number) {
  if (!youth) return
  const skin = rgb(c.skin),
    light = rgb(c.light),
    dark = rgb(c.dark),
    belly = rgb(c.belly)
  const first: Partial<Record<keyof Palette | 'eye', Rgb>> = {
    skin,
    deep: mixC(dark, skin, 0.3),
    warm: mixC(skin, light, 0.6),
    belly,
    shade: mixC(belly, skin, 0.4),
    tip: light,
    web: mixC(skin, light, 0.35),
    bone: dark,
    eye: rgb(c.iris),
  }
  // Leathery wings are thin and brown under the down.
  if (plan.pelt) {
    first.web = mixC(first.web!, rgb(new Color('#bd7f52')), 0.6)
    const cub = infancy(youth)
    first.web = mixC(first.web, rgb(new Color('#5f4136')), 0.85 * cub)
    // The down itself has less color than the wolf's coat, with darker roots.
    const ashen = (c: Rgb, l: number): Rgb => {
      const grey = 0.3 * c[0] + 0.55 * c[1] + 0.15 * c[2]
      return mixC(c, [grey * 0.97 * l, grey * l, grey * 1.1 * l], 0.62 * cub)
    }
    first.skin = ashen(first.skin!, 0.84)
    first.deep = ashen(first.deep!, 0.72)
    first.warm = ashen(first.warm!, 0.9)
    first.tip = ashen(first.tip!, 1)
    first.bone = mixC(first.bone!, first.skin!, 0.3 * cub)
  }
  // Young horn is golden.
  else if (!plan.fins) first.horn = mixC(own.horn, rgb(new Color('#d9a24c')), 0.6)
  if (plan.down || plan.fins) first.horn = mixC(dark, rgb(c.ink), plan.down ? 0.5 : 0)
  // A chick is browner under its gold.
  if (plan.cub?.plumes) {
    const cub = infancy(youth),
      dip = (c: Rgb, h: number, l: number): Rgb => rgb(new Color(...c).offsetHSL(h * cub, 0.03 * cub, l * cub))
    first.skin = dip(first.skin!, 0.004, -0.085)
    first.deep = dip(first.deep!, 0.004, -0.075)
    first.warm = dip(first.warm!, 0.014, -0.07)
    first.tip = dip(first.tip!, 0.02, 0.02)
    first.web = dip(first.web!, 0.018, -0.02)
  }
  // A swimmer hatches bluer than it grows up to be, over a belly like cream.
  if (plan.fins) {
    const cub = Math.max(infancy(youth), (plan.cub?.perched ? 0.85 : 0.6) * step(youth, 0.4, 0.66)),
      pale = Math.max(Math.min(1, 1.8 * infancy(youth)), cub),
      cream = rgb(new Color('#f1f2f1')),
      dip = (c: Rgb): Rgb => rgb(new Color(...c).offsetHSL(0.018 * cub, 0.03 * cub, 0.004 * cub))
    first.belly = mixC(first.belly!, cream, 0.92 * pale)
    first.shade = mixC(first.shade!, cream, 0.5 * cub)
    for (const key of ['skin', 'deep', 'warm', 'tip', 'web'] as const) first[key] = dip(first[key]!)
    first.bone = mixC(first.bone!, first.skin!, 0.8 * cub)
  }
  for (const [key, color] of Object.entries(first) as [keyof Palette | 'eye', Rgb][])
    own[key] = mixC(own[key], color, youth ** 0.8)
}

// How much of the hatchling's look a swimmer with a perched head keeps at level three.
export const lingering = ({ plan, cub, youth }: Pick<Kit, 'plan' | 'cub' | 'youth'>) => (plan.cub?.perched && !cub ? step(youth, 0.4, 0.66) : 0)

// Scales come through in patches, first along the back and the legs. A hatchling has none.
export function unscaled(p: V, n: V, youth: number) {
  if (!youth) return false
  const patch =
    0.5 +
    0.24 * Math.sin(p[0] * 7.1 + 2.3 * Math.sin(p[1] * 4.3)) * Math.cos(p[1] * 6.3 + 1.7 * Math.sin(p[2] * 5.1)) +
    0.16 * Math.sin(p[2] * 9.7 + p[0] * 5.9)
  return patch + 0.22 * n[1] < step(youth, 0.1, 1) * 1.08 + 0.1 * step(youth, 0.9, 1)
}
