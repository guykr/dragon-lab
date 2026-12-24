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
    f.chain([J([692, 628, 0, 59], [704, 612, 0, 52]), J([752, 640, 0, 52], [775, 612, 0, 55]), J([818, 642, 0, 44], [850, 614, 0, 51])], {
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
      // Toes are bare around the claws.
      if (cub && s.part === PART.paw && n[0] < -0.5) return 0
      if (cub && fur > 0) return (s.part === PART.paw ? 0.042 : s.part === PART.limb ? 0.06 : 0.07) * (cub < 1 ? 1.16 : 1)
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
  const ashes = lock(dim(mixC(P.deep, P.skin, 0.8), 0.74), dim(mixC(mixC(P.skin, P.tip, 0.42), P.belly, 0.18), 1))
  // Short before a cuff or a stalk, or they would hide where the tail goes into it.
  const trim = (t: number) => (d.tail >= 8 && d.tail <= 11 ? 1 - 0.74 * step(t, 0.36, 0.7) : 1)
  // A pup's locks: longest on the breast, short and close on the legs, so these show.
  function downy(out: Hide, f: Field) {
// Throat and breast, laid over each other from the chin down.
    const breast = [Q([640, 520, 0], [690, 470, 0]), Q([652, 590, 0], [690, 545, 0]), Q([674, 650, 0], [706, 612, 0]), Q([706, 668, 0], [730, 640, 0])]
    const long = 1 + 0.5 * (1 - cub) // on the way to a wolf's ruff
    mane(out, f, kit, { path: breast, up: [-1, 0.2, 0], kind: 'down', count: 760, clumps: 52, rows: 4, spread: 1.45, young: 1, length: (t) => (0.37 - 0.06 * t) * long, width: 0.2 / long, lift: 0.44, curl: [0.04, -0.16, 0], color: ashes })
    // A ruff around the neck, and the back down to the tail.
    mane(out, f, kit, { path: [Q([606, 530, 0], [676, 460, 0]), Q([640, 548, 0], [692, 512, 0]), Q([690, 592, 0], [716, 580, 0]), Q([740, 614, 0], [748, 606, 0])], kind: 'down', count: 620, clumps: 48, rows: 4, spread: 2.2, nape: cub < 1, young: 1, length: (t) => (0.37 - 0.1 * t) * long, width: 0.2 / long, lift: 0.48, drape: 0.5, curl: [0.06, -0.14, 0], color: ashes })
    mane(out, f, kit, { path: [Q([732, 610, 0], [740, 606, 0]), Q([800, 636, 0], [800, 622, 0]), Q([850, 648, 0], [860, 626, 0]), Q([895, 662, 0], [915, 634, 0])], kind: 'down', count: 900, clumps: 85, rows: 4, spread: 1.9, young: 1, length: () => 0.27 * long, width: 0.2 / long, lift: 0.38, curl: [0.04, -0.14, 0], color: ashes })
    // Shoulders and haunches, down to the feet.
    for (const s of [1, -1]) {
      mane(out, f, kit, { path: [Q([704, 580, 44 * s], [704, 580, 30 * s]), Q([706, 640, 72 * s], [698, 630, 46 * s]), Q([712, 696, 86 * s], [704, 700, 56 * s]), Q([684, 744, 90 * s], [702, 758, 60 * s])], kind: 'down', count: 330, clumps: 40, rows: 3, spread: 2.6, young: 1, length: (t) => 0.25 - 0.11 * t, width: 0.22, lift: 0.36, curl: [0.02, -0.12, 0], color: ashes })
      mane(out, f, kit, { path: [Q([846, 620, 34 * s], [884, 600, 26 * s]), Q([826, 676, 54 * s], [878, 654, 42 * s]), Q([826, 712, 66 * s], [868, 706, 52 * s]), Q([862, 744, 74 * s], [886, 752, 58 * s])], kind: 'down', count: 380, clumps: 44, rows: 3, spread: 2.8, young: 1, length: (t) => 0.26 - 0.12 * t, width: 0.22, lift: 0.38, curl: [0.04, -0.12, 0], color: ashes })
    }
    // A fluffy tail, fullest at its curled end.
    mane(out, f, kit, { path: tail, kind: 'down', from: 0.1, to: d.tail === 0 ? 1 : 0.86, count: 720, clumps: 110, rows: 4, spread: Math.PI, young: 1, length: (t) => (0.22 + 0.24 * step(t, 0.1, 0.75)) * trim(t), width: 0.19, lift: 0.5, curl: [0, -0.05, 0], color: lock(dim(mixC(P.deep, P.skin, 0.92), 0.95), mixC(mixC(P.skin, P.tip, 0.42), P.belly, 0.18)) })
  }
  function fur(out: Hide, f: Field) {
    if (cub) return downy(out, f)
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
      length: (t) => (0.28 + 0.42 * Math.sin(Math.PI * t ** 1.3)) * trim(t),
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
      if (!cub) mane(out, f, kit, { path: [at(734, 676, 86 * s), at(696, 742, 90 * s)], kind: 'fur', up: [1, 0.2, 0], count: 30, spread: 0.8, length: (t) => 0.42 - 0.18 * t, width: 0.11, lift: 0.6, color: lock(dark, pale) })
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
      length: cub ? (p, s) => (s.part === PART.paw ? 1.25 : s.part === PART.limb ? 1.45 + 0.2 * step(p[1], 0.35, 0.75) : 1.5) : undefined,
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
    spine: cub || youth > 0.6 ? undefined : {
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
