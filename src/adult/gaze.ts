import * as T from 'three'
import { random, type DNA } from '../dna.ts'
import { eyeWidth, type expression } from '../eyes.ts'
import type { Materials, V } from '../mesh.ts'
import { add, cross, dim, mixC, step, unit, type Rgb } from '../plating.ts'
import { worked } from '../tape.ts'
import type { Head, Kit, Skin } from './types.ts'
import { lingering } from './youth.ts'

// The way each eye faces, mirrored on the far side.
export const gazeAxis: V = unit([-0.729, 0.03, 0.684])
export const eyeSpace = new T.Vector3(-0.63, 0.07, 0.67)

// A cub's eyes sit closer together and look further ahead, so both show from the side.
// Those of a chick stay almost where a bird has them. `t` is how much of a hatchling is left.
// A broad snout leaves less room below them, so they sit higher and further out.
// Those of a gryphon chick look past its forehead on both sides.
export function cubEye(face: number, t: number, broad = false, chick = false) {
  const near = chick && face === 1
  const much = near ? t : t * [1.2, 0.45, 1, 0.7][face]
  return {
    at: eyeSpace.clone().lerp(near ? new T.Vector3(-0.81, 0.07, 0.585) : broad ? new T.Vector3(-0.81, 0.11, 0.605) : new T.Vector3(-0.745, 0.07, 0.56), much),
    axis: unit(gazeAxis.map((v, i) => v + ([-0.845, 0.03, 0.534][i] - v) * much) as V),
  }
}

export const cubLens = (d: DNA) => 0.295 * eyeWidth(d)
// Radius of the lens in the units of the head. Hatchlings have eyes of one size,
// whichever face they wear.
export const lensSize = (kit: Kit, eye: Head['eye'], hs: number) => {
  const R = (eye.r * kit.hk * kit.eyes) / hs
  return R + (cubLens(kit.d) - R) * kit.cub
}

