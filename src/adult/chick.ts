import type { Field } from '../field.ts'
import type { V } from '../mesh.ts'
import { add, clamp, cross, dim, dot, mixC, mixV, ridge, step, sub, thorn, unit, vane, type Hide, type Rgb } from '../plating.ts'
import { dressing } from '../tape.ts'
import { cubEye, cubLens } from './gaze.ts'
import { hex } from './tones.ts'
import { PART, type Kit, type WingShape } from './types.ts'

// What only a feathered hatchling wears: velvet on its face, layered contour feathers,
// wings of a few long quills, a full tail, engraved horns and a chased crown. Drawn after
// the golden one in docs/references/hatchlings-original.png. All of it fades out with
// `kit.cub`, so level two stands halfway to the grown gryphon.

const { abs, cos, exp, hypot, max, min, PI, round, sin, sqrt } = Math
const GOLDEN = 0.6180339887
export const plumed = (kit: Kit) => !!kit.plan.cub?.plumes && kit.cub > 0

// Feathers in the tones of a young eagle, from umber through amber to cream, with a few
// of a dusky mauve. `x` picks one: 0 is the darkest, 1 the palest.
export function tints({ palette: P, d }: Kit) {
  const amber = mixC(mixC(P.skin, P.warm, 0.35), P.glow, 0.16),
    gold = mixC(mixC(P.warm, P.glow, 0.42), P.tip, 0.12),
    cream = mixC(mixC(P.belly, P.tip, 0.4), P.warm, 0.12),
    umber = mixC(P.deep, P.skin, 0.36)
  const grey = 0.3 * umber[0] + 0.5 * umber[1] + 0.2 * umber[2]
  const dusk = d.element === 1 ? mixC(umber, [grey * 2.7, grey * 1.85, grey * 1.6], 0.6) : mixC(umber, P.tip, 0.18)
  const stops: Rgb[] = [dim(umber, 0.85), mixC(umber, dim(P.skin, 0.8), 0.7), dim(amber, 0.74), dim(gold, 0.82), dim(cream, 0.96)]
  return {
    pick(x: number): Rgb {
      const t = clamp(x) * 4,
        i = min(3, Math.floor(t))
      return mixC(stops[i], stops[i + 1], t - i)
    },
    root: mixC(dim(P.deep, 0.62), P.skin, 0.2),
    dusk,
    cream,
    gold,
  }
}

// The shader parts the barbs of a feather by its seed. These have one to three splits and a
// whole tip, as on new plumage.
const NEAT = [0, 14, 18, 20, 22, 27, 29, 30, 31, 35, 45, 49, 54, 63]

interface Quill {
  roll?: number
  curl?: V
  rows?: number
  point?: number
  camber?: number
  kind?: number
  anchor?: V
  shade?: number // how dark the root is
  hug?: (p: V) => V
}
// One feather: dark at the root, its own tone along the blade, a lighter rim and tip.
function quill(out: Hide, kit: Kit, o: V, dir: V, side: V, L: number, W: number, tone: Rgb, root: Rgb, q: Quill = {}) {
  const { shade = 0.8 } = q
  const base = mixC(tone, root, shade),
    rim = mixC(tone, kit.palette.tip, 0.2)
  vane(
    out,
    o,
    dir,
    side,
    L,
    W * (kit.preview ? 1.3 : 1),
    (t, x) => {
      const c = mixC(mixC(base, tone, step(t, 0.04, 0.62)), rim, 0.75 * x * x * step(t, 0.35, 0.8) + 0.25 * step(t, 0.75, 1))
      const top = dim(c, 0.96 + 0.08 * x)
      return kit.worn ? kit.worn(o, top) : top
    },
    {
      kind: q.kind ?? 0,
      seed: NEAT[Math.floor(kit.rng() * NEAT.length)],
      rows: kit.preview ? min(4, q.rows ?? 5) : (q.rows ?? 5),
      point: q.point ?? 0.3,
      camber: q.camber ?? 0.3,
      curl: q.curl ?? [0, 0, 0],
      anchor: q.anchor ?? o,
      hug: q.hug,
    },
  )
}

// Which way plumage lies on the body: down over the breast and legs, back along the trunk.
const lay = (p: V, n: V, front: number): V => {
  const back = step(p[0], front, front + 0.75)
  const want = unit([0.12 + 0.95 * back, -1 + 0.72 * back, 0])
  return unit(add(want, n, -dot(want, n)))
}

