// Act 1: "The Signal". A scroll-driven flight down a rotating column of pixel
// objects, in the spirit of Active Theory: thousands of little pixel-art shapes
// (blocks, diamonds, crosses, rings, rain glyphs) placed in real 3D around the
// flight path, most of them strung on helix strands so the column visibly turns.
// Each one is drawn at its true perspective size, snapped to the pixel grid, so a
// distant block is a single dim dot and a near one is a big shaded sprite with a
// lit bevel, a shadowed bevel and a highlight, spinning in pixel-art rotation
// steps. Nearer objects hide farther ones (depth tested). The mouse moves the
// camera, so near objects shift more than far ones.
// Everything is snapped to the site palette through a 4x4 ordered dither. At the
// end an iris in the shape of the CRT screen opens and the desk shows through it.
import { PALETTE_RGB, fitCanvas, pixelGrid } from './pixel.js';

const ROWS = 450;                         // the tunnel's pixel grid: chunkier than the loader's
const L = 40;                             // depth of the column we draw, world units
const PAL_GLSL = PALETTE_RGB.map((c) => `vec3(${c.map((v) => (v / 255).toFixed(4)).join(',')})`).join(',\n  ');

const QUANT = `
const int NP = ${PALETTE_RGB.length};
const vec3 PAL[NP] = vec3[NP](
  ${PAL_GLSL});
const float BAYER[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
vec3 quantize(vec3 col, vec2 fc){
  ivec2 q = ivec2(mod(fc, 4.0));
  col += ((BAYER[q.x + q.y*4] + 0.5) / 16.0 - 0.5) * 0.18;
  vec3 best = PAL[0]; float bd = 1e9;
  for (int i = 0; i < NP; i++) { vec3 d = col - PAL[i]; float e = dot(d, d * vec3(0.9, 1.2, 0.7)); if (e < bd) { bd = e; best = PAL[i]; } }
  return best;
}
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
`;

