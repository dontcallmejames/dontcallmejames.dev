/*
 * Digital Rain live exhibit (spec §5.4). Loaded only by dynamic import after
 * the visitor presses "Try Digital Rain".
 *
 * Shader: src/shaders/rain.frag is a byte-identical copy of
 *   themes/digital-rain/src/rain.frag
 * from https://github.com/dontcallmejames/hermes-animated-themes
 * at commit c22bdc57186cb32630858591bbc01c65bc3a4719.
 * MIT License, Copyright (c) 2026 dontcallmejames. GLSL needs `#version 300 es`
 * on line 1, so the notice lives here and in CREDITS.md, not in the file.
 *
 * Host: a full-screen triangle and the shader's uniforms
 *   uSize uFocus(-1e4,1) uDpr(min(dpr,1.5)) uTime(starts at 37) uHover uOver(0)
 *   uPress[4] uDay uPaper uTone
 * Hover reveals glyphs; a click (or "Send a ripple") sends a ripple
 * (up to 4 at once, 1.5 s life).
 */
import frag from '../shaders/rain.frag?raw';

const CAPTION_LIVE = 'Live: the Digital Rain shader from the repo, running in your browser. Move over it to reveal glyphs; click for a ripple.';
const CAPTION_REDUCED = 'Reduced motion is on, so this is a single live frame. Move over it to reveal glyphs.';
const CAPTION_FAIL = "The live demo needs WebGL 2, which isn't available here. This is a render from the repo.";

const VERT = '#version 300 es\nin vec2 p;\nvoid main() { gl_Position = vec4(p, 0.0, 1.0); }\n';
const RIPPLE_LIFE = 1.5;
const MAX_PRESSES = 4;

interface Exhibit {
  stop(restoreFocus: boolean): void;
}

const live = new WeakMap<HTMLElement, Exhibit>();

