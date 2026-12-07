// @ts-check
import { defineConfig } from 'astro/config';

// Production builds use base '/'. The repository-prefix preview build sets
// BASE (or passes --base) so every internal URL is proven base-aware.
const base = process.env.BASE || '/';

export default defineConfig({
  site: 'https://dontcallmejames.dev',
  base,
  trailingSlash: 'always',
  output: 'static',
  build: {
    format: 'directory',
  },
  integrations: [],
});
