// Act 1: "The Signal". A scroll-driven flight down a tunnel, drawn as pixel art:
// the scene is rendered on a coarse grid (about 220 rows), then every pixel is
// snapped to the site palette through a 4x4 ordered dither and scaled up with
// hard edges. The walls carry blocky pixel rain, with gold orbital rings, scan
// rings, pixel stardust streaming past and a magenta core. At the end an iris in
// the shape of the CRT screen opens and the desk shows through it, so the visitor
// lands *inside* the monitor that the desk camera then pulls back from.
import { PALETTE_RGB, fitCanvas } from './pixel.js';

const PAL_GLSL = PALETTE_RGB.map((c) => `vec3(${c.map((v) => (v / 255).toFixed(4)).join(',')})`).join(',\n  ');

const FRAG = /* glsl */ `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uProg;     // 0 resting → 1 arrived
uniform float uTravel;   // accumulated distance travelled
uniform vec2 uMouse;
out vec4 o;

const int NP = ${PALETTE_RGB.length};
const vec3 PAL[NP] = vec3[NP](
  ${PAL_GLSL});
const float BAYER[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);

float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }

vec3 scene(vec2 p, float stretch){
  float r = max(length(p), 0.002);
  float a = atan(p.y, p.x);
  float z = 0.34 / r + uTravel;
  float u = a / 6.28318 + 0.5 + 0.03*sin(z*0.3 + uTime*0.15);

  // ---- pixel rain on the walls: each cell is a little 3x3 bitmap "glyph"
  float cols = 48.0;
  float cu = u*cols, ci = floor(cu);
  float cz = z*2.4, ri = floor(cz);
  vec2 cell = vec2(fract(cu), fract(cz));
  float seed = h21(vec2(ci, 3.1));
  float head = fract(seed*7.0 - uTime*(0.12 + 0.22*seed));
  float trail = fract(fract(ri*0.027 + seed) - head);
  float lit = smoothstep(0.55, 0.0, trail) * step(0.3, seed);
  float isHead = smoothstep(0.04, 0.0, trail);
  float swap = floor(uTime*(1.5 + seed*4.0) + ri*3.0) * step(0.8, h21(vec2(ri, ci)));
  float gid = h21(vec2(ri + swap, ci*1.7));
  vec2 b = floor(vec2(cell.x, cell.y / (1.0 + stretch*5.0)) * 3.0);
  float box = step(0.12, cell.x) * step(cell.x, 0.88) * step(0.1, cell.y) * step(cell.y, 0.9);
  float bit = step(0.38, h21(b + gid*17.0));
  float g = box * max(bit, 0.25);
  g = max(g, stretch * step(abs(cell.x - 0.5), 0.12) * 0.8);
  vec3 green = vec3(0.30, 1.00, 0.45), cyan = vec3(0.36, 0.91, 0.96);
  vec3 col = mix(green, cyan, smoothstep(0.35, 0.95, seed)) * g * lit * 1.1;
  col += vec3(0.95, 1.0, 0.92) * g * isHead * 1.5;

  // ---- gold orbital rings, and faster cyan scan rings
  float rz = fract(z*0.16);
  col += vec3(1.0, 0.76, 0.40) * smoothstep(0.03 + stretch*0.05, 0.0, abs(rz - 0.5)) * (0.45 + 0.55*sin(a*3.0 + uTime*0.6 + z)) * 0.9;
  float sz = fract(z*0.055 + uTime*0.2);
  col += cyan * smoothstep(0.015, 0.0, abs(sz - 0.5)) * 0.6;

  // fade walls into the core, dim the near rim
  col *= smoothstep(0.02, 0.5, r) * (smoothstep(1.3, 0.35, r) * 0.85 + 0.15);
  col += vec3(0.98, 0.33, 0.69) * exp(-r*r*22.0) * (0.55 + 1.1*uProg);
  col += vec3(1.0, 0.93, 0.96) * exp(-r*r*500.0) * (0.6 + 1.5*uProg);
  col += vec3(0.35, 0.08, 0.45) * exp(-r*4.5) * 0.5;

  // ---- pixel stardust streaming past, two depths
  for (int k = 0; k < 2; k++) {
    float fk = float(k);
    vec2 sp = vec2(a*(22.0 + fk*18.0), (z*(4.0 + fk*3.0) + fk*7.0) / (1.0 + stretch*5.0));
    float star = step(0.975 - fk*0.01, h21(floor(sp) + fk*31.0)) * step(length(fract(sp) - 0.5), 0.3 + stretch*0.2);
    col += mix(vec3(0.95, 0.9, 1.0), vec3(1.0, 0.75, 0.45), fk) * star * smoothstep(0.03, 0.3, r) * (0.6 + stretch*2.0);
  }
  return col;
}

float sdBox(vec2 p, vec2 b, float rr){ vec2 q = abs(p) - b + rr; return length(max(q,0.0)) + min(max(q.x,q.y),0.0) - rr; }

void main(){
  vec2 p = (gl_FragCoord.xy - 0.5*uRes) / uRes.y;
  vec2 pm = p + uMouse * 0.035 * (1.0 - uProg);
  float stretch = smoothstep(0.3, 0.85, uProg);

  vec3 col = scene(pm, stretch);
  col = vec3(0.03, 0.016, 0.04) + col;
  col *= 1.0 - 0.6*smoothstep(0.55, 1.2, length(p*vec2(0.8, 1.0)));
  col = 1.0 - exp(-col*1.3);

  // ---- snap to the palette through an ordered dither
  ivec2 q = ivec2(mod(gl_FragCoord.xy, 4.0));
  col += ((BAYER[q.x + q.y*4] + 0.5) / 16.0 - 0.5) * 0.2;
  vec3 best = PAL[0]; float bd = 1e9;
  for (int i = 0; i < NP; i++) { vec3 d = col - PAL[i]; float e = dot(d, d * vec3(0.9, 1.2, 0.7)); if (e < bd) { bd = e; best = PAL[i]; } }

  // ---- the iris: a CRT-shaped window that opens onto the desk
  float iris = smoothstep(0.84, 1.0, uProg);
  float aspect = uRes.x / uRes.y;
  vec2 box = vec2(aspect*0.5 + 0.12, 0.62) * iris * iris;
  float d = sdBox(p, box, 0.05 * (1.0 - iris) + 0.002);
  float on = step(0.0005, iris);
  float edge = step(abs(d), 1.5 / uRes.y) * (1.0 - iris) * on;
  float inside = step(d, 0.0) * on;
  best = mix(best, vec3(0.69, 0.97, 0.30), edge);
  o = vec4(best * (1.0 - inside), 1.0 - inside);
}`;

