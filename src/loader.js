// Act 0: "Acquiring signal". An ASCII loader in the spirit of Active Theory's:
// a rotating globe drawn with characters, with a swirl of glyph particles that
// spirals in from the edges and settles into orbit around it. The counter
// follows the real download of the 3D room (when there is one). When it locks,
// the globe and its rings blow outward and the tunnel shows through.
//
// Rendering is Canvas2D on a character grid: each frame shades the grid, then
// draws one string per row per colour (a few hundred fillText calls, not
// thousands), so it stays light enough to run while the room downloads.

const RAMP = " .'`,:;-~=+*xoO#%@";      // dim → bright, for the globe
const SLASH = ['-', '\\', '|', '/'];      // particles: drawn along their motion
const COLORS = [
  'rgba(93,232,246,.42)',  // 0 globe, dim
  '#5de8f6',               // 1 globe, lit
  '#e9fbff',               // 2 highlights
  '#fb55b1',               // 3 swirl, magenta
  '#ffc86b',               // 4 swirl, gold
];

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export function runLoader({ progress = () => 0, minMs = 2600, maxMs = 4800 } = {}) {
  const root = document.createElement('div');
  root.id = 'boot'; root.setAttribute('role', 'status'); root.setAttribute('aria-label', 'Loading');
  root.innerHTML = `<canvas aria-hidden="true"></canvas>
    <div class="boot-read"><span class="boot-n">000</span><span class="boot-of">/100</span><span class="boot-label">acquiring signal</span></div>
    <div class="boot-skip">${matchMedia('(pointer: coarse)').matches ? 'tap' : 'click'} to skip</div>`;
  document.body.appendChild(root);
  const cv = root.querySelector('canvas'), g = cv.getContext('2d');
  const num = root.querySelector('.boot-n'), label = root.querySelector('.boot-label');

  let W = 0, H = 0, dpr = 1, fs = 12, cw = 7, ch = 14, cols = 0, rows = 0;
  let bright, cls, zbuf;
  const resize = () => {
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    cv.width = Math.floor(W * dpr); cv.height = Math.floor(H * dpr);
    fs = W < 700 ? 10 : 12;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.font = `500 ${fs}px "JetBrains Mono Variable", ui-monospace, monospace`;
    g.textBaseline = 'top';
    cw = g.measureText('M').width; ch = Math.round(fs * 1.22);
    cols = Math.ceil(W / cw); rows = Math.ceil(H / ch);
    bright = new Float32Array(cols * rows); cls = new Uint8Array(cols * rows); zbuf = new Float32Array(cols * rows);
  };
  resize(); addEventListener('resize', resize);

  // the swirl: particles on a tilted disc, starting far out and spiralling in
  const N = W < 700 ? 900 : 1700;
  const parts = Array.from({ length: N }, (_, i) => ({
    a: Math.random() * Math.PI * 2,
    home: 1.25 + Math.pow(Math.random(), 1.6) * 1.35,   // final orbit, in globe radii
    far: 3.5 + Math.random() * 5,                         // where it starts
    y: (Math.random() - 0.5) * 0.12,
    c: i % 5 === 0 ? 4 : 3,
    lag: Math.random() * 0.35,
  }));

  const t0 = performance.now();
  let shown = 0, exitAt = 0, skip = false, done, raf = 0;
  const finished = new Promise((r) => { done = r; });
  const onSkip = () => { skip = true; };
  root.addEventListener('pointerdown', onSkip);
  addEventListener('keydown', onSkip);

  function frame(now) {
    const t = (now - t0) / 1000, ms = now - t0;
    // ---- progress: real download where there is one, paced so it never
    // flashes past (minMs) and never holds the visitor hostage (maxMs)
    const target = skip ? 1 : clamp(Math.max(ms / maxMs, Math.min(progress(), ms / minMs)));
    shown += (target - shown) * (skip ? 0.35 : 0.08);
    if (target >= 1 && shown > 0.995) shown = 1;
    num.textContent = String(Math.round(shown * 100)).padStart(3, '0');
    if (shown === 1 && !exitAt) { exitAt = now; label.textContent = 'signal locked'; root.classList.add('locked'); }
    const e = exitAt ? clamp((now - exitAt) / 900) : 0;        // 0 → 1 during the exit
    const ex = e * e * e;

    bright.fill(0); zbuf.fill(-1e9);
    const cx = W / 2, cy = H * 0.46;
    const R = Math.min(W, H) * (W < 700 ? 0.3 : 0.2) * (1 + ex * 7);
    const appear = smooth(0.05, 0.45, shown) * (1 - smooth(0.25, 0.9, e));

    // ---- the globe (analytic sphere per cell)
    const ry = t * 0.55, tilt = 0.42;
    const cr = Math.cos(ry), sr = Math.sin(ry), ct = Math.cos(tilt), st = Math.sin(tilt);
    const L = [-0.45, -0.55, 0.7];
    if (appear > 0.01) {
      const x0 = Math.max(0, Math.floor((cx - R) / cw)), x1 = Math.min(cols - 1, Math.ceil((cx + R) / cw));
      const y0 = Math.max(0, Math.floor((cy - R) / ch)), y1 = Math.min(rows - 1, Math.ceil((cy + R) / ch));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const px = ((x + 0.5) * cw - cx) / R, py = ((y + 0.5) * ch - cy) / R, d2 = px * px + py * py;
        if (d2 >= 1) continue;
        const pz = Math.sqrt(1 - d2);
        // undo the tilt then the spin to get the point on the unrotated globe
        const ty = py * ct - pz * st, tz = py * st + pz * ct;
        const ox = px * cr + tz * sr, oz = -px * sr + tz * cr;
        const lon = Math.atan2(oz, ox), lat = Math.asin(clamp(ty, -1, 1));
        const grid = Math.max(Math.pow(Math.abs(Math.cos(lon * 6)), 26), Math.pow(Math.abs(Math.cos(lat * 5)), 22));
        // a band of "signal" sweeping round the equator
        const band = Math.exp(-Math.pow(lat * 3.2, 2)) * (0.5 + 0.5 * Math.sin(lon * 3 - t * 4));
        const lam = clamp(px * L[0] + py * L[1] + pz * L[2]);
        const rim = Math.pow(1 - pz, 3);
        const b = (0.18 + 0.62 * lam) * (0.35 + 0.65 * grid) + band * 0.35 + rim * 0.5;
        const i = y * cols + x;
        bright[i] = b * appear; zbuf[i] = pz;
        cls[i] = b > 0.95 ? 2 : grid > 0.5 || band > 0.6 ? 1 : 0;
      }
    }

    // ---- the swirl
    const pull = smooth(0, 0.7, shown);
    const disc = 0.38 + 0.08 * Math.sin(t * 0.4);             // the disc's tilt toward the viewer
    const cd = Math.cos(disc), sd = Math.sin(disc);
    const f = 3.2;                                            // perspective, in globe radii
    for (const p of parts) {
      const k = smooth(p.lag, 1, pull);
      let r = p.far + (p.home - p.far) * k;
      r *= 1 + ex * 9;
      p.a += (0.9 / Math.pow(r, 1.15)) * 0.016 * (1 + (1 - k) * 2);
      const x3 = Math.cos(p.a) * r, z3 = Math.sin(p.a) * r, y3 = p.y * r;
      const yy = y3 * cd - z3 * sd, zz = y3 * sd + z3 * cd;  // tilt the disc
      const s = f / (f - zz * 0.35);
      const sx = cx + x3 * R * s / (1 + ex * 7), sy = cy + yy * R * s / (1 + ex * 7);
      const gx = Math.floor(sx / cw), gy = Math.floor(sy / ch);
      if (gx < 0 || gy < 0 || gx >= cols || gy >= rows) continue;
      const i = gy * cols + gx;
      // hidden behind the globe?
      if (zz < 0 && zbuf[i] > -1e8) continue;
      const vis = (0.45 + 0.55 * k) * (zz > 0 ? 1 : 0.6) * (1 - smooth(0.4, 1, e));
      if (vis > bright[i] || zz > 0) {
        bright[i] = Math.max(vis, 0.001);
        // the char follows the screen direction the particle is moving in
        const dir = Math.atan2(-Math.cos(p.a) * sd, -Math.sin(p.a));
        cls[i] = p.c + 10 * ((Math.round(dir / (Math.PI / 4)) % 4 + 4) % 4 + 1);
      }
    }

    // ---- draw: one string per row per colour
    g.clearRect(0, 0, W, H);
    const lines = COLORS.map(() => new Array(cols));
    for (let y = 0; y < rows; y++) {
      for (const l of lines) l.fill(' ');
      let any = false;
      for (let x = 0; x < cols; x++) {
        const i = y * cols + x, b = bright[i];
        if (b <= 0) continue;
        any = true;
        const c = cls[i];
        if (c >= 10) lines[c % 10][x] = SLASH[Math.floor(c / 10) - 1];
        else lines[c][x] = RAMP[Math.min(RAMP.length - 1, 1 + Math.floor(b * (RAMP.length - 1)))];
      }
      if (!any) continue;
      for (let k = 0; k < COLORS.length; k++) {
        const s = lines[k].join(''); if (!s.trim()) continue;
        g.fillStyle = COLORS[k]; g.fillText(s, 0, y * ch);
      }
    }
    root.style.setProperty('--e', e.toFixed(3));
    if (e >= 1) { finish(); return; }
    raf = requestAnimationFrame(frame);
  }

  function finish() {
    cancelAnimationFrame(raf);
    removeEventListener('resize', resize); removeEventListener('keydown', onSkip);
    root.classList.add('gone');
    setTimeout(() => root.remove(), 400);
    done();
  }

  raf = requestAnimationFrame(frame);
  return finished;
}
