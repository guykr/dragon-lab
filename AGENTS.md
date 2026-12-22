# Dragon Lab

This repository is the standalone Three.js creature studio. Start here even if the chat began in Snakes. Keep work in this Git root. The early inheritance HTML experiment and the snake game are separate projects.

## Start a session

1. Run `git status -sb`, `git worktree list` and `git log -3 --oneline --decorate`. Preserve unrelated changes and previews. Use a dedicated task branch, normally `codex/<task>`, and a separate worktree if another session is active.
2. Start new task branches from `main`. Don't base work on `codex/dragon-lab` or `codex/adult-skin-continuity`: they lack the integrated adult faces, eye and head tracking, and level slider. The DragonLab-Atlas directory is a linked worktree, not a dependency.
3. Read [README](README.md) for interaction and breeding rules. For visual work open the relevant [art references](docs/art-direction.md) and reproduce the current view before editing.
4. Use Node 20.19+ on the 20.x line or Node 22.12+ and npm. Run `npm ci` in a fresh checkout, then `npm run dev`. WebGL 2 is required. No backend, credentials or separate asset download is needed.
5. With codebase-memory-mcp available, use `list_projects` to match this worktree by path, index it if missing, then try `search_graph`, `trace_path` or `get_code_snippet`. Check current files for dynamic callbacks and recent changes.

Vite binds to `127.0.0.1:5188` with a strict port. For a second checkout use `npm run dev -- --port 5190` on a free port and set `LAB_URL=http://127.0.0.1:5190/` for captures in another terminal. Verify the port belongs to your checkout. Changing origin also changes the browser's saved collection.

## Find the change

| Area | Start in `src/` | Focused checks in `test/` |
| --- | --- | --- |
| Trait IDs, seeds, levels, inheritance, mutations | `dna.ts`, `breeding.ts` | `breeding.test.js`, `combine.js`, `evolution.js` |
| Studio, saved DNA, level projections, Combine | `main.ts` (`choose`, `project`, `update`, `clutch`), `style.css`, root `index.html` | `browse.js`, `maturity.js` |
| Part tabs, picture options, sliders | `main.ts` (`parts`, `openPart`, `attend`, `options`, `stock`), `stage.ts` (`peek`), `style.css` | `controls.js`, `bare.test.js` |
| Hatchlings and level 2: round skull, muzzle, nose, big eyes, down | `adult/cub.ts`, `infancy`, `proportions` and `nursery` in `adult/youth.ts`, `cub` in a body's plan, `Field.morph` in `field.ts` | `cub.test.js`, `breeds.test.js`, `faces.js --levels=1,2,3`, `lineage.js`, `hatchlings.js` |
| Build, mass, muzzle, limb and other proportion knobs | `knobs` in `dna.ts`, `shape.ts`, `adult/youth.ts` | `shape.test.js`, `growth.test.js` |
| Body plans and assembly, every level | `adult.ts` (assembly, rig, pose), `adult/bodies/`, `adult/heads/`, `adult/crowns.ts`, `adult/wings.ts`, `adult/tails.ts`, `adult/mane.ts`, then `field.ts`, `plating.ts`, `scales.ts` | `adult.test.js`, `adult-breeds.test.js`, `adult-motion.test.js`, `turnaround.js` |
| Faces, beaks, fur, scales | `adult/heads/`, `adult/beak.ts`, `adult/gaze.ts`, `adult/youth.ts`, `adult/pelt.ts`, `scales.ts`, `groom.ts`, with `adult/cub.ts` for the first two levels | `beaks.test.js`, `eyes.test.js`, `dragon.test.js`, `hatchlings.js`, `expression.js` |
| Tracking, expressions, breathing, effects | `stage.ts` → `dragon.ts` pose → `eyes.ts`, plus `gestures.ts` (idle, tap, celebration), `elements.ts`, `sparks.ts` | `dragon.test.js`, `gestures.test.js`, `expression.js`, `life.js`, live `#portrait` |
| Names, families, discoveries | `ledger.ts`, then `main.ts` (`shelve`, `openBook`, `openFamily`) | `ledger.test.js`, `collection.js` |
| Mates, bloodline, lucky clutches | `line.ts`, `bases` in `dna.ts`, then `main.ts` (`seek`, `court`, `pair`, `record`) | `line.test.js`, `bloodline.js` |
| Eggs, hatching, sounds | `egg.ts`, `stage.ts` (`hatch`), `sound.ts`, `main.ts` (`brood`, `hatchChild`) | `hatch.js` |
| Jointed legs, walking, the moving path | `legs.ts` (weights, foot solver, tail draping), `tails.ts` (sway), `limbs` in `adult/bodies/`, `gait.ts`, `trail.ts`, `stage.ts` (`walk`) | `legs.test.js`, `tails.test.js`, `walk.js`, `poses.js --walk` (contact sheet) |
| Photo mode: poses, frame, backgrounds, large export | `poses.ts`, `backdrop.ts`, `stage.ts` (`photo`, `reframe`, `photograph`), `main.ts` (`startPhoto`, `shoot`) | `poses.test.js`, `photo.js`, `poses.js` (contact sheet) |
| Skin patterns | `markings.ts` (Patches to Panda, shared by every age), painted by `marked` in `adult.ts`, on manes through `worn` in `adult/mane.ts`. Spots, Stripes, Stars and Plain are painted there too | `markings.test.js` |
| Rare coats | `coats.ts`, called from `dragon.ts`, `adult/tones.ts` and `adult.ts` (white fur) | `breeding.test.js` |
| Background building, share links, collection backup | `builder.ts`, `worker.ts`, `tape.ts`, `share.ts` | `tape.test.js`, `share.test.js` |
| Materials, lighting, cameras, PNG, comparison | `mesh.ts`, `stage.ts`, `fidelity.ts`, `comparison.ts` | `fidelity.test.js`, `fidelity.js`, `growth-gallery.js` |

