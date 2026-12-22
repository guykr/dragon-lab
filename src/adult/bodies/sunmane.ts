import type { Field } from '../../field.ts'
import type { V } from '../../mesh.ts'
import { dim, mixC, step, type Hide, type Rgb } from '../../plating.ts'
import { claws, forejoints, hindjoints, foreleg, hindleg, muscle, tailMass, type Foreleg, type Hindleg } from '../limbs.ts'
import { mane } from '../mane.ts'
import { PART, type Body, type Kit, type Plan } from '../types.ts'

// Sunmane: a lion's frame in short velvet fur, with a mane that opens around
// the head like a corona.
const fore: Foreleg = {
  blade: [716, 556, 46],
  shoulder: [702, 610, 76],
  elbow: [724, 682, 84],
  wrist: [686, 758, 87],
  ball: [662, 788, 88],
  bulk: 1,
  paw: { size: 1.12, reach: 0.82 },
}
const hind: Hindleg = {
  hip: [876, 606, 38],
  thigh: [858, 662, 58],
  knee: [840, 696, 68],
  hock: [902, 738, 74],
  ankle: [886, 781, 78],
  ball: [858, 790, 80],
  bulk: 1.06,
  paw: { size: 0.95, reach: 0.82 },
}
function build(kit: Kit): Body {
  const { at, near, j, palette: P, youth } = kit
  const tail: [number, number, number, number][] = [
    [908, 604, 0, 24],
    [968, 640, 0, 17],
    [1022, 700, 16, 13.5],
    [1080, 730, 50, 12],
    [1134, 704, 92, 10],
    [1158, 650, 122, 7.5],
  ]
  function field(f: Field) {
    const trunk = { part: PART.body, blend: 0.2, scale: 0.075 }
    f.chain([j(592, 494, 0, 31), j(634, 514, 0, 42), j(682, 562, 0, 54)], { part: PART.neck, blend: 0.16, scale: 0.08 })
    f.chain([j(700, 606, 0, 62), j(780, 610, 0, 53), j(866, 604, 0, 46)], { ...trunk, squash: [[0, 0, 1], 1.06] })
    f.ball(j(668, 610, 0, 48), { ...trunk, flow: [0.4, -0.9, 0] })
    f.ball(j(716, 564, 0, 42), { ...trunk, squash: [[0, 0, 1], 1.2] })
    tailMass(f, kit, tail, [0.07, 0.065, 0.06, 0.06, 0.06], 0.08)
    for (const s of [1, -1]) {
      foreleg(f, kit, s, fore)
      hindleg(f, kit, s, hind)
    }
  }
  const tone = muscle(kit)
  const fire = kit.d.element === 1
  // Dark at the root, through the body color, to a pale burning tip.
  const lock =
    (heat: number) =>
    (t: number, x: number, k: number): Rgb => {
      const mid = mixC(P.skin, P.web, 0.35 + 0.5 * k)
      const tip = mixC(P.tip, P.glow, fire ? 0.45 + 0.3 * k : 0.2)
      return dim(mixC(mixC(dim(P.deep, 0.9), mid, step(t, 0, 0.4)), tip, step(t, 0.35, 1) * heat), 0.94 + 0.12 * x)
    }
  return {
    field,
    coat: {
      size: (p, n, s) => (s.part === PART.paw || (s.part === PART.limb && p[1] < 0.62) ? 0 : Math.max(0.066, s.scale)),
      paint(p, n, s, q, open) {
        const { top, lit } = tone(p, n, open, 0.7 * step(n[1], 0.3, 1))
        const skin = mixC(mixC(top, P.warm, 0.3 * lit), P.belly, 0.5 * step(-n[1], 0.2, 0.9))
        return { top: skin, groove: mixC(P.deep, skin, 0.5), edge: mixC(skin, P.tip, 0.25) }
      },
    },
    plate: { thick: 0.1, stretch: () => 1.2, keel: 0, lift: 0.5, shape: () => 'fur', length: 2.1 },
    tail: tail.map(([x, y, z]) => at(x, y, z)),
    limbs: [['fore', forejoints(fore)], ['hind', hindjoints(hind)]],
    tip: 0.13,
    ornaments(out: Hide, f: Field) {
      // A cub's round head hides the neck, so its corona starts on the head itself.
      const neck: V[] = [near(10 - 30 * youth, -6 * youth), at(632, 512), at(664, 544), at(700, 596)]
      // Three depths of mane, the longest at the front.
      mane(out, f, kit, { path: neck, kind: 'fur', from: 0.5, to: 1, count: 210, spread: 2.9, length: () => 0.95, width: 0.085, lift: 0.45, curl: [0.12, -0.2, 0], up: [0.4, 1, 0], color: lock(0.55) })
      mane(out, f, kit, { path: neck, kind: 'fur', from: 0.16, to: 0.62, count: 240, spread: 3.1, length: () => 0.98, width: 0.085 + 0.05 * youth, young: 0.9, lift: 1.05, curl: [0.16, -0.16, 0], up: [0.4, 1, 0], color: lock(0.8) })
      mane(out, f, kit, { path: neck, kind: 'fur', from: 0.02, to: 0.2, count: 150, spread: 2.75, length: () => 0.72, width: 0.09 + 0.07 * youth, young: 1.25, lift: 1.9, curl: [0.24, -0.08, 0], up: [0.4, 1, 0], color: lock(1) })
      // A thinner crest runs down the spine.
      mane(out, f, kit, {
        path: [at(716, 566), at(790, 566), at(866, 566), at(912, 600)],
        kind: 'fur',
        count: 80,
        spread: 0.4,
        length: (t) => 0.46 - 0.2 * t,
        width: 0.11,
        lift: 0.6,
        color: lock(0.8),
      })
      for (const s of [1, -1]) {
        // Feathering behind the elbow and hock.
        mane(out, f, kit, { path: [at(730, 672, 86 * s), at(700, 744, 88 * s)], kind: 'fur', up: [1, 0.2, 0], count: 26, spread: 0.7, length: (t) => 0.42 - 0.2 * t, width: 0.11, lift: 0.8, color: lock(0.8) })
        mane(out, f, kit, { path: [at(896, 722, 74 * s), at(888, 768, 77 * s)], kind: 'fur', up: [1, 0.2, 0], count: 16, spread: 0.7, length: () => 0.3, width: 0.12, lift: 0.8, color: lock(0.8) })
        claws(out, kit, s, fore.ball, fore.paw, 0.85)
        claws(out, kit, s, hind.ball, hind.paw, 0.85)
      }
    },
    still: { yaw: 0.12, pitch: 0.02, roll: 0 },
  }
}
export const sunmane: Plan = {
  k: 0.01,
  x0: 800,
  ground: 805,
  nape: [586, 490],
  chest: [698, 594],
  girth: 0.31,
  head: 1.06,
  hue: 22,
  span: 95,
  horns: 74,
  soft: true,
  cub: { ruff: 1 },
  tones: {
    1: { skin: 'b0692a', deep: '5a2a12', warm: 'd6974a', belly: 'e9cb94', shade: '8a5a30', tip: 'f6c463', web: 'c4501a', bone: '7a3c1a', claw: '3f2f26', eye: 'ffb21f' },
  },
  wing: { at: [738, 556, 42], size: 1 },
  build,
}
