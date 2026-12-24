import type { DNA } from '../dna.ts'
import type { Field, Joint, Sample } from '../field.ts'
import type { V } from '../mesh.ts'
import type { Slot } from '../legs.ts'
import type { Hide, Rgb, spiker } from '../plating.ts'

export const PART = { body: 0, head: 1, neck: 2, limb: 3, tail: 4, paw: 5, wing: 6 }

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
export type Tones = Record<keyof Palette, string> & { eye: string }

// Bodies and heads are drawn separately, each in pixels of its own sheet with
// x to the right and y down. `at` and `j` place body landmarks, `h` and `hj`
// place head landmarks relative to the nape, wherever this body carries it.
export interface Kit {
  d: DNA
  age: number
  youth: number
  cub: number // one for a hatchling, zero from level three, see `infancy`
  preview: boolean
  // Sculpt a body that rests sitting on its feet instead.
  up: boolean
  rng: () => number
  palette: Palette
  trim: Palette // wings and tail tip, which may carry a second element
  eye: Rgb
  eyes: number // size of the eyes, one when grown
  spikes: number // spikes and spines grow in with age
  arms: number // length of arms that hang free of the ground
  crown: number // inherited horn size, one at the lineage's usual size
  plan: Plan
  k: number
  at: (x: number, y: number, z?: number) => V
  j: (x: number, y: number, z: number, r: number) => Joint
  h: (x: number, y: number, z?: number) => V
  hj: (x: number, y: number, z: number, r: number) => Joint
  hk: number // model units per head pixel
  room: number // how far wider than drawn the body may be
  unhead: (p: V) => V // back to head pixels
  hs: number // model units per unit of the head group, see `eyeSpace`
  face: (x: number, y: number, z?: number) => V // a point on a cub's skull, see `cubSkull`
  near: (dx: number, dy: number, dz?: number) => V // beside the nape, in head-sized body pixels
  bone: (t: number) => Rgb
  spike: ReturnType<typeof spiker>
  wool: (p: V, s: Sample) => number // where a pelt grows, see `coverage`
  // Gears, blades and orbiting stars. Whoever draws one leaves it here and the rig sets it going.
  turning: Spinner[]
  worn?: (root: V, color: Rgb) => Rgb // a lock of hair or feather under a bold skin pattern
}
// A part that turns by itself around `axis`, in turns per second. Drawn around its middle and
// placed `at`, on the head, the end of the tail nearest to it or the wing it was drawn for.
export interface Spinner {
  hide: Hide
  at: V
  on?: 'head' | 'tail'
  axis: V
  speed: number
}
export type Paint = { top: Rgb; groove: Rgb; edge?: Rgb }
export interface Coating {
  size: (p: V, n: V, s: Sample, q: V) => number
  paint: (p: V, n: V, s: Sample, q: V, open: number) => Paint
  base?: (p: V, n: V, s: Sample, q: V) => Rgb | undefined
}
export type Skin = 'crust' | 'slick'

