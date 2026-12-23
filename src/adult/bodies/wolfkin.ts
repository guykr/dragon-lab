import type { Field } from '../../field.ts'
import type { V } from '../../mesh.ts'
import { dim, mixC, mixV, step, type Hide, type Rgb } from '../../plating.ts'
import { wolf } from '../heads/wolf.ts'
import { foxwolf, gryphwolf, guardian } from '../heads/wolves.ts'
import { mane } from '../mane.ts'
import { lock } from '../pelt.ts'
import { claws, forejoints, hindjoints, foreleg, growing, hindleg, muscle, type Foreleg, type Hindleg } from '../limbs.ts'
import { hex } from '../tones.ts'
import { PART, type Body, type Kit, type Pelt, type Plan } from '../types.ts'

// Wolfkin, grown: a heavy-shouldered quadruped, low and powerful.
// Landmarks come from docs/references/adult-ember-turnaround.png.
const grownFore: Foreleg = {
  blade: [716, 566, 44],
  shoulder: [698, 616, 76],
  elbow: [716, 690, 87],
  wrist: [668, 762, 91],
  ball: [642, 788, 92],
  bulk: 1,
  paw: { size: 1 },
}
const grownHind: Hindleg = {
  hip: [838, 640, 38],
  thigh: [822, 690, 58],
  knee: [812, 712, 66],
  hock: [864, 742, 74],
  ankle: [850, 782, 78],
  ball: [822, 792, 80],
  bulk: 1,
  paw: { size: 0.78 },
}

