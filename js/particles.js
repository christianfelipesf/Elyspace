'use strict';
/* ============================================================
   MÓDULO: Faíscas — partículas de anel/boost (não é clima)
   ============================================================ */
const Faiscas = (() => {
  const { scene } = Cena;
  const NP = 300, pp = new Float32Array(NP * 3), pc = new Float32Array(NP * 3),
    pb = new Float32Array(NP * 3), pv = new Float32Array(NP * 3), pl = new Float32Array(NP);
  for (let i = 0; i < NP; i++) pp[i * 3 + 1] = -1e4;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pp, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('color', new THREE.BufferAttribute(pc, 3).setUsage(THREE.DynamicDrawUsage));
  const cv = document.createElement('canvas'); cv.width = cv.height = 32;
  const cx = cv.getContext('2d'), gr = cx.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.4, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  cx.fillStyle = gr; cx.fillRect(0, 0, 32, 32);
  const pts = new THREE.Points(g, new THREE.PointsMaterial({
    size: 2.4, map: new THREE.CanvasTexture(cv), vertexColors: true, transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  pts.frustumCulled = false; scene.add(pts);
  let pi = 0, ate = 0;
  const tc = new THREE.Color();
  function faisca(x, y, z, vx, vy, vz, c, life) {
    const i = pi++ % NP, k = i * 3;
    pp[k] = x; pp[k + 1] = y; pp[k + 2] = z;
    pv[k] = vx; pv[k + 1] = vy; pv[k + 2] = vz;
    pb[k] = c.r; pb[k + 1] = c.g; pb[k + 2] = c.b; pl[i] = life; if (life > ate) ate = life;
  }
  function estouro(p, n, hue, sp0 = 15) {
    tc.setHSL(hue, 1, .6);
    for (let i = 0; i < n; i++) {
      const u = Math.random() * 2 - 1, a = Math.random() * 6.283, s = Math.sqrt(1 - u * u), sp = sp0 + Math.random() * sp0 * 1.6;
      faisca(p.x, p.y, p.z, s * Math.cos(a) * sp, u * sp, s * Math.sin(a) * sp, tc, 1.3 + Math.random());
    }
  }
  // BOLA DE FOGO (a nave explodiu): clarão, chamas que sobem e fumaça escura. c: o mundo, que anda; ela vai junto
  const bolas = [], soCor = { blending: THREE.CustomBlending, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }; let texB = null;
  function bola(p, c) {
    texB = texB || pts.material.map;
    for (let i = 0; i < 22; i++) {
      const fumo = i > 13, m = new THREE.Sprite(new THREE.SpriteMaterial({ map: texB, color: fumo ? 0x15110f : i < 2 ? 0xfff2d0 : i & 1 ? 0xff8a2a : 0xff5a18, transparent: true, opacity: 0, depthWrite: false, fog: false, ...soCor, blendSrc: THREE.SrcAlphaFactor, blendDst: fumo ? THREE.OneMinusSrcAlphaFactor : THREE.OneFactor }));
      m.renderOrder = fumo ? 5 : 6; scene.add(m); const v = new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize().multiplyScalar(i < 2 ? 0 : 5 + Math.random() * 11);
      const cima = c ? p.clone().sub(c.mesh.position).normalize() : null; if (cima) v.addScaledVector(cima, i < 2 ? 0 : fumo ? 12 : 6);
      bolas.push({ m, c, o: p.clone().sub(c ? c.mesh.position : p), p0: p.clone(), v, t: -(fumo ? .25 : 0) - (i < 2 ? 0 : Math.random() * .12), T: i < 2 ? .35 : fumo ? 2.4 + Math.random() : .8 + Math.random() * .6, r: i < 2 ? 18 : fumo ? 13 : 6 + Math.random() * 7, k: fumo ? .6 : i < 2 ? .8 : .5 });
    }
  }
  function queimar(dt) {
    for (let i = bolas.length - 1; i >= 0; i--) { const b = bolas[i], q = (b.t += dt) / b.T; if (q >= 1) { scene.remove(b.m); b.m.material.dispose(); bolas.splice(i, 1); continue; } if (q < 0) continue;
      b.o.addScaledVector(b.v, dt * (1 - .6 * q)); b.m.position.copy(b.c ? b.c.mesh.position : b.p0).add(b.o); b.m.scale.setScalar(b.r * (.35 + 1.3 * Math.sqrt(q))); b.m.material.opacity = b.k * Math.min(1, q * 12) * (1 - q); }
  }
  function atualizar(dt) {
    if (bolas.length) queimar(dt);
    if (ate <= 0) return; ate -= dt;
    const cp = Cena.cam.position;
    for (let i = 0; i < NP; i++) {
      if (pl[i] <= 0) continue;
      const k = i * 3;
      pl[i] -= dt;
      if (pl[i] <= 0) { pp[k + 1] = -1e4; pc[k] = pc[k + 1] = pc[k + 2] = 0; continue; }
      pv[k + 1] -= 14 * dt;
      const d = 1 - 1.2 * dt;
      pv[k] *= d; pv[k + 1] *= d; pv[k + 2] *= d;
      pp[k] += pv[k] * dt; pp[k + 1] += pv[k + 1] * dt; pp[k + 2] += pv[k + 2] * dt;
      const dx = pp[k] - cp.x, dy = pp[k + 1] - cp.y, dz = pp[k + 2] - cp.z, d2 = dx * dx + dy * dy + dz * dz;
      const f = Math.min(1, pl[i]) * (d2 < 400 ? Math.sqrt(d2) / 20 : 1); // some perto da câmera
      pc[k] = pb[k] * f; pc[k + 1] = pb[k + 1] * f; pc[k + 2] = pb[k + 2] * f;
    }
    g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true;
  }
  return { faisca, estouro, bola, atualizar, cor: tc };
})();