const FS_VERT = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0.9999, 1.); }`;

// ---- the backdrop: deep space, the magenta core, a faint haze
const BG = `#version 300 es
precision highp float;
uniform vec2 uRes, uCam; uniform float uProg, uTime;
out vec4 o;
${QUANT}
void main(){
  vec2 p = (gl_FragCoord.xy - 0.5*uRes) / uRes.y + uCam*0.02;
  float r = length(p);
  vec3 col = vec3(0.03, 0.016, 0.04);
  col += vec3(0.35, 0.08, 0.45) * exp(-r*3.2) * 0.55;
  col += vec3(0.98, 0.33, 0.69) * exp(-r*r*30.0) * (0.55 + 1.2*uProg);
  col += vec3(1.0, 0.93, 0.96) * exp(-r*r*600.0) * (0.7 + 1.6*uProg);
  // slow light rings breathing out of the core
  float ring = fract(r*2.2 - uTime*0.12);
  col += vec3(0.36, 0.91, 0.96) * smoothstep(0.03, 0.0, abs(ring - 0.5)) * exp(-r*2.5) * 0.25;
  col *= 1.0 - 0.55*smoothstep(0.55, 1.2, length(p*vec2(0.8, 1.0)));
  col = 1.0 - exp(-col*1.3);
  o = vec4(quantize(col, gl_FragCoord.xy), 1.0);
}`;

// ---- the column
const PTS_VERT = `#version 300 es
precision highp float;
in vec4 a;     // angle, radius, z0, seed
in vec2 b;     // strand (-1 = loose), shape
uniform vec2 uRes, uCam; uniform float uTime, uTravel, uSpin;
out float vS, vShape, vSeed, vDepth, vRot;
out vec2 vDir;
void main(){
  float s = a.w;
  float depth = mod(a.z - uTravel, ${L}.0) + 0.12;
  // strands wind around the axis and the whole column turns
  float ang = a.x + uSpin + (b.x >= 0.0 ? depth*0.16 : uTime*(0.05 + 0.1*fract(s*7.0)));
  vec3 w = vec3(cos(ang)*a.y, sin(ang)*a.y, depth);
  vec2 sp = (w.xy - uCam) / w.z;                  // perspective; the camera offset gives parallax
  float size = (0.05 + 0.06*fract(s*31.0)) * (b.y > 3.5 ? 1.2 : 1.0);
  float S = clamp(floor(size / w.z * uRes.y * 0.5 + 0.5), 1.0, 30.0);
  // snap to the pixel grid: odd sizes on pixel centres, even sizes on pixel corners
  vec2 pp = sp * uRes.y + 0.5*uRes;
  pp = mod(S, 2.0) > 0.5 ? floor(pp) + 0.5 : floor(pp + 0.5);
  gl_Position = vec4(pp / uRes * 2.0 - 1.0, depth / ${L + 1}.0 * 2.0 - 1.0, 1.0);
  gl_PointSize = S;
  vS = S; vShape = b.y; vSeed = s; vDepth = depth;
  vDir = normalize(sp + 1e-5);                    // where it sits, seen from the axis
  // spin in pixel-art steps (8 per quarter turn)
  vRot = floor((uTime*(0.4 + fract(s*13.0)) + s*6.0) * 8.0 / 1.5708) * 1.5708 / 8.0;
}`;

const PTS_FRAG = `#version 300 es
precision highp float;
uniform float uTime;
in float vS, vShape, vSeed, vDepth, vRot;
in vec2 vDir;
out vec4 o;
${QUANT}
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c,-s,s,c); }
void main(){
  float S = vS, r = (S - 1.0) * 0.5;
  vec2 pc = floor(gl_PointCoord * S) - r;          // integer pixel coords, centred
  pc.y = -pc.y;
  int shape = int(vShape + 0.5);
  bool spins = shape != 4 && shape != 0 && S >= 4.0;
  vec2 q = spins ? rot(vRot) * pc : pc;
  float rr = max(r, 0.5);
  // distance inside the shape, in pixels (>= 0 inside)
  float d, cube = 0.0;
  if (S < 2.5) d = 1.0;                                            // a dot
  else if (shape == 0) {                                            // a voxel cube
    // the front face sits outward; its sides extrude toward the axis, so you see
    // the faces that point at you as you fly down the middle
    float h = floor(rr*0.6), e = floor(rr*0.6);
    vec2 qf = pc - floor(vDir*e*0.5 + 0.5);
    float m = max(abs(qf.x), abs(qf.y));
    if (m <= h) { d = h - m + 1.0; cube = 1.0; }
    else {
      d = -1.0;
      for (int t = 1; t <= 12; t++) {
        if (float(t) > e) break;
        vec2 qs = qf + floor(vDir*float(t) + 0.5);
        if (max(abs(qs.x), abs(qs.y)) <= h) { d = 1.0; cube = abs(qf.y) > h ? 2.0 : 3.0; break; }
      }
    }
  }
  else if (shape == 1) d = rr - (abs(q.x) + abs(q.y));             // diamond
  else if (shape == 2) d = min(max(rr*0.28 - abs(q.x), rr*0.28 - abs(q.y)), rr - max(abs(q.x), abs(q.y))); // cross
  else if (shape == 3) { float m = max(abs(q.x), abs(q.y)); d = min(rr*0.72 - m, m - rr*0.72 + max(1.0, rr*0.3)); } // ring
  else {                                                            // a rain glyph: a 3x5 bitmap
    vec2 g = floor((pc + rr) / (2.0*rr + 1.0) * vec2(3.0, 5.0));
    float t = floor(uTime*(1.0 + fract(vSeed*5.0)*3.0));
    d = (h21(g + floor(vSeed*97.0) + t*0.37) > 0.4 && abs(pc.x) <= rr*0.8) ? 1.0 : -1.0;
  }
  if (d < 0.0) discard;

  // colour by kind
  float k = fract(vSeed*3.7);
  vec3 base = shape == 4 ? mix(vec3(0.30,1.0,0.45), vec3(0.69,0.97,0.30), fract(vSeed*5.3))
            : k < 0.45 ? vec3(0.36,0.91,0.96) : k < 0.7 ? vec3(0.98,0.33,0.69)
            : k < 0.88 ? vec3(0.69,0.97,0.30) : vec3(1.0,0.78,0.42);
  // pixel-art shading: light from the top left
  vec2 n = normalize(q + 1e-4);
  float lit = 1.0;
  if (cube > 1.5) {
    // side faces: tops are lit, undersides dark, left faces catch some light
    lit = cube < 2.5 ? (vDir.y < 0.0 ? 1.35 : 0.32) : (vDir.x > 0.0 ? 0.85 : 0.45);
  } else if (cube > 0.5) {
    lit = 1.0;
    if (d <= 2.0 && pc.x - floor(vDir.x*floor(rr*0.6)*0.5 + 0.5) < 0.0 && pc.y - floor(vDir.y*floor(rr*0.6)*0.5 + 0.5) > 0.0) lit = 1.7;  // lit corner rim
  } else if (S >= 4.0 && shape != 4) {
    float facing = dot(n, normalize(vec2(-1.0, 1.0)));
    float edge = step(d, 1.0);                                    // the outermost pixel ring
    lit = 0.7 + 0.45*(-q.x + q.y)/(2.0*rr);                        // a gradient across the face
    lit = mix(lit, facing > 0.0 ? 1.7 : 0.3, edge * min(1.0, abs(facing) * 1.4));
    if (S >= 7.0 && q.x < -rr*0.2 && q.y > rr*0.1 && d > 1.0 && d < 2.5) lit = 2.2;   // highlight
  }
  // depth: far things sink into violet and dim, near things pop
  float fog = smoothstep(${L}.0*0.85, 2.0, vDepth);
  vec3 col = base * lit * (0.12 + 1.0*fog*fog);
  col = mix(vec3(0.16, 0.06, 0.24), col, 0.2 + 0.8*fog);
  col *= smoothstep(0.12, 0.5, vDepth);                            // fade right at the lens
  col = 1.0 - exp(-col*1.5);
  o = vec4(quantize(col, gl_FragCoord.xy), 1.0);
}`;

// ---- the iris: a CRT-shaped window that opens onto the desk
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
  if (abs(d) <= 1.5 / uRes.y && iris < 1.0) { o = vec4(0.69, 0.97, 0.30, 1.0); return; }
  if (d > 0.0) discard;
  o = vec4(0.0);
}`;

