// How much detail the live view draws, from everything down to what an old phone can turn
// smoothly. Nothing here touches a dragon: its DNA, its shape and every still stay the same.
export interface Tier {
  ratio: number // most canvas pixels per page pixel
  far: boolean // with all of the dragon in view, the lists of `thin.ts` that stray by less than a pixel
  leanShadow: boolean // a coarser one for the shadow
  leanBody: boolean // and shorter ones for a close-up too
  hairs: number // on every guide, see `groom.ts`. Without any the strips below carry the coat
  leanHairs: boolean
  afar: number // how much farther away the skin is shaded, see `scales.ts`
  slowShadow: boolean // the shadow follows on every other frame
}
export const tiers: readonly Tier[] = [
  { ratio: 2, far: false, leanShadow: false, leanBody: false, hairs: 2, leanHairs: false, afar: 1, slowShadow: false },
  { ratio: 1.75, far: true, leanShadow: true, leanBody: false, hairs: 2, leanHairs: true, afar: 1.3, slowShadow: false },
  { ratio: 1.5, far: true, leanShadow: true, leanBody: true, hairs: 1, leanHairs: true, afar: 1.6, slowShadow: false },
  { ratio: 1.2, far: true, leanShadow: true, leanBody: true, hairs: 0, leanHairs: true, afar: 2.5, slowShadow: false },
  { ratio: 1.1, far: true, leanShadow: true, leanBody: true, hairs: 0, leanHairs: true, afar: 4, slowShadow: true },
]
// Close to a face the skin fills the view, so its scales stay.
export const shade = (tier: Tier, close: boolean) => (close ? Math.min(1.6, tier.afar) : tier.afar)
