import '@fontsource/tilt-warp';
import '@fontsource/bungee';
import '@fontsource/cinzel/700.css';
import '@fontsource-variable/jetbrains-mono';
import { createSignal } from './droplets.js';
import { createOS, renderList } from './os.js';
import { PROJECTS } from './projects.js';
import { sound } from './sound.js';
import { runLoader } from './loader.js';

const $ = (s) => document.querySelector(s);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Phones (and machines without WebGL2) skip the 3D room: intro → dial → DCMJ OS.
const PHONE = matchMedia('(max-width: 760px), (pointer: coarse) and (max-width: 1100px)').matches
  || !document.createElement('canvas').getContext('webgl2') || /[?&]phone\b/.test(location.search);
document.documentElement.classList.toggle('phone', PHONE);

const intro = $('#intro'), deskui = $('#deskui'), osEl = $('#os'), fx = $('#crtfx'), list = $('#list');
let stage = 'intro';
let desk = null, deskLoading = null;
const signal = createSignal($('#signal'));

// Scene changes have one owner: every transition takes a new ticket, and an
// awaited step only commits if its ticket is still current. Skip, shutdown,
// boot and tune-in can therefore interrupt each other without leaving two
// layers up or a stale stage behind.
let flow = 0;
const take = () => ++flow;
const current = (t) => t === flow;

// The 3D desk loads behind the signal. It starts once the page is idle or on
// the visitor's first input, so its setup doesn't compete with the intro.
let loadP = 0;
function loadDesk() {
  if (!deskLoading) deskLoading = import('./desk.js').then(({ createDesk }) => {
    desk = createDesk($('#desk'), { tip: $('#tip'), onPick: (id) => boot(id), onBoot: () => boot(), onProgress: (p) => { loadP = p; } });
    return desk.ready.then(() => { if (stage === 'intro') desk.pause(); buildDeskKeys(); return desk; });
  });
  return deskLoading;
}
// ---------- Act 0: the ASCII loader. On desktop the room starts downloading now
// and the counter follows it; phones just get the show. The intro's own
// entrance animations wait (html.booting) until the loader has gone.
const booted = () => document.documentElement.classList.remove('booting');
if (reduce || location.hash === '#list') booted();
else {
  if (!PHONE) loadDesk();
  runLoader({ progress: () => (PHONE ? 1 : loadP), minMs: PHONE ? 2200 : 2600 }).catch(() => {}).finally(booted);
  setTimeout(booted, 9000); // belt and braces: never leave the intro frozen
}
if (!PHONE && location.hash !== '#list') {
  const kick = () => { loadDesk(); ['wheel', 'pointerdown', 'keydown', 'touchstart'].forEach((ev) => removeEventListener(ev, kick)); };
  ['wheel', 'pointerdown', 'keydown', 'touchstart'].forEach((ev) => addEventListener(ev, kick, { passive: true }));
  addEventListener('load', () => setTimeout(() => (window.requestIdleCallback || ((f) => setTimeout(f, 1)))(kick, { timeout: 2500 }), 400));
}

const os = createOS(osEl, { onShutdown: () => shutdown(), phone: PHONE });

// ---------- keyboard access to the desk objects (visible when focused)
function buildDeskKeys() {
  const nav = $('#deskkeys'); if (!nav || nav.childElementCount) return;
  for (const { id, label } of desk.picks()) {
    const b = document.createElement('button'); b.textContent = label;
    b.addEventListener('click', () => (id === '__boot' ? boot() : boot(id)));
    nav.appendChild(b);
  }
}

// ---------- remember whether the visitor is driving with the keyboard (for focus restore)
let keyboardUser = false;
addEventListener('keydown', (e) => { if (e.key === 'Tab' || e.key === 'Escape' || e.key === 'Enter') keyboardUser = true; }, true);
addEventListener('pointerdown', () => { keyboardUser = false; }, true);

// ---------- sound: unlocks on the first real click / key / tap
const unlock = () => sound.unlock();
['pointerdown', 'keydown', 'touchend'].forEach((ev) => addEventListener(ev, unlock, { passive: true }));
const sbtn = $('#soundbtn');
sound.onChange((m) => { if (m) $('#dialhint').classList.add('done'); sbtn.textContent = m ? 'sound: off' : 'sound: on'; sbtn.setAttribute('aria-pressed', String(!m)); });
sbtn.addEventListener('click', (e) => { e.stopPropagation(); sound.toggle(); });

// ---------- Act 1: scroll scrubs the fly-through
const freq = $('#freq'), meter = $('#meterbar'), lock = $('#lock');
const listing = () => document.body.classList.contains('listing');
let target = 0;
function setTarget(v) {
  if (stage !== 'intro' || listing()) return;
  target = Math.max(0, Math.min(1, v));
  if (signal) signal.state.target = target;
  if (target > 0.55) tuneIn();
}
const nudge = (amount) => setTarget(target + amount);

