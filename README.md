# Dragon Lab

A local Three.js studio for exploring procedural creature designs. Open `dist/index.html` in a WebGL 2 browser after building, or run the Vite server. Dependencies and fonts are included in the single HTML build. No account or backend is used.

Start a new coding session in this repository with [AGENTS.md](AGENTS.md). The [art direction guide](docs/art-direction.md) links the supplied concept sheets and maps them to reproducible views.

## Explore

- Open **Growth gallery** (`#growth-gallery`) to compare all 13 body types at levels 1, 4 and 8. Each row keeps the seed, element and traits fixed. The first three rows use the Ember, Tide and Storm studies. **Full body** fits each portrait individually. **Shared scale** aligns the ground and uses the same scale within each row. **Faces** and **Silhouettes** isolate changes to the head and outline. Select any cell to inspect it in Studio. The age is a preview, so the selected dragon remains level 1 for saving and breeding.

- Open `#fidelity` or select **High fidelity** (the sparkles button on phones) for a still render. Orbit and zoom as usual. When the camera settles, the viewer holds an open-eyed pose and averages 16 samples. Export PNG becomes available when the image is ready. Turn off High fidelity to resume idle animation. Auto rotate and Silhouette also return to live rendering.
- Move the mouse over the live Studio or Combine view to guide the dragon’s gaze. The eyes lead small glances. Farther movements draw the head around, with turn speed and tilt shaped by the dragon’s face, seed and age. Tracking eases out when the mouse leaves, you drag the camera or the head turns away. Hatchlings with compound eyes follow with their heads alone. High fidelity, Silhouette and reduced motion keep cursor tracking off.
- Open `#hatchlings` for the light studio. The first three thumbnails select level 1 Ashling, Skipper and Aurelia.
- Drag to orbit and scroll or pinch to zoom. Use the sun button for a light studio with contact shadows. Use the magnifying glass for a face close-up. It follows the selected dragon as you change ages or choose a sibling. Open `#portrait` directly for a close-up in the light studio. The other three buttons toggle auto rotation, reset the camera to the whole dragon and switch to silhouette mode.
- Open Dragon atlas (`#atlas`) for Ashling, Skipper and Aurelia plus seven other level 1 specimens. All ten are available in the parent picker. The Body menu also includes the original Drake, Wyvern and Wyrm.
- Choose one of six specimens, open Gallery to compare twelve or roll a new batch. Generate dragon adds an individual to the front of the tray.
- Change the body, build, element, face, crown, wings, tail and skin pattern independently. The sliders change proportions and hue. Reset traits restores the selected specimen.
- Save keeps the full set of parameters in this browser's local storage. Click Saved in the header to restore a design. The heart on an already saved creature removes it. Browser profiles, dev server ports and local file origins can have separate collections.
- Export PNG captures the current WebGL canvas with a transparent background, including the pedestal in studio mode. The seed drives procedural details. Recreating an edited specimen requires its full DNA.

## Adult face studies