// Feathers laid in even rows, like tiles, so no two stick out at odds.
type Coverage = [legs: { path: V[]; stout: number }[], back: V[], bib: V[], keel: V[], feet: V[][]]
export const plumage = (out: Hide, f: Field, kit: Kit, ...where: Coverage) => dressing(kit, (kit) => tile(out, f, kit, ...where))
function tile(out: Hide, f: Field, kit: Kit, ...[legs, back, bib, keel, feet]: Coverage) {
  const { cub, rng, preview, palette: P } = kit
  const { pick, root, dusk } = tints(kit)
  const grown = step(cub, 0.2, 1)
  const chestX = back[1][0],
    chin = kit.face(0, -0.74)[1]
  // Above zero on the pale breast. A slow wave frays its border.
  const breast = (p: V, n: V) => -n[0] - 0.34 * n[1] - 0.36 + 0.07 * sin(9 * p[1] + 5 * abs(p[2]))
  // Where the breast swells below the throat, feathers would dive under the skin.
  const hug = (n: V) => (q: V) => {
    const d = f.at(...q)
    return d < 0.012 ? add(q, n, 0.012 - d) : q
  }
  const cover = (path: V[], count: number, up: V, spread: number, size: (t: number) => number, limb: boolean, fluff = 0) => {
    const frame = ridge(path, up),
      N = round(count * (preview ? 0.42 : 1))
    for (let i = 0; i < N; i++) {
      const t = (i + 0.5) / N,
        a = (2 * ((i * GOLDEN) % 1) - 1) * spread
      const { o, flow: on, ray } = frame(t)
      // The last ones turn back over the rump.
      const p = f.cast(o, limb ? ray(a) : unit(add(ray(a), on, 1.5 * step(t, 0.72, 1) * ((i * 0.7548776662) % 1)))),
        n = f.normal(...p)
      const { part } = f.sample(...p)
      const [r1, r2, r3, r4] = [rng(), rng(), rng(), rng()]
      if ((part === PART.head && p[1] > chin) || (part === PART.paw && (!limb || t > 0.93)) || (!limb && part === PART.limb && n[1] < 0.35) || (limb && part !== PART.limb && part !== PART.paw) || hypot(...sub(p, o)) > 1.15 * kit.room) continue
      const pale = limb ? 0 : step(breast(p, n) + 0.2 * (r1 - 0.5), -0.24, 0.2)
      // Underneath nothing may sweep the ground.
      const low = step(-n[1], 0.3, 0.85)
      const down = r4 < fluff
      const L = size(t) * (0.82 + 0.36 * r2) * (1 - 0.45 * low) * (1 - 0.18 * pale) * (down ? 0.8 : 1)
      const flow = limb ? unit(add([0.16, -1, 0], n, n[1])) : lay(p, n, chestX)
      const dir = unit(add(add(flow, n, (0.2 + 0.16 * r3 + 0.1 * grown) * (1 - 0.35 * pale)), cross(n, flow), (r1 - 0.5) * 0.42))
      // The back is lighter where the sun falls, the flanks and folds are deep.
      const drift = sin(3.1 * p[0] + 2.3 * p[1] + 1.4) * sin(4.3 * p[1] - 2.7 * p[2] + 0.6)
      const light = 0.3 + 0.18 * step(n[1], 0.1, 0.9) + 0.46 * (r2 - 0.42) + 0.16 * drift + (r3 > 0.8 && drift > 0.45 ? 0.24 : 0)
      const brown = r3 < 0.05 ? dusk : pick(light)
      const cream = mixC(pick(0.86 + 0.14 * r3), [1, 1, 1], 0.14 + 0.22 * r2)
      // Folds lie in deep shade.
      const tone = dim(mixC(brown, dim(cream, 0.95 + 0.1 * r1), pale), 0.6 + 0.3 * pale + (0.4 - 0.3 * pale) * step(f.open(p, n), 0.3, 0.85))
      const under = mixC(root, mixC(P.belly, P.skin, 0.55), pale)
      quill(out, kit, add(p, n, -0.012), dir, add(cross(n, dir), n, (r2 - 0.5) * 0.5), L, L * (down ? 0.19 : 0.215 + 0.04 * r1 + 0.03 * pale), tone, under, {
        kind: down ? 2 : 0,
        rows: down ? 4 : L > 0.27 ? 6 : 5,
        point: down ? 0.8 : 0.42,
        camber: 0.42,
        shade: 0.82 - 0.24 * pale,
        curl: add([0, -0.05, 0], n, -0.13),
        hug: hug(n),
      })
    }
  }
  const much = 0.72 + 0.28 * grown
  cover(back, 3500 * much, [1, 0.3, 0], PI, (t) => 0.27 + 0.05 * sin(PI * t) + 0.12 * (1 - step(t, 0, 0.2)), false)
  cover(bib, 640 * much, [-1, 0, 0], 1.6, (t) => 0.26 + 0.08 * sin(PI * t) + 0.08 * (1 - step(t, 0, 0.3)), false)
  // The rows down the breast end where it turns under, so more run on along the belly.
  cover(keel, 460 * much, [0, -1, 0], 1.35, () => 0.3, false)
  for (const { path, stout } of legs) cover(path, 620 * stout * much, [0.5, 0, 1], PI, (t) => 0.23 - 0.08 * t, true, 0.45)
  // Down runs on over the feet to the toes.
  for (const path of feet) {
    const frame = ridge(path, [0, 1, 0]),
      N = round(230 * much * (preview ? 0.4 : 1))
    for (let i = 0; i < N; i++) {
      const t = (i + 0.5) / N,
        a = (2 * ((i * GOLDEN) % 1) - 1) * 1.9
      const { o, flow, ray } = frame(t)
      const p = f.cast(o, ray(a)),
        n = f.normal(...p),
        [r1, r2] = [rng(), rng()]
      if (f.sample(...p).part !== PART.paw || n[1] < -0.3) continue
      const lie = unit(add(add(flow, [0, -0.5, 0]), n, -dot(add(flow, [0, -0.5, 0]), n)))
      const L = (0.19 - 0.1 * t) * (0.8 + 0.4 * r2)
      quill(out, kit, add(p, n, -0.008), unit(add(add(lie, n, 0.2), cross(n, lie), 0.5 * (r1 - 0.5))), cross(n, lie), L, L * 0.27, pick(0.2 + 0.45 * r2), root, { kind: 2, rows: 3, point: 0.75, shade: 0.7 })
    }
  }
}

