import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bases, generate, hatchlings, knobs, mutations, starters, traits } from '../src/dna.ts'
import { checksum, decipher, inscribe } from '../src/cardcode.ts'
import { remember, scan } from '../src/scan.ts'
import { mend, parityOf } from '../src/mend.ts'
import { bites, cardSize, carve, eyes, eye, girth, jaw, longest, slots, uncarve } from '../src/teeth.ts'
import { brief, mine, once } from './parts.js'

const bred = { ...generate(4711), generation: 6, echo: 2, mutation: 'Twin tails' }
const edited = { ...hatchlings[1], muzzle: 60, eyes: 140, iris: -180, skull: 61, arms: 139, legs: 60, sweep: -45, hue: -60, seed: 999999, size: 140, span: 60, chest: 140, belly: 60, hips: 139, limbs: 61, trunk: 140, neck: 60, heft: 101 }
const through = (card) => uncarve(carve(inscribe(card)), decipher)
// Seal a changed message again, as a forger would.
function forge(change) {
  const body = change(inscribe({ dragon: bred }).slice(3)),
    seal = checksum(body)
  return [(seal >> 16) & 255, (seal >> 8) & 255, seal & 255, ...body]
}
const noise = (seed) => () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0), seed / 2 ** 32)

test('a card carries every trait of a dragon', () => {
  const list = [bred, edited, ...hatchlings, ...starters, ...bases, ...Array.from({ length: 200 }, (_, i) => generate(i * 4999))]
  list.push({ ...edited, iris: 180, sweep: 45, hue: 60, seed: 0, generation: 0 }, { ...bred, generation: Number.MAX_SAFE_INTEGER })
  for (const mutation of mutations) list.push({ ...bred, mutation })
  for (const k of Object.keys(traits)) for (const i of traits[k].keys()) list.push({ ...bred, [k]: i })
  for (const [k, { min, max, rest }] of Object.entries(knobs)) for (const v of [min, max, rest]) list.push({ ...hatchlings[0], [k]: v })
  for (const dragon of list) assert.deepEqual(through({ dragon }), { dragon })
})
test('a given name travels beside the DNA', () => {
  for (const name of ['Old Smoke', 'Ég', 'דרקון קטן', '🐉🔥 Zed', '龍'.repeat(24), 'WWWWWWWWWWWWWWWWWWWWWWWW']) {
    const card = through({ dragon: bred, name })
    assert.deepEqual(card, { dragon: bred, name })
    assert.ok(!('name' in card.dragon))
  }
  // A name it was born with is not repeated, and stray characters are dropped.
  assert.deepEqual(through({ dragon: hatchlings[0], name: 'Ashling' }), { dragon: hatchlings[0] })
  assert.equal(through({ dragon: bred, name: ' a\n\tb\u0000 ' }).name, 'a b')
  // Only an endless bloodline leaves no room for a long foreign name.
  const eldest = { ...edited, generation: Number.MAX_SAFE_INTEGER, echo: 1, mutation: 'Gilded' }
  assert.deepEqual(through({ dragon: eldest, name: '龍'.repeat(24) }), { dragon: eldest })
  assert.ok(inscribe({ dragon: { ...edited, generation: 30, echo: 1 }, name: '龍'.repeat(24) }).length <= longest)
})
test('damage and impossible dragons are refused', () => {
  const good = inscribe({ dragon: bred })
  for (const message of [[], [0], good.slice(1), good.slice(0, -1), [...good, 1], good.map((b, i) => (i === 5 ? b ^ 1 : b)), Array(30).fill(0)])
    assert.equal(decipher(message), undefined)
  assert.deepEqual(decipher([...good, 0, 0, 0, 0]), { dragon: bred })
  assert.deepEqual(forge((b) => b), good)
  assert.equal(decipher(forge(([a, ...b]) => [(a & 15) | 48, ...b])), 'newer')
  assert.equal(decipher(forge(([a, ...b]) => [(a & 15) | 16, ...b])), 'older')
  // A valid seal does not excuse a trait that does not exist, bytes left over
  // at the end, or a seed out of range.
  assert.equal(decipher(forge((b) => b.map((v, i) => (i === 3 ? 255 : v)))), 'damaged')
  assert.equal(decipher(forge((b) => [...b, 0])), 'damaged')
  assert.equal(decipher(forge((b) => [...b, 7])), 'damaged')
  assert.equal(decipher(forge((b) => [47, 255, 255, ...b.slice(3)])), 'damaged')
  assert.equal(decipher(forge(() => [32])), 'damaged')
  let kept = 0
  const roll = noise(5)
  for (let i = 0; i < 3000; i++) {
    const card = decipher(forge((b) => b.map((v, j) => (j && roll() < 0.2 ? Math.floor(roll() * 256) : v))))
    if (typeof card === 'string') continue
    kept++
    assert.deepEqual(decipher(inscribe(card)), card)
  }
  assert.ok(kept < 300, 'most forgeries fail: ' + kept)
  assert.throws(() => inscribe({ dragon: { ...bred, body: 99 } }))
})
test('teeth mend damage and refuse what is beyond repair', () => {
  const card = { dragon: bred, name: 'Old Smoke' },
    teeth = carve(inscribe(card)),
    roll = noise(9)
  assert.equal(teeth.length, slots.length)
  assert.ok(teeth.every((t) => bites[t]))
  // A thumb hides a stretch of the edge.
  for (let from = 0; from < teeth.length; from += 9) {
    const worn = teeth.map((t, i) => ((i - from + teeth.length) % teeth.length < 34 ? Math.floor(roll() * 16) : t))
    assert.deepEqual(uncarve(worn, decipher), card)
  }
  for (let i = 0; i < 40; i++) assert.equal(uncarve(teeth.map(() => Math.floor(roll() * 16)), decipher), undefined)
  assert.throws(() => carve(Array(longest + 1).fill(1)))
})

