// Act 1: "The Signal". A twisting column of glassy droplets, in the spirit of
// Active Theory. About 9,000 droplets hang in real 3D: most on five helix strands
// that wind down a column, the rest in a loose swirling shell and fine dust. Each
// one is drawn as a lit sphere (or a slightly stretched one): a darker glassy
// core, soft diffuse light, a sharp specular highlight and a coloured rim, with a
// faint glow pass on top. Every droplet also drifts on its own (a slow wobble and
// a breathing orbit), independent of the scroll.
// The scroll flies a camera *around* the column: it starts looking down the
// middle, swings out to the side so the strands twirl past and the depth shows,
// crosses to the other side, then dives back onto the axis and rushes into the
// core, where the CRT-shaped iris opens onto the desk.

const L = 30;                       // length of the column
const ease = (t) => t * t * (3 - 2 * t);

// ---- camera keyframes along the scroll: [progress, position, target, roll]
const KEYS = [
  [0.00, [0, 0, -2.2], [0, 0, 12], 0.0],
  [0.30, [2.7, 0.9, 3.0], [0, 0, 10], 0.35],
  [0.58, [-2.4, -1.1, 7.0], [0, 0, 14], -0.45],
  [0.82, [0, 0, 9.0], [0, 0, 30], 0.0],
  [1.00, [0, 0, 17.0], [0, 0, 40], 0.0],
];
function cameraAt(p) {
  let i = 0; while (i < KEYS.length - 2 && p > KEYS[i + 1][0]) i++;
  const a = KEYS[i], b = KEYS[i + 1], t = ease(Math.min(1, Math.max(0, (p - a[0]) / (b[0] - a[0]))));
  const mix = (u, v) => u.map((x, k) => x + (v[k] - x) * t);
  return { pos: mix(a[1], b[1]), target: mix(a[2], b[2]), roll: a[3] + (b[3] - a[3]) * t };
}

// ---- tiny matrix helpers (column-major, like GL)
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function lookAt(eye, target, roll) {
  const f = norm(sub(target, eye));
  let up = [Math.sin(roll), Math.cos(roll), 0];
  let r = norm(cross(f, up)); up = cross(r, f);
  return new Float32Array([r[0], up[0], -f[0], 0, r[1], up[1], -f[1], 0, r[2], up[2], -f[2], 0, -dot(r, eye), -dot(up, eye), dot(f, eye), 1]);
}
function perspective(fovy, aspect, near, far) {
  const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
}

