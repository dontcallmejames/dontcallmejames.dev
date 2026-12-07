#!/usr/bin/env node
// Check #5 · Privacy + secrets.
// Scans every repo file (tracked + untracked-not-ignored) and the text in dist/
// (and dist-preview/ when present) for e-mail addresses, local paths, internal
// tooling names, task-card ids, private-repo links and secret shapes. Also checks
// git authorship and that no remote is configured.
//
// Sensitive literals are stored base64-encoded so this script does not itself
// contain (and fail on, or publish) the words it looks for.

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const b64 = (s) => Buffer.from(s, 'base64').toString('utf8');
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Internal tooling / agent names (word match, case-insensitive).
const NAMES = ['a2FuYmFu', 'YXRoZW5h', 'dGFsb3M=', 'bHlyYQ==', 'dGhlbWlz', 'YXJndXM=', 'Y2xpbw==', 'aGVzdGlh'].map(b64);
const NAME_EXCEPT = b64('bWFpYQ=='); // allowed only as part of "<name> Sky" (a theme name)
// Local-path fragments.
const PATH_BITS = ['L1VzZXJzLw==', 'QXBwRGF0YQ==', 'amZvcmQ='].map(b64);
// Private repositories: any URL that points at them fails.
const PRIVATE_REPOS = [
  'YWktZG5k', 'RmllbGRTa2V0Y2g=', 'ZW5nYWdlbWVudC1kZWNr', 'R3ltLUNvbXBhbmlvbg==', 'Q2FzZVZhdWx0',
  'SGVybWVzLU1D', 'Y2xhdWRlY2xhdw==', 'cGluYmFsbC0=', 'b3VyYS1oZXJtZXMtcHJpdmF0ZQ==', 'amltLW5vdGVz',
  'a2F5bGVlLXdvcmtzcGFjZQ==',
].map(b64);
const PRIVATE_HOSTS = ['ZmllbGRza2V0Y2gtc2l0ZS52ZXJjZWwuYXBw'].map(b64);
const EXPECTED_IDENTITY = b64('SGVybWVzIEFnZW50IDxoZXJtZXMtYWdlbnRAdXNlcnMubm9yZXBseS5naXRodWIuY29tPg==');

const RULES = [
  { id: 'email', re: /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g },
  { id: 'drive-path', re: /\b[A-Za-z]:\\/g },
  ...PATH_BITS.map((p) => ({ id: 'local-path', re: new RegExp(esc(p), 'gi') })),
  { id: 'card-id', re: /\bt_[0-9a-f]{8}\b/g },
  ...NAMES.map((n) => ({ id: 'internal-name', re: new RegExp(`\\b${esc(n)}\\b`, 'gi') })),
  { id: 'internal-name', re: new RegExp(`\\b${esc(NAME_EXCEPT)}\\b(?!\\s+sky\\b)`, 'gi') },
  { id: 'private-repo-link', re: new RegExp(`(?:github\\.com|githubusercontent\\.com)/[\\w.-]+/(?:${PRIVATE_REPOS.map(esc).join('|')})`, 'gi') },
  ...PRIVATE_HOSTS.map((h) => ({ id: 'private-host', re: new RegExp(esc(h), 'gi') })),
  { id: 'atlas-release-url', re: /atlas-1\/releases(?:\/|\b)/gi },
  { id: 'secret', re: /\bgh[p]_[A-Za-z0-9]/g },
  { id: 'secret', re: /\bgithub_pa[t]_/g },
  { id: 'secret', re: /\bgh[o]_[A-Za-z0-9]/g },
  { id: 'secret', re: /\bsk-[A-Za-z0-9]{20,}/g },
  { id: 'secret', re: /\bAKIA[0-9A-Z]{16}\b/g },
  { id: 'secret', re: /-{5}BEGIN/g },
  { id: 'secret', re: /\bxox[bp]-/g },
];

const BINARY_EXT = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.avif', '.woff', '.woff2', '.ico', '.ttf', '.otf']);
const findings = [];
const log = [];
const say = (s) => { log.push(s); console.log(s); };

function isBinary(buf) {
  const n = Math.min(buf.length, 8000);
  for (let i = 0; i < n; i++) if (buf[i] === 0) return true;
  return false;
}

function scanText(label, text) {
  const lines = text.split(/\r?\n/);
  lines.forEach((line, i) => {
    for (const rule of RULES) {
      rule.re.lastIndex = 0;
      let m;
      while ((m = rule.re.exec(line))) {
        findings.push({ where: `${label}:${i + 1}`, rule: rule.id, match: m[0].slice(0, 60) });
        if (!rule.re.global) break;
      }
    }
  });
}

function scanFile(abs, label) {
  if (BINARY_EXT.has(path.extname(abs).toLowerCase())) return 0;
  const buf = readFileSync(abs);
  if (isBinary(buf)) return 0;
  scanText(label, buf.toString('utf8'));
  return 1;
}

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const abs = path.join(dir, name);
    if (statSync(abs).isDirectory()) out.push(...walk(abs));
    else out.push(abs);
  }
  return out;
}

const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' });

// 1. Repo files (tracked + untracked, minus .gitignore'd).
const repoFiles = git('ls-files', '--cached', '--others', '--exclude-standard', '-z').split('\0').filter(Boolean);
let scanned = 0;
for (const rel of repoFiles) {
  const abs = path.join(root, rel);
  if (existsSync(abs)) scanned += scanFile(abs, rel);
}
say(`repo: scanned ${scanned} text files of ${repoFiles.length}`);

// 2. Built output.
for (const dir of ['dist', 'dist-preview']) {
  const abs = path.join(root, dir);
  if (!existsSync(abs)) { if (dir === 'dist') say('dist/: not built (run npm run build first); skipped'); continue; }
  let n = 0;
  for (const f of walk(abs)) n += scanFile(f, path.relative(root, f).split(path.sep).join('/'));
  say(`${dir}/: scanned ${n} text files`);
}

// 3. Git authorship + remotes.
let headExists = true;
try { execFileSync('git', ['rev-parse', '--verify', '--quiet', 'HEAD'], { cwd: root, stdio: 'ignore' }); } catch { headExists = false; }
if (headExists) {
  const ids = [...new Set(git('log', '--no-merges', '--format=%an <%ae>%n%cn <%ce>').split('\n').filter(Boolean))];
  const ok = ids.length === 1 && ids[0] === EXPECTED_IDENTITY;
  say(`git identities: ${ids.length} distinct ${ok ? '(ok)' : '(UNEXPECTED)'}`);
  if (!ok) findings.push({ where: 'git log', rule: 'commit-identity', match: `${ids.length} distinct author/committer identities` });
} else {
  say('git log: no commits yet; identity check skipped');
}
if (process.env.GITHUB_ACTIONS === 'true') {
  say('git remote: skipped on the CI runner (checkout adds origin)');
} else {
  const remotes = git('remote', '-v').trim();
  say(`git remote: ${remotes ? 'PRESENT' : 'none (ok)'}`);
  if (remotes) findings.push({ where: 'git remote -v', rule: 'remote-configured', match: 'a remote is configured' });
}

for (const f of findings) say(`FAIL ${f.rule} ${f.where} :: ${f.match}`);
say(findings.length ? `check-privacy: ${findings.length} finding(s)` : 'check-privacy: PASS');

mkdirSync(path.join(root, 'qa'), { recursive: true });
writeFileSync(path.join(root, 'qa', 'privacy.log'), log.join('\n') + '\n');
process.exit(findings.length ? 1 : 0);
