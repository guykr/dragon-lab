import * as T from 'three'
import type { Style } from './dragon.ts'
import { growth, level, maturity, random, type DNA } from './dna.ts'
import { cursorGaze, expression, type GazeInput } from './eyes.ts'
import { Field, type Joint, type Sample } from './field.ts'
import { type Materials, type V } from './mesh.ts'
import { ember } from './ember.ts'
import { tide } from './tide.ts'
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
  shield,
  step,
  sub,
  thorn,
  unit,
  type Finish,
  type Rgb,
} from './plating.ts'

// The two sculpted lineages. Other bodies, crossed appendages and rare
// mutations keep the modular model in dragon.ts until they are sculpted too.
export function sculpted(d: DNA) {
  if (level(d) < 2 || d.mutation || d.wings !== 1 || d.crown !== 4) return false
  return (d.body === 10 && d.face === 2 && d.tail === 0) || (d.body === 11 && d.face === 0 && d.tail === 2)
}

export const PART = { body: 0, head: 1, neck: 2, limb: 3, tail: 4, paw: 5, wing: 6 }

// Landmarks are written in pixels of the concept turnaround: x and y from the
// profile view, z from the front view. `k` converts them to model units.
export interface Sheet {
  k: number
  x0: number
  ground: number
  nape: [number, number] // where the skull meets the neck
  chest: [number, number]
}
export interface Palette {
  skin: Rgb // main plates
  deep: Rgb // back and grooves
  warm: Rgb // cheeks, thighs and thin skin
  belly: Rgb
  shade: Rgb // shaded belly
  horn: Rgb
  tip: Rgb
  claw: Rgb
  web: Rgb
  bone: Rgb // wing fingers
  glow: Rgb
}
export interface Kit {
  d: DNA
  c: Style
  age: number
  youth: number
  preview: boolean
  rng: () => number
  sheet: Sheet
  palette: Palette
  at: (x: number, y: number, z?: number) => V
  j: (x: number, y: number, z: number, r: number) => Joint
  h: (x: number, y: number, z?: number) => V
  hj: (x: number, y: number, z: number, r: number) => Joint
  hk: number // model units per sheet pixel on the head
  unhead: (p: V) => V // back to sheet pixels
}
export interface Coating {
  size: (p: V, n: V, s: Sample, q: V) => number
  paint: (p: V, n: V, s: Sample, q: V, open: number) => { top: Rgb; groove: Rgb; edge?: Rgb }
  base?: (p: V, n: V, s: Sample, q: V) => Rgb | undefined
}
export interface Sculpt {
  finish: Finish
  body: (f: Field) => void
  jaw: (f: Field) => void
  hinge: [number, number]
  bite: number
  shut: number // how far cubs close a jaw sculpted open
  eye: { at: V; r: number; tilt: number; open: [number, number]; glow: number; age?: number; tint?: Rgb }
  coat: Coating
  jawCoat: Coating
  plate: { thick: number; stretch: (s: Sample) => number; keel: number; lift: number }
  // Underside from the throat to the tail, as centers inside the body.
  belly: { path: V[]; down: V[]; wide: number[]; bands: number; chevron: number; lift: number }
  spine: {
    path: V[]
    count: number
    size: (t: number) => { width: number; length: number; height: number }
    // Backswept blades standing on the shields.
    blade: (t: number) => { length: number; height: number; width: number }
    // Rows of smaller pointed shields on either side.
    flanks: { angle: number; from: number; to: number; count: number; size: number; rise?: number }[]
  }
  tail: V[]
  ornaments: (out: Hide, f: Field, jaw: Field) => void
  jawOrnaments: (out: Hide, jaw: Field) => void
  wing: {
    socket: V
    arm: (f: Field, w: (x: number, y: number, z: number) => V, k: number) => void
    fingers: V[][]
    inner: V[]
    claws: number
    thickness: number
    knuckles: number[]
    web: (u: number, v: number, panel: number) => Rgb
    ornaments?: (out: Hide, w: (x: number, y: number, z: number) => V) => void
  }
  still: { yaw: number; pitch: number; roll: number }
}