// ---------------------------------------------------------------- shaders
const FS_VERT = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0.99999, 1.); }`;

const BG = `#version 300 es
precision highp float;
uniform vec2 uRes, uCore; uniform float uProg, uTime;
out vec4 o;
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
void main(){
  vec2 p = (gl_FragCoord.xy - 0.5*uRes) / uRes.y;
  vec2 c = (uCore - 0.5*uRes) / uRes.y;
  float r = length(p - c);
  vec3 col = mix(vec3(0.035, 0.018, 0.05), vec3(0.06, 0.03, 0.09), smoothstep(1.0, 0.0, length(p)));
  col += vec3(0.32, 0.08, 0.42) * exp(-r*2.6) * 0.5;
  col += vec3(0.98, 0.33, 0.69) * exp(-r*r*60.0) * (0.2 + 1.0*uProg);
  col += vec3(1.0, 0.93, 0.96) * exp(-r*r*1500.0) * (0.3 + 1.4*uProg);
  col *= 1.0 - 0.5*smoothstep(0.5, 1.15, length(p*vec2(0.8, 1.0)));
  col += (h21(gl_FragCoord.xy + fract(uTime)*91.0) - 0.5) * 0.018;
  o = vec4(col, 1.0);
}`;

const DROP_VERT = `#version 300 es
precision highp float;
in vec4 a;      // angle, radius, z0, seed
in vec4 b;      // size, stretch, kind (0 strand, 1 shell, 2 dust), strand index
uniform mat4 uView, uProj; uniform vec2 uRes;
uniform float uTime, uFlow, uSpin, uGlow;
out vec3 vCol; out float vFog, vStretch, vAng, vSize, vSeed, vBlur;
void main(){
  float s = a.w;
  float z = mod(a.z - uFlow, ${L}.0);
  // strands wind round the axis; shell and dust orbit at their own pace
  float ang = a.x + uSpin*(b.z < 0.5 ? 1.0 : 0.6 + 0.8*fract(s*7.0)) + (b.z < 0.5 ? z*0.42 : uTime*0.05*(fract(s*11.0) - 0.5));
  float rad = a.y * (1.0 + 0.06*sin(uTime*(0.7 + fract(s*3.0)) + s*40.0));      // breathing
  vec3 w = vec3(cos(ang)*rad, sin(ang)*rad, z);
  // each droplet's own drift
  w += vec3(sin(uTime*(0.9 + fract(s*13.0)) + s*20.0), cos(uTime*(0.8 + fract(s*17.0)) + s*31.0), sin(uTime*0.6 + s*50.0)) * 0.035 * (b.z > 1.5 ? 2.0 : 1.0);
  vec4 v = uView * vec4(w, 1.0);
  gl_Position = -v.z > 0.05 ? uProj * v : vec4(2.0, 2.0, 2.0, 1.0);
  float px = b.x * uProj[1][1] / max(-v.z, 0.05) * uRes.y * 0.5;     // radius in pixels
  // depth of field: droplets right in front of the lens swell into soft discs
  vBlur = smoothstep(1.6, 0.4, -v.z);
  px *= 1.0 + vBlur*1.4;
  vSize = px;
  gl_PointSize = clamp(px * 2.0 * (uGlow > 0.5 ? 3.2 : 1.0) * max(1.0, b.y), 1.5, 220.0);
  float k = fract(s*3.7);
  vec3 c = k < 0.42 ? vec3(0.36, 0.91, 0.96) : k < 0.64 ? vec3(0.98, 0.33, 0.69)
         : k < 0.8 ? vec3(0.69, 0.97, 0.30) : k < 0.93 ? vec3(1.0, 0.78, 0.42) : vec3(0.62, 0.45, 1.0);
  // muted, like light through coloured glass; a few stay bright as pinpricks
  float pin = step(0.965, fract(s*23.0));
  c = mix(mix(c, vec3(dot(c, vec3(0.33))), 0.38) * 0.8, mix(c, vec3(1.0), 0.5) * 1.6, pin);
  vCol = b.z > 1.5 ? vec3(0.7, 0.72, 0.85) : c;
  vFog = smoothstep(${L}.0 * 1.05, 3.0, -v.z) * smoothstep(0.05, 0.6, -v.z);
  vStretch = b.y; vAng = s*6.283 + uTime*0.3*(fract(s*19.0) - 0.5); vSeed = s;
}`;

const DROP_FRAG = `#version 300 es
precision highp float;
uniform float uGlow;
in vec3 vCol; in float vFog, vStretch, vAng, vSize, vSeed, vBlur;
out vec4 o;
void main(){
  vec2 q = gl_PointCoord * 2.0 - 1.0; q.y = -q.y;
  if (uGlow > 0.5) {                                  // soft halo pass
    float r = length(q);
    float g = exp(-r*r*5.0) * smoothstep(1.0, 0.6, r);
    o = vec4(vCol * g * 0.1 * vFog * (1.0 - vBlur) * smoothstep(2.0, 8.0, vSize), 1.0);
    return;
  }
  // a slightly stretched droplet, turned to its own angle
  float c = cos(vAng), s = sin(vAng);
  vec2 e = mat2(c, -s, s, c) * q;
  e.x *= vStretch;
  float r2 = dot(e, e);
  if (r2 > 1.0) discard;
  vec3 n = vec3(e, sqrt(1.0 - r2));
  vec3 Ld = normalize(vec3(-0.5, 0.6, 0.65));
  float diff = max(dot(n, Ld), 0.0);
  float spec = pow(max(dot(n, normalize(Ld + vec3(0, 0, 1))), 0.0), 60.0);
  float rim = pow(1.0 - n.z, 2.5);
  // glassy: dark tinted core, light wrapping round, a bright rim and a hot highlight
  vec3 col = vCol * (0.12 + 0.55*diff);
  col += mix(vCol, vec3(1.0), 0.3) * rim * 0.9;
  col += vec3(1.0, 0.97, 0.95) * spec * 1.6;
  // the light that passes through collects on the far side, like a lens
  col += vCol * pow(max(dot(n, -Ld), 0.0), 3.0) * 0.35;
  col = mix(vec3(0.07, 0.03, 0.11), col, vFog);
  // out-of-focus droplets: a flat, soft, see-through disc with a brighter rim (bokeh)
  vec3 bok = vCol * (0.35 + 0.5*smoothstep(0.55, 1.0, r2));
  col = mix(col, bok, vBlur);
  // soft edge so tiny droplets don't shimmer; blurred ones are see-through
  float edge = smoothstep(1.0, 1.0 - max(2.0/max(vSize, 1.0), vBlur*0.6), r2);
  o = vec4(col, edge * (1.0 - vBlur*0.72));
}`;

const IRIS = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uProg;
out vec4 o;
float sdBox(vec2 p, vec2 b, float rr){ vec2 q = abs(p) - b + rr; return length(max(q,0.0)) + min(max(q.x,q.y),0.0) - rr; }
void main(){
  vec2 p = (gl_FragCoord.xy - 0.5*uRes) / uRes.y;
  float iris = smoothstep(0.84, 1.0, uProg);
  float aspect = uRes.x / uRes.y;
  vec2 box = vec2(aspect*0.5 + 0.12, 0.62) * iris * iris;
  float d = sdBox(p, box, 0.05 * (1.0 - iris) + 0.002);
  if (abs(d) <= 2.0 / uRes.y && iris < 1.0) { o = vec4(0.69, 0.97, 0.30, 1.0); return; }
  if (d > 0.0) discard;
  o = vec4(0.0);
}`;

