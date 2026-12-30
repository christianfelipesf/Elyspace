'use strict';
/* ============================================================
   MÓDULO: Povo — quem vive por aí. Ninguém existe por causa do jogador: cada nave tem trabalho, rota e hora; ninguém machuca a nave.
   CASCOS (js/visita.js, desenhados por js/frota.js): sete — humanos (viatura, cargueiro, corredor) e de outros povos (disco, foice, agulha) — com luzes próprias que acendem à noite.
   ONDE: cada mundo tem a sua gente. Na Terra só naves da Terra (um visitante de fora é raro); na Lua e em Marte passa um ou outro; longe do Sol
   há mais; em outra estrela quase todos são de lá. O trânsito pesado fica na RODOVIA: um anel de balizas e quatro faixas acima de alguns mundos.
   VIDAS: cada mundo tem portos, e cargueiros e ônibus vão de um a outro, descem, esperam e voltam. A posição é função do relógio: elas
   seguem viagem com ou sem alguém olhando, e só as próximas são desenhadas. CORRIDA: um circuito de balizas num lugar fixo do mundo.
   BRIGA: duas naves disputam um ponto fixo até uma fugir soltando fumaça. PATRULHA: persegue o contrabandista que cruza o céu, prende e leva;
   só vem até o jogador se ele bater ou destruir um mundo.
   VISITA: quem passa a missão chega voando e para ao lado da nave na base (js/visita.js); o rosto é desenhado aqui (retrato).
   ============================================================ */
