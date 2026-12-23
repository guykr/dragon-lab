import type { Field } from '../../field.ts'
import type { V } from '../../mesh.ts'
import { dim, mixC, mixV, step, type Hide, type Rgb } from '../../plating.ts'
import { wolf } from '../heads/wolf.ts'
import { foxwolf, gryphwolf, guardian } from '../heads/wolves.ts'
import { mane } from '../mane.ts'
import { lock } from '../pelt.ts'
import { claws, forejoints, hindjoints, foreleg, hindleg, muscle, type Foreleg, type Hindleg } from '../limbs.ts'
import { hex } from '../tones.ts'
import { PART, type Body, type Kit, type Pelt, type Plan } from '../types.ts'

// Wolfkin, grown: a heavy-shouldered quadruped, low and powerful.
// Landmarks come from docs/references/adult-ember-turnaround.png.
const fore: Foreleg = {
  blade: [716, 566, 44],
  shoulder: [698, 616, 76],
  elbow: [716, 690, 87],
  wrist: [668, 762, 91],
  ball: [642, 788, 92],
  bulk: 1,
  paw: { size: 1 },
}
const hind: Hindleg = {
  hip: [838, 640, 38],
  thigh: [822, 690, 58],
  knee: [812, 712, 66],
  hock: [864, 742, 74],
  ankle: [850, 782, 78],
  ball: [822, 792, 80],
  bulk: 1,
  paw: { size: 0.78 },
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
  const hot = (heat: number): Rgb => {
    const glow = fire ? ([1, 0.24, 0.035] as Rgb) : P.glow
    return [glow[0] * (1 + heat), glow[1] * (1 + heat), glow[2] * (1 + heat)]
  }
  // Thick at the root, sweeping aside along the ground. A pup carries it up behind.
  const lying: [number, number, number][] = [[875, 660, 0], [935, 706, -12], [985, 750, -38], [1030, 777, -76], [1068, 790, -122], [1098, 796, -176]]
  const held: [number, number, number][] = [[875, 660, 0], [930, 664, 6], [980, 642, 14], [1014, 604, 22], [1030, 560, 28], [1028, 516, 32]]
  const line = lying.map((p, i) => mixV(p, held[i], cub) as [number, number, number])
  function field(f: Field) {
    const neck = { part: PART.neck, blend: 0.16, scale: 0.092 }
    const trunk = { part: PART.body, scale: 0.055 }
    // Ribcage, withers and loin. Wider than deep at the shoulders.
    f.chain([j(692, 628, 0, 59), j(752, 640, 0, 52), j(818, 642, 0, 44)], {
      ...trunk,
      blend: 0.2,
      squash: [[0, 0, 1], 1.12],
      flow: [1, -0.12, 0],
    })
    f.ball(j(708, 584, 0, 42), { ...trunk, blend: 0.22, squash: [[0, 0, 1], 1.25], flow: [1, 0, 0] })
    f.chain([j(588, 526, 0, 31), j(634, 537, 0, 40), j(680, 588, 0, 52)], { ...neck, squash: [[0, 0, 1], 0.94] })
    f.ball(j(655, 640, 0, 42), { ...trunk, blend: 0.2, squash: [[0, 0, 1], 1.15], flow: [0.6, -0.8, 0] })
    f.chain([j(815, 640, 0, 45), j(882, 662, 0, 35)], { ...trunk, part: PART.body, blend: 0.18 })
    const tail = line.map((p, i) => j(...p, [35, 27, 19, 13, 8, 1.5][i]))
    tail.slice(1).forEach((p, i) =>
      f.cone(tail[i], p, { part: PART.tail, blend: 0.1, scale: [0.12, 0.115, 0.09, 0.06, 0.05][i] }),
    )
    for (const s of [1, -1]) {
      // Neck strap and breast muscle.
      f.cone(j(612, 545, 20 * s, 18), j(676, 606, 46 * s, 26), { ...neck, blend: 0.1 })
      f.cone(j(655, 628, 34 * s, 30), j(692, 668, 54 * s, 24), { ...trunk, blend: 0.1, flow: [0.7, -0.6, 0] })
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
  const dark = mixC(P.deep, P.skin, 0.35),
    pale = mixC(P.warm, P.tip, 0.6)
  const tail: V[] = line.map((p, i) => (i ? at(...p) : at(860, 655)))
  function fur(out: Hide, f: Field) {
    // Cubs are a ball of fluff.
    if (cub)
      mane(out, f, kit, { path: [at(640, 610), at(720, 625), at(800, 640), at(890, 662)], kind: 'fur', count: 620 * cub, spread: 2.1, young: 1, length: () => 0.46, width: 0.17, lift: 0.42, curl: [0.05, -0.2, 0], color: lock(mixC(P.deep, P.skin, 0.25), mixC(P.skin, pale, 0.35)) })
    const ruff = {
      path: [near(12, 2), at(632, 540), at(672, 578), at(716, 616)],
      up: [0.4, 1, 0] as V,
      kind: 'fur' as const,
      width: 0.1,
      drape: 0.5,
    }
    // Long over the shoulders, and standing out behind the jaw.
    mane(out, f, kit, { ...ruff, from: 0.42, to: 1, count: 190, spread: 2.9, length: () => 0.62, lift: 0.34, curl: [0.08, -0.2, 0], color: lock(dark, mixC(P.skin, pale, 0.55)) })
    mane(out, f, kit, { ...ruff, from: 0.08, to: 0.55, count: 230, spread: 3.1, length: () => 0.6, lift: 0.7, curl: [0.12, -0.18, 0], color: lock(dark, pale) })
    // Hackles.
    mane(out, f, kit, { path: [at(690, 590), at(760, 606), at(830, 620), at(890, 652)], kind: 'fur', count: 50, to: 0.4, spread: 0.5, length: (t) => 0.44 - 0.1 * t, width: 0.12, lift: 0.5, color: lock(P.deep, P.skin) })
    // A brush of a tail, fullest past the middle. An inherited tip shows beyond it.
    mane(out, f, kit, {
      path: tail,
      kind: 'fur',
      from: 0.12,
      to: d.tail === 0 ? 1 : 0.84,
      count: 300,
      spread: Math.PI,
      length: (t) => 0.28 + 0.42 * Math.sin(Math.PI * t ** 1.3),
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
      mane(out, f, kit, { path: [at(734, 676, 86 * s), at(696, 742, 90 * s)], kind: 'fur', up: [1, 0.2, 0], count: 30, spread: 0.8, length: (t) => 0.42 - 0.18 * t, width: 0.11, lift: 0.6, color: lock(dark, pale) })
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
        at(720, 640),
        at(790, 645),
        at(850, 655),
        at(905, 685),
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
      path: [at(752, 610), at(800, 630), at(835, 636), at(885, 658), at(905, 670)],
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
  build,
}
