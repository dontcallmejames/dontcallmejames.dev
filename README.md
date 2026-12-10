# dontcallmejames.dev

James's personal site: tune in to a signal, land at a late-night desk where every object is a project, then boot **DCMJ OS** on the CRT. Phones skip the 3D room and go straight from the intro to the OS; there is also a plain list (`/#list`) and a no-JavaScript fallback.

Plain JavaScript + [Vite](https://vitejs.dev) + [three.js](https://threejs.org). No framework, no trackers, no third-party requests.

## Run it

Node version: see `.nvmrc`.

```sh
npm ci
npm run dev       # http://localhost:5173
npm run build     # -> dist/
npm run preview   # serve dist/
```

`?phone` forces the phone experience on a desktop browser.

## Layout

| Path | What |
|---|---|
| `src/main.js` | the three acts and the transitions between them |
| `src/signal.js` | the intro's tunnel shader; `src/main.js` drives it from scroll or the tuning dial |
| `src/desk.js`, `src/ambient.js` | the 3D room: loads the baked model, picking, steam/dust, the CRT screen |
| `src/os.js`, `src/icons.js`, `src/rain.js` | DCMJ OS: windows, menus, pixel icons, the live Digital Rain shader |
| `src/sound.js` | every sound, synthesised with Web Audio (no audio files) |
| `src/projects.js` | the project list: edit this to change what the site shows |
| `blender/` | the scripts that generate the room |
| `scripts/` | model compression and the privacy check |

## Changing the 3D room

The room is generated from code; there is no hand-edited `.blend` in the repo.

```sh
# 1. build + bake (Blender 5.1; --hq bakes at full quality, ~2-3 min on a recent GPU)
blender --background --factory-startup --python blender/build_desk.py -- blender/export/desk.glb blender/desk.blend --bake --hq
# 2. compress for the web (WebP textures + meshopt geometry) into src/assets/desk.glb
npm run model
```

`npm run model` refuses to write the file if any object moved or lost geometry: anything the site animates (`pick_*`, `anim_*`, the d20, clock hands) is kept at full precision. `blender/make_keycap_atlas.py` regenerates the keyboard legends; it expects Arial Bold at `C:/Windows/Fonts/arialbd.ttf`, so adjust the path on other systems.

## Deploy

Pushing `main` deploys to GitHub Pages through `.github/workflows/deploy.yml`. The custom domain is set in the repository's Pages settings. `ci.yml` builds the site and runs `node scripts/check-privacy.mjs`.

## Credits

See `CREDITS.md`. Code is MIT (`LICENSE`).
