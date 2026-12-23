import type { Field } from '../../field.ts'
import type { V } from '../../mesh.ts'
import { add, cross, dim, mixC, step, unit, vane, type Hide, type Rgb } from '../../plating.ts'
import { claws, forejoints, hindjoints, foreleg, hindleg, muscle, tailMass, type Foreleg, type Hindleg } from '../limbs.ts'
import { mane } from '../mane.ts'
import { PART, type Body, type Kit, type Plan } from '../types.ts'

// Gryphon, grown: seated upright, deep-breasted and feathered to the elbow.
// Landmarks come from docs/references/adult-storm-turnaround.png.
const fore: Foreleg = {
  blade: [694, 620, 42],
  shoulder: [662, 676, 62],
  elbow: [690, 768, 66],
  wrist: [646, 868, 62],
  ball: [622, 902, 62],
  bulk: 1.08,
  plates: 0.09,
  guard: 0.06,
  paw: { size: 1.12, reach: 1.1 },
}
const seated: Hindleg = {
  hip: [848, 792, 44],
  thigh: [826, 808, 66],
  knee: [772, 806, 88],
  hock: [868, 884, 90],
  ankle: [834, 896, 98],
  ball: [778, 902, 104],
  bulk: 1.34,
  plates: 0.085,
  paw: { size: 1, reach: 1.1 },
}
// On its feet, for walking. A body sculpted sitting is one piece with the thighs
// it folds and the tail it wraps around them, and tears when they part. Only the
// hindquarters differ, so the head, breast, forelegs and wings stay where they are.
const standing: Hindleg = {
  hip: [886, 680, 46],
  thigh: [864, 740, 66],
  knee: [838, 788, 80],
  hock: [914, 842, 86],
  ankle: [895, 890, 92],
  ball: [860, 902, 96],
  bulk: 1.28,
  plates: 0.085,
  paw: { size: 1, reach: 1.1 },
}

