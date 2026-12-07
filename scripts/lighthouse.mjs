#!/usr/bin/env node
// Check #17 · Lab performance (run by Verify).
// 3 cold Lighthouse runs each (default mobile config) against `astro preview` on
// / and /projects/hermes-animated-themes/. Pass: median LCP <= 2.5 s,
// CLS <= 0.10, TBT <= 200 ms. Writes every run to qa/lighthouse.json.
//
// Browser: CHROME_PATH, else a system-wide Chrome, else Edge (found via the
// ProgramFiles environment variables), else common Linux paths.

import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import lighthouse from 'lighthouse';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PAGES = ['/', '/projects/hermes-animated-themes/'];
const RUNS = 3;
const LIMITS = { lcp: 2500, cls: 0.1, tbt: 200 };
const DEBUG_PORT = 9333;

function findBrowser() {
  if (process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const bases = [process.env.ProgramFiles, process.env['ProgramFiles(x86)']].filter(Boolean);
  const rels = [['Google', 'Chrome', 'Application', 'chrome.exe'], ['Microsoft', 'Edge', 'Application', 'msedge.exe']];
  for (const r of rels) for (const b of bases) { const p = path.join(b, ...r); if (existsSync(p)) return p; }
  for (const p of ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge']) if (existsSync(p)) return p;
  throw new Error('No Chrome/Edge found; set CHROME_PATH');
}

// ---- preview server (shared shape with check-budget.mjs) ----
async function isUp(url) {
  try { const r = await fetch(url); return r.ok; } catch { return false; }
}
function killTree(child) {
  if (process.platform === 'win32') { try { execFileSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' }); } catch {} }
  else child.kill();
}
async function ensurePreview() {
  const url = process.env.PREVIEW_URL || 'http://localhost:4321/';
  if (await isUp(url)) return { url, stop: () => {} };
  const port = new URL(url).port || '4321';
  const child = spawn(process.execPath, [path.join(root, 'node_modules', 'astro', 'bin', 'astro.mjs'), 'preview', '--port', port], {
    cwd: root, stdio: 'ignore', windowsHide: true, env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' },
  });
  for (let i = 0; i < 60 && !(await isUp(url)); i++) await new Promise((r) => setTimeout(r, 500));
  if (!(await isUp(url))) { killTree(child); throw new Error(`preview server did not start at ${url} (run npm run build first)`); }
  return { url, stop: () => killTree(child) };
}

async function waitForDebugger() {
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/version`); if (r.ok) return; } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('browser debugger did not come up');
}

async function oneRun(browserPath, url) {
  // Cold: a fresh profile per run.
  const profile = mkdtempSync(path.join(os.tmpdir(), 'lh-profile-'));
  const browser = spawn(browserPath, [
    '--headless=new', `--remote-debugging-port=${DEBUG_PORT}`, `--user-data-dir=${profile}`,
    '--no-first-run', '--no-default-browser-check', '--disable-extensions', 'about:blank',
  ], { stdio: 'ignore', windowsHide: true });
  try {
    await waitForDebugger();
    const result = await lighthouse(url, { port: DEBUG_PORT, output: 'json', logLevel: 'error', onlyCategories: ['performance'] });
    const lhr = result.lhr;
    return {
      lighthouseVersion: lhr.lighthouseVersion,
      formFactor: lhr.configSettings.formFactor,
      throttlingMethod: lhr.configSettings.throttlingMethod,
      lcp: lhr.audits['largest-contentful-paint'].numericValue,
      cls: lhr.audits['cumulative-layout-shift'].numericValue,
      tbt: lhr.audits['total-blocking-time'].numericValue,
      score: lhr.categories.performance.score,
      runtimeError: lhr.runtimeError?.message,
    };
  } finally {
    killTree(browser);
    await new Promise((r) => setTimeout(r, 500));
    try { rmSync(profile, { recursive: true, force: true }); } catch {}
  }
}

const median = (xs) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
const log = [];
const say = (s) => { log.push(s); console.log(s); };
const errors = [];
const browserPath = findBrowser();
say(`browser: ${path.basename(browserPath)}`);

const server = await ensurePreview();
const report = { pages: [] };
try {
  for (const p of PAGES) {
    const url = new URL(p, server.url).toString();
    const runs = [];
    for (let i = 0; i < RUNS; i++) runs.push(await oneRun(browserPath, url));
    const med = { lcp: median(runs.map((r) => r.lcp)), cls: median(runs.map((r) => r.cls)), tbt: median(runs.map((r) => r.tbt)) };
    report.lighthouseVersion = runs[0].lighthouseVersion;
    report.profile = `${runs[0].formFactor}, ${runs[0].throttlingMethod} throttling`;
    report.pages.push({ page: p, runs, median: med });
    say(`${p}: median LCP ${(med.lcp / 1000).toFixed(2)} s · CLS ${med.cls.toFixed(3)} · TBT ${Math.round(med.tbt)} ms (${RUNS} runs)`);
    for (const r of runs) if (r.runtimeError) errors.push(`${p}: lighthouse runtime error: ${r.runtimeError}`);
    if (med.lcp > LIMITS.lcp) errors.push(`${p}: LCP ${med.lcp.toFixed(0)} ms > ${LIMITS.lcp}`);
    if (med.cls > LIMITS.cls) errors.push(`${p}: CLS ${med.cls.toFixed(3)} > ${LIMITS.cls}`);
    if (med.tbt > LIMITS.tbt) errors.push(`${p}: TBT ${med.tbt.toFixed(0)} ms > ${LIMITS.tbt}`);
  }
} finally {
  server.stop();
}
say(`lighthouse ${report.lighthouseVersion} · ${report.profile}`);
for (const e of errors) say(`FAIL ${e}`);
say(errors.length ? `lighthouse: ${errors.length} problem(s)` : 'lighthouse: PASS');
mkdirSync(path.join(root, 'qa'), { recursive: true });
writeFileSync(path.join(root, 'qa', 'lighthouse.json'), JSON.stringify(report, null, 2) + '\n');
writeFileSync(path.join(root, 'qa', 'lighthouse.log'), log.join('\n') + '\n');
process.exit(errors.length ? 1 : 0);