export const rgb = (color: T.Color): Rgb => [color.r, color.g, color.b]
export const hex = (s: string) => rgb(new T.Color('#' + s))
// Settle inherited pigments into the lineage's own colors with age. The tones
// are tuned at one hue, so an edited or inherited hue turns them from there.
// Horn and claw stay neutral, and echoes remain readable.
export function settle(base: Palette, tones: Record<keyof Palette, string>, tuned: number, d: DNA, age: number) {
  const t = (d.echo === undefined ? 1 : 0.55) * (0.5 + 0.5 * age)
  const out = { ...base }
  for (const key of Object.keys(tones) as (keyof Palette)[]) {
    const keratin = key === 'horn' || key === 'claw'
    const tone = new T.Color('#' + tones[key]).offsetHSL(keratin ? 0 : (d.hue - tuned) / 360, 0, 0)
    out[key] = mixC(base[key], rgb(tone), t)
  }
  return out
}

const eyeSpace = new T.Vector3(-0.63, 0.07, 0.67)

export function sculptAdult(d: DNA, c: Style, materials: Materials, preview: boolean) {
  const age = maturity(d),
    youth = 1 - age
  const spec = d.body === 10 ? ember : tide
  const { sheet } = spec
  const stout = 1 + (d.size - 100) / 420 + [0.045, -0.035, 0][d.build]
  const { k } = sheet
  const at = (x: number, y: number, z = 0): V => [
    (x - sheet.x0) * k * (1 - 0.16 * youth),
    (sheet.ground - y) * k * (1 - 0.26 * youth),
    z * k * (1 - 0.04 * youth),
  ]
  // Cubs carry a larger head on a shorter neck.
  const hk = k * (1 + 0.5 * youth)
  const nape = mixV(at(...sheet.nape), at(...sheet.chest), 0.16 * youth)
  const shorten = (x: number) => (x < 0 ? x * (1 - 0.2 * youth) : x)
  const h = (x: number, y: number, z = 0): V => [
    nape[0] + shorten(x - sheet.nape[0]) * hk,
    nape[1] + (sheet.nape[1] - y) * hk + 0.1 * youth,
    z * hk,
  ]
  const kit: Kit = {
    d,
    c,
    age,
    youth,
    preview,
    rng: random(Math.imul(d.seed + 311, 2654435761) >>> 0),
    sheet,
    palette: spec.palette(d, c, age),
    at,
    j: (x, y, z, r) => [...at(x, y, z), r * k * stout * (1 + 0.04 * youth)],
    h,
    hj: (x, y, z, r) => [...h(x, y, z), r * hk],
    hk,
    unhead: (p) => {
      const x = (p[0] - nape[0]) / hk
      return [
        sheet.nape[0] + (x < 0 ? x / (1 - 0.2 * youth) : x),
        sheet.nape[1] - (p[1] - nape[1] - 0.1 * youth) / hk,
        p[2] / hk,
      ]
    },
  }
  const model = spec.build(kit)
  const { palette, rng } = kit

  // Skeleton
  const root = new T.Group(),
    rig = new T.Group()
  root.add(rig)
  const bone = (p: V, parent: T.Object3D = rig, origin: V = [0, 0, 0]) => {
    const b = new T.Bone()
    b.position.set(...sub(p, origin))
    parent.add(b)
    return b
  }
  const chestAt = at(...sheet.chest)
  const base = bone([0, 0, 0]),
    chest = bone(chestAt)
  const head = new T.Group()
  const eyeAt = h(...model.eye.at)
  const hs = eyeAt[2] / eyeSpace.z
  head.scale.setScalar(hs)
  const seat = new T.Vector3(eyeAt[0] - eyeSpace.x * hs, eyeAt[1] - eyeSpace.y * hs, 0)
  head.position.copy(seat)
  rig.add(head)
  const hinge = h(...model.hinge)
  const jaw = new T.Bone()
  jaw.name = 'Jaw'
  jaw.position.set((hinge[0] - seat.x) / hs, (hinge[1] - seat.y) / hs, 0)
  head.add(jaw)
  const tailLine = curve(model.tail)
  const tailJoints = [0.18, 0.46, 0.72].map((t) => tailLine.getPoint(t).toArray() as V)
  const tails: T.Bone[] = []
  tailJoints.forEach((p, i) => tails.push(bone(p, tails[i - 1], i ? tailJoints[i - 1] : undefined)))
  root.updateMatrixWorld(true)
  const skeleton = new T.Skeleton([base, chest, head as unknown as T.Bone, jaw, ...tails])

  const neckAxis = sub(nape, chestAt),
    neckLength = dot(neckAxis, neckAxis)
  const tailPoints = tailLine.getSpacedPoints(48).map((p) => p.toArray() as V)
  const field = new Field(),
    jawField = new Field()
  model.body(field)
  model.jaw(jawField)
  const bind = (p: V, part = field.sample(...p).part): number[] => {
    if (part === PART.head) return [2, 0, 0, 0, 1, 0, 0, 0]
    if (part === PART.tail) {
      let best = 1e9,
        t = 0
      tailPoints.forEach((q, i) => {
        const e = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2
        if (e < best) {
          best = e
          t = i / 48
        }
      })
      const x = clamp((t - 0.06) / 0.27, 0, 2.999),
        i = Math.floor(x)
      return i === 0 ? [0, 4, 0, 0, 1 - x, x, 0, 0] : [3 + i, 4 + i, 0, 0, 1 - (x - i), x - i, 0, 0]
    }
    if (part === PART.limb || part === PART.paw) return [0, 0, 0, 0, 1, 0, 0, 0]
    const turn = step(dot(sub(p, chestAt), neckAxis) / neckLength, 0.3, 1.02)
    const r = Math.hypot(...sub(p, chestAt))
    const swell = (1 - step(r, 0.35, 1.15)) * (1 - turn)
    return [0, 1, 2, 0, 1 - turn - swell, swell, turn, 0]
  }

  const torso = new Hide(bind),
    mouth = new Hide(() => [3, 0, 0, 0, 1, 0, 0, 0])
  const coarse = k * (preview ? 6.2 : 3.7),
    fine = k * (preview ? 3.4 : 1.38)
  // The skull needs a finer grid than the trunk. Split at a plane behind it.
  const split = h(sheet.nape[0] + 8, sheet.nape[1])
  const cutAxis = unit(neckAxis)
  const ahead = (x: number, y: number, z: number) => dot(sub([x, y, z], split), cutAxis)

  function skin(out: Hide, f: Field, coat: Coating, mesh: { pos: number[]; idx: number[] }) {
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
      parts.push(s.part)
      const bare = coat.base?.(p, n, s, q)
      const open = f.open(p, n)
      const { top, groove } = coat.paint(p, n, s, q, open)
      const plated = coat.size(p, n, s, q) > 0
      // Ridges thinner than this probe are worn pale.
      const worn = clamp((f.at(...add(p, n, -0.075)) + 0.075) / 0.05)
      const tone = bare ?? (plated ? groove : mixC(top, palette.tip, (s.part === PART.head ? 0.42 : 0.12) * worn))
      col.push(dim(tone, bare && Math.max(...bare) > 1 ? 1 : open))
      uv.push(bare || plated ? 0.1 : 1, clamp((s.scale - 0.035) / 0.03))
    }
    out.put(model.finish, mesh.pos, mesh.idx, (i) => col[i], { nor, uv, parts })
  }
  function cover(out: Hide, f: Field, coat: Coating, mesh: { pos: number[] }, scale: number) {
    const grow = preview ? 1.75 : 1
    return plates(out, model.finish, f, mesh.pos, {
      rng,
      ...model.plate,
      size: (p, n, s) => coat.size(p, n, s, kit.unhead(p)) * grow * scale,
      paint: (p, n, s, open) => coat.paint(p, n, s, kit.unhead(p), open),
    })
  }

  // Ventral shields. Every ray starts inside the body and finds the skin.
  const bellyPath = curve(model.belly.path),
    bellyDown = curve(model.belly.down)
  const bellyRow = (t: number) => {
    const x = t * (model.belly.wide.length - 1),
      i = Math.min(model.belly.wide.length - 2, Math.floor(x))
    return {
      o: bellyPath.getPoint(t).toArray() as V,
      down: unit(bellyDown.getPoint(t).toArray() as V),
      wide: model.belly.wide[i] + (model.belly.wide[i + 1] - model.belly.wide[i]) * (x - i),
    }
  }
  // Flattened rows: center, unit direction along the body, down and half width.
  const ROWS = 61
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
  // Inherited markings over the trunk, limbs and tail. Pearl is the plain coat.
  const marked = (top: Rgb, [x, y, z]: V, n: V, part: number): Rgb => {
    const { sin, cos } = Math
    const flank = part === PART.head ? 0.3 : 1
    if (d.pattern === 0) {
      const spot = sin(5.2 * x + 1.7 * sin(2.3 * y)) * cos(4.9 * y + 1.4 * sin(2.9 * x)) + 0.25 * cos(6 * z)
      return mixC(top, palette.tip, 0.62 * flank * step(spot, 0.34, 0.62))
    }
    if (d.pattern === 1) {
      const wave = sin(6.4 * x - 2.1 * y + 0.8 * sin(3.4 * y) + 0.5 * sin(5 * z))
      return mixC(top, dim(palette.deep, 0.4), 0.95 * flank * step(wave + 0.3 * n[1], 0.02, 0.3))
    }
    if (d.pattern === 2) {
      const star = sin(11.3 * x + 3 * sin(4.1 * y)) * cos(12.7 * y + 3 * sin(3.7 * z)) * cos(9.1 * z + 2 * x)
      return mixC(mixC(top, palette.deep, 0.62 * flank), palette.tip, flank * step(star, 0.6, 0.78))
    }
    return top
  }
  const guarded: Coating = {
    base: (p, n, s, q) =>
      model.coat.base?.(p, n, s, q) ??
      (s.part !== PART.limb && s.part !== PART.paw && s.part !== PART.head && underside(p) < 0.9
        ? palette.shade
        : undefined),
    paint: (p, n, s, q, open) => {
      const coat = model.coat.paint(p, n, s, q, open)
      return { ...coat, top: marked(coat.top, p, n, s.part) }
    },
    size: (p, n, s, q) => {
      if (s.part !== PART.limb && s.part !== PART.paw && underside(p) < 0.93) return 0
      return model.coat.size(p, n, s, q)
    },
  }

  const jawCell = fine * 0.94
  const jawMesh = jawField.mesh(jawCell)
  const muzzle = h(sheet.nape[0] - 130, sheet.nape[1] + 110, -75),
    crown = h(sheet.nape[0] + 60, sheet.nape[1] - 90, 75)
  const face = field.mesh(fine, (x, y, z) => ahead(x, y, z) > -fine, [muzzle, crown])
  skin(torso, field, guarded, face)
  cover(torso, field, guarded, face, 1)
  skin(mouth, jawField, model.jawCoat, jawMesh)
  cover(mouth, jawField, model.jawCoat, jawMesh, 1)
  model.jawOrnaments(mouth, jawField)

  const trunk = field.mesh(coarse, (x, y, z) => ahead(x, y, z) <= coarse * 0.5)
  skin(torso, field, guarded, trunk)
  cover(torso, field, guarded, trunk, 1)

  function bands() {
    const { bands, chevron } = model.belly
    const A = preview ? 9 : 17
    const rows = [
      [-0.12, 0.012],
      [0.12, 0.02],
      [0.55, 0.03],
      [0.9, 0.05],
      [1.02, 0.046],
      [1.05, -0.012],
    ]
    for (let i = 0; i < bands; i++) {
      const pos: number[] = [],
        idx: number[] = [],
        col: Rgb[] = []
      const tint = 0.9 + rng() * 0.18
      rows.forEach(([u, lift], r) => {
        for (let j = 0; j < A; j++) {
          const v = (2 * j) / (A - 1) - 1,
            s = Math.abs(v)
          const t = clamp((i + u - chevron * s * s) / bands, 0, 1)
          const { o, down, wide } = bellyRow(t)
          const angle = v * wide
          const dir = add([down[0] * Math.cos(angle), down[1] * Math.cos(angle), 0], [0, 0, 1], Math.sin(angle))
          const q = field.cast(o, dir)
          const n = field.normal(...q)
          const edge = s > 0.97 ? 0.2 : 1
          // A low central keel and a slight cup in each half.
          const keel = 0.028 * Math.exp(-((s / 0.1) ** 2)) - 0.012 * Math.exp(-(((s - 0.45) / 0.3) ** 2))
          pos.push(...add(q, n, (lift + keel * (lift > 0 ? 1 : 0)) * edge * kit.sheet.k * 100 * model.belly.lift))
          const shade = field.open(q, n)
          const pale = mixC(palette.shade, palette.belly, clamp([-0.1, 0.3, 0.78, 1.2, 0.6, -0.1][r]))
          col.push(dim(mixC(pale, palette.warm, 0.55 * step(s, 0.62, 1)), shade * tint))
          const k = r * A + j
          if (r && j) idx.push(k - A - 1, k, k - A, k - A - 1, k - 1, k)
        }
      })
      torso.put(model.finish, pos, idx, (k) => col[k])
    }
  }
  bands()

  // Dorsal shields from the crown to the tip of the tail.
  const ridge = curve(model.spine.path)
  const plateColor = (u: number, v: number) => {
    const s = Math.abs(v)
    const body = mixC(palette.deep, palette.skin, 0.1 + 0.75 * u)
    return dim(
      mixC(body, palette.tip, 0.62 * u ** 2.2 * (1 - s) ** 1.4),
      (0.55 + 0.46 * u) * (0.8 + 0.35 * Math.exp(-((s / 0.12) ** 2))),
    )
  }
  const spot = (t: number, angle: number) => {
    const o = ridge.getPointAt(t).toArray() as V,
      flow = ridge.getTangentAt(t).toArray() as V
    let up: V = add([0, 1, 0], flow, -flow[1])
    if (Math.hypot(...up) < 0.2) up = [1, 0, 0]
    up = unit(up)
    const side = cross(flow, up)
    const dir = add(mixV([0, 0, 0], up, Math.cos(angle)), side, Math.sin(angle))
    return { p: field.cast(o, dir), flow, dir, side }
  }
  for (const { angle, from, to, count, size, rise = 0.5 } of model.spine.flanks)
    for (const s of [-1, 1])
      for (let i = 0; i < count; i++) {
        const u = i / (count - 1),
          t = from + (to - from) * u
        const { p, flow, dir } = spot(t, angle * s)
        const r = size * (1 - 0.6 * step(t, 0.6, 1)) * (0.92 + 0.16 * rng())
        shield(torso, model.finish, field, p, add(flow, dir, 0.1), { width: r * 0.62, length: r * 1.7, height: r * rise, sweep: 1.1 }, plateColor)
      }
  const { count } = model.spine
  for (let i = 0; i < count; i++) {
    const t = (i + 0.4) / count
    const { p, flow, dir, side } = spot(t, 0)
    shield(torso, model.finish, field, p, flow, model.spine.size(t), plateColor)
    const { length, height, width } = model.spine.blade(t)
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
  model.ornaments(torso, field, jawField)

  // Wings
  const flat = 1 - 0.3 * youth
  const reach = (d.span / spec.span) ** 0.7 * (0.72 + 0.28 * age)
  const socket = at(...model.wing.socket)
  const sw = model.wing.socket
  const w = (x: number, y: number, z: number): V => [
    (x - sw[0]) * k * reach,
    (sw[1] - y) * k * reach * flat,
    (z - sw[2]) * k * reach,
  ]
  const plumage = new Hide()
  const arm = new Field()
  model.wing.arm(arm, w, k * reach)
  const armMesh = arm.mesh(k * (preview ? 5.5 : 3.3))
  skin(plumage, arm, model.coat, armMesh)
  cover(plumage, arm, model.coat, armMesh, 0.92)
  membranes(plumage, model, w, k * reach, palette, preview)
  model.wing.ornaments?.(plumage, w)
  const wings = [-1, 1].map((s) => {
    const g = plumage.finish(materials, undefined, s < 0)
    g.position.set(socket[0], socket[1], s * socket[2])
    return g
  })

  const flesh = torso.finish(materials, skeleton)
  const bite = mouth.finish(materials, skeleton)
  bite.name = 'Bite'
  rig.add(flesh, bite, ...wings)
  const look = gazers(head, model, kit, materials, seat, hs)
  root.scale.setScalar(0.86 * growth(d) * spec.scale)

  const emotion = expression(d),
    follow = cursorGaze(head, d)
  const still = model.still
  function pose(t: number, gaze?: GazeInput) {
    const breath = Math.sin(t * 1.83)
    const mood = emotion(t)
    chest.scale.set(1 + 0.014 * breath, 1 + 0.018 * breath, 1 + 0.026 * breath)
    head.position.copy(seat)
    head.position.y += 0.018 * breath
    head.rotation.set(
      still.roll + mood.roll * 0.7 + 0.018 * Math.sin(t * 0.86),
      still.yaw + mood.yaw * 0.8 + 0.045 * Math.sin(t * 0.763),
      still.pitch + mood.pitch * 0.7 + 0.014 * breath,
    )
    follow(mood, gaze)
    look(mood)
    jaw.rotation.z = model.bite * (mood.bite - 0.12) - model.shut * youth
    tails.forEach((b, i) => {
      const wave = Math.sin(t * 0.9 - i * 0.8) - Math.sin(-i * 0.8)
      b.rotation.y = wave * (0.035 + 0.03 * i)
    })
    wings.forEach((g, i) => {
      const s = i ? 1 : -1
      g.rotation.x = -s * 0.022 * breath
      g.rotation.z = 0.016 * Math.sin(t * 1.83 - 0.6) + 0.016 * Math.sin(0.6)
    })
  }
  pose(0)
  // Close-up framing, from the horns to the chin, in head units.
  const [px, py, half] = spec.portrait
  const middle = h(px, py)
  const portrait = {
    at: [(middle[0] - seat.x) / hs, (middle[1] - seat.y) / hs, 0] as V,
    half: (half * hk) / hs,
  }
  return { root, head, age, pose, c, torso: flesh, wings, portrait }
}