// ---------- the tuning dial
const dial = $('#dial'), dialKnob = dial.querySelector('.dial-knob'), dialHint = $('#dialhint');
let drag = null;
const angleAt = (e) => { const r = dial.getBoundingClientRect(); return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180 / Math.PI; };
const heard = () => { if (sound.ok() || sound.muted) dialHint.classList.add('done'); };
dial.addEventListener('pointerdown', (e) => {
  sound.unlock(); heard();
  dial.setPointerCapture(e.pointerId); drag = { last: angleAt(e) }; e.preventDefault();
});
dial.addEventListener('pointermove', (e) => {
  if (!drag) return;
  let a = angleAt(e), d = a - drag.last; if (d > 180) d -= 360; if (d < -180) d += 360; drag.last = a;
  nudge(d / 300);
});
// on touch screens the browser only allows audio once the finger lifts
['pointerup', 'pointercancel'].forEach((ev) => dial.addEventListener(ev, () => { drag = null; sound.unlock(); setTimeout(heard, 150); }));
if (PHONE || matchMedia('(pointer: coarse)').matches) dialHint.textContent = 'tap for sound';
dial.addEventListener('keydown', (e) => {
  if (['ArrowRight', 'ArrowUp'].includes(e.key)) { nudge(0.08); e.preventDefault(); e.stopPropagation(); }
  if (['ArrowLeft', 'ArrowDown'].includes(e.key)) { nudge(-0.08); e.preventDefault(); e.stopPropagation(); }
  heard();
});
if (signal) signal.state.onProgress = (p) => {
  intro.style.setProperty('--p', p.toFixed(3));
  if (freq) freq.textContent = (88 + p * 19.7).toFixed(1);
  dialKnob.style.setProperty('--rot', (-150 + p * 300).toFixed(1) + 'deg');
  dial.setAttribute('aria-valuenow', (88 + p * 19.7).toFixed(1));
  if (meter) meter.style.transform = `scaleX(${Math.max(0.03, p)})`;
  if (lock) lock.textContent = p > 0.97 ? 'locked' : p > 0.04 ? 'tuning…' : 'scanning';
  if (desk && p > 0.7 && !PHONE && stage === 'tuning') desk.resume();
  sound.tune(p);
};

function endSignal() {
  $('#signal').classList.add('off');
  setTimeout(() => signal && signal.stop(), 400);
  $('#loadmsg').classList.remove('on');
  intro.hidden = true;
}
const waitSignal = async () => { const t0 = performance.now(); while (signal && signal.state.prog < 0.995 && performance.now() - t0 < 4000) await sleep(30); };

async function tuneIn() {
  if (stage !== 'intro' || listing()) return;
  const t = take();
  stage = 'tuning';
  intro.classList.add('leaving');
  sound.whoosh();
  target = 1;
  if (signal) signal.state.target = 1;
  if (PHONE) return phoneArrive(t);
  // if the room is still downloading, say so instead of sitting on a frozen tunnel
  const msg = $('#loadmsg'); let ready = false;
  const show = setTimeout(function upd() { if (ready || !current(t)) return; msg.classList.add('on'); msg.textContent = `receiving signal · ${Math.round(loadP * 100)}%`; setTimeout(upd, 120); }, 900);
  await loadDesk(); ready = true; clearTimeout(show); msg.classList.remove('on');
  if (!current(t)) return;
  await waitSignal();
  if (!current(t)) return;
  desk.resume();
  endSignal(); deskui.hidden = false;
  sound.lock(); sound.room('desk');
  await desk.arrive();
  if (!current(t)) return;
  stage = 'desk';
  $('#deskhint').classList.add('on');
}

$('#enter').addEventListener('click', tuneIn);
addEventListener('wheel', (e) => { if (stage === 'intro') nudge(Math.sign(e.deltaY) * Math.min(Math.abs(e.deltaY), 120) / 900); }, { passive: true });
addEventListener('keydown', (e) => {
  if (listing()) { if (e.key === 'Escape') closeList(); return; }
  // only when nothing in particular has focus: Enter/Space on a button belong to that button
  const free = e.target === document.body || e.target === document.documentElement;
  if (stage === 'intro' && free && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); tuneIn(); }
  if (stage === 'intro' && free && e.key === 'ArrowDown') nudge(0.12);
  if (stage === 'os' && e.key === 'Escape' && e.shiftKey) shutdown();
});
let touchY = null;
addEventListener('touchstart', (e) => { touchY = e.touches[0].clientY; }, { passive: true });
addEventListener('touchmove', (e) => { if (stage === 'intro' && touchY !== null && !drag) { nudge((touchY - e.touches[0].clientY) / 700); touchY = e.touches[0].clientY; } }, { passive: true });

