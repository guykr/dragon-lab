import type { Field } from '../../field.ts'
import type { V } from '../../mesh.ts'
import { add, dim, mixC, step, thorn, type Hide, type Rgb } from '../../plating.ts'
import { circlet } from '../crowns.ts'
import { hex } from '../tones.ts'
import { hooked } from './griffin.ts'
import { pink, seat, wolfish } from './wolf.ts'

// How Wolfkin wear the other faces. Each keeps the marks of its own face on a
// wolf's skull, which stays an animal all the way through.

// Classic: a slender, foxlike wolf. The long smirk, the crest down the middle,
// the pointed cheeks and the swept horns come from the dragon.
export const foxwolf = wolfish({
  muzzle: { long: 1.16, wide: 0.84, deep: 0.88, rise: -1 },
  smile: 13,
  ear: { back: 0.55, out: 0.12, size: 1.12 },
  dress: (kit, { dark, mid, pale, tuft }) => {
    const { h, hk, palette: P, youth, preview, rng } = kit
    return {
      ornaments(out: Hide, f: Field) {
        // A crest from the brow to the nape.
        for (let i = 0; i < (preview ? 16 : 34); i++) {
          const t = rng()
          tuft(out, f, [548 + 40 * t, 494, (rng() - 0.5) * 7], [0.85, 0.62 - 0.2 * t, 0.1 * (rng() - 0.5)], 17 + 20 * t, 3, { curl: [0.1, -0.12, 0], root: dim(P.deep, 0.7), tip: mixC(mid, P.tip, 0.5) })
        }
        // Cheeks drawn out in three long points, like the ribs of a frill.
        for (const s of [1, -1])
          for (const [y, dy, len] of [[519, 0.2, 40], [531, -0.05, 46], [544, -0.32, 38]])
            for (let i = 0; i < (preview ? 4 : 9); i++)
              tuft(out, f, [578 + 8 * rng(), y + 5 * (rng() - 0.5), 34 * s], [0.95, dy, 0.42 * s], len * (0.7 + 0.4 * rng()), 3.6, { curl: [0, 0.05, -0.12 * s], root: mixC(dark, mid, 0.6), tip: pale })
      },
      scimitar(out: Hide) {
        const grow = kit.crown
        for (const s of [1, -1]) {
          const H = (x: number, y: number, z: number) => h(584 + x * grow, 502 + y * grow + 8 * youth, s * (15 + z * grow))
          const hr = hk * (0.55 + 0.45 * grow)
          thorn(
            out,
            [H(-6, 8, -2), H(18, -12, 9), H(48, -30, 21), H(80, -48, 31), H(106, -66, 35), H(122, -78, 33)],
            [11.5, 12, 10.8, 8, 4.2, 0.3].map((r) => r * hr),
            (t, a): Rgb => dim(mixC(dim(P.horn, 0.62), mixC(P.horn, P.tip, 0.45), step(t, 0.15, 0.95)), 0.86 + 0.16 * Math.abs(Math.cos(a))),
            { sides: preview ? 8 : 16, steps: preview ? 16 : 56, rings: 6, ringDepth: 0.06, keel: 0.24, flat: 0.82, anchor: h(584, 510, 12 * s) },
          )
        }
      },
    }
  },
})

