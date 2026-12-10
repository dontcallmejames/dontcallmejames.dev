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

// ---- the camera: one smooth arc along the scroll. It starts on the axis looking
// down the column, eases out to the side and sweeps part of the way round so the
// strands' depth shows, then glides back onto the axis and rushes into the core.
// One continuous curve (no waypoints), so there are no stops and starts.
function cameraAt(p) {
  const s = ease(Math.min(1, p / 0.85));
  const side = Math.pow(Math.sin(Math.PI * s), 2);         // 0 → 1 → 0
  const th = 0.7 + s * 1.6;                                  // how far round we sweep
  const R = 1.35 * side;
  const z = -2.2 + Math.pow(p, 2.2) * 19;
  return {
    pos: [Math.cos(th) * R, Math.sin(th) * R * 0.55, z],
    target: [0, 0, z + 12 + p * 10],
    roll: 0.1 * side * Math.sin(th),
  };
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
in vec4 b;      // size, (unused), kind (0 strand, 1 shell, 2 dust), strand index
in vec2 corner; // this vertex's corner of the droplet's square (-1..1)
out vec2 vUv;
uniform mat4 uView, uProj; uniform vec2 uRes;
uniform float uTime, uFlow, uSpin, uGlow, uCamZ;
uniform vec3 uCoreW;
out vec3 vCol; out float vFog, vSize, vSeed, vBlur;
out vec3 vToCore; out float vCoreFall;
out vec3 vR0, vR1, vR2;          // the droplet's own axes, in view space
out vec4 vShape;                 // radii (x, y, z) and the taper of the +y end
float h(float n){ return fract(sin(n)*43758.5453); }
mat3 axisAngle(vec3 ax, float an){
  float c = cos(an), s = sin(an), t = 1.0 - c; vec3 u = normalize(ax);
  return mat3(t*u.x*u.x + c,     t*u.x*u.y + s*u.z, t*u.x*u.z - s*u.y,
              t*u.x*u.y - s*u.z, t*u.y*u.y + c,     t*u.y*u.z + s*u.x,
              t*u.x*u.z + s*u.y, t*u.y*u.z - s*u.x, t*u.z*u.z + c);
}
void main(){
  float s = a.w;
  // the column is a window that travels with the camera: droplets are only
  // recycled to the far end once they are behind it, never in view
  float z0 = uCamZ - 2.0;
  float z = z0 + mod(a.z - uFlow - z0, ${L}.0);
  float ang = a.x + uSpin*(b.z < 0.5 ? 1.0 : 0.6 + 0.8*fract(s*7.0)) + (b.z < 0.5 ? z*0.42 : uTime*0.05*(fract(s*11.0) - 0.5));
  float rad = a.y * (1.0 + 0.06*sin(uTime*(0.7 + fract(s*3.0)) + s*40.0));      // breathing
  vec3 w = vec3(cos(ang)*rad, sin(ang)*rad, z);
  w += vec3(sin(uTime*(0.9 + fract(s*13.0)) + s*20.0), cos(uTime*(0.8 + fract(s*17.0)) + s*31.0), sin(uTime*0.6 + s*50.0)) * 0.035 * (b.z > 1.5 ? 2.0 : 1.0);
  vec4 v = uView * vec4(w, 1.0);

  // ---- its own shape: three radii (the longest is 1) and a taper on one end
  float k1 = h(s*91.7), k2 = h(s*37.3), k3 = h(s*13.9), k4 = h(s*71.1);
  vec3 radii = k1 < 0.12 ? vec3(0.95, 1.0, 0.92)                       // near-spheres
             : k1 < 0.4  ? vec3(0.55 + 0.35*k2, 1.0, 0.5 + 0.4*k3)       // eggs and pebbles
             : k1 < 0.65 ? vec3(0.9 + 0.1*k2, 0.45 + 0.2*k3, 0.85)       // lentils
             : k1 < 0.85 ? vec3(0.4 + 0.2*k2, 1.0, 0.42 + 0.2*k3)        // seeds
             :             vec3(0.6 + 0.3*k2, 1.0, 0.6 + 0.3*k3);        // teardrops
  float taper = k1 >= 0.85 ? 0.45 + 0.2*k4 : k1 >= 0.12 && k1 < 0.4 ? 0.75 + 0.2*k4 : 1.0;
  vShape = vec4(radii, taper);

  // ---- rotation: a slow turn of its own, the odd tumbler, and now and then a quick flip
  float rk = h(s*5.3);
  float rate = rk < 0.7 ? 0.04 + 0.16*h(s*8.1) : rk < 0.9 ? 0.35 + 0.4*h(s*8.1) : 0.9 + 0.8*h(s*8.1);
  float period = 5.0 + 9.0*h(s*2.9), ph = uTime/period + h(s*4.4);
  float flips = floor(ph) + smoothstep(0.0, 0.18, fract(ph));      // a quick quarter-to-half turn, then rest
  float an = s*40.0 + uTime*rate + flips*(1.2 + 1.5*h(s*6.6));
  vec3 axis = vec3(h(s*1.1) - 0.5, h(s*2.2) - 0.5, h(s*3.3) - 0.5) + vec3(0.0, 0.0, 1e-3);
  mat3 rot = mat3(uView) * axisAngle(axis, an);
  vR0 = rot[0]; vR1 = rot[1]; vR2 = rot[2];

  // ---- size on screen
  float px = b.x * uProj[1][1] / max(-v.z, 0.05) * uRes.y * 0.5;     // radius in pixels
  vBlur = smoothstep(0.7, 0.15, -v.z) * 0.6;          // only right at the lens, and only a little
  vSize = px;
  // a real square of geometry, not a GL point: it clips cleanly at the screen
  // edge instead of vanishing when its centre leaves, and has no size limit
  float hs = max(px, 0.75) * (uGlow > 0.5 ? 3.2 : 1.0);
  vec4 clip = uProj * v;
  clip.xy += corner * hs * 2.0 / uRes * clip.w;
  gl_Position = -v.z > 0.03 ? clip : vec4(2.0, 2.0, 2.0, 1.0);
  vUv = corner;

  // ---- light from the core, in view space
  vec3 cv = (uView * vec4(uCoreW, 1.0)).xyz;
  vToCore = normalize(cv - v.xyz);
  vCoreFall = 1.0 / (1.0 + 0.012*dot(cv - v.xyz, cv - v.xyz));

  // ---- colour: smoky tinted glass, a few bright pinpricks
  float k = fract(s*3.7);
  vec3 c = k < 0.42 ? vec3(0.36, 0.91, 0.96) : k < 0.64 ? vec3(0.98, 0.33, 0.69)
         : k < 0.8 ? vec3(0.69, 0.97, 0.30) : k < 0.93 ? vec3(1.0, 0.78, 0.42) : vec3(0.62, 0.45, 1.0);
  float pin = step(0.985, fract(s*23.0));
  c = mix(mix(c, vec3(dot(c, vec3(0.33))), 0.62) * 0.72, mix(c, vec3(1.0), 0.6) * 1.3, pin);
  vCol = b.z > 1.5 ? vec3(0.7, 0.72, 0.85) : c;
  vFog = smoothstep(${L}.0 * 1.05, 3.0, -v.z);
  vSeed = s;
}`;

const DROP_FRAG = `#version 300 es
precision highp float;
uniform float uGlow;
uniform vec2 uRes, uCore; uniform float uProg;
uniform vec3 uKeyV;            // the key light's direction, in view space
uniform mat3 uViewToWorld;
in vec3 vCol; in float vFog, vSize, vSeed, vBlur;
in vec3 vToCore; in float vCoreFall;
in vec3 vR0, vR1, vR2;
in vec4 vShape;
in vec2 vUv;
out vec4 o;
// a little smooth 3D noise, for the uneven surface
float hn(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7)))*43758.5453); }
float vnoise(vec3 p){
  vec3 i = floor(p), f = fract(p); f = f*f*(3.0 - 2.0*f);
  return mix(mix(mix(hn(i), hn(i + vec3(1,0,0)), f.x), mix(hn(i + vec3(0,1,0)), hn(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hn(i + vec3(0,0,1)), hn(i + vec3(1,0,1)), f.x), mix(hn(i + vec3(0,1,1)), hn(i + vec3(1,1,1)), f.x), f.y), f.z);
}
// ray against an ellipsoid with the given radii; returns the distance along the ray or -1
float hitEllipsoid(vec3 ro, vec3 rd, vec3 r){
  vec3 o2 = ro / r, d2 = rd / r;
  float A = dot(d2, d2), B = dot(o2, d2), C = dot(o2, o2) - 1.0;
  float D = B*B - A*C;
  return D < 0.0 ? -1.0 : (-B - sqrt(D)) / A;
}
void main(){
  vec2 q = vUv;
  if (uGlow > 0.5) {                                  // soft halo pass
    float r = length(q);
    float g = exp(-r*r*5.0) * smoothstep(1.0, 0.6, r);
    o = vec4(vCol * g * 0.1 * vFog * (1.0 - vBlur) * smoothstep(2.0, 8.0, vSize), 1.0);
    return;
  }
  // ---- trace this pixel's ray into the droplet's own frame (rotated, then shaped)
  mat3 M = mat3(vR0, vR1, vR2);                       // droplet → view
  mat3 Mi = transpose(M);
  vec3 ro = Mi * vec3(q, 3.0), rd = Mi * vec3(0.0, 0.0, -1.0);
  vec3 rA = vShape.xyz, rB = vec3(vShape.x, vShape.y*vShape.w, vShape.z);   // +y end may taper
  float tA = hitEllipsoid(ro, rd, rA), tB = hitEllipsoid(ro, rd, rB);
  float t = -1.0; vec3 rr = rA;
  if (tA > 0.0 && (ro + rd*tA).y <= 0.0) { t = tA; }
  if (tB > 0.0 && (ro + rd*tB).y > 0.0 && (t < 0.0 || tB < t)) { t = tB; rr = rB; }
  if (t < 0.0) discard;
  vec3 pl = ro + rd*t;
  // the normal in the droplet's frame, made a little uneven, then turned into view space
  vec3 nl = normalize(pl / (rr*rr));
  vec3 np = pl*3.0 + vSeed*17.0;
  nl = normalize(nl + 0.16*(vec3(vnoise(np), vnoise(np + 5.2), vnoise(np + 9.7)) - 0.5));
  vec3 n = normalize(M * nl);
  if (n.z < 0.0) n = -n;

  // ---- light, fixed in the world
  vec3 V = vec3(0.0, 0.0, 1.0);
  vec3 K = normalize(uKeyV), C = normalize(vToCore);
  float diff = max(dot(n, K), 0.0) * 0.55 + max(dot(n, C), 0.0) * 0.6 * vCoreFall;
  float specK = pow(max(dot(n, normalize(K + V)), 0.0), 90.0);
  float specC = pow(max(dot(n, normalize(C + V)), 0.0), 140.0) * vCoreFall;
  float fres = pow(1.0 - max(n.z, 0.0), 3.0);
  vec3 rw = uViewToWorld * reflect(-V, n);
  vec3 env = vec3(0.98, 0.33, 0.69) * pow(max(rw.z, 0.0), 6.0) * 0.9
           + vec3(0.35, 0.45, 0.6) * smoothstep(-0.2, 0.9, rw.y) * 0.22
           + vec3(0.05, 0.03, 0.07);
  vec3 col = vCol * (0.06 + diff*0.8);
  col += env * (0.25 + 0.75*fres);
  col += vec3(1.0, 0.97, 0.94) * specK * 1.3 + vec3(1.0, 0.6, 0.85) * specC * 1.6;
  // the glow behind shows through, bent by the glass
  vec2 bp = (gl_FragCoord.xy - n.xy * vSize * 1.6 - 0.5*uRes) / uRes.y;
  float br = length(bp - (uCore - 0.5*uRes) / uRes.y);
  vec3 behind = vec3(0.98, 0.33, 0.69) * exp(-br*br*60.0) * (0.2 + 1.0*uProg)
              + vec3(1.0, 0.93, 0.96) * exp(-br*br*1500.0) * (0.3 + 1.4*uProg)
              + vec3(0.32, 0.08, 0.42) * exp(-br*2.6) * 0.5;
  col += behind * mix(vec3(1.0), vCol*1.6, 0.4) * (1.0 - fres) * 0.85;
  col += vCol * pow(max(dot(n, -C), 0.0), 4.0) * 0.4 * vCoreFall;
  // far away, a droplet melts into whatever is behind it (the haze, or the core's glow)
  vec2 sp0 = (gl_FragCoord.xy - 0.5*uRes) / uRes.y;
  float r0 = length(sp0 - (uCore - 0.5*uRes) / uRes.y);
  vec3 bgc = mix(vec3(0.035, 0.018, 0.05), vec3(0.06, 0.03, 0.09), smoothstep(1.0, 0.0, length(sp0)))
           + vec3(0.32, 0.08, 0.42) * exp(-r0*2.6) * 0.5
           + vec3(0.98, 0.33, 0.69) * exp(-r0*r0*60.0) * (0.2 + 1.0*uProg)
           + vec3(1.0, 0.93, 0.96) * exp(-r0*r0*1500.0) * (0.3 + 1.4*uProg);
  col = mix(bgc, col, vFog);
  // out-of-focus droplets near the lens: a soft see-through disc
  float r2 = dot(q, q);
  col = mix(col, vCol * (0.35 + 0.5*smoothstep(0.55, 1.0, r2)), vBlur);
  // soft edge (the silhouette is where the ray only just grazes)
  float edge = smoothstep(0.0, 3.0/max(vSize, 1.0), n.z);
  o = vec4(col, mix(edge, 1.0, step(vSize, 2.0)) * (1.0 - vBlur*0.72));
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
  const P = { bg: program(FS_VERT, BG, ['p']), drop: program(DROP_VERT, DROP_FRAG, ['a', 'b', 'corner']), iris: program(FS_VERT, IRIS, ['p']) };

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
  gl.vertexAttribDivisor(0, 1); gl.vertexAttribDivisor(1, 1);          // per droplet
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 0, 0);   // per corner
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
      spin += dt * 0.08 + dp * 1.2;                             // and turns a little as you scroll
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
    const fe = [0, 0, eye[2] + L * 0.95, 1];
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
    gl.uniform1f(u('uCamZ'), eye[2]);
    gl.uniform3f(u('uCoreW'), 0, 0, eye[2] + L * 0.98);
    gl.uniform2f(u('uCore'), core[0], core[1]); gl.uniform1f(u('uProg'), state.prog);
    // key light from above and slightly toward the core, fixed in the world
    const kw = norm([-0.25, 1.0, 0.35]);
    gl.uniform3f(u('uKeyV'), view[0] * kw[0] + view[4] * kw[1] + view[8] * kw[2], view[1] * kw[0] + view[5] * kw[1] + view[9] * kw[2], view[2] * kw[0] + view[6] * kw[1] + view[10] * kw[2]);
    // view → world rotation is the transpose of the view's rotation
    gl.uniformMatrix3fv(u('uViewToWorld'), false, new Float32Array([view[0], view[4], view[8], view[1], view[5], view[9], view[2], view[6], view[10]]));
    gl.bindVertexArray(vao);
    gl.colorMask(true, true, true, false);           // the canvas stays opaque; only the iris cuts it
    // solid droplets: depth tested, edges antialiased through alpha-to-coverage
    gl.uniform1f(u('uGlow'), 0);
    gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, N);
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    // glow: soft halos added on top
    gl.uniform1f(u('uGlow'), 1);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, N);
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
