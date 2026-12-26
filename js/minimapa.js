'use strict';
/* ============================================================
   MÓDULO: Minimapa — uma maquete quadrada em 2.5D no canto de baixo, à esquerda, no mesmo traço do jogo: facetas com as cores de verdade de cada mundo.
   CHÃO    o relevo em volta da nave (na Terra, com mar, neve, matas, casas, estradas, pistas e furacão); mais alto ou mais rápido, mais alcance
   NUVENS  mundo sem chão (gigantes de gás, Sol): superfície que ondula
   ÓRBITA  o globo embaixo da nave · ESPAÇO e DOBRA  os mundos em volta sobre um disco, com a distância em escala logarítmica
   A frente da nave é sempre para cima; o N na borda mostra o norte. A nave aparece com a cor e a inclinação que tem.
   É um canvas 2D redesenhado poucas vezes por segundo; o relevo é medido aos poucos (ORC ms por quadro) e só de novo quando a nave anda.
   ============================================================ */
const Minimapa = (() => {
  const lite = Cena.lite || Cena.coarse, cru = !!Cena.cru, N = lite ? 14 : cru ? 16 : 20, MG = Math.ceil(N * .5) /* sobra: os cantos da maquete ficam mais longe que os lados */, M = N + MG * 2 + 1, ORC = lite ? .7 : 1.2, PASSO = lite || cru ? 90 : 50, ESC = [4000, 14000, 50000, 200000, 900000];
  const el = document.createElement('canvas'); el.id = 'mini'; el.hidden = true; el.setAttribute('role', 'button'); el.setAttribute('aria-label', 'minimapa: aumentar ou diminuir'); document.body.appendChild(el); const x = el.getContext('2d');
  const V = () => new THREE.Vector3(), AM = '#ffd34d', { clamp } = Utils, sst = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  const TOM = { Terra: [95, 220, 255], Lua: [205, 214, 224], 'Vênus': [240, 200, 120], 'Mercúrio': [200, 176, 156], Marte: [240, 130, 84], Ceres: [180, 176, 166], 'Júpiter': [236, 190, 140], Saturno: [238, 218, 160], Urano: [150, 232, 236], Netuno: [96, 146, 255], 'Plutão': [226, 204, 180], 'Éris': [232, 230, 240], Sol: [255, 180, 60] };
  let S = null, tD = 0, grande = false, W = 0, H = 0, K = 0, cy = 0, ligado = true, nivel = 0, visivel = false, dia = 1;
  const ra = V(), eA = V(), eB = V(), eL = V(), eN = V(), v = V(), w = V(), fr = V(), la = V(), up = V(), eF = V(0, 0, 1), eR = V(1, 0, 0), luz = V();
  // eixos do lugar: leste e norte; o mapa é um losango, com os lados nas diagonais (A: nordeste, B: noroeste)
  function eixos(d, A, B) { eL.set(0, 1, 0).cross(d); if (eL.lengthSq() < 1e-6) eL.set(1, 0, 0); eL.normalize(); eN.crossVectors(d, eL); A.copy(eL).add(eN).multiplyScalar(Math.SQRT1_2); B.copy(eN).sub(eL).multiplyScalar(Math.SQRT1_2); }
  // frente e direita da nave no plano do lugar: é assim que a maquete é vista
  function frente(U) { fr.set(0, 0, -1).applyQuaternion(S.q); v.copy(fr).addScaledVector(U, -fr.dot(U)); if (v.lengthSq() > .02) eF.copy(v); else eF.addScaledVector(U, -eF.dot(U)); if (eF.lengthSq() < 1e-6) eF.copy(eN); eF.normalize(); eR.crossVectors(eF, U).normalize(); }
  const DEIT = .6, PER = .15 /* o fundo fica menor que a frente */, pp = b => K / (1 + PER * b), X = (a, b) => W / 2 + a * pp(b), Y = (b, z) => cy - (b * DEIT + z * .8) * pp(b), rgb = (r, g, b) => 'rgb(' + (clamp(r, 0, 1) * 255 | 0) + ',' + (clamp(g, 0, 1) * 255 | 0) + ',' + (clamp(b, 0, 1) * 255 | 0) + ')';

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
  const nova = () => ({ c: null, d: V(), A: V(), B: V(), H: 0, h: new Float32Array(M * M), q: new Float32Array(M * M), c3: new Float32Array(M * M * 3), k: 0, lo: 0, hi: 1, portos: [], fur: null }); let T = nova(), T2 = nova(), pend = false;
  const relDe = c => c === S.terra ? 't' : c.mesh.userData && c.mesh.userData.rel || null;
  function ancorar(c, d, alc) { T2.c = c; T2.d.copy(d); T2.H = alc; T2.k = 0; T2.lo = 1e9; T2.hi = -1e9; if (T.c === c && T.H === alc) { // anda um número inteiro de casas: as linhas da malha não pulam
      const cel = 2 * alc / N, R = c.R; v.copy(d).multiplyScalar(1 / Math.max(.2, d.dot(T.d))).sub(T.d).multiplyScalar(R); T2.d.copy(T.d).addScaledVector(T.A, Math.round(v.dot(T.A) / cel) * cel / R).addScaledVector(T.B, Math.round(v.dot(T.B) / cel) * cel / R).normalize(); }
    eixos(T2.d, T2.A, T2.B); T2.portos = c === S.terra && alc < 60000 ? Planetas.portosPerto(T2.d.x, T2.d.y, T2.d.z, 2).slice(0, 8) : []; pend = true; }
  function medir() {
    const t = T2, c = t.c, R = c.R, cel = 2 * t.H / N, rel = relDe(c), kk = c.K || 1, fim = performance.now() + ORC, m0 = (M - 1) / 2;
    while (t.k < M * M) { const i = t.k % M, j = t.k / M | 0; w.copy(t.d).addScaledVector(t.A, (i - m0) * cel / R).addScaledVector(t.B, (j - m0) * cel / R).normalize(); ponto(rel, kk, w.x, w.y, w.z, t.H); const h = pH_, q = pQ_; t.c3.set(pC, t.k * 3);
      t.h[t.k] = h; t.q[t.k] = q; if (h < t.lo) t.lo = h; if (h > t.hi) t.hi = h; t.k++; if (!(t.k & 7) && performance.now() > fim) return; }
    pend = false; T2 = T; T = t;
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
  const letra = (s, px, py, t, c, a = 'center') => { x.font = '600 ' + t + 'px system-ui,sans-serif'; x.textAlign = a; x.lineJoin = 'round'; x.lineWidth = 3.5; x.strokeStyle = 'rgba(6,12,28,.8)'; const l = x.measureText(s).width / 2 + 4; if (a === 'center') px = clamp(px, l, W - l); x.strokeText(s, px, py); x.fillStyle = c; x.fillText(s, px, py); };
  function legenda(l1, l2) { const t = grande ? 16 : 12; letra(l1, W / 2, H - (l2 ? t * 1.65 : 8), t, '#fff'); if (l2) letra(l2, W / 2, H - 8, t * .9, AM); }
  const norte = z => { const a = eN.dot(eR), b = eN.dot(eF), l = Math.max(Math.abs(a), Math.abs(b)) || 1; letra('N', X(a / l * 1.09, b / l), Y(b / l * 1.13, z) + 4, grande ? 15 : 11, '#fff'); };
  // caixinha de casa ou prédio: duas paredes e o telhado
  function casinha(px, py, l, h, telha, n) { const g = .45 + .55 * dia; x.fillStyle = rgb(.93 * g, .9 * g, .84 * g); x.fillRect(px - l, py - h, l * 1.2, h); x.fillStyle = rgb(.66 * g, .65 * g, .66 * g); x.fillRect(px + l * .2, py - h, l * .8, h); if (telha) { x.fillStyle = rgb(.78 * g, .33 * g, .22 * g); x.beginPath(); x.moveTo(px - l * 1.2, py - h); x.lineTo(px - l * .3, py - h - l * 1.1); x.lineTo(px + l * 1.2, py - h); x.fill(); } else { x.fillStyle = rgb(.5 * g, .56 * g, .64 * g); x.fillRect(px - l, py - h - 1, l * 2, 1.6); } if (dia < .35) { x.fillStyle = '#ffd98a'; for (let k = 0; k < (telha ? 1 : 3); k++) x.fillRect(px - l * .6, py - h + 1.5 + k * h / 3, Math.max(1, l * .5), Math.max(1, l * .4)); } }
  const alt = (i, j, F) => { i = clamp(i, 0, M - 1.001); j = clamp(j, 0, M - 1.001); const a = i | 0, b = j | 0, u = i - a, s = j - b, k = b * M + a, h = F || T.h; return (h[k] * (1 - u) + h[k + 1] * u) * (1 - s) + (h[k + M] * (1 - u) + h[k + M + 1] * u) * s; };
  let h0 = 0; const zDe = h => clamp((h - h0) / Math.max(T.hi - T.lo, T.H * .2) * .5, -.4, .4), /* medida a partir do chão embaixo da nave */ local = (d, o) => { v.copy(d).multiplyScalar(1 / Math.max(.2, d.dot(T.d))).sub(T.d).multiplyScalar(T.c.R / T.H); o[0] = v.dot(T.A); o[1] = v.dot(T.B); return o; }; // posição na maquete: 1 é a borda
  const o2 = [0, 0], nv = [0, 0], casa = u => u * N / 2 + (M - 1) / 2; let c00 = 1, c01 = 0, c10 = 0, c11 = 1; // da malha (A, B) para a vista (direita, frente)
  const giro = (A, B) => { c00 = A.dot(eR); c01 = B.dot(eR); c10 = A.dot(eF); c11 = B.dot(eF); }, zEm = (r, f) => zDe(alt(casa(nv[0] + r * c00 + f * c10), casa(nv[1] + r * c01 + f * c11)));
  // f(i, j) → fz (altura) e a cor em fc. As facetas vão de trás para a frente; as da borda são aparadas no quadrado, para a borda ficar reta
  let fz = 0; const fc = [0, 0, 0], VA = [], VB = [], VZ = [], VD = [], SX = [], SY = [], R_ = N / 2 * 1.45;
  const apara = (P, e, s) => { const o = []; for (let k = 0; k < P.length; k++) { const a = P[k], b = P[(k + 1) % P.length], da = 1 - s * a[e], db = 1 - s * b[e]; if (da >= 0) o.push(a); if (da * db < 0) { const t = da / (da - db); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]); } } return o; };
  const forma = P => { x.beginPath(); P.forEach((p, k) => k ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); }, FUNDO = -.3;
  const sombraBase = () => { x.fillStyle = 'rgba(4,10,24,.3)'; forma([[-1.05, 1], [1.05, 1], [1.05, -1.1], [-1.05, -1.1]].map(([a, b]) => [X(a, b), Y(b, FUNDO - .04)])); x.fill(); };
  function maquete(ia, ib, f, terraC, extra) {
    const n2 = N / 2, i0 = Math.floor(ia - R_), i1 = Math.ceil(ia + R_), j0 = Math.floor(ib - R_), j1 = Math.ceil(ib + R_), L = i1 - i0 + 1, por = (i, j) => (j - j0) * L + i - i0; sombraBase();
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const a = (i - ia) / n2, b = (j - ib) / n2, k = por(i, j); f(i, j, i, j); VA[k] = a * c00 + b * c01; VB[k] = a * c10 + b * c11; VZ[k] = fz; SX[k] = X(VA[k], VB[k]); SY[k] = Y(VB[k], fz); VD[k] = Math.abs(VA[k]) <= 1 && Math.abs(VB[k]) <= 1 ? 1 : 0; }
    const di = c10 > 0 ? -1 : 1, dj = c11 > 0 ? -1 : 1, la_ = luz.x * c00 + luz.y * c10, lb = luz.x * c01 + luz.y * c11, s = 2 / N;
    for (let p = 0; p < j1 - j0; p++) for (let q = 0; q < i1 - i0; q++) { const j = dj > 0 ? j0 + p : j1 - 1 - p, i = di > 0 ? i0 + q : i1 - 1 - q, k = por(i, j), k1 = k + 1, k2 = k + L, k3 = k2 + 1, n = VD[k] + VD[k1] + VD[k2] + VD[k3]; let P = null; if (n < 4) { const ma = (VA[k] + VA[k3]) / 2, mb = (VB[k] + VB[k3]) / 2; if (Math.abs(ma) > 1 + s || Math.abs(mb) > 1 + s) continue; P = [k, k1, k3, k2].map(k => [VA[k], VB[k], VZ[k]]); P = apara(apara(apara(apara(P, 0, 1), 0, -1), 1, 1), 1, -1); if (P.length < 3) continue; }
      const gx = (VZ[k] + VZ[k + L] - VZ[k + 1] - VZ[k + L + 1]) / (2 * s), gy = (VZ[k] + VZ[k + 1] - VZ[k + L] - VZ[k + L + 1]) / (2 * s), ln = Math.hypot(gx, gy, 1.3), so = (gx * la_ + gy * lb + 1.3 * luz.z) / ln, g = (.5 + .62 * Math.max(0, so)) * (.62 + .38 * dia); f(i + .5, j + .5, i, j); x.fillStyle = x.strokeStyle = rgb(fc[0] * g, fc[1] * g, fc[2] * (g + (1 - dia) * .12)); x.lineWidth = .8;
      if (P) forma(P.map(([a, b, z]) => [X(a, b), Y(b, z)])); else { x.beginPath(); x.moveTo(SX[k], SY[k]); x.lineTo(SX[k1], SY[k1]); x.lineTo(SX[k3], SY[k3]); x.lineTo(SX[k2], SY[k2]); x.closePath(); } x.fill(); x.stroke(); if (extra && !P) extra(i, j, (SX[k] + SX[k3]) / 2, (SY[k] + SY[k3]) / 2); }
    // o corte da frente: uma camada da cor do chão e a terra embaixo
    const G = N * 2, Q = [], base = Y(-1, FUNDO), e = K * .06, gl = .62 + .38 * dia; for (let k = 0; k <= G; k++) { const r = k / G * 2 - 1, a = r * c00 - c10, b = r * c01 - c11; f(ia + a * n2, ib + b * n2, Math.round(ia + a * n2), Math.round(ib + b * n2)); Q.push([X(r, -1), Y(-1, fz), fc[0], fc[1], fc[2]]); }
    for (let k = 0; k < G; k++) { const a = Q[k], b = Q[k + 1], faixa = (d0, d1, c, g) => { x.fillStyle = x.strokeStyle = rgb(c[0] * g, c[1] * g, c[2] * g); x.lineWidth = .6; forma([[a[0], Math.min(base, a[1] + d0)], [b[0], Math.min(base, b[1] + d0)], [b[0], Math.min(base, b[1] + d1)], [a[0], Math.min(base, a[1] + d1)]]); x.fill(); x.stroke(); }; faixa(0, 1e4, terraC, gl * .62); faixa(0, e * 2.4, terraC, gl * .85); faixa(0, e, [a[2], a[3], a[4]], gl * .72); }
    // a borda clara em volta do chão, nos quatro lados
    x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = grande ? 2.6 : 1.7; x.lineJoin = 'round'; const B = []; for (const [r0, f0, r1, f1] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) for (let k = 0; k < N; k++) { const t = k / N, r = r0 + (r1 - r0) * t, g = f0 + (f1 - f0) * t, a = r * c00 + g * c10, b = r * c01 + g * c11; f(ia + a * n2, ib + b * n2, 0, 0); B.push([X(r, g), Y(g, fz)]); } forma(B); x.stroke();
    x.strokeStyle = 'rgba(255,255,255,.45)'; x.beginPath(); x.moveTo(X(-1, -1), Q[0][1]); x.lineTo(X(-1, -1), base); x.lineTo(X(1, -1), base); x.lineTo(X(1, -1), Q[G][1]); x.stroke();
  }
  function chaoReal(alc) {
    local(ra, nv); const ia = casa(nv[0]), ib = casa(nv[1]), C = T.c3, terra = T.c === S.terra, solo = terra ? [.5, .35, .24] : (() => { const p = relDe(T.c).S.pal[6] || [.2, .2, .2]; return [lum(p[0]) * .8, lum(p[1]) * .8, lum(p[2]) * .8]; })(), u = K * 2 / N, cel = 2 * T.H / N; h0 = alt(ia, ib);
    maquete(ia, ib, (a, b, i, j) => { fz = zDe(alt(a, b)); const o = (clamp(j, 0, M - 1) * M + clamp(i, 0, M - 1)) * 3; fc[0] = C[o]; fc[1] = C[o + 1]; fc[2] = C[o + 2]; if (a !== i && T.q[o / 3] !== -1) { /* encosta íngreme: pedra */ const e = sst(.28, .6, Math.hypot(alt(i + 1, j) - alt(i, j), alt(i, j + 1) - alt(i, j)) / cel) * .75; if (e) for (let k = 0; k < 3; k++) fc[k] += ((terra ? .56 - k * .02 : fc[k] * .72) - fc[k]) * e; } }, solo, terra && T.H < 20000 ? (i, j, px, py) => { const o = clamp(j, 0, M - 1) * M + clamp(i, 0, M - 1), q = T.q[o], h = Math.abs(Math.sin(T.h[o] * 12.99) * 43758.5) % 1;
      if (q > 0) { const a = q > .42; casinha(px - u * .1, py + u * .1, u * (a ? .26 : .22), u * (a ? .5 + q * 1.1 * (.5 + h) : .22), !a); } else if (q < -1.5 && h < .42) { const e = u * (.3 + h * .5), g = .4 + .6 * dia; x.fillStyle = rgb(.13 * g, (.34 + h * .2) * g, .16 * g); x.beginPath(); x.moveTo(px, py - e * 1.7); x.lineTo(px + e * .6, py); x.lineTo(px - e * .6, py); x.fill(); } } : null);
    const pt = d => { local(d, o2); const a = o2[0] - nv[0], b = o2[1] - nv[1], r = a * c00 + b * c01, f = a * c10 + b * c11; return Math.abs(r) > .985 || Math.abs(f) > .985 ? null : [X(r, f), Y(f, zDe(alt(casa(o2[0]), casa(o2[1])))), r, f]; };
    if (!terra) return; x.lineCap = x.lineJoin = 'round';
    if (T.H < 20000) for (const { l, e } of vias.values()) for (const m of [0, 1]) { if (e === 2 && m) continue; x.strokeStyle = e === 2 ? 'rgba(70,58,50,.8)' : m ? rgb(.93 * (.5 + .5 * dia), .88 * (.5 + .5 * dia), .76 * (.5 + .5 * dia)) : 'rgba(40,40,46,.55)'; x.lineWidth = (e === 2 ? 1.1 : m ? 1.5 : 2.7) * (grande ? 1.8 : 1); x.beginPath(); for (const r of l) { let on = false; for (const d of r) { if (d.dot(ra) < .5) break; const p = pt(d); if (p) { on ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]); on = true; } else on = false; } } x.stroke(); }
    for (const p of T.portos) { w.fromArray(p.d); const q = pt(w); if (!q) continue; const g = Math.max(.075, 220 / T.H); v.fromArray(p.h); const a = v.dot(eR) * g, b = v.dot(eF) * g; for (const [c, l] of [['#3b3f47', 5], ['#fff', 1]]) { x.strokeStyle = c; x.lineWidth = l * (grande ? 1.9 : 1); x.lineCap = 'butt'; if (l === 1) x.setLineDash([3, 2]); x.beginPath(); x.moveTo(q[0] - a * K, q[1] + b * K * DEIT); x.lineTo(q[0] + a * K, q[1] - b * K * DEIT); x.stroke(); x.setLineDash([]); } }
    for (const f of [Meteo.PERTO, Meteo.GIG]) if (f && f.dir) { w.set(...f.dir).normalize(); if (w.dot(ra) < .5) continue; const q = pt(w); if (!q) continue; const r = Math.min(.8, f.r * S.terra.R / T.H) * K; x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = 2; for (const k of [0, 2.1, 4.2]) { x.beginPath(); for (let i = 0; i < 14; i++) { const w_ = k + i * .32 + S.t * .001, l = r * (.12 + i / 14 * .88); i ? x.lineTo(q[0] + Math.cos(w_) * l, q[1] - K * .2 + Math.sin(w_) * l * DEIT) : x.moveTo(q[0] + Math.cos(w_) * l, q[1] - K * .2 + Math.sin(w_) * l * DEIT); } x.stroke(); } }
  }
  // alfinete de mapa. Fora da maquete, uma seta na borda
  function alfinete(r, f, z, c) { const l = Math.max(Math.abs(r), Math.abs(f)), t = grande ? 9 : 6; x.strokeStyle = 'rgba(6,12,28,.85)'; x.lineWidth = 1.6; x.fillStyle = c; x.lineJoin = 'round';
    if (l > .98) { r /= l; f /= l; x.save(); x.translate(X(r, f), Y(f, .06)); x.rotate(Math.atan2(-f * DEIT, r)); x.beginPath(); x.moveTo(t * 1.3, 0); x.lineTo(-t * .6, t); x.lineTo(-t * .2, 0); x.lineTo(-t * .6, -t); x.closePath(); x.fill(); x.stroke(); x.restore(); return; }
    const px = X(r, f), py = Y(f, z) + Math.sin(S.t * .004) * 1.2; x.beginPath(); x.moveTo(px, py); x.bezierCurveTo(px - t * .3, py - t, px - t, py - t * 1.2, px - t, py - t * 2); x.arc(px, py - t * 2, t, Math.PI, 0); x.bezierCurveTo(px + t, py - t * 1.2, px + t * .3, py - t, px, py); x.fill(); x.stroke(); x.fillStyle = '#1a1305'; x.beginPath(); x.arc(px, py - t * 2, t * .38, 0, 7); x.fill(); }
  // a nave do jogador, com a cor da pintura e a inclinação de verdade
  const CASCO = [[[-.75, 0, .5], [.1, 0, .12], [-.7, 0, .1], .7], [[.45, .1, 0], [-.75, 1, 0], [-.55, .12, 0], .82], [[.45, -.1, 0], [-.75, -1, 0], [-.55, -.12, 0], .95], [[1.3, 0, 0], [-.75, .2, .02], [-.6, 0, .2], .9], [[1.3, 0, 0], [-.75, -.2, .02], [-.6, 0, .2], 1.12]];
  function nave(z, zs) {
    const c = (Heroi.CORES.find(k => k[0] === Heroi.cor) || Heroi.CORES[0])[2], n = parseInt(c.slice(1), 16), R = (n >> 16) / 255, G = (n >> 8 & 255) / 255, B = (n & 255) / 255, s = grande ? .16 : .2; la.set(1, 0, 0).applyQuaternion(S.q); up.set(0, 1, 0).applyQuaternion(S.q); fr.set(0, 0, -1).applyQuaternion(S.q); const U = ra, pr = (f, l, u) => { v.copy(fr).multiplyScalar(f * s).addScaledVector(la, l * s).addScaledVector(up, u * s); return [X(v.dot(eR), v.dot(eF)), Y(v.dot(eF), z + v.dot(U))]; };
    if (zs !== null) { x.fillStyle = 'rgba(6,12,28,.34)'; x.beginPath(); x.ellipse(X(0, 0), Y(0, zs), s * K * .75, s * K * .4, 0, 0, 7); x.fill(); }
    if (S.boost || S.hiper) for (const l of [-.16, .16]) { const a = pr(-.75, l, .06), b = pr(-1.5 - Math.random() * .5, l, .06); x.strokeStyle = S.hiper ? '#b9a4ff' : '#ffb04a'; x.lineCap = 'round'; x.lineWidth = grande ? 5 : 3; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke(); }
    x.lineJoin = 'round'; const P = CASCO.map(([a, b, d, k]) => [pr(...a), pr(...b), pr(...d), k]); x.strokeStyle = 'rgba(255,255,255,.95)'; x.lineWidth = grande ? 4 : 2.8; for (const p of P) { x.beginPath(); x.moveTo(...p[0]); x.lineTo(...p[1]); x.lineTo(...p[2]); x.closePath(); x.stroke(); }
    for (const p of [P[1], P[2], P[0], P[3], P[4]]) { x.beginPath(); x.moveTo(...p[0]); x.lineTo(...p[1]); x.lineTo(...p[2]); x.closePath(); const k = p[3] * 1.25; x.fillStyle = rgb(R * k + .06, G * k + .06, B * k + .06); x.fill(); }
  }
  const alvoTxt = o => { const m = o && (o.d || o.p.distanceTo(S.pos)); return o ? o.n + ' · ' + dist(m) : ''; };
  function sol(P) { luz.copy(Espaco.solPos).sub(S.pos).normalize(); const y = luz.dot(ra); dia = P && P.sol ? 1 : sst(-.12, .18, y); const k = Math.max(.35, y), a = luz.dot(eR), b = luz.dot(eF), l = Math.hypot(a, b, k) || 1; luz.set(a / l, b / l, k / l); }

  function noChao(P, alti) {
    const rel = relDe(P); ra.copy(S.pos).sub(P.mesh.position).normalize(); eixos(ra, eA, eB); frente(ra); sol(P); cy = H * .49;
    // alcance: cresce com a altitude e com a velocidade; só volta com folga, para não ficar trocando
    const quer = Math.max(alti * 1.1, S.speed * 14, 2500); let n = 0; while (n < ESC.length - 1 && ESC[n] < quer) n++; if (n > nivel || n < nivel && quer < ESC[nivel - 1] * .7) nivel = n; const alc = Math.min(ESC[nivel], P.R * .45); let zEmX = () => .12, tem = true;
    if (rel) {
      if (!pend) { if (T.c !== P || T.H !== alc) ancorar(P, ra, alc); else { local(ra, nv); if (Math.max(Math.abs(nv[0]), Math.abs(nv[1])) * N / 2 > MG * .45) ancorar(P, ra, alc); } } else if (T2.c !== P) ancorar(P, ra, alc);
      if (T.c === P && T.H) { giro(T.A, T.B); chaoReal(alc); const e = alc / T.H; zEmX = (r, f) => zEm(clamp(r, -1, 1) * e, clamp(f, -1, 1) * e); } else tem = false;
    } else { giro(eA, eB); const t = TOM[P.nome] || [170, 180, 200], tt = S.t * .001, s0 = Math.asin(clamp(ra.y, -1, 1)) * 40, c = N / 2; maquete(c, c, (i, j) => { const a = i / c - 1, b = j / c - 1, g = Math.sin((a + b) * 5 + s0 - tt * .5); fz = .1 + .07 * Math.sin(a * 4 + tt * .7) + .06 * g + .04 * Math.sin(b * 11 + tt * 1.3); const k = .86 + .16 * g; fc[0] = t[0] / 255 * k; fc[1] = t[1] / 255 * k; fc[2] = t[2] / 255 * k; }, [t[0] / 340, t[1] / 340, t[2] / 340]); }
    if (!tem) { legenda('medindo o terreno'); return; }
    norte(.05); const zb = zEmX(0, 0), za = zb + .05 + Math.min(.62, alti / alc * 1.6);
    x.lineWidth = grande ? 2.6 : 1.7; S.aneis.slice(0, 6).forEach((r, k) => { v.copy(r.p).sub(S.pos); const a = v.dot(eR) / alc, b = v.dot(eF) / alc; if (Math.abs(a) > .98 || Math.abs(b) > .98) return; x.strokeStyle = k ? '#7fdcf5' : AM; const q = grande ? 7 : 4.2; x.beginPath(); x.ellipse(X(a, b), Y(b, za + v.dot(ra) / alc * 1.2), q * .8, q, 0, 0, 7); x.stroke(); });
    for (const b of S.bots) { if (!b.pos) continue; v.copy(b.pos).sub(S.pos); if (v.lengthSq() > alc * alc) continue; const r = v.dot(eR) / alc, f = v.dot(eF) / alc, z = Math.max(zEmX(r, f), za + clamp(v.dot(ra) / alc * 1.2, -.3, .3)), t = grande ? 7 : 4.4; x.fillStyle = '#' + (b.cor || 0xffffff).toString(16).padStart(6, '0'); x.strokeStyle = '#fff'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(X(r, f), Y(f, z) - t); x.lineTo(X(r, f) + t * .8, Y(f, z) + t * .7); x.lineTo(X(r, f) - t * .8, Y(f, z) + t * .7); x.closePath(); x.fill(); x.stroke(); if (grande) letra(b.nome, X(r, f), Y(f, z) - 12, 11, '#fff'); }
    const o = Missoes.alvoMapa, tx = alvoTxt(o); let pin = null; if (o) { v.copy(o.p).sub(S.pos); pin = [v.dot(eR) / alc, v.dot(eF) / alc]; if (v.dot(ra) < -P.R * .3) { /* do outro lado do mundo */ const l = Math.hypot(...pin) || 1; pin = [pin[0] / l * 2, pin[1] / l * 2]; } }
    if (pin && pin[1] >= 0) alfinete(pin[0], pin[1], zEmX(pin[0], pin[1]), AM); nave(za, zb); if (pin && pin[1] < 0) alfinete(pin[0], pin[1], zEmX(pin[0], pin[1]), AM); legenda(P.nome + (grande ? ' · ' + dist(alc * 2) : ''), tx);
  }
  const bola = (px, py, r, t, sola) => { if (sola) { const g = x.createRadialGradient(px, py, r * .6, px, py, r * 2.2); g.addColorStop(0, 'rgba(255,210,110,.75)'); g.addColorStop(1, 'rgba(255,190,80,0)'); x.fillStyle = g; x.beginPath(); x.arc(px, py, r * 2.2, 0, 7); x.fill(); } const k = v => Math.min(255, v) | 0; x.fillStyle = 'rgb(' + k(t[0] * (sola ? 1 : .62)) + ',' + k(t[1] * (sola ? 1 : .62)) + ',' + k(t[2] * (sola ? 1 : .66)) + ')'; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); if (!sola) { x.save(); x.clip(); x.fillStyle = 'rgb(' + t + ')'; x.beginPath(); x.arc(px - r * .3, py - r * .3, r, 0, 7); x.fill(); x.restore(); } }; // duas cores chapadas, como o traço do jogo
  function desenhaGlobo(P, alti) {
    const R = K * .8 * (.5 + .5 * P.R / (P.R + alti)), cx = W / 2, cY = cy + K * .1, g = globo(P), n = Math.max(1, g.k), c = .5, s = .866; x.fillStyle = rgb(g.base[0] / n * .6, g.base[1] / n * .6, g.base[2] / n * .65); x.beginPath(); x.arc(cx, cY, R, 0, 7); x.fill(); x.save(); x.clip(); const q = R * (lite ? .125 : .085); w.copy(Espaco.solPos).sub(P.mesh.position).normalize();
    for (const p of g.p) { if (!p[6]) continue; v.set(p[0], p[1], p[2]); const a = v.dot(eR), b = v.dot(eF), h = v.dot(ra), f = h * s - b * c; if (f < -.05) continue; const l = P.sol ? 1 : .34 + .72 * sst(-.15, .35, v.dot(w)); x.fillStyle = rgb(p[3] * l, p[4] * l, p[5] * l); x.beginPath(); x.ellipse(cx + a * R, cY - (b * s + h * c) * R, q, q * (.4 + .6 * f), 0, 0, 7); x.fill(); } x.restore();
    x.strokeStyle = 'rgba(170,215,255,.45)'; x.lineWidth = grande ? 4 : 2.4; x.beginPath(); x.arc(cx, cY, R + 1, 0, 7); x.stroke(); return [cx, cY - R * c];
  }
  // a base do espaço: uma placa de vidro escuro, com a mesma borda da maquete e linhas de distância
  function placa(c) { const z = -.05, q = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => [X(a, b), Y(b, z)]), d = K * .09; sombraBase(); x.fillStyle = 'rgba(8,16,40,.78)'; forma(q); x.fill(); x.fillStyle = 'rgba(40,62,120,.85)'; forma([q[3], q[2], [q[2][0], q[2][1] + d], [q[3][0], q[3][1] + d]]); x.fill();
    x.strokeStyle = 'rgba(255,255,255,.16)'; x.lineWidth = 1; for (const r of [.32, .64, .95]) { forma(Array.from({ length: 48 }, (_, k) => { const a = Math.cos(k / 48 * 6.2832) * r, b = Math.sin(k / 48 * 6.2832) * r; return [X(a, b), Y(b, z)]; })); x.stroke(); }
    x.strokeStyle = c; x.lineWidth = grande ? 2.6 : 1.7; x.lineJoin = 'round'; forma(q); x.stroke(); }
  let lista = [], tL = 0;
  function noEspaco(P, alti) {
    const orb = P && !P.vazio && alti < P.R * 2.5 && !S.hiper; if (orb) { ra.copy(S.pos).sub(P.mesh.position).normalize(); eixos(ra, eA, eB); } else { ra.set(0, 1, 0); eN.set(0, 0, -1); } frente(ra); cy = H * .47;
    if (S.t > tL || S.t < tL - 2000) { // meio segundo entre uma escolha e outra: os mais próximos da nave
      tL = S.t + 500; const l = [], poe = (nome, p, R, t, tipo) => { const d = Math.max(1, S.pos.distanceTo(p) - R); if (Number.isFinite(d)) l.push({ nome, p, R, d, t, tipo }); };
      for (const c of S.corpos) if (c.ativo !== false && !c.morre && !(orb && c === P)) poe(c.nome, c.mesh.position, c.R, TOM[c.nome] || [150, 200, 190], c.sol ? 'sol' : ''); for (const o of Profundo.objetos) if (o.pos && o.nome) poe(o.nome, o.pos, o.Rh || o.R || 0, [20, 16, 30], 'buraco'); if (!S.uni) { poe('Estação espacial', Cosmos.estacao.position, 0, '#e8f4ff', '✚'); poe('ABSOCORP', Absocorp.sede.mesh.position, 0, '#b98cff', '◬'); } lista = l.sort((a, b) => a.d - b.d).slice(0, orb ? 6 : lite ? 8 : 10); }
    placa(S.hiper ? 'rgba(185,164,255,.9)' : 'rgba(255,255,255,.85)');
    const L0 = 3e5, lg = Math.log(1 + Math.max(1e7, lista.length ? lista[lista.length - 1].d : 1e9) * 1.15 / L0), alvo = Missoes.alvoMapa, q = grande ? 1.9 : 1.15;
    const lugar = p => { v.copy(p).sub(S.pos); const d = v.length() || 1, r = Math.min(1, Math.log(1 + d / L0) / lg) * .95; v.multiplyScalar(r / d); let a = v.dot(eR), b = v.dot(eF); if (orb) { const l = Math.hypot(a, b) || 1; a = a / l * .95; b = b / l * .95; } return [a, b, clamp(v.dot(ra) * .7, -.35, .5)]; };
    let globoOk = !orb, naveOk = false; const cena = lista.map(o => [o, ...lugar(o.p)]).sort((a, b) => b[2] - a[2]), meio = () => { if (!globoOk) { globoOk = true; desenhaGlobo(P, alti); } if (!naveOk) { naveOk = true; nave(orb ? .62 : .02, orb ? null : -.05); } };
    for (const [o, a, b, z] of cena) { if (b < 0) meio(); const px = X(a, b), py = Y(b, z), p0 = Y(b, -.05); x.strokeStyle = 'rgba(255,255,255,.3)'; x.lineWidth = 1; x.beginPath(); x.moveTo(px, py); x.lineTo(px, p0); x.stroke(); x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(px, p0, 4 * q, 2 * q, 0, 0, 7); x.fill();
      const r = (o.tipo === 'sol' ? 7 : clamp(2.4 + Math.log10(1 + o.R / 1e6) * 2.2, 2.6, 6)) * q; if (o.tipo === '✚' || o.tipo === '◬') letra(o.tipo, px, py + 4 * q, 10 * q, o.t); else { bola(px, py, o.tipo === 'buraco' ? 3.6 * q : r, o.t, o.tipo === 'sol'); if (o.tipo === 'buraco') { x.strokeStyle = '#ffb35a'; x.lineWidth = 1.6 * q; x.beginPath(); x.ellipse(px, py, 6 * q, 2.2 * q, -.2, 0, 7); x.stroke(); } if (o.nome === 'Saturno') { x.strokeStyle = '#e9d9ac'; x.lineWidth = 1.6 * q; x.beginPath(); x.ellipse(px, py, r * 1.75, r * .5, -.3, 0, 7); x.stroke(); } }
      if (alvo && alvo.p.distanceTo(o.p) < o.R + 1) alfinete(a, b, z + (r + 2) / K / .82, AM); if (grande) letra(o.nome, px, py + r + 13, 11, '#e6eefc'); }
    meio(); if (alvo && !lista.some(o => alvo.p.distanceTo(o.p) < o.R + 1) && !(orb && alvo.p.distanceTo(P.mesh.position) < P.R * 1.2)) { const [a, b, z] = lugar(alvo.p); alfinete(a, b, z, AM); }
    if (orb) norte(-.05); legenda(S.hiper ? 'Dobra' : orb ? P.nome + ' · ' + dist(alti) : 'Espaço', alvo ? alvoTxt(alvo) : lista[0] ? lista[0].nome + ' · ' + dist(lista[0].d) : '');
  }
  function medida() { const r = Math.min(2, window.devicePixelRatio || 1), b = el.clientWidth, h = el.clientHeight; if (!b) return false; if (el.width !== Math.round(b * r) || el.height !== Math.round(h * r)) { el.width = Math.round(b * r); el.height = Math.round(h * r); } W = b; H = h; K = W * .4; x.setTransform(r, 0, 0, r, 0, 0); return true; }
  // s: { pos, q, P, alt, speed, hiper, boost, t, terra, corpos, bots, aneis, uni, mostra, cego }
  function quadro(s) {
    S = s; const vis = ligado && s.mostra; if (vis !== visivel) { visivel = vis; el.hidden = !vis; } if (!vis) return;
    if (pend) medir(); else if (filaV.length) umaVia();
    if (s.t - tD < PASSO && s.t >= tD) return; tD = s.t; if (!medida()) return; x.clearRect(0, 0, W, H);
    if (s.cego) { legenda('sem sinal'); return; } const P = s.P, chaoTem = P && !P.vazio && !s.hiper && s.alt < Math.min(P.R * .12, 700000); if (chaoTem) { noChao(P, Math.max(0, s.alt)); if (P === s.terra && T.c === P && T.H < 20000 && !filaV.length && !pend) { if (!pv || pv.angleTo(ra) * P.R > 2500 || pH !== T.H) { pv = (pv || V()).copy(ra); pH = T.H; pedirVias(ra); } } } else noEspaco(P, s.alt);
  }
  let pv = null, pH = 0;
  function mudar(g = !grande) { grande = g; el.classList.toggle('g', g); tD = 0; }
  el.addEventListener('click', e => { e.stopPropagation(); mudar(); }); for (const n of ['mousedown', 'touchstart', 'pointerdown']) el.addEventListener(n, e => e.stopPropagation(), { passive: true });
  return { quadro, mudar, ligar(v) { ligado = v; document.body.classList.toggle('comMini', v); }, get grande() { return grande; }, info: () => ({ c: T.c && T.c.nome, H: T.H, lo: T.lo, hi: T.hi, vias: vias.size, fila: filaV.length, pend }) };
})();