// ---------- shared: show the OS
function showOS(firstId) {
  fx.className = ''; fx.innerHTML = '';
  deskui.hidden = true; $('#deskhint').classList.remove('on');
  osEl.hidden = false; osEl.classList.add('on');
  stage = 'os';
  sound.chime();
  os.boot(firstId);
}

// ---------- phone: the tunnel lands straight on the OS
async function phoneArrive(t) {
  await waitSignal();
  if (!current(t)) return;
  sound.lock();
  endSignal();
  stage = 'booting';
  sound.powerOn(); sound.room('os');
  await powerOn(t);
  if (!current(t)) return;
  showOS();
}
async function phoneShutdown() {
  const t = take();
  stage = 'off';
  os.closeAll(); sound.powerOff(); sound.room('off');
  osEl.classList.remove('on');
  fx.className = 'off'; await sleep(450);
  if (!current(t)) return;
  osEl.hidden = true;
  fx.className = 'dead';
  fx.innerHTML = '<button class="poweron">⏻ power on</button>';
  const btn = fx.querySelector('button'); btn.focus();
  btn.onclick = async () => {
    const t2 = take();
    fx.className = ''; fx.innerHTML = ''; sound.unlock(); stage = 'booting';
    sound.powerOn(); sound.room('os'); await powerOn(t2);
    if (current(t2)) showOS();
  };
}

// ---------- Act 2 → 3
async function boot(firstId) {
  if (stage !== 'desk') return;
  const t = take();
  stage = 'booting';
  $('#deskhint').classList.remove('on');
  await desk.zoomToScreen();
  if (!current(t)) return;
  sound.powerOn(); sound.room('os');
  await powerOn(t);
  if (!current(t)) return;
  desk.pause();
  showOS(firstId);
}

async function powerOn(t) {
  fx.className = 'power';
  fx.innerHTML = `<div class="bios">
    <p>DCMJ BIOS v26.12 · (c) a guy at a desk</p><p>CPU: one (1) caffeinated human ........ OK</p>
    <p>GPU: shaders loaded ..................... OK</p><p>Agents: claude codex gemini hermes ....... OK</p>
    <p>Mounting projects/ ....................... ${PROJECTS.length} found</p><p class="go">Starting DCMJ OS 26_</p></div>`;
  await sleep(reduce ? 200 : 1500);
  if (t !== undefined && !current(t)) return; // a newer transition owns the overlay now
  fx.className = '';
  fx.innerHTML = '';
}

async function shutdown() {
  if (stage !== 'os') return;
  if (PHONE) return phoneShutdown();
  const t = take();
  stage = 'flying';
  os.closeAll();
  sound.powerOff(); sound.room('desk');
  osEl.classList.remove('on');
  fx.className = 'off';
  await sleep(450);
  if (!current(t)) return;
  if (!desk || !desk.picks().length) {
    const msg = $('#loadmsg'); msg.classList.add('on'); msg.textContent = 'receiving signal…';
    await loadDesk(); msg.classList.remove('on');
    if (!current(t)) return;
    desk.jumpToScreen();
  }
  osEl.hidden = true; fx.className = '';
  desk.resume(); deskui.hidden = false;
  await desk.backToDesk();
  if (!current(t)) return;
  stage = 'desk';
  $('#deskhint').classList.add('on');
  if (keyboardUser) $('#deskkeys button')?.focus();
}

// ---------- shortcuts
$('#skip').addEventListener('click', async () => {
  if (stage === 'os' || stage === 'skipping') return;
  const t = take();
  stage = 'skipping';
  intro.classList.add('leaving');
  endSignal();
  sound.unlock(); sound.lock();
  sound.room('os');
  showOS();
  // the room keeps loading behind the OS; park its camera at the screen once it's ready
  if (!PHONE) loadDesk().then(() => { if (stage === 'os' && current(t)) { desk.jumpToScreen(); desk.pause(); } });
});

// ---------- plain list: a focused view; everything behind it goes inert
let listReturn = null;
function closeList() {
  list.hidden = true; document.body.classList.remove('listing');
  [...document.body.children].forEach((el) => { if (el !== list) el.inert = false; });
  if (listReturn) listReturn.focus();
}
$('#listbtn').addEventListener('click', () => {
  const a = document.activeElement;
  listReturn = a && a.closest && a.closest('.dropdown') ? $('#os [data-menu="view"]') : a && a !== document.body ? a : $('#listbtn');
  renderList(list); list.hidden = false; document.body.classList.add('listing');
  [...document.body.children].forEach((el) => { if (el !== list) el.inert = true; });
  $('#closelist').onclick = closeList;
  $('#closelist').focus();
  requestAnimationFrame(() => $('#closelist') && $('#closelist').focus());
});
if (location.hash === '#list') { $('#listbtn').click(); addEventListener('load', () => $('#closelist') && $('#closelist').focus()); }
