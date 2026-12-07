# dontcallmejames.dev

The source of my portfolio site. It is a static [Astro](https://astro.build) site with no UI framework and no runtime dependencies.

The home page is a tuner: a dial with six stations, one per featured project. Turn it, or use the arrow keys, and the page switches project. Without JavaScript the same six projects are a plain list with working links. One station runs the real Digital Rain shader from another of my repos, but only after you press "Try Digital Rain". Nothing loads until then. Each featured project also has its own page under `/projects/<slug>/`, and `/projects/` lists everything, including private work (text only).

## Requirements

- Node 24 or newer (`.nvmrc` says 24)
- npm
- For the browser tests: Microsoft Edge installed locally. CI uses Playwright's bundled Chromium. Never run `npx playwright install` locally.

## Local development

```sh
npm ci
npm run dev        # dev server on http://localhost:4321
npm run build      # production build into dist/
npm run preview    # serve dist/ locally
```

Project copy lives in `src/content/projects/*.md`. The frontmatter schema is in `src/content.config.ts`, and the entries are read through `src/lib/projects.ts`. Images go in `src/assets/projects/<slug>/`, and `scripts/fetch-media.mjs` downloads the pinned ones and records their hashes in `scripts/media-manifest.json`. Every internal link goes through `withBase()` in `src/lib/url.ts`.

## Checks

```sh
npm run verify
```

`verify` runs these in order and stops at the first failure:

1. `npm ci`, then confirm `package-lock.json` did not change
2. `npm run check` (`astro check`: types and content schema)
3. `npm run build` and `npm run build:preview` (the preview build uses the base path `/dontcallmejames.dev/` to prove links are base-aware)
4. `npm run test:links` on both builds
5. `npm run test:privacy` (no email addresses, local paths, internal names or private links in files or built output; one commit identity)
6. `npm run test:nojs`, `test:tuner`, `test:reduced` and `test:rain` (Playwright: no-JavaScript path, keyboard and touch tuner, reduced motion, shader gating and fallback)
7. `npm run test:a11y` (axe, WCAG 2.2 AA) and `npm run test:reflow` (320 px width and 200% text zoom, target sizes)
8. `npm run test:shader` (the shader file hash, and `CREDITS.md` naming its source)
9. `npm run test:budget` (transfer size on a cold mobile load)
10. `npm run test:fonts` and `npm run test:antislop`
11. `npm run test:screens` (writes screenshots to `qa/screens/`)

`npm run test:lighthouse` is separate and not part of `verify`. Logs go to `qa/`, which is gitignored.

Playwright serves the built site with `npm run preview` on port 4321. Don't run two test commands at once, because they will fight over that port.

## Deploy

Pushes to `main` deploy to GitHub Pages through `.github/workflows/deploy.yml`, which builds with the official Astro action and publishes with `actions/deploy-pages`. Pull requests and pushes also run `.github/workflows/ci.yml`.

- Production builds use `site: https://dontcallmejames.dev` and base `/`.
- To build for a repository-prefixed address instead, set `BASE`, for example `BASE=/dontcallmejames.dev/ npm run build`. A root-based production build will not render assets correctly at a prefixed address, which is why the preview build exists.
- The custom domain is configured in the repository's Pages settings and at the DNS provider, not in this repo.

## Licence and credits

The site's code is MIT, see `LICENSE`. Fonts, the shader and every image are credited with their sources and licences in `CREDITS.md`.