const VERT = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p,0.,1.); }`;

export function createSignal(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog); gl.useProgram(prog);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = (n) => gl.getUniformLocation(prog, n);
  const u = { res: U('uRes'), time: U('uTime'), prog: U('uProg'), travel: U('uTravel'), mouse: U('uMouse') };

  // low-res on purpose: the canvas is the pixel grid, CSS scales it up with hard edges
  const resize = () => { fitCanvas(canvas); gl.viewport(0, 0, canvas.width, canvas.height); };
  resize(); addEventListener('resize', resize);

  // reduced motion: a still frame; progress jumps instead of flying through the tunnel
  const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const state = { prog: 0, target: 0, travel: 0, mouse: [0, 0], running: true, onProgress: null };
  addEventListener('pointermove', (e) => { state.mouse = [(e.clientX / innerWidth) * 2 - 1, -((e.clientY / innerHeight) * 2 - 1)]; });
  const t0 = performance.now();
  let last = t0;
  function frame(now) {
    if (!state.running) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    state.prog += (state.target - state.prog) * (REDUCE ? 1 : Math.min(1, dt * 2.4));
    if (Math.abs(state.target - state.prog) < 0.0005) state.prog = state.target;
    if (!REDUCE) state.travel += dt * (0.25 + Math.pow(state.prog, 2.2) * 9.0);
    gl.uniform2f(u.res, canvas.width, canvas.height);
    gl.uniform1f(u.time, REDUCE ? 4 : (now - t0) / 1000);
    gl.uniform1f(u.prog, state.prog);
    gl.uniform1f(u.travel, state.travel);
    gl.uniform2f(u.mouse, REDUCE ? 0 : state.mouse[0], REDUCE ? 0 : state.mouse[1]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    state.onProgress && state.onProgress(state.prog);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return { state, stop() { state.running = false; } };
}