// Fine velvet over the face, in the tones painted on the skin below it. Behind the cheeks
// and the brow it lengthens into small feathers.
type Skin = (p: V, n: V) => Rgb
export const velvet = (out: Hide, f: Field, kit: Kit, skin: Skin) => dressing(kit, (kit) => nap(out, f, kit, skin))
function nap(out: Hide, f: Field, kit: Kit, skin: Skin) {
  const { cub, hs, face, preview, rng } = kit
  const { pick, root, dusk } = tints(kit)
  const lens = cubLens(kit.d),
    { at: eye } = cubEye(kit.d.face, cub, false, true),
    middle = face(0, 0)
  const count = round((7000 + 4600 * step(cub, 0.2, 1)) * (preview ? 0.3 : 1))
  for (let i = 0; i < count; i++) {
    const y = 1 - (2 * (i + 0.5)) / count,
      a = i * 2.399963,
      r = sqrt(1 - y * y)
    const ray: V = [r * cos(a), y, r * sin(a)]
    const [tone, turn, size] = [rng(), rng() - 0.5, rng()]
    if (y < -0.9) continue
    const o = f.cast(middle, ray)
    if (hypot(...sub(o, middle)) > 1.5 * hs || f.sample(...o).part !== PART.head) continue
    const e: V = [(o[0] - middle[0]) / hs, (o[1] - middle[1]) / hs, abs(o[2]) / hs]
    const away: V = [e[0] - eye.x, e[1] - eye.y, e[2] - eye.z],
      clear = hypot(...away) / lens
    // It parts around the eyes and along the line of the mouth.
    if (clear < 1.2 || (e[0] < -0.7 && e[0] > -1.4 && abs(e[1] - gape(e[0]) + 0.006) < 0.036)) continue
    // Below zero on the face, one at the back of the head.
    const back = step(e[0] + 0.3 * max(0, e[1]) + 0.1 * (tone - 0.5), -0.34, 0.24)
    // Feathers are larger than velvet, so fewer of them do.
    if (back > 0.55 ? i % 4 : back > 0.2 && i % 2) continue
    const n = f.normal(...o)
    // Over the brow and beside the cheeks it stands in tufts, so the outline is soft.
    const tuft = step(e[1] - 0.25 * e[0], 0.3, 0.75) * (1 - back)
    // Combed back from the bill, up over the brow and around the eyes.
    let lie = add([0.9, 0.05 + 0.42 * ray[1] - 0.2 * back, 0.3 * ray[2]], [away[0], away[1], away[2] * Math.sign(o[2])], (0.55 * (1 - back)) / clear)
    lie = unit(add(lie, n, -dot(lie, n)))
    const dir = unit(add(add(lie, n, 0.21 + 0.11 * back + 0.16 * tuft * size), cross(n, lie), turn * (0.35 + 0.2 * back + 0.25 * tuft)))
    const under = skin(o, n)
    const own = tone < 0.08 ? dusk : pick(0.18 + 0.46 * size + (tone > 0.93 ? 0.2 : 0))
    const L = (0.118 + (0.05 + 0.09 * size * size) * tuft + 0.177 * back * (0.75 + 0.5 * size)) * (1 - 0.35 * step(-e[0], 0.8, 1.15)) * hs * (0.45 + 0.55 * cub) * (0.85 + 0.3 * size)
    const feathery = back > 0.45
    quill(out, kit, add(o, n, 0.001), dir, add(cross(n, dir), n, turn * 0.4), L, L * (feathery ? 0.28 : 0.23 + 0.03 * back), mixC(dim(under, 0.92 + 0.3 * tone), own, max(step(back, 0.1, 0.7), 0.4 * tuft)), mixC(dim(under, 0.74), root, back), {
      kind: feathery ? 0 : 2,
      rows: feathery ? 5 : back > 0.15 || tuft > 0.3 ? 3 : 2,
      point: feathery ? 0.36 : 0.85,
      camber: 0.35,
      shade: 0.6 + 0.2 * back,
      curl: add([0, 0, 0], n, -0.1),
    })
  }
}

