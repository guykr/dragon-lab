import type { Field } from '../field.ts'
import type { V } from '../mesh.ts'
import { add, cross, crystal, curve, dim, mixC, mixV, step, sub, thorn, unit, vane, type Hide, type Rgb } from '../plating.ts'
import { coronet, plumed } from './chick.ts'
import { antenna, goggles, stacks, type Brow } from './clockwork.ts'
import { shifted } from './cub.ts'
import { burning, moon, shards, unicorn } from './magic.ts'
import { random } from '../dna.ts'
import { hex } from './tones.ts'
import type { Head, Kit } from './types.ts'
import { blossom, leaf, sheet } from './webs.ts'

// Crowns are drawn in percent of the head's length from the horn seat, so each
// fits every face: x runs back, y up and z outward.
export function crown(out: Hide, f: Field, kit: Kit, head: Head) {
  const { d, h, hk, preview, palette: P, age, rng } = kit
  const { seat } = head
  const grow = kit.crown
  const u = seat.u * hk
  const place = (from: V, s: number, scale = grow) => (x: number, y: number, z: number): V =>
    h(from[0] + x * seat.u * scale, from[1] - y * seat.u * scale, s * (from[2] + z * seat.u * scale))
  const r = (list: number[]) => list.map((q) => q * u * (0.55 + 0.45 * grow))
  const keratin = (t: number, a = 0): Rgb =>
    dim(mixC(dim(P.horn, 0.62), mixC(P.horn, P.tip, 0.4), t), 0.88 + 0.12 * Math.abs(Math.cos(a)))

  if (d.crown === 6) return
  if (d.crown === 4 && head.rooted) return head.scimitar(out, f)
  if (d.crown > 6 && d.crown !== 10) {
    // These sit on the skull itself, wherever its age has put it. `q` is a percent of its length.
    const core = mixV(h(seat.brow[0] * 0.4 + seat.horn[0] * 0.6, seat.brow[1] + 24 * seat.u), kit.face(-0.2, 0.12), kit.cub)
    const brow: Brow = { skin: (dir) => f.cast(core, unit(dir)), q: u + (0.021 * kit.hs - u) * kit.cub, anchor: f.cast(core, [0, 1, 0]) }
    if (d.crown === 7) unicorn(out, f, kit, brow)
    else if (d.crown === 8) {
      goggles(out, f, kit, brow)
      for (const s of [1, -1]) stacks(out, kit, brow, s)
    } else if (d.crown === 9) shards(out, f, kit, brow)
    else if (d.crown === 11) moon(out, f, kit, brow)
    else antenna(out, f, kit, brow)
    if (d.crown !== 11) return
  }
  if (kit.cub) {
    // The horns of a cub grow from its own round skull.
    const ear = d.crown === 3 || d.crown === 5
    const [x, y, z] = ear ? seat.ear : seat.horn
    const from = h(x, y + (ear ? 0 : 8), z),
      to = kit.face(ear ? 0.2 : 0.02, ear ? 0.34 : 0.54, ear ? 0.74 : 0.42)
    out = shifted(out, mixV([0, 0, 0], sub(to, from), kit.cub))
  }
  if (d.crown === 4) return head.scimitar(out, f)
  for (const s of [1, -1]) {
    const H = place(seat.horn, s)
    if (d.crown === 0) {
      // Antlers: a sweeping beam with five tines.
      const beam: V[] = [H(-4, -6, -4), H(8, 16, 10), H(30, 36, 28), H(44, 64, 40), H(42, 94, 40), H(30, 118, 30)]
      const wood = (t: number, a: number) => dim(keratin(0.15 + 0.85 * t, a), 0.9 + 0.12 * Math.sin(a * 6 + t * 20))
      const anchor = H(-6, -10, -6)
      thorn(out, beam, r([10, 9.4, 8, 6.6, 4.8, 0.4]), wood, { sides: preview ? 8 : 13, steps: preview ? 18 : 40, keel: 0.1, anchor })
      const line = curve(beam)
      const tines: [number, V, number][] = [
        [0.2, [-34, 26, 6], 5.4],
        [0.42, [36, 30, 14], 5.2],
        [0.55, [-30, 34, 10], 4.8],
        [0.7, [34, 26, 14], 4.4],
        [0.82, [-22, 30, 12], 3.8],
      ]
      for (const [t, [x, y, z], w] of tines) {
        const o = line.getPoint(t).toArray() as V
        const q = u * grow
        const tip = add(o, [x * q, y * q, z * q * s])
        const mid = add(add(o, [x * q * 0.62, y * q * 0.32, z * q * 0.6 * s]), [0, 0, 0])
        thorn(out, [o, mid, tip], r([w, w * 0.8, 0.3]), wood, { sides: 9, steps: 12, keel: 0.1, anchor })
        if (d.element === 0 && age > 0.3) {
          leaf(out, kit, mid, [x, 20, 14 * s], 17 * u * grow, rng(), anchor)
          if (t > 0.5) blossom(out, kit, tip, [x * 0.02, 1, 0.3 * s], 6.5 * u * grow, P.glow, anchor)
        }
      }
    } else if (d.crown === 1) {
      // Ram: one and a quarter turns around the ear.
      const turns = 1.3,
        n = 15
      const path = Array.from({ length: n }, (_, i) => {
        const t = i / (n - 1)
        const a = 2.25 - t * turns * Math.PI * 2
        const R = 33 * (1 - 0.6 * t)
        return H(17 + Math.cos(a) * R - 4 * t, -14 + Math.sin(a) * R, 6 + 28 * t ** 0.8)
      })
      thorn(out, [H(-10, -4, -8), ...path], r([13, 14.5, 14, 12.4, 10.4, 8, 5.2, 0.6]), keratin, {
        sides: preview ? 9 : 16,
        steps: preview ? 30 : 104,
        rings: 24,
        ringDepth: 0.13,
        keel: 0.14,
        anchor: H(-6, -8, -6),
      })
    } else if (d.crown === 3) {
      // Axolotl: three feathery gill stalks.
      const E = place(seat.ear, s)
      for (let i = 0; i < 3; i++) {
        const y = [34, 8, -18][i]
        const path: V[] = [E(-6, -2 + y * 0.16, -4), E(26, y * 0.75 + 8, 24), E(56, y * 1.2 + 14, 38), E(80, y * 1.7 + 8, 38)]
        const anchor = E(-6, 0, -6)
        const flesh = (t: number) => mixC(mixC(P.skin, P.warm, 0.5), mixC(P.glow, P.tip, 0.25), 0.35 + 0.65 * t)
        thorn(out, path, r([8, 6, 3.8, 0.6]), flesh, { steps: 18, sides: 8, finish: 'slick', anchor })
        const line = curve(path)
        const count = preview ? 11 : 22
        for (let k = 0; k < count; k++)
          for (const v of [1, -1]) {
            const t = 0.2 + (0.8 * k) / count
            const o = line.getPoint(t).toArray() as V,
              along = line.getTangent(t).toArray() as V
            const across = unit(cross(along, [0.2, 0.1, s]))
            const L = (22 * Math.sin(Math.PI * (0.2 + 0.7 * t)) + 5) * u * grow
            vane(out, o, add(along, across, 1.1 * v), cross([0, 0, 1], across), L, L * 0.13, (q) => flesh(0.5 + 0.5 * q), {
              kind: 2,
              rows: 4,
              seed: k % 16,
              point: 0.8,
              curl: [0.1, -0.16, 0],
              anchor,
            })
          }
      }
      // Stub horns keep the profile sharp.
      thorn(out, [H(-6, -4, -4), H(8, 14, 4), H(24, 24, 6)], r([6.5, 5, 0.3]), keratin, { steps: 12, sides: 9, anchor: H(-6, -8, -4) })
    } else if (d.crown === 5) {
      // Long hare's ears, thin enough to glow, over short horns.
      const E = place([(seat.horn[0] + seat.ear[0]) / 2, (seat.horn[1] + seat.ear[1]) / 2, seat.ear[2] - 6], s)
      const line = curve([E(-4, -8, 0), E(6, 24, 14), E(22, 56, 27), E(48, 78, 38), E(80, 78, 44), E(104, 58, 44)])
      const anchor = E(-4, -12, -4)
      const half = (t: number) => 21 * u * grow * Math.sin(Math.PI * (0.16 + 0.84 * t ** 0.9)) ** 0.7 + 0.002
      for (const layer of [0, 1])
        sheet(
          out,
          layer ? 'sail' : 'claw',
          (t, v) => {
            const o = line.getPoint(t).toArray() as V,
              along = line.getTangent(t).toArray() as V
            const face = unit(cross([along[0], along[1], along[2]], [0.35, 0, -s]))
            const across = unit(cross(along, face))
            const x = 2 * v - 1
            const cup = 0.75 * half(t) * (1 - x * x)
            return add(add(o, across, x * half(t) * (layer ? 0.86 : 1)), face, -cup + (layer ? 0.1 * half(t) : 0))
          },
          (t, v) => {
            const x = Math.abs(2 * v - 1)
            if (layer) return mixC(mixC(P.warm, hex('c97f7c'), 0.42), P.deep, 0.12 + 0.5 * x ** 2 + 0.3 * step(t, 0.7, 1))
            return mixC(mixC(P.skin, P.warm, 0.3), P.deep, 0.75 * step(t, 0.7, 1) + 0.25 * x)
          },
          { rows: preview ? 12 : 26, cols: preview ? 6 : 10, lanes: 3, anchor },
        )
      // Short fur over the back of the ear, longer along its edge and dark at the tip.
      const fur = random(d.seed ^ 0xea2)
      for (let k = 0, K = preview ? 44 : 440; k < K; k++) {
        const rim = k % 3 === 0,
          t = 0.03 + 0.93 * fur(),
          x = rim ? (k % 2 ? 1 : -1) * 0.97 : 1.9 * (fur() - 0.5)
        const o = line.getPoint(t).toArray() as V,
          along = line.getTangent(t).toArray() as V
        const face = unit(cross(along, [0.35, 0, -s])),
          across = unit(cross(along, face))
        const p = add(add(o, across, x * half(t)), face, -0.78 * half(t) * (1 - x * x))
        const coat = mixC(mixC(P.skin, P.warm, 0.24 + 0.12 * fur()), P.deep, 0.75 * step(t, 0.7, 1))
        vane(out, p, add(add(along, across, 0.4 * x), face, rim ? 0.05 : -0.16), across, (rim ? 13 : 10) * (0.75 + 0.5 * fur()) * u * (0.4 + 0.6 * grow), 3.5 * u * (0.4 + 0.6 * grow), (v) => mixC(dim(coat, 0.94), rim ? mixC(coat, P.tip, 0.4) : coat, v), { kind: 2, rows: 3, seed: k % 16, point: 0.75, curl: rim ? [0, 0, 0] : add([0, 0, 0], face, 0.12), anchor })
      }
      for (let k = 0; k < (preview ? 5 : 12); k++) {
        const o = E(-8 + 16 * rng(), -4 + 8 * rng(), 4)
        vane(out, o, [0.6, 0.8, 0.35 * s], [0, 0, 1], (14 + 10 * rng()) * u, 2.6 * u, (t) => mixC(P.warm, P.tip, t), { kind: 2, rows: 4, seed: k, point: 0.8, curl: [0.2, -0.1, 0], anchor })
      }
      thorn(out, [H(-10, -4, -6), H(0, 14, -4), H(14, 26, -4)], r([5.5, 4.4, 0.3]), keratin, { steps: 12, sides: 9, anchor: H(-10, -8, -6) })
    } else if (d.crown === 10) burning(out, kit, H, u)
    else {
      // Diadem: horns folded back below a gold circlet.
      thorn(out, [H(-4, -6, -2), H(18, 8, 12), H(46, 18, 22), H(76, 36, 22)], r([9.5, 9, 6.4, 0.3]), keratin, {
        sides: preview ? 8 : 13,
        steps: preview ? 14 : 36,
        rings: 9,
        ringDepth: 0.08,
        keel: 0.15,
        anchor: H(-4, -8, -4),
      })
    }
  }
  if (d.crown === 2) circlet(out, f, kit, head.seat, 1)
}