const Povo = (() => {
  const { scene, coarse } = Cena, V = () => new THREE.Vector3(), { clamp } = Utils, r = Math.random, rr = (a, b) => a + r() * (b - a);
  const NN = 5, ND = coarse ? 14 : 48, NP = 18, NT = coarse ? 10 : 24, NF = coarse ? 10 : 26, g = new THREE.Group(); g.visible = false; scene.add(g);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e1 = V(), a = V(), b = V(), c = V(), O = V(), eu = V(), u = V(), f = V(), l = V(), cen = V(), off = V(), cor = new THREE.Color();
  let T = null, S = null, corpo = null, t = 0, alerta = 0, calma = 0, avisou = false, n0 = 0;
  const NAVES = [], CORES = { policia: 0xffffff, fora: 0xb8372a, civil: [0xe0c36a, 0x8fb7c9, 0xc9886a, 0x9dbb8a, 0xd8d8d2, 0xa08cc0] };
  // peças do porto e das balizas: [geometria, cor, brilho próprio]. Os cascos das naves ficam em js/visita.js e são desenhados por js/frota.js
  const pc = (G, k, lz) => [G.index ? G.toNonIndexed() : G, k, lz ? 2.6 : 1], cx = (w, h, d, x, y, z, k, lz) => pc(new THREE.BoxGeometry(w, h, d).translate(x, y, z), k, lz), bola = (sx, sy, sz, x, y, z, k, lz) => pc(new THREE.SphereGeometry(1, 12, 8).scale(sx, sy, sz).translate(x, y, z), k, lz);
  const roda = (n, fn) => Array.from({ length: n }, (_, i) => fn(i / n * Math.PI * 2)), W = 0xffffff, ESC = 0x2a323c;
  const PESADAS = ['cargueiro', 'cargueiro', 'onibus'], RAPIDAS = ['corredor', 'corredor', 'onibus'], HUM = ['cargueiro', 'corredor', 'onibus'], ALI = ['disco', 'foice', 'agulha'];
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
    Reflexo.rico(mat, 'geral'); for (let i = 0; i < NN; i++) { const papel = i < 2 ? 'policia' : i === 2 ? 'fora' : 'duelo'; NAVES.push({ papel, forma: papel === 'policia' ? 'viatura' : papel === 'fora' ? 'corredor' : 'cargueiro', cor: new THREE.Color(papel === 'duelo' ? CORES.civil[i % 6] : CORES[papel]), p: V(), v: V(), rumo: V(), est: 'passeio', t: rr(3, 12), h: 100, vel: rr(60, 110), ph: r() * 9, on: false, dano: 0, espera: rr(25, 70), lado: i & 1 ? 1 : -1 }); }
    const tiro = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.5, 0), new THREE.MeshBasicMaterial({ fog: false }), NT); tiro.frustumCulled = false; g.add(tiro); for (let i = 0; i < NT; i++) tiro.setColorAt(i, cor.set(W));
    const fumo = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: 0x4a4744, emissive: 0x141210, transparent: true, opacity: .6, depthWrite: false, fog: false }), NF); fumo.frustumCulled = false; g.add(fumo);
    // sirenes: dois pontos de luz por viatura
    const cv = document.createElement('canvas'); cv.width = cv.height = 32; const x = cv.getContext('2d'), gr = x.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, '#fff'); gr.addColorStop(.3, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32); const tx = new THREE.CanvasTexture(cv);
    const luz = [0xff2a2a, 0x2a6bff, 0xff2a2a, 0x2a6bff].map(k => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, color: k, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); s.visible = false; g.add(s); return s; });
    T = { luz, tiro, fumo, tiros: Array.from({ length: NT }, () => ({ v: 0, p: V(), d: V() })), fumos: Array.from({ length: NF }, () => ({ v: 0, p: V() })), it: 0, jf: 0 };
    const porto = new THREE.InstancedMesh(casco([pc(new THREE.CylinderGeometry(24, 26, 3, 10), 0x5a646e), pc(new THREE.CylinderGeometry(3, 5, 60, 6).translate(0, -30, 0), ESC), cx(7, 12, 7, 0, 7, 21, 0xc9d0d6), cx(7.4, 1.4, 7.4, 0, 10, 21, 0xffdf9a, 1), ...roda(8, w => bola(.7, .7, .7, Math.cos(w) * 23, 2, Math.sin(w) * 23, 0x7fe3ff, 1))]), mat, NP); porto.frustumCulled = false; g.add(porto);
    const marco = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: 0xffb03a, fog: false }), 16); marco.frustumCulled = false; g.add(marco); T.porto = porto; T.marco = marco;
    if (Cena.ultra) g.traverse(o => o.layers.set(1)); T.F = Frota.nova(g, ND);
  }
  const lugar = (z, x, y, o) => o.copy(eu).addScaledVector(f, z).addScaledVector(l, x).addScaledVector(u, y);
  const cima = (p, o) => o.copy(p).sub(cen).normalize(), chao = p => { cima(p, e1); return p.distanceTo(cen) - S.superf(corpo, e1); };
  function virar(d, up, rolo) { m4.lookAt(O, d, up); q.setFromRotationMatrix(m4); if (rolo) { m4.makeRotationZ(rolo); q.multiply(qr.setFromRotationMatrix(m4)); } }
  const qr = new THREE.Quaternion();
  // ---------- vidas: o mundo inteiro, calculado pelo relógio ----------
  let comBase = false, VD = [], pista = null, arena = null; const po = V(), pd = V(), px = V();
  function dirDe(n, k, o) { const z = h01(n, k) * 2 - 1, w = h01(n, k + .5) * 6.2832, q = Math.sqrt(1 - z * z); return o.set(q * Math.cos(w), z, q * Math.sin(w)); }
  const topo = d => S.superf(corpo, d);
  // Mundo grande (escala real): as plataformas ficam na REGIÃO onde a nave está (raio de 14 400 u), sorteadas pelo endereço dela; longe dali, outra região
  const REG = 14400, reg = V(), regX = V(), regY = V(), grande = P => P.R > REG; let semReg = 0;
  function regiao(P) { const L = REG * 1.5 / P.R; reg.copy(S.radial).divideScalar(L).round(); semReg = Utils.hash(reg.x * 7 + reg.z * 131, reg.y * 13 + 5) * 60000 | 0; reg.normalize(); regX.crossVectors(reg, Math.abs(reg.y) < .9 ? eixo : EIX).normalize(); regY.crossVectors(reg, regX); }
  function dirPorto(P, n, k, o) { if (!grande(P)) return dirDe(n, k, o); const w = h01(n, k) * 6.2832, d = Math.sqrt(h01(n, k + .5)) * REG / P.R; return o.copy(reg).addScaledVector(regX, Math.cos(w) * d).addScaledVector(regY, Math.sin(w) * d).normalize(); }
  function trocar(P) { // povoa o mundo onde a nave chegou. Lugares e rotas saem do nome dele: sempre os mesmos
    corpo = P; off.copy(S.pos).sub(P.mesh.position); for (const n of NAVES) n.on = false; briga = null; for (const k of [...T.tiros, ...T.fumos]) k.v = 0; let n = 7; for (const x of P.nome) n = n * 31 + x.charCodeAt(0) & 65535; if (grande(P)) { regiao(P); n = n + semReg & 65535; } const EA = grande(P) ? P.R / REG : 1;
    const G = gente(P), B = Missoes.base, base = B.c === P ? B.d : null, portos = []; for (let i = 0, k = 0; portos.length < NP && k < 90; k++) { const d = dirPorto(P, n, k * 3 + 11, V()); if (base && k < 2) { px.crossVectors(base, Math.abs(base.y) < .9 ? eixo : px.set(1, 0, 0)).normalize(); d.copy(base).addScaledVector(px, (k ? -1 : 1) * 650 / P.R).normalize(); } if (base && d.angleTo(base) * P.R < 420 || S.radial.angleTo(d) * P.R < 420 || portos.some(p => p.angleTo(d) * P.R < 500)) continue; portos.push(d); i++; }
    T.portos = portos; T.porto.count = portos.length; T.alt = portos.map(topo); const N = Math.round(clamp(G.n * 4 * Math.min(P.R, REG) ** 2 / 2.34e7, 8, coarse ? 46 : 120)); VD = []; const fila = portos.map(() => 0);
    for (let i = 0; i < N; i++) { const w = n + i * 53, ali = h01(w, 1) < G.fora, L = ali ? ALI : ['cargueiro', 'cargueiro', 'onibus', 'onibus', 'corredor'], p = h01(w, 3) * portos.length | 0; let q2 = -1, m = 9; for (let j = 0; j < portos.length; j++) { const a = portos[p].angleTo(portos[j]) * EA, x = Math.abs(a - .25 - h01(w, 4) * .9); if (j !== p && a < 2.6 && x < m) { m = x; q2 = j; } } if (q2 < 0) continue;
      const an = portos[p].angleTo(portos[q2]), forma = L[h01(w, 2) * L.length | 0], vel = { cargueiro: 32, onibus: 46, corredor: 74, disco: 44, foice: 60, agulha: 52 }[forma], D = an * P.R; VD.push({ forma, p, q: q2, an, D, T: D / vel, w: (forma === 'cargueiro' ? 20 : 10) + h01(w, 5) * 22, C: 90 + h01(w, 6) * 240, ph: h01(w, 7) * 9e3, cor: new THREE.Color(CORES.civil[h01(w, 8) * 6 | 0]), lado: (h01(w, 9) - .5) * 30, y: null, d: 9e9, i, vp: fila[p]++, vq: fila[q2]++ }); }
    const no = (k, lado) => { const o = V(); if (base) o.copy(S.radial).lerp(base, k).normalize(); else dirPorto(P, n, 5 + k, o); px.crossVectors(o, base || eixo).normalize(); return o.addScaledVector(px, lado / P.R).normalize(); }; // no caminho da missão, mas de lado: dá para ver sem atrapalhar
    pista = calmo() ? null : { d: no(.45, 620), ra: 330, ys: [], pts: [] }; if (pista) { pista.x = V().crossVectors(pista.d, eixo).normalize(); pista.z = V().crossVectors(pista.d, pista.x); let m = topo(pista.d); for (let i = 0; i < 8; i++) m = Math.max(m, topo(ponto(i / 8 * 6.2832, 0, 0, pd).normalize())); pista.R = m + 95; }
    arena = naTerra() || calmo() ? null : { d: no(.72, -560), fim: false }; if (arena) { arena.R = topo(arena.d) + 190; const [x, y] = [NAVES[3], NAVES[4]]; x.forma = 'corredor'; y.forma = um(ALI); /* cargueira não briga: não tem agilidade para isso */ }
  }
  const eixo = new THREE.Vector3(0, 1, 0), EIX = new THREE.Vector3(1, 0, 0);
  const ponto = (w, lado, y, o) => { const k = (pista.ra + lado) / corpo.R; return o.copy(pista.d).addScaledVector(pista.x, Math.cos(w) * k).addScaledVector(pista.z, Math.sin(w) * k).normalize().multiplyScalar((pista.R || corpo.R) + y); }; // do centro do mundo
  const por = (forma, p, cr, o, dt) => { Passagem.ouvir(o, l0.copy(p).add(g.position), forma); T.F.por(forma, p, og, e1, pd, cr, o, dt, eu); }; // e1: nariz · pd: para cima
  function vidas(dt) {
    const rel = b.copy(eu).sub(cen).clone(), ALC = coarse ? 1900 : 3000;
    for (let i = 0; i < T.portos.length; i++) { const d = T.portos[i]; po.copy(d).multiplyScalar(T.alt[i] + 12); q.setFromUnitVectors(eixo, d); T.porto.setMatrixAt(i, m4.compose(c.copy(po).add(cen), q, es.setScalar(po.distanceTo(rel) < 6000 ? 1 : 0))); } T.porto.instanceMatrix.needsUpdate = true;
    for (const k of VD) { if (k.d > ALC * 1.6 && (n0 + k.i) % 20) continue; // longe: confere três vezes por segundo
      const ciclo = 2 * (k.T + k.w), x = (tv + k.ph) % ciclo, volta = x >= k.T + k.w, y = volta ? x - k.T - k.w : x, anda = y < k.T, A = T.portos[volta ? k.q : k.p], Z = T.portos[volta ? k.p : k.q], e = anda ? y / k.T : 1, f0 = e - Math.sin(e * 6.2832) / 6.2832 * .9, s = Math.sin(k.an), wa = Math.sin((1 - f0) * k.an) / s, wb = Math.sin(f0 * k.an) / s;
      pd.copy(A).multiplyScalar(wa).addScaledVector(Z, wb).normalize(); px.crossVectors(A, Z).normalize(); const perfil = clamp(Math.min(f0, 1 - f0) * k.D / 420, 0, 1), sobe = perfil * perfil * (3 - 2 * perfil); pd.addScaledVector(px, k.lado * (volta ? -1 : 1) * sobe / corpo.R * 2).normalize(); const V1 = f0 < .5 !== volta, vg = V1 ? k.vp : k.vq; { const D = V1 ? T.portos[k.p] : T.portos[k.q], w = (vg % 5) * 1.2566 + (vg / 5 | 0) * .6, z = (1 - sobe) * 40 / corpo.R; po.crossVectors(D, Math.abs(D.y) < .95 ? eixo : EIX).normalize(); e1.crossVectors(D, po); pd.addScaledVector(po, Math.cos(w) * z).addScaledVector(e1, Math.sin(w) * z).normalize(); } // cada nave tem a sua vaga em volta do porto
      k.d = po.copy(pd).multiplyScalar(corpo.R).distanceTo(rel); if (k.d > ALC) { k.y = null; continue; }
      if (k.y === null || (n0 + k.i) % 8 === 0) { k.a = topo(pd); if (k.y === null) k.y = k.a; } k.y += (k.a - k.y) * Math.min(1, dt * 1.5); const alt = Math.max(k.y, k.a + 25 * sobe), novo = k.vis !== n0 - 1, ch = T.alt[f0 < .5 ? (volta ? k.q : k.p) : (volta ? k.p : k.q)], R0 = Utils.lerp(ch + 16 + (vg / 5 | 0) % 4 * 17, alt + k.C, sobe); k.vis = n0; k.r = novo ? R0 : k.r + (R0 - k.r) * Math.min(1, dt * 1.3); // sobe e desce sem degraus
      e1.crossVectors(px, pd).normalize(); if (!anda) { const w = (y - k.T) / k.w; e1.applyAxisAngle(pd, Math.PI * Utils.suave(.12, .9, w)); } else { const g = perfil < 1 ? 6 * perfil * (1 - perfil) * (k.C / 420) * (f0 < .5 ? 1 : -1) * .5 : 0; e1.addScaledVector(pd, g).normalize(); } por(k.forma, po.copy(pd).multiplyScalar(k.r).add(cen), k.cor, k, dt); }
    T.marco.visible = !!pista && ponto(0, 0, 0, po).distanceTo(rel) < 5000; if (T.marco.visible) { // circuito
      for (let i = 0; i < 16; i++) { const w = (i >> 1) / 8 * 6.2832; T.marco.setMatrixAt(i, m4.compose(ponto(w, i & 1 ? 46 : -46, 0, po).add(cen), q.identity(), es.setScalar(3.4))); } T.marco.instanceMatrix.needsUpdate = true;
      for (let j = 0; j < 4; j++) { const w = tv * .25 + Math.sin(tv * .13 + j * 1.9) * .3 - j * .1, lado = (j - 1.5) * 17 + Math.sin(tv * .5 + j * 2) * 7, y = Math.sin(tv * .8 + j * 1.3) * 7; ponto(w, lado, y, po); ponto(w + .03, lado, y, e1).sub(po).normalize(); pd.copy(po).normalize(); por(j === 3 && gente(corpo).fora > .3 ? 'foice' : 'corredor', po.add(cen), CORRE[j], CO[j], dt); } }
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
    b.copy(n.p).sub(eu); const d = b.length(); if (d < 14) a.addScaledVector(b, 1.5 / (d || 1)); a.normalize(); e1.copy(n.v).normalize(); l0.crossVectors(e1, c); const A = Frota.AGIL[n.forma], an = Math.acos(clamp(e1.dot(a), -1, 1)); n.om = (n.om || 0) + (Math.min(an * gira, A.giro) - (n.om || 0)) * Math.min(1, 4 * dt); if (an > 1e-4) { if (an > 3.1) e1.addScaledVector(l0, .05).normalize(); e1.lerp(a, Math.min(1, n.om * dt / an)).normalize(); } const vv = n.v.length(); n.v.copy(e1).multiplyScalar(vv + clamp((v - vv) * 1.2, -A.a, A.a) * dt); /* cada casco vira e acelera só o que o peso dele deixa */ n.p.addScaledVector(n.v, dt); return d;
  }
  const l0 = V(), og = V();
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
  const visitar = de => Visita.chamar(de); // a nave de quem passa a missão: js/visita.js
  // ---------- rodovia: anel de balizas com quatro faixas; tudo é função do tempo, sem cabeça nem memória ----------
  const via = new THREE.Group(); via.visible = false; scene.add(via); let R = null, tv = 0; const VX = V(), VY = V(), VZ = V(), VL = coarse ? 1700 : 2800, NV = coarse ? 14 : 44, NBZ = coarse ? 56 : 120;
  const h01 = (n, k) => { const x = Math.sin(n * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
  function montarVia() {
    const bz = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ fog: false }), NBZ); bz.frustumCulled = false; bz.setColorAt(0, cor.set(W)); via.add(bz); if (Cena.ultra) via.traverse(o => o.layers.set(1)); R = { F: Frota.nova(via, NV), bz, chave: '' };
  }
  function rodovia(s, P, dt) {
    const G = P && P.nome && !P.sol && P.ativo !== false && !P.morre && !s.uni && !s.cena && !s.hiper && s.started ? gente(P) : null, H = P ? grande(P) ? 340 : clamp(P.R * .5, 800, 2400) : 0;
    if (!G || !G.via || s.alt > H + 6000 + (R && R.H || 0) || s.mar || Cenas.tipo === 'guerra') { via.visible = false; return; }
    if (!T) montar(); if (!R) montarVia(); const B = Missoes.base, ch = P.nome + (B.c === P ? '*' : ''); if (R.chave === ch && B.c !== P && grande(P) && !via.visible && via.position.distanceTo(s.pos) > 60000) R.chave = ''; // passa por cima da base da missão: quem pousa vê o trânsito
    if (R.chave !== ch) { R.chave = ch; let n = 0; for (const x of P.nome) n = n * 31 + x.charCodeAt(0) & 65535; if (B.c === P) { VX.copy(B.d); if (grande(P)) { VZ.set(h01(n, 4) - .5, h01(n, 5) - .5, h01(n, 6) - .5).cross(VX).normalize(); VX.addScaledVector(VZ, 470 / P.R); } } /* ao lado da base: de lá se vê o trânsito inteiro */ else if (grande(P)) VX.copy(s.radial).addScaledVector(VZ.set(h01(n, 1) - .5, h01(n, 2) - .5, h01(n, 3) - .5), 9000 / P.R); /* passa perto de onde a nave chegou */ else VX.set(h01(n, 1) - .5, h01(n, 2) - .5, h01(n, 3) - .5); VX.normalize(); VZ.set(h01(n, 4) - .5, h01(n, 5) - .5, h01(n, 6) - .5).cross(VX).normalize(); VY.crossVectors(VZ, VX);
      let topo = P.R; if (grande(P)) for (let i = -12; i <= 12; i++) topo = Math.max(topo, s.superf(P, a.copy(VX).addScaledVector(VY, i * 260 / P.R).normalize())); R.H = topo - P.R; } // acima do morro mais alto do trecho
    const Rv = P.R + H + (R.H || 0); a.copy(s.pos).sub(P.mesh.position); const th = Math.atan2(a.dot(VY), a.dot(VX)), s0 = th * Rv; cen.copy(VX).multiplyScalar(Math.cos(th) * Rv).addScaledVector(VY, Math.sin(th) * Rv); via.visible = a.distanceTo(cen) < VL * 2.2; if (!via.visible) return; via.position.copy(P.mesh.position).add(cen); eu.copy(a).sub(cen);
    const no = (x, lado, alto, o) => { const w = x / Rv, k = Math.cos(w), z = Math.sin(w); o.copy(VX).multiplyScalar(k * (Rv + alto)).addScaledVector(VY, z * (Rv + alto)).addScaledVector(VZ, lado).sub(cen); return e1.copy(VX).multiplyScalar(-z).addScaledVector(VY, k); }, volta = Rv * Math.PI * 2;
    R.F.comecar(tv); const F = coarse ? 2 : 4, K = Math.round(volta / (coarse ? 260 : 210)), E = volta / K;
    for (let j = 0; j < F; j++) { const sen = j % 2 ? -1 : 1, corre = sen * (j < 2 ? 78 : 118) * tv, i0 = Math.ceil((s0 - VL - corre) / E), i1 = Math.floor((s0 + VL - corre) / E);
      for (let i = i0; i <= i1; i++) { const n = ((i % K) + K) % K + j * 7919, x = h01(n, 1); if (x < .22) continue; const ali = h01(n, 2) < G.via, l = ali ? j < 2 ? ALI : ['foice', 'agulha'] : j < 2 ? PESADAS : RAPIDAS, k = l[h01(n, 3) * l.length | 0]; // as pesadas vão na faixa lenta
        no(i * E + corre + (h01(n, 4) - .5) * E * .6, sen * (j < 2 ? 32 : 66) + (h01(n, 5) - .5) * 12, (h01(n, 6) - .5) * 22, b); if (b.distanceTo(eu) < 560) Passagem.ouvir(VO[n] || (VO[n] = {}), l0.copy(b).add(via.position), k); c.copy(b).add(cen).normalize(); e1.multiplyScalar(sen); R.F.por(k, b, cen, e1, c, cor.set(CORES.civil[h01(n, 7) * 6 | 0]), VO[n] || (VO[n] = {}), dt, eu); } }
    R.F.terminar();
    const KB = Math.round(volta / (VL * 4 / NBZ)), EB = volta / KB, ib = Math.round(s0 / EB) - (NBZ >> 2), onda = Math.floor(tv * 6); q.identity(); // luzes que correm no sentido de cada lado
    for (let i = 0; i < NBZ; i++) { const lado = i % 2 ? -1 : 1, k = ib + (i >> 1), z = ((k - onda * lado) % 8 + 8) % 8; no(k * EB, lado * 96, 0, b); const d = b.distanceTo(eu); R.bz.setMatrixAt(i, m4.compose(b, q, es.setScalar(clamp(d / 230, 1.6, 9) * (z ? .7 : 1.25)))); R.bz.setColorAt(i, cor.set(z ? lado > 0 ? 0x2f9fd0 : 0xd07a2f : W)); } R.bz.instanceMatrix.needsUpdate = true; R.bz.instanceColor.needsUpdate = true;
  }
  // ---------- rosto de quem passa a missão ----------
  // pintado em camadas: volume da cabeça, luz fria de um lado, olheiras, vincos e pálpebras pesadas. Só a Nara, que recebe quem começa, tem um rosto leve
  // expressão: bi/bo ponta de dentro/de fora da sobrancelha (para baixo é +) · op olho aberto · mc canto da boca (para baixo é +) · ma boca aberta · t cansaço · as uma sobrancelha mais alta
  const EXPR = { neutro: { bi: 0, bo: 0, op: .55, mc: 0, ma: 0, t: .3 }, serio: { bi: 3, bo: -1, op: .4, mc: 1.4, ma: 0, t: .5 }, preocupado: { bi: -5, bo: 2, op: .65, mc: 2.6, ma: 0, t: .5 }, bravo: { bi: 6.5, bo: -3, op: .3, mc: 3, ma: 0, t: .45 }, surpreso: { bi: -7, bo: -6, op: 1.1, mc: 0, ma: 4.5, t: .2 },
    triste: { bi: -5, bo: 4, op: .25, mc: 4, ma: 0, t: .7 }, cansado: { bi: 0, bo: 2.5, op: 0, mc: 1.2, ma: 0, t: 1 }, leve: { bi: -1, bo: -1, op: .6, mc: -3.2, ma: 0, t: .2 }, atento: { bi: -2, bo: -3, op: .8, mc: 0, ma: 1.6, t: .25 }, duvida: { bi: 1, bo: -1, op: .45, mc: .6, ma: 0, t: .35, as: 6 } };
  function retrato(cv, de, ex) {
    const X0 = EXPR[ex] || EXPR.neutro;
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
        mole(3.5, () => { for (const s of [-1, 1]) { el(128 + s * 24, 108, 17, 11, esc(P, L ? .26 : .36 + .2 * X0.t)); if (!L) el(128 + s * 24, 122, 13, 5, mix(P, '#3a1f38', (.2 + .4 * X0.t) * (.8 + idade * .4))); } }); // órbitas e olheiras
        if (de.barba) mole(4, () => { x.globalAlpha *= de.barba; forma('M88 142 C92 180 110 196 128 196 C146 196 164 180 168 142 C160 158 148 156 128 154 C108 156 96 158 88 142 Z', esc(H, .2)); x.globalAlpha = 1; }); });
      for (const s of [-1, 1]) { const X = 128 + s * 24, op = X0.op, lv = L ? 103.4 - (op - .6) * 3 : 107.4 - 4 * op, ld = L ? 102.6 - (op - .6) * 3 : 106.8 - 4.2 * op, bi = X0.bi, bo = X0.bo - (s > 0 ? X0.as || 0 : 0); el(X, 110, 11, L ? 6.6 : 5.2 + op * 1.6, L ? '#e9e4dc' : '#b9b4ae'); el(X - 1, 110, L ? 5.6 : 4.9, L ? 5.6 : 4.9, de.olho || '#3b2a1e'); el(X - 1, 110, 2.3, 2.3, '#050505'); el(X + 1.4, 108.6, 1.2, 1.2, '#e8f0f8'); // o olhar para baixo da pálpebra pesada
        forma(`M${X - 14} 111 C${X - 8} ${101 - s * .5} ${X + 8} ${101 + s * .5} ${X + 14} 111 C${X + 7} ${lv} ${X - 7} ${lv} ${X - 14} 111 Z`, esc(P, s < 0 ? .5 : .28)); risco(`M${X - 13} 110.6 C${X - 6} ${ld} ${X + 6} ${ld} ${X + 13} 110.6`, '#17100d', L ? 2.8 : 1.8); risco(`M${X - 11} 113 C${X - 4} 116.6 ${X + 5} 116.6 ${X + 11} 113`, esc(P, .6), 1.1); if (!L && X0.t > .4) risco(`M${X - 11} 121 C${X - 3} 126 ${X + 5} 126 ${X + 12} 120`, esc(P, .25 + .25 * X0.t), 1.4);
        if (L) risco(`M${X - s * 13} ${95 + bi * .6} C${X - s * 3} ${89 + bi * .4} ${X + s * 7} ${88 + bo * .6} ${X + s * 16} ${94 + bo * .6}`, esc(H, .1), 3.4); else risco(`M${X - s * 15} ${97 + bi} C${X - s * 4} ${93 + bi * .7} ${X + s * 6} ${92 + bo} ${X + s * 16} ${97.5 + bo}`, esc(H, .15), 4.4); }
      mole(1.6, () => { forma('M126 104 L118 140 L128 147 L130 104 Z', esc(P, .42)); el(134, 128, 3, 17, cla(P, .2)); }); el(121, 145, 3.4, 2, esc(P, .75), .3); el(135, 145, 3.2, 1.9, esc(P, .7), -.3); mole(1.4, () => el(129, 141, 7, 5, mix(P, '#8a3a30', .14)));
      if (L) { mole(.7, () => { forma('M110 164 C118 160 124 160.5 128 162 C132 160.5 138 160 146 164 C139 168 117 168 110 164 Z', mix(P, '#8a3434', .5)); forma('M111 165 C121 168 135 168 145 165 C139 176 117 176 111 165 Z', mix(P, '#b04c4a', .45)); }); risco('M108 162.6 C115 166.4 122 167.4 128 167.4 C134 167.4 141 166.4 148 162.6', '#3a1614', 1.6); risco('M105 160 C106 162 107 163 109 163.4 M151 160 C150 162 149 163 147 163.4', esc(P, .35), 1.6); }
      else { const c = X0.mc, o = X0.ma, cv1 = 166 + c, cv2 = 167.6 + c;
      risco('M110 146 C105 154 103 160 104 168', esc(P, .24 + .26 * X0.t), 1.1 + idade); risco('M146 146 C151 154 153 160 152 168', esc(P, .16 + .2 * X0.t), 1.1 + idade); // vincos
      if (X0.bi > 2) risco('M124 91 L122.6 100 M132.6 91 L134 100', esc(P, .4), 1.4); if (X0.bi < -3) risco('M108 80 C116 76 122 78 128 79 C134 78 140 76 148 80', esc(P, .26), 1.3); // testa franzida ou levantada
      mole(.8, () => { forma(`M112 ${cv1} C120 162 125 163.4 128 164.4 C131 163.4 136 162 144 ${cv1} C138 167 118 167 112 ${cv1} Z`, mix(P, '#5a2a2a', .5)); forma(`M114 ${cv1 + 1} C122 ${169 + o} 134 ${169 + o} 142 ${cv1 + 1} C137 ${174 + o * 1.5} 119 ${174 + o * 1.5} 114 ${cv1 + 1} Z`, mix(P, '#7a3c3a', .35)); });
      if (o) el(128, 167.4 + o * .4, 9, o, '#1d0c0b'); else risco(`M110 ${cv2} C118 ${165.4 - c * .25} 124 166.6 128 166.8 C132 166.6 138 ${165.4 - c * .25} 146 ${cv2}`, '#2a1512', 1.5);
      }
      if (idade > .55) { risco('M106 74 C118 71 138 71 150 74 M108 83 C120 80 136 80 148 83', esc(P, .3), 1.2); risco('M125 92 L124 101 M132 92 L133 101', esc(P, .45), 1.3); }
      const F2 = de.longo ? 'M74 112 C66 48 98 24 130 26 C168 26 192 54 182 112 C178 88 168 70 142 62 C118 72 88 70 74 112 Z' : de.careca ? '' : 'M76 100 C68 50 94 26 130 26 C164 26 188 48 180 100 C176 84 174 74 166 66 C146 58 110 58 92 68 C82 76 80 86 76 100 Z'; if (F2) { forma(F2, gx(70, 186, esc(H, .5), H, cla(H, .14))); dentro(F2, () => { for (let i = 0; i < 26; i++) risco(`M${84 + i * 4} 26 C${74 + i * 4.4} 50 ${70 + i * 4.8} 70 ${68 + i * 5} 96`, i % 3 ? esc(H, .35) : de.grisalho ? '#aab0b6' : cla(H, .12), 1); }); }
      if (de.fone) { risco('M72 118 C62 40 104 16 130 17 C160 17 194 44 184 118', '#12171e', 6); el(72, 122, 10, 17, '#1a212a'); el(184, 122, 10, 17, '#28323e'); risco('M74 136 C78 160 92 172 106 173', '#12171e', 3); el(108, 173, 5, 3, '#12171e'); }
      if (de.cicatriz) risco('M158 96 L164 132', mix(P, '#f2c4b0', .45), 2);
    } else if (de.povo === 'disco') { const P = '#5d8f84';
      forma('M26 256 C40 216 88 208 108 196 L148 196 C168 208 216 216 230 256 Z', gx(26, 230, '#0e2724', '#25504a')); forma('M110 170 L146 170 L152 212 L104 212 Z', gx(104, 152, '#1f4640', '#4b7a70'));
      const c = 'M128 26 C184 26 200 72 190 106 C182 142 150 184 128 186 C106 184 74 142 66 106 C56 72 72 26 128 26 Z'; forma(c, gx(60, 196, '#20443e', P, '#9cc4b8')); dentro(c, () => { mole(8, () => { el(128, 60, 34, 18, '#8fb9ad'); el(92, 150, 16, 26, '#1f423c', .5); el(162, 152, 12, 22, '#35625a', -.5); }); mole(5, () => { el(99, 116, 24, 28, '#1b3a35', -.5); el(157, 116, 24, 28, '#2a524a', .5); }); for (let i = 0; i < 26; i++) el(84 + h01(i, 1) * 90, 36 + h01(i, 2) * 38, 1 + h01(i, 3) * 3, 1 + h01(i, 4) * 2, '#3f6f6555'); risco('M92 62 C112 54 144 54 164 62 M98 74 C116 67 140 67 158 74', '#35625a', 1.6); });
      for (const s of [-1, 1]) { x.save(); x.translate(128 + s * 29, 116); x.rotate(-s * .5); el(0, 0, 14, 22, '#04080a'); mole(2, () => el(4, 8, 5, 9, '#1c3b40')); el(3, -6, 2.4, 4, '#a9c9cf'); { const k = -11 + (.55 - X0.op) * 12, w = X0.bi * s * .9; forma(`M-16 ${-4 - w} C-12 -26 12 -26 16 ${-4 + w} C8 ${k + w * .5} -8 ${k - w * .5} -16 ${-4 - w} Z`, s < 0 ? '#2f5a52' : '#6d9c90'); } x.restore(); risco(`M${128 + s * 16} 140 C${128 + s * 24} 147 ${128 + s * 36} 143 ${128 + s * 44} 132`, '#2a524a', 2); }
      el(123, 148, 1.8, 3, '#16302b'); el(133, 148, 1.8, 3, '#16302b'); if (X0.ma) el(128, 166, 7, 2 + X0.ma * .8, '#0d1f1b'); else risco(`M112 ${166 + X0.mc * 1.3} C120 ${165 - X0.mc * .6} 136 ${165 - X0.mc * .6} 144 ${166 + X0.mc * 1.3}`, '#16302b', 2.2);
    } else if (de.povo === 'foice') {
      forma('M18 256 C34 206 92 208 128 200 C164 208 222 206 238 256 Z', gx(18, 238, '#150c22', '#3a2658'));
      const c = 'M128 196 C104 178 66 130 60 92 C52 66 34 44 20 24 C52 32 82 48 96 58 C110 48 146 48 160 58 C174 48 204 32 236 24 C222 44 204 66 196 92 C190 130 152 178 128 196 Z'; forma(c, gx(20, 236, '#2a1a42', '#5b4182', '#8a6fb0')); dentro(c, () => { mole(7, () => { el(90, 140, 18, 34, '#21143a', .5); el(128, 84, 26, 16, '#8d74b2'); el(166, 142, 12, 28, '#3b2860', -.5); }); for (let i = 0; i < 7; i++) risco(`M${108 - i * 2} ${66 + i * 5} C${120} ${60 + i * 5} ${136} ${60 + i * 5} ${148 + i * 2} ${66 + i * 5}`, '#3b286077', 1.6); risco('M60 92 C52 66 34 44 20 24 M196 92 C204 66 222 44 236 24', '#a68cc9', 1.5); });
      for (const [X, Y, g, k] of [[97, 120, .4, 1], [159, 120, -.4, 1], [128, 98, 0, .8]]) { x.save(); x.translate(X, Y); x.rotate(g); x.scale(k, k); mole(3, () => el(0, 2, 20, 12, '#1b1030')); el(0, 0, 14, 4.6 + 3.4 * X0.op, '#b99a4c'); el(0, 0, 2.2 + X0.op * 1.2, 4 + 3.4 * X0.op, '#0c0614'); el(3, -2, 1.4, 1.4, '#fff3cf'); { const w = X0.bi * .8 * Math.sign(-g), k = -1 - 3.6 * X0.op; forma(`M-16 ${1 + w} C-8 -12 8 -12 16 ${1 - w} C8 ${k - w * .4} -8 ${k + w * .4} -16 ${1 + w} Z`, '#46306c'); } x.restore(); }
      risco('M128 130 L128 156 M118 ' + (167 + X0.mc) + ' C124 ' + (166 - X0.mc * .6) + ' 132 ' + (166 - X0.mc * .6) + ' 138 ' + (167 + X0.mc), '#1e1234', 2.4);
    } else {
      forma('M44 256 L92 206 L164 206 L212 256 Z', gx(44, 212, '#1d130c', '#4a3322')); const l = [['M128 14 L78 104 L128 100 Z', '#6f7f90'], ['M128 14 L178 104 L128 100 Z', '#aebccb'], ['M78 104 L128 100 L128 218 Z', '#46535f'], ['M178 104 L128 100 L128 218 Z', '#7d8c9b'], ['M78 104 L104 142 L128 218 Z', '#333e49'], ['M178 104 L154 142 L128 218 Z', '#63717f']]; for (const [d, k] of l) forma(d, k); risco('M128 14 L128 218 M78 104 L128 100 L178 104', '#d5dfe855', 1.4); risco('M112 40 L118 70 L108 92 M150 130 L142 156 L148 176', '#1c242c', 1.8); // cristal velho, trincado
      mole(6, () => el(128, 112, 34, 6, '#c25a1e')); el(128, 112, 27 - X0.bi * .8, 2 + 2.4 * X0.op, X0.bi > 4 ? '#ff7a4a' : X0.mc > 2 ? '#e0a070' : '#ffb070'); forma('M94 110 L162 110 L156 104 L100 104 Z', '#27313a');
    }
    x.globalAlpha = .05; for (let i = 0; i < 900; i++) { x.fillStyle = i & 1 ? '#fff' : '#000'; x.fillRect(h01(i, 8) * n, h01(i, 9) * n, 2, 2); } x.globalAlpha = 1; { const g = x.createRadialGradient(128, 118, 70, 128, 128, 185); g.addColorStop(0, '#0000'); g.addColorStop(1, '#000a'); x.fillStyle = g; x.fillRect(0, 0, n, n); }
  }
  function naves(dt, calar) {
    og.copy(cen).negate(); T.F.comecar(t); vidas(dt);
    for (let i = 0; i < NN; i++) { const n = NAVES[i];
      if (!n.on) { if (n.papel === 'duelo') continue; n.espera -= dt; if (alerta > 0 && n.papel === 'policia') { nascer(n); lugar(-260, n.lado * 120, 60, n.p); n.v.copy(f).multiplyScalar(S.speed + 60); } else if (n.espera <= 0 && !calar && !(n.papel === 'fora' && calmo()) && (n.papel !== 'policia' || NAVES[2].on || briga && briga.t > 40)) { nascer(n); if (n.papel === 'policia') n.p.copy((NAVES[2].on ? NAVES[2] : briga.a).p).addScaledVector(l, n.lado * 90).addScaledVector(f, 320); } }
      if (!n.on) continue;
      const [v, gi] = pensar(n, dt, i), d = mover(n, dt, i, v, gi, n.papel === 'fora' ? 28 : 45, n.papel === 'fora' ? 120 : 420); if (d > 2800) { n.on = false; if (briga && n.papel === 'duelo') { briga.a.on = briga.b.on = false; briga = null; } n.espera = n.papel === 'fora' ? rr(60, 140) : 0; }
      Passagem.ouvir(n, l0.copy(n.p).add(g.position), n.forma); if (i < 2 && n.est !== 'passeio') Passagem.sirene(l0); q.copy(T.F.por(n.forma, n.p, og, e1.copy(n.v).normalize(), cima(n.p, c), n.cor, n, dt, eu)); if (n.dano && (n0 + i) % 5 === 0) soltar(n.p);
      if (i < 2) { const liga = n.est !== 'passeio', k = Math.sin(t * 14 + i * 2) > 0; for (let j = 0; j < 2; j++) { const s = T.luz[i * 2 + j]; s.visible = liga; if (liga) { s.position.set(j ? .62 : -.62, 2.1, .4).applyQuaternion(q).add(n.p); s.scale.setScalar(k === !!j ? 7 : 1.2); } } } }
    T.F.terminar(); for (let i = 0; i < 2; i++) if (!NAVES[i].on) T.luz[i * 2].visible = T.luz[i * 2 + 1].visible = false;
  }
  function quadro(s, dt) { // s: o mesmo estado das missões
    if (dt > 0) tv += dt; rodovia(s, s.P, dt); S = s; const P = s.P, on = s.started && !s.uni && !s.cena && !s.hiper && P && P.nome && !P.sol && P.ativo !== false && !P.morre && s.alt < Math.min(1600, P.R * .9) && !s.mar;
    if (!on) { if (g.visible) { g.visible = false; corpo = null; alerta = 0; } return; } if (!(dt > 0)) return;
    if (!T) montar(); { const B = Missoes.base; if (P !== corpo || (B.c === P && !B.pista) !== comBase || grande(P) && !briga && !alerta && reg.angleTo(s.radial) * P.R > REG * 1.7) { comBase = B.c === P && !B.pista; u.copy(s.radial); trocar(P); } } g.visible = true; t += dt; n0++; g.position.copy(P.mesh.position).add(off); eu.copy(s.pos).sub(g.position); if (eu.lengthSq() > 4e7) { off.add(eu); g.position.add(eu); for (const n of [...NAVES, ...T.tiros, ...T.fumos]) n.p.sub(eu); eu.set(0, 0, 0); } // só muda a origem das contas
    cen.copy(P.mesh.position).sub(g.position); u.copy(s.radial); a.copy(s.nose).addScaledVector(u, -s.nose.dot(u)); if (a.lengthSq() < .01) a.copy(f); f.copy(a).normalize(); l.crossVectors(f, u).normalize();
    if (alerta > 0) { if (!avisou && NAVES[0].on && NAVES[0].p.distanceTo(eu) < 90) { avisou = true; Boosts.mostrar('PATRULHA · voe com calma'); } calma = s.speed < 130 ? calma + dt : 0; alerta -= dt; if (calma > 4 || alerta <= 0) { if (avisou) Boosts.mostrar('patrulha · pode seguir'); alerta = 0; for (const n of NAVES.slice(0, 2)) { n.est = 'passeio'; n.rumo.copy(f).addScaledVector(l, n.lado * 2).normalize(); n.t = 20; } } }
    const guerra = Cenas.tipo === 'guerra'; if (guerra) { for (const s of T.luz) s.visible = false; T.F.esconder(); T.tiro.visible = T.fumo.visible = T.porto.visible = T.marco.visible = false; } else { T.tiro.visible = T.fumo.visible = T.porto.visible = true; encontros(dt); naves(dt, false); }
  }
  return { visitar, retrato, via, get vis() { return Visita.vis; }, quadro, get vidas() { return VD; }, get pista() { return pista; }, get arena() { return arena; }, apartar, get briga() { return briga; }, NAVES, get T() { return T; }, alertar(s = 26) { if (alerta > 0) return; alerta = s; calma = 0; avisou = false; }, get alerta() { return alerta; } };
})();
