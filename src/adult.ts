import * as T from 'three'
import type { Style } from './dragon.ts'
import { scatter } from './coats.ts'
import { bold, FADE, marks, PANDA } from './markings.ts'
import { lights } from './elements.ts'
import { growth, knob, maturity, random, type DNA } from './dna.ts'
import { cursorGaze, expression, type GazeInput } from './eyes.ts'
import { Field, type Sample } from './field.ts'
import { moveBody, moveHead, type Motion } from './gestures.ts'
import { legwork, mingle, owner, weigher, type Limb } from './legs.ts'
import { wagger } from './tails.ts'
import type { Materials, V } from './mesh.ts'
import { crown } from './adult/crowns.ts'
import { velvet } from './adult/chick.ts'
import { closeJaw, cubFace, cubHide, cubSkull, milkTeeth, nestle, ruffle, surfaced } from './adult/cub.ts'
import { flourish } from './adult/flourish.ts'
import { eyeSpace, gazers, lensSize } from './adult/gaze.ts'
import { heads, plans } from './adult/index.ts'
import { membranes } from './adult/membranes.ts'
import { bridging, coverage, furry } from './adult/pelt.ts'
import { halo } from './adult/mutations.ts'
import { collar, fitted, melting, shoulder, shoulders, stained } from './adult/roots.ts'
import { tailField, tailSize, tailTip, type TailEnd } from './adult/tails.ts'
import { dye } from './adult/tones.ts'
import { PART, type Body, type Coating, type Kit, type Spinner } from './adult/types.ts'
import { wingShape } from './adult/wings.ts'
import { silken } from './scales.ts'
import { babyFace, babyJaw, proportions, unscaled } from './adult/youth.ts'
import {
  Hide,
  add,
  clamp,
  cross,
  curve,
  dim,
  dot,
  mixC,
  mixV,
  plates,
  ridge,
  shield,
  spiker,
  step,
  sub,
  thorn,
  unit,
  vane,
  type Finish,
  type Rgb,
} from './plating.ts'

