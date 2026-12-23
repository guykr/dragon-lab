// Building dragons is what makes the unit tests slow, so test/run.js spreads the
// heavy files over several processes. Each takes every nth item of its lists.
// Without PART, as in `npm test`, one process takes them all.
import { test } from 'node:test'
const [part, of] = (process.env.PART ?? '0/1').split('/').map(Number)

export const mine = (list) => {
  const all = [...list]
  if (all.length < of) throw Error(`${all.length} items are too few for ${of} parts`)
  return all.filter((_, i) => i % of === part)
}
// For a test that has nothing to divide, in a file that is.
export const once = part ? () => {} : test
// The everyday run looks at a few telling dragons, the full one at all of them.
export const brief = !!process.env.EVERYDAY
