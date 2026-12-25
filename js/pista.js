'use strict';
/* ============================================================
   MÓDULO: Pista — aeroportos da Terra (os lugares e o terreno plano ficam em planetas.js, PISTAS)
   · um único aeroporto montado, que muda para o lugar mais perto da câmera (os 12 nunca aparecem juntos);
   · tudo é moldado na CURVA do planeta: a pista tem 420 u e o chão cai quase 10 u nas pontas;
   · eixos locais: -Z = rumo da pista, +X = direita, +Y = para cima; origem no nível do solo, no meio da pista.
   ============================================================ */
const Pista = (() => {
  const { scene, ultra, coarse } = Cena, R = Config.terraR, L = 420, W = 26, V = (x, y, z) => new THREE.Vector3(x, y, z);
  const grupo = new THREE.Group(); grupo.visible = false; scene.add(grupo);
  const PATIO = { x0: 13, x1: 92, z0: -70, z1: 70 };
  // ---------- pintura do asfalto (canvas): faixas, cabeceiras, números, marcas de pneu e emendas
  function asfalto() {
    const w = coarse ? 128 : 256, h = coarse ? 2048 : 4096, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), X = m => (m / W + .5) * w, Y = m => (m / L + .5) * h, U = w / W, K = h / L;
    x.fillStyle = '#34363a'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { const v = 45 + Math.random() * 40 | 0; x.fillStyle = `rgba(${v},${v},${v + 3},.5)`; x.fillRect(Math.random() * w, Math.random() * h, 2, 1 + Math.random() * 3); }
    x.strokeStyle = 'rgba(20,20,22,.55)'; x.lineWidth = 1; for (let m = -L / 2; m < L / 2; m += 15) { x.beginPath(); x.moveTo(0, Y(m)); x.lineTo(w, Y(m)); x.stroke(); }
    for (const s of [-1, 1]) for (let i = 0; i < 46; i++) { x.fillStyle = 'rgba(12,12,14,.10)'; const px = X((Math.random() < .5 ? -1 : 1) * (.7 + Math.random() * 1.6)); x.fillRect(px, Y(s * (128 + Math.random() * 40)), 1.6 * U * .25, 26 * K * Math.random()); } // borracha dos pousos
    x.fillStyle = '#e8e8e2';
    for (const s of [-1, 1]) x.fillRect(X(s * 12.1) - .2 * U, 0, .4 * U, h);
    for (let m = -150; m < 150; m += 20) x.fillRect(X(-.25), Y(m), .5 * U, 11 * K);
    for (const s of [-1, 1]) {
      for (let k = 0; k < 8; k++) x.fillRect(X(-10.6 + k * 2.75 + (k > 3 ? .5 : 0)), Y(s > 0 ? 186 : -203), 1.5 * U, 17 * K); // teclas de piano
      for (const e of [-1, 1]) { x.fillRect(X(e * 5) - 1.2 * U, Y(s > 0 ? 118 : -138), 2.4 * U, 20 * K); for (let k = 0; k < 3; k++) x.fillRect(X(e * (4 + k * 1.7)) - .5 * U, Y(s > 0 ? 88 : -96), U, 8 * K); }
      x.save(); x.translate(X(0), Y(s * 172)); if (s < 0) x.rotate(Math.PI); x.scale(U, K); x.font = '700 13px "Arial Narrow",Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s > 0 ? '09' : '27', 0, 0); x.restore();
    }
    const t = new THREE.CanvasTexture(c); t.anisotropy = Cena.aniso || 4; return t;
  }
  // leva a geometria do plano local para a esfera (origem do grupo = centro do planeta)
  function curvar(g) { const P = g.attributes.position, v = V(); for (let i = 0; i < P.count; i++) { const y = P.getY(i); v.set(P.getX(i), R, P.getZ(i)).setLength(R + y); P.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; }
  const chao = (x0, x1, z0, z1, y, nx, nz) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, y, (z0 + z1) / 2); return curvar(g); };
  const frente = k => ({ polygonOffset: true, polygonOffsetFactor: -k, polygonOffsetUnits: -k * 2 });
  function pecas(l) { // junta muitas peças numa malha só, com cor por vértice
    const gs = l.map(([g, cor, x, y, z, ry]) => { g = g.index ? g.toNonIndexed() : g; if (ry) g.rotateY(ry); g.translate(x, y, z); curvar(g); const n = g.attributes.position.count, C = new Float32Array(n * 3), c = new THREE.Color(cor); for (let i = 0; i < n; i++) c.toArray(C, i * 3); return [g, C]; });
    const n = gs.reduce((a, [g]) => a + g.attributes.position.count, 0), P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3); let o = 0;
    for (const [g, c] of gs) { P.set(g.attributes.position.array, o); N.set(g.attributes.normal.array, o); C.set(c, o); o += c.length; g.dispose(); }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N, 3)); G.setAttribute('color', new THREE.BufferAttribute(C, 3)); return G;
  }
  // CELULAR e DESEMPENHO: a mesma pintura feita de geometria. Com imagem, celular com pouca memória perdia o canvas e a pista ficava toda preta
  function pintada(add, M) {
    add(chao(-W / 2, W / 2, -L / 2, L / 2, .1, 3, 60), M({ color: 0x43464b, ...frente(4) })); const l = [], r = (x, z, w, h, c = 0xe8e8e2) => { const g = new THREE.PlaneGeometry(w, h, 1, Math.ceil(h / 8)); g.rotateX(-Math.PI / 2); l.push([g, c, x, .12, z]); };
    for (let z = -200; z <= 200; z += 20) for (const s of [-1, 1]) r(s * 12.1, z, .5, 20); for (let z = -144; z < 150; z += 20) r(0, z, .6, 11);
    for (const s of [-1, 1]) { r(-2.4, s * 146, 1.5, 40, 0x35373b); r(2.4, s * 146, 1.5, 40, 0x35373b); for (let k = 0; k < 8; k++) r(-9.9 + k * 2.75 + (k > 3 ? .5 : 0), s * 194.5, 1.5, 17); for (const e of [-1, 1]) { r(e * 5, s * 128, 2.4, 20); for (let k = 0; k < 3; k++) r(e * (4 + k * 1.7), s * 92, 1, 8); }
      const NUM = { 0: 'abcdef', 9: 'abcdfg', 2: 'abged', 7: 'abc' }, SEG = { a: [0, -5, 4, 1.1], g: [0, 0, 4, 1.1], d: [0, 5, 4, 1.1], b: [1.6, -2.5, 1, 5], c: [1.6, 2.5, 1, 5], f: [-1.6, -2.5, 1, 5], e: [-1.6, 2.5, 1, 5] }; [...(s > 0 ? '09' : '27')].forEach((n, i) => { for (const q of NUM[n]) { const [x, z, w, h] = SEG[q]; r(s * (x + (i ? 3 : -3)), s * (172 + z), w, h); } }); }
    add(pecas(l), M({ vertexColors: true, ...frente(6) }));
  }
  let feito = false, biruta = null, luzes = null, janelas = null, atual = null;
  function montar() {
    feito = true; const M = o => { const t = new THREE.MeshLambertMaterial(o); if (ultra) Planetas.molhar(t); return t; }, add = (g, m) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; grupo.add(o); return o; };
    add(chao(PATIO.x0, 34, -190, -172, .07, 2, 2), M({ color: 0x2e3033, ...frente(2) })); add(chao(PATIO.x0, 34, 172, 190, .07, 2, 2), M({ color: 0x2e3033, ...frente(2) })); // ligações com a pista de táxi
    add(chao(34, 46, -190, 190, .07, 2, 26), M({ color: 0x2b2d30, ...frente(2) }));
    add(chao(46, PATIO.x1, PATIO.z0, PATIO.z1, .07, 4, 10), M({ color: 0x55585a, ...frente(2) }));
    if (coarse || Cena.lite) { pintada(add, M); } else add(chao(-W / 2, W / 2, -L / 2, L / 2, .1, 3, 60), M({ map: asfalto(), ...frente(4) }));
    const B = (w, h, d) => new THREE.BoxGeometry(w, h, d), Ci = (a, b, h, n) => new THREE.CylinderGeometry(a, b, h, n), l = [];
    for (const z of [-46, -14]) { // hangares: abóbada de metal, frente aberta e escura
      const ab = new THREE.CylinderGeometry(12, 12, 22, 20, 1, false, 0, Math.PI); ab.rotateZ(Math.PI / 2); ab.scale(1, .85, 1); l.push([ab, z < -20 ? 0x6c757d : 0x5f6b76, 84, 0, z]);
      l.push([B(.4, 6.6, 15), 0x15191f, 72.9, 3.3, z], [B(.5, .5, 16), 0xd9a02c, 72.8, 6.8, z]);
    }
    l.push([B(13, 7, 34), 0xa9acaa, 82, 3.5, 24], [B(15, .6, 36), 0x6d7680, 82, 7.2, 24], [B(3, 4, 6), 0xb9bdbf, 76, 9, 14]); // terminal
    l.push([Ci(2.1, 2.8, 20, 12), 0xa3a7a5, 82, 10, 52], [Ci(4.6, 3.2, 1.6, 12), 0x8d959b, 82, 20.6, 52], [Ci(4.9, 4.9, .7, 12), 0x59626b, 82, 25.2, 52], [Ci(.12, .12, 6, 5), 0xc23a2c, 82, 28, 52]); // torre de controle
    l.push([Ci(.1, .14, 6, 6), 0xe9e9e4, -22, 3, 60]); // mastro da biruta
    for (const [x, z] of [[52, 58], [52, -62]]) l.push([Ci(.15, .25, 14, 6), 0x7b8288, x, 7, z], [B(3, .8, .8), 0xe6e8ea, x, 14, z]);
    for (const [z, c] of [[8, 0xd9b22c], [36, 0xb5b5b5]]) l.push([B(5, 1.9, 2.3), c, 66, 1.3, z], [B(1.6, 1.4, 2.2), 0x2a3340, 62.9, 1.2, z]); // carros de apoio
    add(pecas(l), M({ vertexColors: true, side: THREE.DoubleSide }));
    janelas = add(pecas([[Ci(4.5, 4, 3.4, 12), 0xffffff, 82, 23.1, 52], [B(.2, 2.4, 31), 0xffffff, 75.4, 3.6, 24], [B(.2, 1.1, 31), 0xffffff, 75.4, 6, 24]]), new THREE.MeshLambertMaterial({ color: 0x35566e, emissive: 0xffd58a, emissiveIntensity: 0 }));
    { const g = new THREE.ConeGeometry(.75, 4.2, 10, 1, true); g.rotateZ(Math.PI / 2); g.translate(2.1, 0, 0); biruta = new THREE.Mesh(g, M({ color: 0xff6a1a, side: THREE.DoubleSide })); biruta.position.copy(V(-22, R, 60).setLength(R + 5.7)); grupo.add(biruta); }
    // luzes de balizamento: bordas brancas, cabeceira verde, fim vermelho, táxi azul, aproximação
    const P = [], C = [], luz = (x, z, c, y = .35) => { const v = V(x, R, z).setLength(R + y), k = new THREE.Color(c); P.push(v.x, v.y, v.z); C.push(k.r, k.g, k.b); };
    for (let z = -L / 2; z <= L / 2; z += 20) { luz(-13.6, z, 0xfff0cc); luz(13.6, z, 0xfff0cc); }
    for (let x = -12; x <= 12; x += 3) { luz(x, L / 2 + 1.5, 0x35ff7a); luz(x, -L / 2 - 1.5, 0xff3a2a); }
    for (let k = 1; k < 7; k++) for (let x = -3; x <= 3; x += 2) luz(x, L / 2 + 4 + k * 14, 0xffffff);
    for (let z = -180; z <= 180; z += 24) luz(47, z, 0x3d7bff); for (let k = 0; k < 4; k++) luz(-19 - k * 2, 120, k < 2 ? 0xffffff : 0xff3322, .7); // PAPI
    const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), gr = x.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, '#fff'); gr.addColorStop(.25, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    luzes = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.6, map: new THREE.CanvasTexture(c), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); luzes.frustumCulled = false; grupo.add(luzes);
    if (ultra) grupo.traverse(o => { o.layers.set(1); o.layers.enable(4); }); // fora do cubo de reflexo da nave, como a floresta
  }
  const m = new THREE.Matrix4(), cL = V(), dir = V(), rumo = V(), lado = V();
  function por(p) { atual = p; dir.fromArray(p.d); rumo.fromArray(p.h); lado.crossVectors(rumo, dir); m.makeBasis(lado, dir, rumo.clone().negate()); grupo.quaternion.setFromRotationMatrix(m); grupo.scale.setScalar((R + p.alt) / R); }
  return {
    L, W, PISTAS: Planetas.PISTAS, get atual() { return atual; }, grupo,
    // melhor pista para começar: de dia, com o Sol de lado
    escolher(sol) { let b = null, m = -9; for (const p of Planetas.PISTAS) { const s = p.d[0] * sol.x + p.d[1] * sol.y + p.d[2] * sol.z, k = -Math.abs(s - .72) - (s < .35 ? 2 : 0) - Math.max(0, p.h[0] * sol.x + p.h[1] * sol.y + p.h[2] * sol.z - .4) * .5; if (k > m) { m = k; b = p; } } return b; },
    // ponto da pista a "z" u do meio (negativo = perto da cabeceira de largada), direção unitária em out
    ponto(p, z, out) { return out.set(p.d[0] * R + p.h[0] * z, p.d[1] * R + p.h[1] * z, p.d[2] * R + p.h[2] * z).normalize(); },
    atualizar(t, camPos, cen, sol) {
      cL.copy(camPos).sub(cen); const d = cL.length(); if (d > R + 2600) { grupo.visible = false; return; }
      cL.multiplyScalar(1 / d); let b = null, c = .72; for (const p of Planetas.PISTAS) { const k = p.d[0] * cL.x + p.d[1] * cL.y + p.d[2] * cL.z; if (k > c) { c = k; b = p; } }
      grupo.visible = !!b; if (!b) return; if (!feito) montar(); if (b !== atual) por(b); grupo.position.copy(cen);
      const n = 1 - Utils.clamp((dir.dot(sol) + .05) / .25, 0, 1); luzes.material.opacity = .35 + .65 * n; luzes.material.size = 1.2 + 1.6 * n; janelas.material.emissiveIntensity = .9 * n;
      biruta.rotation.set(0, .6 + Math.sin(t * .37) * .5, -.12 + Math.sin(t * 5) * .05);
    },
  };
})();
