# Dragon Lab art direction

The goal is a family of attractive, distinct creatures assembled from inherited anatomy, animal features and elemental traits. The models need to hold up from multiple angles, through growth and in motion. The studio currently focuses on appearance and combining. Hatching gameplay, husbandry, locomotion, combat and a production skeleton are future design space.

## Supplied concept sheets

These are the original user-provided images, in left-to-right order within each sheet. Use them as visual targets. Compare them against fresh renders from the current checkout. They are separate from runtime assets and automated test output.

| Sheet | What to inspect |
| --- | --- |
| [First hatchling concept](references/hatchlings-original.png) | Relative size, appeal, eye highlights and the three different stances |
| [Level 1 front three-quarter](references/hatchlings-front.png) | Eyes, nostrils, mouths, crest, cheek silhouette, paw size |
| [Level 1 profile](references/hatchlings-side.png) | Brow-to-nose curve, wing roots, posture, belly and tail balance |
| [Level 1 rear three-quarter](references/hatchlings-rear.png) | Nape, fur flow, folded wings, dorsal fins, layered feathers and tail joins |
| [Adult concept](references/adults.png) | Mature skulls, weight, wing span, elemental lighting and distinct adult silhouettes |
| [Adult Ember turnaround](references/adult-ember-turnaround.png) | Level 8 Wolfkin: wedge muzzle, V brow, glowing gullet, cracked shoulder plates, spine blades. Its head is now the Lynx face of every other body. Wolfkin departs from the sheet with a wolf's head, furred chest and brush tail |
| [Adult Tide turnaround](references/adult-tide-turnaround.png) | Level 8 Skipper: upright stance, closed smirk, cheek frill, belly bands, water at the tail |
| [Adult Storm turnaround](references/adult-storm-turnaround.png) | Level 8 Gryphon: seated guard, hooked bill, bronze crescents over a feather crest, layered wings, wrapped tail plume |

## Three visual anchors

| Lineage | Level 1 in `#hatchlings` | Level 8 study |
| --- | --- | --- |
| Ashling · Wolfkin | Stocky four-legged gray cub, amber eyes, dark swept horns, soft cheek fur, bat wings and a fluffy tail | `#ember-face` · low, powerful stance, broad brow, long horns, muscular shoulders and a warm glow in the jaw |
| Skipper | Blue biped with a cream belly, bright eyes, small smile, delicate fin webs, short forearms and a fluke | `#tide-face` · athletic upright swimmer, swept crest, longer snout, webbed fins, cool scales and water accents |
| Aurelia · Gryphon | Golden feathered quadruped, amber eyes, small crown, smooth hooked bill, layered wings and a full breast | `#storm-face` · proud feathered guardian with violet plumage, tall wings, curved horns and a precise beak silhouette |

The studies use `portraitStudies` in `src/dna.ts`. Ember and Storm alter the starter seed, element and some styling. For a true same-individual comparison, use the level slider on one design. Growing the original Aurelia keeps her golden Ember palette. The prior two-dragon portraits paired adult Aurelia with Skipper using custom framing and lighting. The Studio viewer shows one dragon at a time.

## Adults without a sheet

These bodies have no reference. Each keeps one strong idea that reads in silhouette.

| Body | Idea |
| --- | --- |
| Drake | The balanced archetype: long neck, plated flanks, blades down the spine |
| Wyvern | Two legs, heavy thighs, wings carrying the front |
| Wyrm | A raised cobra column on one resting coil |
| Ironback | Low tortoise dome with shoulder spikes and a tail mace |
| Starcoil | A river dragon on four short, planted legs, its back rising into one high loop that lands on the tail, mane to the tip, stars in orbit |
| Prismantis | Mantis stance, folded striking arms, iridescent shell rings |
| Sunmane | Lion in short fur with a mane like a corona |
| Leviathan | Long-necked swimmer on four flippers, tall sail, rows of lights |
| Caldera | A walking volcano: basalt columns, open crater, lava in the cracks |
| Elderwood | Bark hide, moss, mushrooms and a small grove on its back |

