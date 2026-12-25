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
    'Plutão': { A: [.82, .73, .61], B: [.42, .24, .16], C: [.97, .94, .88], amp: 1.1, cr: .35, mont: 1.1, neve: .22, nevec: [.96, .93, .88], planos: [[.35, .28, .89], [-.62, -.1, -.78]], marcos: [['clara', 26, -172, 21, 1], ['clara', 22, -148, 19, 1], ['mar', -4, 100, 17, 1], ['mar', -8, 135, 13, 1], ['vulcao', -22, -188, 7, .8]] },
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
    S.R = R; S.e = nome === 'Miller' || nome === 'Mann' ? 1 : 3; S.e2 = (S.e + 1) / 2; // mundos 3× maiores: montanhas, rios, dunas e crateras se repetem mais vezes em vez de esticar; só os continentes crescem
    const r3 = R / S.e; S.A = F ? Math.min(S.e > 1 ? 260 : 185, r3 * (S.e > 1 ? .08 : .042) * S.amp) : Math.min(tipo === 'lua' ? 220 : 340, r3 * .07 * S.amp); return S;
  }
  const NOMES_FORA = ['Terra', 'Vênus', 'Júpiter', 'Saturno', 'Urano', 'Netuno', 'Sol'], nomeLivre = n => NOMES_FORA.indexOf(n) < 0;

  // cratera: uma por célula, bacia funda e borda levantada
  function crat(x, y, z, f, sd) {
    x = x * f + sd; y = y * f + sd * 1.7; z = z * f + sd * .6; const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); if (h3(i, j, k + 17) < .38) return 0;
    const cx = h3(i + 3, j, k) * .36 + .32, cy = h3(i, j + 7, k) * .36 + .32, cz = h3(i, j, k + 11) * .36 + .32, d = Math.hypot(x - i - cx, y - j - cy, z - k - cz) / (.12 + .18 * h3(i + 23, j, k)); if (d > 1.7) return 0;
    const b = .4 * Math.exp(-Math.pow((d - 1) * 4, 2)); return d < 1 ? (d * d - 1) * .85 + b : b * (1 - sst(1.2, 1.7, d));
  }
  // torre de pedra (0..1): uma por célula, paredes a pique e topo largo · vulcão (0..1): cone com caldeira
  function torre(x, y, z, f, o, reto) {
    x = x * f + o[1]; y = y * f + o[2]; z = z * f + o[0]; const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); if (h3(i, j, k + 29) < .3) return 0;
    const cx = h3(i + 5, j, k) * .3 + .35, cy = h3(i, j + 9, k) * .3 + .35, cz = h3(i, j, k + 13) * .3 + .35, d = Math.hypot(x - i - cx, y - j - cy, z - k - cz) / (.2 + .14 * h3(i + 31, j, k)); return d >= 1 ? 0 : (1 - sst(reto ? .6 : .25, 1, d)) * (reto ? .75 + .25 * h3(i, j, k + 3) : .4 + .6 * h3(i, j, k + 3));
  }
  function cone(x, y, z, o) {
    x = x * 3.1 + o[0]; y = y * 3.1 + o[1]; z = z * 3.1 + o[2]; const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); if (h3(i, j, k + 41) < .35) return 0;
    const r = .13 + .13 * h3(i + 7, j, k), d = Math.hypot(x - i - .3 - .4 * h3(i + 1, j, k), y - j - .3 - .4 * h3(i, j + 1, k), z - k - .3 - .4 * h3(i, j, k + 1)) / r; if (d >= 1) return 0; return Math.pow(1 - d, 1.35) * 1.15 - .42 * (1 - sst(.08, .17, d));
  }
  // saída em c: h altura (u) · v forma/sinal (<0 mar) · u secura · r campo do rio · l campo do lago. Tudo contínuo (sem degraus entre vértices)
  const c = { h: 0, v: 0, u: 0, rio: 1, lago: -1, cid: 0, pista: 0 };
  function campo(S, nx, ny, nz) {
    const [ox, oy, oz] = S.o, E = S.e, E2 = S.e2; let a = .5, h = 0, f = S.f; for (let i = 0; i < 7; i++) { h += a * vn3(nx * f + ox, ny * f + oy, nz * f + oz); f *= 2.03; a *= .5; }
    const v = (h - S.mar) / S.esc; c.u = vn3(nx * 3 * E2 + oy, ny * 3 * E2 + oz, nz * 3 * E2 + ox) + S.umid;
    let rio = 1, l0 = -1; if (S.molhado) { rio = Math.abs(vn3(nx * 4 * E + ox + 40, ny * 4 * E + oy, nz * 4 * E + oz) - .5); l0 = vn3(nx * 5 * E + oz + 20, ny * 5 * E + ox, nz * 5 * E + oy) - .74; c.rio = rio + sst(.4, .6, v) * .6; c.lago = l0 - .35 * sst(.3, .45, v); } else { c.rio = 1; c.lago = -1; }
    if (S.molhado && v <= 0) { c.h = 0; c.v = Math.max(-1, (h - S.mar) * 2.5); return c; }
    const vv = Math.max(0, Math.min(1, v)), m = S.fm * E, r = vn3(nx * m + ox + 11, ny * m + oy, nz * m + oz), r1 = 1 - Math.pow(Math.abs(2 * r - 1), 1.6), r2 = 1 - Math.pow(Math.abs(2 * vn3(nx * m * 2.1 + oz, ny * m * 2.1 + ox, nz * m * 2.1 + oy) - 1), 1.4);
    const mont = r1 * r1 * (.78 + .22 * r2 * r2) * sst(.18, .6, vv) * S.mont; let k = Math.pow(vv, 1.5) * .5 + mont * .7;
    if (S.mesa) { const q = k * 5.5, i = Math.floor(q), t = (i + sst(.55, .95, q - i)) / 5.5; k = mix(k, t, S.mesa * .85); }
    if (S.can) { const d = Math.abs(vn3(nx * 3.1 * E2 + oy + 60, ny * 3.1 * E2 + oz, nz * 3.1 * E2 + ox) - .5) + (vn3(nx * 17 * E + ox, ny * 17 * E + oy, nz * 17 * E + oz) - .5) * .025; k = k + (.17 - (1 - sst(.012, .05, d)) * .36) * S.can * sst(.02, .14, vv); }
    if (S.duna) { const w = vn3(nx * 6 * E + oz, ny * 6 * E + ox, nz * 6 * E + oy) * 5, d = Math.abs(2 * vn3(nx * 23 * E + w, ny * 9 * E + oz, nz * 17 * E + w) - 1); k += (1 - d) * (1 - d * .4) * .07 * S.duna * (1 - sst(.12, .3, mont)); }
    if (S.torre) { const q = sst(.44, .6, vn3(nx * 5 * E2 + oz + 7, ny * 5 * E2 + ox, nz * 5 * E2 + oy)) * sst(.03, .12, vv); if (q > 0) k += torre(nx, ny, nz, S.ft, S.o, S.tipo === 'deserto' || S.mesa) * q * S.torre * .6; }
    if (S.cone) k = Math.max(k, k * .4 + cone(nx * E2, ny * E2, nz * E2, S.o) * S.cone * sst(0, .06, vv));
    if (S.cr) k += S.cr * (crat(nx, ny, nz, 2.6 * E2, ox) * .36 + crat(nx, ny, nz, 5.7 * E, oy) * .24 + crat(nx, ny, nz, 12 * E, oz) * .15) + .12 * S.cr;
    k = Math.max(0, Math.min(1.15, k));
    if (S.molhado) { k *= sst(0, .05, v) * .85 + .15; if (v < .6) k *= 1 - (1 - sst(.02, .2, rio)) * .55 * (1 - sst(.4, .6, v)); if (v < .45) { const t = Math.min(1, Math.max(0, -l0 / .1)); k *= 1 - (1 - sst(.35, .45, v)) * (1 - t); } }
    if (S.marcos && S.marcos.length) { mk = k; mu = 0; for (const m of S.marcos) marcar(m, nx, ny, nz); k = Math.max(0, Math.min(1.15, mk)); c.u += mu; }
    if (S.planos) for (const p of S.planos) k *= sst(.985, .955, nx * p[0] + ny * p[1] + nz * p[2]); // bocas do túnel: chão plano
    c.h = k * S.A; c.v = Math.max(.02, k); return c;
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
  return { sortear, campo, malha, FIXOS };
})();
if (typeof document === 'undefined') self.onmessage = ({ data: d }) => { const t = Date.now(), m = Mundos.malha(d.S, d.W, d.H); m.id = d.id; m.ms = Date.now() - t; self.postMessage(m, [m.P.buffer, m.N.buffer, m.aH.buffer, m.aQ.buffer, m.G.buffer]); };
