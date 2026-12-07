#!/usr/bin/env node
// Check #4 · Link check (no dependencies).
//
//   node scripts/check-links.mjs <outDir> [--base /prefix/] [--external]
//
// For every HTML file in <outDir>:
//  - every internal href / src / srcset / og:image resolves to a file in <outDir>
//    (internal = relative, root-relative, or on https://dontcallmejames.dev);
//    with --base, root-relative URLs must start with the base prefix;
//  - every #fragment exists as an id on the target page;
//  - every external URL is in the allowlist below (exact match);
//  - with --external (run online by Verify), every allowlisted URL that is used
//    answers 200/301/302.

import { existsSync, readFileSync, readdirSync, statSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE_ORIGIN = 'https://dontcallmejames.dev';

// Exact external URLs allowed on the site (spec §6.2 links + the header GitHub
// profile link from §5.1). Adding one needs a matching content/spec change.
const EXTERNAL_ALLOWLIST = new Set([
  'https://github.com/dontcallmejames',
  'https://github.com/dontcallmejames/hermes-animated-themes',
  'https://github.com/dontcallmejames/CodexBar-Windows/releases',
  'https://github.com/dontcallmejames/CodexBar-Windows',
  'https://github.com/dontcallmejames/claude-goal-prompt-coach',
  'https://marketplace.visualstudio.com/items?itemName=dontcallmejames.veyra-vscode',
  'https://github.com/dontcallmejames/veyra-vscode',
  'https://github.com/dontcallmejames/claude-digital-rain',
  'https://github.com/dontcallmejames/atlas-1',
  'https://games.dontcallmejames.com/',
  'https://github.com/dontcallmejames/dcmj',
]);

const args = process.argv.slice(2);
const outArg = args.find((a) => !a.startsWith('--') && args[args.indexOf(a) - 1] !== '--base');
const baseIdx = args.indexOf('--base');
const base = baseIdx >= 0 ? args[baseIdx + 1] : '/';
const checkExternal = args.includes('--external');
if (!outArg) { console.error('usage: check-links.mjs <outDir> [--base /prefix/] [--external]'); process.exit(2); }
const outDir = path.resolve(root, outArg);
if (!existsSync(outDir)) { console.error(`check-links: ${outArg}/ does not exist (build first)`); process.exit(1); }
const basePrefix = base.endsWith('/') ? base : `${base}/`;

const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const abs = path.join(dir, name);
    if (statSync(abs).isDirectory()) out.push(...walk(abs));
    else out.push(abs);
  }
  return out;
}

const htmlFiles = walk(outDir).filter((f) => f.endsWith('.html'));
const idCache = new Map();
function idsOf(file) {
  if (!idCache.has(file)) {
    const html = readFileSync(file, 'utf8');
    const ids = new Set();
    for (const m of html.matchAll(/\sid\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)) ids.add(decode(m[1] ?? m[2] ?? m[3]));
    for (const m of html.matchAll(/<a\s[^>]*\bname\s*=\s*"([^"]*)"/gi)) ids.add(decode(m[1]));
    idCache.set(file, ids);
  }
  return idCache.get(file);
}

// URL path (already stripped of base) -> file in outDir, or null.
function resolveFile(urlPath) {
  let p = decodeURIComponent(urlPath);
  if (p.endsWith('/')) p += 'index.html';
  const abs = path.join(outDir, ...p.split('/').filter(Boolean));
  if (existsSync(abs) && statSync(abs).isFile()) return abs;
  return null;
}

