// Small signs of life in the room: steam off the mug, dust drifting in the
// lamp's beam, and a faint volumetric cone under the shade.
import * as THREE from 'three';

function softDot() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.4, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); return t;
}

export function createAmbient(scene) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dot = softDot();
  let steam = [], dust = null, cone = null, mugTop = new THREE.Vector3();

  function build(root, bulb) {
    // ---- steam
    const coffee = root.getObjectByName('mug_coffee') || root.getObjectByName('mug');
    if (coffee) {
      coffee.getWorldPosition(mugTop); mugTop.y += 0.003;
      const mat = new THREE.SpriteMaterial({ map: dot, color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
      for (let i = 0; i < 34; i++) {
        const s = new THREE.Sprite(mat.clone()); s.userData.phase = Math.random(); s.userData.seed = Math.random() * 10;
        // spawn point anywhere on the coffee surface (r = 3.4 cm), uniform over the disc
        const r = 0.03 * Math.sqrt(Math.random()), th = Math.random() * Math.PI * 2;
        s.userData.ox = Math.cos(th) * r; s.userData.oz = Math.sin(th) * r;
        scene.add(s); steam.push(s);
      }
    }
    // ---- dust motes + light cone under the lamp
    if (bulb) {
      const top = new THREE.Vector3(); bulb.getWorldPosition(top);
      const floor = new THREE.Vector3(-0.2, 0.78, 0.15);
      const axis = floor.clone().sub(top); const len = axis.length(); axis.normalize();
      const N = 120, pos = new Float32Array(N * 3), seeds = new Float32Array(N);
      for (let i = 0; i < N; i++) { seeds[i] = Math.random(); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('seed', new THREE.BufferAttribute(seeds, 1));
      const m = new THREE.PointsMaterial({ map: dot, color: '#ffd9a8', size: 0.0035, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
      dust = new THREE.Points(g, m); dust.userData = { top, axis, len, N }; dust.frustumCulled = false; scene.add(dust);

      const cg = new THREE.ConeGeometry(0.36, len, 48, 1, true); cg.translate(0, -len / 2, 0);
      const cm = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        uniforms: { uLen: { value: len }, uTime: { value: 0 } },
        vertexShader: `varying float vY; varying vec3 vN; varying vec3 vV; void main(){ vY = position.y; vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
        fragmentShader: `uniform float uLen; uniform float uTime; varying float vY; varying vec3 vN; varying vec3 vV;
          void main(){ float along = clamp(-vY/uLen, 0., 1.); float edge = pow(abs(dot(vN, vV)), 1.6);
            float a = (1.0 - along) * edge * 0.085 * (0.92 + 0.08*sin(uTime*1.3));
            gl_FragColor = vec4(vec3(1.0, 0.78, 0.5) * a, a); }`,
      });
      cone = new THREE.Mesh(cg, cm); cone.position.copy(top);
      cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), axis);
      scene.add(cone);
    }
  }

  function update(t, dt) {
    if (reduce) return;
    for (const s of steam) {
      const k = (t * 0.14 + s.userData.phase) % 1;
      const sw = Math.sin(t * 1.1 + s.userData.seed + k * 4) * 0.014 * k;
      const pull = 1 - 0.55 * k;   // wisps drift inward and merge as they rise
      s.position.set(mugTop.x + s.userData.ox * pull + sw, mugTop.y + k * 0.18, mugTop.z + s.userData.oz * pull + Math.cos(t * 0.9 + s.userData.seed) * 0.006 * k);
      const sc = 0.022 + k * 0.07; s.scale.set(sc, sc * 1.4, 1);
      s.material.opacity = Math.sin(Math.min(1, k * 1.6) * Math.PI * 0.5) * (1 - k) * 0.075;
    }
    if (dust) {
      const { top, axis, len, N } = dust.userData; const p = dust.geometry.attributes.position.array; const sd = dust.geometry.attributes.seed.array;
      const side = new THREE.Vector3(1, 0, 0).cross(axis).normalize(), up = axis.clone().cross(side).normalize();
      for (let i = 0; i < N; i++) {
        const s = sd[i]; const along = ((s * 7.13 + t * 0.012 * (0.5 + s)) % 1);
        const r = 0.33 * along * Math.sqrt((s * 13.7) % 1); const a = s * 40 + t * 0.07 * (s - 0.5);
        const v = top.clone().addScaledVector(axis, along * len).addScaledVector(side, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r + Math.sin(t * 0.5 + s * 9) * 0.01);
        p[i * 3] = v.x; p[i * 3 + 1] = v.y; p[i * 3 + 2] = v.z;
      }
      dust.geometry.attributes.position.needsUpdate = true;
      dust.material.opacity = 0.28 + 0.07 * Math.sin(t * 0.8);
    }
    if (cone) cone.material.uniforms.uTime.value = t;
  }
  return { build, update };
}
