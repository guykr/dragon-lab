import { level, type DNA } from '../dna.ts'
import { caldera } from './bodies/caldera.ts'
import { drake } from './bodies/drake.ts'
import { elderwood } from './bodies/elderwood.ts'
import { gryphon } from './bodies/gryphon.ts'
import { ironback } from './bodies/ironback.ts'
import { leviathan } from './bodies/leviathan.ts'
import { prismantis } from './bodies/prismantis.ts'
import { skipper } from './bodies/skipper.ts'
import { starcoil } from './bodies/starcoil.ts'
import { sunmane } from './bodies/sunmane.ts'
import { wolfkin } from './bodies/wolfkin.ts'
import { wyrm } from './bodies/wyrm.ts'
import { wyvern } from './bodies/wyvern.ts'
import { classic } from './heads/classic.ts'
import { eastern } from './heads/eastern.ts'
import { griffin } from './heads/griffin.ts'
import { lynx } from './heads/lynx.ts'
import type { HeadPlan, Plan } from './types.ts'

// In the order of the body and face genes.
export const plans: Plan[] = [
  drake,
  wyvern,
  wyrm,
  ironback,
  starcoil,
  prismantis,
  sunmane,
  leviathan,
  caldera,
  elderwood,
  wolfkin,
  skipper,
  gryphon,
]
export const heads: HeadPlan[] = [classic, griffin, lynx, eastern]

// Hatchlings keep the modular model in dragon.ts. Everyone older is sculpted.
export const sculpted = (d: DNA) => level(d) > 1
