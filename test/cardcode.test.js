import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bases, generate, hatchlings, knobs, mutations, starters, traits } from '../src/dna.ts'
import { checksum, decipher, inscribe } from '../src/cardcode.ts'
import { alphabet, decode, encode } from '../src/qr.ts'
import { scan } from '../src/scan.ts'

const bred = { ...generate(4711), generation: 6, echo: 2, mutation: 'Twin tails' }
const edited = { ...hatchlings[1], muzzle: 60, eyes: 140, iris: -180, skull: 61, arms: 139, legs: 60, sweep: -45, hue: -60, seed: 999999, size: 140, span: 60 }
const through = (card) => decipher(decode(encode(inscribe(card))))
// Seal a changed text again, as a forger would.
function forge(change) {
  const digits = [...inscribe({ dragon: bred }).slice(10)].map((c) => alphabet.indexOf(c)),
    bytes = []
  for (let i = 0; i < digits.length; i += 3) {
    const [a, b, c] = digits.slice(i, i + 3)
    if (c === undefined) bytes.push(a + 45 * b)
    else bytes.push((a + 45 * b + 2025 * c) >> 8, (a + 45 * b + 2025 * c) & 255)
  }
  const body = change(bytes.slice(0, -3)),
    seal = checksum(body)
  const all = [...body, (seal >> 16) & 255, (seal >> 8) & 255, seal & 255]
  let text = 'DRAGONLAB:'
  for (let i = 0; i < all.length; i += 2) {
    const pair = i + 1 < all.length
    let n = pair ? all[i] * 256 + all[i + 1] : all[i]
    for (let j = pair ? 3 : 2; j--; n = Math.floor(n / 45)) text += alphabet[n % 45]
  }
  return text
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
})
test('strangers, damage and impossible dragons are refused', () => {
  const good = inscribe({ dragon: bred })
  for (const text of ['', 'HELLO', 'https://example.com', good.slice(1)]) assert.equal(decipher(text), 'stranger')
  for (const text of ['DRAGONLAB:', 'DRAGONLAB:A', good.slice(0, -1), good + '0', good + '00', good + '000', good + '0'.repeat(400), good.replace(/.$/, (c) => (c === '1' ? '2' : '1')), good.replace(/.$/, 'a')])
    assert.equal(decipher(text), 'damaged', text.slice(0, 80))
  assert.equal(forge((b) => b), good)
  assert.equal(decipher(forge(([a, ...b]) => [(a & 15) | 32, ...b])), 'newer')
  // A valid seal does not excuse a trait that does not exist, bits left over at
  // the end, or a seed out of range.
  assert.equal(decipher(forge((b) => b.map((v, i) => (i === 3 ? 255 : v)))), 'damaged')
  assert.equal(decipher(forge((b) => [...b, 0])), 'damaged')
  assert.equal(decipher(forge((b) => [31, 255, 255, ...b.slice(3)])), 'damaged')
  assert.equal(decipher(forge(() => [16])), 'damaged')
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
test('the code mends damage and refuses what is beyond repair', () => {
  const text = inscribe({ dragon: bred }),
    code = encode(text),
    roll = noise(9)
  assert.equal(code.size, 37)
  const spoil = (n) => {
    const dark = code.dark.slice()
    for (let i = 0; i < n; i++) dark[Math.floor(roll() * dark.length)] ^= 1
    return decode({ size: 37, dark })
  }
  for (let i = 0; i < 40; i++) assert.equal(spoil(30), text)
  for (let i = 0; i < 40; i++) assert.ok([undefined, text].includes(spoil(400)))
  assert.equal(encode('lower case'), undefined)
  assert.equal(encode('A'.repeat(400)), undefined)
})

// Draw the code as a camera would see it: turned, tilted, shaded and noisy.
function photo(code, { size = 480, scale = 5, angle = 0, tilt = 0, shade = 0, grain = 0, blur = 1, mirror = false }) {
  const data = new Uint8ClampedArray(size * size),
    roll = noise(3)
  const at = (x, y) => {
    let u = (x - size / 2) * Math.cos(angle) + (y - size / 2) * Math.sin(angle),
      v = (y - size / 2) * Math.cos(angle) - (x - size / 2) * Math.sin(angle)
    const w = 1 + (tilt * v) / size
    u = (mirror ? -1 : 1) * u / w / scale + code.size / 2
    v = v / w / scale + code.size / 2
    if (u < 0 || v < 0 || u >= code.size || v >= code.size) return 228
    return code.dark[Math.floor(v) * code.size + Math.floor(u)] ? 52 : 228
  }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      let sum = 0
      for (const i of [-0.4, 0, 0.4]) for (const j of [-0.4, 0, 0.4]) sum += at(x + 0.5 + blur * i, y + 0.5 + blur * j)
      data[y * size + x] = (sum / 9) * (1 - (shade * x) / size) + grain * (roll() - 0.5)
    }
  return { data, width: size, height: size }
}
test('a code is found at any angle, tilted, shaded and small', () => {
  const text = inscribe({ dragon: bred }),
    long = inscribe({ dragon: bred, name: '龍'.repeat(24) })
  for (const t of [text, long]) {
    const code = encode(t)
    for (let i = 0; i < 24; i++) assert.equal(scan(photo(code, { angle: (i * Math.PI) / 12 })).text, t, 'turned ' + i)
    for (const view of [{ scale: 2.4 }, { scale: 9, size: 640 }, { tilt: 0.35 }, { tilt: -0.35, angle: 0.4 }, { shade: 0.7 }, { grain: 70 }, { mirror: true }, { scale: 6, tilt: 0.3, angle: 2, shade: 0.5, grain: 50, blur: 3, size: 560 }])
      assert.equal(scan(photo(code, view)).text, t, JSON.stringify(view))
  }
  const blank = { data: new Uint8Array(40000).fill(200), width: 200, height: 200 }
  assert.deepEqual(scan(blank), { seen: false })
  const roll = noise(2)
  assert.equal(scan({ data: Uint8Array.from({ length: 90000 }, () => roll() * 256), width: 300, height: 300 }).text, undefined)
  assert.equal(scan({ data: new Uint8Array(1), width: 1, height: 1 }).text, undefined)
})