// Draw the frame as a camera would see it: turned, tilted, bent, shaded, noisy.
const [W, H] = cardSize
function tone(teeth, x, y) {
  if (x < 0 || y < 0 || x > W || y > H) return 150
  for (const e of eyes) {
    const r = Math.hypot(x - e.x, y - e.y) / eye.unit
    if (r < 4.5) return r < 1.5 || (r > 2.5 && r < 3.5) ? 40 : 225
  }
  const deep = Math.min(x, y, W - x, H - y)
  if (deep < jaw.rim) return 170
  const wide = jaw.cells * jaw.cell
  if (deep > jaw.rim + wide) return 90
  const edge = deep === y ? 0 : deep === W - x ? 1 : deep === H - y ? 2 : 3,
    { across, down, start } = jaw,
    along = [x - start, y - start, W - start - x, H - start - y][edge],
    count = edge % 2 ? down : across,
    pitch = ((edge % 2 ? H : W) - 2 * start) / count,
    n = Math.floor(along / pitch)
  if (n < 0 || n >= count) return 35
  const [outer, inner] = bites[teeth[[0, across, across + down, 2 * across + down][edge] + n]],
    side = Math.abs(along / pitch - n - 0.5),
    cell = (deep - jaw.rim) / jaw.cell
  return side < girth(cell / outer) || side < girth((jaw.cells - cell) / inner) ? 235 : 35
}
function photo(teeth, { width = 700, room = 1.12, angle = 0, tilt = 0, shade = 0, grain = 0, blur = 1, bend = 0, mirror = false, thumb, cover }) {
  const size = Math.round(Math.hypot(width, 1.4 * width) * (angle % Math.PI ? 1.02 : 0.84) * room),
    data = new Uint8ClampedArray(size * size),
    roll = noise(3),
    scale = width / W
  const at = (x, y) => {
    let u = (x - size / 2) * Math.cos(angle) + (y - size / 2) * Math.sin(angle),
      v = (y - size / 2) * Math.cos(angle) - (x - size / 2) * Math.sin(angle)
    const w = 1 + (tilt * v) / size
    u = ((mirror ? -1 : 1) * u) / w / scale + W / 2
    v = v / w / scale + H / 2 + bend * Math.sin((Math.PI * u) / W)
    if (thumb && Math.hypot(u - thumb[0], v - thumb[1]) < thumb[2]) return 175
    if (cover?.(u, v)) return 200
    return tone(teeth, u, v)
  }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      let sum = 0
      for (const i of [-0.33, 0.33]) for (const j of [-0.33, 0.33]) sum += at(x + 0.5 + blur * i, y + 0.5 + blur * j)
      data[y * size + x] = (sum / 4) * (1 - (shade * x) / size) + grain * (roll() - 0.5)
    }
  return { data, width: size, height: size }
}
const cards = [{ dragon: bred, name: 'Old Smoke' }, { dragon: bred, name: '龍'.repeat(24) }]
const see = (card, view) => scan(photo(carve(inscribe(card)), view), (teeth, trust) => uncarve(teeth, decipher, trust))
const views = {
  small: { width: 420 },
  far: { width: 215 },
  large: { width: 1300 },
  tilted: { tilt: 0.3, width: 800 },
  'tilted back': { tilt: -0.3, angle: 0.4, width: 800 },
  shaded: { shade: 0.7 },
  grainy: { grain: 70 },
  mirrored: { mirror: true },
  bent: { bend: 14, width: 900 },
  'a bad photo': { width: 900, tilt: 0.25, angle: 2, shade: 0.5, grain: 50, blur: 3 },
}
for (let i = 0; i < 12; i += 2) views['turned ' + 30 * i] = { angle: (i * Math.PI) / 6, width: 600 }
test('a card is found at any angle, tilted, bent, shaded and small', () => {
  // On an ordinary day every other view shows the card with the long foreign name.
  for (const [i, [name, view]] of mine(Object.entries(views).entries())) for (const card of brief ? [cards[(i >> 1) % 2]] : cards) assert.deepEqual(see(card, view).result, card, name)
  // A thumb over an edge, and one over an eye.
  assert.deepEqual(see(cards[0], { thumb: [0, 1200, 260] }).result, cards[0])
  assert.deepEqual(see(cards[0], { thumb: [1500, 2100, 190] }).result, cards[0])
})
// Out of focus: the average of a wide round neighborhood, twice.
function haze({ data, width, height }, reach) {
  let from = data
  for (const step of [1, width, 1, width]) {
    const to = new Uint8ClampedArray(data.length)
    for (let i = 0; i < from.length; i++) {
      let sum = 0
      for (let k = -reach; k <= reach; k++) sum += from[Math.min(from.length - 1, Math.max(0, i + k * step))]
      to[i] = sum / (2 * reach + 1)
    }
    from = to
  }
  return { data: from, width, height }
}
const reads = (picture, memory) => scan(picture, (teeth, trust) => uncarve(teeth, decipher, trust), memory)
test('a card may fill its picture to the edge', () => {
  // Downloaded cards have nothing around them, and get scaled down on their way.
  const teeth = carve(inscribe(cards[0]))
  for (const width of mine([430, 500, 571, 600, 680, 760, 850, 1071])) {
    const height = Math.round(1.4 * width),
      data = new Uint8ClampedArray(width * height)
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        let sum = 0
        for (const i of [0.25, 0.75]) for (const j of [0.25, 0.75]) sum += tone(teeth, ((x + i) * W) / width, ((y + j) * H) / height)
        data[y * width + x] = sum / 4
      }
    assert.deepEqual(reads({ data, width, height }).result, cards[0], `${width} pixels wide`)
  }
})
once('a card is found out of focus', () => {
  // Half a tooth of blur, as a laptop makes of a card held close.
  for (const [width, reach] of [[400, 2], [600, 3]]) assert.deepEqual(reads(haze(photo(carve(inscribe(cards[0])), { width, grain: 12 }), reach)).result, cards[0], String(width))
})
once('frames that are too poor alone add up', () => {
  // Grain as strong as the picture, and a long name that leaves little to mend with.
  const roll = noise(8),
    memory = remember(),
    still = photo(carve(inscribe(cards[1])), { width: 600 })
  let alone = 0,
    together = 0,
    result
  for (let i = 0; i < 5; i++) {
    const frame = { ...still, data: still.data.map((v) => v + 360 * (roll() - 0.5)) }
    alone += +!!reads(frame).result
    result = reads(frame, memory).result
    together += +!!result
  }
  assert.ok(alone <= 1 && together >= 3, `${alone} alone, ${together} together`)
  assert.deepEqual(result, cards[1])
  // A new card in front of the camera takes over.
  const next = { dragon: edited, name: 'Zed' }
  for (let i = 0; i < 4; i++) result = reads(photo(carve(inscribe(next)), { width: 600 }), memory).result
  assert.deepEqual(result, next)
})
test('places known to be wrong cost half as much to mend', () => {
  const data = Array.from({ length: 30 }, (_, i) => (i * 37) & 255),
    whole = [...data, ...parityOf(data, 20)],
    spoil = (places) => whole.map((v, i) => (places.includes(i) ? v ^ (i + 1) : v))
  const places = Array.from({ length: 18 }, (_, i) => (i * 7 + 2) % 50)
  const row = spoil(places)
  assert.ok(!mend(row.slice(), 20))
  assert.ok(mend(row, 20, places))
  assert.deepEqual(row, whole)
  // Known and unknown together, and one wrongly suspected.
  const mixed = spoil(places.slice(0, 13))
  assert.ok(mend(mixed, 20, [...places.slice(0, 9), 49]))
  assert.deepEqual(mixed, whole)
  assert.ok(!mend(spoil(places), 20, places.slice(0, 12)))
})
test('other pictures hold no card', () => {
  const none = () => undefined,
    roll = noise(2)
  const nothing = { seen: false, marks: [] }
  assert.deepEqual(scan({ data: new Uint8Array(40000).fill(200), width: 200, height: 200 }, none), nothing)
  // Grain may hold a round speck or two, but never a card.
  const speckled = scan({ data: Uint8Array.from({ length: 90000 }, () => roll() * 256), width: 300, height: 300 }, none)
  assert.deepEqual([speckled.seen, speckled.ring], [false, undefined])
  assert.deepEqual(scan({ data: new Uint8Array(1), width: 1, height: 1 }, none), nothing)
  // Too much is hidden to say which dragon it was, but it was a card.
  const { result, seen } = see(cards[1], { thumb: [0, 1000, 420] })
  assert.equal(result, undefined)
  assert.ok(seen)
  // Hands over both long sides, and the same eyes around no teeth at all.
  const covered = (cover) => see(cards[1], { width: 520, cover })
  const sides = covered((u, v) => (u < 130 || u > W - 130) && v > 150 && v < H - 150)
  assert.deepEqual([sides.result, sides.seen], [undefined, true])
  assert.ok(!covered((u, v) => (u > 150 && u < W - 150) || (v > 150 && v < H - 150)).seen)
})
