// The real Digital Rain shader from hermes-animated-themes (MIT), hosted two ways:
//  - createRainCanvas(canvas): standalone WebGL2 on any <canvas> (OS window)
//  - the raw source, for the 3D CRT screen render target (desk.js)
import FRAG from './rain.frag?raw';
export const RAIN_FRAG = FRAG;
export const RAIN_VERT = `#version 300 es
in vec3 position; void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }`;

// looks: [day, paper, tone]
export const LOOKS = {
  'Green rain': [0, 0, 0],
  'White room': [1, 0, 0],
  'Paper': [0, 1, 1],
};

export function createRainCanvas(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false });
  if (!gl) return null;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, RAIN_VERT));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(p); gl.useProgram(p);
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(p, 'position'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 0, 0);
  const U = (n) => gl.getUniformLocation(p, n);
  const u = { size: U('uSize'), focus: U('uFocus'), dpr: U('uDpr'), time: U('uTime'), hover: U('uHover'), over: U('uOver'), press: U('uPress'), day: U('uDay'), paper: U('uPaper'), tone: U('uTone') };
  const dpr = Math.min(devicePixelRatio || 1, 1.5);
  let look = LOOKS['Green rain'];
  let hover = [0, 0, 0], hoverTarget = 0;
  const presses = []; // {x,y,t0}
  const toLocal = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, r.height - (e.clientY - r.top)]; };
  canvas.addEventListener('pointermove', (e) => { const [x, y] = toLocal(e); hover[0] = x; hover[1] = y; hoverTarget = 1; });
  canvas.addEventListener('pointerleave', () => { hoverTarget = 0; });
  canvas.addEventListener('pointerdown', (e) => { const [x, y] = toLocal(e); presses.push({ x, y, t0: performance.now() }); if (presses.length > 4) presses.shift(); });
  let running = true;
  const t0 = performance.now();
  function frame(now) {
    if (!running) return;
    if (!canvas.isConnected) { running = false; return; }
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) { canvas.width = Math.floor(w * dpr); canvas.height = Math.floor(h * dpr); }
    gl.viewport(0, 0, canvas.width, canvas.height);
    hover[2] += (hoverTarget - hover[2]) * 0.1;
    const pr = new Float32Array(16);
    presses.forEach((q, i) => { const age = (now - q.t0) / 1000; pr.set([q.x, q.y, age, age < 1.2 ? 1 : 0], i * 4); });
    gl.uniform2f(u.size, w, h); gl.uniform2f(u.focus, -1e4, 1); gl.uniform1f(u.dpr, dpr);
    gl.uniform1f(u.time, 37 + (now - t0) / 1000); gl.uniform3f(u.hover, hover[0], hover[1], hover[2]);
    gl.uniform1f(u.over, 0); gl.uniform4fv(u.press, pr);
    gl.uniform1f(u.day, look[0]); gl.uniform1f(u.paper, look[1]); gl.uniform1f(u.tone, look[2]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return { setLook(name) { look = LOOKS[name] || look; }, stop() { running = false; } };
}