// Long feathers streaming back from the cheeks, over shorter ones, and a loose crest.
export const tresses = (out: Hide, f: Field, kit: Kit) => dressing(kit, (kit) => stream(out, f, kit))
function stream(out: Hide, f: Field, kit: Kit) {
  const { cub, hs, face, rng, preview, palette: P } = kit
  const { pick, root, dusk, cream, gold } = tints(kit)
  const one = (x: number, y: number, z: number, way: V, L: number, tone: Rgb, s: number, wide: number, bend: V) => {
    const o = f.settle(face(x, y, z)),
      n = f.normal(...o),
      dir = unit(way),
      long = L * hs * (0.35 + 0.65 * cub) * (0.95 + 0.1 * rng())
    quill(out, kit, add(o, n, -0.02 * hs), dir, add(cross(n, dir), n, 0.35 * s), long, long * wide, tone, root, { rows: long > 0.5 ? 11 : 6, point: 0.5, camber: 0.34, curl: bend, shade: 0.75 })
  }
  for (const s of [1, -1]) {
    // From below the horn down to the jaw.
    const long: [y: number, z: number, x: number, up: number, L: number, tone: Rgb][] = [
      [0.5, 0.7, 0.02, 0.44, 1.32, gold],
      [0.34, 0.8, 0.06, 0.26, 1.12, cream],
      [0.2, 0.86, 0.08, 0.1, 1.08, mixC(gold, cream, 0.5)],
      [0.06, 0.89, 0.08, -0.02, 0.9, pick(0.62)],
      [-0.09, 0.9, 0.06, -0.14, 0.82, cream],
      [-0.23, 0.87, 0.02, -0.28, 0.68, pick(0.7)],
      [-0.37, 0.82, -0.04, -0.42, 0.56, cream],
      [-0.5, 0.73, -0.12, -0.56, 0.44, pick(0.8)],
    ]
    for (const [y, z, x, up, L, tone] of long) one(x, y, z * s, [1, up, 0.36 * s], L, tone, s, 0.115 + 0.03 * (1.3 - L), [0.03, 0.1 + 0.08 * up, 0])
    const n = preview ? 9 : 22
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n,
        q = (i * GOLDEN) % 1,
        y = 0.56 - 1.12 * t
      const tone = rng()
      one(-0.1 - 0.16 * q - 0.12 * t, y, (0.74 + 0.16 * sin(PI * t)) * s, [1, 0.42 - 0.95 * t, 0.42 * s], 0.52 - 0.2 * q - 0.12 * t, tone < 0.15 ? dusk : pick(0.25 + 0.75 * tone), s, 0.17, [0.02, 0.06, 0])
    }
  }
  // A ruff under the chin. It turns with the head and falls over the breast, so nothing
  // shows between the two.
  const ruff = preview ? 60 : 210
  for (let i = 0; i < ruff; i++) {
    const row = i % 3,
      t = 2 * ((i * GOLDEN) % 1) - 1, // zero under the chin, one behind the cheeks
      a = t * 2.1,
      [r1, r2] = [rng(), rng()]
    const o = f.cast(face(0.02, -0.5 - 0.08 * row), unit([-cos(a), -0.75, sin(a)])),
      m = f.normal(...o),
      out1: V = unit([-cos(a), 0, sin(a)])
    if (f.sample(...o).part === PART.wing) continue
    const pale = 1 - step(abs(t) + 0.12 * (r1 - 0.5), 0.36, 0.6)
    const tone = mixC(pick(0.28 + 0.5 * r2), mixC(pick(0.86 + 0.14 * r1), [1, 1, 1], 0.14 + 0.2 * r2), pale)
    const way = unit(add(add([0.14, -1, 0], out1, 0.42 + 0.12 * r1), m, 0.12)),
      long = (0.4 + 0.14 * r2 + 0.06 * row) * hs * (0.35 + 0.65 * cub)
    quill(out, kit, add(o, m, -0.01), way, cross(m, way), long, long * 0.2, tone, mixC(root, mixC(P.belly, P.skin, 0.4), pale), { rows: 5, point: 0.5, shade: 0.55 - 0.15 * pale, camber: 0.36, curl: add([0, -0.06, 0], out1, -0.12), anchor: face(0, -0.3) })
  }
  // Tufts close around the roots of the horns and the crown.
  const tufts = preview ? 24 : 84
  for (let i = 0; i < tufts; i++) {
    const s = i % 2 ? 1 : -1,
      a = i * 2.399963,
      [r1, r2] = [rng(), rng()]
    const horn = i % 5 < 3
    const from: V = horn ? [-0.12 + 0.2 * cos(a), 0.62, (0.42 + 0.17 * sin(a)) * s] : [-0.42 + 0.45 * cos(a), 0.66, 0.46 * sin(a)]
    one(...from, [0.85, 0.5 + 0.35 * r1, 0.25 * s + 0.3 * sin(a) * (horn ? s : 1)], 0.24 + 0.14 * r2, r1 < 0.15 ? dusk : pick(0.22 + 0.5 * r2), s, 0.2, [0.02, 0.04, 0])
  }
  const n = preview ? 9 : 24
  for (let i = 0; i < n; i++) {
    const row = Math.floor((3 * i) / n),
      z = 0.34 * (2 * ((i * GOLDEN) % 1) - 1),
      tone = rng()
    one(-0.12 + 0.2 * row, 0.84, z, [0.95, 0.62 - 0.12 * row, 0.7 * z], 0.78 - 0.09 * row - 0.5 * abs(z), tone < 0.14 ? dusk : pick(0.3 + 0.6 * tone), z < 0 ? -1 : 1, 0.13, [0.02, 0.12, 0])
  }
}