// Curved panels hung between the fingers, torn along the trailing edge.
function membranes(
  out: Hide,
  model: Sculpt,
  w: (x: number, y: number, z: number) => V,
  k: number,
  palette: Palette,
  preview: boolean,
) {
  const { fingers, inner, thickness, claws } = model.wing
  // Keep the bones straight between knuckles instead of arcing through them.
  const bones = (row: V[]) =>
    row.flatMap((p, i) =>
      i && i < row.length - 1 ? [mixV(row[i - 1], p, 0.84), p, mixV(p, row[i + 1], 0.16)] : [p],
    )
  const lines = [...fingers, inner].map((row) => curve(bones(row).map((p) => w(...p))))
  const tip = 0.9
  fingers.forEach((_, f) => {
    const line = lines[f]
    const steps = preview ? 14 : 34,
      sides = preview ? 6 : 9
    const pos: number[] = [],
      idx: number[] = [],
      col: Rgb[] = []
    let a: V = [0, 0, 1]
    const thick = thickness * k * (f ? 0.8 : 1.12)
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * 0.93
      const o = line.getPointAt(t).toArray() as V,
        dir = line.getTangentAt(t).toArray() as V
      // Knuckles
      const joint = [0.02, ...model.wing.knuckles].reduce((s, q) => s + Math.exp(-(((t - q) / 0.022) ** 2)), 0)
      const r = thick * (1 - 0.66 * t) * (1 + 0.6 * joint)
      const b = unit(cross(dir, a))
      a = cross(b, dir)
      for (let j = 0; j < sides; j++) {
        const phi = (j / sides) * Math.PI * 2
        const grain = 1 + 0.06 * Math.sin(t * 90 + j * 2.4)
        pos.push(...add(add(o, a, Math.cos(phi) * r * grain), b, Math.sin(phi) * r * grain))
        col.push(dim(mixC(palette.bone, palette.skin, 0.35 * joint), 0.86 + 0.24 * Math.sin(phi) + 0.2 * joint))
        const q = i * sides + j,
          next = i * sides + ((j + 1) % sides)
        if (i) idx.push(q - sides, next - sides, q, next - sides, next, q)
      }
    }
    out.put(model.finish, pos, idx, (i) => col[i])
    // Finger claw
    const p0 = line.getPointAt(0.915).toArray() as V,
      dir = line.getTangentAt(0.97).toArray() as V
    const L = claws * k
    thorn(
      out,
      [p0, add(p0, dir, L * 0.5), add(add(p0, dir, L), [-0.24, -0.05, -0.12], L)],
      [thick * 0.5, thick * 0.46, 0],
      (t) => mixC(palette.claw, palette.tip, t * 0.5),
      { steps: 6 },
    )
  })
  const U = preview ? 10 : 26,
    N = preview ? 14 : 34
  for (let f = 1; f < lines.length; f++) {
    const [A, B] = [lines[f - 1], lines[f]]
    const last = f === lines.length - 1
    const pos: number[] = [],
      uv: number[] = [],
      idx: number[] = [],
      col: Rgb[] = []
    const seed = f * 7.31
    for (let i = 0; i <= U; i++) {
      const u = i / U,
        arch = Math.sin(Math.PI * u)
      // Scallops with a few ragged tears.
      const tear =
        0.05 * Math.max(0, Math.sin(u * 23 + seed)) ** 6 + 0.035 * Math.max(0, Math.sin(u * 41 + seed * 2)) ** 4
      const depth = 1 - (last ? 0.16 : 0.185) * arch ** 0.7 - tear * arch
      for (let j = 0; j <= N; j++) {
        const v = (j / N) * depth
        const a = A.getPointAt(Math.min(1, v * tip)).toArray() as V,
          b = B.getPointAt(Math.min(1, v * (last ? 1 : tip))).toArray() as V
        const p = mixV(a, b, u)
        const slack = arch * Math.sin(Math.PI * Math.min(1, v * 0.9)) * k
        const fold = Math.sin(u * 15 + v * 5 + seed) * arch * v * k
        pos.push(p[0] + 4 * slack, p[1], p[2] - 13 * slack + 1.6 * fold)
        uv.push(f + u * 0.999, v)
        col.push(model.wing.web(u, v / depth, f))
        const q = i * (N + 1) + j
        if (i && j) idx.push(q - N - 2, q - N - 1, q, q - N - 2, q, q - 1)
      }
    }
    out.put('sail', pos, idx, (i) => col[i], { uv })
  }
}

