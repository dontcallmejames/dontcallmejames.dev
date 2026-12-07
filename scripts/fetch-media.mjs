#!/usr/bin/env node
// Downloads project media from public repos at pinned commits (spec §6.3) into
// src/assets/projects/<slug>/ and records sha256 + byte size in media-manifest.json.
//
// Usage: node scripts/fetch-media.mjs [--check]
//   --check  re-hash files already on disk against the manifest; no network.
//
// Entries with `store: false` are fetched only to verify and record their hash
// (the shader is copied byte-identical into src/shaders/ by its own lane; the
// transcript source is excerpted into content, not shipped as a file).

import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const manifestPath = path.join(root, 'scripts', 'media-manifest.json');
const OWNER = 'dontcallmejames';

const SOURCES = [
  { slug: 'hermes-animated-themes', repo: 'hermes-animated-themes', commit: 'c22bdc57186cb32630858591bbc01c65bc3a4719', path: 'themes/digital-rain/previews/green-rain.jpg', bytes: 79537, kind: 'render', use: 'exhibit poster + detail lead' },
  { slug: 'hermes-animated-themes', repo: 'hermes-animated-themes', commit: 'c22bdc57186cb32630858591bbc01c65bc3a4719', path: 'themes/digital-rain/previews/redesign-digital-rain.jpg', bytes: 80297, kind: 'screenshot', use: 'detail gallery + WebGL failure still' },
  { slug: 'hermes-animated-themes', repo: 'hermes-animated-themes', commit: 'c22bdc57186cb32630858591bbc01c65bc3a4719', path: 'themes/digital-rain/src/rain.frag', bytes: 10361, sha256: 'bb6d5fc33fbe5f7f2175154e700975a85f0581cddfa54ec99ee1b4bcf70f1260', kind: 'code', use: 'live exhibit (copied to src/shaders/rain.frag)', store: false },
  { slug: 'codexbar-windows', repo: 'CodexBar-Windows', commit: '1bdf1ffe2453997539bbcf13aaa184769d2e0ad0', path: 'docs/screenshots/windows-codex-preview.png', bytes: 16688, kind: 'screenshot', use: 'station + detail lead' },
  { slug: 'codexbar-windows', repo: 'CodexBar-Windows', commit: '1bdf1ffe2453997539bbcf13aaa184769d2e0ad0', path: 'docs/screenshots/windows-claude-preview.png', bytes: 23119, kind: 'screenshot', use: 'detail gallery' },
  { slug: 'goal-prompt-coach', repo: 'claude-goal-prompt-coach', commit: '8b2be01294e35f54abd17d042cf7d55c02ba1416', path: 'examples/01-make-my-app-faster.md', kind: 'transcript', use: 'transcript text (excerpt, condensed)', store: false },
  { slug: 'veyra', repo: 'veyra-vscode', commit: '4d0b376f2ec7950ac2b3768af8db70a7fba4a372', path: 'resources/screenshots/01-conversation-dark.png', bytes: 166719, kind: 'screenshot', use: 'station + detail lead' },
  { slug: 'veyra', repo: 'veyra-vscode', commit: '4d0b376f2ec7950ac2b3768af8db70a7fba4a372', path: 'resources/screenshots/02-trust-center-light.png', bytes: 170373, kind: 'screenshot', use: 'detail gallery' },
  { slug: 'digital-rain-for-claude', repo: 'claude-digital-rain', commit: 'bf36da6b24c6c61237d911b6392817b4fa68d730', path: 'docs/green-rain-touch.jpg', bytes: 176021, kind: 'render', use: 'station + detail lead' },
  { slug: 'digital-rain-for-claude', repo: 'claude-digital-rain', commit: 'bf36da6b24c6c61237d911b6392817b4fa68d730', path: 'docs/paper-sepia.jpg', bytes: 189493, kind: 'render', use: 'detail gallery' },
  { slug: 'atlas-1', repo: 'atlas-1', commit: '322db99730835e20ad7e82dba68c375c10b38075', path: 'docs/screenshots/01-home-light.png', bytes: 212576, kind: 'design-preview', use: 'station + detail lead' },
];

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
const rawUrl = (s) => `https://raw.githubusercontent.com/${OWNER}/${s.repo}/${s.commit}/${s.path}`;
const localRel = (s) => (s.store === false ? null : `src/assets/projects/${s.slug}/${path.posix.basename(s.path)}`);

async function check() {
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  let bad = 0;
  for (const e of manifest.files) {
    if (!e.file) continue;
    const abs = path.join(root, e.file);
    if (!existsSync(abs)) { console.error(`MISSING ${e.file}`); bad++; continue; }
    const got = sha256(await readFile(abs));
    if (got !== e.sha256) { console.error(`CHANGED ${e.file} (manifest ${e.sha256.slice(0, 12)}, disk ${got.slice(0, 12)})`); bad++; }
    else console.log(`ok ${e.file}`);
  }
  process.exit(bad ? 1 : 0);
}

async function fetchAll() {
  const files = [];
  let failures = 0;
  for (const s of SOURCES) {
    const url = rawUrl(s);
    const res = await fetch(url);
    if (!res.ok) { console.error(`FAIL ${res.status} ${url}`); failures++; continue; }
    const buf = Buffer.from(await res.arrayBuffer());
    const hash = sha256(buf);
    const problems = [];
    if (s.bytes && buf.length !== s.bytes) problems.push(`size ${buf.length} != expected ${s.bytes}`);
    if (s.sha256 && hash !== s.sha256) problems.push(`sha256 ${hash} != expected ${s.sha256}`);
    if (problems.length) { console.error(`FAIL ${s.path}: ${problems.join('; ')}`); failures++; continue; }
    const rel = localRel(s);
    if (rel) {
      await mkdir(path.dirname(path.join(root, rel)), { recursive: true });
      await writeFile(path.join(root, rel), buf);
    }
    files.push({
      slug: s.slug,
      source: `${OWNER}/${s.repo}`,
      commit: s.commit,
      path: s.path,
      url,
      kind: s.kind,
      use: s.use,
      file: rel,
      bytes: buf.length,
      sha256: hash,
    });
    console.log(`ok ${s.slug} ${s.path} ${buf.length} B ${hash.slice(0, 12)}${rel ? ` -> ${rel}` : ' (verified, not stored)'}`);
  }
  if (failures) { console.error(`${failures} source(s) failed; manifest not written`); process.exit(1); }
  const manifest = {
    note: 'Generated by scripts/fetch-media.mjs from public repos at pinned commits. Do not hand-edit hashes.',
    files,
  };
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  console.log(`wrote scripts/media-manifest.json (${files.length} entries)`);
}

if (process.argv.includes('--check')) await check();
else await fetchAll();
