#!/usr/bin/env node
// Check #15 · Anti-slop (automated subset of the A01–A12 rubric).
// Scans built CSS (dist/**/*.css + inline <style>), the CSS in src/ (so source
// comments count), and the visible text of every built HTML page.
// Prints the manual A01–A12 checklist for check #18 at the end.

import { existsSync, readFileSync, readdirSync, statSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');

// Gradients allowed by name. Expected to stay empty; any entry needs a comment
// saying which file uses it and why it is not decoration.
const GRADIENT_ALLOWLIST = [
  // (none)
];

const BANNED_FONTS = [/\bInter\b/, /\bSpace Grotesk\b/, /\bIBM Plex\b/, /\bPoppins\b/];
const BANNED_PHRASES = ["hi, i'm", 'hi, i’m', 'crafting', 'seamless', 'cutting-edge', 'next-generation', 'innovative', 'at the intersection of', 'passionate', 'learn more', 'explore'];

const errors = [];
const log = [];
const say = (s) => { log.push(s); console.log(s); };

function walk(dir) {
  if (!existsSync(dir)) return [];
  const out = [];
  for (const name of readdirSync(dir)) {
    const abs = path.join(dir, name);
    if (statSync(abs).isDirectory()) out.push(...walk(abs));
    else out.push(abs);
  }
  return out;
}
const rel = (f) => path.relative(root, f).split(path.sep).join('/');

function checkCss(label, css) {
  const noComments = css.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const re of BANNED_FONTS) if (re.test(noComments)) errors.push(`${label}: banned font ${re.source.replace(/\\b/g, '')}`);
  if (/backdrop-filter\s*:/i.test(noComments)) errors.push(`${label}: backdrop-filter`);
  if (/background-clip\s*:\s*text/i.test(noComments) || /-webkit-background-clip\s*:\s*text/i.test(noComments)) errors.push(`${label}: background-clip: text`);
  for (const m of noComments.matchAll(/(?:repeating-)?(?:linear|radial|conic)-gradient\(/gi)) {
    const ctx = noComments.slice(Math.max(0, m.index - 80), m.index + 80);
    if (!GRADIENT_ALLOWLIST.some((a) => ctx.includes(a))) errors.push(`${label}: gradient not in allowlist near "${ctx.replace(/\s+/g, ' ').slice(60, 140)}"`);
  }
  for (const m of noComments.matchAll(/border(?:-(?:top|bottom)-(?:left|right)|-(?:start|end)-(?:start|end))?-radius\s*:\s*([^;}]+)/gi)) {
    const values = m[1].replace(/!important/, '').trim();
    const nonZero = values.split(/[\s/]+/).some((v) => {
      if (/^var\(/.test(v)) return false; // tokens are checked where they are defined
      const n = parseFloat(v);
      return Number.isFinite(n) && n !== 0;
    });
    if (nonZero) errors.push(`${label}: border-radius ${values}`);
  }
  for (const m of noComments.matchAll(/--radius[\w-]*\s*:\s*([^;}]+)/gi)) {
    const n = parseFloat(m[1]);
    if (Number.isFinite(n) && n !== 0) errors.push(`${label}: radius token ${m[0].trim()}`);
  }
}

function visibleText(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|template|noscript|svg)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<head\b[\s\S]*?<\/head>/i, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&#x27;/g, "'").replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ');
}
const stripTags = (s) => s.replace(/<svg\b[\s\S]*?<\/svg>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const EMOJI = /\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F/u;

if (!existsSync(dist)) {
  errors.push('dist/ not built (run npm run build first)');
} else {
  const files = walk(dist);
  // CSS files in the build.
  for (const f of files.filter((f) => f.endsWith('.css'))) checkCss(rel(f), readFileSync(f, 'utf8'));
  // HTML pages.
  const pages = files.filter((f) => f.endsWith('.html'));
  for (const f of pages) {
    const label = rel(f);
    const html = readFileSync(f, 'utf8');
    for (const m of html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) checkCss(`${label} <style>`, m[1]);
    for (const m of html.matchAll(/\sstyle\s*=\s*"([^"]*)"/gi)) checkCss(`${label} style=""`, m[1]);
    const text = visibleText(html);
    const lower = text.toLowerCase();
    for (const p of BANNED_PHRASES) if (new RegExp(`\\b${p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i').test(lower)) errors.push(`${label}: phrase "${p}"`);
    const em = text.match(EMOJI);
    if (em) errors.push(`${label}: emoji in visible text (${em[0]})`);
    const h1s = (html.match(/<h1\b/gi) || []).length;
    if (h1s > 1) errors.push(`${label}: ${h1s} h1 elements`);
    for (const m of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
      const t = stripTags(m[2]);
      if (!t || !/[\p{L}\p{N}]/u.test(t)) errors.push(`${label}: link with no text label (${m[1].match(/href="([^"]*)"/)?.[1] ?? '?'})`);
      if (/→\s*$/.test(t)) errors.push(`${label}: link text ends with an arrow ("${t}")`);
    }
  }
  say(`scanned ${pages.length} pages and ${files.filter((f) => f.endsWith('.css')).length} CSS files in dist/`);
}
// Source CSS (keeps comments, so the gradient allowlist comment lives here).
for (const f of walk(path.join(root, 'src')).filter((f) => /\.(css|astro)$/.test(f))) {
  const src = readFileSync(f, 'utf8');
  const css = f.endsWith('.css') ? src : [...src.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join('\n');
  if (css) checkCss(rel(f), css);
}

const unique = [...new Set(errors)];
for (const e of unique) say(`FAIL ${e}`);
say(unique.length ? `check-antislop: ${unique.length} problem(s)` : 'check-antislop: PASS');

say(`
Manual anti-slop rubric for check #18 (score each Pass / N/A with a cited screenshot or excerpt; any Fail blocks):
  A01 Lead with work: at 1440x900 and 390x844, name one project and find a project link without scrolling or JS.
  A02 Prove what shipped: open every featured destination; trace each claim to an artifact; no unsupported superlatives.
  A03 Show real artifacts: every featured item has an asset tied to what it depicts, with meaningful alt and caption.
  A04 Design the hierarchy: in grayscale (filter: grayscale(1)) at both widths the lead item still wins.
  A05 Own a small visual system: the registration pair shows up in two meaningful spots; each accent's job is commented.
  A06 Edit out interchangeable copy: hide the name, read the hero and every summary aloud; revise reusable lines.
  A07 Make navigation literal: home -> index -> detail -> back with touch and keyboard, no explanation needed.
  A08 Put novelty where it helps: reduced motion + enhancement off keeps the same evidence, links and order.
  A09 Keep states truthful: click every control, force the WebGL failure; no false live/success state.
  A10 Polish small screens and edge states: 320 px, zoom, keyboard, reduced motion; long titles wrap; focus unoccluded.
  A11 Let the site age honestly: dated content has an owner/date; no empty or stale sections.
  A12 Test the no-script page: JS off, demo requests blocked; Home -> project -> public artifact -> back works.`);

mkdirSync(path.join(root, 'qa'), { recursive: true });
writeFileSync(path.join(root, 'qa', 'antislop.log'), log.join('\n') + '\n');
process.exit(unique.length ? 1 : 0);
