# Credits

Third-party material used by dontcallmejames.dev, and where it came from. The site's own code is MIT (see `LICENSE`).

## Libraries

| Package | Licence | Used for |
|---|---|---|
| [three.js](https://github.com/mrdoob/three.js) 0.187 | MIT | WebGL renderer, glTF loader, post-processing, meshopt decoder (`three/examples/jsm/libs`) |
| [Vite](https://github.com/vitejs/vite) | MIT | build tool (not shipped) |
| [glTF-Transform](https://github.com/donmccurdy/glTF-Transform), [meshoptimizer](https://github.com/zeux/meshoptimizer), [sharp](https://github.com/lovell/sharp) | MIT / MIT / Apache-2.0 | compressing the Blender export (`npm run model`; not shipped) |

## Fonts (SIL Open Font License 1.1)

Self-hosted; nothing is loaded from a font CDN. The `@fontsource` packages ship each font's OFL licence in `node_modules/@fontsource*/<font>/LICENSE`; Funnel Sans's licence sits next to its file.

| Font | Copyright | Delivered via |
|---|---|---|
| Tilt Warp | Copyright 2019 The Tilt Project Authors (https://github.com/googlefonts/Tilt-Fonts) | `@fontsource/tilt-warp` |
| Bungee | Copyright 2023 The Bungee Project Authors (https://github.com/djrrb/Bungee) | `@fontsource/bungee` |
| Cinzel | Copyright 2020 The Cinzel Project Authors (https://github.com/NDISCOVER/Cinzel) | `@fontsource/cinzel` |
| JetBrains Mono | Copyright 2020 The JetBrains Mono Project Authors (https://github.com/JetBrains/JetBrainsMono) | `@fontsource-variable/jetbrains-mono` |
| Funnel Sans | Copyright 2024 The Funnel Project Authors (https://github.com/Dicotype/Funnel) | `public/fonts/funnel-sans-latin.woff2`, licence `public/fonts/OFL-FunnelSans.txt` |

## Digital Rain shader

`src/rain.frag` is a byte-identical copy of a file from another repository by the same author.

- Repository: `dontcallmejames/hermes-animated-themes` (https://github.com/dontcallmejames/hermes-animated-themes)
- Path: `themes/digital-rain/src/rain.frag`
- Commit: `c22bdc57186cb32630858591bbc01c65bc3a4719`
- Size and hash: 10,361 bytes, LF line endings, sha256 `bb6d5fc33fbe5f7f2175154e700975a85f0581cddfa54ec99ee1b4bcf70f1260`
- Licence: MIT, Copyright (c) 2026 dontcallmejames

The file is not edited. GLSL needs `#version 300 es` on line 1, so the notice lives here instead of in the shader.

## 3D room

The desk, room and every prop are generated from code by `blender/build_desk.py` (Blender 5.1, Cycles-baked lighting) and compressed by `scripts/optimize-model.mjs`. The keycap legends are drawn by `blender/make_keycap_atlas.py`. No third-party models or textures.

## Media

Every screenshot shows the author's own projects.

| Shown in | Source | Stored as |
|---|---|---|
| Hermes Animated Themes | `dontcallmejames/hermes-animated-themes` @ `c22bdc5`, `themes/digital-rain/previews/redesign-digital-rain.jpg` | `public/shots/hermes-animated-themes/redesign-digital-rain.jpg` |
| CodexBar for Windows | `dontcallmejames/CodexBar-Windows` @ `1bdf1ff`, `docs/screenshots/windows-{codex,claude}-preview.png` | `public/shots/codexbar-windows/` |
| Veyra | `dontcallmejames/veyra-vscode` @ `4d0b376`, `resources/screenshots/0{1,2}-*.png` | `public/shots/veyra/` |
| Digital Rain for Claude | `dontcallmejames/claude-digital-rain` @ `bf36da6`, `docs/{green-rain-touch,paper-sepia}.jpg` (shader renders, not app screenshots) | `public/shots/digital-rain-for-claude/` |
| Atlas 1 | `dontcallmejames/atlas-1` @ `322db99`, `docs/screenshots/01-home-light.png`, cropped to 932×622 | `public/shots/atlas-1/home-light-crop.png` |
| FATHOM / FATHOM (ASCII) | the author's game, as shown on https://fathom-sprites.vercel.app/roadmap and https://fathom-three-nu.vercel.app | `public/shots/fathom/` |
| Share image | a render of this site's own desk scene | `public/og.jpg` |
