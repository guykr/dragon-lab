# Dragon Lab

A local Three.js studio for exploring procedural creature designs. Open `dist/index.html` in a WebGL 2 browser after building, or run the Vite server. Dependencies and fonts are included in the single HTML build. No account or backend is used.

## Explore

- Drag to orbit and scroll or pinch to zoom. The three buttons below the model control automatic rotation, camera reset and silhouette mode.
- Choose one of six specimens, open Gallery to compare twelve or roll a new batch. Generate dragon adds an individual to the front of the tray.
- Change the body, element, face, crown, wings, tail and skin pattern independently. The sliders change proportions and hue. Reset traits restores the selected specimen.
- Save keeps the full set of parameters in this browser's local storage. Click Saved in the header to restore a design. The heart on an already saved creature removes it. Browser profiles, dev server ports and local file origins can have separate collections.
- Export PNG captures the current WebGL canvas with a transparent background, including the pedestal in studio mode. The seed drives procedural details. Recreating an edited specimen requires its full DNA.

## Development

Use Node 20.19+ or a current Node 22+ release.

```sh
npm ci
npm run dev
npm test
npm run build
```

The dev server uses http://127.0.0.1:5188. Run `npm run capture` with the server active and Google Chrome installed to run the browser smoke test and generate ignored desktop, phone, gallery and orbit captures in `previews/`. On macOS the offline test can also run from the project root with `LAB_URL="file://$PWD/dist/index.html" npm run capture`.

## Generator

- `src/dna.ts` defines the trait vocabulary, starter specimens, palettes and deterministic random stream.
- `src/mesh.ts` builds tapered sweeps using transported frames. It batches the colored geometry by material for each independently posed part.
- `src/dragon.ts` builds spine, feet, face, eyes, crown, wing pairs and tails. Skin markings use angular and longitudinal coordinates on the body surface. Idle motion affects eyes, head and wings.
- `src/stage.ts` frames the meshes with an orthographic camera, lights and shadows. Gallery images are rendered from the same generator in one shared thumbnail renderer.
- `src/main.ts` manages controls and local saves.

This is an appearance prototype. The modular surfaces can intersect at extreme proportions. The idle pose uses groups. A production rig, locomotion, breeding and growth are outside this version.