function build(kit: Kit): Body {
  const { at, near, j, d, palette: P, rng, spikes, k, preview, up } = kit
  const hind = up ? standing : seated
  // The tail of a chick is short.
  type Knot = [x: number, y: number, z: number, r: number]
  const short = ([x, y, z, r]: Knot): Knot => (up ? [905 + (x - 905) * (1 - 0.55 * kit.cub), 698 + (y - 698) * (1 - 0.4 * kit.cub), z, r] : [x, y, z, r])
  const tail = ((up ? [
    [905, 698, 0, 50],
    [972, 730, 0, 42],
    [1030, 782, 0, 35],
    [1092, 820, 6, 30],
    [1158, 816, 14, 25],
    [1214, 778, 20, 17],
    [1250, 728, 24, 8],
  ] : [
    [885, 800, 0, 50],
    [940, 846, 20, 42],
    [968, 886, 66, 35],
    [934, 896, 126, 30],
    [862, 896, 166, 25],
    [790, 895, 184, 17],
    [742, 891, 192, 8],
  ]) as Knot[]).map(short)
  function field(f: Field) {
    const plumed = { part: PART.neck, blend: 0.18, flow: [0.08, -1, 0] as V }
    const trunk = { part: PART.body, scale: 0.055, blend: 0.18 }
    const line = up ? [j(700, 706, 0, 70), j(785, 702, 0, 67), j(868, 698, 0, 62)] : [j(700, 706, 0, 70), j(775, 742, 0, 68), j(845, 784, 0, 62)]
    f.chain(line, { ...trunk, squash: [[0, 0, 1], 0.95] })
    f.cone(j(720, 660, 0, 48), up ? j(858, 678, 0, 48) : j(850, 752, 0, 48), { ...trunk, flow: up ? [1, -0.1, 0] : [1, -0.6, 0] })
    f.cone(up ? j(868, 698, 0, 58) : j(845, 784, 0, 58), up ? j(915, 702, 0, 48) : j(895, 806, 0, 48), trunk)
    // Neck swells into a long, keeled breast.
    f.chain([j(652, 462, 0, 37), j(652, 520, 0, 41), j(640, 576, 0, 52)], { ...plumed, scale: 0.105 })
    f.chain([j(640, 576, 0, 52), j(626, 640, 0, 66), j(640, 706, 0, 62)], { ...plumed, scale: 0.14 })
    f.cone(j(640, 706, 0, 58), j(676, 770, 0, 30), { ...plumed, scale: 0.13 })
    tailMass(f, kit, tail, [0.13, 0.135, 0.13, 0.12, 0.11, 0.09])
    for (const s of [1, -1]) {
      foreleg(f, kit, s, fore)
      hindleg(f, kit, s, hind)
    }
  }
  const tone = muscle(kit)
  const low = at(0, 826)[1]
  const coat: Body['coat'] = {
    // Fine feathers down to the elbow and hock, bare scutes below.
    size: (p, n, s) =>
      s.part === PART.paw || (s.part === PART.limb && p[1] < low) ? 0 : Math.max(0.082, s.scale),
    paint(p, n, s, q, open) {
      let { top, v } = tone(p, n, open, step(n[1], 0.4, 1))
      // The breast is paler, and every feather ends in light.
      if (s.part === PART.neck) top = mixC(top, P.warm, 0.35 * step(-n[0], -0.2, 0.8))
      // The bib it hatched with stays. Storm keeps the even violet of its sheet.
      if (s.part === PART.neck && d.element !== 3) top = mixC(top, mixC(P.belly, [1, 1, 1], 0.4), 0.85 * step(-n[0] - 0.3 * n[1], 0, 0.6))
      if (s.part === PART.wing) top = mixC(top, P.bone, 0.45)
      return { top: dim(top, 0.9 + 0.2 * v), groove: mixC(dim(P.deep, 0.8), top, 0.3), edge: mixC(top, P.tip, 0.42) }
    },
  }
  const tuft = (t: number, x: number): Rgb =>
    dim(mixC(mixC(P.deep, P.skin, 0.8), mixC(P.tip, P.glow, 0.3), step(t, 0.15, 1)), 0.94 + 0.12 * x)
  function ornaments(out: Hide, f: Field) {
    // A chick's plumage is loose and shaggy.
    if (kit.cub)
      mane(out, f, kit, { path: [at(630, 600), at(690, 690), at(785, up ? 700 : 742), at(890, up ? 704 : 790)], count: 680 * kit.cub, spread: 3.14, young: 1, length: () => 0.56, width: 0.2, lift: 0.36, curl: [0.04, -0.16, 0], color: (t, x, tone) => dim(mixC(mixC(P.deep, P.skin, 0.5), mixC(P.skin, P.tip, 0.15 + 0.45 * tone), step(t, 0.1, 1)), 0.94 + 0.12 * x) })
    if (kit.cub)
      mane(out, f, kit, { path: [near(8, 14), at(644, 560), at(640, 640), at(676, 740)], up: [-1, 0, 0], count: 230 * kit.cub, spread: 0.95, reach: 0.8, young: 1, length: (t) => 0.42 - 0.08 * t, width: 0.2, lift: 0.4, curl: [0, -0.14, 0], color: (t, x, tone) => dim(mixC(mixC(P.belly, P.skin, 0.45), mixC(P.belly, [1, 1, 1], 0.3 * tone), step(t, 0.05, 0.7)), 0.94 + 0.12 * x) })
    // A loose mane behind the neck, then barbed plumes down the back and tail.
    mane(out, f, kit, {
      path: [near(20, 0), at(664, 500), at(668, 550), at(690, 604)],
      up: [1, 0.25, 0],
      reach: up ? 0.75 : undefined,
      count: 76,
      spread: 1.15,
      length: (t) => 0.7 - 0.16 * t,
      width: 0.13,
      lift: 0.62,
      color: (t, x, tone) =>
        dim(mixC(mixC(P.deep, P.skin, 0.5), mixC(P.warm, P.glow, 0.3 + 0.35 * tone), step(t, 0.1, 1)), 0.94 + 0.12 * x),
      curl: [0.1, -0.12, 0],
    })
    mane(out, f, kit, {
      path: [...(up ? [at(730, 662), at(800, 654), at(870, 656)] : [at(730, 668), at(800, 726), at(870, 780)]), ...tail.slice(1, 6).map(([x, y, z]) => at(x, y, z))],
      count: 78,
      spread: 0.55,
      length: (t) => 0.42 + 0.14 * Math.sin(Math.PI * t),
      width: 0.17,
      lift: 0.34,
      curl: [0, 0.02, 0],
    })
    for (const s of [1, -1]) {
      claws(out, kit, s, fore.ball, fore.paw)
      claws(out, kit, s, hind.ball, hind.paw)
      // Feathered boots flare up from the back of the forearm.
      const n = preview ? 8 : 17
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1),
          side = (i % 3) - 1
        const p = f.settle(at(706 - 40 * t, 776 + 78 * t, (74 - 6 * t + 13 * side) * s))
        const normal = f.normal(...p)
        const L = (0.66 - 0.36 * t) * spikes * (0.85 + 0.3 * rng())
        const dir = unit([0.62, 0.66 - 0.3 * t, (0.24 + 0.2 * side) * s])
        vane(out, add(p, normal, -3 * k), dir, cross(normal, dir), L, L * 0.17, tuft, {
          seed: i % 16,
          rows: 8,
          point: 0.65,
          camber: 0.3,
          curl: [-0.08, 0.16, 0],
        })
      }
    }
  }
  return {
    field,
    coat,
    plate: {
      thick: 0.16,
      stretch: (s) => (s.part === PART.limb ? 1.15 : 1.3),
      keel: 0.1,
      lift: 0.6,
      shape: () => 'feather',
      length: 2.7,
    },
    tail: tail.map(([x, y, z]) => at(x, y, z)),
    limbs: [['fore', forejoints(fore)], ['hind', hindjoints(hind)]],
    tip: 0.15,
    ornaments,
    still: { yaw: 0.06, pitch: 0, roll: 0 },
  }
}

export const gryphon: Plan = {
  k: 0.0074,
  x0: 740,
  ground: 922,
  nape: [650, 466],
  chest: [648, 660],
  girth: 0.29,
  hue: 7,
  span: 103,
  horns: 103,
  soft: true,
  tones: {
    // Aurelia's gold stays with her line.
    1: {
      skin: 'b08a34',
      deep: '5f3c14',
      warm: 'e0b858',
      belly: 'e6c68c',
      shade: '7a4a26',
      horn: '8a6a3e',
      tip: 'f8e0a0',
      claw: '4a382c',
      web: 'cf9a38',
      bone: '8a5f24',
      glow: 'ffc04a',
      eye: 'ff8f1f',
    },
    3: {
      skin: '5e4092',
      deep: '25173f',
      warm: '8c68bc',
      belly: 'a88acb',
      shade: '3d2a5c',
      tip: 'bd98e8',
      horn: '80552a',
      claw: '4a2c20',
      web: '5f3f9c',
      bone: '4a3058',
    },
  },
  wing: { at: [690, 612, 50], size: 1 },
  build,
}
