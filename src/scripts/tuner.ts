/*
 * Home tuner (spec §5.2, §5.3). Progressive enhancement over six stacked
 * <article class="station"> elements rendered at build time. This script
 * builds no content: it toggles data-current / hidden / ARIA state on
 * existing nodes and sets CSS custom properties for the signal-lock effect.
 *
 * - Dial: native <input type=range> 0..100. Stations sit at fixed positions.
 *   Dragging shows the nearest station at once and sets --noise from the
 *   distance; releasing glides to the nearest station (ease-out-quart,
 *   380 ms + 6 ms per unit of distance).
 * - Keys on the dial step by station; Previous/Next wrap; names jump.
 * - After a lock: one polite status message, #p-<slug> via replaceState.
 * - Reduced motion: --noise pinned to 0, no glide, no slice.
 */

interface Station {
  el: HTMLElement;
  at: number;
  name: string;
  heading: HTMLElement | null;
  frame: HTMLElement | null;
}

const NOISE_LOCK = 0.05;

function initTuner(root: HTMLElement) {
  const stations: Station[] = [...root.querySelectorAll<HTMLElement>('article.station')].map((el) => ({
    el,
    at: Number(el.dataset.at),
    name: el.dataset.name || '',
    heading: el.querySelector<HTMLElement>('h2'),
    frame: el.querySelector<HTMLElement>('[data-signal]'),
  }));
  const dial = root.querySelector<HTMLInputElement>('[data-tuner-dial]');
  const prev = root.querySelector<HTMLButtonElement>('[data-tuner-prev]');
  const next = root.querySelector<HTMLButtonElement>('[data-tuner-next]');
  const status = root.querySelector<HTMLElement>('[data-tuner-status]');
  const links = [...root.querySelectorAll<HTMLAnchorElement>('[data-station-link]')];
  if (stations.length < 2 || !dial || !prev || !next || !status) return;

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const n = stations.length;

  // The inline script after the stations may already have applied a #p-<slug> hash.
  let current = Math.max(0, stations.findIndex((s) => s.el.hasAttribute('data-current')));
  let pos = stations[current].at;
  let glide = 0;
  let locked = true;
  let announced = -1;
  let slice: { img: HTMLImageElement; station: number } | null = null;

  const nearest = (v: number) => {
    let best = 0;
    stations.forEach((s, i) => { if (Math.abs(s.at - v) < Math.abs(stations[best].at - v)) best = i; });
    return best;
  };
  const frac = (x: number) => x - Math.floor(x);

  function show(i: number) {
    if (i === current) return;
    const out = stations[current];
    const inc = stations[i];
    const focusWasInside = out.el.contains(document.activeElement);
    out.el.removeAttribute('data-current');
    inc.el.setAttribute('data-current', '');
    links.forEach((a, j) => (j === i ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    dial!.setAttribute('aria-valuetext', inc.name);
    current = i;
    // Never strand focus on <body>: if it was in the outgoing station, move it
    // to the incoming station's heading.
    if (focusWasInside) inc.heading?.focus({ preventScroll: true });
    document.dispatchEvent(new CustomEvent('dcmj:station', { detail: { id: inc.el.id } }));
  }

  function setLocked(on: boolean) {
    if (on === locked) return;
    locked = on;
    root.toggleAttribute('data-locked', on);
    for (const s of stations) s.frame?.style.setProperty('--lock', on && s === stations[current] ? '1' : '0');
  }

  // One horizontal slice of the current still, offset deterministically from
  // the needle position (no per-frame randomness). Decorative clone, aria-hidden.
  function updateSlice(noise: number, v: number) {
    const st = stations[current];
    if (noise <= 0.02 || reduce.matches) { root.style.setProperty('--slice-on', '0'); return; }
    if (!slice || slice.station !== current) {
      slice?.img.remove();
      slice = null;
      const screen = st.frame?.querySelector<HTMLElement>('.frame__screen');
      const img = screen?.querySelector<HTMLImageElement>('img');
      if (!screen || !img || !img.currentSrc) { root.style.setProperty('--slice-on', '0'); return; }
      const c = img.cloneNode(false) as HTMLImageElement;
      c.removeAttribute('srcset'); c.removeAttribute('sizes'); c.removeAttribute('id');
      c.removeAttribute('loading'); c.removeAttribute('fetchpriority');
      c.src = img.currentSrc;
      c.alt = '';
      c.setAttribute('aria-hidden', 'true');
      c.className = 'tuner-slice';
      const a = img.getBoundingClientRect();
      const b = screen.getBoundingClientRect();
      const cs = getComputedStyle(img);
      Object.assign(c.style, {
        top: `${a.top - b.top}px`, left: `${a.left - b.left}px`, width: `${a.width}px`, height: `${a.height}px`,
        objectFit: cs.objectFit, objectPosition: cs.objectPosition,
      });
      screen.append(c);
      slice = { img: c, station: current };
    }
    const seed = Math.round(v * 10);
    root.style.setProperty('--slice-on', '1');
    root.style.setProperty('--slice-y', `${(frac(Math.sin(seed * 12.9898) * 43758.5453) * 80).toFixed(1)}%`);
    root.style.setProperty('--slice-h', `${(8 + frac(Math.sin(seed * 78.233) * 12345.678) * 32).toFixed(0)}px`);
    root.style.setProperty('--slice-x', `${((frac(Math.sin(seed * 39.425) * 24634.634) - 0.5) * 40 * noise).toFixed(1)}px`);
  }

  function setPos(v: number) {
    pos = v;
    dial!.value = String(v);
    root.style.setProperty('--pos', v.toFixed(2));
    const i = nearest(v);
    const d = Math.abs(stations[i].at - v);
    const noise = reduce.matches ? 0 : Math.min(1, Math.max(0, (d - 0.6) / 7));
    root.style.setProperty('--noise', noise.toFixed(3));
    show(i);
    setLocked(noise < NOISE_LOCK);
    updateSlice(noise, v);
  }

  function lock() {
    root.removeAttribute('data-dragging');
    root.style.setProperty('--noise', '0');
    updateSlice(0, pos);
    setLocked(true);
    const s = stations[current];
    if (announced !== current) {
      announced = current;
      status!.textContent = `Now showing: ${s.name}, ${current + 1} of ${n}`;
    }
    if (location.hash !== `#${s.el.id}`) history.replaceState(history.state, '', `#${s.el.id}`);
  }

  // Station buttons, Previous/Next and dial keys: switch at once; the needle
  // slides there with a CSS transition (none under reduced motion).
  function goTo(i: number) {
    cancelAnimationFrame(glide);
    glide = 0;
    root.removeAttribute('data-dragging');
    pos = stations[i].at;
    dial!.value = String(pos);
    root.style.setProperty('--pos', String(pos));
    show(i);
    lock();
  }

  function glideTo(target: number) {
    cancelAnimationFrame(glide);
    glide = 0;
    const from = pos;
    if (reduce.matches || Math.abs(from - target) < 0.01) { setPos(target); lock(); return; }
    root.setAttribute('data-dragging', '');
    const t0 = performance.now();
    const dur = 380 + Math.abs(target - from) * 6;
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - k, 4);
      setPos(from + (target - from) * e);
      if (k < 1) glide = requestAnimationFrame(step);
      else { glide = 0; lock(); }
    };
    glide = requestAnimationFrame(step);
  }

  dial.addEventListener('input', () => {
    cancelAnimationFrame(glide);
    glide = 0;
    root.setAttribute('data-dragging', '');
    setPos(Number(dial.value));
  });
  dial.addEventListener('change', () => glideTo(stations[nearest(Number(dial.value))].at));
  dial.addEventListener('keydown', (e) => {
    const step: Record<string, number> = { ArrowRight: 1, ArrowUp: 1, PageUp: 1, ArrowLeft: -1, ArrowDown: -1, PageDown: -1 };
    if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      goTo(e.key === 'Home' ? 0 : n - 1);
    } else if (e.key in step) {
      e.preventDefault();
      goTo(Math.min(n - 1, Math.max(0, current + step[e.key])));
    }
  });
  prev.addEventListener('click', () => goTo((current - 1 + n) % n));
  next.addEventListener('click', () => goTo((current + 1) % n));
  links.forEach((a, i) => a.addEventListener('click', (e) => { e.preventDefault(); goTo(i); }));
  // A typed or followed #p-<slug> on this page switches station (replaceState
  // never fires hashchange, so this doesn't loop).
  window.addEventListener('hashchange', () => {
    const i = stations.findIndex((s) => `#${s.el.id}` === location.hash);
    if (i >= 0 && i !== current) goTo(i);
  });
  reduce.addEventListener('change', () => {
    if (reduce.matches && glide) { cancelAnimationFrame(glide); glide = 0; setPos(stations[nearest(pos)].at); lock(); }
  });

  // Enhance: reveal the controls, sync state to the starting station.
  for (const el of root.querySelectorAll<HTMLElement>('[data-tuner-js]')) el.hidden = false;
  stations.forEach((s, i) => s.el.toggleAttribute('data-current', i === current));
  links.forEach((a, j) => (j === current ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
  dial.value = String(pos);
  dial.setAttribute('aria-valuetext', stations[current].name);
  root.style.setProperty('--pos', String(pos));
  root.style.setProperty('--noise', '0');
  root.setAttribute('data-locked', '');
  for (const s of stations) s.frame?.style.setProperty('--lock', '1');
  root.setAttribute('data-tuner-ready', '');
}

for (const root of document.querySelectorAll<HTMLElement>('[data-tuner]')) initTuner(root);
