import * as T from 'three'
import { tintGrown } from '../coats.ts'
import { knob, type DNA } from '../dna.ts'
import { mixC, type Rgb } from '../plating.ts'
import { turn } from '../shape.ts'
import type { Style } from '../dragon.ts'
import type { Palette, Plan, Tones } from './types.ts'
import { nursery } from './youth.ts'

export const rgb = (color: T.Color): Rgb => [color.r, color.g, color.b]
export const hex = (s: string) => rgb(new T.Color('#' + s))

// One restrained pigment set per element, tuned under the studio lights.
// A lineage can replace any of them with its own native colors.
export const elements: Tones[] = [
  {
    skin: '3d6b3f',
    deep: '1a3322',
    warm: '7a9c4e',
    belly: 'c9bb86',
    shade: '5c5a36',
    horn: '7d6343',
    tip: 'c3cf86',
    claw: '3b3226',
    web: '6f9a4a',
    bone: '46603a',
    glow: 'ff8fb4',
    eye: 'e8a52c',
  },
  {
    skin: '7a3022',
    deep: '33160f',
    warm: 'b85a30',
    belly: 'b9925f',
    shade: '4f3422',
    horn: '6e5f50',
    tip: 'd19260',
    claw: '3a322c',
    web: 'a04419',
    bone: '6a3022',
    glow: 'ff7a1c',
    eye: 'ff7c1a',
  },
  {
    skin: '5f8fb8',
    deep: '27425f',
    warm: 'a9cde2',
    belly: 'dbe6ec',
    shade: '71879e',
    horn: '93a8bb',
    tip: 'e9f8ff',
    claw: '4a5563',
    web: '86bbdc',
    bone: '5480a8',
    glow: '9fe8ff',
    eye: '86d6ff',
  },
  {
    skin: '584080',
    deep: '241a40',
    warm: '8f70b4',
    belly: 'a78fc2',
    shade: '4a386b',
    horn: '9a6b34',
    tip: 'cdb0ea',
    claw: '332c3d',
    web: '66479a',
    bone: '41316a',
    glow: 'a45cff',
    eye: 'a13cff',
  },
  {
    skin: '2c70a8',
    deep: '123a5c',
    warm: '58a6d4',
    belly: '9fc4cf',
    shade: '44747f',
    horn: '8f9cb2',
    tip: 'acd9ef',
    claw: '45464c',
    web: '56a8cc',
    bone: '3a7fa8',
    glow: '7fdcff',
    eye: '3f8fe8',
  },
]

const keratin = new Set(['horn', 'claw'])
function pigments(tones: Tones, hue: number) {
  const out = {} as Palette & { eye: Rgb }
  for (const key of Object.keys(tones) as (keyof Tones)[])
    // Horn and claw stay neutral while an edited or inherited hue turns the rest.
    out[key] = rgb(turn(new T.Color('#' + tones[key]), keratin.has(key) ? 0 : hue))
  return out
}
// Cubs keep the hatchling's colors and settle into their own with age. An echo
// from the wing donor colors the wings, tail tip and eyes.
export function dye(d: DNA, plan: Plan, age: number, infant: Style) {
  const own = pigments({ ...elements[d.element], ...plan.tones?.[d.element] }, d.hue - (plan.hue ?? 0))
  nursery(own, infant, plan, 1 - age)
  const trim = { ...own }
  if (d.echo !== undefined && d.echo !== d.element) {
    const other = pigments(elements[d.echo], d.hue)
    for (const key of ['web', 'bone', 'tip', 'warm', 'skin', 'glow'] as const)
      trim[key] = mixC(own[key], other[key], key === 'skin' ? 0.55 : 0.72)
    own.tip = mixC(own.tip, other.tip, 0.35)
    own.eye = mixC(own.eye, other.eye, 0.8)
  }
  tintGrown(d, own)
  tintGrown(d, trim)
  const iris = knob(d, 'iris')
  const eye = iris ? rgb(new T.Color(...own.eye).offsetHSL(iris / 360, 0, 0)) : own.eye
  return { palette: own as Palette, trim: trim as Palette, eye }
}
