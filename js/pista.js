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
  // leva a geometria do plano local para a curva da esfera (origem do grupo = meio da pista, no chão)
  function curvar(g, liso) { const P = g.attributes.position, v = V(); for (let i = 0; i < P.count; i++) { const y = P.getY(i); v.set(P.getX(i), R, P.getZ(i)).setLength(R + y); P.setXYZ(i, v.x, v.y - R, v.z); } if (!liso) g.computeVertexNormals(); return g; } // liso: guarda as normais da peça redonda (sem elas o cilindro fica todo facetado)
  const chao = (x0, x1, z0, z1, y, nx, nz) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, y, (z0 + z1) / 2); return curvar(g); };
  const frente = k => ({ polygonOffset: true, polygonOffsetFactor: -k, polygonOffsetUnits: -k * 2 });
  function pecas(l) { // junta muitas peças numa malha só, com cor por vértice
    const gs = l.map(([g, cor, x, y, z, ry, liso, som]) => { g = g.index ? g.toNonIndexed() : g; if (ry) g.rotateY(ry); g.translate(x, y, z); const n = g.attributes.position.count, C = new Float32Array(n * 3), c = new THREE.Color(cor); for (let i = 0; i < n; i++) { c.toArray(C, i * 3); if (som) { const k = som(g.attributes.position.getY(i)); C[i * 3] *= k; C[i * 3 + 1] *= k; C[i * 3 + 2] *= k; } } curvar(g, liso); return [g, C]; }); // som: escurece por altura (encontro com o chão, embaixo da cabine)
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
  // de noite o Sol está embaixo do chão, mas a luz dele ainda batia de lado nas paredes: agora ela some quando ele se põe ali
  const uDia = { value: 1 }, noite = m => { const antes = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { antes.call(m, s, r); s.uniforms.uDia = uDia; Object.assign(s.uniforms, SombraU.u); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uDia;' + SombraU.GLSL).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse*=uDia;{vec4 so=sombraSol((vec4(-vViewPosition,0.)*viewMatrix).xyz,normalize((vec4(normal,0.)*viewMatrix).xyz));reflectedLight.directDiffuse*=vec3(mix(.08,1.,so.a))+so.rgb*.5;}'); if (ultra) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n#ifdef USE_COLOR\nif(vColor.r>.08&&vColor.b>vColor.r*1.12&&vColor.b<vColor.r*1.8)gl_FragColor.a=.82;\n#endif'); /* cinza-azulado = chapa de metal (traco.js) */ }; m.customProgramCacheKey = () => 'pista' + ultra; return m; };
  // torre de controle: fuste que abre em cima, nervuras, galeria com guarda-corpo, cabine de vidro inclinado, telhado e antenas
  function torre(l, jan, B, Ci) {
    const X = 82, Z = 52, n = coarse ? 20 : 40, lat = (p, cor, som) => { const g = new THREE.LatheGeometry(p.map(q => new THREE.Vector2(q[0], q[1])), n); l.push([g, cor, X, 0, Z, 0, 1, som]); }, BR = 0xdcdedb, CZ = 0x6b757d, ES = 0x2f363d, sv = Utils.suave, volta = (q, fn) => { for (let i = 0; i < q; i++) fn(i / q * Math.PI * 2); };
    l.push([B(10, 3.4, 9), 0xc4c8c7, X, 1.7, Z, 0, 0, y => .72 + .28 * sv(0, 1.6, y)], [B(10.5, .35, 9.5), CZ, X, 3.5, Z], [B(.2, 2.3, 1.5), ES, X - 5.05, 1.15, Z], [B(1.6, .16, 2.4), CZ, X - 5.6, 2.6, Z]); // casa da base, porta e marquise
    lat([[2.75, 3.4], [2.45, 6], [2.25, 10], [2.2, 14], [2.35, 17], [2.9, 19], [3.9, 20.4], [4.7, 21], [4.7, 21.35]], BR, y => (.8 + .2 * sv(3.4, 6, y)) * (1 - .34 * sv(16.5, 20.6, y)));
    volta(6, w => l.push([B(.34, 15.5, .3), 0xb7bcbd, X + Math.sin(w) * 2.36, 11.2, Z + Math.cos(w) * 2.36, 0, 0, y => 1 - .3 * sv(16, 19, y)])); for (const y of [7.6, 12, 16.4]) lat([[2.3, y - .12], [2.52, y - .12], [2.52, y + .12], [2.3, y + .12]], CZ); // nervuras e cintas
    lat([[3.2, 21.35], [5.5, 21.35], [5.5, 21.6], [3.2, 21.6]], CZ); volta(coarse ? 12 : 24, w => l.push([B(.07, 1, .07), ES, X + Math.sin(w) * 5.35, 22.1, Z + Math.cos(w) * 5.35])); for (const y of [22.1, 22.6]) lat([[5.31, y - .04], [5.4, y - .04], [5.4, y + .04], [5.31, y + .04], [5.31, y - .04]], ES); // galeria e guarda-corpo
    lat([[3.6, 21.6], [3.62, 22.5], [3.5, 22.5]], BR, y => .8); lat([[4.3, 25.05], [5.15, 25.05], [5.2, 25.4], [4.6, 25.75], [1.4, 26.1], [0, 26.1]], CZ, y => .75 + .25 * sv(25, 25.4, y)); // peitoril e telhado
    const q = 12, inc = .235; volta(q, w => { const g = B(.13, 2.7, .16); g.rotateX(inc); g.translate(0, 0, 3.98); g.rotateY(w + Math.PI / q); l.push([g, ES, X, 23.78, Z]); }); // montantes do vidro
    jan.push([new THREE.CylinderGeometry(4.22, 3.56, 2.6, q, 1, true), 0xffffff, X, 23.78, Z]); for (let i = 0; i < 5; i++) jan.push([B(.12, 1.3, .55), 0xffffff, X - 2.36 - (i > 3 ? .1 : 0), 6 + i * 2.5, Z]); volta(8, w => jan.push([B(.5, .1, .22), 0xffffff, X + Math.sin(w) * 5.52, 21.47, Z + Math.cos(w) * 5.52, 0])); // vidro, janelas da escada e luzes da galeria
    l.push([Ci(.5, .7, .7, 12), ES, X, 26.4, Z], [Ci(.09, .13, 6, 6), 0xd8d8d4, X + 1.7, 29, Z + .8], [Ci(.1, .1, 1.1, 6), 0xc23a2c, X + 1.7, 31.4, Z + .8], [Ci(.1, .1, 1.1, 6), 0xc23a2c, X + 1.7, 28.4, Z + .8], [Ci(.05, .05, 3.4, 5), ES, X - 1.9, 27.7, Z - 1], [Ci(.05, .05, 2.6, 5), ES, X - 1.2, 27.3, Z + 1.9], [new THREE.SphereGeometry(.75, 14, 10), 0xe6e8e8, X - 1.5, 26.7, Z + .3, 0, 1]);
  }
  const ilum = []; let feito = false, radar = null, biruta = null, luzes = null, janelas = null, atual = null;
  function montar() {
    feito = true; const M = o => { const t = new THREE.MeshLambertMaterial(o); if (ultra) Planetas.molhar(t); t.emissive.set(o.vertexColors ? 0x2c261d : 0x544835); t.emissiveIntensity = 0; ilum.push(t); noite(t); return o.vertexColors && !o.map && o.side ? Reflexo.rico(t, 'geral') : t; }, add = (g, m) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; grupo.add(o); return o; };
    add(chao(PATIO.x0, 34, -190, -172, .07, 2, 2), M({ color: 0x2e3033, ...frente(2) })); add(chao(PATIO.x0, 34, 172, 190, .07, 2, 2), M({ color: 0x2e3033, ...frente(2) })); // ligações com a pista de táxi
    add(chao(34, 46, -190, 190, .07, 2, 26), M({ color: 0x2b2d30, ...frente(2) }));
    add(chao(46, PATIO.x1, PATIO.z0, PATIO.z1, .07, 4, 10), M({ color: 0x55585a, ...frente(2) }));
    add(chao(46, 176, -186, PATIO.z0, .07, 8, 8), M({ color: 0x5b5e60, ...frente(2) })); add(chao(46, 176, PATIO.z1, 178, .07, 8, 8), M({ color: 0x5b5e60, ...frente(2) })); add(chao(186, 252, -176, -76, .07, 5, 6), M({ color: 0x37393c, ...frente(2) })); // pátio dos grandes, pátio dos hangares e estacionamento
    { const l = [], r = (x, z, w, h, c) => { const g = new THREE.PlaneGeometry(w, h, 1, Math.ceil(h / 10)); g.rotateX(-Math.PI / 2); l.push([g, c, x, .1, z]); }; for (const z of [-158, -112, -73]) { r(112, z, 80, .35, 0xe0b43a); r(167, z, .4, 9, 0xd8d8d2); } r(72, -128, .35, 92, 0xe0b43a); for (let z = -170; z < -80; z += 5.2) for (const x of [198, 221, 240]) r(x, z, 9.5, .2, 0xcfd2d4); r(262, -126, 20, 8, 0x37393c); r(330, -126, 118, 9, 0x37393c); for (let x = 192; x < 386; x += 8) r(x, -126, 3.6, .22, 0xe0b43a); add(pecas(l), M({ vertexColors: true, ...frente(3) })); } // faixas de estacionar, vagas e a avenida que sai para a cidade
    if (coarse || Cena.lite) { pintada(add, M); } else add(chao(-W / 2, W / 2, -L / 2, L / 2, .1, 3, 60), M({ map: asfalto(), ...frente(4) }));
    const B = (w, h, d) => new THREE.BoxGeometry(w, h, d), Ci = (a, b, h, n) => new THREE.CylinderGeometry(a, b, h, n), l = [];
    for (const z of [-46, -14]) { // hangares: abóbada de metal, frente aberta e escura
      const ab = new THREE.CylinderGeometry(12, 12, 22, 20, 1, false, 0, Math.PI); ab.rotateZ(Math.PI / 2); ab.scale(1, .85, 1); l.push([ab, z < -20 ? 0x6c757d : 0x5f6b76, 84, 0, z]);
      l.push([B(.4, 6.6, 15), 0x15191f, 72.9, 3.3, z], [B(.5, .5, 16), 0xd9a02c, 72.8, 6.8, z]);
    }
    l.push([B(13, 7, 34), 0xa9acaa, 82, 3.5, 24], [B(15, .6, 36), 0x6d7680, 82, 7.2, 24], [B(3, 4, 6), 0xb9bdbf, 76, 9, 14]); // terminal
    const jan = [[B(.2, 2.4, 31), 0xffffff, 75.4, 3.6, 24], [B(.2, 1.1, 31), 0xffffff, 75.4, 6, 24]]; torre(l, jan, B, Ci);
    l.push([Ci(.1, .14, 6, 6), 0xe9e9e4, -22, 3, 60]); // mastro da biruta
    for (const [x, z] of [[62, 66], [62, -67], [108, -72], [108, 74]]) l.push([Ci(.15, .25, 14, 6), 0x7b8288, x, 7, z], [B(3, .8, .8), 0xe6e8ea, x, 14, z]);
    for (const [z, c] of [[8, 0xd9b22c], [36, 0xb5b5b5]]) l.push([B(5, 1.9, 2.3), c, 66, 1.3, z], [B(1.6, 1.4, 2.2), 0x2a3340, 62.9, 1.2, z]); // carros de apoio
    // terminal de passageiros: corpo comprido, cobertura em balanço, três portões com ponte de embarque
    l.push([B(15, 11, 104), 0xd4d8da, 181, 5.5, -126], [B(24, .8, 110), 0x5e6a75, 178, 11.6, -126], [B(8, 3, 60), 0xc4cacd, 183, 13.4, -126], [B(5, .4, 60), 0x5e6a75, 191, 4.2, -126]); jan.push([B(.2, 4.2, 100), 0xffffff, 173.4, 7.4, -126], [B(.2, 2.6, 98), 0xffffff, 188.6, 7.6, -126], [B(.2, 2.2, 54), 0xffffff, 178.9, 13.4, -126]);
    for (const [z, y] of [[-158, 3.6], [-112, 5.4], [-73.5, 3.6]]) l.push([B(16, 2.6, 2.6), 0xb4bcc2, 166, y, z + 6], [B(3.4, 3.2, 3.4), 0x59656f, 158, y, z + 6], [Ci(.5, .5, y, 8), 0x59656f, 160, y / 2, z + 6]);
    for (const [x, z, a, h, d, c] of [[156, 100, 40, 15, 34, 0x8a97a3], [156, 146, 40, 15, 42, 0x6f7f8d], [112, 162, 30, 11, 26, 0x9aa3a8]]) { const ab = new THREE.CylinderGeometry(d / 2, d / 2, a, 18, 1, false, 0, Math.PI); ab.rotateZ(Math.PI / 2); ab.scale(1, h * .5 / (d / 2), 1); l.push([ab, c, x, h * .5, z], [B(a, h * .5, d), c, x, h * .25, z], [B(.4, h * .74, d * .8), 0x15191f, x - a / 2 - .05, h * .37, z], [B(.6, .7, d * .84), 0xd9a02c, x - a / 2 - .1, h * .76, z]); } // hangares grandes
    for (const [x, z] of [[80, 128], [80, 138], [80, 148]]) l.push([Ci(3.4, 3.4, 6, 14), 0xe4e6e6, x + 8, 3, z + 24], [Ci(.4, 3.4, 1, 14), 0xb9bfc3, x + 8, 6.5, z + 24]); // tanques de combustível
    { let s = 7; const rd = () => (s = s * 16807 % 2147483647) / 2147483647, CC = [0xe9eaea, 0x24282c, 0x9b1f1a, 0x2a4f8f, 0x8e969c, 0xd8b13a]; for (let z = -167.4; z < -80; z += 5.2) for (const x of [198, 221, 240]) if (rd() < (coarse ? .35 : .6)) { const c = CC[rd() * 6 | 0]; if (coarse || Cena.lite) l.push([B(4.4, .9, 1.9), c, x, .75, z], [B(2.3, .7, 1.7), 0x20262c, x - .2, 1.5, z]); else { const cab = Ci(1.02, 1.5, .62, 4); cab.rotateY(Math.PI / 4); cab.scale(1.12, 1, .82); l.push([B(4.5, .55, 1.86), c, x, .72, z], [B(4.1, .16, 1.76), c, x, 1.05, z], [cab, 0x101820, x - .25, 1.42, z], [B(1.6, .06, 1.18), c, x - .25, 1.75, z], [B(.06, .2, 1.5), 0x9aa0a4, x + 2.26, .6, z]); for (const a of [-1.35, 1.4]) for (const b of [-.86, .86]) l.push([Ci(.36, .36, .24, 14).rotateX(Math.PI / 2), 0x17191b, x + a, .38, z + b], [Ci(.2, .2, .27, 10).rotateX(Math.PI / 2), 0xaeb3b6, x + a, .38, z + b]); } } } // carros no estacionamento
    for (const [x, z, c] of [[128, -140, 0xd9b22c], [131, -97, 0xe8e8e4], [122, -86, 0x2f6fb0], [136, -170, 0xd9b22c]]) l.push([B(5.5, 2, 2.4), c, x, 1.4, z], [B(1.7, 1.5, 2.3), 0x2a3340, x - 3.4, 1.2, z], [B(9, .5, 1.6), 0x6a7178, x + 9, .7, z]);
    if (!coarse && !Cena.lite) { // miudezas que dão escala: nervuras e trilhos nos hangares, aparelhos no teto, colunas do vidro, cones e carrinhos de bagagem
      for (const [x, a, h, d, z] of [[156, 40, 15, 34, 100], [156, 40, 15, 42, 146], [112, 30, 11, 26, 162]]) for (let k = 0; k <= 5; k++) { const g = new THREE.TorusGeometry(d / 2 + .12, .16, 5, 18, Math.PI); g.rotateY(Math.PI / 2); g.scale(1, h * .5 / (d / 2), 1); l.push([g, 0x59646e, x - a / 2 + .3 + k * (a - .6) / 5, h * .5, z]); for (const s of [-1, 1]) l.push([B(.32, h * .5, .32), 0x59646e, x - a / 2 + .3 + k * (a - .6) / 5, h * .25, z + s * (d / 2 + .05)]); }
      for (const z of [-46, -14]) for (let k = 0; k <= 4; k++) { const g = new THREE.TorusGeometry(12.1, .13, 5, 18, Math.PI); g.rotateY(Math.PI / 2); g.scale(1, .85, 1); l.push([g, 0x4c565f, 73.3 + k * 5.35, 0, z]); }
      for (let z = -172; z < -80; z += 11) l.push([B(3.4, 1.5, 4), 0xb9bec0, 188, 12.7, z], [Ci(1.1, 1.1, .3, 14), 0x3a4046, 188, 13.55, z]); for (let z = -176; z <= -76; z += 5) l.push([B(.3, 5, .22), 0xe2e5e6, 173.25, 7.3, z]); // ar-condicionado no telhado e colunas do vidro
      for (let k = 0; k < 9; k++) l.push([B(1.5, .9, 1), k & 1 ? 0x7d8890 : 0x9a5b2c, 140 + k * 1.9, .8, -92.5], [Ci(.22, .22, .16, 8).rotateX(Math.PI / 2), 0x1c1e20, 140 + k * 1.9, .25, -92]); for (const [x, z] of [[118, -120], [118, -104], [124, -148], [124, -134], [60, 60], [60, 72]]) l.push([new THREE.ConeGeometry(.28, .8, 10), 0xe8641c, x, .5, z], [B(.6, .06, .6), 0x1c1e20, x, .13, z]); }
    add(pecas(l), M({ vertexColors: true, side: THREE.DoubleSide }));
    janelas = add(pecas(jan), noite(new THREE.MeshLambertMaterial({ color: 0x35566e, emissive: 0xffd58a, emissiveIntensity: 0 })));
    if (ultra) { const m = janelas.material, a = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { a.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a=.7;'); }; m.customProgramCacheKey = () => 'pistaVidro'; } // marca o vidro para traco.js
    { const g = pecas([[B(3.6, .75, .22), 0xe6e8e8, 0, .55, .3], [B(.24, .5, .3), 0x2f363d, 0, .1, 0]]); radar = new THREE.Mesh(g, M({ vertexColors: true })); radar.position.copy(V(82, R, 52).setLength(R + 26.75)); radar.position.y -= R; grupo.add(radar); } // o radar do telhado gira
    { const g = new THREE.ConeGeometry(.75, 4.2, 10, 1, true); g.rotateZ(Math.PI / 2); g.translate(2.1, 0, 0); biruta = new THREE.Mesh(g, M({ color: 0xff6a1a, side: THREE.DoubleSide })); biruta.position.copy(V(-22, R, 60).setLength(R + 5.7)); biruta.position.y -= R; grupo.add(biruta); }
    // luzes de balizamento: bordas brancas, cabeceira verde, fim vermelho, táxi azul, aproximação
    const P = [], C = [], LZ = Cena.op.bloom ? 1.7 : 1 /* luz de verdade passa de 1: é o que o brilho procura */, luz = (x, z, c, y = .35) => { const v = V(x, R, z).setLength(R + y), k = new THREE.Color(c); P.push(v.x, v.y - R, v.z); C.push(k.r * LZ, k.g * LZ, k.b * LZ); };
    for (let z = -L / 2; z <= L / 2; z += 20) { luz(-13.6, z, 0xfff0cc); luz(13.6, z, 0xfff0cc); }
    for (let x = -12; x <= 12; x += 3) { luz(x, L / 2 + 1.5, 0x35ff7a); luz(x, -L / 2 - 1.5, 0xff3a2a); }
    for (let k = 1; k < 7; k++) for (let x = -3; x <= 3; x += 2) luz(x, L / 2 + 4 + k * 14, 0xffffff);
    for (let z = -180; z <= 180; z += 24) luz(47, z, 0x3d7bff); for (let k = 0; k < 4; k++) luz(-19 - k * 2, 120, k < 2 ? 0xffffff : 0xff3322, .7); // PAPI
    const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), gr = x.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, '#fff'); gr.addColorStop(.25, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
    luz(83.7, 52.8, 0xff3a2a, 32.1); luz(80.1, 51, 0xff3a2a, 29.5); // luzes de obstáculo no alto da torre
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    luzes = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.6, map: new THREE.CanvasTexture(c), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); luzes.frustumCulled = false; grupo.add(luzes);
    grupo.traverse(o => { if (ultra) o.layers.set(1); if (SombraU.on) { o.layers.enable(4); o.layers.enable(5); } }); // fora do cubo de reflexo da nave, como a floresta
  }
  const m = new THREE.Matrix4(), cL = V(), dir = V(), rumo = V(), lado = V();
  let solE = '', melhorE = null; // a mesma luz dá a mesma pista
  const noChao = V(); function por(p) { atual = p; dir.fromArray(p.d); rumo.fromArray(p.h); lado.crossVectors(rumo, dir); m.makeBasis(lado, dir, rumo.clone().negate()); grupo.quaternion.setFromRotationMatrix(m); noChao.copy(dir).multiplyScalar(R + p.alt); }
  return {
    L, W, PISTAS: Planetas.PISTAS, get atual() { return atual; }, grupo,
    // melhor pista para começar: de dia, com o Sol de lado
    escolher(sol) { const cs = sol.x + ',' + sol.y + ',' + sol.z; if (cs === solE) return melhorE; let b = null, m = -9; for (const p of Planetas.praias(sol)) { const s = p.d[0] * sol.x + p.d[1] * sol.y + p.d[2] * sol.z, k = -Math.abs(s - .72) - (s < .35 ? 2 : 0) - Math.max(0, p.h[0] * sol.x + p.h[1] * sol.y + p.h[2] * sol.z - .4) * .5; if (k > m) { m = k; b = p; } } solE = cs; return melhorE = b; },
    // ponto da pista a "z" u do meio (negativo = perto da cabeceira de largada), direção unitária em out
    ponto(p, z, out) { return out.set(p.d[0] * R + p.h[0] * z, p.d[1] * R + p.h[1] * z, p.d[2] * R + p.h[2] * z).normalize(); },
    atualizar(t, camPos, cen, sol) {
      cL.copy(camPos).sub(cen); const d = cL.length(); if (d > R + 2600) { grupo.visible = false; return; }
      cL.multiplyScalar(1 / d); let b = null, c = 1 - .5 * (9000 / R) ** 2; for (const p of Planetas.PISTAS) { const k = p.d[0] * cL.x + p.d[1] * cL.y + p.d[2] * cL.z; if (k > c) { c = k; b = p; } }
      grupo.visible = !!b; if (!b) return; if (!feito) montar(); if (b !== atual) por(b); grupo.position.copy(cen).add(noChao);
      const n = 1 - Utils.clamp((dir.dot(sol) + .05) / .25, 0, 1); luzes.material.opacity = .35 + .65 * n; luzes.material.size = 1.2 + 1.6 * n; janelas.material.emissiveIntensity = .9 * n; for (const q of ilum) q.emissiveIntensity = .62 * n; /* refletores do pátio */ uDia.value = Utils.suave(-.05, .07, dir.dot(sol)); radar.rotation.y = t * 1.4 % 6.2832;
      biruta.rotation.set(0, .6 + Math.sin(t * .37) * .5, -.12 + Math.sin(t * 5) * .05);
    },
  };
})();
