// Act 0: "Acquiring signal". A pixel-dust globe in the spirit of Active Theory's
// loader: a rotating sphere made of single pixels, with a swirl of dust that
// spirals in from the edges and settles into a tilted ring around it. It draws on
// the same pixel grid and palette as the tunnel (pixel.js), centred on the exact
// pixel where the tunnel's core sits, so when it locks and blows outward the
// tunnel opens from the same point. The counter follows the real download of the
// 3D room where there is one.
import { PALETTE_RGB, BAYER4, fitCanvas } from './pixel.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// the empty background, dithered once per Bayer cell
const nearest = (r, g, b) => { let best = 0, bd = 1e9; PALETTE_RGB.forEach((P, i) => { const dr = r - P[0] / 255, dg = g - P[1] / 255, db = b - P[2] / 255, e = dr * dr * 0.9 + dg * dg * 1.2 + db * db * 0.7; if (e < bd) { bd = e; best = i; } }); return PALETTE_RGB[best]; };
const BG = BAYER4.map((v) => { const off = ((v + 0.5) / 16 - 0.5) * 0.2; return nearest(0.03 + off, 0.016 + off, 0.04 + off); });
const CY = [0.36, 0.91, 0.96], MG = [0.98, 0.33, 0.69], GOLD = [1.0, 0.78, 0.42], INK = [0.95, 0.93, 0.92];