// How the face is painted, in the space of the eyes: warm umber around the eye, a dark
// stroke down the brow, and below the line of the bill a pale cheek and throat.
export const gape = (x: number) => -0.4 - 0.07 * sin(clamp((-x - 0.55) / 0.7) * PI) + 0.12 * step(x, -0.85, -0.5)
export function blush(kit: Kit, [x, y, z]: V, n: V, eyeR: number, t: number): Rgb {
  const { palette: P } = kit
  const { at: eye } = cubEye(1, t, false, true)
  const Z = abs(z)
  const cinnamon = mixC(P.skin, hex('9a5a22'), kit.d.element === 1 ? 0.4 : 0)
  let top = mixC(cinnamon, P.warm, 0.22 + 0.12 * sin(5 * x + 3 * y))
  // Paler over the bridge and forehead, where light falls.
  top = mixC(top, P.tip, 0.2 * step(n[1], 0.2, 0.9) + 0.14 * step(-x, 0.85, 1.2) * step(y, -0.35, 0))
  top = mixC(top, P.deep, 0.2 * exp(-(((Z - 0.3 - 0.25 * (x + 1)) / 0.1) ** 2)) * step(y, 0.2, 0.45))
  // A pale crescent under the eye, then the light throat.
  const under = exp(-(((y - eye.y + 1.75 * eyeR) / 0.11) ** 2)) * (1 - step(abs(x - eye.x + 0.05), 0.2, 0.5))
  top = mixC(top, mixC(P.warm, P.belly, 0.6), 0.5 * under)
  const edge = gape(x) - 0.04
  const pale = (1 - step(y - edge, -0.14, 0.05)) * (1 - step(x, 0.05, 0.6))
  top = mixC(top, mixC(P.belly, P.warm, 0.12), 0.9 * pale)
  // Soft umber runs from the eye back to the temple.
  const dx = x - eye.x,
    dy = y - eye.y,
    dz = Z - eye.z
  const r = hypot(dx, dy, dz) / eyeR,
    behind = step(dx, -0.1, 0.35)
  top = mixC(top, mixC(P.deep, hex('6e3512'), 0.45), (0.62 - 0.22 * step(-dy, 0, 0.3)) * exp(-(max(0, r - 1) ** 2) / (0.07 + 0.4 * behind + 0.02 * step(dy, 0, 0.3))))
  return dim(top, 0.94 + 0.12 * n[1])
}
// A thin line where the bill parts the cheek.
export const smirk = ([x, y]: V) => step(-x, 0.7, 0.9) * exp(-(((y - gape(x)) / (0.016 + 0.014 * step(-x, 0.7, 1.1))) ** 2))

