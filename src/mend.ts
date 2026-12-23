// Reed and Solomon's code: extra bytes that repair a row in which some went
// missing or came out wrong. Arithmetic is in the field of 256 elements.
const exp = new Uint8Array(510),
  log = new Uint8Array(256)
for (let i = 0, x = 1; i < 255; i++) {
  exp[i] = exp[i + 255] = x
  log[x] = i
  x = (x << 1) ^ (x & 128 ? 0x11d : 0)
}
const mul = (a: number, b: number) => (a && b ? exp[log[a] + log[b]] : 0)
const inverse = (a: number) => exp[255 - log[a]]
const evaluate = (poly: number[], x: number) => poly.reduce((sum, c) => mul(sum, x) ^ c, 0)

export function parityOf(data: number[], n: number) {
  let divisor = [1]
  for (let i = 0; i < n; i++) divisor = [...divisor, 0].map((c, j) => c ^ mul(divisor[j - 1] ?? 0, exp[i]))
  const rest = [...data, ...Array<number>(n).fill(0)]
  for (let i = 0; i < data.length; i++) {
    const lead = rest[i]
    if (lead) for (let j = 1; j <= n; j++) rest[i + j] ^= mul(divisor[j], lead)
  }
  return rest.slice(data.length)
}
// Repair a row in place. `lost` lists places known to be unreliable: each costs
// one spare byte, while a mistake nobody pointed out costs two. Answers false
// when that is more than there are.
export function mend(row: number[], parity: number, lost: number[] = []) {
  const signs = Array.from({ length: parity }, (_, i) => evaluate(row, exp[i]))
  if (signs.every((s) => !s)) return true
  if (lost.length > parity) return false
  // Berlekamp and Massey: the shortest recurrence that explains the errors,
  // starting from the ones already known.
  const known = lost.length
  let locator = [1]
  for (const i of lost) {
    const x = exp[row.length - 1 - i]
    locator = [...locator, 0].map((c, j) => c ^ mul(locator[j - 1] ?? 0, x))
  }
  let last = locator,
    count = known,
    gap = 1,
    scale = 1
  for (let n = known; n < parity; n++) {
    let delta = signs[n]
    for (let i = 1; i <= count; i++) delta ^= mul(locator[i] ?? 0, signs[n - i])
    if (!delta) {
      gap++
      continue
    }
    const factor = mul(delta, inverse(scale)),
      before = locator
    const shifted = [...Array<number>(gap).fill(0), ...last.map((c) => mul(c, factor))]
    locator = Array.from({ length: Math.max(before.length, shifted.length) }, (_, i) => (before[i] ?? 0) ^ (shifted[i] ?? 0))
    if (2 * count <= n + known) {
      count = n + 1 - count + known
      last = before
      scale = delta
      gap = 1
    } else gap++
  }
  if (2 * count - known > parity) return false
  const value = Array.from({ length: parity }, (_, i) => {
    let c = 0
    for (let j = 0; j <= Math.min(i, count); j++) c ^= mul(locator[j] ?? 0, signs[i - j])
    return c
  })
  const at = (poly: number[], x: number) => evaluate([...poly].reverse(), x)
  const slope = locator.slice(0, count + 1).map((_, i) => (i % 2 ? 0 : (locator[i + 1] ?? 0)))
  let mended = 0
  for (let i = 0; i < row.length; i++) {
    const x = exp[row.length - 1 - i],
      back = inverse(x)
    if (at(locator, back)) continue
    const steep = at(slope, back)
    if (!steep) return false
    row[i] ^= mul(x, mul(at(value, back), inverse(steep)))
    mended++
  }
  return mended === count && signs.every((_, i) => !evaluate(row, exp[i]))
}