Open [Ember](http://127.0.0.1:5188/#ember-face), [Tide](http://127.0.0.1:5188/#tide-face) or [Storm](http://127.0.0.1:5188/#storm-face) for a level 8 portrait. The first three entries in this lineup switch between studies at level 8. Drag to orbit or zoom closer to inspect the eyes and scales. Use the level slider to compare with the hatchling. These links select editable level 1 designs and keep the usual save and breeding rules.

The adult jaw starts forming at level 3. The face trait drives the shape of the snout and bite. The body contributes fins, cheek spurs or plumage. Scimitar horns follow the starter's silhouette. Ember adds light between the teeth of open jaws. Prismantis and Leviathan start with specialized mouths and grow into the face they inherited.

Adult expressions follow the inherited Face trait. Classic tilts its head to investigate, Griffin raises one brow and looks aside, Lynx curls its lip, and Eastern slowly nods and exhales. The seed varies the timing, preferred side and muzzle proportions. With reduced motion enabled the studio holds the resting pose.

## Combining dragons

In Studio choose a starter, a saved dragon or your own edited design. Open Combine to use it as A. Click either parent portrait to pick a replacement. Choose an elemental to see six offspring, each with the source of its traits labeled A or B. Switch between elementals on the same sibling to keep its seed and proportions fixed. New clutch mixes the family again.

Use as parent A advances one generation. Edit offspring in Studio copies the current preview into the editor. Save keeps the displayed dragon, including its generation and secondary element. Save any parents you want to keep before reloading. The last 30 promoted or edited offspring are available as parents during the session. Saved dragons remember their own traits, not a complete family tree.

Each sibling gets body, build, face, crown, wings, tail and pattern from a balanced combination of parents. Size, wingspan, crown height and hue blend both parents with seeded variation. The chosen elemental shapes the mane, spine and wing trim. The wing donor passes on its primary element for the tail and accent colors. When that matches the catalyst, the other parent's element is used instead. The tail shape and its element can have different sources.

## Levels and rare mutations

Starters are level 1. Each merge yields six candidates at one level above the higher parent. The saved generation counts merges along the longest branch, so a level 4 dragon has generation 3. Existing saves use the same rule.

Drag the level slider or use its arrow keys to inspect stages from level 1 through 8 in 3D. For older dragons the slider extends to their actual level. The #adult link starts with a projection of Ashling at level 8. Return the slider to the dragon’s actual level to end the preview. Export PNG captures the displayed model. Save and Combine always operate on the actual dragon, so previews cannot grant levels or mutations.

Click Growth beside the level to see the same design at four levels under a fixed camera. Click a portrait to examine that stage in 3D. This comparison holds inherited traits constant. A real merge can change the whole body plan. The percentage reports the overall scale multiplier relative to level 1. Actual height and length depend on the evolving silhouette. The body matures through level 8. After that, growth in scale and ornaments continues. Growth slows as levels increase. Additional crown branches, cheek fans, wing spurs, flight feathers, back scales and tail streamers appear in stages. The preview never upgrades or saves a dragon.

From level 4, each candidate has an 8% chance of a new mutation. When one or both parents have mutations, the child first gets a 35% chance to inherit one. If that roll fails, it rolls for a new mutation distinct from either parent's. A dragon can carry one of Twin tails, Solar halo or Seraph wings. The Rare badge marks affected siblings. Changing the catalyst keeps the mutation fixed, while New clutch gives fresh rolls.

For a repeatable example, reload the studio, open Combine and keep the first sibling selected. Use as parent A four times to reach level 6. The fourth sibling has Twin tails.

## Development

Use Node 20.19+ on the 20.x line or Node 22.12+ with npm. The browser scripts launch installed Google Chrome through Playwright. Unit tests and builds run without Chrome.

```sh
npm ci
npm run check
npm run dev
```

`npm run check` runs `npm test` and `npm run build` (TypeScript plus Vite). Open [Studio](http://127.0.0.1:5188/) on the default server or open the built `dist/index.html` directly. For a complete offline browser pass run `npm run test:offline`. It rebuilds and runs the six UI suites below against that file, independent of any running server or `LAB_URL`.

### Focused browser checks

Run individual scripts from the project root. They default to the Vite server on port 5188. For a parallel checkout, start `npm run dev -- --port 5190` and in another terminal in that checkout run `export LAB_URL=http://127.0.0.1:5190/` before the desired commands. Use a free port and a base URL without a hash. To test one UI suite offline after building, use e.g. `LAB_URL="file://$PWD/dist/index.html" npm run capture`.

| UI command | Coverage |
| --- | --- |
| `npm run capture` | Studio, gallery, orbit, resize and mobile |
| `node test/combine.js` | Parent choice, sibling selection, elemental comparison and saves |
| `node test/evolution.js` | Atlas, growth, mutations and reload |
| `node test/maturity.js` | Level slider, growth previews, actual breeding levels and adult links |
| `node test/growth-gallery.js` | All 39 body portraits, four views, selection and mobile layout |
| `node test/fidelity.js` | Refinement, interruption, camera controls, Combine and transparent export |

Three additional scripts import TypeScript modules directly and require a running Vite server. All respect `LAB_URL` over HTTP. Run `node test/turnaround.js` with `ember`, `tide` or `storm` to place a sculpted adult beside its concept turnaround in four body and four head views. Run `node test/hatchlings.js` for hatchling turnarounds and close-ups, optionally with `--fidelity`. Use `node test/expression.js` for adult studies and exact animation frames. Generated captures go to ignored `previews/` and repeated runs replace same-named files.

## Generator

- `src/dna.ts` defines the trait vocabulary, starter specimens, palettes and deterministic random stream.
- `src/mesh.ts` builds tapered sweeps using transported frames. Flight feathers have a curved shaft and two asymmetric vanes with signed UVs for the barbs. It batches the colored geometry by material for each independently posed part.
- `src/cage.ts` subdivides closed loops of control points. Each loop uses the same vertex order. The two ends collapse to shared poles.
- `src/cranium.ts` defines the adult skull in head space. The four face genes adjust the dome, brow, cheek width, jaw hinge and nape on a common mesh. Keep the socket anchors aligned with `src/eyes.ts`. The hooked bill has its own smooth material. Leviathan keeps its paired deep jaws only with the Classic face.
- `src/torso.ts` maps a ribcage to the spine and upper limb meshes to the shoulder, hip and knee landmarks. For a new body, define its plan in `src/development.ts`, place its spine and joints in `src/anatomy.ts`, then choose the ribcage orientation. Each loop must be planar and the loops must increase along the chosen slicing axis.
- `src/sculpt.ts` slices the subdivided torso and muscle meshes into the body field and blends the limbs, paws, neck and tail before extracting a continuous skin. Hatchlings keep their rounded field-based skulls. Thumbnails use coarser subdivisions and skip breathing.
- `src/breath.ts` binds a relative morph target to the material batches of the full-size torso. Its weights fade to zero at the paws. The same displacement moves the elemental anchors in `src/sparks.ts`.
- `test/anatomical.test.js` checks skull topology and repeatable deformation.
- `src/limbs.ts` blends knuckles and toes into each starter body and shapes Skipper’s bent forearms. Paw spread and claw length grow with age.
- `src/eyes.ts` shapes the orbital sockets and curved eyelids in the same local frame as the cornea. Each dragon has seeded glance and blink timing. Prismantis hatches with compound eyes and grows lidded ones. Reduced motion holds the neutral expression. `src/face.ts` adds nostrils on the generated muzzle or bill, horns and the opening jaws. The head, feet, shoulder positions, spinal curve and wing spread develop at different rates. Age is derived from the existing generation field, so saved dragons use the new shapes automatically.
- `src/mature.ts` builds upper and lower jaws around a shared lip curve and adds teeth, facial plates, fin membranes and feather fans. The skull, lids and facial plates share the adult scale shader.
- `src/junction.ts` blends color and normals where the skull meets the upper jaw. The adult face and smooth bill use separate materials in `src/mesh.ts` and `src/hide.ts`. In `src/dragon.ts`, a seeded pigment phase follows the moving face and a subtle resting brow bias combines with animated expressions. `test/face-surface.test.js` covers these invariants.
- `src/species.ts` grows short fur or feathers into longer locks around the ruff and breast. Nearby hairs converge on shared points projected along the skin. The comb direction turns down at the nape. It also builds species anatomy, rare features and animated appendages on the sculpted frame.
- `src/occlusion.ts` estimates local ambient occlusion from the assembled dragon in its rest pose. Full-size models and the growth gallery bake this shading into vertex colors. Smaller thumbnails skip the bake.
- `src/hide.ts` shades the curved guard hairs, feather shafts and barbs, wing membranes and local-space scales. It approximates light scattering at the muzzle and backlighting through thin surfaces. `src/dragon.ts` assembles the features, pose groups and wing surfaces.
- `src/elements.ts` builds elemental crests, wing and tail growths, lights, animated flame tongues and lightning. `src/breeding.ts` handles deterministic recombination.
- `src/fidelity.ts` accumulates a subpixel grid and a distributed key light in linear color. With floating-point color buffers, it also adds a prefiltered room environment. Work buffers are limited to 4.4 million pixels each. `src/groom.ts` expands loose coat guides on the GPU only for these stills and computes the highlight along each strand from the studio lights. These extra instances are outside the live geometry budget.
- `src/stage.ts` frames the meshes with an orthographic camera, lights and shadows. Gallery images are rendered from the same generator in one shared thumbnail renderer.
- `src/development.ts` defines the adult landmarks for each inherited body type. `src/comparison.ts` queues visible portraits, reuses their encoded images and aligns each row from the orthographic camera bounds.
- `src/adult.ts` assembles every dragon from level 2 up: one body plan, one head, and the crown, wings, tail and mutation it inherited, then skins, plates and rigs them. The parts live in `src/adult/`. `bodies/` and `heads/` hold one file per gene with landmarks in sheet pixels, colors and ornaments. `types.ts` documents the coordinate helpers. Wolfkin, Skipper and Gryphon follow their turnaround sheets. The other ten bodies are original designs. Hatchlings use the modular model above.
- `src/field.ts` blends tapered capsules into a distance field and extracts the skin. `src/plating.ts` grows plates, belly shields, blades and spikes on it and binds them to the skeleton. `src/scales.ts` shades the fine hide, horn, wing membranes and water. `test/adult.test.js` covers growth and budgets, `test/adult-breeds.test.js` crosses bodies with every inherited part, and `test/adult-motion.test.js` covers repeatability, motion and trait edits.
- `src/main.ts` manages controls and local saves.

This is an appearance prototype. The modular surfaces can intersect at extreme proportions. The idle pose uses groups. A production rig, locomotion and combat are outside this version. Levels currently affect visual growth and mutation eligibility.
