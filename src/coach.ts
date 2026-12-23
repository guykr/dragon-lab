import type { Mark, Point } from './scan.ts'
import { cardSize, eye } from './teeth.ts'

// Turns what the camera makes out into one plain hint at a time for whoever is
// holding the card. Sizes are in pixels of the camera picture.
export type Sight = {
  // Corner eyes in view, and the four corners once they belong to a card.
  marks: Mark[]
  ring?: Point[]
  // What is wrong with a card that could be read.
  trouble?: string
  // The card is out of focus.
  soft?: boolean
  // How bright the picture is, 0 to 255, and how wide a card just fits in it.
  light: number
  room: number
}
// Steps: 0 hold up a card, 1 show its corners, 2 hold it still.
export type Advice = { step: 0 | 1 | 2; tip: string; corners: Point[]; whole: boolean }

const small = 190, // Narrower cards than this are hard to read.
  dim = 38,
  dwell = 1100, // Time to read a hint before the next one replaces it.
  memory = 450 // A corner that flickers for a moment is still there.
const searching = [
  'Move the card back until it looks sharp',
  'Show the front, the side with the dragon',
  'Bring the card a little closer',
  'Find a brighter spot, without glare',
]
const steady = ['Tilt it a little, away from the light', 'Keep fingers off the teeth around the edge', 'Move it slowly closer or farther away']
const turnTaking = (tips: string[], time: number) => tips[Math.floor(time / 3500) % tips.length]

export function coach(start: number) {
  let advice: Advice = { step: 0, tip: 'Hold up your dragon card', corners: [], whole: false }
  let changed = -Infinity,
    // When the last card, and the last single corners, came into view.
    whole: { since: number; last: number; ring: Point[] } | undefined,
    some: { last: number; marks: Mark[] } | undefined,
    alone = start
  return ({ marks, ring, trouble, soft, light, room }: Sight, now: number): Advice => {
    if (ring) whole = { since: whole?.since ?? now, last: now, ring }
    else if (whole && now - whole.last > memory) whole = undefined
    // More than four round marks are something else, such as a pattern.
    if (marks.length && marks.length <= 4) some = { last: now, marks }
    else if (some && now - some.last > memory) some = undefined
    if (whole || some) alone = now

    let step: Advice['step'] = 0,
      tip = advice.tip
    if (whole) {
      const [a, b] = whole.ring,
        far = Math.hypot(a.x - b.x, a.y - b.y) < small
      // Holding still counts from where the card is close enough.
      if (far) whole.since = now
      const held = now - whole.since
      step = 2
      if (trouble) tip = trouble
      else if (far) tip = 'Bring it a little closer'
      else if (soft && held > 700) tip = 'Move it back until it looks sharp'
      else tip = held < 2500 ? 'Got it! Hold still…' : turnTaking(steady, held - 2500)
    } else if (some) {
      const unit = some.marks.reduce((n, m) => n + m.unit, 0) / some.marks.length
      const across = (unit / eye.unit) * cardSize[0]
      step = 1
      if (some.marks.length > 2 && across < 1.2 * small) tip = 'Bring it a little closer'
      else if (some.marks.length === 4) tip = 'Almost! Hold it still'
      else if (across > room) tip = 'Move it back until all four corners show'
      else tip = 'Show all four corners'
    } else if (light < dim) tip = 'It’s too dark here. Find a brighter spot'
    else if (now - alone > 5000) tip = turnTaking(searching, now - alone - 5000)
    else tip = 'Hold up your dragon card'

    // Good news comes at once, anything else waits until the last hint was read.
    if (tip !== advice.tip && (step > advice.step || now - changed > dwell)) changed = now
    else tip = advice.tip
    return (advice = { step, tip, corners: whole?.ring ?? some?.marks ?? [], whole: !!whole })
  }
}
