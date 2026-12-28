'use strict';
/* ============================================================
   MÓDULO: Minimapa — um painel no canto de baixo, à esquerda, irmão do HUD: mesmo fundo, borda, largura e letras, com um mapa plano dentro.
   CHÃO    o relevo em volta da nave com as cores de cada mundo, puxadas para o azul do painel, curvas de nível e estradas finas; mais alto ou mais rápido, mais alcance
   NUVENS  mundo sem chão (gigantes de gás, Sol): faixas de nuvem
   ÓRBITA  o globo embaixo da nave · ESPAÇO e DOBRA  os mundos em volta, com a distância em escala logarítmica
   A frente da nave é sempre para cima; o N na borda mostra o norte. Embaixo, o lugar e a distância até a missão.
   É um canvas 2D redesenhado poucas vezes por segundo; o relevo é medido aos poucos (ORC ms por quadro) e só de novo quando a nave anda.
   ============================================================ */
const Minimapa = (() => {
  const lite = Cena.lite || Cena.coarse, cru = !!Cena.cru, N = lite ? 22 : cru ? 26 : 32, MG = Math.ceil(N * .28) /* sobra: os cantos do mapa ficam mais longe que os lados */, M = N + MG * 2 + 1, ORC = lite ? .7 : 1.2, PASSO = lite || cru ? 90 : 50, ESC = [4000, 14000, 50000, 200000, 900000];
  const el = document.createElement('canvas'); el.id = 'mini'; el.hidden = true; el.setAttribute('role', 'button'); el.setAttribute('aria-label', 'minimapa: abrir o mapa'); document.body.appendChild(el); const x = el.getContext('2d');
  const V = () => new THREE.Vector3(), AM = '#ffc64a', { clamp } = Utils, sst = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  const TOM = { Terra: [95, 220, 255], Lua: [205, 214, 224], 'Vênus': [240, 200, 120], 'Mercúrio': [200, 176, 156], Marte: [240, 130, 84], Ceres: [180, 176, 166], 'Júpiter': [236, 190, 140], Saturno: [238, 218, 160], Urano: [150, 232, 236], Netuno: [96, 146, 255], 'Plutão': [226, 204, 180], 'Éris': [232, 230, 240], Sol: [255, 180, 60] };
  let S = null, tD = 0, grande = false, W = 0, H = 0, K = 0, cy = 0, ligado = true, nivel = 0, visivel = false, HM = 0;
  const ra = V(), eA = V(), eB = V(), eL = V(), eN = V(), v = V(), w = V(), fr = V(), eF = V(0, 0, 1), eR = V(1, 0, 0);
  // eixos do lugar: leste e norte; o mapa é um losango, com os lados nas diagonais (A: nordeste, B: noroeste)
  function eixos(d, A, B) { eL.set(0, 1, 0).cross(d); if (eL.lengthSq() < 1e-6) eL.set(1, 0, 0); eL.normalize(); eN.crossVectors(d, eL); A.copy(eL).add(eN).multiplyScalar(Math.SQRT1_2); B.copy(eN).sub(eL).multiplyScalar(Math.SQRT1_2); }
  // frente e direita da nave no plano do lugar: é assim que o mapa é visto
  function frente(U) { fr.set(0, 0, -1).applyQuaternion(S.q); v.copy(fr).addScaledVector(U, -fr.dot(U)); if (v.lengthSq() > .02) eF.copy(v); else eF.addScaledVector(U, -eF.dot(U)); if (eF.lengthSq() < 1e-6) eF.copy(eN); eF.normalize(); eR.crossVectors(eF, U).normalize(); }
  const X = a => W / 2 + a * K, Y = b => cy - b * K, rgb = (r, g, b) => 'rgb(' + (clamp(r, 0, 1) * 255 | 0) + ',' + (clamp(g, 0, 1) * 255 | 0) + ',' + (clamp(b, 0, 1) * 255 | 0) + ')';

  // ---------- RELEVO: quadrado de M x M alturas em volta de uma âncora. O novo é medido enquanto o antigo aparece
  // um ponto do mundo: altura, tipo (-1 água · 0 chão · acima de 0, quanto de cidade · -2 mata) e a cor que o chão tem no jogo
  const pC = [0, 0, 0]; let pH_ = 0, pQ_ = 0; const lum = v => Math.pow(clamp(v, 0, 1.4), .62), tinta = c => { pC[0] = lum(c[0]); pC[1] = lum(c[1]); pC[2] = lum(c[2]); }, mistura = (c, k) => { for (let i = 0; i < 3; i++) pC[i] += (lum(c[i]) - pC[i]) * k; };
  const NEVE = [.9, .94, 1], ROCHA = [.3, .28, .26], MAR = [.03, .14, .3], RASO = [.06, .34, .44], PRAIA = [.74, .66, .44];
  function ponto(rel, kk, a, b, c, alc) {
    const lat = Math.abs(b); pQ_ = 0; if (rel === 't') { const f = Planetas.campoTerra(a, b, c); pH_ = f.h * kk; if (f.v < .001 || f.lago > 0 || f.rio < .039 && alc < 20000) { pQ_ = -1; if (f.v < .001) pH_ = 0; tinta(lat > .9 ? NEVE : MAR); if (lat <= .9) mistura(RASO, f.v < .001 ? sst(-.12, 0, f.v) : .8); return; }
      tinta(Paisagem.corChao(lat, f.u)); mistura(PRAIA, 1 - sst(.004, .02, f.v)); mistura(ROCHA, sst(.45, .62, f.v) * .7); mistura(NEVE, Math.max(sst(.58, .72, f.v + Math.max(0, lat - .45) * .5), sst(.74, .84, lat))); if (f.cid > .15) pQ_ = f.cid; else if (f.v > .03 && f.v < .3 && f.u < .5 && lat < .72) pQ_ = -2; return; }
    if (!rel) { tinta([.5, .5, .5]); pH_ = 0; return; } const p = rel.S.pal, f = Planetas.campoDe(rel, a, b, c); pH_ = Planetas.alturaDe(rel, a, b, c) * kk; if (Planetas.aguaDe(rel, a, b, c)) { pQ_ = -1; tinta(p[12] || MAR); mistura(p[11] || RASO, sst(-.1, 0, f.v)); return; }
    const se = sst(.45, .72, f.u); tinta(lat < .5 ? p[0] : p[2]); mistura(lat < .45 ? p[5] : p[4], se); mistura(p[6], sst(.25, .5, f.v) * .55); mistura(p[7], sst(.5, .8, f.v) * .5); if (lat > (rel.S.cap || 2)) mistura(p[10], 1);
  }
  const nova = () => ({ c: null, d: V(), A: V(), B: V(), H: 0, h: new Float32Array(M * M), q: new Float32Array(M * M), c3: new Float32Array(M * M * 3), img: null, cur: null, z: null, k: 0, lo: 0, hi: 1, portos: [], fur: null }); let T = nova(), T2 = nova(), pend = false;
  const relDe = c => c === S.terra ? 't' : c.mesh.userData && c.mesh.userData.rel || null;
  function ancorar(c, d, alc) { T2.c = c; T2.d.copy(d); T2.H = alc; T2.k = 0; T2.lo = 1e9; T2.hi = -1e9; if (T.c === c && T.H === alc) { // anda um número inteiro de casas: as linhas da malha não pulam
      const cel = 2 * alc / N, R = c.R; v.copy(d).multiplyScalar(1 / Math.max(.2, d.dot(T.d))).sub(T.d).multiplyScalar(R); T2.d.copy(T.d).addScaledVector(T.A, Math.round(v.dot(T.A) / cel) * cel / R).addScaledVector(T.B, Math.round(v.dot(T.B) / cel) * cel / R).normalize(); }
    eixos(T2.d, T2.A, T2.B); T2.portos = c === S.terra && alc < 60000 ? Planetas.portosPerto(T2.d.x, T2.d.y, T2.d.z, 2).slice(0, 8) : []; T2.z = null; pend = true; }
  function medir() {
    const t = T2, c = t.c, R = c.R, cel = 2 * t.H / N, rel = relDe(c), kk = c.K || 1, fim = performance.now() + ORC, m0 = (M - 1) / 2;
    while (t.k < M * M) { const i = t.k % M, j = t.k / M | 0; w.copy(t.d).addScaledVector(t.A, (i - m0) * cel / R).addScaledVector(t.B, (j - m0) * cel / R).normalize(); ponto(rel, kk, w.x, w.y, w.z, t.H); const h = pH_, q = pQ_; t.c3.set(pC, t.k * 3);
      t.h[t.k] = h; t.q[t.k] = q; if (h < t.lo) t.lo = h; if (h > t.hi) t.hi = h; t.k++; if (!(t.k & 7) && performance.now() > fim) return; }
    if (!pinta(t, fim)) return; pend = false; T2 = T; T = t;
  }

  // ---------- ESTRADAS da Terra: um trecho por vez, guardados como direções no globo
  const vias = new Map(); let filaV = [];
  function pedirVias(d) {
    const ax = Math.abs(d.x), ay = Math.abs(d.y), az = Math.abs(d.z), q = ax >= ay && ax >= az ? 0 : ay >= az ? 1 : 2, R = S.terra.R, f = q * 2 + ((q === 0 ? d.x : q === 1 ? d.y : d.z) > 0 ? 0 : 1), b = (q === 0 ? d.y : q === 1 ? d.z : d.x) * R, c = (q === 0 ? d.z : q === 1 ? d.x : d.y) * R, L = 11500, r = T.H * 1.5; filaV = [];
    for (let e = 0; e < 3; e++) { const p = e === 1 ? c : b, t = e === 1 ? b : c, of = e ? 5750 : 0, o0 = e === 1 ? 0 : 5750; for (let n = Math.floor((p - r - of) / L); n <= Math.ceil((p + r - of) / L); n++) for (let m = Math.floor((t - r - o0) / L); m <= Math.floor((t + r - o0) / L); m++) { const k = f + ':' + e + ':' + n + ':' + m; if (!vias.has(k)) filaV.push([k, f, e, n, m, o0]); } }
    if (vias.size > 160) vias.clear();
  }
  function umaVia() { const [k, f, e, n, m, o0] = filaV.pop(), L = 11500, l = []; let p = null; for (let i = 0; i <= 23; i++) { const t = m * L + o0 + Math.min(i * 500, L - 1), d = Mundos.temRua(f, e, n, t) && Mundos.pontoRua(f, e, n, t); if (d) { if (!p) l.push(p = []); p.push(new THREE.Vector3(...d)); } else p = null; } vias.set(k, { l, e }); }

  // ---------- GLOBO: pontos espalhados, cada um com a cor do chão naquele lugar
  const globos = new Map(), NG = lite ? 500 : 1100;
  function globo(c) { let g = globos.get(c); if (!g) { const p = []; for (let i = 0; i < NG; i++) { const y = 1 - 2 * (i + .5) / NG, r = Math.sqrt(1 - y * y), a = i * 2.399963; p.push([r * Math.cos(a), y, r * Math.sin(a), 0, 0, 0, 0]); } globos.set(c, g = { p, k: 0, rel: relDe(c), base: [.2, .2, .2] }); }
    if (g.k < NG) { const fim = performance.now() + ORC * 2, t = TOM[c.nome] || [150, 160, 175]; while (g.k < NG && performance.now() < fim) { const q = g.p[g.k++ * 617 % NG] /* salteado: cobre o globo todo desde o começo */; if (g.rel) { ponto(g.rel, 1, q[0], q[1], q[2], 1e9); q[3] = pC[0]; q[4] = pC[1]; q[5] = pC[2]; } else { const f = .8 + .18 * Math.sin(q[1] * 15) + .08 * Math.sin(q[1] * 37 + q[0] * 2); q[3] = t[0] / 255 * f; q[4] = t[1] / 255 * f; q[5] = t[2] / 255 * f; } q[6] = 1; g.base[0] += q[3]; g.base[1] += q[4]; g.base[2] += q[5]; } }
    return g; }

  // ---------- DESENHO
  const dist = u => { const k = u / Config.kmU; return k < 1 ? Math.round(k * 1000 / 10) * 10 + ' m' : k < 10 ? k.toFixed(1).replace('.', ',') + ' km' : k < 1000 ? Math.round(k) + ' km' : k < 1e6 ? Math.round(k / 1000) + ' mil km' : Math.round(k / 1e6) + ' milhões de km'; };
  const CI = '#7fd8ff', FR = 'rgba(255,255,255,.62)', LI = 'rgba(255,255,255,.13)', TOM_P = [.05, .085, .18], PX = .42, tom = (c, k) => TOM_P[k] * PX + c * (1 - PX); // tudo puxado para o azul do painel
  const escreve = (s, px, py, t, c, a = 'left', p = 400) => { x.font = p + ' ' + t + 'px system-ui,-apple-system,sans-serif'; x.textAlign = a; x.fillStyle = c; x.fillText(s, px, py); return x.measureText(s).width; };
  // as duas linhas de texto, como as do HUD: o lugar em ciano (o alcance à direita) e a missão
  // nome do bioma embaixo da nave (conferido a cada 2 s)
  let bioN = 'Terra', bioT = 0; const NIL = ['', 'Atol', 'Bancos de areia', 'Ilha', 'Ilha vulcânica', 'Vila branca', 'Falésias'];
  function bioma() { const t = performance.now(); if (t > bioT) { bioT = t + 2000; const c = Planetas.campoTerra(ra.x, ra.y, ra.z); bioN = c.il ? NIL[c.il] : c.ba > .5 ? 'Amazônia' : c.bp > .5 ? 'Pantanal' : c.oa > .3 ? 'Oásis' : c.bd > .5 ? 'Mar de dunas' : c.bl > .5 ? 'Lençóis' : c.fi > .5 ? 'Fiordes' : 'Terra'; } return Idioma.T(bioN); }
  function legenda(l1, dir, rot, val) { if (HM === H) { if (!dir && !val) escreve(l1, W / 2, H / 2 + 4, 10, FR, 'center'); return; } /* celular: só o mapa */ const t = grande ? 15 : W < 200 ? 11 : 13, m = 10, y2 = H - (grande ? 11 : 9), y1 = y2 - t * 1.4; x.fillStyle = LI; x.fillRect(0, HM, W, 1); escreve(l1, m, val ? y1 : (HM + H) / 2 + t * .36, t, CI); if (dir) escreve(dir, W - m, val ? y1 : (HM + H) / 2 + t * .36, t, FR, 'right'); if (val) { const l = escreve(rot, m, y2, t, FR); escreve(val, m + l + t * .4, y2, t, AM); } }
  const seta = (px, py, w_, t, c) => { x.save(); x.translate(px, py); x.rotate(w_); x.fillStyle = c; x.beginPath(); x.moveTo(t, 0); x.lineTo(-t * .7, t * .75); x.lineTo(-t * .7, -t * .75); x.closePath(); x.fill(); x.restore(); };
  const ponta = (a, b, m) => { const px = a * K, py = -b * K, k = Math.min((W / 2 - m) / Math.max(1e-6, Math.abs(px)), (HM / 2 - m) / Math.max(1e-6, Math.abs(py))); return [px, py, k]; }; // k < 1: fora do mapa
  const norte = () => { const [a, b, k] = ponta(eN.dot(eR), eN.dot(eF), grande ? 16 : 11); escreve('N', W / 2 + a * k, cy + b * k + 4, grande ? 13 : 10, FR, 'center', 600); };
  const local = (d, o) => { v.copy(d).multiplyScalar(1 / Math.max(.2, d.dot(T.d))).sub(T.d).multiplyScalar(T.c.R / T.H); o[0] = v.dot(T.A); o[1] = v.dot(T.B); return o; }; // posição no mapa: 1 é a borda
  const o2 = [0, 0], nv = [0, 0], casa = u => u * N / 2 + (M - 1) / 2; let c00 = 1, c01 = 0, c10 = 0, c11 = 1; // da malha (A, B) para a vista (direita, frente)
  const giro = (A, B) => { c00 = A.dot(eR); c01 = B.dot(eR); c10 = A.dot(eF); c11 = B.dot(eF); };
  const folha = (n = M) => { const c = document.createElement('canvas'); c.width = c.height = n; return c; }, ES = lite ? 5 : cru ? 6 : 8, TONS = 6; // ES: pontos da imagem por casa medida
  // PINTURA: zonas de cor chapada e borda nítida, como um mapa. As cores do lugar viram TONS tons; cada ponto da imagem fica com o mais próximo, em 5 degraus de luz (noroeste).
  // Feita aos poucos, no mesmo tempo por quadro da medição; devolve true quando acaba
  function pinta(t, fim) {
    const h = t.h, n = M * ES; let z = t.z;
    if (!z) {
      z = t.z = { y: 0, D: x.createImageData(n, n), L: new Float32Array(M * M * 3), s: new Float32Array(M * M), a: new Float32Array(M * M), c: new Float32Array(M * M), p: [] }; const cel = 2 * t.H / N, ga = 1.6 * Math.pow(t.H / 4000, .6);
      for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const o = j * M + i; let m = 0, ma = 0; for (let b = Math.max(0, j - 1); b <= Math.min(M - 1, j + 1); b++) for (let a = Math.max(0, i - 1); a <= Math.min(M - 1, i + 1); a++) { const p = b * M + a, w_ = p === o ? 3 : 1; ma += w_; if (t.q[p] === -1) { z.a[o] += w_; continue; } m += w_; z.c[o] += Math.max(0, t.q[p]) * w_; for (let k = 0; k < 3; k++) z.L[o * 3 + k] += t.c3[p * 3 + k] * w_; }
        z.a[o] /= ma; z.c[o] /= m || 1; for (let k = 0; k < 3; k++) z.L[o * 3 + k] = m ? z.L[o * 3 + k] / m : t.c3[o * 3 + k]; const J0 = Math.max(0, j - 1), J1 = Math.min(M - 1, j + 1), I0 = Math.max(0, i - 1), I1 = Math.min(M - 1, i + 1), d = (a, b) => h[J0 * M + a] - h[J1 * M + b]; z.s[o] = clamp((d(I0, I0) + d(i, i) * 2 + d(I1, I1)) / (8 * cel) * ga, -.36, .3); }
      // os tons do lugar: começa espalhado pelo brilho e ajusta (médias móveis)
      const V_ = []; for (let o = 0; o < M * M; o++) if (z.a[o] < .5) V_.push(o); V_.sort((a, b) => z.L[a * 3] + z.L[a * 3 + 1] - z.L[b * 3] - z.L[b * 3 + 1]); for (let k = 0; k < TONS && V_.length; k++) { const o = V_[(k + .5) / TONS * V_.length | 0] * 3; z.p.push([z.L[o], z.L[o + 1], z.L[o + 2]]); }
      for (let r = 0; r < 5 && z.p.length; r++) { const S_ = z.p.map(() => [0, 0, 0, 0]); for (const o of V_) { const q = S_[perto(z.p, z.L[o * 3], z.L[o * 3 + 1], z.L[o * 3 + 2])]; q[0] += z.L[o * 3]; q[1] += z.L[o * 3 + 1]; q[2] += z.L[o * 3 + 2]; q[3]++; } S_.forEach((q, k) => { if (q[3]) z.p[k] = [q[0] / q[3], q[1] / q[3], q[2] / q[3]]; }); }
      const p = t.cur = new Path2D(), F = t.hi - t.lo; if (F >= 30) { const b = F / 7, e = Math.pow(10, Math.floor(Math.log10(b))), pa = e * (b / e > 5 ? 10 : b / e > 2 ? 5 : 2);
        for (let j = 0; j < M - 1; j++) for (let i = 0; i < M - 1; i++) { const o = j * M + i, a = h[o], b_ = h[o + 1], c_ = h[o + M + 1], d = h[o + M], lo = Math.min(a, b_, c_, d), hi = Math.max(a, b_, c_, d); for (let l = Math.floor(lo / pa) * pa + pa; l < hi; l += pa) { let n = 0; const P = (u, w_, x0, y0, x1, y1) => { if (u > l !== w_ > l) { const k = (l - u) / (w_ - u); n++ % 2 ? p.lineTo(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k) : p.moveTo(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k); } }; P(a, b_, i, j, i + 1, j); P(b_, c_, i + 1, j, i + 1, j + 1); P(d, c_, i, j + 1, i + 1, j + 1); P(a, d, i, j, i, j + 1); } } }
      return false;
    }
    const D = z.D.data, L = z.L; for (; z.y < n; z.y++) { if (performance.now() > fim) return false; const fy = clamp((z.y + .5) / ES - .5, 0, M - 1.001), j = fy | 0, v_ = fy - j; for (let X_ = 0; X_ < n; X_++) { const fx = clamp((X_ + .5) / ES - .5, 0, M - 1.001), i = fx | 0, u = fx - i, o = j * M + i, k0 = (1 - u) * (1 - v_), k1 = u * (1 - v_), k2 = (1 - u) * v_, k3 = u * v_, m = F => F[o] * k0 + F[o + 1] * k1 + F[o + M] * k2 + F[o + M + 1] * k3, m3 = c => L[o * 3 + c] * k0 + L[o * 3 + 3 + c] * k1 + L[(o + M) * 3 + c] * k2 + L[(o + M) * 3 + 3 + c] * k3; let r, g, b;
      const ag = m(z.a); if (ag > .5 || !z.p.length) { const f = ag > .8 ? .8 : 1; r = .12 * f; g = .36 * f; b = .56 * f; } else { const c = z.p[perto(z.p, m3(0), m3(1), m3(2))], l = 1 + Math.round(m(z.s) * 8) / 8; r = c[0] * l; g = c[1] * l; b = c[2] * l; if (m(z.c) > .2) { r = .7 * l; g = .69 * l; b = .7 * l; } } const q = (z.y * n + X_) * 4; D[q] = tom(r, 0) * 255; D[q + 1] = tom(g, 1) * 255; D[q + 2] = tom(b, 2) * 255; D[q + 3] = 240; } }
    (t.img = t.img || folha(n)).getContext('2d').putImageData(z.D, 0, 0); t.z = null; return true;
  }
  function perto(P, r, g, b) { let m = 9, q = 0; for (let k = 0; k < P.length; k++) { const c = P[k], d = (c[0] - r) * (c[0] - r) + (c[1] - g) * (c[1] - g) + (c[2] - b) * (c[2] - b); if (d < m) { m = d; q = k; } } return q; }
  // põe a folha M x M no mapa, com (ia, ib) embaixo da nave
  function estende(img, ia, ib, cur) { const s = K * 2 / N; x.save(); x.transform(c00 * s, -c10 * s, c01 * s, -c11 * s, W / 2 - (ia * c00 + ib * c01) * s, cy + (ia * c10 + ib * c11) * s); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(img, -.5, -.5, M, M); if (cur) { x.strokeStyle = 'rgba(255,255,255,.13)'; x.lineWidth = .8 / s; x.stroke(cur); } x.restore(); }
  function chaoReal() {
    local(ra, nv); estende(T.img, casa(nv[0]), casa(nv[1]), T.cur); if (T.c !== S.terra) return; x.lineCap = x.lineJoin = 'round';
    const pt = d => { local(d, o2); const a = o2[0] - nv[0], b = o2[1] - nv[1], r = a * c00 + b * c01, f = a * c10 + b * c11; return Math.abs(r) > 1.3 || Math.abs(f) > 1.3 ? null : [X(r), Y(f)]; };
    if (T.H < 20000) for (const { l, e } of vias.values()) { x.strokeStyle = e === 2 ? 'rgba(255,255,255,.22)' : 'rgba(255,255,255,.55)'; x.lineWidth = (e === 2 ? 1 : 1.4) * (grande ? 1.5 : 1); x.beginPath(); for (const r of l) { let on = false; for (const d of r) { if (d.dot(ra) < .5) break; const p = pt(d); if (p) { on ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]); on = true; } else on = false; } } x.stroke(); }
    x.lineCap = 'butt'; for (const p of T.portos) { w.fromArray(p.d); const q = pt(w); if (!q) continue; const g = Math.max(.06, 220 / T.H) * K; v.fromArray(p.h); const a = v.dot(eR) * g, b = v.dot(eF) * g; x.strokeStyle = '#fff'; x.lineWidth = grande ? 5 : 3; x.beginPath(); x.moveTo(q[0] - a, q[1] + b); x.lineTo(q[0] + a, q[1] - b); x.stroke(); }
    for (const f of [Meteo.PERTO, Meteo.GIG]) if (f && f.dir) { w.set(...f.dir).normalize(); if (w.dot(ra) < .5) continue; const q = pt(w); if (!q) continue; const r = Math.min(.5, f.r * S.terra.R / T.H) * K; x.strokeStyle = 'rgba(255,255,255,.7)'; x.lineWidth = 1.4; for (const k of [0, 2.1, 4.2]) { x.beginPath(); for (let i = 0; i < 14; i++) { const w_ = k + i * .32 + S.t * .001, l = r * (.12 + i / 14 * .88); x.lineTo(q[0] + Math.cos(w_) * l, q[1] + Math.sin(w_) * l); } x.stroke(); } }
  }
  // a missão: a argola amarela do HUD. Fora do mapa, uma seta na borda
  function missao(a, b) { const t = grande ? 8 : 5.5, [px, py, k] = ponta(a, b, t + 4); if (k < 1) { seta(W / 2 + px * k, cy + py * k, Math.atan2(py, px), t, AM); return; } x.strokeStyle = AM; x.lineWidth = grande ? 3 : 2.2; x.beginPath(); x.arc(W / 2 + px, cy + py, t, 0, 7); x.stroke(); }
  // sem destaque: losango (missão não fixada) ou quadradinho (entregas). Fora do mapa não aparece
  function fraco(a, b, ent) { if (Math.abs(a) > 1.2 || Math.abs(b) > 1.2) return; const t = grande ? 5 : 3, px = X(a), py = Y(b); x.fillStyle = ent ? 'rgba(210,222,235,.8)' : 'rgba(255,198,74,.75)'; x.strokeStyle = 'rgba(6,12,28,.7)'; x.lineWidth = 1; x.beginPath(); if (ent) x.rect(px - t * .8, py - t * .8, t * 1.6, t * 1.6); else { x.moveTo(px, py - t * 1.3); x.lineTo(px + t * 1.3, py); x.lineTo(px, py + t * 1.3); x.lineTo(px - t * 1.3, py); x.closePath(); } x.fill(); x.stroke(); }
  function nave(py = cy) { const t = grande ? 12 : 8; x.fillStyle = '#fff'; x.beginPath(); x.moveTo(W / 2, py - t); x.lineTo(W / 2 + t * .72, py + t * .8); x.lineTo(W / 2, py + t * .4); x.lineTo(W / 2 - t * .72, py + t * .8); x.closePath(); x.fill(); }
  const alvoTxt = o => o ? [o.n, dist(o.d || o.p.distanceTo(S.pos))] : ['', ''], recorta = () => { x.save(); x.beginPath(); x.rect(0, 0, W, HM); x.clip(); };
  function nuvens(P) { // faixas de nuvem de borda nítida, ao longo do leste-oeste, que ondulam devagar
    const t = TOM[P.nome] || [170, 180, 200], tt = S.t * .0004, s0 = Math.asin(clamp(ra.y, -1, 1)) * 60, na = eN.dot(eR), nb = eN.dot(eF), PA = .13, m0 = Math.floor((s0 - 1.3) / PA), m1 = Math.ceil((s0 + 1.3) / PA);
    for (let m = m0; m <= m1; m++) { const f = .7 + .2 * Math.sin(m * 1.3) + .1 * Math.sin(m * 3.7); x.fillStyle = rgb(tom(t[0] / 255 * f, 0), tom(t[1] / 255 * f, 1), tom(t[2] / 255 * f, 2)); x.beginPath(); for (let k = 0; k <= 26; k++) { const e = k / 10 - 1.3, n = m * PA - s0 + .035 * Math.sin(e * 5 + m * 1.9 + tt) + .02 * Math.sin(e * 11 - m + tt * 2); x.lineTo(X(n * na + e * nb), Y(n * nb - e * na)); } x.lineTo(X(1.5 * na + 1.3 * nb), Y(1.5 * nb - 1.3 * na)); x.lineTo(X(1.5 * na - 1.3 * nb), Y(1.5 * nb + 1.3 * na)); x.closePath(); x.fill(); } }

  function noChao(P, alti) {
    const rel = relDe(P); ra.copy(S.pos).sub(P.mesh.position).normalize(); eixos(ra, eA, eB); frente(ra); K = W / 2;
    // alcance: cresce com a altitude e com a velocidade; só volta com folga, para não ficar trocando
    const quer = Math.max(alti * 1.1, S.speed * 14, 2500); let n = 0; while (n < ESC.length - 1 && ESC[n] < quer) n++; if (n > nivel || n < nivel && quer < ESC[nivel - 1] * .7) nivel = n; const alc = Math.min(ESC[nivel], P.R * .45); recorta();
    if (rel) {
      if (!pend) { if (T.c !== P || T.H !== alc) ancorar(P, ra, alc); else { local(ra, nv); if (Math.max(Math.abs(nv[0]), Math.abs(nv[1])) * N / 2 > MG * .4) ancorar(P, ra, alc); } } else if (T2.c !== P) ancorar(P, ra, alc);
      if (T.c === P && T.H) { giro(T.A, T.B); chaoReal(); } else { x.restore(); legenda('medindo o terreno'); return; }
    } else nuvens(P);
    const e = rel ? T.H : alc; S.aneis.slice(0, 6).forEach((r, k) => { v.copy(r.p).sub(S.pos); x.fillStyle = k ? CI : AM; x.beginPath(); x.arc(X(v.dot(eR) / e), Y(v.dot(eF) / e), grande ? 3.4 : 2.2, 0, 7); x.fill(); });
    for (const b of S.bots) { if (!b.pos) continue; v.copy(b.pos).sub(S.pos); if (v.lengthSq() > e * e) continue; const px = X(v.dot(eR) / e), py = Y(v.dot(eF) / e); x.fillStyle = '#' + (b.cor || 0xffffff).toString(16).padStart(6, '0'); x.beginPath(); x.arc(px, py, grande ? 5 : 3.2, 0, 7); x.fill(); if (grande) escreve(b.nome, px, py - 9, 11, '#fff', 'center'); }
    if (P === S.terra && rel && Missoes.livreJa) for (const p of T.portos) { v.fromArray(p.d).multiplyScalar(P.R).add(P.mesh.position).sub(S.pos); fraco(v.dot(eR) / e, v.dot(eF) / e, 1); } // entregas: saem dos aeroportos
    { const m = Missoes.marcoFraco; if (m) { v.copy(m).sub(S.pos); if (v.dot(ra) > -P.R * .3) fraco(v.dot(eR) / e, v.dot(eF) / e, 0); } }
    const o = Missoes.alvoMapa; norte(); if (o) { v.copy(o.p).sub(S.pos); let a = v.dot(eR) / e, b = v.dot(eF) / e; if (v.dot(ra) < -P.R * .3) { /* do outro lado do mundo */ const l = Math.hypot(a, b) || 1; a *= 9 / l; b *= 9 / l; } missao(a, b); } nave(); x.restore(); legenda(P === S.terra ? bioma() : P.nome, dist(e * 2), ...alvoTxt(o));
  }
  function desenhaGlobo(P, alti) { // visto de cima da nave
    const R = K * .74 * (.55 + .45 * P.R / (P.R + alti)), cx = W / 2, g = globo(P), n = Math.max(1, g.k); x.fillStyle = rgb(...g.base.map((c, k) => tom(c / n * .7, k))); x.beginPath(); x.arc(cx, cy, R, 0, 7); x.fill(); x.save(); x.clip(); const q = R * (lite ? .125 : .09); w.copy(Espaco.solPos).sub(P.mesh.position).normalize();
    for (const p of g.p) { if (!p[6]) continue; v.set(p[0], p[1], p[2]); const h = v.dot(ra); if (h < -.05) continue; const l = P.sol ? 1 : .4 + .6 * sst(-.15, .35, v.dot(w)); x.fillStyle = rgb(tom(p[3] * l, 0), tom(p[4] * l, 1), tom(p[5] * l, 2)); x.beginPath(); x.arc(cx + v.dot(eR) * R, cy - v.dot(eF) * R, q * (.5 + .5 * h), 0, 7); x.fill(); } x.restore(); x.strokeStyle = 'rgba(255,255,255,.3)'; x.lineWidth = 1; x.beginPath(); x.arc(cx, cy, R, 0, 7); x.stroke();
  }
  let lista = [], tL = 0;
  function noEspaco(P, alti) {
    const orb = P && !P.vazio && alti < P.R * 2.5 && !S.hiper; if (orb) { ra.copy(S.pos).sub(P.mesh.position).normalize(); eixos(ra, eA, eB); } else { ra.set(0, 1, 0); eN.set(0, 0, -1); } frente(ra); K = HM / 2;
    if (S.t > tL || S.t < tL - 2000) { // meio segundo entre uma escolha e outra: os mais próximos da nave
      tL = S.t + 500; const l = [], poe = (nome, p, R, t, tipo) => { const d = Math.max(1, S.pos.distanceTo(p) - R); if (Number.isFinite(d)) l.push({ nome, p, R, d, t, tipo }); };
      for (const c of S.corpos) if (c.ativo !== false && !c.morre && !(orb && c === P)) poe(c.nome, c.mesh.position, c.R, TOM[c.nome] || [150, 200, 190], c.sol ? 'sol' : ''); for (const o of Profundo.objetos) if (o.pos && o.nome) poe(o.nome, o.pos, o.Rh || o.R || 0, [12, 10, 20], 'buraco'); if (!S.uni) { poe('Estação espacial', Cosmos.estacao.position, 0, '#e8f4ff', '✚'); poe('ABSOCORP', Absocorp.sede.mesh.position, 0, '#b98cff', '◬'); } lista = l.sort((a, b) => a.d - b.d).slice(0, orb ? 6 : lite ? 8 : 10); }
    // o mapa é mais largo que alto: as distâncias seguem uma elipse
    recorta(); x.fillStyle = 'rgba(6,12,28,.6)'; x.fillRect(0, 0, W, HM); const LG = W / HM * .93, L0 = 3e5, lg = Math.log(1 + Math.max(1e7, lista.length ? lista[lista.length - 1].d : 1e9) * 1.15 / L0), alvo = Missoes.alvoMapa, q = grande ? 1.8 : 1; x.strokeStyle = S.hiper ? 'rgba(185,164,255,.4)' : LI; x.lineWidth = 1; for (const r of [.3, .6, .9]) { x.beginPath(); x.ellipse(W / 2, cy, r * K * LG, r * K, 0, 0, 7); x.stroke(); }
    const lugar = p => { v.copy(p).sub(S.pos); const d = v.length() || 1; let a = v.dot(eR), b = v.dot(eF); const l = Math.hypot(a, b) || 1, r = orb ? .9 : Math.min(1, Math.log(1 + d / L0) / lg) * .9; return [a / l * r * LG, b / l * r]; }; if (orb) desenhaGlobo(P, alti); let marcado = !alvo || orb && alvo.p.distanceTo(P.mesh.position) < P.R * 1.2;
    for (const o of lista.slice().reverse()) { const [a, b] = lugar(o.p), px = X(a), py = Y(b), r = (o.tipo === 'sol' ? 6 : clamp(2 + Math.log10(1 + o.R / 1e6) * 1.7, 2.4, 5)) * q; if (o.tipo === '✚' || o.tipo === '◬') escreve(o.tipo, px, py + 4 * q, 10 * q, o.t, 'center'); else { x.fillStyle = 'rgb(' + o.t + ')'; x.beginPath(); x.arc(px, py, o.tipo === 'buraco' ? 3 * q : r, 0, 7); x.fill(); if (o.tipo === 'buraco' || o.nome === 'Saturno') { x.strokeStyle = o.tipo ? '#ffb35a' : '#e9d9ac'; x.lineWidth = 1.2 * q; x.beginPath(); x.ellipse(px, py, r * 1.8, r * .55, -.3, 0, 7); x.stroke(); } }
      if (!marcado && alvo.p.distanceTo(o.p) < o.R + 1) { marcado = true; x.strokeStyle = AM; x.lineWidth = 2; x.beginPath(); x.arc(px, py, r + 4, 0, 7); x.stroke(); } if (grande) escreve(o.nome, px, py + r + 14, 11, FR, 'center'); }
    if (!marcado) missao(...lugar(alvo.p)); if (orb) norte(); nave(); x.restore(); const l = alvo ? alvoTxt(alvo) : lista[0] ? [lista[0].nome, dist(lista[0].d)] : ['', '']; legenda(S.hiper ? 'Dobra' : orb ? P.nome : 'Espaço', orb ? dist(alti) : '', ...l);
  }
  function medida() { const r = Math.min(2, window.devicePixelRatio || 1), b = el.clientWidth, h = el.clientHeight; if (!b) return false; if (el.width !== Math.round(b * r) || el.height !== Math.round(h * r)) { el.width = Math.round(b * r); el.height = Math.round(h * r); } W = b; H = h; HM = grande ? H - 58 : W < 200 ? H : H - 44; cy = HM / 2; x.setTransform(r, 0, 0, r, 0, 0); return true; }
  // s: { pos, q, P, alt, speed, hiper, boost, t, terra, corpos, bots, aneis, uni, mostra, cego }
  function quadro(s) {
    S = s; const vis = ligado && s.mostra; if (vis !== visivel) { visivel = vis; el.hidden = !vis; } if (!vis) return;
    if (pend) medir(); else if (filaV.length) umaVia();
    if (s.t - tD < PASSO && s.t >= tD) return; tD = s.t; if (!medida()) return; x.clearRect(0, 0, W, H);
    if (s.cego) { legenda('sem sinal'); return; } const P = s.P, chaoTem = P && !P.vazio && !s.hiper && s.alt < Math.min(P.R * .12, 700000); if (chaoTem) { noChao(P, Math.max(0, s.alt)); if (P === s.terra && T.c === P && T.H < 20000 && !filaV.length && !pend) { if (!pv || pv.angleTo(ra) * P.R > 2500 || pH !== T.H) { pv = (pv || V()).copy(ra); pH = T.H; pedirVias(ra); } } } else noEspaco(P, s.alt);
  }
  let pv = null, pH = 0;
  function mudar(g = !grande) { grande = g; el.classList.toggle('g', g); tD = 0; }
  el.addEventListener('click', e => { e.stopPropagation(); if (!grande && api.tocar) api.tocar(); else mudar(); }); for (const n of ['mousedown', 'touchstart', 'pointerdown']) el.addEventListener(n, e => e.stopPropagation(), { passive: true });
  const api = { tocar: null, quadro, mudar, ligar(v) { ligado = v; document.body.classList.toggle('comMini', v); }, get grande() { return grande; }, info: () => ({ c: T.c && T.c.nome, H: T.H, lo: T.lo, hi: T.hi, vias: vias.size, fila: filaV.length, pend }) }; return api;
})();