// Wings of a few long quills over shorter ones. They rise behind the head in a fan and
// take the count and the spread of the grown wing as it comes in.
export function fledgling(kit: Kit, tips: { getPoint: (t: number) => { x: number; y: number; z: number } }): WingShape {
  const { cub, preview, rng } = kit
  const { pick, root, dusk, cream, gold } = tints({ ...kit, palette: kit.trim })
  const [sx, sy, sz]: V = [690, 612, 50]
  const A = 190
  // Points in units of the head, x back, y up and z out.
  const put = ([x, y, z]: V): V => [sx + x * A, sy - (y * A) / 0.7, sz + z * A]
  const arm: V[] = [[-0.08, -0.12, -0.12], [0.16, 0.2, 0.12], [0.34, 0.58, 0.26], [0.46, 0.98, 0.34]]
  // From the elbow to the leading edge.
  const ends: V[] = [[1.05, -0.5, 0.42], [1.42, -0.24, 0.54], [1.76, 0.14, 0.66], [2.0, 0.7, 0.78], [2.04, 1.42, 0.86], [1.72, 2.2, 0.86], [1.16, 2.36, 0.74], [0.76, 2.16, 0.62]]
  const line = ridge(arm.map(put))
  const fan = ridge(ends.map(put))
  const end = (t: number): V => {
    const g = tips.getPoint(t)
    return mixV([g.x, g.y, g.z], fan(t).o, 0.35 + 0.65 * step(cub, 0.2, 1))
  }
  return {
    socket: [sx, sy, sz],
    k: 0.0073,
    plate: { thick: 0.1, stretch: () => 1.1, keel: 0, lift: 0.4, shape: () => 'feather', length: 2.8 },
    arm(f, w, k) {
      const J = (p: V, r: number) => [...w(...(put(p) as [number, number, number])), r * k] as [number, number, number, number]
      const skin = { part: PART.wing, blend: 0.09, scale: 0.085, flow: [0.8, -0.5, 0.1] as V }
      f.chain(arm.map((p, i) => J(p, [40, 30, 20, 9][i])), skin)
    },
    ornaments(out, w) {
      const W = (p: V) => w(...(p as [number, number, number]))
      const u = hypot(...W([sx, sy, sz + A]))
      // Share of the length, count, share of the way out where it starts, half width, side it lies on.
      const layers = [
        { long: 1, n: round(18 - 10 * cub), from: 0.34, wide: 0.215, lift: 0, tones: [0.42, 0.5, -1, 0.56, 0.5, -1, 0.6, 1] },
        { long: 0.6, n: round(17 - 9 * cub), from: 0.24, wide: 0.175, lift: 0.045, tones: [0.55, 0.92, 0.35, 0.95, 0.3, 1, 0.5, 0.95, 0.7] },
        { long: 0.58, n: round(17 - 9 * cub), from: 0.24, wide: 0.175, lift: -0.045, tones: [0.5, 0.3, 0.9, 0.4, 0.85, -1, 0.5, 0.75, 0.6] },
        { long: 0.41, n: preview ? 8 : 12, from: 0.12, wide: 0.13, lift: 0.085, tones: [0.3, 0.46, 0.2, 0.6, 0.34, -1, 0.5] },
        { long: 0.4, n: preview ? 7 : 12, from: 0.12, wide: 0.13, lift: -0.085, tones: [0.42, 0.24, 0.55, 0.3, 0.5] },
        { long: 0.3, n: preview ? 8 : 17, from: 0.02, wide: 0.08, lift: 0.12, tones: [0.18, 0.4, 0.28, 0.5, 0.12] },
        { long: 0.3, n: preview ? 6 : 15, from: 0.02, wide: 0.08, lift: -0.12, tones: [0.3, 0.16, 0.44, 0.24] },
      ]
      for (const [k, { long, n, from, wide, lift, tones }] of layers.entries())
        for (let i = 0; i < n; i++) {
          const t = clamp((i + (k % 2 ? 0.35 : 0)) / (n - 1 + (k % 2 ? 0.35 : 0)))
          const [r1, r2] = [rng(), rng()]
          const o = line(0.12 + 0.86 * t).o,
            tip = end(t)
          const a = add(mixV(o, tip, from * 0.35), [0, 0, 1], lift * A),
            b = add(mixV(o, tip, long * (0.95 + 0.09 * r1)), [0, 0, 1], lift * A * 0.6)
          const root3 = W(a),
            dir = sub(W(b), root3)
          const next = W(end(min(1, t + 0.04))),
            prev = W(end(max(0, t - 0.04)))
          const L = hypot(...dir)
          const want = tones[i % tones.length]
          const tone = want < 0 ? dusk : want === 1 ? cream : mixC(pick(want), want === 0.6 ? gold : pick(r2), want === 0.6 ? 0.6 : 0.16)
          const lead = step(t, 0.3, 1)
          quill(out, kit, root3, dir, sub(next, prev), L, wide * u * (0.55 + 0.45 * cub) * (0.92 + 0.16 * r2), dim(tone, 0.93 + 0.14 * r1), root, {
            rows: k < 3 ? 12 : k < 5 ? 8 : 5,
            point: k ? 0.3 : 0.34,
            camber: 0.2,
            shade: k < 3 ? 0.55 : 0.75,
            // Tips lean forward and in, like a hand about to close.
            curl: [-0.13 * lead + 0.02, 0.1 - 0.02 * lead, -0.05],
          })
        }
    },
  }
}