// A gold band across the brow with rising points and one stone.
export function circlet(plain: Hide, f: Field, kit: Kit, seat: Head['seat'], size: number) {
  const out = plain.gilded()
  const { h, hk, palette: P, preview } = kit
  const { brow, horn, u: per } = seat
  if (plumed(kit)) return coronet(plain, f, kit)
  if (kit.cub) return tiara(plain, f, kit)
  const u = per * hk * size
  const gold = (t: number, a = 0): Rgb => mixC(hex('9a611c'), hex('ffd67c'), 0.35 + 0.45 * Math.abs(Math.cos(a + 0.5)) + 0.2 * t)
  const at = (z: number, lift = 0): V => {
    const v = Math.abs(z)
    // Dips to a point on the forehead and rises to the horns.
    const p = f.settle(h(brow[0] + (horn[0] - brow[0] - 4) * v ** 1.6, brow[1] - 3 * per + (horn[1] - brow[1]) * v ** 2, z * horn[2] * 0.92))
    return add(add(p, f.normal(...p), 1.2 * u), [0.25, 1, 0], lift * hk)
  }
  const anchor = at(0)
  for (const [dy, r] of [
    [0, 2.5],
    [7 * per, 1.5],
  ])
    thorn(out, Array.from({ length: 11 }, (_, i) => at((i - 5) / 5, dy)), [r * u, r * u], gold, {
      steps: preview ? 16 : 34,
      sides: 7,
      anchor,
    })
  const points = [0, 0.34, -0.34, 0.68, -0.68]
  points.forEach((z, i) => {
    const L = [36, 23, 23, 15, 15][i] * u
    const o = at(z, 1)
    thorn(
      out,
      [o, add(o, [0.1 * L, 0.42 * L, (z ? Math.sign(z) : 0) * 0.13 * L]), add(o, [0.42 * L, 0.98 * L, 0])],
      [2.6 * u, 1.9 * u, 0],
      gold,
      { steps: 12, sides: 7, keel: 0.25, anchor },
    )
  })
  const stone = add(at(0), [-0.6 * u, 3.4 * u, 0])
  crystal(plain, stone, [-0.55, -1, 0], 12 * u, 4.2 * u, (t) => mixC(dim(P.glow, 0.6), P.glow, t), anchor)
  // Pearls between two bands, a cut stone at the foot of every point and a bead on its tip.
  const pearls = preview ? 9 : 19
  for (let i = 0; i < pearls; i++) {
    const z = (i / (pearls - 1)) * 1.9 - 0.95,
      o = at(z, 3.5 * per)
    if (Math.abs(z) > 0.05) thorn(plain, [add(o, [0, -1.5 * u, 0]), o, add(o, [0, 1.5 * u, 0])], [0, 1.6 * u, 1.6 * u, 0], () => mixC(hex('fff4e6'), P.tip, 0.15), { steps: 6, sides: 8, finish: 'gem', anchor })
  }
  points.forEach((z, i) => {
    const L = [36, 23, 23, 15, 15][i] * u,
      o = at(z, 1),
      top = add(o, [0.42 * L, 0.98 * L, 0]),
      n = f.normal(...o)
    if (z) crystal(plain, add(add(o, [0.02 * L, 0.2 * L, 0]), n, 1.2 * u), n, 3.4 * u, 2.7 * u, () => (i % 2 ? mixC(P.glow, [1, 1, 1], 0.15) : mixC(kit.eye, [1, 1, 1], 0.1)), anchor)
    thorn(out, [add(top, [0, -2 * u, 0]), top, add(top, [0, 2 * u, 0])], [0, 2 * u, 2 * u, 0], gold, { steps: 6, sides: 8, anchor })
    // Scrolls lean from one point to the next.
    for (const s of [1, -1]) if (!preview) thorn(out, [add(o, [0.04 * L, 0.3 * L, 0]), add(add(o, [0.1 * L, 0.5 * L, 0]), [0, 0, s * 3.4 * u]), add(add(o, [0.02 * L, 0.36 * L, 0]), [0, 0, s * 5.6 * u]), add(add(o, [0, 0.18 * L, 0]), [0, 0, s * 4.6 * u])], [1 * u, 0.9 * u, 0.7 * u, 0.4 * u], gold, { steps: 12, sides: 6, anchor })
  })
}

