# Dragon Lab

A local Three.js studio for exploring procedural creature designs. Open `dist/index.html` in a WebGL 2 browser after building, or run the Vite server. Dependencies and fonts are included in the single HTML build. No account or backend is used.

Start a new coding session in this repository with [AGENTS.md](AGENTS.md). The [art direction guide](docs/art-direction.md) links the supplied concept sheets and maps them to reproducible views.

## Explore

- Open **Growth gallery** (`#growth-gallery`) to compare all 13 body types at levels 1, 4 and 8. Each row keeps the seed, element and traits fixed. The first three rows use the Ember, Tide and Storm studies. **Full body** fits each portrait individually. **Shared scale** aligns the ground and uses the same scale within each row. **Faces** and **Silhouettes** isolate changes to the head and outline. Select any cell to inspect it in Studio at that level. Save keeps the level on display. Breeding starts from the level 1 dragon.

- Open `#fidelity` or select **High fidelity** (the sparkles button on phones) for a still render. Orbit and zoom as usual. When the camera settles, the viewer holds an open-eyed pose and averages 16 samples. Export PNG becomes available when the image is ready. Turn off High fidelity to resume idle animation. Auto rotate and Silhouette also return to live rendering.
- Move the mouse over the live Studio or Combine view to guide the dragon’s gaze. The eyes lead small glances. Farther movements draw the head around, with turn speed and tilt shaped by the dragon’s face, seed and age. Tracking eases out when the mouse leaves, you drag the camera or the head turns away. High fidelity, Silhouette and reduced motion keep cursor tracking off.
- Open `#hatchlings` for the light studio. The first three thumbnails select level 1 Ashling, Skipper and Aurelia.
- Drag to orbit and scroll or pinch to zoom. Use the sun button for a light studio with contact shadows. Use the magnifying glass for a face close-up. It follows the selected dragon as you change ages or choose a sibling. Open `#portrait` directly for a close-up in the light studio. The other three buttons toggle auto rotation, reset the camera to the whole dragon and switch to silhouette mode.
- Open Dragon atlas (`#atlas`) for Ashling, Skipper and Aurelia plus seven other level 1 specimens. All ten are available in the parent picker. The Type tab also includes the original Drake, Wyvern and Wyrm.
- Choose one of six specimens, open Gallery to compare twelve or roll a new batch. Surprise me adds an individual to the front of the tray.
- Eight tabs change one part each: **Color**, **Type**, **Body**, **Skin**, **Face**, **Crown**, **Wings** and **Tail**. Every option is a picture of your own dragon wearing it, at the level on display. Tap one to try it. Sliders sit with the part they change, such as wing size and tilt under Wings, and each has a small picture with that part lit up. Body has sliders only: overall size, body and neck length, the mass of the chest, belly and hips, limb width, and arm and leg length. Tail width is under Tail. Color holds the element and shade. Crown, Wings and Tail start with **None**. Without a tail ornament the tail itself stays, ending in a plain tip. A dragon gets a bare crown or tail only by choice or from a parent, never from Surprise me. The camera moves to the face for Face and Crown and back out for the other parts, and zooming by hand switches tabs the same way. A slider that cannot change the current body, such as leg length on a serpent, is hidden. On four-legged bodies arm length sets the front legs. Reset traits restores the selected specimen.
- Skin has nine patterns: Spots, Stripes, Plain, Patches, Leopard, Giraffe, Zigzag, Fade and Panda. A dragon keeps its pattern as it grows, on its face as well. Fade melts into a second color toward the tail. Panda has dark legs, shoulders and eye patches on a pale coat, or broad rings on a body without legs. Prismantis keeps its opal shell and wears the pattern around it.
- Next to horns, wings and tails that grow there are two other kinds. Steampunk parts are built of brass, copper and steel: Clockwork and Rocket wings, Goggles and Antenna, and the Wind-up, Propeller and Lantern tails. Magical ones are Prism, Phoenix and Starry wings, the Unicorn, Shards, Blaze and Moon crowns, and the Star and Peacock tails. Wheels, propellers and small stars turn by themselves. All of them take their enamel, glass and light from the dragon's own colors.
- Leaf wings, Crystal and Ribbon tails and the Stars skin looked too much like their neighbors and are no longer offered. Saved dragons that have them still load, breed and show them among the pictures.
- Save keeps the dragon exactly as displayed, including the level chosen on the slider, in this browser's local storage. Click Saved in the header to restore a design. The heart on an already saved creature removes it. Browser profiles, dev server ports and local file origins can have separate collections. **Back up** in the Saved window downloads the whole collection as a file, with names, families and discoveries, and **Import** adds the contents of such a file to what is already there.
- The pencil beside a saved dragon's name renames it. Clear the field to get its own name back. The Saved window searches by name, body, element or mutation, filters by element or rarity, and sorts.
- The family button beside a bred dragon's name shows its parents and grandparents. Choose an ancestor to follow its line. Dragons bred before families were recorded start their own line.
- **Discoveries** in the Saved window is a book of 71 pages: every body in every element, and the six rare mutations. Dragons you hatch, generate or save fill it in.
- The link button in the header copies a link that carries the displayed dragon’s full DNA (`#dragon=…`). Opening it shows the dragon without saving it. A link opens in the copy of Dragon Lab it was made in, so one from a local server or file works only where that address does.
- **Walk** (the footprints button on phones) takes the dragon for a walk. The pedestal makes way for a path that passes under its feet. Four-legged bodies walk and their young trot, Wyvern and Skipper stride on two legs, Leviathan rows along on its flippers, and Wyrm, which has no legs to walk on, glides. It keeps walking while you change its traits, level or the camera. High fidelity and reduced motion hold one moment of the stride. Photo mode ends the walk.
- **Photo** (`#photo`, the camera button on phones) holds the dragon on screen in a pose. **Body** offers Natural, Regal, Walking, Roar, Rearing, Display, Takeoff, Stalking, Sitting, Facing you, Curious and Dreaming. **Close-up** frames the head in Soft gaze, Profile, Snarl, Wink and Up close. Dragons of the first two levels have no jaw to open, so they get Joy in place of Roar and Giggle in place of Snarl. Serpents cannot rear, and Sitting appears only on bodies that can. Drag to turn the dragon and zoom in on the face. The angle stays when the pose, shape or background changes. Shapes export at 2048 × 2048 (Square), 1640 × 2050 (Portrait), 2560 × 1440 (Wide) and 1440 × 2560 (Story), always in high fidelity. Backgrounds are Stage, Light, Color (the element's tint) and None (transparent). The file shows exactly what is inside the frame. Done or Escape returns to Studio or Combine. Poses are never saved with a dragon.
- **Card** (`#card`) turns the dragon on screen, at the level on display, into a collectible card. Pick a pose and select **Download card** for a PNG of 1500 × 2100 pixels, which prints at the size of a playing card (63 × 89 mm at 600 dpi). The dragon stands in the world of its element. Six stats, two moves and one of four rarities follow from its traits, build, level and mutation, so the same dragon always gets the same card. The card lies face down while it is painted, then turns over. The Dragon Lab logo is a watermark in the corner of the art.
- The teeth around a card spell out the dragon's full DNA, and its name if you gave it one. The name travels beside the DNA, never inside it. Parents, family and discoveries stay behind. To get the dragon back, choose **Picture** or **Camera** in the Card window, use Import in the Saved window, or drop the picture on the page. It is shown but not saved until you press Save. A name already given in this browser wins over the one on the card.
- **Camera** shows a frame to hold the card in. Corners light up as they are found, and one hint at a time says what to change: closer, farther back, all four corners, more light, hold still. It reads cards that are small, a little out of focus or in dim light, and adds up several frames when one is not enough, so there is no need to fill the frame or hold perfectly still. The card turns green when it has been read, and its dragon appears by itself. Meanwhile nothing else is drawn. A card that was still being painted waits, and carries on if you press Stop.
- What loads: the exported file, small and heavily compressed copies (tested down to 420 pixels wide at JPEG quality 40, and 215 pixels wide without compression), and pictures of a card that is turned, moderately tilted, slightly bent, shaded, blurred or grainy. A finger over part of the edge is fine as well, but not much more than that when the name is long and not in Latin letters. What does not: a picture that cuts off much of the frame, blur wider than a tooth, strong glare, and QR readers, since this is a format of its own. Photos and the camera were tested with simulated pictures and a simulated camera, not yet with a printed card in someone's hand. The camera needs permission and a secure address (https or localhost). Where it is missing, take a photo and choose Picture.
- On a device that cannot keep up, the live view gives up detail step by step until it turns smoothly: first pixels and shadow outlines nobody misses, then individual hairs and fine grain. It measures how long frames take, never which phone it is, and remembers what worked. Export PNG, High fidelity, Photo and cards always have every detail. The Detail button shows the level in use as bars, five for everything, and says Auto while the speed decides. Open it to hold a level yourself, from Most to Least, or to go back to Auto. Your choice is remembered in this browser. `?detail=0` (Most) to `?detail=4` (Least) before the `#` in the address does the same.
- Outside Photo, Export PNG captures the current WebGL canvas with a transparent background, including the pedestal in studio mode. The seed drives procedural details. Recreating an edited specimen requires its full DNA.

## Adult face studies

Open [Ember](http://127.0.0.1:5188/#ember-face), [Tide](http://127.0.0.1:5188/#tide-face) or [Storm](http://127.0.0.1:5188/#storm-face) for a level 8 portrait. The first three entries in this lineup switch between studies at level 8. Drag to orbit or zoom closer to inspect the eyes and scales. Use the level slider to compare with the hatchling. These links select editable level 1 designs shown at level 8, so Save keeps an adult.

The adult jaw starts forming at level 3. The face trait drives the shape of the snout and bite. The body contributes fins, cheek spurs or plumage. Scimitar horns follow the starter's silhouette. Ember adds light between the teeth of open jaws. Every body shows the face it inherited from hatching on.

Adult expressions follow the inherited Face trait. Classic tilts its head to investigate, Griffin raises one brow and looks aside, Lynx curls its lip, and Eastern slowly nods and exhales. The seed varies the timing, preferred side and muzzle proportions. With reduced motion enabled the studio holds the resting pose.

## Combining dragons

In Studio choose a starter, a saved dragon or your own edited design and press **Breed** to pick its mate. Parent A is your dragon and leads the bloodline, parent B is the mate. Mates come from four shelves. **Base breeds** has one founder for each of the 13 bodies, in its native element or any other. **Saved** is your collection, with search. **This line** holds the ancestors and the hatched siblings of the current clutch. **Wild** holds the random dragons of the Studio lineup. Each card lists the parts it would bring. **Surprise me**, or the shuffle button beside Combine, picks a random base breed.

**Continue with** the selected sibling keeps it as your dragon and asks for its next mate, with the last one offered first. That adds a generation. The row of portraits under the name shows the line so far, and each opens the family tree, where **Breed from here** goes back to an ancestor. The current pair and its ancestors are stored, so Combine resumes the line after a reload. Breed in Studio, or a new parent A, starts another line. The old one is added to Saved first if it had any offspring.

A **Lucky clutch** skips ahead to a clutch of the same pair with at least one rare egg, if possible a mutation missing from the discovery book. You start with one, and carrying a line on earns another every third generation.

Click either parent portrait to pick a replacement. A new clutch arrives as six eggs in the style of their element. The first hatches by itself, tap the others or use Hatch all. Gold flecks mean something rare is inside. The speaker button turns on hatching sounds. Eggs are skipped when the system asks for reduced motion, and the 3D egg is skipped in close-ups, silhouette and high fidelity. Choose an elemental to compare the offspring, each with the source of its traits labeled A or B. Switch between elementals on the same sibling to keep its seed and proportions fixed. New clutch mixes the family again.

The A and B buttons beside each trait assign it to a parent for the whole clutch. The outline marks an assigned trait. Press it again to let the clutch decide. **All A** and **All B** assign every trait at once and **Mix** clears them. An assigned trait brings its own proportions along: the face its muzzle, eyes and head size, the body its arms and legs, the wings their span and rotation, the crown its size, the body figure its size, mass and lengths, the tail its width and the pattern its hue.

Edit offspring in Studio copies the current preview into the editor. Save keeps the displayed dragon, including its generation and secondary element. Save any siblings you want to keep before moving on. Families of saved dragons are kept with the collection. On phones the parents, elementals and actions sit in a bar at the bottom, and Traits slides up the inheritance panel.

Left to the clutch, each sibling gets body, build, face, crown, wings, tail and pattern from a balanced combination of parents. Its proportions and hue blend both parents with seeded variation, leaning toward the donor of the part they belong to. The chosen elemental shapes the mane, spine and wing trim. The wing donor passes on its primary element for the tail and accent colors. When that matches the catalyst, the other parent's element is used instead. The tail shape and its element can have different sources.

## Levels and rare mutations

Starters are level 1. Each merge yields six candidates at one level above the higher parent. The saved generation counts merges along the longest branch, so a level 4 dragon has generation 3. Existing saves use the same rule.

Drag the level slider or use its arrow keys to inspect stages from level 1 through 8 in 3D. For older dragons the slider extends to their actual level. The #adult link starts with a projection of Ashling at level 8. Return the slider to the dragon’s actual level to end the preview. Export PNG and Save use the displayed level. Breeding starts from the actual dragon. To breed from a grown one, save it at that level and select it from Saved. A preview never adds a mutation.

Click Growth beside the level to see the same design at four levels under a fixed camera. Click a portrait to examine that stage in 3D. This comparison holds inherited traits constant. A real merge can change the whole body plan. The percentage reports the overall scale multiplier relative to level 1. Actual height and length depend on the evolving silhouette. The body matures through level 8. After that, growth in scale and ornaments continues. Growth slows as levels increase. Additional crown branches, cheek fans, wing spurs, flight feathers, back scales and tail streamers appear in stages. The preview leaves the dragon unchanged until you save it.

From level 4, each candidate has an 8% chance of a new mutation. When one or both parents have mutations, the child first gets a 35% chance to inherit one. If that roll fails, it rolls for a new mutation distinct from either parent's. A dragon can carry one of Twin tails, Solar halo or Seraph wings.

A candidate without one of those has a 5% chance of a rare coat at any level: Albino, Midnight or Gilded. Before level 4 a parent's coat passes on with a 35% chance. The Rare badge marks affected siblings. Changing the catalyst keeps the mutation fixed, while New clutch gives fresh rolls.

For a repeatable example, open Combine in an empty browser profile and keep the first sibling selected. Continue four times with the same mate to reach level 6. The fourth sibling has Twin tails.

## Development

Use Node 20.19+ on the 20.x line or Node 22.12+ with npm. The browser scripts launch installed Google Chrome through Playwright. Unit tests and builds run without Chrome.

```sh
npm ci
npm run check
npm run dev
```

| Command | When | What it runs |
| --- | --- | --- |
| `npm run quick -- cub shape` | While changing something | Types and the unit tests named |
| `npm run browsers -- walk photo` | After changing what they cover | The browser suites named |
| `npm run check` | Before a commit | Types, build, everyday unit tests on a few dragons and the browser suites `browse`, `card` (short) and `hatchlings` |
| `npm run check:all` | Before a merge | Every unit test and browser suite, once |

`npm test` runs all unit tests alone. Browser suites start a server of their own unless `LAB_URL` is set, and leave their output in `previews/logs/`. Open [Studio](http://127.0.0.1:5188/) on the default server or open the built `dist/index.html` directly. `npm run test:offline` rebuilds that file and runs `browse` and `card` against it, independent of any running server or `LAB_URL`.

Every push to `main` builds the page and publishes it to [guykr.github.io/dragon-lab](https://guykr.github.io/dragon-lab/) through `.github/workflows/pages.yml`. That workflow checks types but runs no tests, so run them before pushing.

### Focused browser checks

Run individual scripts from the project root. They default to the Vite server on port 5188. For a parallel checkout, start `npm run dev -- --port 5190` and in another terminal in that checkout run `export LAB_URL=http://127.0.0.1:5190/` before the desired commands. Use a free port and a base URL without a hash. To test one UI suite offline after building, use e.g. `LAB_URL="file://$PWD/dist/index.html" npm run capture`.

| UI command | Coverage |
| --- | --- |
| `npm run capture` | Studio, gallery, orbit, resize and mobile |
| `node test/controls.js` | Picture tabs, previews of every option, going without parts, and phones |
| `node test/walk.js` | Walking live, as a still, with reduced motion and on phones |
| `node test/combine.js` | Parent choice, sibling selection, elemental comparison and saves |
| `node test/evolution.js` | Atlas, growth, mutations and reload |
| `node test/maturity.js` | Level slider, growth previews, actual breeding levels and adult links |
| `node test/growth-gallery.js` | All 39 body portraits, four views, selection and mobile layout |
| `node test/collection.js` | Names, search, sorting, family tree, discoveries and backup |
| `node test/bloodline.js` | Shelves of mates, lucky clutches and resuming a line |
| `node test/photo.js` | Poses, frames, backgrounds, exported files and phones |
| `node test/card.js` | Cards out and back in: the reveal, worn copies, simulated photos, refusals and phones |
| `node test/card.js --camera` | A simulated camera: hints, the pause behind it, reading a card, no permission |
| `node test/hatch.js` | Egg hatching with motion on, and Combine on phones |
| `node test/detail.js` | Detail that follows the speed of the device, full detail in every file, pauses while dragging or scrolled away |
| `node test/fidelity.js` | Refinement, interruption, camera controls, Combine and transparent export |

Five additional scripts import TypeScript modules directly and require a running Vite server. All respect `LAB_URL` over HTTP. Run `node test/turnaround.js` with `ember`, `tide` or `storm` to place a sculpted adult beside its concept turnaround in four body and four head views. Run `node test/likeness.js` to put Ashling, Skipper and Aurelia beside their source pictures at the same angle, at levels 1 to 3, e.g. with `--who=1 --views=front,side,rear,face`. Run `node test/hatchlings.js` for hatchling turnarounds and close-ups, optionally with `--fidelity`. Run `node test/lineage.js` to follow bodies from hatchling to adult, e.g. with `--bodies=10 --levels=1,3,8 --view=face` and optionally `--fidelity`. Use `node test/expression.js` for adult studies and exact animation frames. Use `node test/speed.js` for the cost of a frame and a picture at every level of detail, e.g. with `--who=0,3 --tiers=0,4 --view=face`. It needs no server, but nothing else should be running. Its times compare levels on this machine and say nothing about a phone. Use `node test/deck.js` for a contact sheet of cards. It needs no server and takes e.g. `--bodies=1,10 --level=1,8 --pose=gaze --full`. Add `--read` to load a small, badly compressed copy of every card back in. Generated captures go to ignored `previews/` and repeated runs replace same-named files.

## Generator

- `src/dna.ts` defines the trait vocabulary, starter specimens, palettes and deterministic random stream.
- `src/mesh.ts` builds tapered sweeps using transported frames. Flight feathers have a curved shaft and two asymmetric vanes with signed UVs for the barbs. It batches the colored geometry by material for each independently posed part.
- `src/shape.ts` holds the adjustable proportions: where each body carries its chest, belly and hips, what every slider does to them, which knobs a body can show, the word for a figure (`look`), how far the trunk rises on longer legs, and how two builds compare. `src/dials.ts` draws the picture on every slider.
- `src/eyes.ts` shapes the orbital sockets and curved eyelids in the same local frame as the cornea. Each dragon has seeded glance and blink timing. `eyeWidth` scales the socket, lids and lens together. Reduced motion holds the neutral expression.
- `src/builder.ts` builds dragons in a background worker (`src/worker.ts`). `src/tape.ts` records the results of the slow, pure steps there and plays them back while the page assembles the same dragon, so the interface stays responsive. Without workers the page builds directly.
- `src/elements.ts` places the lights that glow on a dragon. `src/dragon.ts` settles its colors and style. `src/breeding.ts` handles deterministic recombination.
- `src/fidelity.ts` accumulates a subpixel grid and a distributed key light in linear color. With floating-point color buffers, it also adds a prefiltered room environment. Work buffers are limited to 4.4 million pixels each. `src/groom.ts` expands loose coat guides on the GPU and computes the highlight along each strand from the studio lights. The live view draws two of the three hairs of each guide, and fewer and wider ones when the dragon is small on screen. These extra instances are outside the live geometry budget. Every dragon swaps to richer finishes (`stillFinishes`) with finer skin, horn, vein and barb detail under a glossy coat, wears its full set of hairs, and casts tighter shadows between plates.
- `src/stage.ts` frames the meshes with an orthographic camera, lights and shadows. Gallery images are rendered from the same generator in one shared thumbnail renderer.
- `src/tiers.ts` lists the five levels of detail of the live view. `src/governor.ts` picks one from the time between frames. `src/thin.ts` works out shorter triangle lists over the same vertices, in the worker, and puts a level on a dragon or takes it off for a still.
- `src/comparison.ts` queues visible portraits, reuses their encoded images and aligns each row from the orthographic camera bounds.
- `src/adult.ts` assembles every dragon: one body plan, one head, and the crown, wings, tail and mutation it inherited, then skins, plates and rigs them. The parts live in `src/adult/`. `bodies/` and `heads/` hold one file per gene with landmarks in sheet pixels, colors and ornaments. `types.ts` documents the coordinate helpers. `pelt.ts` decides where a furry lineage keeps its fur for life and shortens the locks toward the scales. A plan can wear a face in its own way through `heads`: Lynx is a wolf on Wolfkin and a dragon everywhere else. Wolfkin's body, Skipper and Gryphon follow their turnaround sheets. The other ten bodies are original designs. `youth.ts` bends the landmarks toward the hatchling at early levels, seats large young eyes in the face, rounds the cheeks and applies the build and proportions. `beak.ts` lofts both halves of a Griffin bill, golden on a chick and bronze on an adult, and `gaze.ts` shapes the lens and lids. `cub.ts` gives the first two levels a round skull with a short closed muzzle, large eyes and down, which melts into the grown head by level 3.
- `src/field.ts` blends tapered capsules into a distance field and extracts the skin. `src/plating.ts` grows plates, belly shields, blades and spikes on it and binds them to the skeleton. `src/scales.ts` shades the fine hide, horn, wing membranes and water. `test/adult.test.js` covers growth and budgets, `test/adult-breeds.test.js` crosses bodies with every inherited part and checks what a lineage keeps for life, `test/adult-motion.test.js` covers repeatability, motion and trait edits, `test/beaks.test.js` keeps the bill at every age, and `test/eyes.test.js` keeps young eyes from bulging.
- `src/card.ts` paints a card, `src/stats.ts` derives its stats, moves and rarity, and `src/diorama.ts` builds the 3D world that `easel` in `src/stage.ts` exposes together with the dragon. `src/scenery.ts` paints the sky and what drifts in the air.
- `src/cardcode.ts` packs DNA and name into bytes and validates what comes back. `src/teeth.ts` turns the bytes into 172 pairs of teeth, with the error correction of `src/mend.ts`. `src/scan.ts` finds the four corner eyes in a picture and reads the teeth between them, adding up frames where one is not enough. `src/reader.ts` feeds it files and camera frames, the latter through a worker (`src/lookout.ts`). `src/coach.ts` turns what the camera sees into hints. Names on cards are set in Almendra (SIL Open Font License), bundled from `@fontsource/almendra`.
- `src/line.ts` holds the search behind a lucky clutch and the stored pair.
- `src/main.ts` manages controls and local saves.

This is an appearance prototype. Surfaces can intersect at extreme proportions. A production rig and combat are outside this version. Levels currently affect visual growth and mutation eligibility.
