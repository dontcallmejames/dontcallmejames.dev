#!/usr/bin/env node
// Check #12 · Shader provenance.
// sha256(src/shaders/rain.frag) must equal the upstream file at the pinned commit,
// and CREDITS.md must name the repo, path, commit and MIT licence.

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EXPECTED_SHA256 = 'bb6d5fc33fbe5f7f2175154e700975a85f0581cddfa54ec99ee1b4bcf70f1260';
const EXPECTED_BYTES = 10361;
const REPO = 'dontcallmejames/hermes-animated-themes';
const UPSTREAM_PATH = 'themes/digital-rain/src/rain.frag';
const COMMIT = 'c22bdc57186cb32630858591bbc01c65bc3a4719';

const errors = [];
const log = [];
const say = (s) => { log.push(s); console.log(s); };

const frag = path.join(root, 'src', 'shaders', 'rain.frag');
if (!existsSync(frag)) {
  errors.push('src/shaders/rain.frag is missing');
} else {
  const buf = readFileSync(frag);
  const sha = createHash('sha256').update(buf).digest('hex');
  say(`rain.frag: ${buf.length} B sha256 ${sha}`);
  if (sha !== EXPECTED_SHA256) errors.push(`rain.frag sha256 ${sha} != ${EXPECTED_SHA256} (expected ${EXPECTED_BYTES} B, LF endings)`);
  if (buf.includes(Buffer.from('\r\n'))) errors.push('rain.frag contains CRLF line endings');
}

const credits = path.join(root, 'CREDITS.md');
if (!existsSync(credits)) {
  errors.push('CREDITS.md is missing');
} else {
  const text = readFileSync(credits, 'utf8');
  for (const [what, needle] of [['repo', REPO], ['path', UPSTREAM_PATH], ['commit', COMMIT], ['licence', 'MIT']]) {
    if (!text.includes(needle)) errors.push(`CREDITS.md does not name the shader ${what} (${needle})`);
  }
}

for (const e of errors) say(`FAIL ${e}`);
say(errors.length ? `check-shader: ${errors.length} problem(s)` : 'check-shader: PASS');
mkdirSync(path.join(root, 'qa'), { recursive: true });
writeFileSync(path.join(root, 'qa', 'shader.log'), log.join('\n') + '\n');
process.exit(errors.length ? 1 : 0);
