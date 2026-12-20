import { upperLimb } from './torso.ts'
import type { Sculpt } from './sculpt.ts'
import { Part, plus, lerp, type V } from './mesh.ts'
import type { Style } from './dragon.ts'

// All pads and knuckles are part of the continuous body field. Leave the
// narrowest blend at the distal joints to keep a valley between digits.
export function paw(
  field: Sculpt,
  part: Part,
  c: Style,
  at: V,
  age: number,
  body: number,
  back: boolean,
) {
  const wolf = body === 10,
    swimmer = body === 11
  const size = (1 + age * (wolf ? 0.78 : 0.44)) * (back && !swimmer ? 0.93 : 1)
  const side = Math.sign(at[2])
  const stride = (swimmer ? 0.302 : wolf ? 0.226 : 0.246) * size
  const spread = (swimmer ? 0.21 : wolf ? 0.204 : 0.188) * size
  const rise = 0.133 + (wolf ? 0.099 : 0.071) * age
  const reach = (swimmer ? 0.164 : wolf ? 0.146 : 0.154) * size
  field.oval(at, [(swimmer ? 0.323 : 0.243) * size, 0.18 + 0.041 * age, spread * 1.29], 0.082)
  for (let j = -1; j <= 1; j++) {
    const outside = Math.abs(j)
    const toe: V = [at[0] - stride + outside * size * 0.054, rise - 0.009 * outside, at[2] + j * spread]
    const knuckle = lerp(at, toe, 0.71)
    knuckle[1] += (wolf ? 0.052 : 0.041) * size + age * 0.042
    field.oval(knuckle, [reach * 0.87, rise * 0.9, spread * (0.504 + 0.041 * age)], 0.044)
    field.oval(toe, [reach, rise * (wolf ? 1.046 : 1), spread * (j ? 0.512 : 0.568)], 0.022)
    // A gently domed cuticle follows the toe. Turn the outer nails away
    // from the center and let the tip curl down just above the ground.
    const turn = j * (0.044 + 0.042 * age) + 0.013 * side
    const length = reach + (wolf ? 0.052 : swimmer ? 0.051 : 0.083) * size + 0.208 * age
    const root = 0.046 * size + (wolf ? 0.082 : 0.047) * age
    part.tube(
      [
        plus(toe, [-reach * 0.44, -0.023, 0]),
        plus(toe, [-reach * 0.85, -0.022 + age * 0.033, turn * 0.29]),
        plus(toe, [-length * 0.794, -0.051 + 0.012 * age, turn * 0.77]),
        [toe[0] - length, 0.009, toe[2] + turn],
      ],
      [root * 0.87, root, root * 0.624, 0.006],
      [
        c.ink,
        c.dark,
        c.dark.clone().lerp(c.belly, wolf ? 0.078 : 0.16),
        c.belly.clone().lerp(c.dark, 0.35),
      ],
      0.81,
      [0, 0, 1],
      age > 0.4 ? 'horn' : 'satin',
      12,
      16,
    )
  }
}

// The swimmer holds its hands in front of the belly. Rotate the wrist
// inward and stagger the bent fingers so the palm reads in profile.
export function forelimb(field: Sculpt, part: Part, c: Style, side: number, age: number) {
  const local = (x: number, y: number, z: number): V => [x, y, z * side]
  const shoulder = local(-0.31 - 0.56 * age, 1.59 + 1.317 * age, 0.604 + 0.141 * age)
  const elbow = local(-0.37 - 0.21 * age, 1.316 + 0.648 * age, 0.811 + 0.375 * age)
  const wrist = local(-0.694 - 0.557 * age, 1.222 + 0.31 * age, 0.876 + 0.462 * age)
  const hand = local(-0.788 - 0.641 * age, 1.158 + 0.182 * age, 0.824 + 0.477 * age)
  if (age >= 0.3) field.fuse(upperLimb(shoulder, elbow, side, 0.353, false, age), 1, 0.183)
  else field.oval(shoulder, [0.268 + 0.13 * age, 0.318 + 0.156 * age, 0.245 + 0.155 * age], 0.159)
  field.stroke(
    [shoulder, elbow, lerp(elbow, wrist, 0.46), wrist, hand],
    [
      0.251 + 0.122 * age,
      0.192 + 0.11 * age,
      0.185 + 0.089 * age,
      0.112 + 0.068 * age,
      0.122 + 0.098 * age,
    ],
    0.074,
  )
  if (age > 0.2) {
    const deltoid = plus(shoulder, [0.047, -0.145, 0.127 * side])
    const biceps = plus(lerp(shoulder, elbow, 0.54), [-0.135, 0.048, 0.046 * side])
    field.stroke([deltoid, biceps, elbow], [0.311 * age, 0.289 * age, 0.213 * age], 0.094)
    const tendon = plus(lerp(elbow, wrist, 0.39), [-0.066, 0.023, 0.105 * side])
    field.stroke([elbow, tendon, wrist], [0.214 * age, 0.239 * age, 0.124 * age], 0.071)
  }
  field.oval(hand, [0.147 + 0.064 * age, 0.134 + 0.041 * age, 0.193 + 0.05 * age], 0.058)
  for (let j = -1; j <= 1; j++) {
    const length = (1.08 - 0.188 * Math.abs(j)) * (1 + 0.53 * age)
    const joint = plus(hand, local(-0.094 * length, -0.078 * length, 0.116 * j * (1 + 0.762 * age)))
    const digit = plus(
      joint,
      local((-0.057 + 0.033 * age) * length, -0.126 * length, (0.013 + 0.028 * age) * j - 0.024),
    )
    field.oval(joint, [0.091 + 0.047 * age, 0.095 + 0.052 * age, 0.068 + 0.028 * age], 0.026)
    field.oval(digit, [0.067 + 0.031 * age, 0.076 + 0.046 * age, 0.056 + 0.022 * age], 0.02)
    part.tube(
      [
        joint,
        digit,
        plus(digit, local(-0.041, -0.056, 0.004 * j - 0.012)),
        plus(digit, local(-0.063 + 0.092 * age, -0.109 - 0.195 * age, 0.014 * j - 0.046 - 0.055 * age)),
      ],
      [0.031, 0.051 + 0.037 * age, 0.039 + 0.028 * age, 0.003],
      [c.skin, c.ink, c.dark, c.belly],
      0.88,
      [0, 0, 1],
      'satin',
      9,
      11,
    )
  }
}