export function createSignal(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: false, depth: true, powerPreference: 'high-performance' });
  if (!gl) return null;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const program = (vs, fs, attrs) => {
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    attrs.forEach((n, i) => gl.bindAttribLocation(p, i, n));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const cache = {};
    return { p, u: (n) => (n in cache ? cache[n] : (cache[n] = gl.getUniformLocation(p, n))) };
  };
  const P = { bg: program(FS_VERT, BG, ['p']), drop: program(DROP_VERT, DROP_FRAG, ['a', 'b']), iris: program(FS_VERT, IRIS, ['p']) };

  const fsVao = gl.createVertexArray(); gl.bindVertexArray(fsVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  // ---- the droplets
  const small = innerWidth < 760;
  const N = small ? 7000 : 16000, STRANDS = 5;
  const A = new Float32Array(N * 4), B = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) {
    const s = Math.random(), z = Math.random() * L, m = i % 20;
    let ang, rad, size, kind;
    if (m < 11) {                       // strands
      kind = 0; const st = i % STRANDS;
      ang = (st / STRANDS) * Math.PI * 2 + (Math.random() - 0.5) * 0.28;
      rad = 1.0 + (Math.random() - 0.5) * 0.22;
      size = 0.004 + Math.pow(Math.random(), 3) * 0.018;
    } else if (m < 17) {                // the loose shell
      kind = 1; ang = Math.random() * Math.PI * 2; rad = 0.55 + Math.random() * 1.3;
      size = 0.0035 + Math.pow(Math.random(), 4) * 0.024;
    } else {                            // fine dust
      kind = 2; ang = Math.random() * Math.PI * 2; rad = Math.random() * 2.6;
      size = 0.002 + Math.random() * 0.0025;
    }
    const stretch = Math.random() < 0.35 ? 1.15 + Math.random() * 0.45 : 1.0;
    A.set([ang, rad, z, s], i * 4);
    B.set([size, stretch, kind, i % STRANDS], i * 4);
  }
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, A, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, B, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);

  let dpr = Math.min(devicePixelRatio || 1, 1.5);
  const resize = () => {
    canvas.width = Math.floor(innerWidth * dpr); canvas.height = Math.floor(innerHeight * dpr);
    Object.assign(canvas.style, { width: innerWidth + 'px', height: innerHeight + 'px', imageRendering: 'auto' });
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  resize(); addEventListener('resize', resize);

  const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const state = { prog: 0, target: 0, travel: 0, mouse: [0, 0], running: true, onProgress: null };
  const mouseT = [0, 0], mouse = [0, 0];
  addEventListener('pointermove', (e) => { mouseT[0] = (e.clientX / innerWidth) * 2 - 1; mouseT[1] = -((e.clientY / innerHeight) * 2 - 1); });
  const t0 = performance.now();
  let last = t0, spin = 0, flow = 0, frames = 0, slow = 0;

  function frame(now) {
    if (!state.running) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (++frames < 90) { if (dt > 0.03) slow++; } else if (frames === 90 && slow > 40 && dpr > 0.75) { dpr = 0.75; resize(); }
    const before = state.prog;
    state.prog += (state.target - state.prog) * (REDUCE ? 1 : Math.min(1, dt * 2.0));
    if (Math.abs(state.target - state.prog) < 0.0005) state.prog = state.target;
    const dp = state.prog - before, time = REDUCE ? 6 : (now - t0) / 1000;
    if (!REDUCE) {
      const warp = Math.pow(Math.max(0, (state.prog - 0.75) / 0.25), 2);
      flow += dt * (0.45 + warp * 22) + Math.abs(dp) * 3;      // the column streams toward you
      spin += dt * 0.1 + dp * 5.5;                              // and twists as you scroll
      mouse[0] += (mouseT[0] - mouse[0]) * Math.min(1, dt * 3);
      mouse[1] += (mouseT[1] - mouse[1]) * Math.min(1, dt * 3);
    }
    state.travel = flow; state.mouse = mouseT;

    const W = canvas.width, H = canvas.height;
    const cam = cameraAt(state.prog);
    const k = 1 - state.prog;
    const eye = [cam.pos[0] + mouse[0] * 0.35 * k, cam.pos[1] + mouse[1] * 0.22 * k, cam.pos[2]];
    const view = lookAt(eye, cam.target, cam.roll), proj = perspective(1.05, W / H, 0.05, 80);
    // where the far end of the column lands on screen (for the core glow)
    const fe = [0, 0, Math.min(L * 0.95, cam.target[2] + 6), 1];
    const vv = [0, 1, 2, 3].map((r) => view[r] * fe[0] + view[4 + r] * fe[1] + view[8 + r] * fe[2] + view[12 + r]);
    const cp = [0, 1, 3].map((r) => proj[r] * vv[0] + proj[4 + r] * vv[1] + proj[8 + r] * vv[2] + proj[12 + r] * vv[3]);
    const core = [(cp[0] / cp[2] * 0.5 + 0.5) * W, (cp[1] / cp[2] * 0.5 + 0.5) * H];

    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(P.bg.p); let u = P.bg.u;
    gl.uniform2f(u('uRes'), W, H); gl.uniform2f(u('uCore'), core[0], core[1]);
    gl.uniform1f(u('uProg'), state.prog); gl.uniform1f(u('uTime'), time);
    gl.bindVertexArray(fsVao); gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.useProgram(P.drop.p); u = P.drop.u;
    gl.uniformMatrix4fv(u('uView'), false, view); gl.uniformMatrix4fv(u('uProj'), false, proj);
    gl.uniform2f(u('uRes'), W, H); gl.uniform1f(u('uTime'), time);
    gl.uniform1f(u('uFlow'), flow); gl.uniform1f(u('uSpin'), spin);
    gl.bindVertexArray(vao);
    gl.colorMask(true, true, true, false);           // the canvas stays opaque; only the iris cuts it
    // solid droplets: depth tested, edges antialiased through alpha-to-coverage
    gl.uniform1f(u('uGlow'), 0);
    gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    gl.drawArrays(gl.POINTS, 0, N);
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    // glow: soft halos added on top
    gl.uniform1f(u('uGlow'), 1);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
    gl.drawArrays(gl.POINTS, 0, N);
    gl.depthMask(true); gl.disable(gl.BLEND); gl.colorMask(true, true, true, true);

    if (state.prog > 0.84) {
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(P.iris.p); u = P.iris.u;
      gl.uniform2f(u('uRes'), W, H); gl.uniform1f(u('uProg'), state.prog);
      gl.bindVertexArray(fsVao); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    state.onProgress && state.onProgress(state.prog);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return { state, stop() { state.running = false; } };
}