## Preserve these behaviors

- The saved format is full DNA in `dragon-lab:1`. Numeric trait indices are persistent. Keep existing IDs stable and update validation, defaults, generation, inheritance, controls and tests together when extending traits. A seed alone cannot recreate edits. `retired` hides an option from menus and generation while its ID keeps loading. `knobs` are optional fields: a dragon without one must look exactly as it does at the resting value, at every level.
- A new skin pattern is appended to `traits.pattern` and changes the pattern a fresh seed rolls, never its other traits. It must read at thumbnail size on every body, including fur and feathers, and give tail ends and manes the same marks as the skin. Fade melts into `flare` in `style`.
- A clutch has six siblings. The catalyst changes elemental expression while seed, anatomy and mutation stay fixed for a given parent pair and sibling. Keep visual randomness deterministic and independent of breeding rolls. Assigning a trait to a parent must not shift the rolls of the others.
- Names, parents and discoveries live beside the collection in `dragon-lab:1:notes` and `dragon-lab:1:found`, keyed by the dragon's DNA. The current pair and the lucky clutches live in `dragon-lab:1:line`. Never add any of these to the DNA. Losing them must leave every dragon intact.
- A lucky clutch only skips to a later `round` of the same pair. It must not change what `combine` rolls.
- Actual level is generation + 1. A merge advances the higher parent by one level. Shape mutations unlock at level 4, coats are possible at any level and roll from a stream of their own. Skeletal maturity peaks at 8, scale can keep growing. The level slider previews a copy. Save and PNG use the displayed dragon with its level, breeding uses actual DNA.
- Controls are for children too: use pictures or icons with a plain word, never a `<select>`, and keep targets large. Option pictures show the dragon itself, drawn only for the open tab and after the main view.
- `None` for crown and tail is chosen or inherited but never rolled by `generate`, so existing seeds keep their dragons. A bare tail loses its ornament, not the tail.
- The camera reports a body or face framing and the open tab follows it. Keep every panel the same height beside the viewer, because resizing the canvas refits the camera.
- Body and face can be inherited independently. Check crossed traits and special jaws. The head faces local −X. Apply gaze to a fresh resting pose each frame. `pose(0)` without input must produce a repeatable still. Keep seeded brow bias and pigmentation stable through animation.
- Every dragon of every level uses the one sculpted model, whatever it inherited. Bodies, heads, crowns, wings and tails combine freely, so place body parts with `at` and head parts with `h`, and check any change on a crossed face and with twin tails. Every slider, marking, element and echo must keep changing the result.
- A body can wear a face its own way through `heads` in its plan. Wolfkin turns the Lynx face into a wolf (`heads/wolf.ts`) and the other three into wolves that keep that face's marks (`heads/wolves.ts`). Every other body keeps the plain faces, with the dragon head in `heads/lynx.ts`.
- Levels 1 to 7 differ from level 8 only through `youth`, which is 0 at level 8. The first two also wear the hatchling's round skull, by `infancy(youth)`: 1 at level 1, about half at level 2 and 0 from level 3. That skull is one shape in eye space (`cubSkull`), blended into the grown field by `Field.morph`. The back of the head may be averaged with the grown skull, the muzzle may not: averaging two muzzles that end in different places makes a beak. It is one muzzle that lengthens instead. The mouth stays shut until level 3 (`weaned`), so nothing hangs from the jaw and no roar is offered before. The head and the trunk are two skins that have to overlap where they are cut, and the jaw is meshed before the lips that measure it (`cub.test.js` checks both). Down needs its `edge` near the tone of the skin, or it looks combed into lines. Ashling, Skipper and Aurelia should stay recognizable as the hatchlings they were. Compare them with `test/faces.js`, for example `node test/faces.js --levels=1,2,3 --blink`.
- A photo pose is a set of gesture channels held over the resting pose, so it works on every body and leaves DNA alone. Feet are placed in fractions of hip height, and `close` frames the head. Judge a changed pose from both sides (`--turn=0` and `--turn=4`), with and without wings, on all bodies with `node test/poses.js --bodies=0,1,10 --level=8`, a changed gait with `--walk=6`. The viewer and the file share one `paint` for the background, and must keep showing the same picture.
- Leg bones are identity at rest, so the rig never changes the resting look. A leg only takes skin weight from the hips and chest, never from the neck or tail, which are bent even at rest. A new body has to list its `limbs`: hip, knee, hock, ball and toes. The grown gryphon is sculpted sitting, and skin folded that far tears when it stands up. So it has a second body on its feet, `dragon(d, mat, preview, true)`, for the walk and the poses marked `up` (`rises` in `gait.ts`, `standsFor` in `poses.ts`). The studio builds it when it is needed. Standing feet must move exactly as fast as the path. Every branch in the leg solver has to be continuous, or the shoulder snaps in mid-stride. `legs.test.js` checks this at five levels. Every tail has three bones and lies along the floor (`tails.ts`). Short tails bend less. `behind` lists what must stay above the ground as the body sinks or rears.
- High fidelity must stay visibly richer than the live view at every age. A new finish needs a still version in `stillFinishes` (`fidelity.ts`), which leaves the live look alone.
- The page replays each dragon from a worker's tape (`tape.ts`), so building must be deterministic from DNA. A step skipped during replay has to restore everything later steps read, including random draws. `test/tape.test.js` compares both routes.
- Keep the live renderer responsive. The `preview` argument to `dragon()` selects cheaper geometry for thumbnails, unrelated to level previews. Keep full-detail meshes for the main view. Dispose replaced geometry and reuse shared materials. Consult the scoped mesh and triangle assertions in `test/dragon.test.js` and `test/adults.js` before raising budgets.
- Preserve the offline single-file build. Keep generated `dist/`, `previews/`, local dependencies and test reports out of commits. The supplied images in `docs/references/` are design inputs only.

## Verify and hand off

Run a focused check while iterating, for example `npx tsx --test test/shape.test.js`. Run `npm run check` for unit tests, type checking and build. For integration or packaging changes use `npm run test:offline` with installed Google Chrome. See [Development](README.md#development) for individual browser runs.

For visual changes compare matched before and after captures and inspect them. Test motion live as well as stills. Check narrow phones when touching controls. Stage explicit paths and make focused local commits. Report the branch, what changed, tests actually run, any limitations and the relevant preview link or capture. Keep this guide current when invariants or launch commands change.