export function runLoader({ progress = () => 0, minMs = 2600, maxMs = 4800 } = {}) {
  const root = document.createElement('div');
  root.id = 'boot'; root.setAttribute('role', 'status'); root.setAttribute('aria-label', 'Loading');
  root.innerHTML = `<canvas aria-hidden="true"></canvas>
    <div class="boot-read"><span class="boot-n">000</span><span class="boot-of">/100</span><span class="boot-label">acquiring signal</span></div>
    <div class="boot-skip">${matchMedia('(pointer: coarse)').matches ? 'tap' : 'click'} to skip</div>`;
  document.body.appendChild(root);
  const cv = root.querySelector('canvas'), g = cv.getContext('2d');
  const read = root.querySelector('.boot-read'), num = root.querySelector('.boot-n'), label = root.querySelector('.boot-label');

  let G, img, acc, R0, bgData, touched, nT = 0;
  const resize = () => {
    G = fitCanvas(cv);
    img = g.createImageData(G.w, G.h); acc = new Float32Array(G.w * G.h * 3);
    touched = new Int32Array(G.w * G.h); nT = 0;
    // the dithered empty background, built once; each frame starts from a copy
    bgData = new Uint8ClampedArray(G.w * G.h * 4);
    for (let y = 0, j = 0; y < G.h; y++) for (let x = 0; x < G.w; x++, j++) { const P = BG[(x & 3) + (y & 3) * 4]; bgData.set([P[0], P[1], P[2], 255], j * 4); }
    R0 = Math.min(G.w, G.h) * 0.2;
    // the readout sits just under the globe, centred on the same column
    read.style.top = Math.round((G.h / 2 + R0 * 1.55) * G.px + 18) + 'px';
  };
  resize(); addEventListener('resize', resize);

  // more pixels on the grid → more dust, so the globe stays as dense as it looks
  const dens = Math.min(10, Math.max(1, Math.pow(Math.min(G.w, G.h) / 225, 2)));
  // the globe: points spread evenly over a sphere (golden spiral)
  const NG = Math.round(2600 * dens), globe = new Float32Array(NG * 3), lonA = new Float32Array(NG), latW = new Float32Array(NG);
  for (let i = 0; i < NG; i++) {
    const y = 1 - (2 * (i + 0.5)) / NG, rr = Math.sqrt(1 - y * y), th = i * 2.399963;
    globe.set([Math.cos(th) * rr, y, Math.sin(th) * rr], i * 3);
    lonA[i] = Math.atan2(globe[i * 3 + 2], globe[i * 3]) * 3; latW[i] = Math.exp(-Math.pow(y * 4, 2));
  }
  // the swirl: dust on a tilted disc, starting far out and spiralling in
  const ND = Math.round(1500 * dens);
  const dust = Array.from({ length: ND }, (_, i) => ({
    a: Math.random() * Math.PI * 2,
    home: 1.3 + Math.pow(Math.random(), 1.7) * 1.2,
    far: 3 + Math.random() * 5,
    y: (Math.random() - 0.5) * 0.1,
    c: i % 6 === 0 ? GOLD : i % 3 === 0 ? INK : MG,
    lag: Math.random() * 0.35,
  }));

  const add = (x, y, c, k) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    if (xi < 0 || yi < 0 || xi >= G.w || yi >= G.h) return;
    const j = yi * G.w + xi, i = j * 3;
    if (acc[i] === 0 && acc[i + 1] === 0 && acc[i + 2] === 0) touched[nT++] = j;
    acc[i] += c[0] * k; acc[i + 1] += c[1] * k; acc[i + 2] += c[2] * k;
  };

  const t0 = performance.now();
  let shown = 0, exitAt = 0, skip = false, done, raf = 0;
  const finished = new Promise((r) => { done = r; });
  const onSkip = () => { skip = true; };
  root.addEventListener('pointerdown', onSkip);
  addEventListener('keydown', onSkip);

  function frame(now) {
    const t = (now - t0) / 1000, ms = now - t0;
    // progress: the real download where there is one, paced so it never flashes
    // past (minMs) and never holds a slow connection hostage (maxMs)
    const target = skip ? 1 : clamp(Math.max(ms / maxMs, Math.min(progress(), ms / minMs)));
    shown += (target - shown) * (skip ? 0.35 : 0.08);
    if (target >= 1 && shown > 0.995) shown = 1;
    num.textContent = String(Math.round(shown * 100)).padStart(3, '0');
    if (shown === 1 && !exitAt) { exitAt = now; label.textContent = 'signal locked'; root.classList.add('locked'); }
    const e = exitAt ? clamp((now - exitAt) / 900) : 0, ex = e * e * e;

    for (let t2 = 0; t2 < nT; t2++) { const i = touched[t2] * 3; acc[i] = acc[i + 1] = acc[i + 2] = 0; }
    nT = 0;
    const cx = G.w / 2, cy = G.h / 2;                  // the tunnel's centre, exactly
    const R = R0 * (1 + ex * 6);
    const appear = smooth(0.03, 0.4, shown) * (1 - smooth(0.3, 0.95, e));

    // ---- globe
    const ry = t * 0.5, tilt = 0.4, cr = Math.cos(ry), sr = Math.sin(ry), ct = Math.cos(tilt), st = Math.sin(tilt);
    if (appear > 0.01) for (let i = 0; i < NG; i++) {
      const x0 = globe[i * 3], y0 = globe[i * 3 + 1], z0 = globe[i * 3 + 2];
      const x1 = x0 * cr + z0 * sr, z1 = -x0 * sr + z0 * cr;      // spin
      const y2 = y0 * ct - z1 * st, z2 = y0 * st + z1 * ct;        // tilt toward the viewer
      const s = 3.2 / (3.2 - z2);                                   // a touch of perspective
      const lam = clamp(x1 * -0.4 + y2 * 0.5 + z2 * 0.75);
      const front = z2 > 0;
      // a band of signal sweeping round the equator
      const band = latW[i] * (0.5 + 0.5 * Math.sin(lonA[i] - t * 4));
      const k = (front ? 0.35 + 0.9 * lam : 0.12) * appear;
      add(cx + x1 * R * s, cy - y2 * R * s, band > 0.55 && front ? MG : CY, k + band * 0.5 * appear);
    }
    // ---- dust swirl
    const pull = smooth(0, 0.7, shown), disc = 0.42 + 0.06 * Math.sin(t * 0.4), cd = Math.cos(disc), sd = Math.sin(disc);
    const fadeD = 1 - smooth(0.4, 1, e);
    for (const p of dust) {
      const k = smooth(p.lag, 1, pull);
      const r = (p.far + (p.home - p.far) * k) * (1 + ex * 8);
      p.a += (0.9 / Math.pow(Math.max(r, 0.5), 1.15)) * 0.016 * (1 + (1 - k) * 2);
      const x3 = Math.cos(p.a) * r, z3 = Math.sin(p.a) * r, y3 = p.y * r;
      const yy = y3 * cd - z3 * sd, zz = y3 * sd + z3 * cd;
      const s = 3.2 / (3.2 - zz * 0.3);
      const sx = cx + x3 * R0 * s, sy = cy - yy * R0 * s;    // y up, same as the globe
      // behind the globe? hidden
      if (zz < 0 && appear > 0.2 && Math.hypot(sx - cx, sy - cy) < R) continue;
      add(sx, sy, p.c, (0.5 + 0.6 * k) * (zz > 0 ? 1 : 0.55) * fadeD);
    }
    // ---- a faint core glow where the tunnel will open
    const core = 0.25 + 0.5 * ex, cs = Math.max(1, G.h / 225), cr6 = Math.ceil(6 * cs);
    for (let y = -cr6; y <= cr6; y++) for (let x = -cr6; x <= cr6; x++) { const d = Math.hypot(x, y) / cs; if (d < 6.5) add(cx + x, cy + y, MG, core * Math.exp(-d * 0.5) * 0.6); }

    // ---- dither to the palette: start from the background, then only the lit pixels
    const d = img.data, n = PALETTE_RGB.length;
    d.set(bgData);
    for (let t2 = 0; t2 < nT; t2++) {
      const j = touched[t2], x = j % G.w, y = (j / G.w) | 0;
      const off = ((BAYER4[(x & 3) + (y & 3) * 4] + 0.5) / 16 - 0.5) * 0.2;
      const r = 0.03 + 1 - Math.exp(-acc[j * 3] * 1.6) + off, gg = 0.016 + 1 - Math.exp(-acc[j * 3 + 1] * 1.6) + off, b = 0.04 + 1 - Math.exp(-acc[j * 3 + 2] * 1.6) + off;
      let best = 0, bd = 1e9;
      for (let i = 0; i < n; i++) {
        const P = PALETTE_RGB[i], dr = r - P[0] / 255, dg = gg - P[1] / 255, db = b - P[2] / 255;
        const ee = dr * dr * 0.9 + dg * dg * 1.2 + db * db * 0.7;
        if (ee < bd) { bd = ee; best = i; }
      }
      const P = PALETTE_RGB[best], o = j * 4;
      d[o] = P[0]; d[o + 1] = P[1]; d[o + 2] = P[2];
    }
    g.putImageData(img, 0, 0);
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
