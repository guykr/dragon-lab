import type { DNA } from './dna.ts'

// Adult landmarks in model space. Height is measured from the ground.
// One row per inherited skeleton. The element and appendage genes stay independent.
function plan(
  reach: number,
  height: number,
  skull: number,
  breast: number,
  stance: number,
  wingLift: number,
  spread: number,
) {
  return { reach, height, skull, breast, stance, wingLift, spread }
}
const plans = [
  plan(2.16, 3.2, 0.79, 0.84, 0.23, 0.22, 1.15), // Drake
  plan(2.55, 2.79, 0.74, 0.8, 0.21, -0.03, 1.21), // Wyvern
  plan(2.26, 3.7, 0.72, 0.61, 0.19, 0.12, 0.94), // Wyrm
  plan(2.58, 1.69, 0.89, 0.96, 0.34, 0, 0.77), // Ironback
  plan(2.99, 3.76, 0.68, 0.5, 0.12, 0.18, 1), // Starcoil
  plan(2.17, 1.73, 0.66, 0.55, 0.42, 0.17, 1.18), // Prismantis
  plan(2.46, 2.38, 0.8, 0.84, 0.23, 0.05, 1.1), // Sunmane
  plan(2.99, 2.02, 0.95, 0.71, 0.17, 0.07, 1.26), // Leviathan
  plan(2.68, 1.87, 0.87, 1, 0.31, -0.08, 1.2), // Caldera
  plan(2.37, 2.17, 0.91, 0.92, 0.29, 0.19, 1.07), // Elderwood
  plan(2.46, 2.18, 0.79, 1.04, 0.4, 0.078, 1.27), // Wolfkin
  plan(1.46, 4.08, 0.766, 0.9, 0.24, 0.23, 0.8), // Skipper
  plan(1.78, 4.27, 0.81, 0.78, 0.19, 0.34, 1.06), // Gryphon
]
export const adultPlan = (d: DNA) => plans[d.body]