/** Start the live demo in a [data-rain-exhibit] root. Safe to call twice. */
export function startRain(root: HTMLElement): void {
  if (live.has(root)) return;
  const stage = root.querySelector<HTMLElement>('[data-rain-stage]');
  const status = root.querySelector<HTMLElement>('[data-rain-status]');
  const tryBtn = root.querySelector<HTMLButtonElement>('[data-rain-try]');
  const controls = root.querySelector<HTMLElement>('[data-rain-live]');
  const lookBtns = [...root.querySelectorAll<HTMLButtonElement>('[data-look]')];
  const rippleBtn = root.querySelector<HTMLButtonElement>('[data-rain-ripple]');
  const stopBtn = root.querySelector<HTMLButtonElement>('[data-rain-stop]');
  if (!stage || !status || !tryBtn || !controls || !rippleBtn || !stopBtn) return;
  const defaultCaption = status.dataset.default ?? status.textContent ?? '';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');

  const canvas = document.createElement('canvas');
  canvas.className = 'rain__canvas';
  canvas.setAttribute('aria-hidden', 'true');

  // Failure path: keep the poster, no canvas, honest caption (A09).
  const fail = () => {
    canvas.remove();
    controls.hidden = true;
    tryBtn.hidden = false;
    status.textContent = CAPTION_FAIL;
  };

  const gl = canvas.getContext('webgl2', { antialias: false, premultipliedAlpha: false });
  if (!gl) return fail();

  const compile = (type: number, src: string) => {
    const s = gl.createShader(type);
    if (!s) throw new Error('createShader failed');
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader compile failed');
    return s;
  };
  let prog: WebGLProgram;
  try {
    const p = gl.createProgram();
    if (!p) throw new Error('createProgram failed');
    gl.attachShader(p, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, frag));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link failed');
    prog = p;
  } catch {
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return fail();
  }
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = (n: string) => gl.getUniformLocation(prog, n);
  const u = {
    size: U('uSize'), focus: U('uFocus'), dpr: U('uDpr'), time: U('uTime'), hover: U('uHover'), over: U('uOver'),
    press: U('uPress'), day: U('uDay'), paper: U('uPaper'), tone: U('uTone'),
  };

  let look = [0, 0, 0];
  let raf = 0;
  let last = 0;
  let t = 37;
  let visible = true;
  let stopped = false;
  let w = 0, h = 0, dpr = 1;
  let hx = 0, hy = 0, hz = 0, hTarget = 0;
  let hoverRaf = 0;
  const presses: { x: number; y: number; age: number }[] = [];

  const resize = () => {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    w = r.width; h = r.height;
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  const draw = () => {
    if (stopped || gl.isContextLost()) return;
    gl.uniform2f(u.size, w, h);
    gl.uniform2f(u.focus, -1e4, 1);
    gl.uniform1f(u.dpr, dpr);
    gl.uniform1f(u.time, t);
    gl.uniform3f(u.hover, hx, h - hy, hz);
    gl.uniform1f(u.over, 0);
    const pr = new Float32Array(16);
    presses.slice(-MAX_PRESSES).forEach((p, i) => pr.set([p.x, h - p.y, p.age, 1], i * 4));
    gl.uniform4fv(u.press, pr);
    gl.uniform1f(u.day, look[0]);
    gl.uniform1f(u.paper, look[1]);
    gl.uniform1f(u.tone, look[2]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const frame = (now: number) => {
    raf = 0;
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    t += dt;
    hz += (hTarget - hz) * Math.min(1, dt * 6);
    for (const p of presses) p.age += dt;
    while (presses.length && presses[0].age > RIPPLE_LIFE) presses.shift();
    draw();
    if (running()) raf = requestAnimationFrame(frame);
  };
  const running = () => !stopped && visible && !document.hidden && !reduce.matches;
  const pause = () => { if (raf) cancelAnimationFrame(raf); raf = 0; };
  // Start or resume. Under reduced motion: exactly one still frame, no loop.
  const kick = () => {
    if (stopped) return;
    if (reduce.matches) { pause(); resize(); draw(); return; }
    if (!raf && running()) { last = 0; raf = requestAnimationFrame(frame); }
  };

  const ro = new ResizeObserver(() => { resize(); if (!raf) draw(); });
  const io = new IntersectionObserver((entries) => {
    visible = entries.some((e) => e.isIntersecting);
    if (visible) kick(); else pause();
  });
  const onVisibility = () => { if (document.hidden) pause(); else kick(); };
  const onReduce = () => { pause(); kick(); updateCaption(); };
  const onLost = (e: Event) => { e.preventDefault(); if (!stopped) { teardown(); fail(); } };
  const pointerPos = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const onMove = (e: PointerEvent) => {
    const p = pointerPos(e);
    hx = p.x; hy = p.y; hTarget = 1;
    if (reduce.matches) {
      hz = 1;
      // Throttled to one redraw per animation frame.
      if (!hoverRaf) hoverRaf = requestAnimationFrame(() => { hoverRaf = 0; draw(); });
    }
  };
  const onLeave = () => { hTarget = 0; };
  const press = (x: number, y: number) => {
    if (reduce.matches) return; // ripples are motion; reduced motion skips them
    presses.push({ x, y, age: 0 });
    if (presses.length > MAX_PRESSES) presses.shift();
  };
  const onDown = (e: PointerEvent) => { const p = pointerPos(e); press(p.x, p.y); };
  const onRipple = () => press(w / 2, h / 2);
  const onLook = (e: Event) => {
    const b = e.currentTarget as HTMLButtonElement;
    look = (b.dataset.look || '0,0,0').split(',').map(Number);
    for (const o of lookBtns) o.setAttribute('aria-pressed', String(o === b));
    if (!raf) draw();
  };
  const onStop = () => stop(true);
  // The home tuner announces station changes; leaving this station stops the
  // demo (no auto-restart on return: the poster shows again).
  const onStation = (e: Event) => {
    const id = (e as CustomEvent<{ id: string }>).detail?.id;
    if (id && !root.closest(`#${CSS.escape(id)}`)) stop(false);
  };
  const updateCaption = () => { status.textContent = reduce.matches ? CAPTION_REDUCED : CAPTION_LIVE; };

  function teardown() {
    stopped = true;
    pause();
    if (hoverRaf) cancelAnimationFrame(hoverRaf);
    hoverRaf = 0;
    ro.disconnect();
    io.disconnect();
    document.removeEventListener('visibilitychange', onVisibility);
    document.removeEventListener('dcmj:station', onStation);
    reduce.removeEventListener('change', onReduce);
    canvas.removeEventListener('webglcontextlost', onLost);
    rippleBtn!.removeEventListener('click', onRipple);
    stopBtn!.removeEventListener('click', onStop);
    for (const b of lookBtns) b.removeEventListener('click', onLook);
    live.delete(root);
  }
  function stop(restoreFocus: boolean) {
    if (stopped) return;
    teardown();
    gl!.getExtension('WEBGL_lose_context')?.loseContext();
    canvas.remove();
    controls!.hidden = true;
    tryBtn!.hidden = false;
    status!.textContent = defaultCaption;
    for (const o of lookBtns) o.setAttribute('aria-pressed', String(o === lookBtns[0]));
    if (restoreFocus) tryBtn!.focus();
  }

  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerleave', onLeave);
  canvas.addEventListener('pointerdown', onDown);
  rippleBtn.addEventListener('click', onRipple);
  stopBtn.addEventListener('click', onStop);
  for (const b of lookBtns) b.addEventListener('click', onLook);
  document.addEventListener('visibilitychange', onVisibility);
  document.addEventListener('dcmj:station', onStation);
  reduce.addEventListener('change', onReduce);

  stage.append(canvas);
  resize();
  ro.observe(canvas);
  io.observe(canvas);
  controls.hidden = false;
  const hadFocus = document.activeElement === tryBtn;
  tryBtn.hidden = true;
  if (hadFocus) lookBtns[0]?.focus();
  updateCaption();
  live.set(root, { stop });
  kick();
}
