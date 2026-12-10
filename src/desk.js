// Act 2: "The Desk". Loads the Blender-built room (public/models/desk.glb),
// wires interactions by node name, and runs the real Digital Rain shader on the CRT.
//   pick_<id>   ancestor Empty → clicking opens that project (pick___boot = monitor)
//   tex_<name>  mesh whose material is replaced at runtime (screen, posters, pad…)
//   anim_<name> animated nodes (meter bars, handheld crank)
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
// imported as a URL so the build fingerprints it (Pages can't set cache headers)
import deskUrl from './assets/desk.glb?url';
const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RAIN_FRAG, RAIN_VERT } from './rain.js';
import { byId } from './projects.js';
import { createAmbient } from './ambient.js';
import { sound } from './sound.js';

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const LABELS = { __boot: 'Boot DCMJ OS' };

// ---------- canvas textures for the posters & props
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; return t;
}
const MATRIX = 'Cinzel, "Times New Roman", serif';
const DISPLAY = '"Tilt Warp", system-ui, sans-serif', ACCENT = 'Bungee, "Tilt Warp", sans-serif', MONO = '"JetBrains Mono Variable", monospace';
const TEX = {
  poster_rain: () => canvasTex(512, 732, (g, W, H) => {
    g.fillStyle = '#010a04'; g.fillRect(0, 0, W, H);
    g.font = `600 22px ${MONO}`;
    for (let x = 6; x < W; x += 20) { const len = 6 + Math.random() * 20, off = Math.random() * H; for (let k = 0; k < len; k++) { g.fillStyle = `rgba(60,230,120,${(k / len) * 0.55})`; g.fillText(String.fromCharCode(0xff66 + Math.floor(Math.random() * 40)), x, off + k * 24 - H * 0.3); } g.fillStyle = 'rgba(220,255,230,.8)'; g.fillText(String.fromCharCode(0xff66 + Math.floor(Math.random() * 40)), x, off + len * 24 - H * 0.3); }
    const v = g.createLinearGradient(0, H * 0.45, 0, H); v.addColorStop(0, 'rgba(1,10,4,0)'); v.addColorStop(0.45, 'rgba(1,10,4,.92)'); g.fillStyle = v; g.fillRect(0, H * 0.45, W, H * 0.55);
    // Matrix-style title: Roman capitals, cut into horizontal scanlines, green glow
    const title = (txt, y, size, track) => {
      const c = document.createElement('canvas'); c.width = W; c.height = size * 1.4; const q = c.getContext('2d');
      q.font = `700 ${size}px ${MATRIX}`; q.textAlign = 'center'; q.textBaseline = 'middle';
      if ('letterSpacing' in q) q.letterSpacing = track + 'px';
      const gr = q.createLinearGradient(0, 0, 0, c.height); gr.addColorStop(0, '#d9ffe4'); gr.addColorStop(0.5, '#6dff9a'); gr.addColorStop(1, '#1d9e4c');
      q.fillStyle = gr; q.fillText(txt, W / 2, c.height / 2);
      q.globalCompositeOperation = 'destination-out';
      for (let yy = 0; yy < c.height; yy += 7) q.fillRect(0, yy + 5, W, 2);
      g.save(); g.shadowColor = 'rgba(80,255,140,.75)'; g.shadowBlur = 18; g.drawImage(c, 0, y - c.height / 2); g.restore();
    };
    title('DIGITAL', H - 190, 88, 6); title('RAIN', H - 100, 96, 18);
    g.fillStyle = 'rgba(120,255,170,.7)'; g.font = `500 15px ${MONO}`; g.textAlign = 'center'; g.fillText('WAKE UP. THE CHAT IS RAINING.', W / 2, H - 34); g.textAlign = 'left';
  }),
  poster_atlas: () => canvasTex(512, 692, (g, W, H) => {
    g.fillStyle = '#ff9f6e'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#1a0f0c'; g.font = `400 140px ${ACCENT}`; g.fillText('ATLAS', 20, 160);
    g.font = `400 330px ${ACCENT}`; g.fillText('1', 250, H - 60);
    g.font = `500 20px ${MONO}`; g.fillText('LIFE CONSOLE // HP · XP · FOCUS', 24, H - 22);
    const bars = [['HP', 0.8], ['XP', 0.55], ['FOCUS', 0.35]];
    bars.forEach(([l, v], i) => { const y = 230 + i * 70; g.font = `500 18px ${MONO}`; g.fillText(l, 24, y - 6); g.lineWidth = 5; g.strokeRect(24, y, 230, 28); g.fillRect(24, y, 230 * v, 28); });
  }),
  poster_veyra: () => canvasTex(512, 512, (g, W, H) => {
    g.fillStyle = '#16112a'; g.fillRect(0, 0, W, H);
    ['#d97757', '#7dd3fc', '#b69cff'].forEach((c, i) => { g.globalAlpha = 0.85; g.fillStyle = c; g.beginPath(); g.arc(150 + i * 105, 200, 115, 0, 7); g.fill(); });
    g.globalAlpha = 1; g.fillStyle = '#fff'; g.font = `400 120px ${DISPLAY}`; g.fillText('Veyra', 40, H - 70);
    g.font = `500 19px ${MONO}`; g.fillText('three models. one timeline.', 44, H - 30);
  }),
  sticky: () => canvasTex(256, 256, (g) => {
    g.fillStyle = '#ffe27a'; g.fillRect(0, 0, 256, 256); g.fillStyle = 'rgba(0,0,0,.06)'; g.fillRect(0, 0, 256, 34);
    g.fillStyle = '#2b2108'; g.font = `400 40px ${DISPLAY}`; g.fillText('/goal', 22, 92); g.font = `30px ${DISPLAY}`; g.fillText('LCP < 2.5s', 22, 150); g.fillText('or stop @30', 22, 200);
  }),
  pad: () => canvasTex(512, 372, (g) => {
    g.fillStyle = '#f4f1e8'; g.fillRect(0, 0, 512, 372); g.strokeStyle = 'rgba(80,120,200,.22)'; g.lineWidth = 1;
    for (let x = 0; x < 512; x += 18) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 372); g.stroke(); } for (let y = 0; y < 372; y += 18) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
    g.strokeStyle = '#1b2a4a'; g.lineWidth = 4; g.strokeRect(90, 90, 300, 200); g.beginPath(); g.moveTo(90, 190); g.lineTo(240, 190); g.lineTo(240, 290); g.stroke();
    g.beginPath(); g.arc(300, 190, 30, Math.PI, 1.5 * Math.PI); g.stroke();
    g.strokeStyle = '#d33'; g.lineWidth = 2; g.beginPath(); g.moveTo(90, 62); g.lineTo(390, 62); g.stroke(); g.fillStyle = '#d33'; g.font = `18px ${MONO}`; g.fillText("14' 6\"", 212, 54);
    g.fillStyle = '#1b2a4a'; g.font = `400 22px ${DISPLAY}`; g.fillText('KITCHEN', 120, 150);
  }),
  phone: () => canvasTex(160, 340, (g) => {
    g.fillStyle = '#0b0b12'; g.fillRect(0, 0, 160, 340);
    g.fillStyle = '#fff'; g.font = `400 18px ${DISPLAY}`; g.fillText('Drafts', 14, 34);
    for (let i = 0; i < 4; i++) { g.fillStyle = i === 0 ? '#1d9bf0' : '#22222e'; g.fillRect(12, 52 + i * 68, 136, 58); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(22, 64 + i * 68, 90, 6); g.fillRect(22, 78 + i * 68, 110, 6); g.fillRect(22, 92 + i * 68, 70, 6); }
  }),
  hh_screen: () => canvasTex(200, 120, (g) => {
    g.fillStyle = '#b1af9f'; g.fillRect(0, 0, 200, 120); g.fillStyle = '#322f28'; g.font = `400 20px ${DISPLAY}`; g.fillText('servers: 3 up', 14, 40);
    for (let i = 0; i < 3; i++) { g.fillRect(14, 58 + i * 18, 10, 10); g.fillRect(32, 60 + i * 18, 120 - i * 30, 6); }
  }),
  window: () => canvasTex(512, 512, (g) => {
    const grd = g.createLinearGradient(0, 0, 0, 512); grd.addColorStop(0, '#0a0c24'); grd.addColorStop(0.7, '#2c1440'); grd.addColorStop(1, '#4a1b44'); g.fillStyle = grd; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 80; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.6})`; g.fillRect(Math.random() * 512, Math.random() * 250, 1.5, 1.5); }
    g.fillStyle = 'rgba(255,240,220,.95)'; g.beginPath(); g.arc(380, 92, 22, 0, 7); g.fill();
    for (let i = 0; i < 30; i++) { const w = 18 + Math.random() * 52, h = 90 + Math.random() * 280, x = Math.random() * 512; g.fillStyle = '#0a0814'; g.fillRect(x, 512 - h, w, h); for (let k = 0; k < 40; k++) if (Math.random() < 0.3) { g.fillStyle = Math.random() < 0.15 ? '#fb55b1' : Math.random() < 0.5 ? '#ffd38a' : '#5de8f6'; g.fillRect(x + 3 + Math.random() * (w - 6), 512 - h + 6 + Math.random() * (h - 10), 3, 3); } }
  }),
};
const TEX_FOR = { tex_poster_rain: 'poster_rain', tex_poster_atlas: 'poster_atlas', tex_poster_veyra: 'poster_veyra', tex_sticky: 'sticky', tex_pad: 'pad', tex_phone: 'phone', tex_hh_screen: 'hh_screen', tex_window: 'window' };
// emissive strength for real-time glowing parts (Blender values are far too hot on the web)
const GLOW = { xb_btn_: 0.1, xb_guide: 0.35, anim_bar_: 0.55, meter_led: 0.9, kb_led_: 1.0, shelf_led: 2.0, stitch_: 1.1, neon_tube: 1.9, lamp_bulb: 2.5, lamp_liner: 0.9 };
const EMISSIVE_TEX = new Set(['tex_phone', 'tex_window']);

export function createDesk(canvas, { onPick, onBoot, tip, onProgress }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const BG = new THREE.Color('#0d0710');
  scene.background = BG;
  scene.fog = new THREE.Fog(BG, 3.4, 8);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.22;

  const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.01, 30);
  const HOME = { pos: new THREE.Vector3(0.05, 1.5, 2.2), look: new THREE.Vector3(0, 1.2, -0.2) };
  const SCREEN = { pos: new THREE.Vector3(0, 1.082, 0.31), look: new THREE.Vector3(0, 1.082, -0.6) };
  camera.position.copy(SCREEN.pos);
  const look = SCREEN.look.clone();

  // ---------- rain shader → render target for the CRT
  const RT_W = 640, RT_H = 480;
  const rt = new THREE.WebGLRenderTarget(RT_W, RT_H, { type: THREE.HalfFloatType });
  const rainMat = new THREE.RawShaderMaterial({
    vertexShader: RAIN_VERT.replace('#version 300 es', '').trim(), fragmentShader: RAIN_FRAG.replace('#version 300 es', '').trim(), glslVersion: THREE.GLSL3,
    uniforms: {
      uSize: { value: new THREE.Vector2(RT_W, RT_H) }, uFocus: { value: new THREE.Vector2(-1e4, 1) }, uDpr: { value: 1 }, uTime: { value: 37 },
      uHover: { value: new THREE.Vector3(0, 0, 0) }, uOver: { value: 0 }, uPress: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
      uDay: { value: 0 }, uPaper: { value: 0 }, uTone: { value: 0 },
    },
    depthTest: false, depthWrite: false,
  });
  const rtScene = new THREE.Scene(); const rtCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  rtScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), rainMat));

  const ov = document.createElement('canvas'); ov.width = RT_W; ov.height = RT_H; const og = ov.getContext('2d');
  const ovTex = new THREE.CanvasTexture(ov);
  function drawOverlay(blink, hovered) {
    og.clearRect(0, 0, RT_W, RT_H);
    og.fillStyle = 'rgba(0,0,0,.6)'; og.fillRect(140, 190, 360, 100);
    og.strokeStyle = hovered ? '#5de8f6' : 'rgba(175,248,77,.8)'; og.lineWidth = 2; og.strokeRect(140, 190, 360, 100);
    og.fillStyle = '#eafff1'; og.font = `400 34px ${ACCENT}`; og.textAlign = 'center'; og.fillText('DCMJ OS 26', 320, 238);
    og.font = `500 17px ${MONO}`; og.fillStyle = hovered ? '#5de8f6' : '#aff84d'; og.fillText((blink ? '> ' : '  ') + 'click to boot', 320, 272);
    ovTex.needsUpdate = true;
  }
  drawOverlay(true, false);
  const screenMat = new THREE.ShaderMaterial({
    uniforms: { tRain: { value: rt.texture }, tOv: { value: ovTex }, uTime: { value: 0 }, uGlow: { value: 1.7 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform sampler2D tRain; uniform sampler2D tOv; uniform float uTime; uniform float uGlow; varying vec2 vUv;
      vec2 barrel(vec2 uv){ vec2 c=uv*2.-1.; c*=1.+dot(c,c)*0.05; return c*.5+.5; }
      void main(){ vec2 uv=barrel(vec2(vUv.x, 1.0 - vUv.y)); if(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.){ gl_FragColor=vec4(0.,0.,0.,1.); return; }
        vec3 c=texture2D(tRain,uv).rgb; vec4 o=texture2D(tOv,vec2(uv.x,uv.y)); c=mix(c,o.rgb,o.a);
        c*=0.84+0.16*sin(uv.y*480.0*3.14159);
        float v=1.0-smoothstep(0.3,0.78,length(uv-.5)); c*=mix(0.6,1.,v); c=pow(c,vec3(0.85)); c+=vec3(0.012,0.03,0.02);
        gl_FragColor=vec4(c*uGlow,1.); }`,
    toneMapped: false,
  });

  // ---------- lights
  scene.add(new THREE.HemisphereLight('#8a6aaa', '#1a0e16', 0.9));
  const moon = new THREE.DirectionalLight('#7a8cff', 0.55); moon.position.set(-3, 3, 1); scene.add(moon);
  const wash = new THREE.SpotLight('#b05aa0', 2.4, 5, 0.9, 1, 1.2); wash.position.set(0.6, 2.7, 1.4); wash.target.position.set(0.2, 1.5, -0.6); scene.add(wash, wash.target);
  const rim = new THREE.PointLight('#fb55b1', 1.2, 3); rim.position.set(1.5, 1.7, 0.3); scene.add(rim);
  const neonLight = new THREE.PointLight('#fb55b1', 0.9, 1.6, 2); scene.add(neonLight);
  const screenLight = new THREE.PointLight('#5dffa0', 0.4, 1.4, 2.0); screenLight.position.set(0, 1.03, 0.7); scene.add(screenLight);
  const spot = new THREE.SpotLight('#ffbf7a', 0.9, 3.4, 0.85, 0.8, 1.6);
  spot.castShadow = true; spot.shadow.mapSize.set(2048, 2048); spot.shadow.bias = -0.0004; spot.shadow.radius = 5;
  scene.add(spot, spot.target);

  // ---------- post
  // MSAA on the composer target: without it the post chain drops antialiasing and thin lit edges shimmer
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: 4 }));
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.35, 0.45, 1.0));
  composer.addPass(new OutputPass());

  const fx = createAmbient(scene);
  // ---------- load the room
  const interactive = []; const anim = { bars: [], clock: {}, d20: null, led: null };
  let screen = null;
  const fontsReady = Promise.all(['700 80px Cinzel', '400 40px "Tilt Warp"', '400 40px Bungee', '500 16px "JetBrains Mono Variable"'].map((f) => document.fonts.load(f))).catch(() => {});
  const ready = Promise.all([new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(deskUrl, (e) => onProgress && e.total && onProgress(Math.min(1, e.loaded / e.total))), fontsReady]).then(([gltf]) => {
    const root = gltf.scene; scene.add(root);
    root.traverse((o) => {
      if (o.isMesh && o.name.startsWith('bake_')) {
        // baked in Blender/Cycles: render unlit with the lightmap as colour
        const map = o.material.map; if (map) { map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; }
        o.material = new THREE.MeshBasicMaterial({ map, toneMapped: false });
        o.castShadow = false; o.receiveShadow = false;
      } else if (o.isMesh) {
        o.castShadow = true; o.receiveShadow = false;
        const m = o.material, e = GLOW[Object.keys(GLOW).find((k) => o.name.startsWith(k))];
        if (m && e !== undefined && m.emissive) { o.material = m.clone(); o.material.emissiveIntensity = e; }
      }
      if (o.name.startsWith('pick_')) { const id = o.name.slice(5); o.userData.pick = { id, label: LABELS[id] || byId[id]?.title || id }; interactive.push(o); }
      if (o.name === 'tex_screen') { o.material = screenMat; o.castShadow = false; screen = o; }
      else if (TEX_FOR[o.name]) {
        const t = TEX[TEX_FOR[o.name]]();
        o.material = new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, ...(EMISSIVE_TEX.has(o.name) ? { emissive: '#ffffff', emissiveMap: t, emissiveIntensity: o.name === 'tex_window' ? 0.9 : 0.55 } : { emissive: '#ffffff', emissiveMap: t, emissiveIntensity: o.name === 'tex_pad' ? 0.0 : 0.12, ...(o.name === 'tex_pad' ? { color: '#c9c4b8', roughness: 1 } : {}) }) });
      }
      if (o.name.startsWith('anim_bar_')) anim.bars.push(o);
      if (o.name.startsWith('anim_clock_')) anim.clock[o.name.slice(-1)] = o;
      if (o.name === 'd20') anim.d20 = o;
      if (o.name === 'crt_led') anim.led = o;
    });
    // lamp spot at the bulb; neon light at the sign
    const bulb = root.getObjectByName('lamp_bulb');
    if (bulb) { bulb.getWorldPosition(spot.position); spot.target.position.set(-0.2, 0.78, 0.15); }
    root.updateMatrixWorld(true);
    fx.build(root, bulb);
    const neon = root.getObjectByName('neon'); if (neon) { neon.getWorldPosition(neonLight.position); neonLight.position.z += 0.15; }
    root.updateMatrixWorld(true);
    if (import.meta.env.DEV) { window.__scene = scene; window.__screen = screen; window.__THREE = THREE; }
  });

  // ---------- interaction
  const ray = new THREE.Raycaster(); const mouse = new THREE.Vector2(9, 9); const par = new THREE.Vector2();
  let hovered = null, mode = 'intro';
  canvas.addEventListener('pointermove', (e) => {
    mouse.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); par.copy(mouse);
    tip.style.left = e.clientX + 'px'; tip.style.top = e.clientY + 'px';
  });
  canvas.addEventListener('pointerleave', () => mouse.set(9, 9));
  canvas.addEventListener('click', () => { if (mode !== 'desk' || !hovered) return; const id = hovered.userData.pick.id; if (id === '__boot') onBoot(); else onPick(id); });
  const pickRoot = (o) => { while (o && !o.userData.pick) o = o.parent; return o; };
  function setHover(root) {
    if (hovered === root) return;
    if (hovered && hovered.userData.pick.id !== '__boot') hovered.userData.__target = 1;
    hovered = root;
    if (root) sound.tick();
    if (root) { if (root.userData.pick.id !== '__boot') root.userData.__target = 1.08; tip.textContent = root.userData.pick.label; tip.classList.add('on'); canvas.style.cursor = 'pointer'; }
    else { tip.classList.remove('on'); canvas.style.cursor = 'default'; }
  }

  let tween = null;
  const flyTo = (target, dur) => new Promise((res) => { if (REDUCE) dur = 1; tween = { from: camera.position.clone(), fromLook: look.clone(), to: target.pos, toLook: target.look, t0: performance.now(), dur, res }; });

  const T0 = performance.now(); let lastT = T0, raf = 0, alive = true, blinkTick = -1;
  function frame() {
    if (!alive) return;
    raf = requestAnimationFrame(frame);
    const now = performance.now(), dt = Math.min(0.05, (now - lastT) / 1000), t = (now - T0) / 1000; lastT = now;
    // rain screensaver
    const H = rainMat.uniforms.uHover.value; rainMat.uniforms.uTime.value = 37 + t;
    H.z += ((hovered && hovered.userData.pick.id === '__boot' ? 1 : 0) - H.z) * 0.08;
    for (const v of rainMat.uniforms.uPress.value) if (v.w > 0.5) { v.z += dt; if (v.z > 1.2) v.w = 0; }
    renderer.setRenderTarget(rt); renderer.render(rtScene, rtCam); renderer.setRenderTarget(null);
    screenMat.uniforms.uTime.value = t;
    if (Math.floor(t * 2) !== blinkTick) { blinkTick = Math.floor(t * 2); drawOverlay(blinkTick % 2 === 0, hovered && hovered.userData.pick.id === '__boot'); }
    // props
    anim.bars.forEach((b, i) => { const s = 0.3 + 0.65 * (0.5 + 0.5 * Math.sin(t * (0.4 + i * 0.23) + i)); b.scale.x = s; b.position.x = -0.07 * (1 - s); });
    { const d = new Date(), s = d.getSeconds() + d.getMilliseconds() / 1000, m = d.getMinutes() + s / 60, h = (d.getHours() % 12) + m / 60;
      if (anim.clock.s) anim.clock.s.rotation.z = -(s / 60) * Math.PI * 2;
      if (anim.clock.m) anim.clock.m.rotation.z = -(m / 60) * Math.PI * 2;
      if (anim.clock.h) anim.clock.h.rotation.z = -(h / 12) * Math.PI * 2; }
    fx.update(t, dt);
    if (anim.d20) anim.d20.rotation.z += dt * (hovered && hovered.userData.pick.id === 'dnd' ? 3 : 0.12);
    if (anim.led) anim.led.material.emissiveIntensity = 1.6 + 0.6 * Math.sin(t * 3);
    neonLight.intensity = 0.8 + 0.08 * Math.sin(t * 50) * (Math.sin(t * 0.7) > 0.95 ? 3 : 0.3);
    for (const o of interactive) { const tg = o.userData.__target || 1; const s = o.scale.x + (tg - o.scale.x) * 0.18; o.scale.setScalar(s); }
    // camera
    if (tween) {
      const k = Math.min(1, (now - tween.t0) / tween.dur), e = ease(k);
      camera.position.lerpVectors(tween.from, tween.to, e); look.lerpVectors(tween.fromLook, tween.toLook, e);
      if (k >= 1) { const r = tween.res; tween = null; r(); }
    } else if (mode === 'desk' && !REDUCE) {
      const tx = HOME.pos.x + par.x * 0.22 + Math.sin(t * 0.21) * 0.025, ty = HOME.pos.y + par.y * 0.09 + Math.sin(t * 0.17) * 0.012;
      camera.position.x += (tx - camera.position.x) * 0.04; camera.position.y += (ty - camera.position.y) * 0.04;
    }
    camera.lookAt(look);
    if (mode === 'desk' && !tween && interactive.length) {
      ray.setFromCamera(mouse, camera);
      const hit = ray.intersectObjects(interactive, true)[0];
      setHover(hit ? pickRoot(hit.object) : null);
      if (hit && hit.object === screen && hit.uv) H.set(hit.uv.x * RT_W, (1 - hit.uv.y) * RT_H, H.z);
    } else setHover(null);
    composer.render();
  }
  frame();
  if (import.meta.env.DEV) {
    window.__cam = camera;
    window.__dbg = () => ({ mode, hovered: hovered && hovered.name, mouse: mouse.toArray(), n: interactive.length, tween: !!tween });
  }

  function ripple() { const v = rainMat.uniforms.uPress.value.find((q) => q.w < 0.5) || rainMat.uniforms.uPress.value[0]; const h = rainMat.uniforms.uHover.value; v.set(h.x || RT_W / 2, h.y || RT_H / 2, 0, 1); }
  addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight, false); composer.setSize(innerWidth, innerHeight); });

  return {
    ready,
    async arrive() { mode = 'flying'; camera.position.copy(SCREEN.pos); look.copy(SCREEN.look); await flyTo(HOME, 2600); mode = 'desk'; },
    async zoomToScreen() { mode = 'flying'; ripple(); await flyTo(SCREEN, 1400); mode = 'os'; },
    async backToDesk() { mode = 'flying'; await flyTo(HOME, 1500); mode = 'desk'; },
    // a jump supersedes any flight in progress (its promise is dropped on purpose)
    jumpToScreen() { tween = null; camera.position.copy(SCREEN.pos); look.copy(SCREEN.look); mode = 'os'; },
    picks() { return interactive.map((o) => o.userData.pick).sort((a, b) => (a.id === '__boot' ? -1 : b.id === '__boot' ? 1 : 0)); },
    pause() { alive = false; cancelAnimationFrame(raf); },
    resume() { if (!alive) { alive = true; lastT = performance.now(); frame(); } },
  };
}