// Glossy eyes under lids that can blink and narrow. The lens has its own
// shader and gaze channel.
export function gazers(
  head: T.Group,
  eye: Head['eye'],
  kit: Kit,
  materials: Materials,
  finish: Skin,
  seat: T.Vector3,
  hs: number,
  skin: (p: V) => Rgb,
  grain: number, // strength of the fine scales on the lids
  silk: [number, number], // see `silken`
) {
  const center = kit.h(...eye.at)
  const R = lensSize(kit, eye, hs)
  const O: V = [(center[0] - seat.x) / hs, (center[1] - seat.y) / hs, center[2] / hs]
  const broad = kit.d.face === 0 && !!kit.plan.cub?.perched && kit.cub > 0
  const lead = kit.d.face === 0 ? lingering(kit) : 0
  const { at: moved, axis: N } = cubEye(kit.d.face, kit.cub, broad, !!kit.plan.cub?.plumes)
  // A cub's round skull stands further out around them.
  for (let i = 0; i < 3; i++) O[i] += moved.getComponent(i) - eyeSpace.getComponent(i) - (broad ? 0 : 0.04) * kit.cub * N[i]
  const pigment = new T.Color(...kit.eye).multiplyScalar(eye.glow + (1 - eye.glow) * kit.youth)
  // Cubs look out of round, wide-open eyes with large pupils.
  const ripe = (eye.age ?? 1) * kit.age,
    // The outer corners droop a little until the brow hardens.
    // Chicks look keen, everyone else wide-eyed.
    // The feathered chick is the gentlest of them.
    chick = kit.plan.cub?.plumes ? kit.cub : 0,
    tilt = eye.tilt * kit.age + (kit.d.face === 1 && kit.plan.soft ? 0.16 - 0.34 * chick : kit.plan.fins ? -0.24 + 0.14 * kit.cub : -0.24) * kit.youth - 0.14 * lead,
    // and a hatchling's upper lids hang a little, softest under down.
    drowsy = kit.plan.down || kit.plan.soft ? 0.74 + 0.1 * chick : broad ? 0.77 : kit.plan.fins ? 0.86 : 0.76,
    open = eye.open.map((x, i) => x + ([0.94 + (drowsy - 0.94) * kit.cub, 0.95 - 0.07 * kit.cub][i] - x) * kit.youth)
  // The eyes of a small swimmer are only lined with a deeper blue, and show some white.
  const wet = kit.plan.fins && kit.cub === 1 && kit.d.face === 0
  const cols = 14,
    rows = 12
  const pos: number[] = [],
    uv: number[] = [],
    look: number[] = [],
    col: number[] = [],
    idx: number[] = []
  const H: V = kit.cub ? unit([N[2], 0, -N[0]]) : unit([0.684, 0, 0.729]),
    U = cross(H, N).map((x) => -x) as V
  const up: V = U[1] < 0 ? (U.map((x) => -x) as V) : U
  // A ball half out of its socket looks startled. Big eyes show a shallow dome
  // and leave the rest of the ball inside the head.
  const dome = (1 - 0.5 * step(kit.youth, 0, 0.24)) * (1 - 0.14 * kit.cub)
  // Where `bell` is above one the dome has a foot, so a shut lid runs out into the cheek.
  const surface = (s: number, a: number, b: number, r: number, flat = dome, bell = 1): V => {
    const ca = Math.cos(a),
      rise = ca * Math.cos(b)
    const q = add(add(add([0, 0, 0], H, Math.sin(a) * r), N, (bell === 1 ? rise : Math.sign(rise) * Math.abs(rise) ** bell) * r * flat), up, ca * Math.sin(b) * r)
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
        look.push(0, 0, wet ? -1 : ripe)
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

  // Soft lids are finer, so down can streak them and a blink can curve.
  const soft = step(kit.youth, 0, 0.3)
  const C = soft ? 44 : 16,
    B = soft ? 9 : 6
  const lids = new T.BufferGeometry()
  const lp = new T.Float32BufferAttribute(new Float32Array(4 * (C + 1) * (B + 1) * 3), 3)
  const lu: number[] = [],
    li: number[] = []
  // These tones are asked of the skin, which is slow, so the worker finds them.
  const tones = worked(() => {
    const lc: number[] = []
    const calm = (() => {
      const p = surface(1, 0, 1.2, R * 1.3)
      return skin([p[0] * hs + seat.x, p[1] * hs + seat.y, p[2] * hs])
    })()
    for (let q = 0; q < 4; q++)
      for (let i = 0; i <= C; i++) {
        // A dark, wet rim opens into the color of the skin it folds out of.
        const o = surface(q < 2 ? -1 : 1, ((i / C) * 2 - 1) * 1.2, q % 2 ? -1.2 : 1.2, R * (1.2 + 0.7 * soft))
        let around = skin([o[0] * hs + seat.x, o[1] * hs + seat.y, o[2] * hs])
        if (soft) {
          // Between the dark rim of the eye and the open cheek.
          const p = surface(q < 2 ? -1 : 1, ((i / C) * 2 - 1) * 1.2, q % 2 ? -1.2 : 1.2, R * 1.2)
          around = mixC(around, skin([p[0] * hs + seat.x, p[1] * hs + seat.y, p[2] * hs]), 0.45)
        }
        // A lower lid that lies on the border of two tones takes the one below the eye,
        // or on a pale cheek the one above.
        if (q % 2 && kit.cub) {
          const p = surface(q < 2 ? -1 : 1, 0, kit.plan.fins || chick ? 1.2 : -1.2, R * 1.35)
          around = mixC(around, skin([p[0] * hs + seat.x, p[1] * hs + seat.y, p[2] * hs]), 0.8 * kit.cub)
        }
        // Shut, a lid is a plain stretch of skin.
        if (broad || lead) around = mixC(around, calm, 0.85 * Math.min(1, 2 * kit.cub + lead))
        const fold = mixC(mixC(kit.palette.warm, around, 0.5), around, kit.youth)
        // Where a lid sinks into the face of a cub it has the tone of that very spot.
        const seam = kit.cub && soft ? [7, 8, 9].map((j) => {
          const p = surface(q < 2 ? -1 : 1, ((i / C) * 2 - 1) * 1.45, (q % 2 ? -1 : 1) * [1.25, 1.5, 1.75][j - 7], R * 1.115)
          return skin([p[0] * hs + seat.x, p[1] * hs + seat.y, p[2] * hs])
        }) : undefined
        for (let j = 0; j <= B; j++) {
          const y = kit.youth
          // Down streaks the lids, smooth skin does not. Past the corners the rim is gone.
          const past = (broad ? Math.min(1, 2 * kit.cub) : kit.cub) * step(Math.abs((i / C) * 2 - 1) * 1.45, 1.02, 1.2)
          const lash = 1 + (broad ? 0 : kit.plan.fins ? 0.22 * (1 - kit.cub) : kit.plan.pelt ? 0.22 - 0.2 * Math.min(1, 2 * kit.cub) : 0.22 - 0.16 * chick) * soft * Math.sin(i * 12.9898 + j * 2.4 + q) * Math.sin(i * 4.1)
          const rim = soft
            ? dim(fold, (kit.plan.pelt ? 1 + (j > 2 ? 0.12 : -0.3) * kit.cub : 1 - (kit.plan.soft || kit.plan.down ? 0.18 : 0) * kit.cub) * ((broad && wet) || lead > 0.5 ? [0.07, 0.09, 0.22, 0.7, 0.9, 0.96, 0.98, 0.98, 0.97, 0.96] : wet ? [0.16, 0.18, 0.46, 0.82, 0.92, 0.96, 0.97, 0.96, 0.94, 0.92] : [0.05, 0.07, 0.16, 0.62, 0.76, 0.8, 0.8, 0.8, 0.78, 0.74])[j] * (j > 2 ? lash * (1 + 0.3 * chick) : 1))
            : dim(fold, [0.12 - 0.07 * y, 0.3 - 0.18 * y, 0.55 - 0.2 * y, 0.68, 0.8, 0.88, 0.9][j])
          const tone = past && j < 5 ? mixC(rim, dim(fold, 0.76), past) : rim
          lc.push(...(seam && j > 6 ? mixC(tone, seam[Math.min(2, j - 7)], kit.cub * [0.5, 0.85, 1][Math.min(2, j - 7)]) : tone))
        }
      }
    return new Float32Array(lc)
  })!
  for (let q = 0; q < 4; q++)
    for (let i = 0; i <= C; i++)
      for (let j = 0; j <= B; j++) {
        lu.push(silk[0] + 0.8 * grain * (1 - 0.8 * kit.cub) * step(j, 1, 4), silk[1])
        const at = q * (C + 1) * (B + 1) + i * (B + 1) + j
        if (i && j) {
          const flip = q === 0 || q === 3
          const quad = [at - B - 2, at - B - 1, at, at - B - 2, at, at - 1]
          li.push(...(flip ? quad : [quad[0], quad[2], quad[1], quad[3], quad[5], quad[4]]))
        }
      }
  lids.setAttribute('position', lp)
  lids.setAttribute('color', new T.BufferAttribute(tones, 3))
  lids.setAttribute('uv', new T.Float32BufferAttribute(lu, 2))
  lids.setIndex(li)
  const lid = new T.Mesh(lids, materials[finish])
  lid.name = 'Eyelids'
  lid.castShadow = lid.receiveShadow = true
  head.add(lid)
  // Each individual carries one brow a little higher, even at rest.
  const key = Math.imul(kit.d.seed + 9739, 2654435761)
  const rng = random(key ^ (key >>> 16))
  const poise = (rng() < 0.5 ? -1 : 1) * (0.08 + 0.12 * rng()) * kit.age
  let last = ''
  return (mood: ReturnType<ReturnType<typeof expression>>) => {
    const { x, y, wink, squint, raise } = mood
    const asym = mood.asym + poise * (1 - 0.38 * mood.closed)
    const half = aim.count / 2
    for (let i = 0; i < aim.count; i++) aim.setXY(i, -0.06 + (i < half ? -x : x), y - 0.02)
    aim.needsUpdate = true
    const key = [mood.closed, wink, squint, raise, asym].join()
    if (key === last) return
    last = key
    // A shut eye sinks back into the cheek instead of bulging through it.
    const shut = (s: number) => (s > 0 ? Math.max(mood.closed, wink) : mood.closed)
    const flat = (s: number) => dome * (1 - 0.3 * shut(s) * soft)
    const bell = (s: number) => (broad || lead ? 1 + 0.5 * shut(s) : 1)
    if (soft) {
      const ball = lens.attributes.position as T.BufferAttribute
      let at = 0
      for (const s of [-1, 1])
        for (let i = 0; i <= cols; i++)
          for (let j = 0; j <= rows; j++)
            ball.setXYZ(at++, ...surface(s, ((i / cols) * 2 - 1) * 1.35, ((j / rows) * 2 - 1) * 1.35, R, flat(s), bell(s)))
      ball.needsUpdate = true
    }
    for (let q = 0; q < 4; q++) {
      const s = q < 2 ? -1 : 1,
        upper = q % 2 === 0,
        closed = shut(s),
        joy = broad ? closed * step(raise, 0.04, 0.16) : 0
      const mood = upper ? raise * 0.5 + s * asym * 0.4 - squint * 0.8 : -squint * 0.5
      const rest = open[upper ? 0 : 1] * (1 + mood)
      const edge = upper ? rest + (-0.12 - rest) * closed : -rest + (rest - 0.14) * closed
      for (let i = 0; i <= C; i++)
        for (let j = 0; j <= B; j++) {
          const a = ((i / C) * 2 - 1) * 1.45
          const slant = tilt * Math.sin(a) * (upper ? 1 : 0.35)
          const start = edge + slant * (upper ? 1 - closed * 0.6 : 1)
          const end = upper ? 1.75 : -1.75
          const f = (j / B) ** 1.5
          let b = start + (end - start) * f
          if (soft) {
            // The dark rim keeps its width, and the lids meet in a low curve.
            // Joy pushes them up into an arch, which sleep never does.
            const low = (-0.24 + 0.12 * a * a - (kit.plan.pelt ? kit.cub * (0.2 - 0.12 * a * a) : 0)) * (1 - joy) + (0.1 - 0.34 * a * a) * joy + (upper ? -0.03 : 0.03)
            // They also meet at the corners.
            const from = low + (edge + slant - low) * (1 - closed) * (1 - kit.cub * (1 - Math.sqrt(Math.max(0, 1 - (Math.abs(a) / 1.3) ** 4))))
            const rim = (upper ? 1 : -1) * (0.16 - (broad ? 0.065 : 0.095) * kit.cub)
            b = j < 3 ? from + (rim * j) / 2 : from + rim + (end - from - rim) * ((j - 2) / (B - 2)) ** 1.2
          }
          const r = R * (1.045 - 0.01 * kit.cub + (0.07 - 0.03 * kit.cub - 0.035 * lead) * Math.sin(Math.min(1, j / 2) * 1.57))
          lp.setXYZ(q * (C + 1) * (B + 1) + i * (B + 1) + j, ...surface(s, a, b, r, flat(s), bell(s)))
        }
    }
    lp.needsUpdate = true
    lids.computeVertexNormals()
  }
}
