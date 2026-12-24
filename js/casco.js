'use strict';
/* ============================================================
   MÓDULO: Casco — sujeira da nave e conserto na doca da ABSOCORP.
   SUJEIRA: voar baixo no ar junta poeira da cor do mundo, e a reentrada deixa fuligem; rajada, redemoinho e tornado de poeira sujam rápido. Quanto mais sujo, mais rápido suja.
   Chuva e mergulho tiram só uma parte (nunca abaixo de 70% do pior ponto); limpeza completa, só na doca. É só visual: não muda o voo.
   CONSERTO: cinco torres da doca passam lasers no casco, com faíscas no ponto de solda, até a nave ficar limpa; depois seguem mais devagar.
   ============================================================ */
const Casco = (() => {
  const V = () => new THREE.Vector3(), { clamp } = Utils, e = { s: 0, pico: 0, avisou: false }, cor = new THREE.Color(0x5a4836), alvoC = new THREE.Color(), TERRA = new THREE.Color(0x5a4836), CINZA = new THREE.Color(0x6e6a66);
  const TIPO = { deserto: 1.7, rocha: 1.4, lava: 1.8, gelo: .5, gas: .5, oceano: .5 };
  const por = () => { e.pico = Math.max(e.pico, e.s); Heroi.sujar(e.s, cor); };
  function sujar(dt, st) {
    if (!(dt > 0)) return; const s0 = e.s, P = st.P;
    if (st.mar || st.chuva > .15) { const f = e.pico * .7; if (e.s > f) e.s = Math.max(f, e.s - dt * (st.mar ? .02 : .009 * st.chuva)); }
    else if (P && !P.vazio && !P.sol && !st.hiper) {
      const ar = P.rho0 > 0, baixo = Math.exp(-Math.max(0, st.alt) / (ar ? 700 : 50)); let r = (ar ? .15 : 0) * Math.min(1, st.rho * 2) + 1.4 * baixo;
      r *= clamp(st.speed / 90, .1, 1.7) * (TIPO[P.tipo] || 1) / 850; if (r > 1e-6) { if (P.nome === 'Terra') alvoC.copy(TERRA); else if (ar && P.refl) alvoC.copy(P.refl).lerp(TERRA, .35).multiplyScalar(.8); else alvoC.copy(CINZA); cor.lerp(alvoC, Math.min(1, dt * .02)); }
      if (st.po > .02) { r += st.po * .0045; alvoC.setRGB(st.poC[0], st.poC[1], st.poC[2]).multiplyScalar(.72); cor.lerp(alvoC, Math.min(1, dt * .15 * Math.min(2, st.po))); } /* poeira no vento, com a cor dela */ r += st.calor * .006; e.s = Math.min(1, e.s + r * dt * (.7 + 1.3 * e.s));
    }
    if (e.s > .8 && !e.avisou) { e.avisou = true; Boosts.mostrar('casco muito sujo · a ABSOCORP limpa na doca'); }
    if (e.s !== s0) por();
  }
  // ---------- LASERS: tudo em coordenadas da doca (perto da origem dela não falta precisão)
  const dk = Absocorp.doca, N = Absocorp.torres.length, feixes = [], gF = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true).rotateX(Math.PI / 2).translate(0, 0, .5);
  const mat = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, fog: false }), mNuc = mat(0xffc9a0, .95), mHalo = mat(0xff3a12, .4); // sem soma de luz: sobre o piso branco um feixe aditivo sumiria
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; { const x = cv.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.18, '#ffe2b0'); g.addColorStop(.42, 'rgba(255,120,40,.55)'); g.addColorStop(1, 'rgba(255,60,10,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }
  const tx = new THREE.CanvasTexture(cv);
  for (const t of Absocorp.torres) { const n = new THREE.Mesh(gF, mNuc), h = new THREE.Mesh(gF, mHalo), b = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false, fog: false })); for (const o of [n, h, b]) { o.visible = false; o.renderOrder = 7; o.frustumCulled = false; dk.add(o); } feixes.push({ t, n, h, b, a: null, z: null, u: 0, T: 1, on: false, esp: Math.random() * .8, dir: V(), mira: V() }); }
  const NF = 90, fp = new Float32Array(NF * 3).fill(-1e4), fv = new Float32Array(NF * 3), fl = new Float32Array(NF), gP = new THREE.BufferGeometry(); gP.setAttribute('position', new THREE.BufferAttribute(fp, 3).setUsage(THREE.DynamicDrawUsage));
  const fa = new THREE.Points(gP, new THREE.PointsMaterial({ size: .22, map: tx, color: 0xffb070, transparent: true, depthWrite: false, fog: false })); fa.frustumCulled = false; fa.visible = false; fa.renderOrder = 8; dk.add(fa); let iF = 0;
  let pts = null, vivo = false; const p1 = V(), n1 = V(), p2 = V(), inv = new THREE.Matrix4(), m3 = new THREE.Matrix3(), m4 = new THREE.Matrix4(), O = V();
  function amostrar() { pts = []; Heroi.grupo.traverse(o => { if (!o.isMesh || !Heroi.pintadas.includes(o.material)) return; const g = o.geometry; g.computeBoundingSphere(); if (g.boundingSphere.radius < .35) return; const p = g.attributes.position, n = g.attributes.normal, k = Math.max(1, Math.ceil(p.count / 70)); for (let i = 0; i < p.count; i += k) pts.push([o, V().fromBufferAttribute(p, i), V().fromBufferAttribute(n, i)]); }); }
  const naDoca = (q, out) => out.copy(q[1]).applyMatrix4(q[0].matrixWorld).applyMatrix4(inv);
  // ponto do casco virado para a torre; com "perto", continua a solda ao lado do ponto anterior
  function escolher(f, perto) { let m = null, mk = 1e9; for (let i = 0; i < 14; i++) { const q = pts[Math.random() * pts.length | 0]; if (perto && q[0] !== perto[0]) continue; naDoca(q, p1); n1.copy(q[2]).applyMatrix3(m3.getNormalMatrix(q[0].matrixWorld)).transformDirection(inv); p2.copy(f.t.position).sub(p1).normalize(); if (n1.dot(p2) < .3) continue; const k = perto ? p1.distanceTo(naDoca(perto, p2)) : Math.random(); if (perto && (k > 1.4 || k < .1)) continue; if (k < mk) { mk = k; m = q; } } return m; }
  function apagar() { if (!vivo) return; vivo = false; for (const f of feixes) { f.on = f.n.visible = f.h.visible = f.b.visible = false; f.esp = Math.random() * .6; } fl.fill(0); fp.fill(-1e4); gP.attributes.position.needsUpdate = true; fa.visible = false; }
  function consertar(dt, t) {
    if (!pts) amostrar(); if (!pts.length) return; vivo = true; fa.visible = true; Heroi.grupo.updateMatrixWorld(true); inv.copy(dk.matrixWorld).invert();
    if (e.s > 0) { e.s = Math.max(0, e.s - dt * .11); if (e.s < .02) e.s = 0; e.pico = e.s; if (!e.s) e.avisou = false; Heroi.sujar(e.s, cor); }
    for (const f of feixes) {
      if (!f.on) { f.esp -= dt; if (f.esp <= 0 && (f.a = escolher(f))) { f.z = escolher(f, f.a) || f.a; f.on = true; f.u = 0; f.T = .7 + Math.random() * 1.1; f.voltas = 1 + (Math.random() * 3 | 0); } }
      if (f.on) {
        f.u += dt / f.T; naDoca(f.a, p1).lerp(naDoca(f.z, p2), Math.min(1, f.u)); p1.x += Math.sin(t * 31 + f.T * 9) * .015; p1.y += Math.sin(t * 23) * .01; f.mira.copy(p1);
        if (f.u >= 1) { const q = f.voltas-- > 0 && escolher(f, f.z); if (q) { f.a = f.z; f.z = q; f.u = 0; } else { f.on = false; f.esp = (e.s > 0 ? .15 : .5) + Math.random() * (e.s > 0 ? .5 : 1.6); } }
        for (let k = Math.random() < dt * 26 ? 2 : 0; k--;) { const i = iF++ % NF, j = i * 3; fp[j] = p1.x; fp[j + 1] = p1.y; fp[j + 2] = p1.z; p2.copy(f.t.position).sub(p1).normalize(); for (let c = 0; c < 3; c++) fv[j + c] = p2.getComponent(c) * 1.6 + (Math.random() - .5) * 4; fl[i] = .3 + Math.random() * .45; }
      }
      if (f.mira.lengthSq()) { f.dir.lerp(p2.copy(f.mira).sub(f.t.position).normalize(), Math.min(1, 14 * dt)).normalize(); f.t.quaternion.setFromRotationMatrix(m4.lookAt(f.dir, O, p2.set(0, 1, 0))); } // a torre acompanha o ponto
      const v = f.on; f.n.visible = f.h.visible = f.b.visible = v; if (!v) continue;
      p2.copy(f.dir).multiplyScalar(1.5).add(f.t.position); const L = p2.distanceTo(f.mira), tr = .85 + .15 * Math.sin(t * 57 + f.T * 20);
      for (const [o, r] of [[f.n, .022], [f.h, .07]]) { o.position.copy(p2); o.quaternion.setFromRotationMatrix(m4.lookAt(f.mira, p2, n1.set(0, 1, 0))); o.scale.set(r * tr, r * tr, L); }
      f.b.position.copy(f.mira); f.b.scale.setScalar(.75 * tr + Math.random() * .25);
    }
    for (let i = 0; i < NF; i++) if (fl[i] > 0) { const j = i * 3; fl[i] -= dt; for (let c = 0; c < 3; c++) { fv[j + c] *= 1 - 1.5 * dt; fp[j + c] += fv[j + c] * dt; } if (fl[i] <= 0) fp[j + 1] = -1e4; }
    gP.attributes.position.needsUpdate = true;
  }
  return { sujar, consertar, apagar, get sujeira() { return e.s; }, por(k) { e.s = clamp(k, 0, 1); por(); }, guardar: () => [+e.s.toFixed(3), +e.pico.toFixed(3), cor.getHex()], carregar(a) { if (!Array.isArray(a)) return; e.s = clamp(+a[0] || 0, 0, 1); e.pico = Math.max(e.s, clamp(+a[1] || 0, 0, 1)); cor.setHex(a[2] >>> 0 & 0xffffff); e.avisou = e.s > .8; por(); } };
})();
