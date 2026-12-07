# Credits

Third-party material used by dontcallmejames.dev, and where it came from. The site's own code is MIT (see `LICENSE`).

## Fonts (SIL Open Font License 1.1)

Both fonts are self-hosted as Latin subsets in `public/fonts/`. Each licence is shipped next to its font file.

| Font | Copyright | Licence file |
|---|---|---|
| Workbench | Copyright 2021 The Workbench Project Authors (https://github.com/jenskutilek/homecomputer-fonts) | `public/fonts/OFL-Workbench.txt` |
| Funnel Sans | Copyright 2024 The Funnel Project Authors (https://github.com/Dicotype/Funnel) | `public/fonts/OFL-FunnelSans.txt` |

Source: the Google Fonts CSS2 API (latin subsets), fetched once when the site was built.

## Digital Rain shader

`src/shaders/rain.frag` is a byte-identical copy of a file from another repository by the same author.

- Repository: `dontcallmejames/hermes-animated-themes` (https://github.com/dontcallmejames/hermes-animated-themes)
- Path: `themes/digital-rain/src/rain.frag`
- Commit: `c22bdc57186cb32630858591bbc01c65bc3a4719`
- Size and hash: 10,361 bytes, LF line endings, sha256 `bb6d5fc33fbe5f7f2175154e700975a85f0581cddfa54ec99ee1b4bcf70f1260`
- Licence: MIT

> MIT License. Copyright (c) 2026 dontcallmejames
>
> Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

The file is not edited. GLSL needs `#version 300 es` on line 1, so the notice lives here and in a comment at the top of `src/scripts/rain-exhibit.ts` instead of in the shader.

## Media

Every image comes from a public MIT repository owned by the site's author, downloaded by `scripts/fetch-media.mjs` from a pinned commit. `scripts/media-manifest.json` records the byte size and sha256 of each file.

| Project page | Repository @ commit | Path in that repository | Kind | Stored as |
|---|---|---|---|---|
| Hermes Animated Themes | `dontcallmejames/hermes-animated-themes` @ `c22bdc57186cb32630858591bbc01c65bc3a4719` | `themes/digital-rain/previews/green-rain.jpg` | render | `src/assets/projects/hermes-animated-themes/green-rain.jpg` |
| Hermes Animated Themes | `dontcallmejames/hermes-animated-themes` @ `c22bdc57186cb32630858591bbc01c65bc3a4719` | `themes/digital-rain/previews/redesign-digital-rain.jpg` | screenshot | `src/assets/projects/hermes-animated-themes/redesign-digital-rain.jpg` |
| CodexBar for Windows | `dontcallmejames/CodexBar-Windows` @ `1bdf1ffe2453997539bbcf13aaa184769d2e0ad0` | `docs/screenshots/windows-codex-preview.png` | screenshot | `src/assets/projects/codexbar-windows/windows-codex-preview.png` |
| CodexBar for Windows | `dontcallmejames/CodexBar-Windows` @ `1bdf1ffe2453997539bbcf13aaa184769d2e0ad0` | `docs/screenshots/windows-claude-preview.png` | screenshot | `src/assets/projects/codexbar-windows/windows-claude-preview.png` |
| Veyra | `dontcallmejames/veyra-vscode` @ `4d0b376f2ec7950ac2b3768af8db70a7fba4a372` | `resources/screenshots/01-conversation-dark.png` | screenshot | `src/assets/projects/veyra/01-conversation-dark.png` |
| Veyra | `dontcallmejames/veyra-vscode` @ `4d0b376f2ec7950ac2b3768af8db70a7fba4a372` | `resources/screenshots/02-trust-center-light.png` | screenshot | `src/assets/projects/veyra/02-trust-center-light.png` |
| Digital Rain for Claude | `dontcallmejames/claude-digital-rain` @ `bf36da6b24c6c61237d911b6392817b4fa68d730` | `docs/green-rain-touch.jpg` | render | `src/assets/projects/digital-rain-for-claude/green-rain-touch.jpg` |
| Digital Rain for Claude | `dontcallmejames/claude-digital-rain` @ `bf36da6b24c6c61237d911b6392817b4fa68d730` | `docs/paper-sepia.jpg` | render | `src/assets/projects/digital-rain-for-claude/paper-sepia.jpg` |
| Atlas 1 | `dontcallmejames/atlas-1` @ `322db99730835e20ad7e82dba68c375c10b38075` | `docs/screenshots/01-home-light.png` | design preview, cropped | `src/assets/projects/atlas-1/home-light-crop.png` |

Notes:

- The Atlas 1 image is a 932 by 622 crop of the upstream screenshot. The header, the greeting line and the side panels are removed. The manifest keeps the crop description and the upstream hash.
- The Digital Rain for Claude images are renders of the shader. Its repository says they are not screenshots of the app.
- The Goal Prompt Coach page shows a condensed excerpt of `examples/01-make-my-app-faster.md` from `dontcallmejames/claude-goal-prompt-coach` @ `8b2be01294e35f54abd17d042cf7d55c02ba1416`. It is text, not an image.
- The "dcmj" and "Game servers page" entries are text and links only, pinned to `dontcallmejames/dcmj` @ `b0ef412b3bc0c84139d15f99ded1c147425e57bc` and `dontcallmejames/james-games` @ `eaba0e03d630e76ff311ed8772a2364aed0711b5`.