// Glossy eyes under lids that can blink and narrow. The lens shares its shader
// and gaze channel with the modular dragons.
function gazers(
  head: T.Group,
  model: Sculpt,
  kit: Kit,
  materials: Materials,
  seat: T.Vector3,
  hs: number,
) {
  const { eye } = model
  const center = kit.h(...eye.at)
  const R = (eye.r * kit.hk * (1 + 0.2 * kit.youth)) / hs
  const O: V = [(center[0] - seat.x) / hs, (center[1] - seat.y) / hs, center[2] / hs]
  const pigment = (eye.tint ? new T.Color(...eye.tint) : new T.Color(kit.c.iris)).multiplyScalar(eye.glow)
  const cols = 14,
    rows = 12
  const pos: number[] = [],
    uv: number[] = [],
    look: number[] = [],
    col: number[] = [],
    idx: number[] = []
  const N: V = unit([-0.729, 0.03, 0.684]),
    H: V = unit([0.684, 0, 0.729]),
    U = cross(H, N).map((x) => -x) as V
  const up: V = U[1] < 0 ? (U.map((x) => -x) as V) : U
  const surface = (s: number, a: number, b: number, r: number): V => {
    const ca = Math.cos(a)
    const q = add(add(add([0, 0, 0], H, Math.sin(a) * r), N, ca * Math.cos(b) * r), up, ca * Math.sin(b) * r)
    return [O[0] + q[0], O[1] + q[1], s * (O[2] + q[2])]
  }
  for (const s of [-1, 1])
    for (let i = 0; i <= cols; i++)
      for (let j = 0; j <= rows; j++) {
        const a = ((i / cols) * 2 - 1) * 1.35,
          b = ((j / rows) * 2 - 1) * 1.35
        const at = pos.length / 3
        pos.push(...surface(s, a, b, R))
        uv.push(Math.sin(a) * 1.02, Math.cos(a) * Math.sin(b) * 1.02)
        look.push(0, 0, eye.age ?? 1)
        col.push(pigment.r, pigment.g, pigment.b)
        if (i && j) idx.push(at - rows - 2, at - rows - 1, at, at - rows - 2, at, at - 1)
      }
  const lens = new T.BufferGeometry()
  const aim = new T.Float32BufferAttribute(look, 3)
  lens.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  lens.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  lens.setAttribute('color', new T.Float32BufferAttribute(col, 3))
  lens.setAttribute('look', aim)
  lens.setIndex(idx)
  head.add(new T.Mesh(lens, materials.cornea))

  const C = 16,
    B = 6
  const lids = new T.BufferGeometry()
  const lp = new T.Float32BufferAttribute(new Float32Array(4 * (C + 1) * (B + 1) * 3), 3)
  const lc: number[] = [],
    li: number[] = []
  for (let q = 0; q < 4; q++)
    for (let i = 0; i <= C; i++)
      for (let j = 0; j <= B; j++) {
        const tone = dim(kit.palette.warm, [0.12, 0.3, 0.55, 0.66, 0.7, 0.7, 0.7][j])
        lc.push(...tone)
        const at = q * (C + 1) * (B + 1) + i * (B + 1) + j
        if (i && j) {
          const flip = q === 0 || q === 3
          const quad = [at - B - 2, at - B - 1, at, at - B - 2, at, at - 1]
          li.push(...(flip ? quad : [quad[0], quad[2], quad[1], quad[3], quad[5], quad[4]]))
        }
      }
  lids.setAttribute('position', lp)
  lids.setAttribute('color', new T.Float32BufferAttribute(lc, 3))
  lids.setIndex(li)
  const lid = new T.Mesh(lids, materials[model.finish as 'crust'])
  lid.name = 'Eyelids'
  lid.castShadow = lid.receiveShadow = true
  head.add(lid)
  let last = ''
  return (mood: ReturnType<ReturnType<typeof expression>>) => {
    const { x, y, closed, squint, raise, asym } = mood
    const half = aim.count / 2
    for (let i = 0; i < aim.count; i++) aim.setXY(i, -0.06 + (i < half ? -x : x), y - 0.02)
    aim.needsUpdate = true
    const key = [closed, squint, raise, asym].join()
    if (key === last) return
    last = key
    for (let q = 0; q < 4; q++) {
      const s = q < 2 ? -1 : 1,
        upper = q % 2 === 0
      const mood = upper ? raise * 0.5 + s * asym * 0.4 - squint * 0.8 : -squint * 0.5
      const rest = (upper ? eye.open[0] : eye.open[1]) * (1 + mood)
      const edge = upper ? rest + (-0.12 - rest) * closed : -rest + (rest - 0.14) * closed
      for (let i = 0; i <= C; i++)
        for (let j = 0; j <= B; j++) {
          const a = ((i / C) * 2 - 1) * 1.45
          const slant = eye.tilt * Math.sin(a) * (upper ? 1 : 0.35)
          const start = edge + slant * (upper ? 1 - closed * 0.6 : 1)
          const end = upper ? 1.75 : -1.75
          const f = (j / B) ** 1.5
          const b = start + (end - start) * f
          const r = R * (1.045 + 0.07 * Math.sin(Math.min(1, j / 2) * 1.57))
          lp.setXYZ(q * (C + 1) * (B + 1) + i * (B + 1) + j, ...surface(s, a, b, r))
        }
    }
    lp.needsUpdate = true
    lids.computeVertexNormals()
  }
}