function urlsIn(html) {
  const found = [];
  const tagRe = /<([a-z][a-z0-9-]*)\b([^>]*)>/gi;
  let t;
  while ((t = tagRe.exec(html))) {
    const [, tag, attrs] = t;
    const lower = tag.toLowerCase();
    if (lower === 'template') continue; // contents still scanned; tag itself has no URLs
    const attrRe = /\s([a-z:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gi;
    let a;
    const attrMap = {};
    while ((a = attrRe.exec(attrs))) attrMap[a[1].toLowerCase()] = decode(a[2] ?? a[3] ?? a[4]);
    for (const name of ['href', 'src', 'poster', 'action']) if (attrMap[name] !== undefined) found.push({ tag: lower, attr: name, url: attrMap[name] });
    for (const name of ['srcset', 'imagesrcset']) {
      if (attrMap[name] !== undefined) for (const part of attrMap[name].split(',')) {
        const u = part.trim().split(/\s+/)[0];
        if (u) found.push({ tag: lower, attr: name, url: u });
      }
    }
    if (lower === 'meta' && /^(og:image|og:url|twitter:image)$/.test(attrMap.property ?? attrMap.name ?? '') && attrMap.content) {
      found.push({ tag: lower, attr: 'content', url: attrMap.content });
    }
  }
  return found;
}

const errors = [];
const externalsUsed = new Set();
let checked = 0;

for (const file of htmlFiles) {
  const rel = path.relative(outDir, file).split(path.sep).join('/');
  const pageUrlPath = '/' + rel.replace(/index\.html$/, ''); // e.g. /projects/veyra/ or /404.html
  const pageUrl = new URL(basePrefix.replace(/\/$/, '') + pageUrlPath, SITE_ORIGIN);
  const html = readFileSync(file, 'utf8');
  for (const { tag, attr, url } of urlsIn(html)) {
    checked++;
    if (!url || /^(mailto:|tel:|data:|javascript:)/i.test(url)) {
      if (/^javascript:/i.test(url)) errors.push(`${rel}: <${tag} ${attr}> javascript: URL`);
      continue;
    }
    let u;
    try { u = new URL(url, pageUrl); } catch { errors.push(`${rel}: unparsable ${attr}="${url}"`); continue; }
    const isAbsolute = /^[a-z][a-z\d+.-]*:|^\/\//i.test(url);
    if (u.origin !== SITE_ORIGIN) {
      if (!EXTERNAL_ALLOWLIST.has(u.href) && !EXTERNAL_ALLOWLIST.has(url)) errors.push(`${rel}: external URL not in allowlist: ${url}`);
      else externalsUsed.add(EXTERNAL_ALLOWLIST.has(url) ? url : u.href);
      continue;
    }
    // Internal (root-relative, relative, or absolute on the site origin).
    // Root-relative and site-absolute URLs must carry the base prefix; a relative
    // URL that climbs out of the base resolves outside it and fails here too.
    if (!u.pathname.startsWith(basePrefix)) {
      errors.push(`${rel}: ${attr}="${url}" resolves to ${u.pathname}, outside base ${basePrefix}${isAbsolute ? '' : ' (missing withBase()?)'}`);
      continue;
    }
    const stripped = '/' + u.pathname.slice(basePrefix.length);
    const target = resolveFile(stripped);
    if (!target) { errors.push(`${rel}: ${attr}="${url}" -> no file for ${stripped}`); continue; }
    if (u.hash && u.hash.length > 1 && target.endsWith('.html')) {
      const id = decodeURIComponent(u.hash.slice(1));
      if (!idsOf(target).has(id)) errors.push(`${rel}: ${attr}="${url}" -> #${id} not found in ${path.relative(outDir, target)}`);
    }
  }
}

const log = [];
const say = (s) => { log.push(s); console.log(s); };
say(`check-links ${outArg} (base ${basePrefix}): ${htmlFiles.length} pages, ${checked} URLs, ${externalsUsed.size} distinct external`);

if (checkExternal) {
  for (const url of [...externalsUsed].sort()) {
    try {
      const res = await fetch(url, { method: 'GET', redirect: 'manual', headers: { 'user-agent': 'dontcallmejames.dev link check' } });
      const ok = [200, 301, 302].includes(res.status);
      say(`${ok ? 'ok  ' : 'FAIL'} ${res.status} ${url}`);
      if (!ok) errors.push(`external ${url} answered ${res.status}`);
    } catch (e) {
      errors.push(`external ${url} failed: ${e.message}`);
    }
  }
}

for (const e of errors) say(`FAIL ${e}`);
say(errors.length ? `check-links: ${errors.length} problem(s)` : 'check-links: PASS');
mkdirSync(path.join(root, 'qa'), { recursive: true });
writeFileSync(path.join(root, 'qa', `links-${path.basename(outDir)}${checkExternal ? '-external' : ''}.log`), log.join('\n') + '\n');
process.exit(errors.length ? 1 : 0);