// A cub's crown is a small one of solid gold, with five points and a stone in each.
function tiara(plain: Hide, f: Field, kit: Kit) {
  const out = plain.gilded()
  const { hs, face, palette: P, preview } = kit
  const gold = (t: number, a = 0): Rgb => mixC(hex('a8691a'), hex('ffdc82'), 0.34 + 0.5 * Math.abs(Math.cos(a + 0.5)) + 0.2 * t)
  const top = f.cast(face(-0.2, 0.1), [0, 1, 0])
  const R = 0.29 * hs,
    tilt = 0.2,
    points = 5
  const ring = (a: number, lift: number, wide = 1): V => {
    const x = Math.cos(a) * R * wide,
      z = Math.sin(a) * R * wide,
      y = (lift - 0.07) * hs
    return [top[0] + x * Math.cos(tilt) - y * Math.sin(tilt), top[1] + x * Math.sin(tilt) + y * Math.cos(tilt), z]
  }
  // The first point stands over the brow, taller than the rest.
  const rise = (a: number) => {
    const turn = (((a - Math.PI) / (2 * Math.PI)) * points + 2 * points) % points,
      off = Math.abs(turn - Math.round(turn)) * 2
    return 0.17 + (Math.round(turn) % points ? 0.25 : 0.33) * (1 - off) ** 1.35
  }
  // Outside up to the rim and down again inside.
  const n = preview ? 40 : 100,
    wall = preview ? [0, 1] : [0, 0.25, 0.5, 0.75, 1],
    m = 2 * wall.length
  const pos: number[] = [],
    idx: number[] = [],
    col: Rgb[] = []
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * Math.PI,
      tall = rise(a)
    for (let j = 0; j < m; j++) {
      const inside = j >= wall.length,
        v = wall[inside ? m - 1 - j : j]
      pos.push(...ring(a, v * tall, (inside ? 0.9 : 1) + 0.16 * v * tall))
      // Chased with fine scrolls.
      const work = 0.5 + 0.5 * Math.sin(a * 20 + 5 * Math.sin(v * tall * 26))
      col.push(dim(gold(v, inside ? 1.1 : 0.7 * work), inside ? 0.55 : 0.82 + 0.22 * work))
      const q = i * m + j,
        r = ((i + 1) % n) * m + j
      if (j) idx.push(q - 1, r - 1, q, r - 1, r, q)
    }
  }
  out.put('claw', pos, idx, (i) => col[i], { anchor: top })
  const N = preview ? 20 : 48
  for (const [lift, r] of [[0, 0.032], [0.13, 0.02]])
    thorn(out, Array.from({ length: 25 }, (_, i) => ring((i / 24) * Math.PI * 2, lift, 1.02)), [r * hs, r * hs], gold, { steps: N, sides: preview ? 5 : 7, anchor: top })
  for (let i = 0; i < points; i++) {
    const a = Math.PI + (i / points) * Math.PI * 2,
      tall = rise(a)
    const bead = ring(a, tall + 0.02, 1.06),
      size = (i ? 0.034 : 0.042) * hs
    thorn(out, [add(bead, [0, 1, 0], -size), bead, add(bead, [0, 1, 0], size)], [0, size, 0], gold, { steps: 6, sides: 7, anchor: top })
    const o = ring(a, i ? 0.07 : 0.19, 1.04)
    const away = unit([o[0] - top[0], 0, o[2]])
    crystal(out, o, away, 0.05 * hs, (i ? 0.032 : 0.05) * hs, () => (i % 2 ? mixC(P.glow, [1, 1, 1], 0.2) : hex('d9262e')), top)
  }
}
