'use strict';
/* ============================================================
   MÓDULO: Povo — quem vive por aí. Ninguém existe por causa do jogador: cada nave tem trabalho, rota e hora; ninguém machuca a nave.
   FORMAS: seis cascos — humanos (viatura, cargueiro, corredor) e de outros povos (disco, foice, agulha) — com luzes próprias que acendem à noite.
   ONDE: cada mundo tem a sua gente. Na Terra só naves da Terra (um visitante de fora é raro); na Lua e em Marte passa um ou outro; longe do Sol
   há mais; em outra estrela quase todos são de lá. O trânsito pesado fica na RODOVIA: um anel de balizas e quatro faixas acima de alguns mundos.
   VIDAS: cada mundo tem portos, e cargueiros e ônibus vão de um a outro, descem, esperam e voltam. A posição é função do relógio: elas
   seguem viagem com ou sem alguém olhando, e só as próximas são desenhadas. CORRIDA: um circuito de balizas num lugar fixo do mundo.
   BRIGA: duas naves disputam um ponto fixo até uma fugir soltando fumaça. PATRULHA: persegue o contrabandista que cruza o céu, prende e leva;
   só vem até o jogador se ele bater ou destruir um mundo.
   VISITA: quem passa a missão chega voando e para ao lado da nave na base (visitar); o rosto é desenhado aqui (retrato).
   Cada casco é um desenho por quadro.
   ============================================================ */