// A pup stands straight up on short, stout legs under a round barrel of a body.
const pupFore: Foreleg = {
  blade: [709, 563, 31],
  shoulder: [698, 620, 48],
  elbow: [706, 692, 58],
  wrist: [704, 752, 62],
  ball: [692, 780, 63],
  bulk: 1.28,
  paw: { size: 1.12, reach: 0.72, splay: 0.86 },
}
const pupHind: Hindleg = {
  hip: [880, 634, 31],
  thigh: [872, 678, 47],
  knee: [856, 714, 57],
  hock: [890, 742, 60],
  ankle: [886, 762, 60],
  ball: [868, 780, 61],
  bulk: 1.24,
  paw: { size: 1, reach: 0.72, splay: 0.86 },
}
// The chest, shoulders and tail keep the fur it hatched in. The rest grows scales.
// Borrowed faces keep it on the cheeks, the wolf's head everywhere.
const pelt: Pelt = {
  face: 0.36,
  grown: (x, y, s) =>
    s.part === PART.tail ? (x - 885) / 40 : s.part === PART.limb ? Math.min((752 - x) / 50, (640 - y) / 40) : (752 - x) / 60,
}
function build(kit: Kit): Body {
  const { at, near, j, d, age, youth, cub, palette: P, spike, spikes, wool } = kit
  const fire = d.element === 1
  const fore = growing(grownFore, pupFore, cub),
    hind = growing(grownHind, pupHind, cub)
  // Landmarks of the pup, in body pixels like its elders'.
  const J = (own: number[], young: number[]) => j(...(own.map((v, i) => v + (young[i] - v) * cub) as [number, number, number, number]))
  const Q = (own: V, young: V) => at(...mixV(own, young, cub))
  const hot = (heat: number): Rgb => {
    const glow = fire ? ([1, 0.24, 0.035] as Rgb) : P.glow
    return [glow[0] * (1 + heat), glow[1] * (1 + heat), glow[2] * (1 + heat)]
  }
  // Thick at the root, sweeping aside along the ground. A pup carries it up behind.
  const lying: [number, number, number][] = [[875, 660, 0], [935, 706, -12], [985, 750, -38], [1030, 777, -76], [1068, 790, -122], [1098, 796, -176]]
  const held: [number, number, number][] = [[930, 640, 0], [1004, 686, 4], [1064, 690, 10], [1108, 650, 16], [1112, 592, 22], [1078, 552, 26]]
  const raised = Math.max(0, 2 * cub - 1) // what only the hatchling has
  const line = lying.map((p, i) => mixV(p, held[i], cub) as [number, number, number])
  function field(f: Field) {
    const neck = { part: PART.neck, blend: 0.16, scale: 0.092 }
    const trunk = { part: PART.body, scale: 0.055 }
    // Ribcage, withers and loin. Wider than deep at the shoulders.
    f.chain([J([692, 628, 0, 59], [704, 612, 0, 52]), J([752, 640, 0, 52], [775, 612, 0, 50]), J([818, 642, 0, 44], [850, 614, 0, 49])], {
      ...trunk,
      blend: 0.2,
      squash: [[0, 0, 1], 1.12 - 0.1 * cub],
      flow: [1, -0.12, 0],
    })
    f.ball(J([708, 584, 0, 42], [716, 560, 0, 42]), { ...trunk, blend: 0.22, squash: [[0, 0, 1], 1.25 - 0.2 * cub], flow: [1, 0, 0] })
    f.chain([J([588, 526, 0, 31], [672, 440, 0, 34]), J([634, 537, 0, 40], [688, 500, 0, 41]), J([680, 588, 0, 52], [700, 564, 0, 49])], { ...neck, squash: [[0, 0, 1], 0.94] })
    f.ball(J([655, 640, 0, 42], [682, 620, 0, 44]), { ...trunk, blend: 0.2, squash: [[0, 0, 1], 1.15], flow: [0.6, -0.8, 0] })
    f.chain([J([815, 640, 0, 45], [850, 624, 0, 49]), J([882, 662, 0, 35], [900, 632, 0, 42])], { ...trunk, part: PART.body, blend: 0.18 })
    const tail = line.map((p, i) => j(...p, [35, 27, 19, 13, 8, 1.5][i] + ([38, 29, 25, 22, 18, 9][i] - [35, 27, 19, 13, 8, 1.5][i]) * cub))
    tail.slice(1).forEach((p, i) =>
      f.cone(tail[i], p, { part: PART.tail, blend: 0.1, scale: [0.12, 0.115, 0.09, 0.06, 0.05][i] }),
    )
    for (const s of [1, -1]) {
      // Neck strap and breast muscle.
      f.cone(J([612, 545, 20 * s, 18], [680, 500, 16 * s, 24]), J([676, 606, 46 * s, 26], [694, 590, 30 * s, 28]), { ...neck, blend: 0.1 })
      f.cone(J([655, 628, 34 * s, 30], [682, 616, 20 * s, 32]), J([692, 668, 54 * s, 24], [694, 656, 32 * s, 26]), { ...trunk, blend: 0.1, flow: [0.7, -0.6, 0] })
      foreleg(f, kit, s, fore)
      hindleg(f, kit, s, hind)
    }
  }
  const tone = muscle(kit)
  const coat: Body['coat'] = {
    // Plates grow on the neck, shoulder, forearm and thigh. The rest is hide.
    size: (p, n, s) => {
      const fur = wool(p, s)
      return fur > 0 ? Math.min(0.086, Math.max(0.062, s.scale)) : s.scale < 0.066 ? 0 : s.scale
    },
    paint(p, n, s, q, open) {
      let { top, v } = tone(p, n, open, step(n[1], 0.15, 0.95))
      let groove = s.part === PART.limb ? mixC(P.deep, top, 0.3) : dim(P.deep, 0.6)
      if (s.scale > 0.105) {
        // Charred plates split over molten skin on the shoulder.
        const char = step(s.scale, 0.105, 0.135) * age
        top = mixC(top, dim(P.deep, 0.7), (0.35 + 0.5 * v) * char * (fire ? 1 : 0.3))
        if (fire) groove = mixC(groove, hot(0.25), char * step(0.5 + 0.5 * Math.sin(p[0] * 9 + 2 * Math.sin(p[1] * 7) + p[2] * 3), 0.3, 0.9))
      }
      const fur = Math.min(1, Math.max(0, wool(p, s) * 3 + 0.4))
      if (fur) {
        // A dark saddle over pale flanks, breast and breeches.
        const grown = mixC(mixC(P.skin, P.deep, 0.72 * step(n[1], 0, 0.75)), P.belly, 0.62 * step(-n[1] - 0.6 * n[0], -0.1, 0.8))
        const coat = mixC(top, grown, 0.85 * age)
        top = mixC(top, coat, fur)
        groove = mixC(groove, mixC(P.deep, coat, 0.4), fur)
      }
      return { top, groove, edge: mixC(top, P.tip, 0.34 + 0.12 * fur) }
    },
  }
  const dark = dim(mixC(P.deep, P.skin, 0.35), 1 - 0.3 * raised),
    pale = mixC(P.warm, P.tip, 0.6)
  const tail: V[] = line.map((p, i) => (i ? at(...p) : Q([860, 655, 0], [905, 634, 0])))
  function fur(out: Hide, f: Field) {
    // Cubs are a ball of fluff.
    if (cub)
      mane(out, f, kit, { path: [Q([640, 610, 0], [684, 540, 0]), Q([720, 625, 0], [712, 606, 0]), Q([800, 640, 0], [790, 624, 0]), Q([890, 662, 0], [905, 632, 0])], kind: 'fur', count: 620 + 2080 * raised, rows: raised ? 5 : 7, spread: 2.1 + 1 * raised, young: 1, length: () => 0.46 - 0.25 * raised, width: 0.17 - 0.045 * raised, lift: 0.42, curl: [0.05, -0.2, 0], color: lock(dim(mixC(P.deep, P.skin, 0.25), 1 - 0.3 * raised), mixC(P.skin, pale, 0.35)) })
    const ruff = {
      path: [cub ? mixV(near(12, 2), at(676, 460), cub) : near(12, 2), Q([632, 540, 0], [684, 500, 0]), Q([672, 578, 0], [698, 556, 0]), Q([716, 616, 0], [722, 612, 0])],
      up: [0.4, 1, 0] as V,
      kind: 'fur' as const,
      width: 0.1,
      drape: 0.5,
    }
    // Long over the shoulders, and standing out behind the jaw.
    // Down over the haunches, to the hock.
    if (raised)
      for (const s of [1, -1])
        mane(out, f, kit, { path: [at(884, 604, 26 * s), at(880, 654, 42 * s), at(872, 700, 50 * s), at(884, 738, 58 * s)], kind: 'fur', count: 380 * raised, rows: 5, spread: 2.6, young: 1, length: () => 0.23, width: 0.14, lift: 0.36, curl: [0.05, -0.2, 0], color: lock(dim(mixC(P.deep, P.skin, 0.25), 0.7), mixC(P.skin, pale, 0.35)) })
    mane(out, f, kit, { ...ruff, from: 0.42, to: 1, count: 190, spread: 2.9, length: () => 0.62 - 0.26 * raised, lift: 0.34, curl: [0.08, -0.2, 0], color: lock(dark, mixC(P.skin, pale, 0.55)) })
    mane(out, f, kit, { ...ruff, from: 0.08, to: 0.55, count: 230, spread: 3.1, length: () => 0.6, lift: 0.7, curl: [0.12, -0.18, 0], color: lock(dark, pale) })
    // Hackles.
    mane(out, f, kit, { path: [Q([690, 590, 0], [720, 600, 0]), Q([760, 606, 0], [780, 620, 0]), Q([830, 620, 0], [850, 624, 0]), Q([890, 652, 0], [905, 632, 0])], kind: 'fur', count: 50, to: 0.4, spread: 0.5, length: (t) => 0.44 - 0.1 * t, width: 0.12, lift: 0.5, color: lock(P.deep, P.skin) })
    // A brush of a tail, fullest past the middle. An inherited tip shows beyond it.
    mane(out, f, kit, {
      path: tail,
      kind: 'fur',
      from: 0.12,
      to: d.tail === 0 ? 1 : 0.84,
      count: 300,
      spread: Math.PI,
      length: (t) => 0.28 + 0.42 * Math.sin(Math.PI * t ** 1.3) + 0.4 * raised * t,
      width: 0.1,
      lift: 0.42,
      curl: [0, -0.06, 0],
      color: lock(dark, mixC(P.skin, pale, 0.7)),
    })
  }
  function ornaments(out: Hide, f: Field) {
    fur(out, f)
    for (const s of [1, -1]) {
      for (let i = 0; i < 3; i++)
        spike(out, f, at(872 - 4 * i, 728 + 13 * i, 76 * s), [1, 0.35, 0.1 * s], 0.15 * spikes, 0.045)
      // Feathering down the back of the foreleg.
      mane(out, f, kit, { path: [Q([734, 676, 86 * s], [712, 690, 52 * s]), Q([696, 742, 90 * s], [706, 744, 52 * s])], kind: 'fur', up: [1, 0.2, 0], count: 30, spread: 0.8, length: (t) => 0.42 - 0.18 * t, width: 0.11, lift: 0.6, color: lock(dark, pale) })
      claws(out, kit, s, fore.ball, fore.paw)
      claws(out, kit, s, hind.ball, hind.paw)
    }
  }
  return {
    field,
    coat,
    plate: {
      thick: 0.22,
      // Broad bands wrap the neck, long shields follow the limbs.
      stretch: (s) => (s.part === PART.neck ? 0.66 : s.part === PART.tail ? 0.6 : 1.15),
      keel: 0.2,
      lift: 0.6,
    },
    belly: {
      path: [
        Q([720, 640, 0], [715, 626, 0]),
        Q([790, 645, 0], [785, 626, 0]),
        Q([850, 655, 0], [860, 628, 0]),
        Q([905, 685, 0], [920, 650, 0]),
      ],
      down: [
        [-0.1, -1, 0],
        [0, -1, 0],
        [0.05, -1, 0],
        [-0.4, -0.9, 0],
      ],
      wide: [0.78, 0.74, 0.8, 0.9],
      bands: 12,
      chevron: 2.6,
      lift: 0.66,
    },
    // Blades break through where the fur ends.
    spine: {
      path: [Q([752, 610, 0], [760, 616, 0]), Q([800, 630, 0], [815, 624, 0]), Q([835, 636, 0], [850, 624, 0]), Q([885, 658, 0], [890, 630, 0]), Q([905, 670, 0], [920, 640, 0])],
      count: 5,
      size: (t) => ({ width: 0.31 + 0.12 * t, length: 0.29 - 0.03 * t, height: 0.05 }),
      blade: (t) => {
        const r = (0.55 + 0.45 * step(t, 0, 0.6)) * spikes
        return { length: 0.42 * r, height: 0.31 * r, width: 0.12 * r }
      },
      flanks: [],
    },
    tail,
    limbs: [['fore', forejoints(fore)], ['hind', hindjoints(hind)]],
    tip: 0.08,
    bareTail: [0],
    ornaments,
    still: { yaw: 0.14, pitch: 0.02 + 0.05 * youth, roll: 0 },
  }
}