// How one lineage stands. Everything a crossbreed can swap lives elsewhere.
export interface Plan {
  k: number
  x0: number
  ground: number
  nape: [number, number]
  chest: [number, number]
  girth: number // neck radius at the nape, which sets the size of the head
  head?: number
  scale?: number
  grain?: number // size of the trunk's mesh cells
  hue?: number // hue its native tones were tuned at
  span: number // wingspan and horns the sheet was drawn with
  horns: number
  skin?: Skin
  soft?: boolean // feathers or fur instead of small spikes
  fins?: boolean // webbed frill
  down?: boolean // cubs are furry and molt into scales
  pelt?: Pelt // and what stays furry for life
  heads?: Partial<Record<number, HeadPlan>> // faces this lineage wears in its own way
  tones?: Partial<Record<number, Partial<Tones>>>
  wing: { at: V; size: number; yaw?: number; pitch?: number; roll?: number }
  // How a hatchling carries its head: its size, and the point of it, seen from the
  // middle of the skull, that rests on the nape.
  cub?: { head?: number; seat?: [number, number]; ruff?: number; wing?: V; plumes?: boolean; perched?: boolean } // `ruff` is how long the down stands around its face, `wing` where its wings sit, `plumes` gives its feathers several tones, `perched` lets the head turn on the neck without a skin between them
  build: (kit: Kit) => Body
}
// The coat of a furry lineage once grown.
export interface Pelt {
  grown: (x: number, y: number, s: Sample) => number // in body pixels, see `coverage`
  face: number // how much of the face keeps its fur, from the nape forward
}
export interface Body {
  field: (f: Field) => void
  coat: Omit<Coating, 'base'> & { base?: Coating['base'] }
  plate: {
    thick: number
    stretch: (s: Sample) => number
    keel: number
    lift: number
    shape?: (p: V, s: Sample) => 'plate' | 'feather' | 'fur'
    length?: number | ((p: V, s: Sample) => number)
  }
  // Underside from the throat to the tail, as centers inside the body.
  belly?: { path: V[]; down: V[]; wide: number[]; bands: number; chevron: number; lift: number }
  spine?: {
    path: V[]
    count: number
    size: (t: number) => { width: number; length: number; height: number }
    // Backswept blades standing on the shields.
    blade: (t: number) => { length: number; height: number; width: number }
    // Rows of smaller pointed shields on either side.
    flanks: { angle: number; from: number; to: number; count: number; size: number; rise?: number }[]
  }
  tail: V[] // from the root to the tip
  // Joints of the arms and legs on the near side, in body pixels: hip, knee,
  // hock, ball of the foot and tip of the toes. See `src/legs.ts`.
  limbs?: [Slot, V[]][]
  tip: number // radius of the tail where its ornament grows
  bareTail?: number[] // tail genes this body already expresses on its own
  ornaments: (out: Hide, f: Field, head: Head) => void
  // Soft halos around living lights, filled in while the ornaments grow.
  halos?: { at: V; size: number; head?: boolean }[]
  still: { yaw: number; pitch: number; roll: number }
}

export interface HeadPlan {
  k: number
  nape: [number, number]
  girth: number
  box: [number, number, number, number, number] // left, right, top, bottom, half depth
  portrait: [number, number, number]
  eye: V
  build: (kit: Kit) => Head
}
export interface Head {
  skull: (f: Field) => void
  jaw: (f: Field) => void
  hinge: [number, number]
  bite: number
  shut: number // how far cubs close a jaw sculpted open
  leather?: (q: V) => number // a bare nose on a furry face, one at its middle
  fur?: (q: V) => number // size of the locks on a face that stays furry for life
  nap?: (q: V) => number // one where that fur lies fine and flat
  ears?: (f: Field) => void // added after a cub's face is softened
  cheek?: [number, number, number, number] // corner of the mouth, which a cub's round cheek covers
  eye: { at: V; r: number; tilt: number; open: [number, number]; glow: number; age?: number }
  paint: Coating['paint']
  base: NonNullable<Coating['base']>
  jawCoat: Coating
  ornaments: (out: Hide, f: Field) => void
  jawOrnaments: (out: Hide, jaw: Field) => void
  // Where crowns grow, in head pixels. `u` is one percent of the head's length.
  seat: { horn: V; ear: V; brow: V; back: V; u: number }
  scimitar: (out: Hide, f: Field) => void
  rooted?: boolean // it already draws them where a cub's round skull carries them
}
export interface WingShape {
  plate?: Body['plate']
  // Where the body's own shoulder ends and the wing begins, on its sheet, how thick it is
  // there, and what grows or is strapped around it. See `roots.ts`.
  // `on` follows its arm, for a round hatchling that hides the first stretch of it.
  root?: { to: V; on?: V[]; r: number; dress?: 'feather' | 'tuft' | 'gem' | 'star' | 'plate' | 'fur' }
  socket: V
  k: number
  grain?: number
  arm?: (f: Field, w: (x: number, y: number, z: number) => V, k: number) => void
  fingers?: V[][]
  inner?: V[]
  claws?: number
  thickness?: number
  whole?: number // one for a young membrane without tears
  soft?: number // one for bowed ribs in the tone of the skin, between deep, even scallops
  slim?: number // how far the fingers and their claws run out into thin points
  knuckles?: number[]
  web?: (u: number, v: number, panel: number) => Rgb
  ornaments?: (out: Hide, w: (x: number, y: number, z: number) => V, arm?: Field) => void
}