// Compose one adult from a body plan, a head and the parts it inherited, then
// skin, plate and rig it. The shapes themselves live in src/adult/.
// `infant` holds the colors it hatched with.
export function sculptAdult(d: DNA, c: Style, infant: Style, materials: Materials, preview: boolean, afoot = false) {
  const age = maturity(d),
    youth = 1 - age
  const plan = plans[d.body],
    face = plan.heads?.[d.face] ?? heads[d.face]
  const { k } = plan
  const { cub, at, j, h, hj, hk, nape, unhead, near, eyes, stout, spread, tail: heft, room } = proportions(d, plan, face, youth, afoot)
  const nx = face.nape[0],
    ny = face.nape[1]
  const { palette, trim, eye } = dye(d, plan, age, infant)
  // The color a fading coat melts into, which its tail ends in.
  const flare: Rgb = [infant.flare.r, infant.flare.g, infant.flare.b]
  const melt = (a: Rgb, light: number, much: number) => mixC(a, dim(flare, light), much)
  const faded = { ...trim, deep: melt(trim.deep, 0.3, 0.8), skin: melt(trim.skin, 0.8, 0.8), warm: melt(trim.warm, 0.9, 0.8), web: melt(trim.web, 0.9, 0.7), tip: melt(trim.tip, 1, 0.4) }
  const rng = random(Math.imul(d.seed + 311, 2654435761) >>> 0)
  const bone = (t: number): Rgb => mixC(mixC(palette.deep, palette.skin, 0.5), palette.tip, t ** 0.8)
  const spike = spiker(rng, bone)
  const { pelt } = plan
  // Small spikes grow as feathers or tufts on soft-coated bodies.
  const tuft: typeof spike = (out, f, p, dir, len, r, lean = [0, 0, 0], ink = bone) => {
    const o = f.settle(p),
      n = f.normal(...o)
    const a = unit(add(unit(dir), n, Math.max(0, 0.3 - dot(unit(dir), n))))
    const L = len * (1.25 + 0.3 * rng())
    vane(out, add(o, n, -0.02), a, cross(n, a), L, Math.min(r * 1.25, L * 0.2), ink, {
      seed: Math.floor(rng() * 16),
      rows: 5,
      point: 0.7,
      camber: 0.3,
      curl: mixV([0, 0, 0], lean, 0.4),
      anchor: o,
    })
  }
  // The head group is scaled to the eyes, which every face carries in one place.
  const eyeAt = h(...face.eye)
  const hs = eyeAt[2] / eyeSpace.z
  const seat = new T.Vector3(eyeAt[0] - eyeSpace.x * hs, eyeAt[1] - eyeSpace.y * hs, 0)
  const kit: Kit = {
    d,
    age,
    youth,
    cub,
    preview,
    // Gryphons hatch on their feet and learn to sit later.
    up: afoot || (cub > 0 && d.body === 12),
    rng,
    palette,
    trim,
    eye,
    eyes,
    spikes: 0.12 + 0.88 * age,
    arms: knob(d, 'arms') / 100,
    crown: (d.horns / plan.horns) ** 0.95 * (0.14 + 0.86 * age + 0.15 * cub),
    plan,
    k,
    at,
    j,
    h,
    hj,
    hk,
    unhead,
    room,
    hs,
    face: (x, y, z = 0) => [seat.x + x * hs, seat.y + y * hs, z * hs],
    near,
    bone,
    spike: plan.soft ? tuft : spike,
    wool: () => -1,
    turning: [],
  }
  kit.wool = coverage(kit)
  if (bold(d.pattern)) kit.worn = (root, color) => mixC(color, marked(color, root, [0, 1, 0], PART.neck), 0.78)
  const body = plan.build(kit),
    skull = face.build(kit)
  const finish: Finish = plan.skin ?? 'crust'

  // Skeleton
  const root = new T.Group(),
    rig = new T.Group()
  root.add(rig)
  const joint = (p: V, parent: T.Object3D = rig, origin: V = [0, 0, 0]) => {
    const b = new T.Bone()
    b.position.set(...sub(p, origin))
    parent.add(b)
    return b
  }
  const chestAt = at(...plan.chest)
  const base = joint([0, 0, 0]),
    chest = joint(chestAt)
  const head = new T.Group()
  head.scale.setScalar(hs)
  head.position.copy(seat)
  rig.add(head)
  const hinge = h(...skull.hinge)
  // Jaws sculpted open stay shut through childhood.
  const shut = step(youth, 0, 0.6)
  const jaw = new T.Bone()
  jaw.name = 'Jaw'
  jaw.position.set((hinge[0] - seat.x) / hs, (hinge[1] - seat.y) / hs, 0)
  head.add(jaw)
  const tailLine = curve(body.tail)
  const tailJoints = [0.18, 0.46, 0.72].map((t) => tailLine.getPoint(t).toArray() as V)
  const twin = d.mutation === 'Twin tails'
  const tails: T.Bone[] = []
  tailJoints.forEach((p, i) => tails.push(joint(p, tails[i - 1], i ? tailJoints[i - 1] : undefined)))
  // A second tail mirrors the first on bones of its own.
  const twins: T.Bone[] = []
  const flipZ = ([x, y, z]: V): V => [x, y, -z]
  if (twin)
    tailJoints.forEach((p, i) =>
      twins.push(joint(flipZ(p), twins[i - 1], i ? flipZ(tailJoints[i - 1]) : undefined)),
    )
  const neckAxis = sub(nape, chestAt),
    neckLength = dot(neckAxis, neckAxis)
  const tailPoints = tailLine.getSpacedPoints(48).map((p) => p.toArray() as V)
  const field = new Field(),
    jawField = new Field()
  body.field(field)
  spread?.(field)
  const tipDir = unit(tailLine.getTangent(1).toArray() as V)
  const end: TailEnd = {
    p: tailLine.getPoint(0.94).toArray() as V,
    tip: tailLine.getPoint(1).toArray() as V,
    dir: tipDir,
    r: body.tip * stout * heft,
    back: (x) => tailLine.getPointAt(clamp(1 - x / tailLine.getLength())).toArray() as V,
  }
  const dressed = !body.bareTail?.includes(d.tail)
  if (dressed) tailField(field, kit, end)
  // The wing is laid out before the body is sculpted, which grows a shoulder toward it.
  const shape = wingShape(kit)
  const hung = at(...mixV(plan.wing.at, plan.cub?.wing ?? plan.wing.at, cub))
  const flat = 1 - 0.3 * youth
  const wk = shape ? shape.k * plan.wing.size * (d.span / plan.span) ** 0.7 * (0.5 + 0.5 * age + (d.wings === 0 ? 0.12 : pelt ? 0.02 : plan.cub?.plumes ? 0.13 + 0.8 * step(cub, 0.5, 1) : plan.cub?.perched ? 0.11 : 0) * cub) : 1
  const unfold = new T.Matrix4().makeRotationFromEuler(new T.Euler(plan.wing.roll ?? 0, plan.wing.yaw ?? 0, plan.wing.pitch ?? 0))
  const w = (x: number, y: number, z: number): V => {
    const [sx, sy, sz] = shape!.socket
    return new T.Vector3((x - sx) * wk, (sy - y) * wk * flat, (z - sz) * wk).applyMatrix4(unfold).toArray() as V
  }
  const blade = shape && shoulder(field, shape, hung, wk, w),
    socket = blade?.socket ?? hung
  if (blade) shoulders(field, kit, blade)
  if (twin) field.mirror(PART.tail)
  const crownless = field.count
  babyFace(field, kit, face.eye, skull)
  skull.jaw(jawField)
  babyJaw(jawField, kit, skull)
  // A cub's mouth is shut at rest.
  const swing = -0.12 * skull.bite - skull.shut * shut
  const infantSkull = cub ? cubSkull(d, !!pelt, cub, !!plan.fins, !!plan.cub?.perched) : undefined
  const perched = !!infantSkull && !!plan.cub?.perched
  const toEye = (p: V): V => [(p[0] - seat.x) / hs, (p[1] - seat.y) / hs, p[2] / hs]
  if (infantSkull) {
    closeJaw(field, jawField, hk, hinge, swing)
    nestle(field, crownless, infantSkull, [seat.x, seat.y, 0], hs, cub)
  }
  const baby = infantSkull && cubFace(kit, infantSkull, toEye, cub, lensSize(kit, skull.eye, hs))
  skull.ears?.(field)
  const limbs = (body.limbs ?? []).flatMap(([slot, px]) =>
    [1, -1].map((side): Limb => ({ slot, side, joints: px.map(([x, y, z]) => at(x, y, z * side)) })),
  )
  const masses = field.masses().map(({ part, ...m }) =>
    limbs.length && (part === PART.limb || part === PART.paw) ? { ...m, limb: owner(limbs, m.a, m.b) } : m,
  )
  const legs = legwork(limbs, masses, rig)
  root.updateMatrixWorld(true)
  const trunkBones = [base, chest, head as unknown as T.Bone, jaw, ...tails, ...twins]
  const skeleton = new T.Skeleton([...trunkBones, ...legs.bones])
  const follows = limbs.length ? weigher(limbs, masses, cub) : () => undefined
  const bind = (p: V, part = field.sample(...p).part): number[] =>
    part === PART.head ? hold(p, part) : mingle(hold(p, part), follows(p), trunkBones.length)
  // The breast of a furry pup or a chick stands out ahead of its neck. It stays with the shoulders,
  // or it would shear off them whenever the head turns.
  const shy = (p: V) => ((pelt || plan.cub?.plumes) && cub ? 1 - step(cub, 0.1, 0.45) * (1 - step((p[1] - seat.y) / hs, pelt ? -1.2 : -1, pelt ? -0.88 : -0.76)) : 1)
  const hold = (p: V, part: number): number[] => {
    if (part === PART.head) return [2, 0, 0, 0, 1, 0, 0, 0]
    if (part === PART.tail) {
      // Follow the nearest tail. A coil can cross the midline on its way out.
      let best = 1e9,
        t = 0,
        far = false
      for (const s of twin ? [1, -1] : [1])
        tailPoints.forEach((q, i) => {
          const e = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - s * p[2]) ** 2
          if (e < best - 1e-9) {
            best = e
            t = i / 48
            far = s < 0
          }
        })
      const x = clamp((t - 0.06) / 0.27, 0, 2.999),
        i = Math.floor(x),
        o = far ? 7 : 4
      return i === 0 ? [0, o, 0, 0, 1 - x, x, 0, 0] : [o - 1 + i, o + i, 0, 0, 1 - (x - i), x - i, 0, 0]
    }
    if (part === PART.limb || part === PART.paw) return [0, 0, 0, 0, 1, 0, 0, 0]
    // Under a perched head the neck only starts to turn where the skull hides it.
    const turn = step(dot(sub(p, chestAt), neckAxis) / neckLength, 0.3, 1.02) ** (perched ? 4 : 1) * shy(p)
    const r = Math.hypot(...sub(p, chestAt))
    const swell = (1 - step(r, 0.35, 1.15)) * (1 - turn)
    return [0, 1, 2, 0, 1 - turn - swell, swell, turn, 0]
  }

  // Lineages that hatch in fur or feathers molt instead of going bare.
  const downy = !!body.plate.shape || !!pelt || (!!plan.down && youth > 0)
  const torso = new Hide(bind),
    mouth = new Hide(() => [3, 0, 0, 0, 1, 0, 0, 0])
  torso.floor = 0.012
  // The young have soft skin, and velvet where fur is about to grow.
  const silk = silken(cub, downy)
  // Small wet scales that catch the light one by one, see the shader of `slick`.
  if (plan.cub?.perched && cub) silk[1] = 4
  torso.silk = silk[0]
  const coarse = 0.01 * (plan.grain ?? k / 0.01) * (preview ? 6.2 : 3.7),
    fine = hk * (preview ? 3.4 : 1.38)
  // The skull needs a finer grid than the trunk. It is cut out by a box around
  // the head and a plane that slants behind the jaw.
  const [left, right, top, bottom, deep] = face.box
  const corner = h(left, bottom, -deep),
    opposite = h(right, top, deep)
  const split = h(nx + 8, ny)
  if (infantSkull) {
    const m = 0.08 * hs
    const low: V = [-Math.max(infantSkull.reach, infantSkull.front) - 0.25, 0.03 - infantSkull.chin, -1.02],
      high: V = [1, 0.95, 1.02]
    for (let i = 0; i < 3; i++) {
      const o = seat.getComponent(i)
      corner[i] = Math.min(corner[i], o + low[i] * hs - m)
      opposite[i] = Math.max(opposite[i], o + high[i] * hs + m)
    }
    split[0] = Math.max(split[0], seat.x + 0.8 * hs)
    split[1] = Math.min(split[1], seat.y - (infantSkull.chin - 0.5) * hs)
  }
  const cutAxis = unit(add(unit(neckAxis), [-1, 0, 0], 0.55))
  const ahead = (x: number, y: number, z: number) => dot(sub([x, y, z], split), cutAxis)
  const boxed = (x: number, y: number, z: number, m = 0) =>
    x > corner[0] + m && x < opposite[0] - m && y > corner[1] + m && y < opposite[1] - m && Math.abs(z) < opposite[2] - m

  const up: V = [0, 0.3, 0]
  // Scales come to a swimmer's face last.
  const bald = (p: V, n: V, s: Sample) => unscaled(p, n, youth) || (!!plan.fins && cub > 0 && s.part === PART.head)
  type Shell = { pos: number[]; idx: number[]; n?: V[]; s?: Sample[] }
  function skin(out: Hide, f: Field, coat: Coating, mesh: Shell) {
    mesh.n = []
    mesh.s = []
    const nor: number[] = [],
      uv: number[] = [],
      parts: number[] = [],
      col: Rgb[] = []
    for (let i = 0; i < mesh.pos.length; i += 3) {
      const p: V = [mesh.pos[i], mesh.pos[i + 1], mesh.pos[i + 2]]
      const n = f.normal(...p)
      nor.push(...n)
      const s = f.sample(...p),
        q = kit.unhead(p)
      mesh.n.push(n)
      mesh.s.push(s)
      parts.push(s.part)
      const bare = coat.base?.(p, n, s, q)
      const open = f.open(p, n)
      const { top, groove } = coat.paint(p, n, s, q, open)
      const plated = (downy || !bald(p, n, s)) && coat.size(p, n, s, q) > 0
      // Ridges thinner than this probe are worn pale.
      const worn = clamp((f.at(...add(p, n, -0.075)) + 0.075) / 0.05)
      const tone = bare ?? (plated ? groove : mixC(top, palette.tip, (s.part === PART.head ? 0.42 - 0.32 * youth : 0.12) * worn * (plan.fins ? 1 - Math.min(1, 1.8 * cub) : 1)))
      // Plumage does not reach behind the legs of a chick. Skin that dark would look
      // like a hole when one is raised.
      const shade = plan.soft && s.part !== PART.head ? Math.max(open, 0.6 * cub) : pelt && cub ? Math.max(open, 0.75) : plan.fins && s.part !== PART.head ? Math.max(open, 0.86 * cub) : open
      col.push(dim(tone, bare && Math.max(...bare) > 1 ? 1 : shade))
      uv.push(silk[0] + (bare || plated ? 0.1 : 1 - (plan.fins ? 0.9 * Math.min(1, 1.8 * cub) : pelt ? (s.part === PART.head ? 0.92 : 0.65) * Math.min(1, 1.9 * cub) : 0.65 * cub)), (pelt && cub && s.part !== PART.head ? 0 : silk[1]) + clamp((s.scale - 0.035) / 0.03))
    }
    out.put(finish, mesh.pos, mesh.idx, (i) => col[i], { nor, uv, parts })
  }
  function cover(
    out: Hide,
    f: Field,
    coat: Coating,
    mesh: Shell,
    scale: number,
    plate: Body['plate'] = body.plate,
  ) {
    const grow = preview ? 1.75 : 1
    // Young scales are thin and lie flat.
    const thin = 1 - 0.6 * youth
    return plates(out, finish, f, mesh.pos, {
      rng,
      ...plate,
      thick: plate.thick * thin,
      lift: plate.lift * thin,
      size: (p, n, s) =>
        !downy && bald(p, n, s) ? 0 : coat.size(p, n, s, kit.unhead(p)) * grow * scale,
      shape:
        downy && !plate.shape
          ? (p, s) => (s.part === PART.head || (pelt ? kit.wool(p, s) > 0 : unscaled(p, up, youth)) ? (pelt && cub ? 'down' : 'fur') : 'plate')
          : plate.shape,
      rows: bridging(kit) ? 3 : undefined,
      length: pelt && !plate.length ? (p, s) => (s.part === PART.head ? 2 : 2.7 * furry(kit.wool(p, s))) : plate.length,
      nap: baby ? (p, s) => (s.part === PART.head ? baby.flat(p) : 0) : skull.nap ? (p, s) => (s.part === PART.head ? skull.nap!(kit.unhead(p)) : 0) : downy && youth ? (p, s) => (s.part === PART.head ? sleek(kit.unhead(p)) : 0) : undefined,
      paint: (p, n, s, open) => coat.paint(p, n, s, kit.unhead(p), open),
    }, mesh.n && mesh.s && { n: mesh.n, s: mesh.s })
  }

  // Ventral shields. Every ray starts inside the body and finds the skin.
  const belly = body.belly
  const bellyPath = belly && curve(belly.path),
    bellyDown = belly && curve(belly.down)
  const bellyRow = (t: number) => {
    const { wide } = belly!
    const x = t * (wide.length - 1),
      i = Math.min(wide.length - 2, Math.floor(x))
    return {
      o: bellyPath!.getPoint(t).toArray() as V,
      down: unit(bellyDown!.getPoint(t).toArray() as V),
      wide: wide[i] + (wide[i + 1] - wide[i]) * (x - i),
    }
  }
  // Flattened rows: center, unit direction along the body, down and half width.
  const ROWS = belly ? 61 : 0
  const rows = new Float64Array(ROWS * 10)
  const line = Array.from({ length: ROWS }, (_, i) => bellyRow(i / (ROWS - 1)))
  line.forEach(({ o, down, wide }, i) =>
    rows.set([...o, ...unit(sub(line[Math.min(ROWS - 1, i + 1)].o, line[Math.max(0, i - 1)].o)), ...down, wide], i * 10),
  )
  // Angle from the belly midline, as a fraction of the half width.
  const underside = ([px, py, pz]: V) => {
    let best = 0.09,
      at = -1
    for (let r = 0; r < rows.length; r += 10) {
      const x = px - rows[r],
        y = py - rows[r + 1],
        z = pz - rows[r + 2]
      const off = Math.abs(x * rows[r + 3] + y * rows[r + 4] + z * rows[r + 5])
      if (off < best && x * x + y * y + z * z < 1.4) {
        best = off
        at = r
      }
    }
    if (at < 0) return 9
    const depth = (px - rows[at]) * rows[at + 6] + (py - rows[at + 1]) * rows[at + 7]
    return Math.abs(Math.atan2(pz - rows[at + 2], depth)) / rows[at + 9]
  }
  // The pale belly of a cub, which has no shields to end it. All rows nearby have a
  // say, so it never breaks where the nearest one changes.
  const gaps = new Float64Array(ROWS)
  const paunch = ([px, py, pz]: V, n: V) => {
    let least = Infinity
    for (let i = 0, r = 0; i < ROWS; i++, r += 10) {
      gaps[i] = (px - rows[r]) ** 2 + (py - rows[r + 1]) ** 2 + (pz - rows[r + 2]) ** 2
      least = Math.min(least, gaps[i])
    }
    let sum = 0,
      pale = 0
    for (let i = 0, r = 0; i < ROWS; i++, r += 10) {
      const w = Math.exp((least - gaps[i]) * 14)
      if (w < 0.01) continue
      const x = px - rows[r],
        y = py - rows[r + 1]
      const angle = Math.abs(Math.atan2(pz - rows[r + 2], x * rows[r + 6] + y * rows[r + 7])) / rows[r + 9],
        beyond = Math.abs(x * rows[r + 3] + y * rows[r + 4])
      sum += w
      pale += w * (1 - step(angle + Math.max(0, beyond - 0.12), plan.fins ? 0.9 : 0.6, plan.fins ? 1.04 : 1.15)) * step(n[0] * rows[r + 6] + n[1] * rows[r + 7], plan.fins ? -0.2 : 0, plan.fins ? 0.15 : 0.6)
    }
    return pale / sum
  }
  // Inherited markings over the trunk, limbs and tail. Pearl is the plain coat.
  const marked = (top: Rgb, [x, y, z]: V, n: V, part: number): Rgb => {
    const { sin, cos } = Math
    const flank = part === PART.head ? 0.55 : 1
    if (d.pattern === 0) {
      const spot = sin(5.2 * x + 1.7 * sin(2.3 * y)) * cos(4.9 * y + 1.4 * sin(2.9 * x)) + 0.25 * cos(6 * z)
      // Pale spots ringed in shadow.
      const ring = mixC(top, palette.deep, 0.75 * flank * step(spot, -0.1, 0.3))
      return mixC(ring, mixC(palette.tip, [1, 1, 1], 0.12), 0.95 * flank * step(spot, 0.32, 0.46))
    }
    if (d.pattern === 1) {
      const wave = sin(6.4 * x - 2.1 * y + 0.8 * sin(3.4 * y) + 0.5 * sin(5 * z))
      return mixC(top, dim(palette.deep, 0.3), 0.97 * flank * step(wave + 0.3 * n[1], 0, 0.2))
    }
    if (bold(d.pattern)) {
      const legs = limbs.length > 0,
        band = part === PART.head || part === PART.tail ? 0 : 1 - step(Math.abs(x - chestAt[0]), 0.3, 0.42)
      // Scales are coarse, so the marks grow with them.
      const wide = d.pattern === FADE || d.pattern === PANDA ? 1 : 1 / (1 + 0.5 * age)
      const m = marks(d.pattern, x * wide, y * wide, z * wide, { limb: part === PART.limb || part === PART.paw ? 1 : 0, band, legs })
      const tinted = mixC(mixC(top, palette.deep, m.heart), dim(flare, 0.8 - 0.1 * age), (0.8 - 0.12 * age) * m.tint)
      return mixC(mixC(tinted, mixC(palette.tip, [1, 1, 1], 0.15), 0.93 * m.pale), dim(palette.deep, 0.3), 0.95 * m.ink)
    }
    if (d.pattern === 2) {
      const star = sin(11.3 * x + 3 * sin(4.1 * y)) * cos(12.7 * y + 3 * sin(3.7 * z)) * cos(9.1 * z + 2 * x)
      return mixC(mixC(top, palette.deep, 0.62 * flank), palette.tip, flank * step(star, 0.6, 0.78))
    }
    return top
  }
  // Down covers a cub's whole face, short around the nose and long at the back.
  // It thins from the muzzle backward as the hide or the grown plumage comes in.
  const fluff = (q: V, p?: V) => {
    if (baby && p) return baby.down(p)
    if (skull.fur) return skull.fur(q)
    const [ex, ey, ez] = face.eye
    // The muzzle stays downy until the face starts to harden.
    const molt = age * step(age, 0.3, 1)
    const ahead = q[0] - (ex - (body.plate.shape ? 64 : 58) - 12 * youth + (body.plate.shape ? 100 : 128) * molt * (1 - (pelt?.face ?? 0)))
    if (skull.leather && skull.leather(q) > 0.3) return 0
    if (ahead < 0) return 0
    const lid = Math.hypot(q[0] - ex, q[1] - ey, Math.abs(q[2]) - ez) / skull.eye.r
    if (lid < 1.3) return 0
    // Short and fine where it begins, so it never ends in a hard line.
    const short = 1 - youth * (1 - Math.max(0.5, step(ahead, 0, 34)))
    return (pelt ? 0.03 - 0.008 * age : 0.03) * short + 0.045 * step(q[0], ex - 20, ex + 38) * step(lid, 1.3, 4)
  }
  // Around the nose and eyes it lies flat.
  const sleek = (q: V) => {
    const [ex, ey, ez] = face.eye
    const lid = Math.hypot(q[0] - ex, q[1] - ey, Math.abs(q[2]) - ez) / skull.eye.r
    return step(youth, 0, 0.4) * Math.max(1 - step(q[0], ex - 24, ex + 22), 0.8 * (1 - step(lid, 1.6, 3.4)))
  }
  const coat: Coating = {
    base: (p, n, s, q) =>
      (baby ? (s.part === PART.head ? baby.base(p, n) : undefined) : boxed(...p) ? skull.base(p, n, s, q) : undefined) ??
      (s.part === PART.head ? undefined : body.coat.base?.(p, n, s, q)) ??
      (belly && s.part !== PART.limb && s.part !== PART.paw && s.part !== PART.head && underside(p) < 0.9
        ? cub === 1 ? undefined : palette.shade
        : undefined),
    paint: (p, n, s, q, open) => {
      const coat = s.part === PART.head ? skull.paint(p, n, s, q, open) : body.coat.paint(p, n, s, q, open)
      let below = 0,
        under = 0
      if (baby) {
        under =
          belly ? (s.part === PART.paw || (plan.fins && !perched && s.part === PART.limb && p[1] > 0.95) ? 0 : paunch(p, n) * (plan.fins && s.part !== PART.tail ? 1 - step(Math.abs(p[2]), 0.24, 0.36) * (1 - step(p[1], 0.62, 0.85)) * step(p[0], -0.4, -0.2) : 1))
          : s.part === PART.limb || s.part === PART.paw ? 0
          : s.part === PART.neck || s.part === PART.head || (plan.cub?.plumes && s.part === PART.body) ? (plan.cub?.plumes ? step(-n[0] - 0.12 * n[1], 0.3, 0.7) * step(open, 0.45, 0.75) : step(-0.8 * n[0] - 0.6 * n[1], 0.05, 0.5)) : 0
        // His round thighs stand against the belly in their own blue.
        if (perched && under) under *= 1 - step(follows(p)?.w.reduce((a, b) => a + b, 0) ?? 0, 0.3, 0.75)
        // His chin is pale all the way to the throat, which shows when he looks up.
        if (perched && s.part === PART.head) under = Math.max(under, 1 - step((p[0] - seat.x) / hs, 0.3, 0.7))
        // Skin below the chin belongs to the trunk, whichever mass it is part of.
        below = s.part === PART.head ? step((seat.y - p[1]) / hs + 0.42 * step((p[0] - seat.x) / hs, 0, 0.7), infantSkull!.chin - 0.23, infantSkull!.chin) : 1
        const trunk = cubHide(kit, p, n, s.part, open, under)
        const soft = below < 1 ? mixC(baby.tone(p, n, open), trunk, below) : trunk
        coat.top = mixC(coat.top, soft, s.part === PART.head ? cub ** (plan.fins ? 0.15 : 0.4) : 0.9 * (perched ? Math.min(1, 2 * cub) : cub ** (plan.fins ? 0.6 : 1)))
        coat.groove = mixC(coat.groove, coat.top, pelt ? 0.92 * Math.min(1, 1.9 * cub) : (plan.soft ? 0.95 : 0.7) * cub)
        if (coat.edge && plan.soft) coat.edge = mixC(coat.edge, coat.top, 0.7 * cub)
      }
      let top = marked(coat.top, p, n, s.part)
      if (bold(d.pattern) && s.part !== PART.head) {
        // Feathers and fur show mostly their tips, so those wear the marks as well.
        if (coat.edge) coat.edge = mixC(coat.edge, top, 0.75)
        coat.groove = mixC(coat.groove, dim(top, 0.6), 0.6)
      }
      // Faces carry the markings at their own size, the same on both sides, and
      // hand over to the pattern of the neck behind the cheeks.
      if (s.part === PART.head && d.pattern === PANDA) {
        const [ex, ey, ez] = face.eye
        const lid = Math.hypot(q[0] - ex, (q[1] - ey) * 1.1, Math.abs(q[2]) - ez) / skull.eye.r
        const pied = mixC(mixC(coat.top, mixC(palette.tip, [1, 1, 1], 0.15), 0.9), dim(palette.deep, 0.35), 0.95 * (1 - step(lid, 1.9, 2.5)))
        top = mixC(pied, top, step(q[0], ex + 45, ex + 85))
      } else if (s.part === PART.head && (d.pattern < 2 || (bold(d.pattern) && d.pattern !== FADE))) {
        const [ex, ey] = face.eye,
          u = 34 * face.k * 100
        const close = marked(coat.top, [(q[0] - ex) / u, (ey - q[1]) / u, Math.abs(q[2]) / u], n, s.part)
        top = mixC(close, top, Math.max(below, step(q[0], ex + 45, ex + 85)))
      }
      // A pale belly keeps clear of the markings until its shields come in.
      if (baby) top = mixC(top, coat.top, 0.85 * cub * under * below)
      if (baby && s.part === PART.head) {
        top = baby.trim(top, p, n)
        // Down that ends in another tone looks combed into lines.
        return { ...coat, top, groove: mixC(coat.groove, top, 0.95), edge: coat.edge && mixC(coat.edge, dim(top, 1.06), 0.88 * cub ** 0.5) }
      }
      const thick = downy && s.part === PART.head && (youth || pelt) && fluff(q)
      // The bare muzzle of a cub keeps the tone of the down around it.
      if (!skull.fur && (thick || (downy && youth && s.part === PART.head && !skull.leather?.(q) && q[0] < face.eye[0] + 40))) {
        // Down is light to its roots.
        const light = thick ? Math.max(youth, 0.5 * (pelt?.face ?? 0)) : youth
        if (pelt) {
          // A wolf's mask: dark crown and bridge, pale cheeks and muzzle.
          const low = step(q[1] - face.eye[1], -4, 16) + 0.35 * step(Math.abs(q[2]), 16, 34)
          const mask = mixC(mixC(top, palette.skin, 0.7), palette.belly, 0.5 * Math.min(1, low))
          const crown = 0.34 * age * step(face.eye[1] - q[1], 4, 26) * (1 - step(Math.abs(q[2]), 6, 26))
          top = mixC(top, mixC(mask, palette.deep, crown), Math.min(1, 3 * light))
        }
        top = dim(mixC(top, palette.tip, 0.42 * light), 1 + 0.35 * light)
        // Dark rims, as at hatching.
        if (pelt) {
          const [ex, ey, ez] = face.eye
          const rim = Math.hypot(q[0] - ex, (q[1] - ey) * 1.25, Math.abs(q[2]) - ez) / skull.eye.r
          top = mixC(top, dim(palette.deep, 0.8), 0.75 * (1 - step(rim, 1.1, 1.9)))
        }
        coat.groove = mixC(coat.groove, top, 0.8 * light)
      }
      // A pale bib on cubs without belly shields. Folds behind a feathered one's legs stay
      // brown, for when they open.
      const front = s.part === PART.head ? step(-n[1], 0.2, 0.8) : cub && plan.cub?.plumes ? step(-n[0] - 0.12 * n[1], 0.35, 0.75) * step(open, 0.45, 0.75) : step(-n[0] * 0.8 - n[1] * 0.6, 0.12, 0.62)
      // The breast makes a shelf under the jaw that faces up. It lies in the
      // jaw's shadow already, so it keeps little of its own.
      const shelf = s.part === PART.neck ? step(hinge[0] - p[0], 0, 0.2) : 0
      const bib = belly || s.part === PART.limb || s.part === PART.paw ? 0 : youth ** 0.6 * Math.max(front, shelf)
      if (!bib) return { ...coat, top }
      // The skin under it is pale too, or gaps in the feathers look like holes.
      const lit = 1 + (plan.cub?.plumes ? 1 - Math.min(1, 2 * cub) : 1) * bib * shelf * step(n[1], -0.3, 0.2) * (Math.min(2.6, 0.9 / Math.max(open, 0.05)) - 1)
      // Under breast feathers it stays as dark as their roots, for when the neck turns.
      const pale = dim(mixC(top, plan.cub?.plumes ? mixC(palette.belly, palette.warm, 0.4 * Math.min(1, 2 * cub)) : palette.belly, 0.95 * bib), Math.max(1, lit) * (plan.cub?.plumes ? 1 - 0.25 * Math.min(1, 2 * cub) : 1))
      return { ...coat, top: pale, groove: mixC(coat.groove, pale, 0.8 * bib) }
    },
    size: (p, n, s, q) => {
      if (baby && s.part === PART.head) return downy && !baby.base(p, n) ? fluff(q, p) : 0
      if (s.part === PART.head && (skull.fur || (downy && youth)) && skull.base(p, n, s, q)) return 0
      if (s.part === PART.head) return downy && (youth || pelt) ? fluff(q) : 0
      // Down also covers a belly that has no shields yet.
      if (belly && !(pelt && cub) && s.part !== PART.limb && s.part !== PART.paw && underside(p) < 0.93) return 0
      return body.coat.size(p, n, s, q)
    },
  }

  // The end of the tail runs into the color of what grows there.
  const trunkPaint = coat.paint
  const tailKit = d.pattern === FADE ? { ...kit, trim: faded } : kit
  const ending = dressed && melting(tailKit, end, tailSize(kit, end.r), twin),
    stain = blade && stained(tailKit, blade),
    covered = dressed && fitted(kit, end, tailSize(kit, end.r), twin)
  coat.paint = (p, n, s, q, open) => {
    const paint = trunkPaint(p, n, s, q, open)
    return ending && s.part === PART.tail ? ending(paint, p) : stain && s.part !== PART.head ? stain.paint(paint, p) : paint
  }
  // Nothing grows under metal.
  const grown = coat.size
  coat.size = (p, n, s, q) => ((covered && s.part === PART.tail && covered(p)) || (stain && s.part !== PART.head && stain.bare(p)) ? 0 : grown(p, n, s, q))
  // What the skin looks like at a point on it.
  const hide = (p: V, n: V) => coat.paint(p, n, field.sample(...p), kit.unhead(p), field.open(p, n)).top

  // The chin wears the fur of the muzzle. A bill stays bare.
  const chinCoat: Coating = !skull.fur && downy && d.face !== 1 && (youth || pelt)
    ? {
        ...skull.jawCoat,
        size: (p, n, s, q) => (skull.jawCoat.base?.(p, n, s, q) || n[1] > 0.35 ? 0 : fluff(q)),
        paint: (p, n, s, q, open) => {
          const coat = skull.jawCoat.paint(p, n, s, q, open)
          // A cub's jaw ends inside the cheek, so it takes on its color there.
          const cheek = Math.min(1, 2 * youth) * step(q[0], skull.hinge[0] - 62, skull.hinge[0] - 34)
          const top = fluff(q) ? mixC(coat.top, palette.belly, 0.5 * (1 - cheek)) : coat.top
          return { ...coat, top, groove: mixC(coat.groove, top, 0.5) }
        },
      }
    : skull.jawCoat
  // A cub's mouth is shut at rest. Whatever shows then is skin, darkening into
  // the seam where the lips touch, and the lining only appears in a yawn.
  const sin = Math.sin(swing),
    cos = Math.cos(swing)
  const lips = (p: V, lower: boolean) => {
    const x = p[0] - hinge[0],
      y = p[1] - hinge[1],
      s = lower ? sin : -sin
    const q: V = [hinge[0] + x * cos - y * s, hinge[1] + x * s + y * cos, p[2]]
    return (lower ? field : jawField).at(...q) / hk
  }
  // Lining that would show around a closed mouth. Noses and nostrils lie further off.
  const bared = (p: V, s: { part: number }, q: V, lower: boolean) => {
    if (s.part !== PART.head || (!lower && (skull.leather?.(q) ?? 0) > 0.3)) return false
    const gap = lips(p, lower)
    return gap > 0.3 && gap < 9
  }
  const sealed = (coat: Coating, lower: boolean): Coating =>
    !youth || cub || d.face === 1
      ? coat
      : {
          ...coat,
          base: (p, n, s, q) => {
            const lining = coat.base?.(p, n, s, q)
            return lining && bared(p, s, q, lower) ? undefined : lining
          },
          size: (p, n, s, q) => (downy && s.part === PART.head && coat.base?.(p, n, s, q) && bared(p, s, q, lower) ? fluff(q) : coat.size(p, n, s, q)),
          paint: (p, n, s, q, open) => {
            const paint = coat.paint(p, n, s, q, open)
            if (s.part !== PART.head) return paint
            // Down hides where the jaw runs into the cheek.
            const mouth = lower && downy && !skull.fur ? 1 - step(q[0] - skull.hinge[0], -50, -26) : 1
            const seam = Math.min(1, 2 * youth) * mouth * (1 - step(lips(p, lower), 0.3, 4.2))
            const dark = (c: Rgb) => mixC(c, dim(palette.deep, 0.22), (downy && !skull.fur ? 0.6 : 0.85) * seam)
            return seam ? { ...paint, top: dark(paint.top), groove: dark(paint.groove) } : paint
          },
        }
  const faceCoat = sealed(coat, false),
    lipCoat = sealed(chinCoat, true)
  // The upper lip looks for the jaw, so that has to be meshed first.
  const jawMesh = cub ? undefined : jawField.mesh(fine * 0.94)
  // The big head of a small swimmer is a closed shape that turns on its neck, so no
  // skin runs from the chin to the throat and stretches when it looks up.
  if (perched) field.only = 'head'
  const front = field.mesh(fine, (x, y, z) => perched || (ahead(x, y, z) > -fine && boxed(x, y, z)), [corner, opposite], (x, y, z, r) => !perched && ahead(x, y, z) < -fine - r)
  skin(torso, field, faceCoat, front)
  cover(torso, field, faceCoat, front, 1)
  // The jaw of a cub has not come away from the skull yet.
  if (!jawMesh) skull.jawOrnaments(surfaced(torso, field, 0.1 * hs), field)
  else {
    skin(mouth, jawField, lipCoat, jawMesh)
    cover(mouth, jawField, lipCoat, jawMesh, 1)
    skull.jawOrnaments(mouth, jawField)
  }

  // Both lose up to a cell at the cut. A cub's lies across the chest, in plain sight.
  const lap = cub ? 1.3 : 0.5
  if (perched) field.only = 'trunk'
  const under = fine * 2 + coarse * (lap - 0.5)
  const trunk = field.mesh(
    coarse,
    (x, y, z) => perched || ahead(x, y, z) <= coarse * lap || !boxed(x, y, z, under),
    undefined,
    (x, y, z, r) => !perched && ahead(x, y, z) > coarse * lap + r && boxed(x, y, z, under + r),
  )
  skin(torso, field, coat, trunk)
  cover(torso, field, coat, trunk, 1)
  field.only = undefined

  // Only the twin's own stretch repeats on the far side. Loops of the body
  // away from the midline have nothing there.
  const doubled = ([x, y, z]: V) => Math.abs(z) > 0.05 && field.at(x, y, -z) < 0
  function bands({ bands, chevron, lift: height }: NonNullable<Body['belly']>, flip: number) {
    const A = preview ? 9 : 17,
      middle = (A - 1) / 2
    const legged = (p: V) => {
      const { part } = field.sample(...p)
      // A round cub's face covers the first rows, however wide it is.
      return part === PART.limb || part === PART.paw || (youth > 0 && part === PART.head)
    }
    const rows = [
      [-0.12, 0.012],
      [0.12, 0.02],
      [0.55, 0.03],
      [0.9, 0.05],
      [1.02, 0.046],
      [1.05, -0.012],
    ]
    // A cub's chin hides the first few.
    for (let i = Math.round((perched ? 0.03 : 0.24 * youth) * bands); i < bands; i++) {
      const pos: number[] = [],
        idx: number[] = [],
        col: Rgb[] = []
      const tint = 0.9 + rng() * 0.18
      if (flip < 0 && !doubled(bellyRow(i / bands).o)) continue
      const { o, down } = bellyRow((i + 0.5) / bands)
      if (youth && field.sample(...field.cast(o, down)).part === PART.head) continue
      rows.forEach(([u, lift], r) => {
        const land = (j: number) => {
          const v = (2 * j) / (A - 1) - 1
          const { o, down, wide } = bellyRow(clamp((i + u - chevron * v * v) / bands, 0, 1))
          o[2] *= flip
          const angle = v * wide
          return field.cast(
            o,
            add(
              [down[0] * Math.cos(angle), down[1] * Math.cos(angle), 0],
              [0, 0, 1],
              Math.sin(angle),
            ),
          )
        }
        const line = Array.from({ length: A }, (_, j) => land(j)),
          sunk = new Set<number>()
        // Under a cub's low belly the shields end where the legs begin.
        if (youth)
          for (const side of [-1, 1])
            for (let j = middle + side; line[j]; j += side)
              if (sunk.has(j - side) || legged(line[j])) {
                sunk.add(j)
                line[j] = line[j - side]
              }
        for (let j = 0; j < A; j++) {
          const s = Math.abs((2 * j) / (A - 1) - 1)
          const q = line[j]
          const n = field.normal(...q)
          const edge = s > 0.97 ? 0.2 : 1
          // A low central keel and a slight cup in each half.
          const keel = 0.028 * Math.exp(-((s / 0.1) ** 2)) - 0.012 * Math.exp(-(((s - 0.45) / 0.3) ** 2))
          const thick = (lift + keel * (lift > 0 ? 1 : 0)) * edge * k * 100 * height
          pos.push(...add(q, n, sunk.has(j) ? -0.02 : thick * (lift > 0 ? 1 - (perched ? 0.45 : 0.75) * youth : 1)))
          const shade = field.open(q, n)
          const pale = mixC(palette.shade, palette.belly, clamp([-0.1, 0.3, 0.78, 1.2, 0.6, -0.1][r]))
          col.push(dim(mixC(pale, palette.warm, 0.55 * step(s, 0.62, 1)), shade * tint))
          const c = r * A + j
          if (r && j) idx.push(c - A - 1, c, c - A, c - A - 1, c - 1, c)
        }
      })
      torso.put(finish, pos, idx, (c) => col[c])
    }
  }

  // Dorsal shields from the crown to the tip of the tail.
  const plateColor = (u: number, v: number) => {
    const s = Math.abs(v)
    const body = mixC(palette.deep, palette.skin, 0.1 + 0.75 * u)
    return dim(
      mixC(body, palette.tip, 0.62 * u ** 2.2 * (1 - s) ** 1.4),
      (0.55 + 0.46 * u) * (0.8 + 0.35 * Math.exp(-((s / 0.12) ** 2))),
    )
  }
  function dorsal(spine: NonNullable<Body['spine']>, flip: number) {
    // They harden after hatching, and start small.
    const hard = plan.fins ? 1 - cub : 1
    if (!hard) return
    // The round head of a small swimmer has a crest of its own.
    const bareHead = (p: V) => perched && field.sample(...p).part === PART.head
    const frame = ridge(spine.path.map(([x, y, z]) => [x, y, z * flip] as V))
    const spot = (t: number, angle: number) => {
      const { o, flow, side, ray } = frame(t)
      const dir = ray(angle)
      return { p: field.cast(o, dir), flow, dir, side, twice: flip < 0 && !doubled([o[0], o[1], -o[2]]) }
    }
    for (const { angle, from, to, count, size, rise = 0.5 } of spine.flanks)
      for (const s of [-1, 1])
        for (let i = 0; i < count; i++) {
          const u = i / (count - 1),
            t = from + (to - from) * u
          const { p, flow, dir, twice } = spot(t, angle * s)
          const r = hard * size * (1 - 0.6 * step(t, 0.6, 1)) * (0.92 + 0.16 * rng())
          if (!twice && !bareHead(p))
            shield(
              torso,
              finish,
              field,
              p,
              add(flow, dir, 0.1),
              { width: r * 0.62, length: r * 1.7, height: r * rise, sweep: 1.1 },
              plateColor,
            )
        }
    const { count } = spine
    for (let i = 0; i < count; i++) {
      const t = (i + 0.4) / count
      const { p, flow, dir, side, twice } = spot(t, 0)
      if (twice || bareHead(p)) continue
      const { width: wide, length: long, height: tall } = spine.size(t)
      shield(torso, finish, field, p, flow, { width: hard * wide, length: hard * long, height: hard * tall }, plateColor)
      const { length, height, width } = spine.blade(t)
      if (height > 0.01)
        thorn(
          torso,
          [
            add(add(p, flow, -length * 0.22), dir, -0.03),
            add(add(p, flow, length * 0.12), dir, height * 0.55),
            add(add(p, flow, length * 0.72), dir, height),
          ],
          [width, width * 0.66, 0],
          (t) => mixC(dim(palette.deep, 0.8), palette.tip, step(t, 0.05, 1) * 0.85),
          { flat: 0.42, axis: side, steps: 7, sides: 8, keel: 0.2, anchor: p },
        )
    }
  }
  for (const flip of twin ? [1, -1] : [1]) {
    // Scutes harden from the second level on.
    // They run on up the neck a perched head turns on.
    if (perched) field.only = 'trunk'
    if (belly && cub < 1) bands(belly, flip)
    field.only = undefined
    if (body.spine) dorsal(body.spine, flip)
    if (dressed) tailTip(torso, field, tailKit, flip > 0 ? end : { ...end, p: flipZ(end.p), tip: flipZ(end.tip), dir: flipZ(end.dir), back: (x) => flipZ(end.back(x)) }, hide)
  }
  body.ornaments(torso, field, skull)
  if (d.body < 10 && body.spine) flourish(torso, field, kit, body.spine.path)
  if (baby && plan.cub?.plumes && d.face === 1) velvet(torso, field, kit, (p, n) => baby.trim(baby.tone(p, n, 1), p, n))
  else if (baby && downy)
    ruffle(torso, field, kit, {
      bare: baby.bare,
      tint: (p, n) => coat.paint(p, n, field.sample(...p), kit.unhead(p), field.open(p, n)).top,
    })
  if (infantSkull && plan.fins && d.face !== 1) milkTeeth(torso, field, kit, infantSkull)
  skull.ornaments(cub ? surfaced(torso, field, 0.1 * hs) : torso, field)
  crown(torso, field, kit, skull)
  if (blade) collar(torso, field, kit, blade, hide)

  // Parts that turn by themselves
  const turners: { g: T.Group; axis: T.Vector3; rate: number }[] = []
  const mount = ({ hide, at, axis, speed }: Spinner, parent: T.Object3D, s = 1) => {
    const g = hide.finish(materials, undefined, s < 0)
    g.position.set(at[0], at[1], s * at[2])
    g.name = 'Turning'
    parent.add(g)
    turners.push({ g, axis: new T.Vector3(axis[0], axis[1], s * axis[2]).normalize(), rate: s * speed * Math.PI * 2 })
    return g
  }
  const loose = kit.turning.splice(0)

  // Wings
  const wings: T.Group[] = []
  if (shape) {
    const plumage = new Hide()
    plumage.silk = silk[0]
    // Close to the body an arm wears the scales, the colors and the marks of the shoulder.
    const grain = field.nearest(socket).scale,
      near = (p: V) => (blade && !shape.plate ? 1 - step(Math.hypot(...p) / (wk * 100), 0.35, 1.15) : 0)
    const arm = new Field()
    if (shape.arm) {
      shape.arm(arm, w, wk)
      const mesh = arm.mesh(wk * (preview ? 5.5 : 3.3) * (shape.grain ?? 1))
      const sleeve: Coating = {
        paint: (p, n, s, q, open) => {
          const coat = body.coat.paint(p, n, s, q, open)
          // The arm of a pup is bare and as dark as its fingers.
          const own = pelt && cub ? { ...coat, top: mixC(coat.top, dim(trim.bone, 0.9), 0.75 * cub) } : coat
          const t = near(p),
            here = t && add(p, socket)
          if (!here) return own
          const skin = trunkPaint(here, n, { ...s, part: PART.body, scale: grain }, kit.unhead(here), open)
          return { top: mixC(own.top, skin.top, t), groove: mixC(own.groove, skin.groove, t), edge: own.edge && skin.edge ? mixC(own.edge, skin.edge, t) : own.edge }
        },
        size: (p, n, s, q) => (shape.plate ? s.scale : near(p) > 0.12 && !downy && plan.skin !== 'slick' ? Math.max(0.04, grain * (0.35 + 0.5 * near(p))) : s.scale < 0.062 ? 0 : body.coat.size(p, n, s, q)),
      }
      skin(plumage, arm, sleeve, mesh)
      cover(plumage, arm, sleeve, mesh, 0.92, shape.plate)
    }
    membranes(plumage, shape, w, wk, trim, finish, preview)
    shape.ornaments?.(plumage, w, arm)
    const pairs = d.mutation === 'Seraph wings' ? [0, 1] : [0]
    for (const pair of pairs)
      for (const s of [-1, 1]) {
        const g = plumage.finish(materials, undefined, s < 0)
        g.position.set(socket[0], socket[1], s * socket[2])
        // The second pair of a seraph unfolds lower and further back.
        if (pair) {
          g.position.x += 0.34 * wk * 100
          g.position.y -= 0.16 * wk * 100
          g.scale.setScalar(0.72)
          g.rotation.set(s * 0.42, 0, -0.5)
        }
        g.rotation.z -= (knob(d, 'sweep') * Math.PI) / 180
        g.userData.rest = g.rotation.clone()
        g.userData.size = g.scale.x
        for (const part of kit.turning) mount(part, g, s)
        wings.push(g)
      }
  }

  for (const hide of [torso, mouth]) scatter(d, hide.batches.get('vane'))
  const flesh = torso.finish(materials, skeleton)
  const bite = mouth.finish(materials, skeleton)
  bite.name = 'Bite'
  rig.add(flesh, bite, ...wings)
  for (const part of loose) {
    const bone = part.on === 'head' ? head : skeleton.bones[hold(part.at, PART.tail)[1]]
    const g = mount({ ...part, at: bone.worldToLocal(new T.Vector3(...part.at)).toArray() as V }, bone)
    if (bone === head) g.scale.divideScalar(hs)
  }
  // Halos follow the bone their light is seated on.
  const halos = new Map<T.Object3D, { at: V; size: number }[]>()
  for (const { at, size, head: worn } of body.halos ?? []) {
    const [a, b, , , u, v] = bind(at)
    const bone = worn ? head : skeleton.bones[v > u ? b : a]
    const o = bone.worldToLocal(new T.Vector3(...at)).toArray() as V
    halos.set(bone, [...(halos.get(bone) ?? []), { at: o, size }])
  }
  const glows = [...halos].map(([bone, list]) => {
    const { points } = lights(list.map((q) => q.at), list.map((q) => q.size), list.flatMap(() => palette.glow))
    bone.add(points)
    const size = points.geometry.getAttribute('size')
    const tick = (t: number) => {
      list.forEach((q, i) => size.setX(i, q.size * (1 + 0.32 * Math.sin(t * 1.9 - i * 0.5))))
      size.needsUpdate = true
    }
    return { points, tick }
  })
  // The lids are cut from the skin around them.
  const lidTone = (p: V): Rgb => {
    const o = field.settle(p),
      n = field.normal(...o)
    return coat.paint(o, n, field.sample(...o), kit.unhead(o), 1).top
  }
  const look = gazers(head, skull.eye, kit, materials, plan.skin ?? 'crust', seat, hs, lidTone, downy ? age * (1 - (pelt?.face ?? 0)) : 1, silk)
  const ring = d.mutation === 'Solar halo' ? halo(kit, skull, materials) : undefined
  if (ring) {
    ring.position.set((ring.position.x - seat.x) / hs, (ring.position.y - seat.y) / hs, 0)
    ring.scale.divideScalar(hs)
    head.add(ring)
  }
  root.scale.setScalar(0.86 * growth(d) * (plan.scale ?? 1) * (1 + 0.2 * youth))

  const emotion = expression(d),
    follow = cursorGaze(head, d)
  const still = body.still,
    standing = new T.Matrix4()
  const tailEnd = tailLine.getPoint(1).toArray() as V
  const wag = wagger([
    { bones: tails, joints: tailJoints, end: tailEnd },
    ...(twin ? [{ bones: twins, joints: tailJoints.map(flipZ), end: flipZ(tailEnd) }] : []),
  ])
  // The widest a jaw opens before its corners tear.
  // A cub's jaw starts from shut, and would swing into its chest.
  const gape = 0.42 - 0.36 * skull.shut * shut
  function pose(t: number, gaze?: GazeInput, motion?: Motion) {
    const breath = Math.sin(t * 1.83)
    const mood = emotion(t)
    // The gaze aims from the resting pose, so a gesture never feeds into it.
    moveBody(rig)
    legs.solve(rig, standing)
    materials.flame.userData.clock.value = materials.veil.userData.clock.value = t
    for (const { g, axis, rate } of turners) g.quaternion.setFromAxisAngle(axis, (rate * t) % (Math.PI * 2))
    chest.scale.set(1 + 0.014 * breath, 1 + 0.018 * breath, 1 + 0.026 * breath)
    head.position.copy(seat)
    head.position.y += 0.018 * breath
    head.rotation.set(
      still.roll + mood.roll * 0.7 + 0.018 * Math.sin(t * 0.86),
      still.yaw + mood.yaw * 0.8 + 0.045 * Math.sin(t * 0.763),
      still.pitch + mood.pitch * 0.7 + 0.014 * breath,
    )
    follow(mood, gaze)
    moveBody(rig, motion, 1, legs.stand)
    if (motion) legs.solve(rig, standing, motion)
    moveHead(head, mood, motion)
    look(mood)
    glows.forEach((g) => g.tick(t))
    jaw.rotation.z = skull.bite * (mood.bite - 0.12) - skull.shut * shut
    if (motion) jaw.rotation.z += (gape - jaw.rotation.z) * Math.min(1, motion.gape)
    wag(t, motion, rig)
    if (ring) ring.rotation.x = 0.12 * t
    wings.forEach((g, i) => {
      const s = i % 2 ? 1 : -1,
        late = 0.6 + (i > 1 ? 0.5 : 0)
      const { x, y, z } = g.userData.rest as T.Euler
      const raise = motion ? (i > 1 ? motion.late : motion.wing) : 0
      g.rotation.x = x - s * (0.022 * breath + raise)
      g.rotation.y = y + s * (motion?.spread ?? 0)
      g.rotation.z = z + 0.016 * Math.sin(t * 1.83 - late) + 0.016 * Math.sin(late)
      g.scale.setScalar(g.userData.size * (1 + (motion?.unfurl ?? 0)))
    })
  }
  pose(0)
  // Close-up framing, from the horns to the chin, in head units.
  const [px, py, half] = face.portrait
  // Cubs have short horns, so their close-up settles on the eyes and mouth.
  const [ex, ey] = face.eye
  const middle = h(px + (ex - px) * 0.45 * youth, py + (ey + 8 - py) * youth)
  const portrait = {
    at: mixV([(middle[0] - seat.x) / hs, (middle[1] - seat.y) / hs, 0], [-0.3, 0.1, 0], cub),
    half: ((half * hk) / hs) * (1 - cub) + 1.45 * cub,
  }
  return { root, head, age, pose, c, torso: flesh, tip: end.tip, legs, wings, portrait, glows: glows.map((g) => g.points) }
}
