import type { Field } from '../../field.ts'
import type { V } from '../../mesh.ts'
import { dim, mixC, step, type Hide, type Rgb } from '../../plating.ts'
import { mane } from '../mane.ts'
import { lock } from '../pelt.ts'
import { claws, foreleg, hindleg, muscle, type Foreleg, type Hindleg } from '../limbs.ts'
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

// The ruff, cheeks and tail keep the fur it hatched in. The rest grows scales.
const pelt: Pelt = {
  face: 0.36,
  grown: (x, y, s) => (s.part === PART.tail ? (x - 895) / 50 : s.part === PART.limb ? -1 : (684 - x) / 46),
}
function build(kit: Kit): Body {
  const { at, near, j, d, age, youth, palette: P, spike, spikes, wool } = kit
  const fire = d.element === 1
  const hot = (heat: number): Rgb => {
    const glow = fire ? ([1, 0.24, 0.035] as Rgb) : P.glow
    return [glow[0] * (1 + heat), glow[1] * (1 + heat), glow[2] * (1 + heat)]
  }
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
    // Tail: thick at the root, sweeping aside along the ground.
    const tail = [
      j(875, 660, 0, 35),
      j(935, 706, -12, 27),
      j(985, 750, -38, 19),
      j(1030, 777, -76, 13),
      j(1068, 790, -122, 8),
      j(1098, 796, -176, 1.5),
    ]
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
  const tan = (t: number) => mixC(mixC(P.deep, P.horn, 0.45), mixC(P.horn, P.tip, 0.35), t)
  const dark = mixC(P.deep, P.skin, 0.35),
    pale = mixC(P.warm, P.tip, 0.6)
  const tail: V[] = [at(860, 655), at(935, 706, -12), at(985, 750, -38), at(1030, 777, -76), at(1068, 790, -122), at(1098, 796, -176)]
  function fur(out: Hide, f: Field) {
    const ruff = {
      path: [near(12, 2), at(632, 540), at(672, 578), at(716, 616)],
      up: [0.4, 1, 0] as V,
      kind: 'fur' as const,
      width: 0.1,
    }
    // Long over the shoulders, and standing out behind the jaw.
    mane(out, f, kit, { ...ruff, from: 0.42, to: 0.8, count: 130, spread: 2.9, length: () => 0.62, lift: 0.34, curl: [0.08, -0.2, 0], color: lock(dark, mixC(P.skin, pale, 0.55)) })
    mane(out, f, kit, { ...ruff, from: 0.08, to: 0.55, count: 230, spread: 3.1, length: () => 0.6, lift: 0.7, curl: [0.12, -0.18, 0], color: lock(dark, pale) })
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
      // Rough points behind the elbow.
      for (let i = 0; i < 4; i++)
        spike(
          out,
          f,
          at(736 - 10 * i, 686 + 13 * i, 96 * s),
          [0.88, 0.36 - 0.06 * i, 0.3 * s],
          (0.36 - 0.06 * i) * spikes,
          0.082 - 0.008 * i,
          [0, 0.5, 0],
          tan,
        )
      for (let i = 0; i < 3; i++)
        spike(out, f, at(872 - 4 * i, 728 + 13 * i, 76 * s), [1, 0.35, 0.1 * s], 0.15 * spikes, 0.045)
      // Shoulder studs.
      for (let i = 0; i < 3; i++)
        spike(
          out,
          f,
          at(716 + 10 * i, 578 + 18 * i, (68 + 10 * i) * s),
          [0.6, 0.7, 0.6 * s],
          (0.2 - 0.03 * i) * spikes,
          0.07,
          [0.4, 0, 0],
        )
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
        at(604, 545),
        at(640, 575),
        at(672, 622),
        at(720, 640),
        at(790, 645),
        at(850, 655),
        at(905, 685),
      ],
      down: [
        [-0.55, -0.85, 0],
        [-0.8, -0.6, 0],
        [-0.72, -0.7, 0],
        [-0.1, -1, 0],
        [0, -1, 0],
        [0.05, -1, 0],
        [-0.4, -0.9, 0],
      ],
      wide: [0.95, 0.95, 0.86, 0.78, 0.74, 0.8, 0.9],
      bands: 24,
      chevron: 2.6,
      lift: 0.66,
    },
    spine: {
      path: [
        near(8, -10),
        at(640, 536),
        at(700, 580),
        at(770, 622),
        at(835, 636),
        at(885, 658),
      ],
      count: 11,
      size: (t) => {
        const w = 0.36 - 0.3 * step(t, 0.9, 1.7)
        return { width: (0.3 + 0.55 * step(t, 0, 0.5) + 0.5 * step(t, 0.83, 1.03)) * w + 0.04, length: 0.36 - 0.1 * t, height: 0.05 }
      },
      blade: (t) => {
        const under = Math.exp(-(((t - 0.6) / 0.15) ** 2)) // low between the wings
        const r = (1 - 0.6 * under) * spikes
        return { length: 0.42 * r, height: 0.31 * r, width: 0.12 * r }
      },
      flanks: [{ angle: 0.62, from: 0.05, to: 0.5, count: 7, size: 0.17 }],
    },
    tail,
    tip: 0.08,
    bareTail: [0],
    ornaments,
    still: { yaw: 0.14, pitch: 0.02 + 0.05 * youth, roll: 0 },
  }
}

export const wolfkin: Plan = {
  down: true,
  pelt,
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
