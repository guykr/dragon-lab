import type { Sample } from '../field.ts'
import type { V } from '../mesh.ts'
import { clamp, dim, mixC, step, type Rgb } from '../plating.ts'
import { PART, type Kit } from './types.ts'

// Fur that a lineage keeps for life. Cubs wear it all over. As they grow it draws
// back to the places the plan names, and the locks shorten toward the edge so
// fur runs out into scales instead of stopping at a line.

// Above zero the skin grows fur, longer as the value rises. Below it is hide.
export function coverage(kit: Kit) {
  const { plan, youth, k } = kit
  const { pelt } = plan
  if (!pelt) return () => -1
  const sx = k * (1 - 0.32 * youth),
    sy = k * (1 - 0.38 * youth),
    lead = step(youth, 0.53, 0.65),
    cub = 1.9 * step(youth, 0.12, 0.8) + 2.4 * step(kit.cub, 0.1, 0.4) + 1.1 * lead
  // At level three only the shins and feet turn to hide. Later the coat draws back.
  const least = kit.cub ? -3 : -2.2 - 1e3 * (1 - lead)
  return (p: V, s: Sample) => {
    // Paws and shins are bare once the first down is gone.
    if (s.part === PART.paw) return kit.cub ? 0.2 : -1
    const x = p[0] / sx + plan.x0,
      y = plan.ground - p[1] / sy
    const ragged = 0.13 * Math.sin(p[0] * 9.1 + 2 * Math.sin(p[1] * 5.3)) + 0.1 * Math.sin(p[1] * 13 + p[2] * 11)
    const shin = s.part === PART.limb && !kit.cub ? step(y, plan.ground - 78, plan.ground - 38) : 0
    return Math.min(1, Math.max(least, pelt.grown(x, y, s)) + cub) - 1.6 * shin + ragged
  }
}

// Level three wears the most fur of all, so each strand bends in fewer places there.
export const bridging = ({ plan, youth, cub }: Kit) => !!plan.pelt && !cub && step(youth, 0.53, 0.65) > 0

// Two-tone locks, dark at the root.
export const lock =
  (root: Rgb, tip: Rgb) =>
  (t: number, x: number, tone: number): Rgb =>
    dim(mixC(root, tip, step(t, 0.05, 1) * (0.55 + 0.45 * tone)), (0.88 + 0.24 * tone) * (0.94 + 0.12 * x))
// Length of the locks where `coverage` has that value.
export const furry = (value: number) => clamp(0.4 + 0.75 * value, 0.35, 1.1)

// Feathers of a chick come in three tones: dark brown, gold and cream.
export const plumes = ({ palette: P }: Kit) => {
  const dark = mixC(P.deep, P.skin, 0.42),
    gold = mixC(mixC(P.skin, P.warm, 0.6), P.glow, 0.28),
    cream = mixC(P.belly, P.tip, 0.35)
  return (tone: number): Rgb => (tone < 0.3 ? mixC(dark, P.skin, tone) : tone > 0.88 ? cream : mixC(P.skin, gold, (tone - 0.3) / 0.58))
}
