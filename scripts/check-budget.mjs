#!/usr/bin/env node
// Check #13 · Transfer budget.
// Playwright + CDP Network.loadingFinished.encodedDataLength; fresh context,
// cache disabled, 390x844, no input, 5 s window, against `astro preview`.
// Pages: / and /projects/hermes-animated-themes/. Then clicks "Try Digital Rain"
// (when present) and logs the demo's extra bytes separately (informational).
//
// Env: PREVIEW_URL (default: start `astro preview` on port 4321 unless already up),
//      CI (uses Playwright's chromium instead of installed Edge).

import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const KiB = 1024;
const LIMITS = { total: 350 * KiB, htmlCss: 50 * KiB, js: 25 * KiB, fonts: 65 * KiB, largestImage: 150 * KiB };
const DEMO_TARGET = 40 * KiB;
const PAGES = ['/', '/projects/hermes-animated-themes/'];
const WINDOW_MS = 5000;

// ---- preview server (shared shape with lighthouse.mjs) ----
async function isUp(url) {
  try { const r = await fetch(url); return r.ok; } catch { return false; }
}
async function ensurePreview() {
  const url = process.env.PREVIEW_URL || 'http://localhost:4321/';
  if (await isUp(url)) return { url, stop: () => {} };
  const port = new URL(url).port || '4321';
  const child = spawn(process.execPath, [path.join(root, 'node_modules', 'astro', 'bin', 'astro.mjs'), 'preview', '--port', port], {
    cwd: root, stdio: 'ignore', windowsHide: true, env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' },
  });
  for (let i = 0; i < 60; i++) {
    if (await isUp(url)) break;
    await new Promise((r) => setTimeout(r, 500));
  }
  if (!(await isUp(url))) { child.kill(); throw new Error(`preview server did not start at ${url} (run npm run build first)`); }
  const stop = () => {
    if (process.platform === 'win32') { try { execFileSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' }); } catch {} }
    else child.kill();
  };
  return { url, stop };
}

function classify(type, mime, url) {
  if (type === 'Document' || type === 'Stylesheet') return 'htmlCss';
  if (type === 'Script') return 'js';
  if (type === 'Font') return 'fonts';
  if (type === 'Image') return 'images';
  if (/javascript/.test(mime)) return 'js';
  if (/css|html/.test(mime)) return 'htmlCss';
  if (/font|woff/.test(mime) || /\.woff2?$/.test(url)) return 'fonts';
  if (/^image\//.test(mime)) return 'images';
  return 'other';
}

async function measure(browser, origin, pagePath) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  const reqs = new Map();
  let phase = 'initial';
  cdp.on('Network.requestWillBeSent', (e) => {
    if (!reqs.has(e.requestId)) reqs.set(e.requestId, { url: e.request.url, type: e.type, mime: '', bytes: 0, phase });
  });
  cdp.on('Network.responseReceived', (e) => {
    const r = reqs.get(e.requestId);
    if (r) { r.mime = e.response.mimeType || ''; r.type = e.type || r.type; }
  });
  cdp.on('Network.loadingFinished', (e) => {
    const r = reqs.get(e.requestId);
    if (r) r.bytes = e.encodedDataLength;
  });
  const url = new URL(pagePath, origin).toString();
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(WINDOW_MS);

  let demo = null;
  const tryBtn = page.getByRole('button', { name: 'Try Digital Rain' });
  if (await tryBtn.isVisible().catch(() => false)) {
    phase = 'demo';
    await tryBtn.click();
    await page.waitForTimeout(WINDOW_MS);
    const demoReqs = [...reqs.values()].filter((r) => r.phase === 'demo');
    demo = { bytes: demoReqs.reduce((s, r) => s + r.bytes, 0), requests: demoReqs.map((r) => ({ url: r.url, bytes: r.bytes })) };
  }
  await context.close();

  const initial = [...reqs.values()].filter((r) => r.phase === 'initial');
  const totals = { total: 0, htmlCss: 0, js: 0, fonts: 0, images: 0, other: 0, largestImage: 0 };
  const foreign = [];
  for (const r of initial) {
    if (r.url.startsWith('data:')) continue;
    const kind = classify(r.type, r.mime, r.url);
    totals.total += r.bytes;
    totals[kind] += r.bytes;
    if (kind === 'images') totals.largestImage = Math.max(totals.largestImage, r.bytes);
    if (new URL(r.url).origin !== new URL(origin).origin) foreign.push(r.url);
  }
  return { page: pagePath, totals, foreign, requests: initial.map((r) => ({ url: r.url.replace(new URL(origin).origin, ''), type: r.type, bytes: r.bytes })), demo };
}

const log = [];
const say = (s) => { log.push(s); console.log(s); };
const kib = (n) => `${(n / KiB).toFixed(1)} KiB`;
const errors = [];

const server = await ensurePreview();
let results = [];
try {
  const browser = await chromium.launch(process.env.CI ? {} : { channel: 'msedge' });
  try {
    for (const p of PAGES) results.push(await measure(browser, server.url, p));
  } finally {
    await browser.close();
  }
} finally {
  server.stop();
}

for (const r of results) {
  const t = r.totals;
  say(`${r.page}: total ${kib(t.total)} · html+css ${kib(t.htmlCss)} · js ${kib(t.js)} · fonts ${kib(t.fonts)} · images ${kib(t.images)} (largest ${kib(t.largestImage)}) · other ${kib(t.other)} · ${r.requests.length} requests`);
  for (const [k, limit] of Object.entries(LIMITS)) if (t[k] > limit) errors.push(`${r.page}: ${k} ${kib(t[k])} > ${kib(limit)}`);
  for (const u of r.foreign) errors.push(`${r.page}: request to another origin: ${u}`);
  if (r.demo) say(`${r.page}: demo after "Try Digital Rain": ${kib(r.demo.bytes)} (informational, target <= ${kib(DEMO_TARGET)})`);
  else say(`${r.page}: no visible "Try Digital Rain" button; demo bytes not measured`);
}
for (const e of errors) say(`FAIL ${e}`);
say(errors.length ? `check-budget: ${errors.length} problem(s)` : 'check-budget: PASS');

mkdirSync(path.join(root, 'qa'), { recursive: true });
writeFileSync(path.join(root, 'qa', 'budget.json'), JSON.stringify({ limits: LIMITS, results }, null, 2) + '\n');
writeFileSync(path.join(root, 'qa', 'budget.log'), log.join('\n') + '\n');
process.exit(errors.length ? 1 : 0);