export function createSignal(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: false, depth: true, powerPreference: 'high-performance' });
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
  const P = { bg: program(FS_VERT, BG, ['p']), pts: program(PTS_VERT, PTS_FRAG, ['a', 'b']), iris: program(FS_VERT, IRIS, ['p']) };

  const fsVao = gl.createVertexArray(); gl.bindVertexArray(fsVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  // the column: most objects on six helix strands, the rest loose in the volume
  const small = innerWidth < 760;
  const N = small ? 3500 : 7000, STRANDS = 6;
  const A = new Float32Array(N * 4), B = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) {
    const s = Math.random(), z = Math.random() * L;
    let ang, rad, strand = -1;
    if (i % 10 < 7) {
      strand = i % STRANDS;
      ang = (strand / STRANDS) * Math.PI * 2 + (Math.random() - 0.5) * 0.12;
      rad = 1.0 + (Math.random() - 0.5) * 0.12;
    } else if (i % 10 < 9) {
      ang = Math.random() * Math.PI * 2; rad = 0.75 + Math.random() * 0.9;
    } else {
      ang = Math.random() * Math.PI * 2; rad = 0.25 + Math.random() * 0.45;   // a few drift near the axis
    }
    A.set([ang, rad, z, s], i * 4);
    const rs = Math.random(), shape = rs < 0.25 ? 4 : rs < 0.6 ? 0 : 1 + Math.floor(Math.random() * 3);   // glyphs, cubes, the rest
    B.set([strand, shape], i * 2);
  }
  const ptVao = gl.createVertexArray(); gl.bindVertexArray(ptVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, A, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, B, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);

  const resize = () => { fitCanvas(canvas, pixelGrid(ROWS)); gl.viewport(0, 0, canvas.width, canvas.height); };
  resize(); addEventListener('resize', resize);

  // reduced motion: a still frame; progress jumps instead of flying through the tunnel
  const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const state = { prog: 0, target: 0, travel: 0, mouse: [0, 0], running: true, onProgress: null };
  const mouseT = [0, 0], cam = [0, 0];
  addEventListener('pointermove', (e) => { mouseT[0] = (e.clientX / innerWidth) * 2 - 1; mouseT[1] = -((e.clientY / innerHeight) * 2 - 1); });
  const t0 = performance.now();
  let last = t0, spin = 0;
  function frame(now) {
    if (!state.running) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    state.prog += (state.target - state.prog) * (REDUCE ? 1 : Math.min(1, dt * 2.4));
    if (Math.abs(state.target - state.prog) < 0.0005) state.prog = state.target;
    const time = REDUCE ? 4 : (now - t0) / 1000;
    if (!REDUCE) {
      state.travel += dt * (0.7 + Math.pow(state.prog, 2.2) * 26.0);
      spin += dt * (0.12 + state.prog * 0.5);
      cam[0] += (mouseT[0] * 0.22 * (1 - state.prog) - cam[0]) * Math.min(1, dt * 3);
      cam[1] += (mouseT[1] * 0.14 * (1 - state.prog) - cam[1]) * Math.min(1, dt * 3);
    }
    state.mouse = mouseT;
    const W = canvas.width, H = canvas.height;

    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    // backdrop (at the far plane)
    gl.useProgram(P.bg.p); let u = P.bg.u;
    gl.uniform2f(u('uRes'), W, H); gl.uniform2f(u('uCam'), cam[0], cam[1]);
    gl.uniform1f(u('uProg'), state.prog); gl.uniform1f(u('uTime'), time);
    gl.bindVertexArray(fsVao); gl.drawArrays(gl.TRIANGLES, 0, 3);
    // the column
    gl.useProgram(P.pts.p); u = P.pts.u;
    gl.uniform2f(u('uRes'), W, H); gl.uniform2f(u('uCam'), cam[0], cam[1]);
    gl.uniform1f(u('uTime'), time); gl.uniform1f(u('uTravel'), state.travel); gl.uniform1f(u('uSpin'), spin);
    gl.bindVertexArray(ptVao); gl.drawArrays(gl.POINTS, 0, N);
    // iris: punches a hole through to the desk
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