// A full tail held off the ground: long plumes under shorter, lighter ones.
export function train(out: Hide, kit: Kit, p: V, dir: V, r: number) {
  const { cub, hs, preview, rng } = kit
  const { pick, root, dusk, cream } = tints({ ...kit, palette: kit.trim })
  const along = unit(dir),
    side = unit(cross(along, [0, 1, 0])),
    up = cross(side, along)
  const n = preview ? 20 : 56
  const size = hs * (0.62 + 0.38 * cub)
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1),
      a = i * 2.399963,
      out1 = sqrt(((i * GOLDEN) % 1) * 0.9 + 0.1)
    const [r1, r2, r3] = [rng(), rng(), rng()]
    // The long ones come first, the outer cover last and nearer to the body.
    const ray = unit(add(mixV([0, 0, 0], side, cos(a) * 1.25), up, sin(a)))
    const L = (1.66 - 1.0 * u) * size * (0.86 + 0.28 * r1)
    const o = add(add(p, along, (0.05 - 0.62 * u) * size), ray, r * (0.3 + 0.75 * u))
    const way = unit(add(add(along, ray, (0.46 + 0.2 * u) * out1), up, 0.12))
    const tone = r3 < 0.12 ? dusk : r3 > 0.9 ? cream : pick(0.25 + 0.5 * r2 + 0.22 * step(ray[1], 0, 1))
    quill(out, kit, o, way, cross(ray, way), L, L * (0.155 + 0.07 * u), tone, root, {
      rows: L > 0.7 * size ? 10 : 6,
      point: 0.4,
      camber: 0.26,
      shade: 0.72,
      curl: add(mixV([0, 0, 0], ray, -0.08), [0, 1, 0], 0.07),
      anchor: p,
      hug: (q) => [q[0], max(0.02, q[1]), q[2]],
    })
  }
}

// Slender golden horns, engraved with leaves and edged with small thorns.
export function gilding(plain: Hide, kit: Kit, grown: V[], radii: number[]) {
  const out = plain.gilded()
  const { cub, hs, preview } = kit
  const big = 0.45 + (0.55 * kit.d.horns) / 92
  for (const s of [1, -1]) {
    const from: V = [-0.16, 0.6, 0.4]
    const young = ([[-0.16, 0.6, 0.4], [0.12, 0.82, 0.5], [0.42, 0.95, 0.6], [0.76, 1.05, 0.7], [1.06, 1.24, 0.78], [1.25, 1.53, 0.81], [1.3, 1.85, 0.78], [1.21, 2.16, 0.7]] as V[]).map((q) => {
      const [x, y, z] = add(from, sub(q, from), big)
      return kit.face(x, y, z * s)
    })
    const path = young.map((q, i) => mixV([grown[i][0], grown[i][1], grown[i][2] * s], q, 0.3 + 0.7 * cub))
    const anchor = kit.face(-0.1, 0.5, 0.35 * s)
    const wide = (t: number) => {
      const i = min(radii.length - 2, Math.floor(t * (radii.length - 1))),
        own = radii[i] + (radii[i + 1] - radii[i]) * (t * (radii.length - 1) - i)
      return own + (hs * (0.35 + 0.65 * big) * (0.18 * (1 - t) ** 0.78 * (1 - 0.25 * step(-t, -0.16, 0)) + 0.002) - own) * cub
    }
    const line = ridge(path, [0.2, 1, 0])
    const steps = preview ? 26 : 84,
      sides = preview ? 9 : 20
    const pos: number[] = [],
      idx: number[] = [],
      col: Rgb[] = []
    for (let i = 0; i <= steps; i++) {
      const t = i / steps,
        { o, up, side } = line(t),
        R = wide(t)
      for (let j = 0; j < sides; j++) {
        const a = (j / sides) * 2 * PI
        // A spine along the top, a groove beside it, and leaves folded down each flank.
        const flank = abs(sin(a / 2)) // zero on top
        const spine = exp(-((flank / 0.16) ** 2)),
          groove = exp(-(((flank - 0.34) / 0.1) ** 2))
        const leaf = (t * 19 - 2.2 * flank + 100) % 1
        const work = step(flank, 0.36, 0.5) * (1 - step(t, 0.55, 0.8))
        const high = 0.12 * spine - 0.07 * groove + work * (0.06 * sqrt(leaf) - 0.035)
        pos.push(...add(add(o, up, cos(a) * R * (1 + high)), side, sin(a) * R * 0.86 * (1 + high)))
        const lit = clamp(0.58 + 0.42 * spine - 0.6 * groove + work * (0.85 * leaf - 0.5) + 0.3 * step(t, 0.55, 0.95))
        col.push(mixC(hex('7d430c'), hex('ffc552'), lit))
        const q = i * sides + j,
          m = i * sides + ((j + 1) % sides)
        if (i) idx.push(q - sides, m - sides, q, m - sides, m, q)
      }
    }
    out.put('claw', pos, idx, (i) => col[i], { anchor })
    const thorns = preview ? 3 : 4
    for (let i = 0; i < thorns; i++) {
      const t = 0.24 + (0.6 * i) / thorns,
        { o, up, side, flow } = line(t),
        R = wide(t)
      const over = i % 3 ? 1 : -0.6
      const ray = unit(add(mixV([0, 0, 0], up, over), side, (i % 2 ? 0.55 : -0.35) * s))
      const L = (0.25 - 0.15 * t) * hs * cub * big
      const root = add(o, ray, 0.8 * R)
      thorn(out, [root, add(add(root, ray, 0.55 * L), flow, 0.3 * L), add(add(root, ray, L), flow, 1.05 * L)], [0.32 * R, 0.2 * R, 0], (q) => mixC(hex('a5620f'), hex('ffd06a'), q), { steps: 6, sides: 6, anchor })
    }
  }
}

