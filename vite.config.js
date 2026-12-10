import { defineConfig } from 'vite';
import { PROJECTS } from './src/projects.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Content-Security-Policy for the built site (GitHub Pages can't send headers, so it rides in a
// meta tag). Verified against the whole flow: WebGL shaders, Web Audio, the meshopt wasm decoder,
// blob: textures unpacked by GLTFLoader, data: icons and the one inlined font subset.
// Dev mode is left alone: Vite's HMR needs inline scripts and a websocket.
const CSP = [
  "default-src 'none'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self' blob:",
  "worker-src 'self' blob:",
  "media-src 'none'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

// Without JavaScript the site is just a list of projects, written into the HTML at build time.
const noscriptList = () => `<noscript>
    <style>canvas,.layer,.corner,#os,#crtfx,#loadmsg{display:none}</style>
    <div class="plain"><header><h1>dontcallmejames</h1><p>Agent wrangler · Tool maker · Game tinkerer</p><p>This site is an interactive desk; turn on JavaScript for the full version.</p></header>
    <ol>${PROJECTS.map((p) => `<li><h2>${esc(p.title)} <small>${esc(p.status)}</small></h2><p>${esc(p.summary)}</p>${(p.links || []).filter(([, h]) => /^https?:\/\//.test(h)).map(([l, h]) => `<a href="${esc(h)}" rel="noopener noreferrer">${esc(l)}</a>`).join(' · ')}</li>`).join('')}</ol>
    <footer><a href="https://github.com/dontcallmejames">GitHub</a> · <a href="https://x.com/dontcallmejames">X</a></footer></div>
  </noscript>`;

export default defineConfig({
  plugins: [{
    name: 'dcmj-html',
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        html = html.replace('<!--noscript-list-->', noscriptList());
        if (!ctx.server) html = html.replace('<meta charset="utf-8">', `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${CSP}">`);
        return html;
      },
    },
  }],
});
