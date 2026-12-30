import * as T from 'three'
import type { GazeInput } from './eyes.ts'
import { accents } from './sparks.ts'
import { sculptAdult } from './adult.ts'
import type { Motion } from './gestures.ts'
import { turn } from './shape.ts'
import type { Materials } from './mesh.ts'
import { tintInfant } from './coats.ts'
import { coats, knob, maturity, swatches, type DNA } from './dna.ts'

const hex = (s: string) => new T.Color('#' + s)
export function style(d: DNA) {
  const coat =
    d.body === 10 && d.element === 2
      ? ['373849', '777883', 'aaa8a8', 'ded6cb', '948379', 'ff9926', '212331']
      : d.body === 11 && d.element === 4
        ? ['154975', '247eae', '69b4d9', 'fff1e2', '92ccec', '23abd0', '143558']
        : d.body === 12 && d.element === 1
          ? ['6c3317', 'ad6628', 'e6a154', 'fff0cd', 'e1a74f', 'ffae21', '43211c']
          : swatches[d.element]
  const [dark, skin, light, belly, accent, iris, ink] = coat.map((s) => turn(hex(s), d.hue))
  const gold = hex('ffbd54'),
    white = hex('fffbea'),
    black = hex('100c22')
  if (d.body >= 10 && !maturity(d)) {
    if (d.body === 10 && d.element === 2) {
      skin.lerp(hex('786e68'), 0.41)
      dark.lerp(hex('292323'), 0.63)
    }
    if (d.body === 12 && d.element === 1) skin.lerp(hex('985326'), 0.49)
    iris.offsetHSL(d.element === 4 ? 0 : -0.019, 0.035, -0.055)
  }
  const mature = maturity(d)
  // Shift the pigments with age while preserving inherited hue and echo.
  if (mature) {
    const tones =
      d.body === 10 && d.element === 1
        ? ['451717', 'a73b23', 'd56c48', 'd58b52', 'ff7426', 'ff790d', '241319']
        : d.body === 12 && d.element === 3
          ? ['291c41', '664180', 'aa78d7', 'e1c4ff', 'a367fb', 'c457ff', '190e24']
          : d.body === 11 && d.element === 4
            ? ['103754', '287fae', '8bd0e8', 'c0d1c5', '5cedff', '3fccff', '081829']
            : undefined
    if (tones)
      [dark, skin, light, belly, accent, iris, ink].forEach((color, i) =>
        color.lerp(hex(tones[i]).offsetHSL(d.hue / 360, 0, 0), mature),
      )
    else
      [dark, skin, light, belly].forEach((color) => color.offsetHSL(0, -0.09 * mature, -0.035 * mature))
  }
  if (d.echo !== undefined && d.echo !== d.element) {
    const echo = swatches[d.echo]
    iris.copy(hex(echo[2]))
    accent.lerp(hex(echo[4]), 0.57)
    dark.lerp(hex(echo[0]), 0.44)
  }
  // What a coat fades into: a color its element does not wear already.
  const flare = turn(hex(['ff6f9c', 'c23a9a', 'b27cf4', 'ff7fc4', 'ff7a5c'][d.element]), d.hue)
  tintInfant(d, { dark, skin, light, belly, accent, iris, ink })
  if (coats.includes(d.mutation as (typeof coats)[number])) flare.lerp(accent, 0.6)
  iris.offsetHSL(knob(d, 'iris') / 360, 0, 0)
  return { dark, skin, light, belly, accent, iris, ink, flare, gold, white, black }
}
export type Style = ReturnType<typeof style>

// Every dragon wears the sculpted skin, from the egg on. `up` stands a body on
// its feet that is sculpted sitting.
export function dragon(d: DNA, materials: Materials, preview = false, up = false) {
  const c = style(d)
  // Iris pigment set by hand or by an echo must not leak into the young coat.
  const infant = style({ ...d, generation: 0, echo: undefined, iris: undefined })
  const { wings, glows, ...model } = sculptAdult(d, c, infant, materials, preview, up)
  const sparks = accents(d, materials, model.torso, model.head, wings, 0.3)
  const pose = (t: number, gaze?: GazeInput, motion?: Motion) => {
    model.pose(t, gaze, motion)
    sparks.update(t)
  }
  return { ...model, wings, pose, accents: sparks.all, glows }
}
