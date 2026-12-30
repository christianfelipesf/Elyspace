'use strict';
/* ============================================================
   MÓDULO: Mundos — sorteia e esculpe os planetas que não são a Terra
   · a SEMENTE (um número) decide tudo: espécie, mares, montanhas, crateras, cânions, dunas, cores do solo, das plantas, da
     água, da neve e do céu. A mesma semente dá sempre o mesmo mundo (os salvos continuam iguais ao recarregar);
   · campo(S, x, y, z) é a forma do chão: a MESMA conta serve à malha, à colisão, às árvores e ao mar;
   · malha(S, R, W, H) gera a superfície inteira. Este arquivo também roda num Worker: o jogo não para enquanto o mundo é feito.
   ============================================================ */
const Mundos = (() => {
  function h3(i, j, k) { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1274126177) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }
  function vn3(x, y, z) {
    const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z); let fx = x - ix, fy = y - iy, fz = z - iz; fx *= fx * (3 - 2 * fx); fy *= fy * (3 - 2 * fy); fz *= fz * (3 - 2 * fz);
    const a = h3(ix, iy, iz), b = h3(ix, iy + 1, iz), c = h3(ix, iy, iz + 1), d = h3(ix, iy + 1, iz + 1);
    const p = a + (h3(ix + 1, iy, iz) - a) * fx, q = b + (h3(ix + 1, iy + 1, iz) - b) * fx, r = c + (h3(ix + 1, iy, iz + 1) - c) * fx, s = d + (h3(ix + 1, iy + 1, iz + 1) - d) * fx;
    const u = p + (q - p) * fy, v = r + (s - r) * fy; return u + (v - u) * fz;
  }
  // ESCALA REAL: 1 m = 1,5 u. KR: quantas vezes os mundos são maiores que na escala em que o relevo foi desenhado (Terra R 14 400 u).
  // Todo relevo LOCAL (montanha, rio, cratera, duna) guarda o tamanho em u: a frequência cresce KR vezes. Os continentes crescem com o mundo.
  const KR = 6371000 * 1.5 / 14400;
  // LX: distância entre as amostras (em raios; 0 = chão de verdade). Detalhe menor que ela vira a média, senão o globo visto do espaço chuviscava
  let LX = 0;
  const vl = (nx, ny, nz, f, a, b, c) => { if (LX > 0) { const q = 1 / (f * LX); if (q <= 2) return .5; const v = vn3(nx * f + a, ny * f + b, nz * f + c); return q >= 5 ? v : .5 + (v - .5) * (q - 2) / 3; } return vn3(nx * f + a, ny * f + b, nz * f + c); };
  const pesoL = f => LX > 0 ? Math.min(1, Math.max(0, (1 / (f * LX) - 2) / 3)) : 1; // quanto de um detalhe de frequência f aparece com este espaçamento
  const pesoA = f => LX > 0 ? Math.min(1, Math.max(0, (1 / (f * LX) - 1.2) / 1.3)) : 1; // o mesmo para manchas redondas e lisas (lagos), que aguentam uma malha mais grossa
  const sst = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
  const cor = (h, s, l) => { h = (h % 1 + 1) % 1; const f = n => { const k = (n + h * 12) % 12; return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return [f(0), f(8), f(4)]; };
  const hex = c => (Math.round(c[0] * 255) << 16) | (Math.round(c[1] * 255) << 8) | Math.round(c[2] * 255), esc = (c, k) => c.map(v => Math.min(1, v * k)), mx = (a, b, t) => a.map((v, i) => mix(v, b[i], t));

  // MUNDOS CONHECIDOS: relevo FIXO, igual para todo mundo, com os marcos de verdade. A claro · B escuro · C detalhe
  // marcos: [tipo, latitude, longitude, raio (graus), força] — vulcao (cone com caldeira) · cratera · mar (planície escura) · clara (planície clara) · vale [tipo, lat, lon, lat2, lon2, largura, força]
  const FIXOS = {
    Lua: { A: [.56, .56, .57], B: [.31, .31, .33], C: [.72, .72, .74], amp: 1, cr: 1, mont: .4, umid: -.35, marcos: [['mar', 33, -16, 19, 1], ['mar', 28, 17, 11, 1], ['mar', 8, 31, 14, 1], ['mar', 17, 59, 8, 1], ['mar', 18, -57, 24, .9], ['mar', -21, -17, 12, .9], ['mar', -8, 51, 12, .9], ['cratera', -43, -11, 5, 1.1], ['cratera', 10, -20, 5, .9], ['cratera', -58, -14, 8, .7], ['cratera', -20, 175, 26, .45]] },
    'Mercúrio': { A: [.55, .5, .46], B: [.36, .33, .31], C: [.68, .64, .6], amp: .95, cr: 1, mont: .5, umid: -.12, marcos: [['cratera', 30, 170, 22, .5], ['clara', 30, 170, 17, .6], ['cratera', -33, 88, 10, .8], ['vale', -10, 20, 20, 50, 2.2, .5]] },
    Marte: { A: [.76, .4, .21], B: [.46, .21, .12], C: [.9, .62, .4], amp: 1.6, cr: .4, mont: .7, can: .25, duna: .5, cap: .9, marcos: [['vulcao', 18.6, -134, 13, 1.15], ['vulcao', -9, -120, 7, .62], ['vulcao', 1, -113, 7, .58], ['vulcao', 12, -104, 7, .62], ['vulcao', 25, 147, 7, .5], ['vale', -7, -95, -13, -45, 3.2, .75], ['vale', -5, -85, -9, -60, 2, .55], ['cratera', -42, 70, 21, .42], ['cratera', -50, -43, 13, .4], ['mar', 9, 69, 13, .55]] },
    Ceres: { A: [.42, .42, .42], B: [.28, .28, .29], C: [.85, .86, .88], amp: 1.1, cr: 1, mont: .5, marcos: [['cratera', 20, -121, 13, 1], ['clara', 20, -121, 3.5, 1], ['vulcao', -10, -44, 4, .8]] },
    'Plutão': { A: [.82, .73, .61], B: [.42, .24, .16], C: [.97, .94, .88], amp: 1.1, cr: .35, mont: 1.1, neve: .22, nevec: [.96, .93, .88], planos: [[.35123147, .28098518, .89313145]], marcos: [['clara', 26, -172, 21, 1], ['clara', 22, -148, 19, 1], ['mar', -4, 100, 17, 1], ['mar', -8, 135, 13, 1], ['vulcao', -22, -188, 7, .8]] },
    'Éris': { A: [.86, .86, .9], B: [.66, .66, .71], C: [.8, .81, .88], amp: .9, cr: .4, mont: .7, neve: .1 },
    Fobos: { A: [.5, .44, .38], B: [.36, .31, .27], C: [.6, .54, .47], amp: 2.6, cr: 1, mont: .8, marcos: [['cratera', 1, 49, 28, 1]] }, Deimos: { A: [.58, .52, .45], B: [.44, .39, .34], C: [.66, .6, .52], amp: 2, cr: .7, mont: .6 },
    Io: { A: [.9, .8, .38], B: [.74, .46, .2], C: [.96, .94, .72], amp: 1, cr: 0, mont: .7, marcos: [['vulcao', -19, 105, 11, .7], ['mar', -19, 105, 15, .7], ['vulcao', 13, 51, 9, .6], ['vulcao', 40, -60, 8, .7], ['vulcao', -40, -20, 9, .6], ['mar', 13, -50, 8, 1], ['vulcao', 5, 170, 10, .7]] },
    Europa: { A: [.88, .85, .78], B: [.62, .46, .36], C: [.95, .93, .9], amp: .45, cr: .1, mont: .5, gelado: .55, agua: [[.8, .86, .9], [.3, .24, .22]] }, Ganimedes: { A: [.64, .59, .53], B: [.4, .36, .32], C: [.8, .77, .72], amp: .9, cr: .7, mont: .6, cap: .85, marcos: [['mar', 20, -130, 26, .9], ['vale', 10, 0, 40, 70, 3, .3]] }, Calisto: { A: [.46, .41, .36], B: [.31, .27, .24], C: [.74, .71, .66], amp: .9, cr: 1, mont: .4, marcos: [['cratera', 14, -56, 20, .4], ['clara', 14, -56, 8, .8]] },
    Reia: { A: [.78, .77, .74], B: [.6, .58, .56], C: [.9, .9, .88], amp: .9, cr: 1, mont: .4 }, 'Titã': { A: [.86, .6, .26], B: [.42, .27, .13], C: [.93, .73, .4], amp: .8, cr: .15, mont: .7, duna: 1, marcos: [['clara', -10, -100, 22, .7], ['mar', 5, 40, 30, .8]] },
    'Titânia': { A: [.72, .67, .63], B: [.54, .5, .47], C: [.82, .79, .75], amp: 1, cr: .8, mont: .5, can: .7 }, Oberon: { A: [.62, .56, .52], B: [.42, .37, .35], C: [.76, .7, .66], amp: 1, cr: 1, mont: .5, marcos: [['vulcao', -46, 44, 6, 1]] },
    'Tritão': { A: [.88, .8, .78], B: [.66, .55, .52], C: [.93, .9, .9], amp: .8, cr: .15, mont: .6, can: .35, marcos: [['clara', -60, 20, 40, .7]] }, Caronte: { A: [.6, .58, .56], B: [.46, .33, .28], C: [.7, .69, .67], amp: 1.1, cr: .7, mont: .7, umid: -.3, marcos: [['mar', 88, 0, 26, .9], ['vale', 5, -70, 5, 60, 4, .6]] }, Disnomia: { A: [.5, .48, .47], B: [.36, .35, .34], C: [.6, .59, .58], amp: 1.3, cr: 1, mont: .5 },
    Mann: { A: [.84, .9, .96], B: [.6, .7, .8], C: [.93, .96, 1], amp: 1.5, cr: 0, mont: 1.5, gelado: .44, can: .6, agua: [[.45, .66, .8], [.2, .36, .5]], neve: .3 }, Miller: { A: [.3, .34, .36], B: [.2, .23, .25], C: [.4, .45, .48], amp: 1, cr: 0, mont: 1, molhado: .62, agua: [[.1, .3, .42], [.03, .1, .2]] },
  };
  const RAD = Math.PI / 180, dir = (la, lo) => [Math.cos(la * RAD) * Math.cos(lo * RAD), Math.sin(la * RAD), -Math.cos(la * RAD) * Math.sin(lo * RAD)];
  // conta de um marco no ponto n: muda a altura k e a cor u (claro ↔ escuro)
  function marcar(m, x, y, z) {
    if (m.t === 'vale') { // trecho de círculo máximo entre dois pontos
      const e = x * m.n[0] + y * m.n[1] + z * m.n[2], a = (x * m.a[0] + y * m.a[1] + z * m.a[2]), b = (x * m.b[0] + y * m.b[1] + z * m.b[2]); if (a < m.c || b < m.c) return; const w = (vn3(x * 19 + 3, y * 19, z * 19) - .5) * m.r * 1.6, q = Math.abs(e + w) / m.r; if (q > 1.4) return;
      const f = sst(m.c, m.c + .03, a) * sst(m.c, m.c + .03, b); mk = mix(mk, Math.max(0, mk * .25 - .05), (1 - sst(.55, 1.05, q)) * f); mk += .1 * m.f * Math.exp(-Math.pow((q - 1.15) * 5, 2)) * f; mu += .25 * (1 - sst(.5, 1, q)) * f; return; }
    const co = x * m.d[0] + y * m.d[1] + z * m.d[2]; if (co < m.c) return; const q0 = Math.acos(Math.min(1, co)) / m.r, w = (vn3(x * 9 + m.r * 50, y * 9, z * 9) - .5), q = m.t === 'mar' || m.t === 'clara' ? q0 + w * .55 : q0 + w * .1; if (q > 1.5) return;
    if (m.t === 'vulcao') { const e = Math.pow(Math.max(0, 1 - q), 1.25); mk = Math.max(mk * (1 - sst(1.1, .6, q)) + e * m.f, mk * sst(.3, 1.1, q)); mk -= m.f * .3 * (1 - sst(.07, .13, q0)); mu -= .15 * e; }
    else if (m.t === 'cratera') { const b = Math.exp(-Math.pow((q - 1) * 5, 2)); mk = mix(mk, .04 + mk * .25, 1 - sst(.75, 1, q)) + b * .3 * m.f + (q < .16 ? .22 * m.f * (1 - q / .16) : 0); mu += .12 * (1 - sst(.7, 1, q)); }
    else { const f = 1 - sst(.75, 1.05, q); mk = mix(mk, .03 + mk * .16, f * .92); mu += (m.t === 'mar' ? .9 : -.9) * m.f * f; }
  }
  let mk = 0, mu = 0;
  // paleta: 0-3 plantas (trópico, temperado, frio, tundra) · 4 savana · 5 deserto · 6-8 rocha (escura, clara, veio) · 9 praia · 10 neve · 11-14 água (rasa, funda, beira, rio) · 15 lava
  function sortear(nome, tipo, seed, R) {
    const F = FIXOS[nome]; if (!F && (tipo === 'gas' || !nomeLivre(nome))) return null;
    const s = Math.floor(seed), r = i => h3(s, i * 7 + 3, 91), entre = (i, a, b) => a + (b - a) * r(i), um = (i, l) => l[Math.min(l.length - 1, Math.floor(r(i) * l.length))];
    const S = { nome, tipo, seed: s, o: [r(1) * 90 + 5, r(2) * 90 + 5, r(3) * 90 + 5], f: entre(4, 1.3, 2.1), mar: .28, esc: .5, molhado: 0, marT: 0, amp: 1, mont: .8, fm: entre(5, 5.5, 9), cr: 0, can: 0, duna: 0, mesa: 0, umid: 0, cap: 9, neve: -9, dens: 0, flora: 'misto', tam: 1, alto: 1, bio: 0, especie: '', planos: null };
    const plano = a => { const n = Math.hypot(...a); return a.map(v => v / n); };
    if (F) {
      S.marcos = (F.marcos || []).map(m => { if (m[0] !== 'vale') { const r = m[3] * RAD; return { t: m[0], d: dir(m[1], m[2]), r, f: m[4], c: Math.cos(Math.min(3, r * 1.75)) }; }
        const a = dir(m[1], m[2]), b = dir(m[3], m[4]), n = plano([a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]); return { t: 'vale', a, b, n, r: m[5] * RAD, f: m[6], c: a[0] * b[0] + a[1] * b[1] + a[2] * b[2] }; });
      if (F.gelado || F.molhado) { S.molhado = 1; S.mar = F.gelado || F.molhado; S.esc = .28; } S.umid = F.umid || 0; S.especie = nome;
      Object.assign(S, { amp: F.amp, mont: F.mont, cr: F.cr || 0, can: F.can || 0, duna: F.duna || 0, cap: F.gelado ? -1 : F.cap || 9, neve: F.neve === undefined ? -9 : F.neve, planos: F.planos ? F.planos.map(plano) : null, f: 1.7 });
      const { A, B, C } = F; S.pal = [A, mx(A, B, .3), A, mx(A, C, .3), B, mx(B, A, .25), esc(B, .72), mx(A, B, .35), C, A, F.nevec || (F.gelado ? C : [.93, .95, 1]), ...(F.agua ? [F.agua[0], F.agua[1], mx(F.agua[0], C, .4), F.agua[0]] : [A, A, A, A]), [1, .4, .1]];
    } else {
      const solo = r(10) < .7 ? entre(11, .01, .14) : r(11), hr = solo + entre(12, -.05, .05), sr = entre(13, .04, r(14) < .3 ? .45 : .2), lr = entre(15, .22, .36);
      const RO = [cor(hr, sr, lr), cor(hr + .02, sr, lr + .27), cor(solo + .04, .4, .42)], des = cor(solo, entre(16, .3, .6), entre(17, .5, .66)), sav = cor(solo + .04, .35, .48);
      const agH = r(20) < .55 ? entre(21, .5, .6) : r(21), AG = [cor(agH - .03, .7, .36), cor(agH + .05, .75, .17), cor(agH - .05, .55, .62), cor(agH - .02, .6, .43)];
      const praia = um(22, [cor(.11, .6, .75), cor(.09, .5, .7), [.95, .93, .9], [.2, .19, .2], cor(.96, .5, .8), cor(solo, .45, .68)]), hn = r(23), neve = r(24) < .72 ? [.95, .97, 1] : cor(hn, .75, .86);
      const vh = r(30) < .2 ? entre(31, .24, .36) : r(31), vs = entre(32, .32, .62), vd = (r(33) - .5) * .22, vl = entre(34, .85, 1.15), V = [cor(vh, vs, .27 * vl), cor(vh + vd * .5, vs * .85, .37 * vl), cor(vh + vd, vs * .8, .24 * vl), mx(cor(vh + vd, vs * .35, .45), des, .3)];
      let atm = r(40) < .3 ? cor(entre(41, .52, .62), .9, .62) : cor(r(41), entre(42, .6, 1) * (r(41) > .17 && r(41) < .45 ? .42 : 1), entre(43, .55, .68)); // céu verde-limão puro cansa: esses saem mais suaves
      const plantas = p => { S.pal = [...V, mx(sav, V[1], .35), des, ...RO, praia, neve, ...AG, [1, .4, .1]]; S.dens = p; S.flora = um(50, ['misto', 'copa', 'pinho', 'cogumelo', 'misto', 'cristal']); S.tam = entre(51, .8, S.flora === 'cogumelo' ? 2.6 : 1.7); S.alto = entre(52, .75, 1.6); S.bio = r(53) < .4 ? entre(54, .5, 1) : 0; S.umid = entre(55, -.16, .1); };
      const seco = (a, b) => { S.pal = [a, mx(a, b, .3), mx(a, b, .55), mx(a, b, .4), mx(b, a, .2), b, ...RO, a, neve, ...AG, [1, .4, .1]]; };
      S.amp = entre(6, .8, 1.5); S.mont = entre(7, .6, 1.25);
      if (tipo === 'oceano') {
        const v = r(60); S.molhado = 1; S.esc = .26; S.cap = entre(61, .74, .95); S.neve = 0; plantas(entre(62, .5, 1.2));
        if (v < .45) { S.mar = entre(63, .6, .64); S.especie = 'mundo de água'; S.f *= 1.3; } else { S.mar = entre(63, .53, .57); S.especie = 'mundo de arquipélagos'; S.f *= 1.5; } S.mont *= 1.2;
      } else if (tipo === 'vivo') {
        S.molhado = 1; S.mar = entre(63, .41, .52); S.esc = .3; S.cap = r(64) < .25 ? 9 : entre(61, .7, .92); S.neve = entre(65, -.12, .12); plantas(entre(62, .6, 1.5));
        S.especie = S.bio ? 'mundo de plantas luminosas' : S.flora === 'cogumelo' ? 'mundo de cogumelos' : S.flora === 'cristal' ? 'jardim de cristais' : S.umid < -.1 ? 'mundo de florestas' : 'mundo vivo'; if (r(66) < .25) S.mesa = .8;
      } else if (tipo === 'gelo') {
        const v = r(60), g = r(61) < .6 ? [.92, .96, 1] : neve; S.molhado = 1; S.mar = entre(63, .42, .52); S.esc = .28; S.amp = entre(6, 1.1, 1.7); S.mont = entre(7, 1, 1.5); S.neve = .3; plantas(0);
        S.pal[10] = g; S.pal[11] = cor(agH - .03, .55, .55); S.pal[12] = cor(agH + .03, .6, .3); S.cap = v < .3 ? entre(64, .3, .5) : -1; S.especie = v < .3 ? 'mundo de gelo com um mar no equador' : v < .75 ? 'mundo de gelo com montanhas' : 'mundo de geleiras e fendas'; if (v < .3) { S.dens = .5; S.neve = .05; } if (v >= .75) S.can = 1;
        for (let i = 0; i < 4; i++) S.pal[i] = v < .3 ? S.pal[i] : mx(RO[1], g, .5); if (r(41) < .5 || r(40) < .3) atm = cor(entre(41, .5, .62), .8, .72);
      } else if (tipo === 'lava') {
        S.molhado = 1; S.marT = 1; S.mar = entre(63, .4, .52); S.esc = .28; S.mont = entre(7, .9, 1.5); S.amp = entre(6, 1, 1.7); const q = cor(solo, .2, .16), lv = r(60) < .7 ? [1, .4, .08] : um(61, [[.25, .6, 1], [.3, 1, .35], [1, .25, .8], [.75, .35, 1]]);
        seco(q, cor(solo + .03, .3, .26)); S.pal[6] = [.1, .09, .09]; S.pal[7] = [.27, .24, .23]; S.pal[8] = mx([.3, .2, .15], lv, .25); S.pal[9] = [.13, .11, .11]; S.pal[15] = lv; S.cr = r(62) < .4 ? .5 : 0; S.especie = lv[0] === 1 && lv[1] === .4 ? 'mundo de lava' : 'mundo de lava colorida'; atm = r(63) < .5 ? cor(.03, 1, .57) : mx(lv, [.9, .5, .4], .4);
      } else if (tipo === 'lua') {
        const cz = [.6, .59, .58], g = r(60) < .45 ? cz : mx(cz, cor(r(61), .4, .55), entre(62, .3, .9)); seco(g, esc(g, entre(63, .55, .75))); S.cr = entre(64, .4, 1); S.mont = entre(7, .35, 1); S.can = r(65) < .3 ? .7 : 0; S.especie = 'lua'; if (r(66) < .3) S.neve = .15;
      } else { // deserto
        const v = r(60); seco(des, cor(solo + entre(61, -.08, .08), .42, .38));
        if (v < .22) { S.duna = 1; S.mont = .5; S.mar = .34; S.esc = .7; S.especie = 'mundo de dunas'; } else if (v < .45) { S.can = 1; S.duna = .3; S.especie = 'mundo de cânions'; } else if (v < .65) { S.mesa = 1; S.duna = .4; S.especie = 'mundo de chapadas'; }
        else if (v < .85) { S.cr = 1; S.mont = .6; S.especie = 'mundo de crateras'; } else { S.dens = .5; S.flora = 'cristal'; S.tam = entre(51, 1.2, 3); S.alto = 1.4; S.bio = .7; const c = r(62); for (let i = 0; i < 4; i++) S.pal[i] = mx(S.pal[i], cor(c, .6, .45), .18); S.cristal = cor(c, .75, .58); S.especie = 'deserto de cristais'; }
        S.neve = r(64) < .4 ? 0 : -9; S.cap = r(65) < .35 ? entre(66, .78, .93) : 9;
      }
      // CLIMA também é sorteado: o que cai do céu, quanto, com que vento, com raios ou não. p: 1 = grãos, 0 = riscos · v: queda (u/s) · som: o que se ouve e bate no vidro
      const cai = { chuva: { p: 0, cor: mx(AG[2], [1, 1, 1], .35), v: 55, tam: .9, op: .34, som: 'chuva' }, granizo: { p: 1, cor: [.93, .97, 1], v: 58, tam: entre(101, .7, 1.3), op: .95, som: 'pedra' }, neve: { p: 1, cor: neve, v: 7, tam: .45, op: .8, som: 'neve' },
        esporos: { p: 1, cor: mx(V[1], [1, 1, 1], .4), v: 1.6, tam: .5, op: .85, bri: .8 }, cinza: { p: 1, cor: [.3, .28, .28], v: 5, tam: .6, op: .85 }, brasas: { p: 1, cor: mx(S.pal[15], [1, 1, .7], .25), v: -5, tam: .5, op: 1, bri: 1 },
        diamantes: { p: 1, cor: cor(r(102), .5, .85), v: 34, tam: .55, op: 1, bri: 1, som: 'pedra' }, vidro: { p: 0, cor: [.75, 1, .95], v: 40, tam: 1.6, op: .5, som: 'pedra' }, areia: { p: 0, cor: mx(des, [1, 1, 1], .2), v: 6, tam: .7, op: .4 }, chuvacor: { p: 0, cor: cor(r(102), .8, .7), v: 45, tam: 1.3, op: .5, som: 'chuva' }, petalas: { p: 1, cor: cor(r(102), .7, .72), v: 4, tam: .75, op: .95 } };
      const lista = { vivo: ['chuva', 'chuva', 'esporos', 'chuvacor', 'granizo', 'petalas', 'neve'], oceano: ['chuva', 'chuva', 'granizo', 'chuvacor', 'chuva'], gelo: ['neve', 'neve', 'granizo', 'diamantes'], lava: ['cinza', 'brasas', 'brasas', 'chuvacor'], deserto: ['areia', 'areia', 'vidro', 'diamantes', 'granizo', 'chuvacor'] }[tipo];
      if (lista && r(103) < .85) { const k = um(104, lista); S.clima = { ...cai[k], nome: k, freq: entre(105, .3, .62) }; }
      S.raio = r(106) < .35 || S.clima && S.clima.nome === 'granizo' ? entre(107, .5, 1.5) : 0; S.g = entre(108, .6, 1.35); S.aguaLuz = S.molhado && !S.marT && r(109) < .3 ? entre(110, .6, 1) : 0;
      const nv = r(111) < .3 ? entre(112, .12, .3) : 0, vt = r(113) < .5 ? entre(114, 8, tipo === 'deserto' ? 46 : 30) : 0; S.perfil = { vento: vt, ctl: entre(115, .85, 1.15), turb: entre(116, .6, 1.2), nevoa: nv ? [...atm, nv] : null, hazeK: nv ? 1.2e-3 * nv : 0, part: tipo === 'deserto' && vt > 20 ? 'poeira' : null, cor: mx(des, [1, 1, 1], .15), vidro: tipo === 'deserto' ? 'poeira' : null };
      { const b = entre(117, 260, 420), cb = { oceano: [.3, .75], vivo: [.2, .65], gelo: [.1, .5], lava: [.35, .75], deserto: [0, .28] }[tipo] || [0, 0], tn = mx(atm, [1, 1, 1], entre(118, .25, .9)).map(v => .3 + .8 * v); S.nuv = { b, t: b + entre(119, 140, 480), cob: entre(120, cb[0], cb[1]), tom: tipo === 'lava' ? tn.map(v => v * .55) : tn }; }
      S.atmo = hex(atm);
    }
    // paisagem: flores, faixas de minério, céu em dois tons e formas grandes do relevo (torres de pedra, vulcões)
    S.torre = S.cone = 0; S.flo = !F && S.dens > .3 && S.flora !== 'cristal' ? entre(130, .6, .95) : 0; S.min = F ? .3 : S.dens > .3 ? .6 : .9; S.ft = R / 420;
    if (F) S.pal[16] = mx(F.A, F.C, .55), S.pal[17] = mx(F.A, F.B, .5);
    else {
      if (S.flo) { const f = r(131); S.pal[16] = cor(f, .62, .6); S.pal[17] = cor(f + entre(132, .12, .5), .72, .62); } else { S.pal[16] = mx(S.pal[5], cor(r(131) < .6 ? entre(132, -.06, .13) : r(132), .6, .48), .55); S.pal[17] = mx(S.pal[5], [1, .95, .86], .45); }
      const ha = r(133) < .5 ? .5 : entre(134, .08, .3), at = parseInt(S.atmo) / 1, R1 = (at >> 16 & 255) / 255, G1 = (at >> 8 & 255) / 255, B1 = (at & 255) / 255, m1 = Math.max(R1, G1, B1), m2 = Math.min(R1, G1, B1), h0 = m1 === m2 ? 0 : (m1 === R1 ? (G1 - B1) / (m1 - m2) : m1 === G1 ? 2 + (B1 - R1) / (m1 - m2) : 4 + (R1 - G1) / (m1 - m2)) / 6; S.hor = cor(h0 + ha * (r(135) < .5 ? 1 : -1) * .6, .75, .76);
      if (tipo !== 'lua') { const t = r(136), v = r(137); S.mont *= 1.2; if (tipo === 'lava') S.cone = v < .75 ? entre(138, .7, 1) : 0; else if (tipo === 'oceano') { S.cone = v < .5 ? entre(138, .6, .95) : 0; S.torre = t < .5 ? entre(139, .6, 1) : 0; }
        else if (tipo === 'vivo') { S.torre = t < .5 ? entre(139, .6, 1) : 0; S.cone = v < .3 ? entre(138, .6, .9) : 0; } else if (tipo === 'gelo') S.torre = t < .45 ? entre(139, .5, 1) : 0; else S.torre = S.duna === 1 ? 0 : t < .6 ? entre(139, .6, 1) : 0; }
    }
    // serras altas (S.alp) e torres dos mundos conhecidos: iguais para todos, como o resto do relevo deles
    S.alp = F ? { Marte: 1, Lua: .7, 'Mercúrio': .8, 'Plutão': .9, Io: 1, 'Titã': .7, 'Tritão': .6, Ceres: .5, 'Titânia': .7, Oberon: .7, Caronte: .7, Ganimedes: .6, Calisto: .4, Reia: .5, Europa: .4, 'Éris': .6 }[nome] || 0 : tipo === 'lua' ? entre(141, .4, .9) : S.duna === 1 ? .35 : entre(141, .7, 1.25);
    if (F) S.torre = { Marte: .9, 'Titã': .7, Io: .5 }[nome] || 0, S.cone = nome === 'Io' ? .85 : 0;
    S.R = R; S.kr = KR; S.topo = 0; S.e = 3 * KR; S.e2 = 2 * KR;
    const r3 = R / S.e; S.A = F ? Math.min(260, r3 * .08 * S.amp) : Math.min(tipo === 'lua' ? 220 : 340, r3 * .07 * S.amp); S.alp *= Math.min(1, R / 9e5); S.topo = S.A * 1.15 + S.alp * 460; return S;
  }
  const NOMES_FORA = ['Terra', 'Vênus', 'Júpiter', 'Saturno', 'Urano', 'Netuno', 'Sol'], nomeLivre = n => NOMES_FORA.indexOf(n) < 0;

  // cratera: uma por célula, bacia funda e borda levantada
  function crat(x, y, z, f, sd) {
    const pw = pesoL(f * 3); if (pw <= 0) return 0;
    x = x * f + sd; y = y * f + sd * 1.7; z = z * f + sd * .6; const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); if (h3(i, j, k + 17) < .38) return 0;
    const cx = h3(i + 3, j, k) * .36 + .32, cy = h3(i, j + 7, k) * .36 + .32, cz = h3(i, j, k + 11) * .36 + .32, d = Math.hypot(x - i - cx, y - j - cy, z - k - cz) / (.12 + .18 * h3(i + 23, j, k)); if (d > 1.7) return 0;
    const b = .4 * Math.exp(-Math.pow((d - 1) * 4, 2)); return pw * (d < 1 ? (d * d - 1) * .85 + b : b * (1 - sst(1.2, 1.7, d)));
  }
  // torre de pedra (0..1): uma por célula, paredes a pique e topo largo · vulcão (0..1): cone com caldeira
  function torre(x, y, z, f, o, reto) {
    if (pesoL(f * 3) <= 0) return 0;
    x = x * f + o[1]; y = y * f + o[2]; z = z * f + o[0]; const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); if (h3(i, j, k + 29) < .3) return 0;
    const cx = h3(i + 5, j, k) * .3 + .35, cy = h3(i, j + 9, k) * .3 + .35, cz = h3(i, j, k + 13) * .3 + .35, d = Math.hypot(x - i - cx, y - j - cy, z - k - cz) / (.2 + .14 * h3(i + 31, j, k)); return d >= 1 ? 0 : (1 - sst(reto ? .6 : .25, 1, d)) * (reto ? .75 + .25 * h3(i, j, k + 3) : .4 + .6 * h3(i, j, k + 3));
  }
  // centro e raio do cone da casa (i, j, k), em EC. F > 0: se a superfície passa perto do eixo e o cone couber na casa, o centro encosta nela (cratera inteira)
  const EC = [0, 0, 0, 0]; function eixo(i, j, k, o, F) {
    const r = .13 + .13 * h3(i + 7, j, k); let a = i + .3 + .4 * h3(i + 1, j, k), b = j + .3 + .4 * h3(i, j + 1, k), c = k + .3 + .4 * h3(i, j, k + 1);
    if (F > 0) { const X = a - o[0], Y = b - o[1], Z = c - o[2], l = Math.hypot(X, Y, Z); if (Math.abs(l - F) < r * .8) { const g = F / l, A = X * g + o[0], B = Y * g + o[1], C = Z * g + o[2]; if (Math.max(Math.abs(A - i - .5), Math.abs(B - j - .5), Math.abs(C - k - .5)) + r <= .5) { a = A; b = B; c = C; } } }
    EC[0] = a; EC[1] = b; EC[2] = c; EC[3] = r; }
  function cone(x, y, z, o, e, F) {
    if (pesoL(3.1 * e * 4) <= 0) return 0;
    x = x * 3.1 + o[0]; y = y * 3.1 + o[1]; z = z * 3.1 + o[2]; const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); if (h3(i, j, k + 41) < .35) return 0;
    eixo(i, j, k, o, F); const d = Math.hypot(x - EC[0], y - EC[1], z - EC[2]) / EC[3]; if (d >= 1) return 0; return Math.pow(1 - d, 1.35) * 1.15 - .42 * (1 - sst(.08, .17, d));
  }
  // VULCÕES ATIVOS perto de uma direção: cones com o eixo na superfície (só esses têm cratera), um em cada tantos. S null: Terra
  function vulcoes(S, x, y, z) {
    if (S && !S.cone) return []; const e = S ? S.e2 : 171, o = S ? S.o : [11.3, 4.7, 23.1], R = S ? S.R : RT, F = 3.1 * e, X = x * F + o[0], Y = y * F + o[1], Z = z * F + o[2], L = [], I = Math.floor(X), J = Math.floor(Y), K = Math.floor(Z);
    for (let i = I - 1; i <= I + 1; i++) for (let j = J - 1; j <= J + 1; j++) for (let k = K - 1; k <= K + 1; k++) { if (h3(i, j, k + 41) < .35) continue; eixo(i, j, k, o, F); const cx = EC[0] - o[0], cy = EC[1] - o[1], cz = EC[2] - o[2], r = EC[3], l = Math.hypot(cx, cy, cz); if (Math.abs(l - F) > r * .1 || h3(i, j, k + 67) > (S ? .4 : .3)) continue;
      const d = [cx / l, cy / l, cz / l]; if (Math.floor(d[0] * F + o[0]) !== i || Math.floor(d[1] * F + o[1]) !== j || Math.floor(d[2] * F + o[2]) !== k) continue; if (!S) { terra(d[0], d[1], d[2]); if (T.v < .1 || T.h < 480) continue; } else { const p = campo(S, d[0], d[1], d[2]); if (p.v < .05 || p.lago > 0 || p.rio < .05) continue; } L.push({ d, r: r / F * R, id: 'v' + i + ',' + j + ',' + k, s: h3(i, j, k + 3) }); }
    return L;
  }
  // saída em c: h altura (u) · v forma/sinal (<0 mar) · u secura · r campo do rio · l campo do lago. Tudo contínuo (sem degraus entre vértices)
  const c = { h: 0, v: 0, u: 0, rio: 1, lago: -1, cid: 0, pista: 0 };
  function campo(S, nx, ny, nz) {
    const [ox, oy, oz] = S.o, E = S.e, E2 = S.e2, KL = S.kr; let a = .5, h = 0, f = S.f; for (let i = 0; i < 7; i++) { h += a * vl(nx, ny, nz, f, ox, oy, oz); f *= 2.03; a *= .5; }
    { h = .5 + (h - .5) * .85; let l = 0; a = .5; f = S.f * KL; for (let i = 0; i < 6; i++) { l += a * (vl(nx, ny, nz, f, oy, oz, ox) - .5); f *= 2.03; a *= .5; } h += l * .5; } // costas, ilhas e lagos do tamanho que se vê voando
    const v = (h - S.mar) / S.esc; c.u = vl(nx, ny, nz, 3 * E2, oy, oz, ox) * .6 + S.umid; c.u += .4 * vl(nx, ny, nz, 4.3, oz, ox, oy);
    let rio = 1, l0 = -1; if (S.molhado) { const pr = pesoL(20 * E), pl = pesoA(5 * E); rio = mix(.3, Math.abs(vl(nx, ny, nz, 4 * E, ox + 40, oy, oz) - .5), pr); l0 = mix(-.35, vn3(nx * 5 * E + oz + 20, ny * 5 * E + ox, nz * 5 * E + oy) - .74, pl); c.rio = rio + sst(.4, .6, v) * .6; c.lago = l0 - .35 * sst(.3, .45, v); } else { c.rio = 1; c.lago = -1; }
    if (S.molhado && v <= 0) { c.h = 0; c.v = Math.max(-1, (h - S.mar) * 2.5); return c; }
    const vv = Math.max(0, Math.min(1, v)), m = S.fm * E, r = vl(nx, ny, nz, m, ox + 11, oy, oz), r1 = 1 - Math.pow(Math.abs(2 * r - 1), 1.6), r2 = 1 - Math.pow(Math.abs(2 * vl(nx, ny, nz, m * 2.1, oz, ox, oy) - 1), 1.4);
    let mt = r1 * r1 * (.78 + .22 * r2 * r2); if (LX > 0) mt = mix(.45, mt, pesoL(m)); // de longe, a cordilheira entra pela média
    { const g = 1 - Math.abs(2 * vl(nx, ny, nz, 5.3, oy + 9, oz, ox) - 1), g2 = 1 - Math.abs(2 * vl(nx, ny, nz, 23, oz + 5, ox, oy) - 1); mt *= .55 + .75 * sst(.45, .95, g * .7 + g2 * .3); } // cordilheiras de milhares de km
    const mont = mt * sst(.18, .6, vv) * S.mont; let k = Math.pow(vv, 1.5) * .5 + mont * .7;
    if (S.mesa) { const q = k * 5.5, i = Math.floor(q), t = (i + sst(.55, .95, q - i)) / 5.5; k = mix(k, t, S.mesa * .85); }
    if (S.can) { const pc = pesoL(12 * E2), d = Math.abs(vl(nx, ny, nz, 3.1 * E2, oy + 60, oz, ox) - .5) + (vl(nx, ny, nz, 17 * E, ox, oy, oz) - .5) * .025; k = k + (.17 - (1 - sst(.012, .05, d)) * .36 * pc) * S.can * sst(.02, .14, vv);
      { const D = Math.abs(vl(nx, ny, nz, 3.1, oy + 30, oz, ox) - .5) + (vl(nx, ny, nz, 40, ox, oy, oz) - .5) * .02; k -= (1 - sst(.006, .02, D)) * .16 * S.can; } } // e um cânion continental, visível do espaço
    if (S.duna) { const pd = pesoL(23 * E), w = vl(nx, ny, nz, 6 * E, oz, ox, oy) * 5, d = pd > 0 ? Math.abs(2 * vn3(nx * 23 * E + w, ny * 9 * E + oz, nz * 17 * E + w) - 1) : 0; k += mix(.03, (1 - d) * (1 - d * .4) * .07, pd) * S.duna * (1 - sst(.12, .3, mont)); }
    if (S.torre) { const q = sst(.44, .6, vl(nx, ny, nz, 5 * E2, oz + 7, ox, oy)) * sst(.03, .12, vv); if (q > 0) k += torre(nx, ny, nz, S.ft, S.o, S.tipo === 'deserto' || S.mesa || S.marcos) * q * S.torre * .6; }
    if (S.cone) k = Math.max(k, k * .4 + cone(nx * E2, ny * E2, nz * E2, S.o, E2, 3.1 * E2) * S.cone * sst(0, .06, vv));
    if (S.cr) { k += S.cr * (crat(nx, ny, nz, 2.6 * E2, ox) * .36 + crat(nx, ny, nz, 5.7 * E, oy) * .24 + crat(nx, ny, nz, 12 * E, oz) * .15) + .12 * S.cr;
      k += S.cr * (crat(nx, ny, nz, 3.1, oz) * .2 + crat(nx, ny, nz, 7.7, ox) * .2 + crat(nx, ny, nz, 21, oy) * .17 + crat(nx, ny, nz, 67, oz) * .14 + crat(nx, ny, nz, 230, ox) * .12); } // crateras de dezenas a centenas de km
    k = Math.max(0, Math.min(1.15, k));
    if (S.molhado) { k *= sst(0, .05, v) * .85 + .15; if (v < .6) k *= 1 - (1 - sst(.02, .2, rio)) * .55 * (1 - sst(.4, .6, v)); if (v < .45) { const t = Math.min(1, Math.max(0, -l0 / .1)); k *= 1 - (1 - sst(.35, .45, v)) * (1 - t); } }
    if (S.marcos && S.marcos.length) { mk = k; mu = 0; for (const m of S.marcos) marcar(m, nx, ny, nz); k = Math.max(0, Math.min(1.15, mk)); c.u += mu; }
    if (S.planos) for (const p of S.planos) k *= sst(.985, .955, nx * p[0] + ny * p[1] + nz * p[2]); // bocas do túnel: chão plano
    let alto = 0; if (S.alp) { const m2 = sst(.42, .58, vl(nx, ny, nz, .22 * E, ox + 3, oz, oy)) * sst(.08, .3, vv), ps = pesoL(3 * E); if (m2 > 0 && ps > 0) { const a1 = 1 - Math.abs(2 * vl(nx, ny, nz, 1.25 * E, oy + 2, ox, oz) - 1), a2 = 1 - Math.abs(2 * vl(nx, ny, nz, 3 * E, oz + 4, ox, oy) - 1), a3 = 1 - Math.abs(2 * vl(nx, ny, nz, 7 * E, ox + 6, oz, oy) - 1); // serras altas, com vales entre elas
      alto = m2 * ps * S.alp * sst(.35, 1, a1) * (.42 + .4 * a2 * a2 + .18 * a3); if (S.molhado) alto *= sst(-.04, -.16, c.lago) * sst(.06, .15, c.rio); if (S.planos) for (const p of S.planos) alto *= sst(.985, .955, nx * p[0] + ny * p[1] + nz * p[2]); k = Math.min(1.15, k + alto * .3); } }
    c.h = k * S.A + alto * 460; c.v = Math.max(.02, k); return c;
  }
  // ---------- TERRA: a MESMA função gera a malha, a cor, a floresta e a colisão. Cordilheiras largas, lagos e rios.
  // Todos os campos são CONTÍNUOS (sem saltos de valor): a placa de vídeo interpola entre vértices, e um salto virava linhas retas e quadrados de água.
  const AMP = 260, RT = 14400 * KR, T = { h: 0, v: 0, u: 0, rio: 1, lago: -1, cid: 0, pista: 0 };
  // neve do inverno no chão, nos telhados e nas árvores: o norte e o sul frios, antes da calota. A mesma conta está nos shaders (planetas.js e paisagem.js)
  const inverno = (x, y, z) => sst(.66, .72, Math.abs(y) + .02 * Math.sin(x * 23) + .02 * Math.sin(z * 31 + y * 17));
  // ILHAS do mar aberto: uma por casa de 9 mil u, em arquipélagos. il: 1 atol · 2 bancos de areia · 3 mata com praia · 4 vulcânica · 5 vila branca · 6 falésias (mares frios). Devolve a altura do fundo (raso turquesa em volta)
  function ilha(x, y, z, v, ay, lg) {
    const F = RT / 9000, pz = pesoL(F * 5) * lg; if (pz <= 0) return v; const X = x * F + 517.3, Y = y * F + 291.7, Z = z * F + 843.1, i = Math.floor(X), j = Math.floor(Y), k = Math.floor(Z);
    if (h3(i, j, k + 71) > (vl(x, y, z, 330, 6, 2, 9) > .54 ? .9 : .3)) return v; let cx = i + .35 + .3 * h3(i + 3, j, k) - 517.3, cy = j + .35 + .3 * h3(i, j + 3, k) - 291.7, cz = k + .35 + .3 * h3(i, j, k + 3) - 843.1; const L = Math.hypot(cx, cy, cz); cx /= L; cy /= L; cz /= L;
    const fora = (q, n) => q - n < .28 || q - n > .72; if (fora(cx * F + 517.3, i) || fora(cy * F + 291.7, j) || fora(cz * F + 843.1, k)) return v;
    const n = h3(i, j, k + 19), t = ay > .5 ? 6 : n < .24 ? 1 : n < .4 ? 2 : n < .68 ? 3 : n < .84 ? 4 : 5, rad = t === 5 ? 1500 : 700 + 950 * h3(i, j, k + 37), l = Math.hypot(x - cx, y - cy, z - cz) * RT / rad; if (l > 1.55) return v;
    const e = l + ((vl(x, y, z, RT / 1100, 3, 8, 1) - .5) * .5 + (vl(x, y, z, RT / 330, 6, 2, 7) - .5) * .16) * (t === 1 ? .35 : t === 5 ? .5 : 1), s = 1 - e - (1 - sst(1.55, 1.25, l)), beira = sst(-.55, -.12, s) * pz; T.ib = beira; T.v0 = v * .75; /* formas(): o vulcão olha o fundo de antes do raso da ilha e se afasta dela. Sem isto o raso acendia o cone só em volta da ilha: um muro de 800 u no mar */ let q = s, h = 0, u = .3;
    if (t === 1) q = (.17 - Math.abs(e - .78)) * 3 - .9 * sst(.55, .72, vl(x, y, z, RT / 800, 2, 4, 6)); else if (t === 2) q = (vl(x, y, z, RT / 420, 8, 3, 5) - .56) * 3 * sst(0, .3, s) - .02;
    if (q <= 0) return mix(v, Math.max(v, -.045 + .04 * sst(-.3, 0, q)), beira); if (pz < .5) return mix(v, -.01, beira);
    if (t < 3) h = 5 * sst(0, .3, q); else if (t === 3) h = 5 * sst(0, .1, s) + sst(.2, .85, s) * (60 + 190 * crista(x, y, z, RT / 700, 2, 5, 3)); else if (t === 4) h = 7 * sst(0, .08, s) + rad * .5 * Math.pow(sst(.08, 1, s), 1.4) * (.8 + .4 * crista(x, y, z, RT / 420, 1, 6, 3)) - 150 * sst(.12, .04, l); else if (t === 5) h = 4 * sst(0, .05, s) + 12 * sst(.06, .3, s); else { h = 95 * sst(0, .06, s) * (.5 + vl(x, y, z, RT / 1300, 5, 5, 1)) + 170 * sst(.25, 1, s) * crista(x, y, z, RT / 800, 4, 1, 7); }
    if (t === 5) u = .5; T.il = t; T.ba = t === 5 ? 0 : t === 6 ? .45 : 1; T.bt = t === 5 ? 0 : 1; /* falésia: capim sem lavoura nem mata */ T.h = h; T.v = T.s = Math.min(1, .03 + .085 * sst(0, t < 3 ? .5 : .16, q) + h / 900); T.u = u; T.rio = T.rs = .5; T.lago = -.35; T.vs = -1; T.pista = T.pl = T.vil = T.cb = 0; T.hp = h; T.por = .1; T.vila = true; T.cid = t === 5 ? .75 * sst(.2, .34, s) : 0; return v;
  }
  // onda de areia: sobe devagar contra o vento e cai de uma vez do outro lado. per: distância entre cristas
  function onda(x, y, z, per) { const f = RT / per, p0 = pesoL(f); if (p0 <= 0) return .4; let p = (x * .78 + z * .52 + y * .35) * f + (vl(x, y, z, f / 4.2, 3, 1, 7) - .5) * 5 + (vl(x, y, z, f / 1.5, 6, 6, 2) - .5) * .7; p -= Math.floor(p); return mix(.4, p < .72 ? Math.pow(p / .72, 1.5) : Math.pow((1 - p) / .28, 1.2), p0); }
  function biomas(x, y, z, q) { // o relevo de cada bioma, depois de escolhidos rio, cidade e aeroporto (q: longe dele)
    if (T.bd > 0) { const w = T.bd * (1 - T.oa) * q, g = vl(x, y, z, RT / 2600, 4, 9, 2), h = onda(x, y, z, 560) * (26 + 60 * g) + 120 * sst(.45, .95, g); T.h += w * h; T.v += w * h * .0006; }
    if (T.bl > 0) { const w = T.bl * q, p = onda(x, y, z, 260), g = sst(.36, .5, vl(x, y, z, RT / 1700, 1, 3, 8)); T.h += w * sst(.18, 1, p) * 26; T.lago = mix(T.lago, (.42 - p) * .5 * g - .2 * (1 - g), w); }
    if (T.fi > 0 && T.v > 0) { const w = T.fi * q * sst(.066, .15, T.fn) * sst(0, .09, T.vr); /* vr: sem o piso de .02 de T.v, que nunca deixava isto chegar a zero: na praia havia uma parede de 400 u */ if (w > 0) { const h = w * (190 + 420 * crista(x, y, z, 9 * KR, 3, 6, 1) + 90 * crista(x, y, z, 31 * KR, 1, 2, 8)), s = sst(0, .2, w); T.h += h; T.v += h * .0011; T.rio = mix(T.rio, .5, s); T.rs = mix(T.rs, T.rs < 0 ? -.5 : .5, s) + (T.rs < 0 ? -40 : 40) * sst(.3, .9, s); T.lago = mix(T.lago, Math.min(T.lago, -.3), s); } }
  }
  function terraNat(x, y, z) {
    let a = .5, M = -.5, f = 1.55; for (let i = 0; i < 9; i++) { M += a * vl(x, y, z, f, 3.7, 2.6, 4.8); f *= 2.07; a *= .52; } M -= .015; // continentes
    let l = -.5, lS = 0, F = 1.6 * KR; a = .5; for (let i = 0; i < 6; i++) { l += a * vl(x, y, z, F, 3.7, 2.6, 4.8); F *= 2.03; a *= .5; if (i === 1) lS = l + .117; } // o relevo que se vê voando
    let W = -.471; for (let i = 0, f = 52, a = .42; i < 4; i++) { W += a * vl(x, y, z, f, 6.1, 1.7, 8.3); f *= 3.6; a *= .62; } // médio porte (4 a 180 mil u): planaltos, baixadas e mares interiores
    const Mo = M > 0 ? .3 * Math.tanh(M * 7) + (W * .5 + .02) * Math.min(1, M * 9) : .85 * Math.tanh(M * 4.5), km = 1.15 * (M > 0 ? 1 : 1 - .45 * Math.min(1, -M * 6)), K = KR; let v = Mo + l * km, Mi = M; T.vs = Mo + lS * km; // vs: o mesmo sem o recorte miúdo, para as formas grandes subirem devagar
    // BIOMAS especiais, cada um de 0 a 1, só onde o clima deixa: ba Amazônia · bp pantanal · bd mar de dunas (oa: oásis) · bl lençóis (dunas brancas com lagoas) · fi fiordes · il ilha do mar aberto. bt: o maior deles
    const ay = Math.abs(y), u0 = vl(x, y, z, 6 * K, 1, 8, 4) * .34 + sst(.4, .8, vl(x, y, z, 3.4, 8, 1, 6) * .75 + vl(x, y, z, 17, 2, 5, 3) * .25) * .46 + (vl(x, y, z, 95, 4, 1, 9) - .5) * .3 + (vl(x, y, z, 640, 7, 3, 2) - .5) * .22 + .1; // seco: desertos do tamanho de países
    T.ba = T.bp = T.bd = T.bl = T.oa = T.fi = T.il = T.bt = T.ib = T.vr = 0; T.fn = 1;
    if (v < 0 && M < -.012) { v = ilha(x, y, z, v, ay, sst(-.012, -.035, M)); /* longe do continente */ if (T.il) return T; }
    let on = 0; if (v > 0) {
      T.bp = sst(.6, .68, vl(x, y, z, 230, 2, 9, 4)) * sst(.55, .48, ay) * sst(.58, .5, u0) * sst(.4, .28, v); T.ba = sst(.34, .27, ay) * sst(.5, .4, u0) * sst(.5, .32, v) * (1 - T.bp);
      T.bd = sst(.56, .64, u0) * sst(.4, .5, vl(x, y, z, 170, 8, 3, 1)) * sst(.64, .58, ay) * sst(.55, .4, v); if (T.bd > 0) { on = vl(x, y, z, 5 * K, 7, 4, 9); T.oa = T.bd * sst(.78, .84, on); }
      T.bl = sst(.62, .7, vl(x, y, z, 260, 5, 6, 2)) * sst(.36, .44, u0) * sst(.5, .42, ay) * sst(.36, .24, v) * (1 - T.bd) * (1 - T.bp);
      T.fi = sst(.58, .64, ay) * sst(.85, .81, ay) * sst(.47, .55, vl(x, y, z, 190, 3, 3, 8));
      if (T.fi > 0) { const wx = (vl(x, y, z, 9 * K, 2, 7, 7) - .5) * .09 / K, F = 3.4 * K, p = pesoA(F); T.fn = mix(.5, Math.abs(vn3((x + wx) * F + 2, (y - wx) * F + 6, (z + wx) * F + 1) - .5), p); v = mix(v, -.25, T.fi * (1 - sst(.04, .075, T.fn))); Mi = M * (1 - Math.min(1, T.fi * 2)); } // braço de mar comprido e fundo
      T.bt = Math.max(T.ba, T.bp, T.bd, T.bl);
    }
    const seca = Math.max(T.bd, T.bl);
    let pr = pesoA(12 * K), rn = vn3(x * 12 * K + 40, y * 12 * K + 7, z * 12 * K + 1) - .5 /* sem o filtro de vl: ele levaria a .5, que é o meio do rio */; if (T.ba > 0) { const F = 1.7 * K, w = (vl(x, y, z, 7 * K, 5, 5, 2) - .5) * .13 / K; rn = mix(rn, vn3((x + w) * F + 3, (y - w) * F + 8, (z + w) * F + 5) - .5, T.ba); pr = mix(pr, pesoA(F), T.ba); } // Amazônia: em vez de muitos rios finos, poucos e largos, cheios de voltas
    const rio = mix(.3, Math.abs(rn), pr); let l0 = mix(-.35, vn3(x * 15 * K + 20, y * 15 * K + 3, z * 15 * K + 9) - .74, pesoA(15 * K)); if (T.bp > 0) l0 = mix(l0, (vl(x, y, z, 31 * K, 4, 1, 3) * .6 + vl(x, y, z, 74 * K, 8, 2, 5) * .4 - .57) * .8, T.bp); if (T.bd > 0) l0 = mix(l0, (on - .88) * 3, T.bd); if (T.bl > 0) l0 = mix(l0, -.35, T.bl); if (T.fi > 0) l0 = mix(l0, -.35, T.fi); /* o peso segue o tamanho do lago (~900 u): ele só se desfaz quando já é um ponto na tela */
    T.u = mix(mix(mix(mix(u0, Math.min(u0, .28), T.ba), .32, T.bp), mix(Math.max(u0, .85), .28, T.oa), T.bd), .6, T.bl);
    { const af = sst(.4, .6, v); T.rio = rio + af * .6; T.rs = rn + (rn < 0 ? -1 : 1) * (af * .6 + 40 * sst(.08, .4, af)); /* o 40: sem ele sobra um fio de água onde o rio já acabou */ } /* com o lado da margem: na malha grossa o rio continua inteiro */ T.lago = l0 - .35 * sst(.3, .45, v); T.cid = 0; T.cb = 0; T.pista = 0; T.pl = 0; // na montanha o rio se afasta do limiar devagar (sem degrau)
    if (v <= 0) { // água parada DENTRO do continente: funda desde a beira. Rasa por igual, vista do alto virava um borrão ciano ao lado da água escura
      const fu = sst(0, .04, Mi); T.h = 0; T.s = T.v = Math.max(-1, v * .75 - fu * .13); T.lago = mix(Math.min(T.lago, -.01), Math.max(T.lago, .2), fu); return T; }
    if (seca > 0) { T.rio = mix(T.rio, .5, seca); T.rs = mix(T.rs, T.rs < 0 ? -.5 : .5, seca) + (T.rs < 0 ? -40 : 40) * sst(.3, .9, seca); } /* nas dunas não corre rio */ if (Mi > 0 && v < .1) T.lago = mix(T.lago, Math.max(T.lago, -.005 - v * 4), sst(0, .04, Mi) * (1 - seca)); // a margem dela desce aos poucos, sem franja; lago > 0 no mar diz à cor (planetas.js) que é água de dentro
    const g = 1 - Math.abs(2 * vl(x, y, z, 2.7, 9, 4, 7) - 1), g2 = 1 - Math.abs(2 * vl(x, y, z, 11, 1, 6, 2) - 1), serra = sst(.62, .95, g * .75 + g2 * .25), vv = Math.min(1, v + serra * .3 * sst(.05, .25, v)); // cordilheiras de milhares de km
    const r = vl(x, y, z, 21 * K, 11, 5, 2), ridge = 1 - Math.pow(Math.abs(2 * r - 1), 1.6), r2 = vl(x, y, z, 45 * K, 2, 9, 6), ridge2 = 1 - Math.pow(Math.abs(2 * r2 - 1), 1.4); // crista arredondada
    let mt = ridge * ridge * (.78 + .22 * ridge2 * ridge2); if (LX > 0) mt = mix(.42, mt, pesoL(21 * K)); const mont = mt * sst(.2, .6, vv);
    let k = Math.min(1, Math.pow(vv, 1.5) * .5 + mont * .7), ks = Math.min(1, Math.pow(vv, 1.5) * .5 + .42 * sst(.2, .6, vv) * .7); // ks: a altura sem as cristas, igual em bloco fino e grosso (a cor vista do alto sai dela)
    if (v < .6) k *= 1 - (1 - sst(.02, .2, rio)) * .55 * (1 - sst(.4, .6, v)); // rio: vale estreito
    if (v < .45) { const t = Math.min(1, Math.max(0, -l0 / .1)); k *= 1 - (1 - sst(.35, .45, v)) * (1 - t); } // lago: bacia plana
    if (T.bt > 0) { const f = q => mix(mix(mix(q * (1 - .5 * T.ba), .035, T.bp * .94), q * .5 + .02, T.bd), .04, T.bl * .9); k = f(k); ks = f(ks); } // planícies: pantanal e lençóis são quase lisos
    T.vr = v; T.h = k * AMP; T.v = Math.max(.02, k); T.s = Math.max(.02, ks); if (T.bt > 0) { const w = Math.max(T.bp, T.bl); T.v = mix(mix(T.v, .12, w), Math.max(.13, T.v), T.bd); T.s = mix(mix(T.s, .12, w), Math.max(.13, T.s), T.bd); }
    // cidades: manchas em terra baixa, longe do gelo, do deserto fundo, dos lagos e da beira dos rios. De longe, só as regiões povoadas
    const pc = pesoL(34 * K), povo = sst(.42, .62, vl(x, y, z, 9, 4, 2, 7) * .6 + vl(x, y, z, 37, 6, 1, 3) * .4);
    let cz = 0, nv = 0; if (pc > 0) { nv = vl(x, y, z, 27 * K, 3, 3, 3) * .7 + vl(x, y, z, 69 * K, 7, 1, 5) * .3; cz = sst(.6, .74, nv); } cz *= pc; // de longe os povoados somem e ficam as cidades grandes, no mesmo lugar e com a mesma forma (as luzes da noite vistas do alto são de planetas.js)
    const vil = cz, nb = vl(x, y, z, 2.6 * K, 5, 8, 2) * .7 + vl(x, y, z, 9 * K, 1, 6, 4) * .3, bg = sst(.58, .68, nb); cz = Math.max(cz, bg); // cidades grandes: manchas de alguns km
    // terreno de cidade: onde há povoado (e bem em volta) a crista some e fica só a subida larga. Usado em terra(), depois de escolhidos os aeroportos
    T.pl = Math.max(pc > 0 ? pc * sst(.5, .61, nv) : 0, sst(.49, .585, nb)) * (1 - sst(.24, .4, ks)); { let c = ks; if (v < .6) c *= 1 - (1 - sst(.02, .3, rio)) * .3 * (1 - sst(.4, .6, v)); if (v < .45) c *= 1 - (1 - sst(.35, .45, v)) * (1 - Math.min(1, Math.max(0, -l0 / .24))); T.hp = c * AMP; }
    // PORTE do lugar: até .18 vilarejo · até .5 cidade pequena · até .8 cidade · acima, metrópole. As manchas pequenas são vilarejos ou cidades pequenas (uma região inteira de cada); a beira das grandes desce de porte e vira subúrbio
    T.por = cz > 0 ? Math.max(.36 * sst(.49, .53, vl(x, y, z, 1.3 * K, 9, 2, 4)), bg * (.64 + .36 * sst(.45, .6, vl(x, y, z, .7 * K, 2, 7, 5)))) : 0; T.vila = T.por < .18;
    T.cid = (.35 + .65 * povo) * sst(.02, .06, k) * (1 - sst(.18, .32, k)) * (1 - sst(.79, .85, ay)) * (1 - T.bp) * (1 - seca) * (1 - sst(.62, .8, T.u) * .8) * sst(-.05, -.15, T.lago) * sst(.03, .07, T.rio); T.vil = T.cid * vil; T.cb = T.cid; T.cid *= cz; return T;
  }
  // FACES DO CUBO: o globo é um cubo inflado; cada face vira uma árvore de blocos (o chão perto da nave é dividido, o de longe não)
  const FACES = [[[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]]], QP = Math.PI / 4;
  const pd = [0, 0, 0]; function dirFace(f, a, b, o = pd) { const [n, u, v] = FACES[f], p = Math.tan(a * QP), q = Math.tan(b * QP), l = 1 / Math.sqrt(1 + p * p + q * q); o[0] = (n[0] + u[0] * p + v[0] * q) * l; o[1] = (n[1] + u[1] * p + v[1] * q) * l; o[2] = (n[2] + u[2] * p + v[2] * q) * l; return o; }
  const fa = [0, 0, 0]; function faceDe(x, y, z, o = fa) { const ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z), f = ax >= ay && ax >= az ? (x > 0 ? 0 : 1) : ay >= az ? (y > 0 ? 2 : 3) : z > 0 ? 4 : 5, [n, u, v] = FACES[f], d = 1 / (x * n[0] + y * n[1] + z * n[2]); o[0] = f; o[1] = Math.atan((x * u[0] + y * u[1] + z * u[2]) * d) / QP; o[2] = Math.atan((x * v[0] + y * v[1] + z * v[2]) * d) / QP; return o; }
  // AEROPORTOS: um lugar por quadrado de ~10 mil u, escolhido no relevo (terra baixa, longe da água); onde não cabe, não há. O chão é aplainado
  // ali na MESMA função que gera tudo. Quem desenha a pista é pista.js.
  const P_L = 290, P_W = 200, P_B = 130, GP = 2 * Math.round(RT * Math.PI / 4 / 10000), portos = new Map(), nat = (x, y, z) => { const g = LX; LX = 0; terraNat(x, y, z); LX = g; };
  function porto(f, i, j) {
    const ch = f + ',' + i + ',' + j; let p = portos.get(ch); if (p !== undefined) return p; p = null; let mel = 0;
    if (portos.size > 3000) portos.clear();
    for (let k = 0; k < 12; k++) { const a = ((i + .15 + .7 * h3(i * 7 + k, j, f + 91)) / GP) * 2 - 1, b = ((j + .15 + .7 * h3(i, j * 7 + k, f + 137)) / GP) * 2 - 1, d = dirFace(f, a, b, []); if (Math.abs(d[1]) > .8) break; nat(...d); if (T.il || T.bp > .2 || T.bd > .2 || T.bl > .2 || T.fi > .2 || T.v < .03 || T.v > .28 || T.lago > -.1 || T.rio < .1 || T.vil > .25) continue; const nota = 1 - Math.abs(T.v - .1) * 3 - T.vil; if (nota > mel) { mel = nota; p = { d, alt: Math.max(3, T.h), v: Math.max(.05, Math.min(.2, T.v)), u: Math.min(.42, T.u) }; } }
    if (p) { const d = p.d, g = h3(i, j, f + 7) * 6.283, e = Math.abs(d[1]) < .9 ? [0, 1, 0] : [1, 0, 0]; let u = [e[1] * d[2] - e[2] * d[1], e[2] * d[0] - e[0] * d[2], e[0] * d[1] - e[1] * d[0]]; const m = Math.hypot(...u); u = u.map(v => v / m); const w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], c = Math.cos(g), s = Math.sin(g);
      p.h = u.map((v, q) => v * c + w[q] * s); const h = p.h; p.s = [h[1] * d[2] - h[2] * d[1], h[2] * d[0] - h[0] * d[2], h[0] * d[1] - h[1] * d[0]]; }
    portos.set(ch, p); return p;
  }
  const pf = [0, 0, 0], ult = { f: -1, i: 0, j: 0, l: [] };
  function portosDe(x, y, z) { // aeroportos que podem tocar este ponto
    faceDe(x, y, z, pf); const i = Math.floor((pf[1] + 1) / 2 * GP), j = Math.floor((pf[2] + 1) / 2 * GP); if (ult.f === pf[0] && ult.i === i && ult.j === j) return ult.l;
    ult.f = pf[0]; ult.i = i; ult.j = j; const p = porto(pf[0], i, j); return ult.l = p ? [p] : []; // a margem de 15% da célula (1500 u) guarda a pista inteira longe da borda
  }
  function portosPerto(x, y, z, n) { faceDe(x, y, z, pf); const [f, a, b] = pf, i = Math.floor((a + 1) / 2 * GP), j = Math.floor((b + 1) / 2 * GP), l = []; for (let p = -n; p <= n; p++) for (let q = -n; q <= n; q++) { const u = i + p, v = j + q; if (u < 0 || v < 0 || u >= GP || v >= GP) continue; const o = porto(f, u, v); if (o) l.push([(o.d[0] - x) ** 2 + (o.d[1] - y) ** 2 + (o.d[2] - z) ** 2, o]); } return l.sort((p, q) => p[0] - q[0]).map(p => p[1]); }
  // crista de uma frequência: 1 no fio, 0 no vale, e a média (.42) quando não cabe na malha
  const crista = (x, y, z, f, a, b, c) => { const p = pesoL(f); if (p <= 0) return .42; const r = 1 - Math.abs(2 * vn3(x * f + a, y * f + b, z * f + c) - 1); return .42 + (r * r - .42) * p; };
  // EROSÃO: sulcos que correm morro abaixo, como a água os cava. A cada volta o sulco muda a inclinação do lugar, e os menores da volta seguinte descem pelos lados dele: ramificam como galhos.
  // gx,gy: inclinação da forma grande nos eixos a,b (rentes ao chão) · alvo: 1 no cume, -1 no fundo do vale (onde é plano não há sulco) · fio: 0 bem na crista da serra, onde a descida vira de lado. Devolve de -1 (leito) a 1 (crista)
  const ES = [[18, .5, 58], [38, .28, 30], [80, .13, 12], [150, .07, 6]]; // frequência, peso, altura em u (para a inclinação)
  function sulcos(x, y, z, a, b, gx, gy, alvo, fio) {
    let e = 0; for (let n = 0; n < 4; n++) { const [f0, w, am] = ES[n], f = f0 * KR, ps = pesoL(f); if (ps <= 0) break; const L = Math.hypot(gx, gy), k = sst(.03, .3, L) * fio; let c = 0, d = 0;
      if (k > 0) { const px = -gy / L, py = gx / L, ax = a[0] * px + b[0] * py, ay = a[1] * px + b[1] * py, az = a[2] * px + b[2] * py, X = x * f + n * 7.3, Y = y * f + n * 3.1, Z = z * f + n * 5.7, ix = Math.floor(X), iy = Math.floor(Y), iz = Math.floor(Z), fx = X - ix, fy = Y - iy, fz = Z - iz, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy), uz = fz * fz * (3 - 2 * fz);
        for (let q = 0; q < 8; q++) { const i = q & 1, j = q >> 1 & 1, l = q >> 2, p = (i ? ux : 1 - ux) * (j ? uy : 1 - uy) * (l ? uz : 1 - uz), g = h3(ix + i, iy + j, iz + l), t = 6.2832 * ((fx - i + (g - .5) * .9) * ax + (fy - j + (g * 57 % 1 - .5) * .9) * ay + (fz - l + (g * 131 % 1 - .5) * .9) * az); /* o sorteio move o centro, não a fase: na crista a descida vira de lado e o desenho continua inteiro */ c += p * Math.cos(t); d -= p * Math.sin(t); }
        c = Math.max(-1, Math.min(1, c * 1.35)); c = 1 - 2 * Math.pow((1 - c) / 2, .75); // crista mais aguda que o leito
        const m = d * k * am * 6.2832 * f / RT * .8; gx += px * m; gy += py * m; }
      e += w * ps * (alvo * .25 + (c - alvo * .25) * k); }
    return e;
  }
  const eA = [0, 0, 0], eB = [0, 0, 0]; function eixos(x, y, z) { const p = Math.abs(y) < .98, l = p ? 1 / Math.hypot(x, z) : 1 / Math.hypot(y, z); if (p) { eA[0] = z * l; eA[1] = 0; eA[2] = -x * l; } else { eA[0] = 0; eA[1] = -z * l; eA[2] = y * l; } eB[0] = y * eA[2] - z * eA[1]; eB[1] = z * eA[0] - x * eA[2]; eB[2] = x * eA[1] - y * eA[0]; }
  const SE = 110; // passo, em u, para medir a inclinação da forma grande
  // FORMAS GRANDES da Terra: serras altas, vulcões, cânions com rio, mesas do deserto e picos de mata que saem do mar. Somam na altura depois de tudo
  // escolhido (aeroporto, cidade, rio e lago não mudam de lugar) e se afastam deles. O que é menor que a malha some aos poucos, como o resto
  const LP = RT * Math.PI / 2 / GP; // lado do quadrado de cada aeroporto
  // MORROS (também em volta dos aeroportos, onde a serra não entra): a onda redonda e comprida ganha cumes desiguais, esporões e ravinas. Rio, lago, cidade e cabeceira da pista não mudam
  function morro(x, y, z, q) {
    if (T.v < .05 || T.h < 24) return; let perto = 1;
    for (const p of portosDe(x, y, z)) { const ex = (x - p.d[0]) * RT, ey = (y - p.d[1]) * RT, ez = (z - p.d[2]) * RT, a = Math.abs(ex * p.h[0] + ey * p.h[1] + ez * p.h[2]), b = Math.abs(ex * p.s[0] + ey * p.s[1] + ez * p.s[2]), bd = Math.min(1 - Math.abs((pf[1] + 1) / 2 * GP % 1 * 2 - 1), 1 - Math.abs((pf[2] + 1) / 2 * GP % 1 * 2 - 1)) * LP / 2;
      perto *= sst(0, 170, Math.hypot(Math.max(0, a - 420), Math.max(0, b - 330))); const vale = (1 - sst(150, 620, b)) * (1 - sst(1300, 2900, a)) * sst(0, 700, bd) * .8; // o eixo da pista é um vale aberto: morro na cabeceira virava um paredão
      if (vale > 0 && T.h > p.alt) { T.h = p.alt + (T.h - p.alt) * (1 - vale); if (T.v > p.v) T.v = p.v + (T.v - p.v) * (1 - vale); } }
    let w = perto * sst(24, 95, T.h) * sst(-.04, -.16, T.lago) * sst(.05, .14, T.rio) * (1 - sst(0, .06, T.cid)) * (1 - .65 * q) * (1 - Math.max(T.bp, T.bd, T.bl)); if (w <= 0) return;
    const K = KR, ow = .03 / K, wx = x + (vl(x, y, z, 9 * K, 4, 4, 1) - .5) * ow, wy = y + (vl(x, y, z, 9 * K, 9, 2, 6) - .5) * ow, wz = z + (vl(x, y, z, 9 * K, 1, 7, 7) - .5) * ow;
    const g = vl(wx, wy, wz, 15 * K, 6, 2, 9) - .5, c1 = crista(wx, wy, wz, 27 * K, 5, 3, 8), c2 = crista(wx, wy, wz, 62 * K, 1, 9, 4), c3 = crista(wx, wy, wz, 145 * K, 7, 4, 2), e = .5 * c1 + .32 * c2 + .18 * c3;
    T.h *= 1 + w * (g * .9 + (e - .47) * .95); T.v = Math.max(.05, T.v + w * ((e - .42) * .16 + g * .1)); }
  function formas(x, y, z) {
    const v = T.v, vs = T.vs; if (v < -.3) return; const K = KR, seco = T.u, ay = Math.abs(y);
    let q = 1; for (const p of portosDe(x, y, z)) { const l = Math.hypot(x - p.d[0], y - p.d[1], z - p.d[2]) * RT; if (l < 3600) { const b = Math.min(1 - Math.abs((pf[1] + 1) / 2 * GP % 1 * 2 - 1), 1 - Math.abs((pf[2] + 1) / 2 * GP % 1 * 2 - 1)) * LP / 2; q = 1 - (1 - sst(1300, 3500, l)) * sst(0, 700, b) - (1 - sst(1000, 1400, l)) * (1 - sst(0, 700, b)); } }
    if (T.il) return; q *= 1 - T.ib; morro(x, y, z, q); if (T.bt > 0 || T.fi > 0) { biomas(x, y, z, q); q *= 1 - Math.max(T.bp, T.bd, T.bl, T.fi, T.ba * .92); } if (q <= 0) return; let m = 0; const terra_ = sst(.02, .07, v), agua = sst(-.04, -.16, T.lago) * sst(.06, .15, T.rio);
    // VULCÃO: 3 km de encosta, neve só no alto e caldeira. A encosta inteira é dele: sem rio, lago nem braço de mar; no mar raso, vira ilha
    const c = q > 0 ? cone(x * 171, y * 171, z * 171, [11.3, 4.7, 23.1], 171, 530.1) * sst(-.28, -.14, T.ib > 0 ? Math.min(v, T.v0) : v) : 0;
    if (c > 0) { const k = c * q, s = sst(.0, .16, c) * q; T.h = mix(T.h, 20 + .12 * T.h, s); T.rio = mix(T.rio, .5, s); T.rs = mix(T.rs, T.rs < 0 ? -.5 : .5, s) + (T.rs < 0 ? -40 : 40) * sst(.3, .9, s); T.lago = mix(T.lago, Math.min(T.lago, -.3), s); T.h += k * 950; m = Math.max(m, k); T.v = mix(v, Math.max(.6 * v, .1), s) + k * .74; T.s = T.v; }
    {
      // encosta já alta ganha ravinas; a serra nova tem crista afiada, esporões e ravinas em cinco tamanhos (era uma soma de curvas redondas: parecia massinha)
      const rg = sst(.37, .52, vl(x, y, z, .3 * K, 3, 9, 5)) * sst(.0, .4, vs) * q * (1 - sst(0, .3, c)), mi = sst(.12, .5, rg), larg = sst(-.02, -.3, T.lago) * sst(.045, .36, T.rio), reg0 = rg * mix(larg, 1, mi), ps = pesoL(3.2 * K), en = sst(.3, .75, T.h / AMP) * q * agua * (1 - sst(0, .3, c));
      if (rg > 0) { const mr = sst(0, .16, rg); T.rio = mix(T.rio, .5, mr); T.rs = mix(T.rs, T.rs < 0 ? -.5 : .5, mr) + (T.rs < 0 ? -40 : 40) * sst(.3, .9, mr); /* bem longe de zero: entre um lado e outro da antiga margem a malha passava por 0 e riscava um fio de água na encosta */ T.lago = mix(T.lago, Math.min(T.lago, -.3), mr); if (v < .12) { T.v = T.s = Math.max(T.v, mix(v, .12, mr)); T.h = Math.max(T.h, 14 * mr); } } // o miolo da serra é inteiro: um rio a cada 1200 u a fatiava em blocos de paredes retas. Eles correm nos vales em volta
      const reg = reg0 * sst(.0, .11, T.v); // a serra nasce da praia: sem isto ela chegava à beira do mar com centenas de metros e era cortada a pique
      if (reg * ps > 0 || en > 0) { const ow = .055 / K, wx = x + (vl(x, y, z, 6 * K, 4, 4, 1) - .5) * ow, wy = y + (vl(x, y, z, 6 * K, 9, 2, 6) - .5) * ow, wz = z + (vl(x, y, z, 6 * K, 1, 7, 7) - .5) * ow;
        const alta = reg * ps > 0, R2 = 2000 * reg * ps, onda = (X, Y, Z) => { const o = 1 - Math.pow(Math.abs(2 * vl(X, Y, Z, 21 * K, 11, 5, 2) - 1), 1.6); return o * o; }; let k = 0, p = 0, b = 0, a0 = 0;
        const pico = (X, Y, Z) => { const a = Math.max(0, (1 - Math.abs(2 * vl(X, Y, Z, 3.2 * K, 8, 3, 6) - 1) - .28) / .72); a0 = a; p = Math.pow(a, 1.45); b = crista(X, Y, Z, 7.7 * K, 5, 1, 9); return R2 * p * (.5 + .28 * b); };
        let ero = .42; if (pesoL(18 * K) > 0) { eixos(x, y, z); const t = SE / RT, bx = eA[0] * t, by = eA[1] * t, bz = eA[2] * t, cx = eB[0] * t, cy = eB[1] * t, cz = eB[2] * t, O2 = AMP * .5 * en, m0 = onda(x, y, z); let gx = O2 * (onda(x + bx, y + by, z + bz) - m0), gy = O2 * (onda(x + cx, y + cy, z + cz) - m0), al = m0 * 2 - 1;
          if (alta) { const g1 = pico(wx + bx, wy + by, wz + bz), g2 = pico(wx + cx, wy + cy, wz + cz), g0 = pico(wx, wy, wz); gx += g1 - g0; gy += g2 - g0; al = mix(al, sst(.0, .55, p) * 2 - 1, sst(0, .12, p * reg * ps)); }
          ero = .42 + .56 * sulcos(wx, wy, wz, eA, eB, gx / SE, gy / SE, al, 1 - .6 * sst(.9, 1, a0) * (alta ? 1 : 0)); } else if (alta) pico(wx, wy, wz);
        if (alta) k = reg * ps * (p * (.5 + .28 * b) + Math.min(1, p * 2) * .22 * ero);
        T.h += k * 2000 + en * (1 - sst(0, .12, k)) * (ero - .4) * 95; m = Math.max(m, k); T.v += k * .85 + (ero - .42) * .3 * Math.max(sst(.06, .3, k), en * .4); } // neve e rocha descem pelas cristas, mata sobe pelas ravinas
    }
    if (v > .02) {
      if (seco > .46 && v < .5) { const w = sst(.46, .56, seco) * terra_ * (1 - sst(.34, .5, v)) * q, lg = sst(-.03, -.12, T.lago), cn = sst(.42, .52, vl(x, y, z, .8 * K, 7, 2, 1));
        const k = w * lg * cn * (.55 * sst(.06, .085, T.rio) + .45 * sst(.12, .145, T.rio)) * pesoA(12 * K); T.h += k * 170; m = Math.max(m, k); // cânion: dois degraus de parede com o rio no fundo
        const tz = w * agua * sst(.46, .58, vl(x, y, z, .9 * K, 1, 6, 8)); if (tz > 0) { const t = Math.max(torre(x, y, z, RT / 1150, [5.1, 8.3, 2.7], true), .75 * torre(x, y, z, RT / 520, [1.9, 3.3, 7.7], true)) * tz; T.h += t * 210; m = Math.max(m, t); } }
    }
    if (seco < .42 && ay < .55 && v < .4) { const w = sst(.42, .36, seco) * sst(.55, .45, ay) * (1 - sst(.16, .42, vs)) * sst(-.32, -.12, vs) * sst(.5, .6, vl(x, y, z, .55 * K, 4, 4, 2)) * q * mix(1, agua, sst(0, .06, v));
      if (w > 0) { // picos de mata: paredão rasgado de alto a baixo e topo quebrado, em grupos (um por casa e todos lisos pareciam bolinhas)
        const f = RT / 300, n1 = vl(x, y, z, f, 3, 5, 8) - .5, n2 = vl(x, y, z, f * 2.6, 7, 1, 2) - .5, o = (n1 * .62 + n2 * .24) * 250 / RT, gr = sst(.4, .52, vl(x, y, z, 2.6 * K, 8, 5, 3));
        const t = gr * Math.max(torre(x + o, y - o, z + o, RT / 900, [3.7, 6.1, 9.9], false), .6 * torre(x - o, y + o, z + o, RT / 470, [8.8, 1.2, 4.4], false)) * w; if (t > 0) { const h = t * (1 + n1 * .5 + n2 * .35); T.h += h * 300; m = Math.max(m, t); if (v < .1) T.s = T.v = Math.max(T.v, mix(v, .1, sst(.0, .12, t))); /* sem o max, um pico na encosta de uma serra pintava mar no alto dela */
          const s = sst(0, .05, t); T.rio = mix(T.rio, .5, s); T.rs = mix(T.rs, T.rs < 0 ? -.5 : .5, s) + (T.rs < 0 ? -40 : 40) * sst(.3, .9, s); T.lago = mix(T.lago, Math.min(T.lago, -.3), s); /* o pico é de pedra: sem isto o rio e o lago de baixo subiam pintados pela encosta */ } } }
    // CACHOEIRAS: nos rios de serra o vale desce em degraus de 62 u, e a água cai de um para o outro
    if (v > .1 && T.h > 30 && T.rio < .2 && T.lago < -.05) { const w = (1 - sst(.09, .19, T.rio)) * sst(.1, .16, v) * sst(30, 60, T.h) * q * pesoA(12 * K) * pesoL(3 * K); if (w > 0) { T.cid *= 1 - w; const n = T.h / 62, i = Math.floor(n); T.h += (62 * (i + sst(.76, 1, n - i)) - T.h) * w; } }
    if (m > 0) T.cid *= 1 - sst(0, .06, m); T.v = Math.min(1.2, T.v);
  }
  // metade dos aeroportos tem uma cidade ao lado (atrás do terminal), quando o terreno deixa
  function cidadeDoPorto(x, y, z) {
    for (const p of portosDe(x, y, z)) { const n = p.nc === undefined ? p.nc = h3(p.d[0] * 9e4 | 0, p.d[1] * 9e4 | 0, p.d[2] * 9e4 | 0) : p.nc; if (n > .55) continue; const ex = (x - p.d[0]) * RT, ey = (y - p.d[1]) * RT, ez = (z - p.d[2]) * RT, a = ex * p.h[0] + ey * p.h[1] + ez * p.h[2], b = ex * p.s[0] + ey * p.s[1] + ez * p.s[2] - 900, l = Math.hypot(a * .85, b); if (l > 1500) continue;
      const k = 1 - sst(420, 760, l + (vl(x, y, z, 40 * KR, 2, 6, 4) - .5) * 420), c = T.cb * k * .95; if (c > T.cid || T.vila && k > 0) { T.cid = Math.max(T.cid, c); T.por = Math.max(T.por, n < .2 ? .9 : .66); T.vila = false; } T.pl = Math.max(T.pl, 1 - sst(700, 1300, l)); }
  }
  // RETALHOS: serra, rio, lago e aeroporto cortam a cidade e às vezes sobrava só um cruzamento com carros no meio do nada. Uma grade de pontos (GC u) confere o que sobrou:
  // só fica o pedaço largo (quase todos os vizinhos também são cidade) e grande (NC pontos ligados; vilarejo, NV). O resto some inteiro: ruas, trânsito e casas
  const GC = 180, NC = 7, NV = 4; const nos = new Map(), nucleos = new Map(), grupos = new Map(), chaveN = (f, i, j) => (f * 131072 + i + 65536) * 131072 + j + 65536;
  function noCid(f, i, j) { // 0 campo · 1 vilarejo · 2 cidade
    const k = chaveN(f, i, j); let r = nos.get(k); if (r !== undefined) return r; const b = i * GC / RT, c = j * GC / RT, a2 = 1 - b * b - c * c; r = 0;
    if (a2 > .05) { const a = Math.sqrt(a2) * (f & 1 ? 1 : -1), e = f >> 1; if (e === 0) terraCrua(a, b, c); else if (e === 1) terraCrua(c, a, b); else terraCrua(b, c, a); if (T.cid > .24) r = T.vila ? 1 : 2; }
    nos.set(k, r); return r;
  }
  function nucleo(f, i, j) { const k = chaveN(f, i, j); let r = nucleos.get(k); if (r !== undefined) return r; r = noCid(f, i, j); if (r) { let n = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (noCid(f, i + a, j + b)) n++; if (n < (r === 1 ? 6 : 8)) r = 0; } nucleos.set(k, r); return r; }
  function grande(f, i, j) { // o pedaço ligado a este ponto é uma cidade de verdade?
    const k = chaveN(f, i, j); let r = grupos.get(k); if (r !== undefined) return r; const n0 = nucleo(f, i, j); if (!n0) { grupos.set(k, 0); return 0; }
    const F = [[i, j]], vis = new Set([k]); let cid = 0, tem = 0; r = 0;
    for (let q = 0; q < F.length && !r; q++) { const [a, b] = F[q]; if (nucleo(f, a, b) === 2) cid++; for (const [x, y] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]]) { const kk = chaveN(f, x, y); if (vis.has(kk)) continue; vis.add(kk); if (nucleo(f, x, y)) { if (grupos.get(kk) === 1) tem = 1; F.push([x, y]); } } if (tem || q + 1 >= NC) r = 1; }
    if (!r && cid * 2 < F.length && F.length >= NV) r = 1; for (const [a, b] of F) grupos.set(chaveN(f, a, b), r); return r;
  }
  const beiras = new Map(), perto1 = (f, i, j) => { const k = chaveN(f, i, j); let r = beiras.get(k); if (r !== undefined) return r; r = 0; for (let a = -1; a < 2 && !r; a++) for (let b = -1; b < 2 && !r; b++) r = grande(f, i + a, j + b); beiras.set(k, r); return r; }, T2 = {};
  function inteira(x, y, z) { // 0 a 1: quanto da cidade fica neste ponto
    const X = Math.abs(x), Y = Math.abs(y), Z = Math.abs(z), e = X >= Y && X >= Z ? 0 : Y >= Z ? 1 : 2, f = e * 2 + ((e === 0 ? x : e === 1 ? y : z) > 0 ? 1 : 0), b = (e === 0 ? y : e === 1 ? z : x) * RT / GC, c = (e === 0 ? z : e === 1 ? x : y) * RT / GC, i = Math.floor(b), j = Math.floor(c), u = b - i, v = c - j;
    if (nos.size > 60000) { nos.clear(); nucleos.clear(); grupos.clear(); beiras.clear(); }
    return sst(.5, 1, (perto1(f, i, j) * (1 - u) + perto1(f, i + 1, j) * u) * (1 - v) + (perto1(f, i, j + 1) * (1 - u) + perto1(f, i + 1, j + 1) * u) * v);
  }
  // RODOVIAS E FERROVIA: seguem as linhas dos campos (campos.js). Aqui sai o PERFIL delas: a altura do leito, com rampa limitada (RG), tirada do chão natural a cada RN u.
  // O chão embaixo é cortado ou aterrado até o leito; onde o aterro seria alto demais, ou há água, fica como é e passa uma ponte (paisagem.js).
  // Só existe o pedaço que liga dois lugares (cruzamento ou cidade): estrada que morre na serra ou no mar some inteira
  const RQ = 11500, RN = 200, RG = [.055, .055, .03], RV = 14, RW1 = 6.283185307 / 11500, RW2 = 6.283185307 / 2300, NOF = 26, rNo = new Map(), rMe = new Map(), rTr = new Map(), T3 = {}; let semRua = false;
  const cR = (f, e, n, i) => ((f * 3 + e) * 2048 + n + 1024) * 262144 + i + 131072, offR = [0, 5 * 1150, 5 * 1150];
  function pontoRua(f, e, n, t) { // eixo e (0 e 2: linha em b · 1: linha em c), linha n, posição t ao longo dela -> direção no globo (null: fora da face)
    const X = e === 1 ? t : n * RQ + offR[e], Y = e === 1 ? n * RQ + offR[1] : t; let b = X, c = Y; for (let k = 0; k < 4; k++) { const B = b, C = c; b = X - 70 * Math.sin(C * RW1) - 20 * Math.sin(C * RW2 + 1); c = Y - 70 * Math.sin(B * RW1 + 2) - 20 * Math.sin(B * RW2); }
    const u = b / RT, v = c / RT, a2 = 1 - u * u - v * v; if (a2 < u * u || a2 < v * v) return null; const a = Math.sqrt(a2) * (f & 1 ? -1 : 1), q = f >> 1; return q === 0 ? [a, u, v] : q === 1 ? [v, a, u] : [u, v, a];
  }
  // nó: altura natural · tipo (0 não passa · 1 chão · 2 água) · cidade?
  function noRua(f, e, n, i) {
    const k = cR(f, e, n, i); let r = rNo.get(k); if (r) return r; const d = pontoRua(f, e, n, i * RN); r = { h: 0, q: 0, c: false, rs: 0, lg: -1 };
    if (d && Math.abs(d[1]) < .625) { Object.assign(T3, T); const g = LX, s = semRua; LX = 0; semRua = true; terraCrua(d[0], d[1], d[2]); const nao = T.oa > .1 || T.bl > .3 || T.il || T.pista > 0; /* oásis, lençóis, ilhas e aeroporto: sem rodovia (ela acaba na última cidade ou cruzamento) */ const ag = T.v <= .02 || T.lago > -.02 || T.rio < .045; r.h = T.h; r.rs = T.rs; r.lg = T.lago; r.q = nao ? 0 : ag ? (T.v > -.06 ? 2 : 0) : 1; r.c = T.cid > .15; if (r.c) r.c = inteira(d[0], d[1], d[2]) > .5; /* retalho de cidade que foi apagado não é destino */ LX = g; semRua = s; Object.assign(T, T3); }
    rNo.set(k, r); return r;
  }
  // morro alto demais para cortar não puxa a estrada para cima: conta como serra (3) e a estrada passa por baixo dela, em túnel
  const serraRua = (f, e, n, i) => { const q = noRua(f, e, n, i); if (q.q !== 1) return q.q; if (q.s === undefined) { let b = 1e9; const g = RG[e] * RN; for (let j = -NOF; j <= NOF; j++) { const o = noRua(f, e, n, i + j); if (o.q === 1) b = Math.min(b, o.h + Math.abs(j) * g); } q.s = q.h - b > 95 ? 3 : 1; } return q.s; };
  // meio entre a envoltória de cima e a de baixo: acompanha o chão manso e nunca passa da rampa
  function meioCru(f, e, n, i) { const k = cR(f, e, n, i); let r = rMe.get(k); if (r !== undefined) return r; let a = -1e9, b = 1e9; const g = RG[e] * RN; for (let j = -52; j <= 52; j++) { if (serraRua(f, e, n, i + j) !== 1) continue; const q = noRua(f, e, n, i + j), d = Math.abs(j) * g; a = Math.max(a, q.h - d); b = Math.min(b, q.h + d); } r = a < -1e8 ? 0 : Math.min(a + b, 2 * b + 95) / 2; rMe.set(k, r); return r; }
  // ÁGUA: a via tem de passar por cima. aguaRua: altura mínima do leito no nó i e, entre ele e o seguinte, no rio estreito que cai entre os dois (o sinal de rs troca de margem). -1e9: sem água, ou água de serra muito acima (a via passa em túnel por baixo dela)
  const FOLGA = 9, SOBE = 46, rAg = new Map(), rAl = new Map();
  function aguaRua(f, e, n, i) {
    const k = cR(f, e, n, i); let r = rAg.get(k); if (r !== undefined) return r; r = -1e9; const a = noRua(f, e, n, i), b = noRua(f, e, n, i + 1); let h = -1e9; if (a.q === 2) h = Math.max(0, a.h);
    if (a.q && b.q && a.rs * b.rs < 0 && Math.abs(a.rs) < 5 && Math.abs(b.rs) < 5) { const d = pontoRua(f, e, n, (i + a.rs / (a.rs - b.rs)) * RN); if (d) { Object.assign(T3, T); const g = LX, s = semRua; LX = 0; semRua = true; terraCrua(d[0], d[1], d[2]); h = Math.max(h, T.h); LX = g; semRua = s; Object.assign(T, T3); } }
    if (a.q === 1 && b.q === 1 && Math.max(a.lg, b.lg) > -.12) { Object.assign(T3, T); const g = LX, s = semRua; LX = 0; semRua = true; for (const u of [.33, .67]) { const d = pontoRua(f, e, n, (i + u) * RN); if (d) { terraCrua(d[0], d[1], d[2]); if (T.lago > -.025) h = Math.max(h, T.h); } } LX = g; semRua = s; Object.assign(T, T3); } // lago pequeno entre os nós
    if (h > -1e8 && h + FOLGA - meioCru(f, e, n, i) < SOBE) r = h + FOLGA; rAg.set(k, r); return r;
  }
  // o nível mínimo por causa da água em volta, descendo com a mesma rampa: a estrada sobe antes do rio e desce depois
  function meioRua(f, e, n, i) { const k = cR(f, e, n, i); let r = rAl.get(k); if (r !== undefined) return r; r = meioCru(f, e, n, i); const g = RG[e] * RN; for (let j = -10; j <= 10; j++) { const w = aguaRua(f, e, n, i + j); if (w > r) r = Math.max(r, w - Math.min(Math.abs(j), Math.abs(j + 1)) * g); } rAl.set(k, r); return r; }
  // trecho m: de um cruzamento ao seguinte. Lista dos pedaços [de, até] que ligam dois lugares
  function trechoCru(f, e, n, m) {
    const k = cR(f, e, n, m); let r = rTr.get(k); if (r) return r; r = []; const t0 = m * RQ + (e === 1 ? 0 : 5750), i0 = Math.ceil(t0 / RN), i1 = Math.floor((t0 + RQ) / RN); let p = t0, u = null, ag = 0, se = 0;
    const fecha = () => { if (p !== null && u !== null && u - p > 500) r.push([p, u]); p = u = null; };
    for (let i = i0; i <= i1; i++) { const q = noRua(f, e, n, i), z = serraRua(f, e, n, i); ag = z === 2 ? ag + 1 : 0; se = z === 3 ? se + 1 : 0; if (z === 0 || ag > 15 || se > 40) { fecha(); continue; } if (q.c && z === 1) { if (p === null) p = i * RN; else u = i * RN; } }
    if (p !== null) { u = t0 + RQ; fecha(); } rTr.set(k, r); return r;
  }
  // PONTAS SOLTAS: cruzamento só é destino se outra via sai dele. A ponta que morre ali recua até a última cidade do caminho; sem cidade, o pedaço some.
  // Tirar uma ponta pode soltar a seguinte: a conta se repete PODA vezes (z), cada uma olhando para o resultado da anterior
  const PODA = 4, rPo = Array.from({ length: PODA + 1 }, () => new Map());
  function trechoPoda(f, e, n, m, z) {
    if (!z) return trechoCru(f, e, n, m); const k = cR(f, e, n, m), M = rPo[z]; let r = M.get(k); if (r) return r; r = []; const o = e === 1 ? 0 : 5750, t0 = m * RQ + o, t1 = t0 + RQ;
    for (const [a, b] of trechoPoda(f, e, n, m, z - 1)) {
      let p = a, u = b; if (a === t0 && !segue(f, e, n, m, 0, z - 1)) { p = null; for (let i = Math.ceil(a / RN); i * RN <= b; i++) if (noRua(f, e, n, i).c && serraRua(f, e, n, i) === 1) { p = i * RN; break; } }
      if (p !== null && b === t1 && !segue(f, e, n, m, 1, z - 1)) { u = null; for (let i = Math.floor(b / RN); i * RN > p; i--) if (noRua(f, e, n, i).c && serraRua(f, e, n, i) === 1) { u = i * RN; break; } }
      if (p !== null && u !== null && u - p > 500) r.push(p === a && u === b ? [a, b] : [p, u]);
    }
    M.set(k, r); return r;
  }
  // a via continua depois do cruzamento do começo (fim 0) ou do fim (1) do trecho m? Vale a mesma linha ou a que cruza (a ferrovia só continua nela mesma)
  function segue(f, e, n, m, fim, z) {
    const o = e === 1 ? 0 : 5750, x = m + fim, t = x * RQ + o, i = Math.round(t / RN), q = noRua(f, e, n, i); if (q.c) return true;
    const chega = (l, v) => l.some(s => s[0] === v || s[1] === v); if (chega(trechoPoda(f, e, n, fim ? m + 1 : m - 1, z), t)) return true; if (e === 2) return false;
    const c = n * RQ + offR[e], y = e === 1 ? n : n - 1; return chega(trechoPoda(f, 1 - e, x, y, z), c) || chega(trechoPoda(f, 1 - e, x, y + 1, z), c);
  }
  const trechoRua = (f, e, n, m) => trechoPoda(f, e, n, m, PODA);
  const temRua = (f, e, n, t) => { for (const s of trechoRua(f, e, n, Math.floor((t - (e === 1 ? 0 : 5750)) / RQ))) if (t >= s[0] && t <= s[1]) return true; return false; };
  function perfilRua(f, e, n, t) { const x = t / RN, i = Math.floor(x), u = x - i, a = meioRua(f, e, n, i - 1), b = meioRua(f, e, n, i), c = meioRua(f, e, n, i + 1), d = meioRua(f, e, n, i + 2), w = 1 - u; return (w * w * w * a + (3 * u * u * u - 6 * u * u + 4) * b + (3 * w * w * w - 6 * w * w + 4) * c + u * u * u * d) / 6; } // curva suave por cima dos nós (não aumenta a rampa)
  // leito de verdade: perto de cada cruzamento a estrada de linha c se acerta com a altura da rodovia (rotatória) ou do trilho (passagem de nível) que cruza
  function leitoRua(f, e, n, t) {
    let h = perfilRua(f, e, n, t); if (e !== 1) return h; const X = Math.round(t / 5750), d = Math.abs(t - X * 5750); if (d >= 2600) return h; const o = X & 1 ? 2 : 0, m = X >> 1, tc = n * RQ + offR[1];
    if (temRua(f, o, m, tc - 1) || temRua(f, o, m, tc + 1)) /* também quando a outra via acaba neste cruzamento */ { h += (perfilRua(f, o, m, tc) - perfilRua(f, 1, n, X * 5750)) * (1 - d / 2600);
      const i = Math.floor(t / RN); for (let j = i - 11; j <= i + 11; j++) { const w = aguaRua(f, 1, n, j); if (w > -1e8) h = Math.max(h, w - 3 - Math.max(0, j * RN - t, t - (j + 1) * RN) * .08 - Math.max(0, 400 - d) * .08); } } /* o acerto com a via que cruza não pode afundar a pista no rio */ return h;
  }
  const rH = (a, b, s) => { let n = Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(s, 362437) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) & 255; };
  // tipo da via: 0 estadual · 1 duplicada · 2 estrada de terra · 3 ferrovia (a mesma conta em campos.js, no shader)
  const tipoRua = (e, n) => { if (e === 2) return 3; const v = rH((n % 22 + 22) % 22, e, 77) / 255; return v < .5 ? 0 : v < .8 ? 1 : 2; }, LARG = [11, 20, 8, 5];
  // aplaina o chão deste ponto, se alguma via passa por perto. Lago -4 é um aviso ao shader (e a Campos.passa): aqui não se pinta estrada
  function rua(x, y, z) {
    const X = Math.abs(x), Y = Math.abs(y), Z = Math.abs(z), a = X >= Y && X >= Z ? 0 : Y >= Z ? 1 : 2, sg = a === 0 ? x : a === 1 ? y : z, f = a * 2 + (sg > 0 ? 0 : 1), b = (a === 0 ? y : a === 1 ? z : x) * RT, c = (a === 0 ? z : a === 1 ? x : y) * RT, w = b + 70 * Math.sin(c * RW1) + 20 * Math.sin(c * RW2 + 1), u = c + 70 * Math.sin(b * RW1 + 2) + 20 * Math.sin(b * RW2), cel = Math.max(37, LX * RT); /* 37: o lado do quadrado da malha mais fina */
    let tem = false, apaga = false, ponta = 0; const riv = sst(.03, .041, T.rio) * (1 - sst(-.03, -.012, T.lago)) * sst(.002, .01, T.v) /* areia baixa é chão: a via passa num aterro */, h0 = T.h;
    for (let e = 0; e < 3; e++) { const p = e === 1 ? u : w, t = e === 1 ? w : u, n = Math.round((p - offR[e]) / RQ), d = Math.abs(p - n * RQ - offR[e]); if (d > 140 + cel) continue; const tp = tipoRua(e, n), L = LARG[tp] + 4 + cel * .9;
      const o0 = e === 1 ? 0 : 5750, m = Math.round((t - o0) / RQ), tc = m * RQ + o0, s0 = Math.abs(t - tc), existe = temRua(f, e, n, t);
      if (!existe) { let ru = false; if (e < 2 && s0 < 130 + cel) { const c1 = n * RQ + offR[e]; ru = temRua(f, e, n, tc - 1) || temRua(f, e, n, tc + 1) || temRua(f, 1 - e, m, c1 - 1) || temRua(f, 1 - e, m, c1 + 1); }
        if (ru) { if (d < 30 + cel) ponta = Math.min(ponta, Math.max(-4, -2.1 - (s0 - 52) * .05)); if (s0 > 62 + cel) continue; } /* braço que falta na rotatória: o aviso cresce em linha reta, e o corte sai reto mesmo na malha grossa */
        else { if (d < 30 + cel) apaga = true; continue; } }
      // ponte, viaduto e túnel são decididos no EIXO da via (o mesmo que via() diz a quem monta as peças), não ponto a ponto
      const hr = leitoRua(f, e, n, t), q = t / 26, i = Math.floor(q), A = via(f, e, n, i * 26), B = via(f, e, n, i * 26 + 26), dA = A.d ? A.h - A.hn : 0, dB = B.d ? B.h - B.hn : dA, dc = dA + (dB - dA) * (q - i), kc = existe ? (1 - sst(21, 28, dc)) * (1 - sst(48, 56, -dc)) : 1, s = riv * kc * (1 - sst(L, L + 25 + 1.6 * Math.min(54, Math.abs(hr - h0)), d));
      if (d < LARG[tp] + 12 + cel) { if (kc >= .95) tem = true; else apaga = true; }
      if (s > 0) { T.h += (hr - T.h) * s; T.v += (Math.max(.05, Math.min(.235, T.v)) - T.v) * s; } }
    if (T.v > .02 && T.lago < -.012 && T.rio > .041) { if (apaga && !tem) T.lago = -4; else if (ponta < -.3) T.lago = Math.min(T.lago, ponta); }
  }
  // um ponto do eixo da via, para quem monta pontes, túneis e placas: m 0 nada · 1 no chão · 2 sobre a água · 3 viaduto · 4 túnel. h: leito · hn: chão natural
  const rPt = new Map();
  function via(f, e, n, t) {
    const ch = cR(f, e, n, 0) + ':' + t; let r = rPt.get(ch); if (r) return r; if (rPt.size > 20000) rPt.clear(); r = { m: 0, h: 0, hn: 0, cid: 0, d: null };
    if (temRua(f, e, n, t)) { const d = pontoRua(f, e, n, t); if (d) { const T0 = { ...T }, g = LX, s = semRua; LX = 0; semRua = true; terraCrua(d[0], d[1], d[2]); semRua = s; const Tn = { ...T }, h = leitoRua(f, e, n, t); Object.assign(T, Tn); const riv = sst(.03, .041, T.rio) * (1 - sst(-.03, -.012, T.lago)) * sst(.002, .01, T.v) /* areia baixa é chão: a via passa num aterro */, dh = h - T.h; r = { m: T.pista > .3 ? 0 : riv < .95 ? dh < -14 ? 4 : 2 : dh > 21 ? 3 : -dh > 48 ? 4 : 1, h, hn: T.h, cid: T.cid, d }; Object.assign(T, T0); LX = g; } }
    rPt.set(ch, r); return r;
  }
  function terra(x, y, z) {
    terraCrua(x, y, z); if (T.cid > .04 && LX * RT < 700) { Object.assign(T2, T); const g = LX; LX = 0; const k = inteira(x, y, z); LX = g; Object.assign(T, T2); T.cid *= k; } return T;
  }
  function terraCrua(x, y, z) {
    if (LX * RT < 900) portosDe(x, y, z); /* antes: sortear um aeroporto novo usa o mesmo T e estragava este ponto */ terraNat(x, y, z); if (LX * RT < 900) { if (T.cb > 0) cidadeDoPorto(x, y, z); if (T.pl > 0) T.h += (T.hp - T.h) * T.pl; const h0 = T.h; formas(x, y, z); if (T.cid > 0) T.cid *= 1 - sst(4, 20, Math.abs(T.h - h0)); /* a cidade para no pé da serra */ if (!semRua && LX * RT <= 150) { if (rNo.size > 150000) { rNo.clear(); rMe.clear(); rAg.clear(); rAl.clear(); rTr.clear(); for (const M of rPo) M.clear(); } rua(x, y, z); } } const longe = LX * RT > 150; if (LX * RT > 700) return T;
    for (const p of portosDe(x, y, z)) { const ex = (x - p.d[0]) * RT, ey = (y - p.d[1]) * RT, ez = (z - p.d[2]) * RT; const l2 = ex * ex + ey * ey + ez * ez; if (l2 < 9e6 && T.cid > 0) { const a = Math.abs(ex * p.h[0] + ey * p.h[1] + ez * p.h[2]), b = Math.abs(ex * p.s[0] + ey * p.s[1] + ez * p.s[2]); T.cid *= Math.max(sst(255, 330, b), sst(2000, 2700, a)); } /* nem prédio perto da pista, nem no caminho de quem pousa e decola */ if (longe || l2 > 3e5) continue;
      const a = ex * p.h[0] + ey * p.h[1] + ez * p.h[2], b = ex * p.s[0] + ey * p.s[1] + ez * p.s[2], k = 1 - sst(0, P_B, Math.hypot(Math.max(0, Math.abs(a) - P_L), Math.max(0, Math.abs(b) - P_W))); if (k <= 0) continue;
      T.h += (p.alt - T.h) * k; T.v += (p.v - T.v) * k; T.s += (p.v - T.s) * k; T.u += (p.u - T.u) * k; T.rio += .2 * k; T.rs += (T.rs < 0 ? -1 : 1) * (.2 * k + 40 * sst(.3, .9, k)); /* longe de zero, como nas serras: senão sobra um fio de água riscando o gramado */ T.lago += (Math.min(T.lago, -.2) - T.lago) * k; T.cid *= 1 - k; T.pista = k; if (k > .3 && !semRua) T.lago = -4; /* rodovia não atravessa o aeroporto */ }
    return T;
  }
  // chão pavimentado (pista, táxi e pátio): sem grama
  function pavimento(x, y, z) { for (const p of portosDe(x, y, z)) { const ex = (x - p.d[0]) * RT, ey = (y - p.d[1]) * RT, ez = (z - p.d[2]) * RT, a = ex * p.h[0] + ey * p.h[1] + ez * p.h[2], b = ex * p.s[0] + ey * p.s[1] + ez * p.s[2]; if (Math.abs(a) < 214 && Math.abs(b) < 15 || b > 12 && b < 48 && Math.abs(a) < 192 && (b > 32 || Math.abs(a) > 170) || b >= 44 && b < 99 && Math.abs(a) < 73 || b >= 44 && b < 190 && Math.abs(a) < 187 && Math.abs(a) > 69 || b > 184 && b < 253 && a > 74 && a < 178) return true; } return false; }
  // BLOCO do chão: N×N quadrados do nó (face f, nível l, lugar x,y), com posições relativas ao centro do bloco (float32 não dá conta do raio inteiro)
  // e uma saia em volta que tapa a fresta com o vizinho de outro nível; ela abre um pouco para fora: vista de cima, reta, deixava passar pontinhos pretos. S: mundo · 't': Terra · null: bola lisa (gigantes de gás)
  function bloco(o) {
    const { S, R, f, l, x, y, N } = o, n1 = N + 1, g = N + 3, tam = 2 / (1 << l), e = R * tam * QP / N, nv = n1 * n1, ns = 4 * N, n = nv + ns, H = new Float64Array(g * g), D = new Float64Array(g * g * 3), P = new Float32Array(n * 3), No = new Float32Array(n * 3), aH = new Float32Array(n), aQ = new Float32Array(n * 3), aC = new Float32Array(n * 2), aA = new Float32Array(n), aBio = new Uint8Array(n * 4);
    const c = dirFace(f, -1 + (x + .5) * tam, -1 + (y + .5) * tam, []), O = c.map(v => v * R), d = []; LX = l >= o.L ? 0 : e / R; let hx = 0;
    for (let j = -1, k = 0; j <= N + 1; j++) for (let i = -1; i <= N + 1; i++, k++) { dirFace(f, -1 + (x + i / N) * tam, -1 + (y + j / N) * tam, d); D[k * 3] = d[0]; D[k * 3 + 1] = d[1]; D[k * 3 + 2] = d[2]; if (!S) continue;
      const q = S === 't' ? terra(d[0], d[1], d[2]) : campo(S, d[0], d[1], d[2]); H[k] = q.h; if (i < 0 || j < 0 || i > N || j > N) continue; const m = j * n1 + i; aH[m] = q.v; aQ[m * 3] = q.u; aQ[m * 3 + 1] = S === 't' ? q.rs : q.rio; aQ[m * 3 + 2] = q.lago; aC[m * 2] = q.vila ? -q.cid : q.cid; /* negativo: vilarejo (chão de terra, sem ruas) */ aC[m * 2 + 1] = S === 't' ? q.s : q.v; if (q.h > hx) hx = q.h; if (S === 't' && q.bt > 0) { const o = m * 4; aBio[o] = q.bp * 255; aBio[o + 1] = q.bd * (1 - q.oa) * 255; aBio[o + 2] = q.bl * 255; aBio[o + 3] = q.ba * 255; } }
    LX = 0; let raio = 0; const xg = Math.pow(Math.max(1, e / 40), .8), G = new Float32Array(nv); // de longe o relevo sombreado é exagerado: na escala real, montanha vista do espaço é lisa
    for (let j = 0, m = 0; j <= N; j++) for (let i = 0; i <= N; i++, m++) { const k = (j + 1) * g + i + 1, h = H[k], px = D[k * 3], py = D[k * 3 + 1], pz = D[k * 3 + 2]; G[m] = h; aA[m] = h;
      const X = px * R - O[0] + px * h, Y = py * R - O[1] + py * h, Z = pz * R - O[2] + pz * h; P[m * 3] = X; P[m * 3 + 1] = Y; P[m * 3 + 2] = Z; raio = Math.max(raio, X * X + Y * Y + Z * Z);
      const E = k + 1, W = k - 1, A = k + g, B = k - g, w = (q, r) => { const hq = H[q] * xg, hr = H[r] * xg; return [(D[q * 3] - D[r * 3]) * R + D[q * 3] * hq - D[r * 3] * hr, (D[q * 3 + 1] - D[r * 3 + 1]) * R + D[q * 3 + 1] * hq - D[r * 3 + 1] * hr, (D[q * 3 + 2] - D[r * 3 + 2]) * R + D[q * 3 + 2] * hq - D[r * 3 + 2] * hr]; }, u = w(E, W), v = w(A, B);
      let a = u[1] * v[2] - u[2] * v[1], b = u[2] * v[0] - u[0] * v[2], z = u[0] * v[1] - u[1] * v[0]; const s = (a * px + b * py + z * pz < 0 ? -1 : 1) / (Math.hypot(a, b, z) || 1); No[m * 3] = a * s; No[m * 3 + 1] = b * s; No[m * 3 + 2] = z * s; }
    // PAI: os mesmos números como o bloco de um nível acima os mostra. A placa passa de um para o outro aos poucos (uMo em planetas.js) e a troca de bloco não se vê
    const B = l > 0 && S ? new Float32Array(n * 4) : null, Bq = B && new Float32Array(n * 3), Bn = B && new Int16Array(n * 4);
    if (B) {
      const M = N / 2, w = M + 3, Q = new Float32Array(w * w * 7), Dp = new Float64Array(w * w * 3), Np = new Float32Array(w * w * 3), xp = Math.pow(Math.max(1, e / 20), .8); LX = 2 * e / R;
      for (let j = -1, k = 0; j <= M + 1; j++) for (let i = -1; i <= M + 1; i++, k++) { dirFace(f, -1 + (x + i / M) * tam, -1 + (y + j / M) * tam, d); Dp.set(d, k * 3); const q = S === 't' ? terra(d[0], d[1], d[2]) : campo(S, d[0], d[1], d[2]); Q.set([q.h, q.v, S === 't' ? q.s : q.v, q.vila ? -q.cid : q.cid, q.u, S === 't' ? q.rs : q.rio, q.lago], k * 7); }
      LX = 0; const df = (q, r, c) => { const a = R + Q[q * 7] * xp, b = R + Q[r * 7] * xp; return Dp[q * 3 + c] * a - Dp[r * 3 + c] * b; };
      for (let j = 0; j <= M; j++) for (let i = 0; i <= M; i++) { const k = (j + 1) * w + i + 1, u = [0, 1, 2].map(c => df(k + 1, k - 1, c)), v = [0, 1, 2].map(c => df(k + w, k - w, c)), a = u[1] * v[2] - u[2] * v[1], b = u[2] * v[0] - u[0] * v[2], z = u[0] * v[1] - u[1] * v[0], s = (a * Dp[k * 3] + b * Dp[k * 3 + 1] + z * Dp[k * 3 + 2] < 0 ? -1 : 1) / (Math.hypot(a, b, z) || 1); Np[k * 3] = a * s; Np[k * 3 + 1] = b * s; Np[k * 3 + 2] = z * s; }
      for (let j = 0, m = 0; j <= N; j++) for (let i = 0; i <= N; i++, m++) { const p = ((j >> 1) + 1) * w + (i >> 1) + 1, q = p + (j & 1) * w + (i & 1), g = c => (Q[p * 7 + c] + Q[q * 7 + c]) / 2; // o meio de cada aresta (e da diagonal) da malha do pai
        B[m * 4] = g(0); B[m * 4 + 1] = g(1); B[m * 4 + 2] = g(2); B[m * 4 + 3] = g(3); Bq[m * 3] = g(4); Bq[m * 3 + 1] = g(5); Bq[m * 3 + 2] = g(6); for (let c = 0; c < 3; c++) Bn[m * 4 + c] = Math.round((Np[p * 3 + c] + Np[q * 3 + c]) * 16383); }
    }
    const cai = Math.min(e * .6, 320) + e * e / R; let m = nv; const saia = (i, j) => { const q = j * n1 + i, k = ((j + 1) * g + i + 1) * 3; for (let t = 0; t < 3; t++) { P[m * 3 + t] = P[q * 3 + t] * (1 + .04 / N) - D[k + t] * cai; No[m * 3 + t] = No[q * 3 + t]; aQ[m * 3 + t] = aQ[q * 3 + t]; } aH[m] = aH[q]; aC[m * 2] = aC[q * 2]; aC[m * 2 + 1] = aC[q * 2 + 1]; aA[m] = aA[q]; aBio.copyWithin(m * 4, q * 4, q * 4 + 4); if (B) { B.copyWithin(m * 4, q * 4, q * 4 + 4); Bq.copyWithin(m * 3, q * 3, q * 3 + 3); Bn.copyWithin(m * 4, q * 4, q * 4 + 4); } m++; };
    for (let i = 0; i < N; i++) saia(i, 0); for (let j = 0; j < N; j++) saia(N, j); for (let i = N; i > 0; i--) saia(i, N); for (let j = N; j > 0; j--) saia(0, j);
    return { P, N: No, aH, aQ, aC, aA, aBio, B, Bq, Bn, G, O, raio: Math.sqrt(raio) + cai, hx };
  }
  // superfície inteira: posição, normal suave, altura/forma e os campos que o shader pinta. W×H quadrados em volta do globo
  function malha(S, W, H) {
    const W1 = W + 1, n = W1 * (H + 1), P = new Float32Array(n * 3), N = new Float32Array(n * 3), aH = new Float32Array(n), aQ = new Float32Array(n * 3), G = new Float32Array(n), R = S.R;
    for (let j = 0, i = 0; j <= H; j++) { const t = j / H * Math.PI, st = j === 0 || j === H ? 0 : Math.sin(t), y = Math.cos(t);
      for (let x = 0; x <= W; x++, i++) { const u = (x % W) / W * Math.PI * 2, nx = -Math.cos(u) * st, nz = Math.sin(u) * st, q = campo(S, nx, y, nz), r = R + q.h; G[i] = q.h; aH[i] = q.v; aQ[i * 3] = q.u; aQ[i * 3 + 1] = q.rio; aQ[i * 3 + 2] = q.lago; P[i * 3] = nx * r; P[i * 3 + 1] = y * r; P[i * 3 + 2] = nz * r; } }
    for (let j = 0, i = 0; j <= H; j++) for (let x = 0; x <= W; x++, i++) { // normal pelos vizinhos (a costura dá a volta: sem linha visível)
      const l = Math.hypot(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); let a = P[i * 3] / l, b = P[i * 3 + 1] / l, d = P[i * 3 + 2] / l;
      if (j > 0 && j < H) { const e = (j * W1 + (x + 1) % W) * 3, o = (j * W1 + (x + W - 1) % W) * 3, s = (i + W1) * 3, m = (i - W1) * 3, ux = P[e] - P[o], uy = P[e + 1] - P[o + 1], uz = P[e + 2] - P[o + 2], vx = P[s] - P[m], vy = P[s + 1] - P[m + 1], vz = P[s + 2] - P[m + 2];
        let cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx; const k = (cx * a + cy * b + cz * d < 0 ? -1 : 1) / (Math.hypot(cx, cy, cz) || 1); a = cx * k; b = cy * k; d = cz * k; }
      N[i * 3] = a; N[i * 3 + 1] = b; N[i * 3 + 2] = d; }
    return { P, N, aH, aQ, G, W, H };
  }
  // um lugar deste bioma, o mais perto possível de (x, y, z): procura em volta, cada vez mais longe. Usado no menu Testes
  const ONDE = { 'Amazônia': () => T.ba > .95 && !T.il && T.v > .08 && T.rio < .12 && T.rio > .07, Pantanal: () => T.bp > .95, 'mar de dunas': () => T.bd > .95 && !T.oa, 'oásis': () => T.oa > .95 && T.lago < .1, 'lençóis': () => T.bl > .95, fiordes: () => T.fi > .95 && T.fn < .1 && T.fn > .06, atol: () => T.il === 1, 'bancos de areia': () => T.il === 2, 'ilha de mata': () => T.il === 3, 'ilha vulcânica': () => T.il === 4, 'vila branca': () => T.il === 5 && T.cid > .7, 'falésias': () => T.il === 6, 'cidade na neve': () => T.v > 0 && T.cid > .55 && T.por > .45 && inverno(...dB) > .8, icebergs: () => T.v < -.1 && Math.abs(yB) > .74 && Math.abs(yB) < .8 && !T.il && !T.fi };
  let yB = 0, dB = [0, 1, 0]; function achar(nome, x, y, z, ms = 900) {
    const ok = ONDE[nome]; if (!ok) return null; const t0 = Date.now(), e = Math.abs(y) < .9 ? [0, 1, 0] : [1, 0, 0]; let a = [e[1] * z - e[2] * y, e[2] * x - e[0] * z, e[0] * y - e[1] * x]; const l = Math.hypot(...a); a = a.map(v => v / l); const b = [y * a[2] - z * a[1], z * a[0] - x * a[2], x * a[1] - y * a[0]];
    for (let i = 1; ; i++) { if (!(i & 63) && Date.now() - t0 > ms) return null; const r = 2500 * Math.sqrt(i) / RT * (1 + i / 1500); if (r > 3.1) return null; const w = i * 2.39996, c = Math.cos(r), s = Math.sin(r), d = [0, 1, 2].map(k => [x, y, z][k] * c + (a[k] * Math.cos(w) + b[k] * Math.sin(w)) * s); yB = d[1]; dB = d; nat(...d); if (ok() && (nome !== 'cidade na neve' || terra(...d).cid > .45)) return d; } }
  // conta sem as vias (o perfil de uma rodovia custa milhares de pontos do relevo) e, se lx > 0, sem o detalhe menor que lx: para quem só quer saber de mar, bioma e altura
  function semVias(lx, f) { const g = LX, s = semRua; LX = lx; semRua = true; try { return f(); } finally { LX = g; semRua = s; } }
  return { semVias, inverno, achar, BIOMAS: Object.keys(ONDE), vulcoes, sortear, campo, malha, FIXOS, KR, AMP, terra, pavimento, portosPerto, bloco, dirFace, faceDe, h3, vn3, trechoRua, temRua, leitoRua, perfilRua, pontoRua, tipoRua, via, LARG };
})();
if (typeof document === 'undefined') { const mundos = new Map(); self.onmessage = ({ data: d }) => { if (d.S) mundos.set(d.w, d.S); const t = Date.now(), S = mundos.get(d.w), m = Mundos.bloco({ ...d, S: S === 'liso' ? null : S }); m.id = d.id; m.ms = Date.now() - t; self.postMessage(m, [m.P.buffer, m.N.buffer, m.aH.buffer, m.aQ.buffer, m.aC.buffer, m.aA.buffer, m.aBio.buffer, m.G.buffer, ...(m.B ? [m.B.buffer, m.Bq.buffer, m.Bn.buffer] : [])]); }; }