const Povo = (() => {
  const { scene, coarse } = Cena, V = () => new THREE.Vector3(), { clamp } = Utils, r = Math.random, rr = (a, b) => a + r() * (b - a);
  const NN = 5, ND = coarse ? 14 : 48, NP = 18, NT = coarse ? 10 : 24, NF = coarse ? 10 : 26, g = new THREE.Group(); g.visible = false; scene.add(g);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e1 = V(), a = V(), b = V(), c = V(), O = V(), eu = V(), u = V(), f = V(), l = V(), cen = V(), off = V(), cor = new THREE.Color();
  let T = null, S = null, corpo = null, t = 0, alerta = 0, calma = 0, avisou = false, n0 = 0;
  const NAVES = [], CORES = { policia: 0xffffff, fora: 0xb8372a, civil: [0xe0c36a, 0x8fb7c9, 0xc9886a, 0x9dbb8a, 0xd8d8d2, 0xa08cc0] };
  // peças: [geometria, cor, brilho próprio]
  const pc = (G, k, lz) => [G.index ? G.toNonIndexed() : G, k, lz ? 2.6 : 1], cx = (w, h, d, x, y, z, k, lz) => pc(new THREE.BoxGeometry(w, h, d).translate(x, y, z), k, lz), cone = (R, h, n, x, y, z, k, tras, lz) => pc(new THREE.ConeGeometry(R, h, n).rotateX(tras ? Math.PI / 2 : -Math.PI / 2).translate(x, y, z), k, lz), bola = (sx, sy, sz, x, y, z, k, lz) => pc(new THREE.SphereGeometry(1, 12, 8).scale(sx, sy, sz).translate(x, y, z), k, lz);
  const dois = fn => [fn(1), fn(-1)], roda = (n, fn) => Array.from({ length: n }, (_, i) => fn(i / n * Math.PI * 2)), W = 0xffffff, ESC = 0x2a323c, VID = 0x142430;
  const FORMAS = {
    viatura: () => [cone(1.1, 4.5, 6, 0, 0, -4.4, W), cx(2.1, 1.3, 5, 0, 0, .3, W), cx(1.3, .7, 1.8, 0, .85, -1.2, VID), cx(2.2, .35, 5.1, 0, 0, .3, 0x2456c8), ...dois(i => cx(3.4, .25, 2.4, i * 2.6, -.1, 1.2, W)), ...dois(i => cx(.4, 1.1, 3.8, i * 4.3, 0, .8, ESC)), cx(1.5, .8, .3, 0, 0, 2.95, 0x7fc4ff, 1)],
    cargueiro: () => [cx(2.6, 2.4, 3.2, 0, .4, -6.4, W), cx(2.2, .7, .3, 0, 1, -8.05, 0xffe2a8, 1), cx(1, 1, 11, 0, .4, 0, ESC), ...[-3, 0, 3].flatMap((z, i) => dois(l => cx(2, 2, 2.6, l * 1.6, .4, z, [0xc46a3a, 0x4f7f9c, 0xb8a04c][i]))), cx(5.4, 2.8, 2, 0, .4, 5.8, W), ...dois(i => cx(1.4, 1.4, .3, i * 1.5, .4, 6.95, 0xffb066, 1))],
    corredor: () => [cone(.75, 7, 5, 0, 0, -2.6, W), cx(.9, .5, 3, 0, .1, 2, W), cx(.6, .4, 1.4, 0, .5, .2, VID), ...dois(i => cone(.62, 5.4, 6, i * 2.3, -.1, 1.2, W)), ...dois(i => cx(1.7, .16, .9, i * 1.3, 0, 2.2, ESC)), ...dois(i => cx(.7, .7, .3, i * 2.3, -.1, 4, 0x66f0ff, 1)), ...dois(i => cx(.14, .1, 3.6, i * .72, .28, 1, 0xff4fa0, 1))],
    onibus: () => [cone(1.2, 2.4, 8, 0, 0, -6.2, W), pc(new THREE.CylinderGeometry(1.2, 1.2, 9, 8).rotateX(Math.PI / 2).translate(0, 0, -.5), W), cx(2.44, .32, 7, 0, .35, -.8, 0xffe9b0, 1), cx(2.5, .22, 9, 0, -.25, -.5, 0x2f6fae), ...dois(i => cx(4.2, .2, 2.4, i * 3, -.5, 1.6, 0xd2d6da)), cx(.22, 2.2, 1.8, 0, 1.9, 3.2, 0x2f6fae), ...dois(i => cone(.55, 2.2, 6, i * 2.4, -.8, 1.8, ESC)), ...dois(i => cx(.7, .7, .2, i * 2.4, -.8, 2.95, 0x9fd8ff, 1))],
    disco: () => [bola(4.6, .85, 4.6, 0, 0, 0, W), bola(1.7, 1.4, 1.7, 0, .7, 0, 0x7ef0c8, 1), pc(new THREE.TorusGeometry(4.5, .28, 5, 22).rotateX(Math.PI / 2), ESC), ...roda(9, a => bola(.3, .2, .3, Math.cos(a) * 3.5, -.6, Math.sin(a) * 3.5, 0xb6ff5a, 1)), bola(1.2, .5, 1.2, 0, -.75, 0, 0x7ef0c8, 1)],
    foice: () => [pc(new THREE.TorusGeometry(4.2, .85, 5, 16, Math.PI).rotateX(-Math.PI / 2).scale(1, .6, 1.5).translate(0, 0, 2), W), bola(1.2, .8, 2.4, 0, .1, -3.6, ESC), bola(.5, .35, .8, 0, .65, -4.6, 0xd06bff, 1), ...dois(i => cone(.5, 3, 5, i * 4.2, 0, 3.2, 0xd06bff, 1, 1))],
    agulha: () => [pc(new THREE.OctahedronGeometry(1, 0).scale(1, 1, 7), W), ...roda(3, a => pc(new THREE.OctahedronGeometry(1, 0).scale(.4, .4, 2.6).translate(Math.cos(a) * 2.3, Math.sin(a) * 2.3, 2), 0xff8a3c, 1)), pc(new THREE.TorusGeometry(2.3, .16, 5, 18).translate(0, 0, 2), ESC)],
  };
  const NOMES = Object.keys(FORMAS), ESCALA = { viatura: 1.5, cargueiro: 3.6, corredor: 1.5, onibus: 2, disco: 2.6, foice: 2.1, agulha: 2.2 }, HUM = ['cargueiro', 'corredor', 'onibus'], ALI = ['disco', 'foice', 'agulha'];
  // quem mora onde: n = quantas naves soltas por perto; fora = chance de cada uma ser de outro povo; via = parte alienígena do trânsito da rodovia
  const GENTE = { Terra: { n: coarse ? 2 : 3, fora: .03 }, Lua: { n: 3, fora: .15, via: .2 }, 'Mercúrio': { n: 2, fora: .1 }, 'Vênus': { n: 2, fora: .1 }, Marte: { n: 3, fora: .15 }, 'Júpiter': { n: 4, fora: .35, via: .5 }, Saturno: { n: 3, fora: .35 }, Urano: { n: 3, fora: .45, via: .6 }, Netuno: { n: 4, fora: .4, via: .5 }, 'Plutão': { n: 2, fora: .6 } }, LONGE = { n: coarse ? 3 : 6, fora: .85, via: .9 };
  const gente = P => GENTE[P.nome] || LONGE, naTerra = () => corpo && corpo.nome === 'Terra', calmo = () => Missoes.on && Missoes.i === 0; // na primeira missão ninguém atrapalha
  const um = l => l[r() * l.length | 0];
  function casco(l) {
    const n = l.reduce((s, [G]) => s + G.attributes.position.count, 0), P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3); let o = 0;
    for (const [G, k, br] of l) { P.set(G.attributes.position.array, o); N.set(G.attributes.normal.array, o); cor.set(k).multiplyScalar(br); for (let i = 0; i < G.attributes.position.count; i++) cor.toArray(C, o + i * 3); o += G.attributes.position.count * 3; }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N, 3)); G.setAttribute('color', new THREE.BufferAttribute(C, 3)); return G;
  }
  function montar() {
    // cor acima de 1 é luz própria
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x1a1e24, fog: false }); mat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=max(vColor.rgb-.95,0.)*.9;'); };
    const M = {}; for (const k of NOMES) { const m = M[k] = new THREE.InstancedMesh(casco(FORMAS[k]()), mat, ND); m.frustumCulled = false; m.count = 0; g.add(m); m.setColorAt(0, cor.set(W)); }
    for (let i = 0; i < NN; i++) { const papel = i < 2 ? 'policia' : i === 2 ? 'fora' : 'duelo'; NAVES.push({ papel, forma: papel === 'policia' ? 'viatura' : papel === 'fora' ? 'corredor' : 'cargueiro', cor: new THREE.Color(papel === 'duelo' ? CORES.civil[i % 6] : CORES[papel]), p: V(), v: V(), rumo: V(), est: 'passeio', t: rr(3, 12), h: 100, vel: rr(60, 110), ph: r() * 9, on: false, dano: 0, espera: rr(25, 70), lado: i & 1 ? 1 : -1 }); }
    const tiro = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.5, 0), new THREE.MeshBasicMaterial({ fog: false }), NT); tiro.frustumCulled = false; g.add(tiro); for (let i = 0; i < NT; i++) tiro.setColorAt(i, cor.set(W));
    const fumo = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: 0x4a4744, emissive: 0x141210, transparent: true, opacity: .6, depthWrite: false, fog: false }), NF); fumo.frustumCulled = false; g.add(fumo);
    // sirenes: dois pontos de luz por viatura
    const cv = document.createElement('canvas'); cv.width = cv.height = 32; const x = cv.getContext('2d'), gr = x.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, '#fff'); gr.addColorStop(.3, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32); const tx = new THREE.CanvasTexture(cv);
    const luz = [0xff2a2a, 0x2a6bff, 0xff2a2a, 0x2a6bff].map(k => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, color: k, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); s.visible = false; g.add(s); return s; });
    T = { M, luz, tiro, fumo, tiros: Array.from({ length: NT }, () => ({ v: 0, p: V(), d: V() })), fumos: Array.from({ length: NF }, () => ({ v: 0, p: V() })), it: 0, jf: 0 };
    const porto = new THREE.InstancedMesh(casco([pc(new THREE.CylinderGeometry(24, 26, 3, 10), 0x5a646e), pc(new THREE.CylinderGeometry(3, 5, 60, 6).translate(0, -30, 0), ESC), cx(7, 12, 7, 0, 7, 21, 0xc9d0d6), cx(7.4, 1.4, 7.4, 0, 10, 21, 0xffdf9a, 1), ...roda(8, w => bola(.7, .7, .7, Math.cos(w) * 23, 2, Math.sin(w) * 23, 0x7fe3ff, 1))]), mat, NP); porto.frustumCulled = false; g.add(porto);
    const marco = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: 0xffb03a, fog: false }), 16); marco.frustumCulled = false; g.add(marco); T.porto = porto; T.marco = marco;
    if (Cena.ultra) g.traverse(o => o.layers.set(1));
  }
  const lugar = (z, x, y, o) => o.copy(eu).addScaledVector(f, z).addScaledVector(l, x).addScaledVector(u, y);
  const cima = (p, o) => o.copy(p).sub(cen).normalize(), chao = p => { cima(p, e1); return p.distanceTo(cen) - S.superf(corpo, e1); };
  function virar(d, up, rolo) { m4.lookAt(O, d, up); q.setFromRotationMatrix(m4); if (rolo) { m4.makeRotationZ(rolo); q.multiply(qr.setFromRotationMatrix(m4)); } }
  const qr = new THREE.Quaternion();
  // ---------- vidas: o mundo inteiro, calculado pelo relógio ----------
  let comBase = false, VD = [], pista = null, arena = null; const po = V(), pd = V(), px = V();
  function dirDe(n, k, o) { const z = h01(n, k) * 2 - 1, w = h01(n, k + .5) * 6.2832, q = Math.sqrt(1 - z * z); return o.set(q * Math.cos(w), z, q * Math.sin(w)); }
  const topo = d => S.superf(corpo, d);
  function trocar(P) { // povoa o mundo onde a nave chegou. Lugares e rotas saem do nome dele: sempre os mesmos
    corpo = P; off.copy(S.pos).sub(P.mesh.position); for (const n of NAVES) n.on = false; briga = null; vis = null; for (const k of [...T.tiros, ...T.fumos]) k.v = 0; let n = 7; for (const x of P.nome) n = n * 31 + x.charCodeAt(0) & 65535;
    const G = gente(P), B = Missoes.base, base = B.c === P ? B.d : null, portos = []; for (let i = 0, k = 0; portos.length < NP && k < 90; k++) { const d = dirDe(n, k * 3 + 11, V()); if (base && k < 2) { px.crossVectors(base, Math.abs(base.y) < .9 ? eixo : px.set(1, 0, 0)).normalize(); d.copy(base).addScaledVector(px, (k ? -1 : 1) * 650 / P.R).normalize(); } if (base && d.angleTo(base) * P.R < 420 || S.radial.angleTo(d) * P.R < 420 || portos.some(p => p.angleTo(d) * P.R < 500)) continue; portos.push(d); i++; }
    T.portos = portos; T.porto.count = portos.length; T.alt = portos.map(topo); const N = Math.round(clamp(G.n * 4 * P.R * P.R / 2.6e6, 8, coarse ? 46 : 120)); VD = [];
    for (let i = 0; i < N; i++) { const w = n + i * 53, ali = h01(w, 1) < G.fora, L = ali ? ALI : ['cargueiro', 'cargueiro', 'onibus', 'onibus', 'corredor'], p = h01(w, 3) * portos.length | 0; let q2 = -1, m = 9; for (let j = 0; j < portos.length; j++) { const a = portos[p].angleTo(portos[j]), x = Math.abs(a - .25 - h01(w, 4) * .9); if (j !== p && a < 2.6 && x < m) { m = x; q2 = j; } } if (q2 < 0) continue;
      const an = portos[p].angleTo(portos[q2]), forma = L[h01(w, 2) * L.length | 0], vel = { cargueiro: 32, onibus: 46, corredor: 62 }[forma] || 50, D = an * P.R; VD.push({ forma, p, q: q2, an, D, T: D / vel, w: 10 + h01(w, 5) * 22, C: 90 + h01(w, 6) * 240, ph: h01(w, 7) * 9e3, cor: new THREE.Color(CORES.civil[h01(w, 8) * 6 | 0]), lado: (h01(w, 9) - .5) * 30, y: null, d: 9e9, i }); }
    const no = (k, lado) => { const o = V(); if (base) o.copy(S.radial).lerp(base, k).normalize(); else dirDe(n, 5 + k, o); px.crossVectors(o, base || eixo).normalize(); return o.addScaledVector(px, lado / P.R).normalize(); }; // no caminho da missão, mas de lado: dá para ver sem atrapalhar
    pista = calmo() ? null : { d: no(.45, 620), ra: 330, ys: [], pts: [] }; if (pista) { pista.x = V().crossVectors(pista.d, eixo).normalize(); pista.z = V().crossVectors(pista.d, pista.x); let m = topo(pista.d); for (let i = 0; i < 8; i++) m = Math.max(m, topo(ponto(i / 8 * 6.2832, 0, 0, pd).normalize())); pista.R = m + 95; }
    arena = naTerra() || calmo() ? null : { d: no(.72, -560), fim: false }; if (arena) { arena.R = topo(arena.d) + 190; const [x, y] = [NAVES[3], NAVES[4]]; x.forma = um(HUM.slice(0, 2)); y.forma = um(ALI); }
  }
  const eixo = new THREE.Vector3(0, 1, 0);
  const ponto = (w, lado, y, o) => { const k = (pista.ra + lado) / corpo.R; return o.copy(pista.d).addScaledVector(pista.x, Math.cos(w) * k).addScaledVector(pista.z, Math.sin(w) * k).normalize().multiplyScalar((pista.R || corpo.R) + y); }; // do centro do mundo
  const por = (forma, p, cr, o) => { if (o) Passagem.ouvir(o, l0.copy(p).add(g.position), forma); const k = 1, m = T.M[forma]; if (m.count >= ND) return; m.setColorAt(m.count, cr); m.setMatrixAt(m.count++, m4.compose(p, q, es.setScalar(ESCALA[forma] * k))); };
  function vidas(dt) {
    const rel = b.copy(eu).sub(cen).clone(), ALC = coarse ? 1900 : 3000;
    for (let i = 0; i < T.portos.length; i++) { const d = T.portos[i]; po.copy(d).multiplyScalar(T.alt[i] + 12); q.setFromUnitVectors(eixo, d); T.porto.setMatrixAt(i, m4.compose(c.copy(po).add(cen), q, es.setScalar(po.distanceTo(rel) < 6000 ? 1 : 0))); } T.porto.instanceMatrix.needsUpdate = true;
    for (const k of VD) { if (k.d > ALC * 1.6 && (n0 + k.i) % 20) continue; // longe: confere três vezes por segundo
      const ciclo = 2 * (k.T + k.w), x = (tv + k.ph) % ciclo, volta = x >= k.T + k.w, y = volta ? x - k.T - k.w : x, anda = y < k.T, A = T.portos[volta ? k.q : k.p], Z = T.portos[volta ? k.p : k.q], e = anda ? y / k.T : 1, f0 = e - Math.sin(e * 6.2832) / 6.2832 * .9, s = Math.sin(k.an), wa = Math.sin((1 - f0) * k.an) / s, wb = Math.sin(f0 * k.an) / s;
      pd.copy(A).multiplyScalar(wa).addScaledVector(Z, wb).normalize(); px.crossVectors(A, Z).normalize(); const perfil = clamp(Math.min(f0, 1 - f0) * k.D / 420, 0, 1), sobe = perfil * perfil * (3 - 2 * perfil); pd.addScaledVector(px, k.lado * (volta ? -1 : 1) * sobe / corpo.R * 2).normalize(); k.d = po.copy(pd).multiplyScalar(corpo.R).distanceTo(rel); if (k.d > ALC) { k.y = null; continue; }
      if (k.y === null || (n0 + k.i) % 8 === 0) { k.a = topo(pd); if (k.y === null) k.y = k.a; } k.y += (k.a - k.y) * Math.min(1, dt * 1.5); const alt = Math.max(k.y, k.a + (sobe > .5 ? 25 : 0)), ch = T.alt[f0 < .5 ? (volta ? k.q : k.p) : (volta ? k.p : k.q)], R0 = Utils.lerp(ch + 18, alt + k.C, sobe);
      e1.crossVectors(px, pd).normalize(); if (!anda) { const w = (y - k.T) / k.w; e1.applyAxisAngle(pd, Math.PI * clamp((w - .3) * 2.5, 0, 1)); } else { const g = perfil < 1 ? 6 * perfil * (1 - perfil) * (k.C / 420) * (f0 < .5 ? 1 : -1) * .5 : 0; e1.addScaledVector(pd, g).normalize(); } virar(e1, pd, 0); por(k.forma, po.copy(pd).multiplyScalar(R0).add(cen), k.cor, k); }
    T.marco.visible = !!pista && ponto(0, 0, 0, po).distanceTo(rel) < 5000; if (T.marco.visible) { // circuito
      for (let i = 0; i < 16; i++) { const w = (i >> 1) / 8 * 6.2832; T.marco.setMatrixAt(i, m4.compose(ponto(w, i & 1 ? 46 : -46, 0, po).add(cen), q.identity(), es.setScalar(3.4))); } T.marco.instanceMatrix.needsUpdate = true;
      for (let j = 0; j < 4; j++) { const w = tv * .25 + Math.sin(tv * .13 + j * 1.9) * .3 - j * .1, lado = (j - 1.5) * 17 + Math.sin(tv * .5 + j * 2) * 7, y = Math.sin(tv * .8 + j * 1.3) * 7; ponto(w, lado, y, po); ponto(w + .03, lado, y, e1).sub(po).normalize(); virar(e1, pd.copy(po).normalize(), .75); por(j === 3 && gente(corpo).fora > .3 ? 'agulha' : 'corredor', po.add(cen), CORRE[j], CO[j]); } }
  }
  const CO = [{}, {}, {}, {}], VO = [], CORRE = [0xff4a4a, 0xffd23a, 0x3a9bff, 0x5fe08a].map(k => new THREE.Color(k));
  function nascer(n) { // o contrabandista e a patrulha cruzam o céu longe do jogador, com rumo próprio
    n.on = true; const w = rr(0, 6.28), k = rr(900, 1500); lugar(Math.cos(w) * k, Math.sin(w) * k, 0, n.p); cima(n.p, a); n.h = chao(n.p); n.p.addScaledVector(a, rr(90, 220) - n.h); n.rumo.copy(l).multiplyScalar(r() < .5 ? -1 : 1).addScaledVector(f, r() - .5).normalize(); n.v.copy(n.rumo).multiplyScalar(n.vel); n.est = 'passeio'; n.t = rr(2, 9); n.pego = 0; n.dano = 0; }

  // ---------- a cabeça de cada nave: escolhe a direção (a) e a velocidade
  function pensar(n, dt, i) {
    const d = n.p.distanceTo(eu), fora = NAVES[2], seg = S.solo ? 0 : S.speed; let v = n.vel, gira = 1.1; n.t -= dt; a.copy(n.rumo);
    if (n.est === 'briga' && briga) { const o = briga.a === n ? briga.b : briga.a; b.copy(o.p).sub(n.p); const k = b.length(); a.copy(b).normalize(); const mira = a.dot(e1.copy(n.v).normalize()); // um tenta ficar atrás do outro; perto demais, abre e volta
        if (k < 70) n.abre = 2.2; if ((n.abre -= dt) > 0) a.multiplyScalar(-.4).addScaledVector(l, Math.sin(t * 1.1 + n.ph) * 1.4).addScaledVector(u, Math.sin(t * .8 + n.ph) * .7).normalize();
        else if (mira > .75 && k < 420 && (n.gat = (n.gat || 0) - dt) < 0) { n.gat = r() < .75 ? .14 : rr(.8, 1.8); atirar(n, o); }
        b.copy(arena.d).multiplyScalar(arena.R).add(cen); const z = b.distanceTo(n.p); if (z > 130) a.lerp(b.sub(n.p).normalize(), clamp(z / 420, .3, .85)).normalize(); return [clamp(60 + k * .25, 65, 120) , 2.2]; }
    if (n.dano) { cima(n.p, b); a.copy(n.p).sub(eu).normalize().addScaledVector(b, .3).normalize(); return [120, 1]; }
    const aoLado = (x, z) => { lugar(z, x, 7 + Math.sin(t + n.ph) * 2, b); a.copy(b).sub(n.p); const k = a.length(); a.multiplyScalar(1 / (k || 1)); v = clamp(seg + (k - 6) * .6, 26, seg + 190); if (k < 60) a.lerp(f, 1 - k / 70).normalize(); gira = 2.4; };
    if (n.papel === 'policia') {
      if (alerta > 0) { n.est = 'escolta'; aoLado(n.lado * 34, S.solo ? 10 : 14); }
      else if (briga && briga.t > 40) { n.est = 'perseguir'; const o = n.lado > 0 ? briga.a : briga.b; a.copy(o.p).sub(n.p); const k = a.length(); a.normalize(); v = clamp(90 + k * .15, 90, 180); gira = 2; if (k < 110) apartar(); }
      else if (fora.on && !fora.pego && fora.p.distanceTo(n.p) < 2200) { n.est = 'perseguir'; a.copy(fora.p).sub(n.p); const k = a.length(); a.normalize(); v = clamp(100 + k * .15, 100, 175); gira = 2; if (k < 45) { fora.cerco = (fora.cerco || 0) + dt; if (fora.cerco > 2.5) { fora.pego = 1; fora.t = 9; } } }
      else if (fora.on && fora.pego) { n.est = 'prender'; a.copy(fora.p).addScaledVector(l, n.lado * 16).sub(n.p); const k = a.length(); a.normalize(); v = clamp(40 + k, 40, 150); gira = 2; }
      else n.est = 'passeio';
    } else if (n.papel === 'fora') {
      const p = NAVES[0].on ? NAVES[0] : NAVES[1]; b.copy(n.p).sub(p.p); const k = b.length();
      if (n.pego) { v = 45; cima(n.p, b); a.lerp(b, .5).normalize(); if (n.t < 0) { for (const x of NAVES.slice(0, 3)) { x.on = false; x.espera = rr(45, 90); x.pego = x.cerco = 0; } } }
      else if (p.on && k < 1300) { n.est = 'fugir'; a.copy(b).normalize().addScaledVector(l, Math.sin(t * 1.7 + n.ph) * .9).normalize(); n.rumo.copy(a); v = 122; gira = 2.2; }
    }
    return [v, gira];
  }
  function mover(n, dt, i, v, gira, hMin, hMax) { // vira aos poucos, segue a curva do mundo e não bate no chão nem na nave
    cima(n.p, c); if ((n0 + i) % 9 === 0) n.h = chao(n.p); const livre = n.est === 'escolta'; if (n.pego === 1 || !livre) a.addScaledVector(c, -a.dot(c) * (n.pego ? 0 : 1)); if (n.h < hMin) a.addScaledVector(c, (hMin - n.h) / hMin * 1.6); else if (n.h > hMax && !n.pego && !livre) a.addScaledVector(c, -.35);
    b.copy(n.p).sub(eu); const d = b.length(); if (d < 14) a.addScaledVector(b, 1.5 / (d || 1)); a.normalize(); e1.copy(n.v).normalize(); const antes = e1.dot(l0.crossVectors(a, c)); e1.lerp(a, Math.min(1, gira * dt)).normalize(); const vv = n.v.length(); n.v.copy(e1).multiplyScalar(vv + (v - vv) * Math.min(1, 1.2 * dt)); n.p.addScaledVector(n.v, dt); n.rolo = (n.rolo || 0) + (clamp(-antes * 1.3, -.9, .9) - (n.rolo || 0)) * Math.min(1, 3 * dt); return d;
  }
  const l0 = V();
  // ---------- briga e corrida ----------
  let briga = null; const es = V();
  function atirar(n, o) { const k = T.tiros[T.it++ % NT]; k.v = 1.6; k.p.copy(n.p); k.d.copy(o.p).addScaledVector(o.v, n.p.distanceTo(o.p) / 520).sub(n.p).normalize(); k.d.x += rr(-.025, .025); k.d.y += rr(-.025, .025); k.de = n; k.em = o; T.tiro.setColorAt((T.it - 1) % NT, cor.set(n.forma === 'cargueiro' || n.forma === 'corredor' ? 0xff5a2a : 0x5cff9a)); T.tiro.instanceColor.needsUpdate = true; const d = n.p.distanceTo(eu); if (d < 420 && AudioFX.laser) AudioFX.laser(1 - d / 420); }
  function soltar(p) { const k = T.fumos[T.jf++ % NF]; k.v = 2.4; k.p.copy(p); }
  function apartar() { if (!briga) return; for (const n of [briga.a, briga.b]) { n.est = 'passeio'; n.rumo.copy(n.p).sub(eu).normalize(); n.vel = 90; } briga = null; arena.fim = true; } // acabou: cada um vai embora e o lugar fica quieto
  function encontros(dt) {
    if (!briga && arena && !arena.fim && b.copy(arena.d).multiplyScalar(arena.R).add(cen).distanceTo(eu) < 2600) { const [x, y] = [NAVES[3], NAVES[4]]; briga = { a: x, b: y, t: 0, golpes: 0 }; for (const n of [x, y]) { n.on = true; n.est = 'briga'; n.dano = n.pego = n.abre = 0; n.p.copy(b).addScaledVector(l, n.lado * 130); n.h = 190; n.v.copy(f).multiplyScalar(n.lado * 80); } }
    if (briga) { briga.t += dt; if (briga.t > 70) apartar(); }
    for (let i = 0; i < NT; i++) { const k = T.tiros[i]; if ((k.v -= dt) > 0) { k.p.addScaledVector(k.d, 520 * dt); if (k.p.distanceTo(k.em.p) < 17 && briga) { k.v = 0; soltar(k.em.p); if (++briga.golpes > 11) { const x = k.em; apartar(); x.dano = 1; x.t = 30; } } virar(k.d, u, 0); T.tiro.setMatrixAt(i, m4.compose(k.p, q, es.set(1.1, 1.1, 30))); } else T.tiro.setMatrixAt(i, m4.makeScale(0, 0, 0)); } T.tiro.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < NF; i++) { const k = T.fumos[i]; if ((k.v -= dt) > 0) { const e = 2.4 - k.v; T.fumo.setMatrixAt(i, m4.compose(k.p, q.identity(), es.setScalar((1 + e * 2.6) * Math.min(1, k.v)))); } else T.fumo.setMatrixAt(i, m4.makeScale(0, 0, 0)); } T.fumo.instanceMatrix.needsUpdate = true;
  }
  // ---------- visita: quem passa a missão ----------
  let vis = null;
  function visitar(de) { vis = de && de.forma ? { de, cor: new THREE.Color(de.cor), p: V(), v: V(), t: 0, sai: 0, on: false } : null; }
  function visita(dt) { const k = vis; k.t += dt; if (!k.on) { k.on = true; k.alvo = V().copy(S.pos).sub(S.cam.position); k.alvo.addScaledVector(u, -k.alvo.dot(u)).normalize(); a.crossVectors(k.alvo, u); k.p.copy(eu).addScaledVector(k.alvo, 420).addScaledVector(a, 170).addScaledVector(u, 150); k.alvo.multiplyScalar(26).addScaledVector(a, 15); } /* para do outro lado da nave, onde a câmera vê */ if (!S.solo || Missoes.st.lida >= Missoes.i && k.t > 2 || k.t > 60) k.sai += dt;
    if (k.sai > 0) lugar(900, 700, 700, a); else a.copy(eu).add(k.alvo).addScaledVector(u, 8 + Math.sin(t * 1.3) * .8); a.sub(k.p); const d = a.length(), v = Math.min(d * 1.1, 190); k.v.lerp(a.multiplyScalar(v / (d || 1)), Math.min(1, dt * 2.5)); k.p.addScaledVector(k.v, dt); if (k.sai > 7) { vis = null; return; }
    Passagem.ouvir(k, l0.copy(k.p).add(g.position), k.de.forma); cima(k.p, c); e1.copy(k.v).addScaledVector(c, -k.v.dot(c)); if (e1.length() < 14) e1.lerp(b.copy(eu).sub(k.p).addScaledVector(c, -b.dot(c)).normalize().multiplyScalar(14), 1 - e1.length() / 14); if (!k.d) k.d = e1.clone().normalize(); k.d.lerp(e1.normalize(), Math.min(1, dt * 3)).normalize(); virar(k.d, c, 0); const m = T.M[k.de.forma]; m.setColorAt(m.count, k.cor); m.setMatrixAt(m.count++, m4.compose(k.p, q, es.setScalar(ESCALA[k.de.forma] * (k.de.forma === 'cargueiro' ? .6 : 1)))); }
  // ---------- rodovia: anel de balizas com quatro faixas; tudo é função do tempo, sem cabeça nem memória ----------
  const via = new THREE.Group(); via.visible = false; scene.add(via); let R = null, tv = 0; const VX = V(), VY = V(), VZ = V(), VL = coarse ? 1700 : 2800, NV = coarse ? 14 : 44, NBZ = coarse ? 56 : 120;
  const h01 = (n, k) => { const x = Math.sin(n * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
  function montarVia() {
    const mat = T.M.viatura.material, M = {}; for (const k of [...HUM, ...ALI]) { const m = M[k] = new THREE.InstancedMesh(T.M[k].geometry, mat, NV); m.frustumCulled = false; m.setColorAt(0, cor.set(W)); via.add(m); }
    const bz = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ fog: false }), NBZ); bz.frustumCulled = false; bz.setColorAt(0, cor.set(W)); via.add(bz); if (Cena.ultra) via.traverse(o => o.layers.set(1)); R = { M, bz, chave: '' };
  }
  function rodovia(s, P, dt) {
    const G = P && P.nome && !P.sol && P.ativo !== false && !P.morre && !s.uni && !s.cena && !s.hiper && s.started ? gente(P) : null, H = P ? clamp(P.R * .5, 800, 2400) : 0;
    if (!G || !G.via || s.alt > H + 6000 || s.mar || Cenas.tipo === 'guerra') { via.visible = false; return; }
    if (!T) montar(); if (!R) montarVia(); const B = Missoes.base, ch = P.nome + (B.c === P ? '*' : ''); // passa por cima da base da missão: quem pousa vê o trânsito
    if (R.chave !== ch) { R.chave = ch; let n = 0; for (const x of P.nome) n = n * 31 + x.charCodeAt(0) & 65535; if (B.c === P) VX.copy(B.d); else VX.set(h01(n, 1) - .5, h01(n, 2) - .5, h01(n, 3) - .5); VX.normalize(); VZ.set(h01(n, 4) - .5, h01(n, 5) - .5, h01(n, 6) - .5).cross(VX).normalize(); VY.crossVectors(VZ, VX); }
    const Rv = P.R + H; a.copy(s.pos).sub(P.mesh.position); const th = Math.atan2(a.dot(VY), a.dot(VX)), s0 = th * Rv; cen.copy(VX).multiplyScalar(Math.cos(th) * Rv).addScaledVector(VY, Math.sin(th) * Rv); via.visible = a.distanceTo(cen) < VL * 2.2; if (!via.visible) return; via.position.copy(P.mesh.position).add(cen); eu.copy(a).sub(cen);
    const no = (x, lado, alto, o) => { const w = x / Rv, k = Math.cos(w), z = Math.sin(w); o.copy(VX).multiplyScalar(k * (Rv + alto)).addScaledVector(VY, z * (Rv + alto)).addScaledVector(VZ, lado).sub(cen); return e1.copy(VX).multiplyScalar(-z).addScaledVector(VY, k); }, volta = Rv * Math.PI * 2;
    for (const k in R.M) R.M[k].count = 0; const F = coarse ? 2 : 4, K = Math.round(volta / (coarse ? 260 : 210)), E = volta / K;
    for (let j = 0; j < F; j++) { const sen = j % 2 ? -1 : 1, corre = sen * (j < 2 ? 78 : 118) * tv, i0 = Math.ceil((s0 - VL - corre) / E), i1 = Math.floor((s0 + VL - corre) / E);
      for (let i = i0; i <= i1; i++) { const n = ((i % K) + K) % K + j * 7919, x = h01(n, 1); if (x < .22) continue; const ali = h01(n, 2) < G.via, l = ali ? ALI : HUM, k = l[h01(n, 3) * l.length | 0], m = R.M[k]; if (m.count >= NV) continue;
        no(i * E + corre + (h01(n, 4) - .5) * E * .6, sen * (j < 2 ? 32 : 66) + (h01(n, 5) - .5) * 12, (h01(n, 6) - .5) * 22, b); if (b.distanceTo(eu) < 560) Passagem.ouvir(VO[n] || (VO[n] = {}), l0.copy(b).add(via.position), k); c.copy(b).add(cen).normalize(); e1.multiplyScalar(sen); virar(e1, c, 0); m.setColorAt(m.count, cor.set(CORES.civil[h01(n, 7) * 6 | 0])); m.setMatrixAt(m.count++, m4.compose(b, q, es.setScalar(ESCALA[k] * 1.25))); } }
    for (const k in R.M) { const m = R.M[k]; m.visible = m.count > 0; if (m.count) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } }
    const KB = Math.round(volta / (VL * 4 / NBZ)), EB = volta / KB, ib = Math.round(s0 / EB) - (NBZ >> 2), onda = Math.floor(tv * 6); q.identity(); // luzes que correm no sentido de cada lado
    for (let i = 0; i < NBZ; i++) { const lado = i % 2 ? -1 : 1, k = ib + (i >> 1), z = ((k - onda * lado) % 8 + 8) % 8; no(k * EB, lado * 96, 0, b); const d = b.distanceTo(eu); R.bz.setMatrixAt(i, m4.compose(b, q, es.setScalar(clamp(d / 230, 1.6, 9) * (z ? .7 : 1.25)))); R.bz.setColorAt(i, cor.set(z ? lado > 0 ? 0x2f9fd0 : 0xd07a2f : W)); } R.bz.instanceMatrix.needsUpdate = true; R.bz.instanceColor.needsUpdate = true;
  }
  // ---------- rosto de quem passa a missão ----------
  // pintado em camadas: volume da cabeça, luz fria de um lado, olheiras, vincos e pálpebras pesadas. Só a Nara, que recebe quem começa, tem um rosto leve
  function retrato(cv, de) {
    const n = cv.width = cv.height = 256, x = cv.getContext('2d'), mix = (k, z, v) => '#' + cor.set(k).lerp(new THREE.Color(z), v).getHexString(), esc = (k, v) => mix(k, '#05070c', v), cla = (k, v) => mix(k, '#eaf2ff', v);
    const el = (X, Y, a, b, k, g = 0) => { x.fillStyle = k; x.beginPath(); x.ellipse(X, Y, a, b, g, 0, 7); x.fill(); }, forma = (d, k) => { x.fillStyle = k; x.fill(new Path2D(d)); }, risco = (d, k, w) => { x.strokeStyle = k; x.lineWidth = w; x.lineCap = 'round'; x.stroke(new Path2D(d)); };
    const mole = (px, fn) => { x.save(); if ('filter' in x) x.filter = 'blur(' + px + 'px)'; else x.globalAlpha = .3; fn(); x.restore(); }, gx = (a, b, ...c) => { const g = x.createLinearGradient(a, 0, b, 0); c.forEach((k, i) => g.addColorStop(i / (c.length - 1), k)); return g; }, dentro = (d, fn) => { x.save(); x.clip(new Path2D(d)); fn(); x.restore(); };
    { const g = x.createRadialGradient(170, 90, 10, 128, 128, 190); g.addColorStop(0, '#2b3a4c'); g.addColorStop(.6, '#131c28'); g.addColorStop(1, '#070b12'); x.fillStyle = g; x.fillRect(0, 0, n, n); }
    if (de.povo === 'humano') {
      const P = de.pele, H = de.cabelo, L = de.leve ? 1 : 0, idade = de.idade === undefined ? .5 : de.idade, uni = de.absocorp ? '#2c333c' : esc(de.cor, .45), F = de.fino || 0;
      if (de.longo) forma('M74 92 C62 150 66 196 84 208 L172 208 C192 192 194 146 182 92 Z', gx(66, 190, esc(H, .5), H));
      forma('M10 256 C22 212 62 200 98 190 L158 190 C196 200 234 212 246 256 Z', gx(10, 246, esc(uni, .55), uni, cla(uni, .12))); forma('M98 188 L158 188 L150 214 L128 230 L106 214 Z', gx(98, 158, esc(P, .72), esc(P, .4))); // ombros e pescoço
      forma('M92 184 L128 232 L106 250 L78 198 Z', gx(78, 128, esc(uni, .5), cla(uni, .08))); forma('M164 184 L128 232 L150 250 L180 198 Z', gx(128, 180, esc(uni, .3), cla(uni, .2)));
      if (de.absocorp) { x.strokeStyle = '#e9eef3'; x.lineWidth = 3; x.beginPath(); x.arc(196, 226, 8, .6, 5.7); x.stroke(); el(196, 226, 2.4, 2.4, '#e9eef3'); forma('M52 222 h30 v13 h-30 Z', '#c9d1d8'); risco('M56 227 h16 M56 231 h22', '#4a545e', 1.6); } else { risco('M44 214 L58 254', esc(uni, .55), 5); risco('M206 212 L196 254', esc(uni, .5), 5); }
      el(76, 122, 9, 18, esc(P, .5), -.1); el(180, 122, 9, 18, esc(P, .15), .1);
      const cab = `M${78 + F} 100 C${76 + F} 52 104 36 128 36 C152 36 ${180 - F} 52 ${178 - F} 100 C${179 - F} 134 ${172 - F} 158 ${158 - F} 176 C148 190 138 195 128 195 C118 195 108 190 ${98 + F} 176 C${84 + F} 158 ${77 + F} 134 ${78 + F} 100 Z`; forma(cab, gx(76, 182, esc(P, .62), esc(P, .22), P, cla(P, .1)));
      dentro(cab, () => { mole(7, () => { el(100, 146, 13, 24, esc(P, L ? .3 : .55), .25); el(160, 148, 10, 22, esc(P, L ? .14 : .38), -.25); if (L) { el(104, 140, 11, 8, mix(P, '#c0563c', .22)); el(153, 140, 11, 8, mix(P, '#d8745a', .25)); } el(128, 200, 34, 12, esc(P, .55)); el(128, 60, 26, 14, cla(P, .12)); el(158, 128, 9, 6, cla(P, .16)); }); // maçãs fundas e testa
        mole(3.5, () => { for (const s of [-1, 1]) { el(128 + s * 24, 108, 17, 11, esc(P, L ? .26 : .55)); if (!L) el(128 + s * 24, 122, 13, 5, mix(P, '#3a1f38', .55 + idade * .15)); } }); // órbitas e olheiras
        if (de.barba) mole(4, () => { x.globalAlpha *= de.barba; forma('M88 142 C92 180 110 196 128 196 C146 196 164 180 168 142 C160 158 148 156 128 154 C108 156 96 158 88 142 Z', esc(H, .2)); x.globalAlpha = 1; }); });
      for (const s of [-1, 1]) { const X = 128 + s * 24; el(X, 110, 11, L ? 6.6 : 5.2, L ? '#e9e4dc' : '#b9b4ae'); el(X - 1, 110, L ? 5.6 : 4.9, L ? 5.6 : 4.9, de.olho || '#3b2a1e'); el(X - 1, 110, 2.3, 2.3, '#050505'); el(X + 1.4, 108.6, 1.2, 1.2, '#e8f0f8'); // o olhar para baixo da pálpebra pesada
        forma(`M${X - 14} 111 C${X - 8} ${101 - s * .5} ${X + 8} ${101 + s * .5} ${X + 14} 111 C${X + 7} ${L ? 103.4 : 107.4} ${X - 7} ${L ? 103.4 : 107.4} ${X - 14} 111 Z`, esc(P, s < 0 ? .5 : .28)); risco(`M${X - 13} 110.6 C${X - 6} ${L ? 102.6 : 106.8} ${X + 6} ${L ? 102.6 : 106.8} ${X + 13} 110.6`, '#17100d', L ? 2.8 : 1.8); risco(`M${X - 11} 113 C${X - 4} 116.6 ${X + 5} 116.6 ${X + 11} 113`, esc(P, .6), 1.1); if (!L) risco(`M${X - 11} 121 C${X - 3} 126 ${X + 5} 126 ${X + 12} 120`, esc(P, .5), 1.4);
        if (L) risco(`M${X - s * 13} 95 C${X - s * 3} 89 ${X + s * 7} 88 ${X + s * 16} 94`, esc(H, .1), 3.4); else risco(`M${X - s * 15} ${97.5} C${X - s * 4} ${93.5} ${X + s * 6} ${92.5} ${X + s * 16} ${98}`, esc(H, .15), 4.4); }
      mole(1.6, () => { forma('M126 104 L118 140 L128 147 L130 104 Z', esc(P, .42)); el(134, 128, 3, 17, cla(P, .2)); }); el(121, 145, 3.4, 2, esc(P, .75), .3); el(135, 145, 3.2, 1.9, esc(P, .7), -.3); mole(1.4, () => el(129, 141, 7, 5, mix(P, '#8a3a30', .14)));
      if (L) { mole(.7, () => { forma('M110 164 C118 160 124 160.5 128 162 C132 160.5 138 160 146 164 C139 168 117 168 110 164 Z', mix(P, '#8a3434', .5)); forma('M111 165 C121 168 135 168 145 165 C139 176 117 176 111 165 Z', mix(P, '#b04c4a', .45)); }); risco('M108 162.6 C115 166.4 122 167.4 128 167.4 C134 167.4 141 166.4 148 162.6', '#3a1614', 1.6); risco('M105 160 C106 162 107 163 109 163.4 M151 160 C150 162 149 163 147 163.4', esc(P, .35), 1.6); }
      else {
      risco('M110 146 C105 154 103 160 104 168', esc(P, .5), 1.4 + idade); risco('M146 146 C151 154 153 160 152 168', esc(P, .36), 1.4 + idade); // vincos
      mole(.8, () => { forma('M112 166 C120 162 125 163.4 128 164.4 C131 163.4 136 162 144 166 C138 167 118 167 112 166 Z', mix(P, '#5a2a2a', .5)); forma('M114 167 C122 169 134 169 142 167 C137 174 119 174 114 167 Z', mix(P, '#7a3c3a', .35)); }); risco('M110 167.6 C118 165.4 124 166.6 128 166.8 C132 166.6 138 165.4 146 167.6', '#2a1512', 1.5);
      }
      if (idade > .55) { risco('M106 74 C118 71 138 71 150 74 M108 83 C120 80 136 80 148 83', esc(P, .3), 1.2); risco('M125 92 L124 101 M132 92 L133 101', esc(P, .45), 1.3); }
      const F2 = de.longo ? 'M74 112 C66 48 98 24 130 26 C168 26 192 54 182 112 C178 88 168 70 142 62 C118 72 88 70 74 112 Z' : de.careca ? '' : 'M76 100 C68 50 94 26 130 26 C164 26 188 48 180 100 C176 84 174 74 166 66 C146 58 110 58 92 68 C82 76 80 86 76 100 Z'; if (F2) { forma(F2, gx(70, 186, esc(H, .5), H, cla(H, .14))); dentro(F2, () => { for (let i = 0; i < 26; i++) risco(`M${84 + i * 4} 26 C${74 + i * 4.4} 50 ${70 + i * 4.8} 70 ${68 + i * 5} 96`, i % 3 ? esc(H, .35) : de.grisalho ? '#aab0b6' : cla(H, .12), 1); }); }
      if (de.fone) { risco('M72 118 C62 40 104 16 130 17 C160 17 194 44 184 118', '#12171e', 6); el(72, 122, 10, 17, '#1a212a'); el(184, 122, 10, 17, '#28323e'); risco('M74 136 C78 160 92 172 106 173', '#12171e', 3); el(108, 173, 5, 3, '#12171e'); }
      if (de.cicatriz) risco('M158 96 L164 132', mix(P, '#f2c4b0', .45), 2);
    } else if (de.povo === 'disco') { const P = '#5d8f84';
      forma('M26 256 C40 216 88 208 108 196 L148 196 C168 208 216 216 230 256 Z', gx(26, 230, '#0e2724', '#25504a')); forma('M110 170 L146 170 L152 212 L104 212 Z', gx(104, 152, '#1f4640', '#4b7a70'));
      const c = 'M128 26 C184 26 200 72 190 106 C182 142 150 184 128 186 C106 184 74 142 66 106 C56 72 72 26 128 26 Z'; forma(c, gx(60, 196, '#20443e', P, '#9cc4b8')); dentro(c, () => { mole(8, () => { el(128, 60, 34, 18, '#8fb9ad'); el(92, 150, 16, 26, '#1f423c', .5); el(162, 152, 12, 22, '#35625a', -.5); }); mole(5, () => { el(99, 116, 24, 28, '#1b3a35', -.5); el(157, 116, 24, 28, '#2a524a', .5); }); for (let i = 0; i < 26; i++) el(84 + h01(i, 1) * 90, 36 + h01(i, 2) * 38, 1 + h01(i, 3) * 3, 1 + h01(i, 4) * 2, '#3f6f6555'); risco('M92 62 C112 54 144 54 164 62 M98 74 C116 67 140 67 158 74', '#35625a', 1.6); });
      for (const s of [-1, 1]) { x.save(); x.translate(128 + s * 29, 116); x.rotate(-s * .5); el(0, 0, 14, 22, '#04080a'); mole(2, () => el(4, 8, 5, 9, '#1c3b40')); el(3, -6, 2.4, 4, '#a9c9cf'); forma('M-16 -4 C-12 -26 12 -26 16 -4 C8 -11 -8 -11 -16 -4 Z', s < 0 ? '#2f5a52' : '#6d9c90'); x.restore(); risco(`M${128 + s * 16} 140 C${128 + s * 24} 147 ${128 + s * 36} 143 ${128 + s * 44} 132`, '#2a524a', 2); }
      el(123, 148, 1.8, 3, '#16302b'); el(133, 148, 1.8, 3, '#16302b'); risco('M112 167 C120 164 136 164 144 167', '#16302b', 2.2);
    } else if (de.povo === 'foice') {
      forma('M18 256 C34 206 92 208 128 200 C164 208 222 206 238 256 Z', gx(18, 238, '#150c22', '#3a2658'));
      const c = 'M128 196 C104 178 66 130 60 92 C52 66 34 44 20 24 C52 32 82 48 96 58 C110 48 146 48 160 58 C174 48 204 32 236 24 C222 44 204 66 196 92 C190 130 152 178 128 196 Z'; forma(c, gx(20, 236, '#2a1a42', '#5b4182', '#8a6fb0')); dentro(c, () => { mole(7, () => { el(90, 140, 18, 34, '#21143a', .5); el(128, 84, 26, 16, '#8d74b2'); el(166, 142, 12, 28, '#3b2860', -.5); }); for (let i = 0; i < 7; i++) risco(`M${108 - i * 2} ${66 + i * 5} C${120} ${60 + i * 5} ${136} ${60 + i * 5} ${148 + i * 2} ${66 + i * 5}`, '#3b286077', 1.6); risco('M60 92 C52 66 34 44 20 24 M196 92 C204 66 222 44 236 24', '#a68cc9', 1.5); });
      for (const [X, Y, g, k] of [[97, 120, .4, 1], [159, 120, -.4, 1], [128, 98, 0, .8]]) { x.save(); x.translate(X, Y); x.rotate(g); x.scale(k, k); mole(3, () => el(0, 2, 20, 12, '#1b1030')); el(0, 0, 14, 6.5, '#b99a4c'); el(0, 0, 2.2, 6, '#0c0614'); el(3, -2, 1.4, 1.4, '#fff3cf'); forma('M-16 1 C-8 -12 8 -12 16 1 C8 -3 -8 -3 -16 1 Z', '#46306c'); x.restore(); }
      risco('M128 130 L128 156 M118 168 C124 165 132 165 138 168', '#1e1234', 2.4);
    } else {
      forma('M44 256 L92 206 L164 206 L212 256 Z', gx(44, 212, '#1d130c', '#4a3322')); const l = [['M128 14 L78 104 L128 100 Z', '#6f7f90'], ['M128 14 L178 104 L128 100 Z', '#aebccb'], ['M78 104 L128 100 L128 218 Z', '#46535f'], ['M178 104 L128 100 L128 218 Z', '#7d8c9b'], ['M78 104 L104 142 L128 218 Z', '#333e49'], ['M178 104 L154 142 L128 218 Z', '#63717f']]; for (const [d, k] of l) forma(d, k); risco('M128 14 L128 218 M78 104 L128 100 L178 104', '#d5dfe855', 1.4); risco('M112 40 L118 70 L108 92 M150 130 L142 156 L148 176', '#1c242c', 1.8); // cristal velho, trincado
      mole(6, () => el(128, 112, 34, 6, '#c25a1e')); el(128, 112, 27, 3.2, '#ffb070'); forma('M94 110 L162 110 L156 104 L100 104 Z', '#27313a');
    }
    x.globalAlpha = .05; for (let i = 0; i < 900; i++) { x.fillStyle = i & 1 ? '#fff' : '#000'; x.fillRect(h01(i, 8) * n, h01(i, 9) * n, 2, 2); } x.globalAlpha = 1; { const g = x.createRadialGradient(128, 118, 70, 128, 128, 185); g.addColorStop(0, '#0000'); g.addColorStop(1, '#000a'); x.fillStyle = g; x.fillRect(0, 0, n, n); }
  }
  function naves(dt, calar) {
    for (const k of NOMES) T.M[k].count = 0;
    vidas(dt); if (vis) visita(dt);
    for (let i = 0; i < NN; i++) { const n = NAVES[i];
      if (!n.on) { if (n.papel === 'duelo') continue; n.espera -= dt; if (alerta > 0 && n.papel === 'policia') { nascer(n); lugar(-260, n.lado * 120, 60, n.p); n.v.copy(f).multiplyScalar(S.speed + 60); } else if (n.espera <= 0 && !calar && !(n.papel === 'fora' && calmo()) && (n.papel !== 'policia' || NAVES[2].on || briga && briga.t > 40)) { nascer(n); if (n.papel === 'policia') n.p.copy((NAVES[2].on ? NAVES[2] : briga.a).p).addScaledVector(l, n.lado * 90).addScaledVector(f, 320); } }
      if (!n.on) continue;
      const [v, gi] = pensar(n, dt, i), d = mover(n, dt, i, v, gi, n.papel === 'fora' ? 28 : 45, n.papel === 'fora' ? 120 : 420); if (d > 2800) { n.on = false; if (briga && n.papel === 'duelo') { briga.a.on = briga.b.on = false; briga = null; } n.espera = n.papel === 'fora' ? rr(60, 140) : 0; }
      Passagem.ouvir(n, l0.copy(n.p).add(g.position), n.forma); if (i < 2 && n.est !== 'passeio') Passagem.sirene(l0); virar(e1.copy(n.v).normalize(), cima(n.p, c), n.rolo || 0); { const m = T.M[n.forma]; m.setColorAt(m.count, n.cor); m.setMatrixAt(m.count++, m4.compose(n.p, q, es.setScalar(ESCALA[n.forma]))); if (n.dano && (n0 + i) % 5 === 0) soltar(n.p); }
      if (i < 2) { const liga = n.est !== 'passeio', k = Math.sin(t * 14 + i * 2) > 0; for (let j = 0; j < 2; j++) { const s = T.luz[i * 2 + j]; s.visible = liga; if (liga) { s.position.set(j ? 1.1 : -1.1, 1.7, 0).applyQuaternion(q).add(n.p); s.scale.setScalar(k === !!j ? 9 : 1.6); } } } }
    for (const k of NOMES) { const m = T.M[k]; m.visible = m.count > 0; if (m.count) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } } for (let i = 0; i < 2; i++) if (!NAVES[i].on) T.luz[i * 2].visible = T.luz[i * 2 + 1].visible = false;
  }
  function quadro(s, dt) { // s: o mesmo estado das missões
    if (dt > 0) tv += dt; rodovia(s, s.P, dt); S = s; const P = s.P, on = s.started && !s.uni && !s.cena && !s.hiper && P && P.nome && !P.sol && P.ativo !== false && !P.morre && s.alt < Math.min(1600, P.R * .9) && !s.mar;
    if (!on) { if (g.visible) { g.visible = false; corpo = null; alerta = 0; vis = null; } return; } if (!(dt > 0)) return;
    if (!T) montar(); { const B = Missoes.base; if (P !== corpo || (B.c === P && !B.pista) !== comBase) { comBase = B.c === P && !B.pista; u.copy(s.radial); trocar(P); } } g.visible = true; t += dt; n0++; g.position.copy(P.mesh.position).add(off); eu.copy(s.pos).sub(g.position); if (eu.lengthSq() > 4e7) { off.add(eu); g.position.add(eu); for (const n of [...NAVES, ...T.tiros, ...T.fumos]) n.p.sub(eu); if (vis) vis.p.sub(eu); eu.set(0, 0, 0); } // só muda a origem das contas
    cen.copy(P.mesh.position).sub(g.position); u.copy(s.radial); a.copy(s.nose).addScaledVector(u, -s.nose.dot(u)); if (a.lengthSq() < .01) a.copy(f); f.copy(a).normalize(); l.crossVectors(f, u).normalize();
    if (alerta > 0) { if (!avisou && NAVES[0].on && NAVES[0].p.distanceTo(eu) < 90) { avisou = true; Boosts.mostrar('PATRULHA · voe com calma'); } calma = s.speed < 65 ? calma + dt : 0; alerta -= dt; if (calma > 4 || alerta <= 0) { if (avisou) Boosts.mostrar('patrulha · pode seguir'); alerta = 0; for (const n of NAVES.slice(0, 2)) { n.est = 'passeio'; n.rumo.copy(f).addScaledVector(l, n.lado * 2).normalize(); n.t = 20; } } }
    const guerra = Cenas.tipo === 'guerra'; if (guerra) { for (const s of T.luz) s.visible = false; for (const k of NOMES) T.M[k].visible = false; T.tiro.visible = T.fumo.visible = T.porto.visible = T.marco.visible = false; } else { T.tiro.visible = T.fumo.visible = T.porto.visible = true; encontros(dt); naves(dt, false); }
  }
  return { visitar, retrato, via, get vis() { return vis; }, quadro, get vidas() { return VD; }, get pista() { return pista; }, get arena() { return arena; }, apartar, get briga() { return briga; }, NAVES, get T() { return T; }, alertar(s = 26) { if (alerta > 0) return; alerta = s; calma = 0; avisou = false; }, get alerta() { return alerta; } };
})();