// A crown of solid gold, chased with scrolls: a tall point over the brow with one red
// stone, four lower ones, and a bead on each.
export function coronet(plain: Hide, f: Field, kit: Kit) {
  const out = plain.gilded()
  const { hs, face, preview, cub } = kit
  const gold = (t: number, a = 0): Rgb => mixC(hex('a85a0c'), hex('ffc24e'), clamp(0.35 + 0.5 * abs(cos(a + 0.5)) + 0.25 * t))
  const top = f.cast(face(-0.44, 0.1), [0, 1, 0])
  const R = (0.24 + 0.075 * cub) * hs,
    tilt = 0.13,
    points = 5
  const ring = (a: number, lift: number, wide = 1): V => {
    const x = cos(a) * R * wide,
      z = sin(a) * R * wide,
      y = (lift + 0.075) * hs
    return [top[0] + x * cos(tilt) - y * sin(tilt), top[1] + x * sin(tilt) + y * cos(tilt), z]
  }
  const turnOf = (a: number) => (((a - PI) / (2 * PI)) * points + 2 * points) % points
  const rise = (a: number) => {
    const turn = turnOf(a),
      off = abs(turn - round(turn)) * 2
    return 0.17 + (round(turn) % points ? 0.27 : 0.42) * (1 - off) ** 1.5
  }
  // The band runs down to a point over the brow.
  const dip = (a: number) => 0.085 * cub * max(0, 1 - abs(turnOf(a) - points * round(turnOf(a) / points)) / 0.55)
  const n = preview ? 40 : 130,
    wall = preview ? [0, 0.5, 1] : [0, 0.14, 0.28, 0.42, 0.56, 0.7, 0.85, 1],
    m = wall.length + 2
  const pos: number[] = [],
    idx: number[] = [],
    col: Rgb[] = []
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * PI,
      tall = rise(a)
    for (let j = 0; j < m; j++) {
      const inside = j >= wall.length,
        v = inside ? (j === wall.length ? 1 : 0) : wall[j]
      const y = v * tall - (1 - v) * dip(a)
      // Scrolls curl up both sides of every point, inside a plain rim.
      const turn = turnOf(a),
        off = turn - round(turn)
      const curl = sin(26 * abs(off) + 34 * y + 1.6 * sin(40 * y)),
        rim = step(v, 0.8, 0.95)
      const work = inside ? 0 : (1 - rim) * curl
      pos.push(...ring(a, y, (inside ? 0.9 : 1 + 0.032 * work + 0.02 * rim) + 0.24 * y))
      col.push(dim(gold(0.45 + 0.6 * rim + 1.5 * work, 1.2), inside ? 0.6 : 1))
      const q = i * m + j,
        r = ((i + 1) % n) * m + j
      if (j) idx.push(q - 1, r - 1, q, r - 1, r, q)
    }
  }
  out.put('claw', pos, idx, (i) => col[i], { anchor: top })
  for (const [lift, r] of [[0, 0.03], [0.11, 0.016]])
    thorn(out, Array.from({ length: 25 }, (_, i) => ring((i / 24) * PI * 2, lift - dip((i / 24) * PI * 2) * (lift ? 0.4 : 1), 1.02 + 0.24 * lift)), [r * hs, r * hs], (t) => gold(0.6 + 0.3 * sin(t * 150)), { steps: preview ? 20 : 56, sides: 6, anchor: top })
  for (let i = 0; i < points; i++) {
    const a = PI + (i / points) * PI * 2,
      tall = rise(a)
    const bead = ring(a, tall + 0.025, 1.1),
      size = (i ? 0.028 : 0.036) * hs
    thorn(out, [add(bead, [0, 1, 0], -1.2 * size), bead, add(bead, [0, 1, 0], 0.7 * size), add(bead, [0, 1, 0], 2 * size)], [0.4 * size, size, 0.5 * size, 0], gold, { steps: 8, sides: 7, anchor: top })
  }
  // One almond stone in a gold setting.
  const o = ring(PI, 0.24, 1.08),
    away = unit([o[0] - top[0], -0.12, 0]),
    h = 0.1 * hs
  for (const [size, tone, gilt] of [[1.3, hex('ffca5e'), true], [1, hex('d3122a'), false]] as [number, Rgb, boolean][])
    thorn(gilt ? out : plain, [-1, -0.5, 0, 0.5, 1].map((v) => add(add(o, [0, 1, 0], v * h * size), away, (gilt ? -0.028 : 0.004) * hs)), [0, 0.42 * h * size, 0.55 * h * size, 0.42 * h * size, 0], () => tone, { steps: 10, sides: 8, flat: gilt ? 1 : 0.9, anchor: top })
}