// Griffin: a wolf with a hooked bill, a feathered brow and a fan of quills.
export const gryphwolf = wolfish({
  billed: true,
  ear: { back: 0.18, out: 0.06, size: 1 },
  dress: (kit, look) => {
    const { h, hk, palette: P, youth, preview } = kit
    const { dark, mid, pale, tuft } = look
    const bill = (out: Hide, lower: boolean) => hooked(out, kit, look.skull!, h(548, 532), (0.95 - 0.2 * kit.youth) * hk, lower, kit.d.mutation === 'Albino' ? pink : undefined)
    const plume = { kind: 0, root: mixC(P.deep, P.skin, 0.5), tip: mixC(mid, pale, 0.55) }
    return {
      ornaments(out: Hide, f: Field) {
        bill(out, false)
        // Quills between the ears, and longer ones trailing behind them.
        for (const [x, z, len] of [[556, 0, 40], [562, 7, 34], [562, -7, 34], [571, 0, 46], [576, 10, 36], [576, -10, 36]])
          tuft(out, f, [x, 494, z], [0.72, 0.68, 0.02 * z], len, 7, { ...plume, curl: [0.08, 0, 0] })
        for (const s of [1, -1]) {
          for (const [y, dy, len] of [[508, 0.4, 46], [516, 0.18, 54], [525, -0.02, 50]])
            tuft(out, f, [582, y, 33 * s], [0.95, dy, 0.42 * s], len, 7.4, { ...plume, curl: [0, 0.08, 0] })
          // The brow is a row of small, dark feathers.
          for (let i = 0; i < 7; i++)
            tuft(out, f, [530 + 5.4 * i, 511 - 2.2 * i, (13 + 2.6 * i) * s], [0.86, 0.36, 0.3 * s], 9 + 2 * i, 3, { ...plume, root: dim(dark, 0.7), tip: mixC(dark, mid, 0.6) })
        }
      },
      jawOrnaments: (out: Hide) => bill(out, true),
      // The bronze crescents and circlet of the raptor, behind the ears.
      scimitar(out: Hide, f: Field) {
        circlet(out, f, kit, seat, 1)
        const grow = kit.crown
        for (const s of [1, -1]) {
          const H = (x: number, y: number, z: number) => h(585 + x * grow, 503 + y * grow + 8 * youth, s * (15 + z * grow))
          const hr = 0.8 * hk * (0.55 + 0.45 * grow)
          thorn(
            out,
            [H(-6, 6, -2), H(16, -16, 12), H(42, -34, 27), H(64, -58, 37), H(74, -86, 38), H(66, -116, 27), H(48, -138, 12)],
            [13.6, 14, 13, 10.6, 7.8, 4.2, 0.3].map((r) => r * hr),
            (t, a): Rgb =>
              dim(mixC(dim(P.horn, 0.5), mixC(P.horn, hex('d9a45c'), 0.45), (0.5 + 0.5 * Math.cos(a + 0.8)) ** 1.3), 0.95 - 0.35 * step(t, 0.6, 1)),
            { sides: preview ? 9 : 16, steps: preview ? 20 : 64, rings: 15, ringDepth: 0.1, keel: 0.2, anchor: h(584, 510, 12 * s) },
          )
        }
      },
    }
  },
})

// Eastern: a guardian. A deep, broad muzzle under a proud nose, long whiskers,
// brows like flames, a beard and a mane that streams back.
export const guardian = wolfish({
  muzzle: { long: 0.96, wide: 1.2, deep: 1.16, rise: 4 },
  ear: { back: 0.5, out: 0.5, size: 0.92 },
  dress: (kit, { mid, pale, tuft }) => {
    const { h, hk, palette: P, age, youth, preview, rng } = kit
    const flame = mixC(P.tip, P.glow, 0.25)
    const locks = { root: mixC(P.deep, flame, 0.35), tip: flame }
    return {
      ornaments(out: Hide, f: Field) {
        for (const s of [1, -1]) {
          // Whiskers float back from the nose in one long wave.
          const W = (0.45 + 0.55 * age) * (1 - 0.2 * youth)
          const at = (x: number, y: number, z: number) => h(488 + x * W, 539 + y * W, s * (10 + z * W))
          const root = add(f.cast(h(489, 539), [0, 0, s]), [0, 0, s], -4 * hk)
          // They sprout at the second level.
          if (kit.cub < 1) thorn(
            out,
            [root, at(-5, -2, 13), at(10, 7, 32), at(44, 24, 48), at(82, 20, 62), at(114, 0, 74), at(146, -3, 80)],
            [2, 2, 1.8, 1.5, 1.1, 0.7, 0.15].map((r) => r * hk),
            (t) => mixC(mid, flame, t),
            { steps: 40, sides: 6, finish: 'slick', anchor: root },
          )
          for (let i = 0; i < 9; i++) {
            const t = i / 8
            tuft(out, f, [533 + 26 * t, 509 - 9 * t, (12 + 14 * t) * s], [0.72, 0.62, 0.32 * s], 17 + 13 * t, 3.2, { ...locks, curl: [0.08, 0.24, 0] })
          }
          for (let i = 0; i < (preview ? 10 : 20); i++) {
            const t = rng()
            tuft(out, f, [574 + 12 * rng(), 510 + 38 * t, 34 * s], [0.95, 0.24 - 0.6 * t, 0.42 * s], 40 + 18 * rng(), 4.2, { ...locks, curl: [0, 0.16 - 0.3 * t, 0] })
          }
        }
        for (let i = 0; i < (preview ? 10 : 20); i++) {
          const z = (rng() * 2 - 1) * 15
          tuft(out, f, [562 + 24 * rng(), 494, z], [0.92, 0.42, 0.014 * z], 36 + 20 * rng(), 4.4, { ...locks, curl: [0, -0.1, 0] })
        }
      },
      jawOrnaments(out: Hide, f: Field) {
        for (let i = 0; i < (preview ? 9 : 18); i++) {
          const z = (rng() * 2 - 1) * 8
          tuft(out, f, [500 + 24 * rng(), 566, z], [0.35, -1, 0.03 * z], 28 + 20 * rng() - Math.abs(z), 3.4, { ...locks, curl: [0.3, 0.05, 0] })
        }
      },
      mask: (top, q) => mixC(top, pale, 0.45 * step(q[1], 524, 534) * (1 - step(q[0], 522, 545))),
    }
  },
})
