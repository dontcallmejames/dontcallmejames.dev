// Act 1: "The Signal". A scroll-driven fly-through tunnel whose walls are rain
// glyphs, with gold orbital rings and a magenta core. At the end an iris in the
// shape of the CRT screen opens and the desk scene shows through it, so the
// visitor lands *inside* the monitor that the desk camera then pulls back from.

const FRAG = /* glsl */ `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uProg;     // 0 resting → 1 arrived
uniform float uTravel;   // accumulated distance travelled
uniform vec2 uMouse;
uniform sampler2D uGlyphs; // 8x8 atlas
out vec4 o;

float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }

vec3 scene(vec2 p, float stretch){
  float r = length(p);
  float a = atan(p.y, p.x);
  float z = 0.34 / max(r, 0.002) + uTravel;
  float u = a / 6.28318 + 0.5 + 0.03*sin(z*0.3 + uTime*0.15);

  // ---- glyph rain on the walls
  float cols = 72.0;
  float cu = u*cols, ci = floor(cu);
  float cz = z*3.2, ri = floor(cz);
  vec2 cell = vec2(fract(cu), fract(cz));
  float seed = h21(vec2(ci, 3.1));
  float head = fract(seed*7.0 - uTime*(0.12 + 0.22*seed));
  float pos = fract(ri*0.027 + seed);
  float trail = fract(pos - head);
  float lit = smoothstep(0.5, 0.0, trail) * step(0.3, seed);
  float isHead = smoothstep(0.03, 0.0, trail);
  float swap = floor(uTime*(1.5 + seed*4.0) + ri*3.0) * step(0.85, h21(vec2(ri, ci)));
  float gid = floor(h21(vec2(ri + swap, ci*1.7)) * 64.0);
  // motion stretch: as speed rises, glyphs smear into light streaks along z
  vec2 guv = vec2(cell.x, (cell.y - 0.5) / (1.0 + stretch*6.0) + 0.5);
  float g = 0.0;
  if (guv.x > 0.08 && guv.x < 0.92) {
    vec2 at = (vec2(mod(gid, 8.0), floor(gid / 8.0)) + vec2((guv.x-0.08)/0.84, 1.0 - guv.y)) / 8.0;
    g = texture(uGlyphs, at).r;
  }
  g = max(g, stretch * smoothstep(0.42, 0.0, abs(cell.x - 0.5)) * 0.55);
  vec3 green = vec3(0.30, 1.00, 0.56), cyan = vec3(0.36, 0.91, 0.96);
  vec3 col = mix(green, cyan, smoothstep(0.35, 0.95, seed)) * g * lit * 1.25;
  col += vec3(0.88, 1.0, 0.95) * g * isHead * 1.6;

  // ---- gold orbital rings
  float rz = fract(z*0.16);
  float ring = smoothstep(0.02 + stretch*0.05, 0.0, abs(rz - 0.5)) * (0.45 + 0.55*sin(a*3.0 + uTime*0.6 + z));
  col += vec3(1.0, 0.76, 0.40) * ring * 0.85;

  // fade walls into the core, dim the far rim
  float depth = smoothstep(0.02, 0.5, r);
  col *= depth * (smoothstep(1.3, 0.35, r) * 0.85 + 0.15);
  col += vec3(0.98, 0.33, 0.69) * exp(-r*r*26.0) * (0.5 + 1.1*uProg);
  col += vec3(0.35, 0.08, 0.45) * exp(-r*4.5) * 0.45;

  // particles streaking past
  vec2 sp = vec2(a*34.0, z*5.0/(1.0+stretch*4.0));
  float star = step(0.986, h21(floor(sp))) * smoothstep(0.5, 0.0, length(fract(sp)-0.5));
  col += vec3(0.95, 0.9, 1.0) * star * depth * (0.5 + stretch*2.5);
  return col;
}

float sdBox(vec2 p, vec2 b, float rr){ vec2 q = abs(p) - b + rr; return length(max(q,0.0)) + min(max(q.x,q.y),0.0) - rr; }

void main(){
  vec2 p = (gl_FragCoord.xy - 0.5*uRes) / uRes.y;
  p += uMouse * 0.035 * (1.0 - uProg);
  float stretch = smoothstep(0.25, 0.85, uProg);

  vec3 col;
  float ca = stretch * 0.012;
  if (ca > 0.0005) {
    vec2 dir = normalize(p + 1e-5) * ca * length(p) * 2.0;
    col = vec3(scene(p + dir, stretch).r, scene(p, stretch).g, scene(p - dir, stretch).b);
  } else {
    col = scene(p, stretch);
  }

  col = vec3(0.045, 0.024, 0.055) + col;
  col *= 1.0 - 0.6*smoothstep(0.55, 1.2, length(p*vec2(0.8, 1.0)));
  col += (h21(gl_FragCoord.xy + fract(uTime)*91.0) - 0.5) * 0.04;
  col = 1.0 - exp(-col*1.3);

  // ---- the iris: a CRT-shaped window that opens onto the desk
  float iris = smoothstep(0.84, 1.0, uProg);
  float aspect = uRes.x / uRes.y;
  vec2 box = vec2(aspect*0.5 + 0.12, 0.62) * iris * iris;
  float d = sdBox(p, box, 0.05 * (1.0 - iris) + 0.002);
  float on = step(0.0005, iris);
  float edge = smoothstep(0.012, 0.0, abs(d)) * (1.0 - iris) * on;
  float inside = smoothstep(0.004, -0.004, d) * on;
  col += vec3(0.7, 1.0, 0.85) * edge * 2.0;
  o = vec4(col * (1.0 - inside), 1.0 - inside);
}`;

const VERT = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p,0.,1.); }`;

function glyphAtlas() {
  const N = 8, S = 48, c = document.createElement('canvas'); c.width = c.height = N * S;
  const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 ${S * 0.78}px "JetBrains Mono Variable", ui-monospace, monospace`;
  const chars = 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜ0123456789Z:=*+<>¦';
  for (let i = 0; i < N * N; i++) {
    const x = (i % N) * S + S / 2, y = Math.floor(i / N) * S + S / 2;
    g.save(); g.translate(x, y); if (i % 3 === 0) g.scale(-1, 1); g.fillText(chars[i % chars.length], 0, 2); g.restore();
  }
  return c;
}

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
  const u = { res: U('uRes'), time: U('uTime'), prog: U('uProg'), travel: U('uTravel'), mouse: U('uMouse'), glyphs: U('uGlyphs') };

  const tex = gl.createTexture();
  const upload = () => {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, glyphAtlas());
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  };
  upload(); document.fonts && document.fonts.ready.then(upload);
  gl.uniform1i(u.glyphs, 0);

  let scale = Math.min(devicePixelRatio || 1, 1.5) * 0.85;
  const resize = () => { canvas.width = Math.floor(innerWidth * scale); canvas.height = Math.floor(innerHeight * scale); gl.viewport(0, 0, canvas.width, canvas.height); };
  resize(); addEventListener('resize', resize);

  // reduced motion: a still frame; progress jumps instead of flying through the tunnel
  const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const state = { prog: 0, target: 0, travel: 0, mouse: [0, 0], running: true, onProgress: null };
  addEventListener('pointermove', (e) => { state.mouse = [(e.clientX / innerWidth) * 2 - 1, -((e.clientY / innerHeight) * 2 - 1)]; });
  const t0 = performance.now();
  let last = t0, frames = 0, slow = 0;
  function frame(now) {
    if (!state.running) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (++frames < 90) { if (dt > 0.03) slow++; } else if (frames === 90 && slow > 40 && scale > 0.5) { scale = 0.5; resize(); }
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