export const wolfkin: Plan = {
  down: true,
  pelt,
  heads: { 0: foxwolf, 1: gryphwolf, 2: wolf, 3: guardian },
  k: 0.01,
  x0: 760,
  ground: 805,
  nape: [588, 530],
  chest: [700, 618],
  girth: 0.31,
  hue: 6,
  span: 84,
  horns: 113,
  tones: {
    1: {
      skin: '783425',
      deep: '35180f',
      warm: 'b45530',
      belly: 'b08a5c',
      shade: '4a3222',
      horn: '8b7a62',
      tip: 'c98658',
      claw: '40372f',
      web: '953c1c',
      bone: '6a3022',
      glow: 'ff7a1c',
    },
    // Ashling's gray coat and amber eyes stay with him.
    2: {
      skin: '6b6a70',
      deep: '2b2b33',
      warm: '9a9797',
      belly: 'cfc6ba',
      shade: '6f675f',
      horn: '4a4a52',
      tip: 'd9d6d2',
      claw: '2e2e33',
      web: '77717a',
      bone: '4d4b55',
      eye: 'ff9d1e',
    },
  },
  wing: { at: [742, 572, 44], size: 1 },
  cub: { head: 1, seat: [-0.14, -1.06], wing: [806, 536, 26] },
  build,
}