The same idea holds at hatching. Leviathan is a sea pup with a soft smile, a small glass lure and lights that ripple down its flanks. Prismantis folds two striking arms under a round face with ordinary lidded eyes. Caldera carries a small basalt crater and Elderwood a single bonsai tree.

## What to protect

- Let every body wear the inherited face. No lineage gets a jaw or eyes of its own that pushes past the muzzle or hides the expression.
- Keep hatchlings endearing. Use rounded cheeks, clear catchlights, natural lid closure and a muzzle that flows into the jaw. Preserve established eye size and facial proportions during surface refinements. Avoid exaggerated scowls.
- Make adults imposing through stance, head-to-body ratio, chest, limb length, jaw shape and wing carriage. A scaled-up hatchling misses the change in anatomy. Check intermediate stages, especially the jaw transition beginning at level 3.
- Keep inherited Griffin beaks smooth and scale-free on both mandibles through adulthood. The bill has to read at every level, starting at 2. Check the hooked tip and nostrils in profile. Inspect moving lips, eyes and the skull-to-muzzle join under side lighting.
- Seat large young eyes in the face. The lens is a shallow dome, flush with brow and cheek, and never breaks the outline of the head as a ball. Cubs keep their mouths nearly closed, with teeth growing in later.
- Let each lineage read as the same animal at every level. Wolfkin keeps the fur of its head, chest, shoulders and tail over scaled flanks, Sunmane's mane rings the head from level 2, Ironback keeps its golden nose horn and Gryphon its pale breast.
- An animal head has to be sculpted as that animal. A dragon's skull softened with fur looked silly and was rejected. The Wolfkin wolf has a straight, tapering muzzle with a clear stop, a heavy angled brow, almond eyes with dark rims and upright ears. It looks calm and fierce: the mouth rests in a soft, level line that hides the teeth until it opens, and muzzle fur lies short and flat. It belongs to Wolfkin with their own Lynx face. The horned, snarling dragon version of that face stays on all other bodies.
- A hatchling is the character in its source picture before it is a young adult. Ashling has a round kitten face with a short muzzle, a small dark nose, a closed smile and a tousled coat. Skipper has soft smooth skin, a wide grin with tiny milk teeth, big ear fins, a round pale belly and a fluke. Aurelia has a small bill, long swept feathers in three tones, golden horns and a real crown.
- The skin of the very young is smooth. Grain, plates, belly bands and spines arrive with level 2 and 3.
- Furry and feathered hatchlings keep their coat on the face at level 2 and lose it from the muzzle backward. The bare muzzle keeps the tone of the down, with a small dark nose. Fur shortens into scales instead of stopping at a line.
- Grade short facial fur into longer locks, follow the cheek and mane flow, and overlap feather vanes naturally. Skin, feathers, fur and thin membranes should respond differently to light. Keep the silhouette legible under dramatic elemental effects.
- Let the eyes lead small glances and let the neck catch up on longer ones. Classic is quick and curious, Griffin restrained, Lynx more inclined to tilt, Eastern slower. Age tempers the motion. Preserve blinks, planted paws and breathing. Check that effects stay attached as the body moves.

## Reproduce a visual review

1. Hold full DNA, level, camera, lighting, pose time and resolution constant. Save the baseline separately before repeating a capture because filenames are reused. Inspect the relevant reference sheets above.
2. On the [development server](../README.md#development), run `node test/likeness.js` to see the three hatchlings beside their source pictures, seen from the same side, with levels 2 and 3 next to them. Judge the face first. Run `node test/hatchlings.js` for the three views, paws, eyes and blinks. Add `--fidelity` for the 16-sample stills. Run `node test/expression.js` for matched portraits, profiles, transitions and timed expressions. Inspect the PNGs under `previews/`.
3. Use `#growth-gallery` to compare levels 1, 4 and 8 across 13 bodies. Shared scale shows physical growth. Faces and Silhouettes expose shape changes that color may hide. Include a hybrid, an unusual face/body pairing and a mutation when changing shared anatomy.
4. In live `#portrait`, try small glances, a sweep to the edges, orbiting, turning away and pointer exit. Check a hatchling and an adult. High fidelity is a still, and Silhouette and reduced motion disable tracking. Check transparent PNG export after refinement settles when changing materials or lighting.
