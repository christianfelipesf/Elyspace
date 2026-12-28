'use strict';
/* ============================================================
   MÓDULO: Nuances — cor, luz, gesto e som do que já existe. Nenhuma malha, textura ou texto.
   CÉU: hora azul, faixa rosa do lado oposto ao poente, um crepúsculo diferente por dia, raio verde, luar, clarão das cidades, poente azul em Marte
   NAVE: freio de ar, asa mole em baixa velocidade, chama falhando no ar rarefeito, gelo que evapora na chegada, vapor no frio, luzes que voltam uma a uma depois da dobra
   PILOTO: procura o próximo anel, admira o mundo lá de cima, treme de frio, abaixa a cabeça no rasante, se assusta com o trovão
   SOM: ouvido que tapa na descida, rival que passa, nota grave de cada mundo, areia que canta, onda, trovão que vai embora
   ============================================================ */
const Nuances = (() => {
  const V = () => new THREE.Vector3(), { clamp, suave } = Utils, R = Math.random, rnd = (a, b) => a + R() * (b - a), a = V(), b = V(), sol = V(), qi = new THREE.Quaternion(), C = h => new THREE.Color(h);
  const o = { yaw: 0, pit: 0, rol: 0, flap: 0, ail: 0, chama: 1, luzes: 1, est: 1, ouvido: 0, verde: 0 }; // lidos por heroi, space e audio
  // ---------- CÉU: chamado por space.js depois de escolher as cores do domo
  const DIAS = [0xff8033, 0xff5f45, 0xffa040, 0xff5a78, 0xd06cff].map(C), MOLHADO = C(0xff3a2c), AZUL = C(0x0c2f8a), LUAR = C(0x0a1226), CIDADE = C(0x5c3208), AREIA = C(0xecd3a0), VERDE = C(0x4a6a58);
  let poente = 0, chovido = 0, lua = 0, cid = 0, des = 0, mar = false, eAnt = 1; const crep = C(DIAS[0]);
  function ceu(u, corpo, sdc, clima, fundo) { // u: uniforms do domo · fundo: a cor atrás dele, que aparece quando a nave sobe
    const e = corpo.up.dot(sdc), P = pS && pS.P, terra = !!corpo.terra, tw = Math.exp(-Math.pow(e / .13, 2)), noite = clamp(-e * 5, 0, 1), limpo = 1 - clamp(clima * 2, 0, 1);
    crep.copy(terra ? DIAS[poente] : Matizes.crep(P, corpo.cor)); if (terra) { Matizes.tarde(crep, corpo, sdc); crep.lerp(MOLHADO, .7 * chovido); } u.uCrep.value.copy(crep); u.uCV.value = u.uAg.value = u.uRl.value.w = 0; Matizes.solV = 0; u.uMa.value = P && P.nome === 'Marte' ? suave(1100, 250, pS.alt) : 0; if (!terra) return;
    u.uHor.value.lerp(crep, .16 * tw * limpo); { const k = Math.exp(-Math.pow((e + .13) / .1, 2)) * limpo; u.uTop.value.lerp(AZUL, .55 * k); fundo.lerp(AZUL, .6 * k * u.uA.value); } // hora azul: o Sol já se foi, o alto ainda não
    Matizes.ceu(u, e, limpo, pS ? pS.rho : 0); u.uCV.value = suave(.06, -.02, e) * suave(-.24, -.12, e) * limpo;
    for (const c of [u.uTop.value, u.uHor.value]) { c.r += LUAR.r * lua * noite * 2.2; c.g += LUAR.g * lua * noite * 2.2; c.b += LUAR.b * lua * noite * 2.2; }
    const ci = cid * noite * 1.6; u.uHor.value.r += CIDADE.r * ci; u.uHor.value.g += CIDADE.g * ci; u.uHor.value.b += CIDADE.b * ci;
    const d = clamp(e * 3, 0, 1); u.uHor.value.lerp(AREIA, .3 * des * d * limpo); if (clima > .6) u.uHor.value.lerp(VERDE, (clima - .6) * .7 * d); // horizonte de areia no deserto; esverdeado na tempestade forte
    const h = Math.asin(clamp(e, -1, 1)) + (corpo.dip || 0) + .012; if (eAnt > 0 && h <= 0 && eAnt < .05 && limpo > .8 && (mar || corpo.dip > .06) && !corpo.janela) o.verde = 1; if (!corpo.janela) eAnt = h; // o último ponto do Sol, com o horizonte limpo
  }
  function lugar(dt, s) {
    const e = s.radial.dot(sol); if (e < -.45 && !virou) { virou = true; poente = R() * DIAS.length | 0; } else if (e > .3) virou = false; // o próximo poente já está escolhido
    chovido = s.terra && s.chuva > .25 ? 1 : Math.max(0, chovido - dt / 240); o.verde = Math.max(0, o.verde - dt / 1.6);
    lugT -= dt; if (lugT <= 0) { lugT = .7; cidA = desA = 0; mar = false; let l = 0;
      if (s.terra && s.alt < 2500) { const m = Planetas.campoTerra(s.radial.x, s.radial.y, s.radial.z), k = 1 - s.alt / 2500; cidA = clamp(m.cid * 1.6, 0, 1) * (m.vila ? .1 : clamp(.3 + m.por, 0, 1)) * k; mar = m.v < .001; desA = mar || Math.abs(s.radial.y) > .6 ? 0 : suave(.55, .66, m.u) * k; }
      if (s.terra) { const L = lC || (lC = s.corpos.find(c => c.nome === 'Lua')); if (L && !L.morre) { a.copy(L.mesh.position).sub(s.pos).normalize(); l = clamp(a.dot(s.radial) * 4, 0, 1) * (1 - a.dot(sol)) / 2; } } luaA = l; }
    const k = Math.min(1, dt * .8); lua += (luaA - lua) * k; cid += (cidA - cid) * k; des += (desA - des) * k; const ar = clamp(s.rho * 2, 0, 1); o.est = 1 - ar * (.5 * cid + .3 * lua - .2 * des * (1 - cid)); // luar e cidade escondem estrelas; o deserto mostra mais
  }
  let virou = false, lugT = 0, cidA = 0, desA = 0, luaA = 0, lC = null, pS = null;
  // ---------- NAVE
  let vA = 0, dv = 0, vacT = 0, geloT = 0, gT = 0, frioT = 0, fT = 0, hAnt = false, cAnt = 0;
  function nave(dt, s, frio) {
    const ar = s.rho > .15 && !s.hiper && !s.mar; dv += ((s.speed - vA) / Math.max(dt, .001) - dv) * Math.min(1, dt * 5); vA = s.speed;
    const f = ar && !s.parada && s.speed > 30 ? clamp((-dv - 12) / 40, 0, 1) * .5 : 0; o.flap += (f - o.flap) * Math.min(1, dt * 5); // perdendo velocidade depressa: os flaps abrem de freio
    const mole = ar && !s.solo && s.hs > 6 ? clamp((36 - s.speed) / 14, 0, 1) : 0; o.ail = Math.sin(s.t * 13) * Math.sin(s.t * 4.1) * .05 * mole; // devagar demais, a asa perde o ar
    const fino = suave(.004, .02, s.rho) * suave(.14, .05, s.rho); o.chama = 1 - fino * .3 * (.5 + .5 * Math.sin(s.t * 23) * Math.sin(s.t * 7.7));
    if (s.rho < .004 && !s.P.sol) vacT += dt; else if (s.rho > .06) { if (vacT > 30 && !s.hiper) geloT = 4.5; vacT = 0; }
    if (geloT > 0) { geloT -= dt; gT -= dt; if (gT <= 0) { gT = .07; const l = R() < .5 ? 1 : -1; Heroi.gas(a.set(l * rnd(.9, 3.2), .05, rnd(.2, 1)), b.set(0, .25, 1).normalize(), 6, .5, .4 * geloT / 4.5); } } // o frio do espaço sai das asas
    frioT = s.boost ? 22 : frioT - dt; if (frio && frioT > 0 && !s.boost && s.speed < 60 && s.rho > .05 && !s.mar) { fT -= dt; if (fT <= 0) { fT = rnd(.16, .3); Heroi.gas(a.set(R() < .5 ? .42 : -.42, 0, 2.05), b.set(rnd(-.1, .1), .35, 1).normalize(), 1.6, 1.3, .35 * frioT / 22); } }
    if (hAnt && !s.hiper) o.luzes = 0; hAnt = s.hiper; if (o.luzes < 1) o.luzes = Math.min(1, o.luzes + dt / 2.4); // as luzes religam uma a uma
    if (s.combo !== cAnt) { if (s.combo > cAnt && s.combo % 10 === 0) { Contempla.jeito.pisca = Math.max(Contempla.jeito.pisca, 1.2); simT = 1; } cAnt = s.combo; }
  }
  // ---------- PILOTO: soma-se ao que gestos.js já faz
  let simT = 0, susto = 0, frT = 0, tremeT = 0; const trv = AudioFX.trovão; AudioFX.trovão = (...x) => { if (!(x[0] > 700)) susto = 1.1; /* só o de perto assusta */ return trv(...x); };
  function mira(p, s) { a.copy(p).sub(s.pos).applyQuaternion(qi); b.set(clamp(Math.atan2(-a.x, -a.z), -1.3, 1.3), clamp(Math.atan2(a.y, Math.hypot(a.x, a.z)), -.6, .5), a.z); return b; }
  function piloto(dt, s, frio) {
    let y = 0, p = 0, r = 0; const an = !s.hiper && !s.solo && Aneis.lista[0];
    if (an && an.p.distanceToSquared(s.pos) < 640000) { mira(an.p, s); if (b.z < 0) { y = b.x * .5; p = b.y * .5; } } // os olhos chegam ao anel antes da nave
    else if (!s.solo && !s.hiper && s.rho < .004 && s.alt < RJ(s.P.R) * 3 && Math.sin(s.t * .23) > .1) { mira(s.P.mesh.position, s); if (b.z < 0 || Math.abs(b.x) < 1.2) { y = b.x * .6; p = b.y * .5; } } // o mundo inteiro na janela
    if (s.hs < 16 && s.speed > 110 && !s.solo) p -= .2;
    if (susto > 0) { susto -= dt; p += .35 * Math.min(1, susto * 2); y += .25 * Math.sin(susto * 9) * Math.min(1, susto); }
    if (simT > 0) { simT -= dt; p += Math.sin((1 - simT) * 12) * .16 * Math.min(1, simT * 3); } // dez seguidos: aprova com a cabeça
    frT = frio && s.parada ? frT + dt : 0; if (frT > 14) { tremeT -= dt; if (tremeT < -1) tremeT = rnd(4, 9); if (tremeT < 0) r += Math.sin(s.t * 70) * .05; }
    const k = Math.min(1, 5 * dt); o.yaw += (y - o.yaw) * k; o.pit += (p - o.pit) * Math.min(1, (susto > 0 ? 16 : 6) * dt); o.rol = r;
  }
  // ---------- SOM
  let rho0 = 0, ouT = 0, longe = null, rvD = 1e9, rvM = null, vuT = 0, dunaT = 12, ondaT = 3, rolT = 0, rolN = 0, chAnt = false;
  function som(dt, s) {
    rho0 += (s.rho - rho0) * Math.min(1, dt / 9); ouT -= dt; if (Math.abs(s.rho - rho0) > .4 && ouT <= 0 && !s.hiper) { ouT = 25; tapa = 3.2; } if (tapa > 0) { tapa -= dt; if (tapa <= 0) AudioFX.miudo('ouvido'); } o.ouvido += ((tapa > 0 ? 1 : 0) - o.ouvido) * Math.min(1, dt * (tapa > 0 ? 1.2 : 12)); // a pressão muda, o ouvido tapa... e destapa
    vuT -= dt; let m = null, d = 1e9; if (!s.hiper && s.rho > .05) for (const x of s.bots) if (x.mesh.visible) { const q = x.mesh.position.distanceToSquared(s.pos); if (q < d) { d = q; m = x; } } d = Math.sqrt(d);
    if (m && m === rvM && d < 85 && d > rvD && vuT <= 0 && s.speed > 30) { vuT = 5; AudioFX.miudo('vulto', 1 - d / 110); } rvM = m; rvD = d;
    if (s.hiper || s.alt > RJ(s.P.R) * 2.4) longe = s.P; else if (longe === s.P && s.alt < RJ(s.P.R) * 1.4) { longe = null; if (!s.P.sol) AudioFX.miudo('orbe', clamp(200 * Math.pow(5000 / RJ(s.P.R), .45), 48, 330)); } // mundo grande, nota grave
    const e = s.radial.dot(sol); if (des > .4 && s.parada && Math.abs(e - .05) < .14 && s.chuva < .05) { dunaT -= dt; if (dunaT <= 0) { dunaT = rnd(28, 55); AudioFX.miudo('duna', des); } }
    if (mar && !s.mar && s.hs < 45 && s.speed < 60) { ondaT -= dt; if (ondaT <= 0) { ondaT = rnd(5, 9); AudioFX.miudo('onda', 1 - s.hs / 60); } }
    if (s.terra && s.chuva > .45) chAnt = true; else if (chAnt && s.chuva < .08) { chAnt = false; rolN = 3; rolT = rnd(4, 9); } if (rolN > 0 && (rolT -= dt) <= 0) { AudioFX.miudo('rola', rolN / 3); rolN--; rolT = rnd(11, 20); } // a tempestade vai embora trovejando
  }
  let tapa = 0;
  // s: o mesmo objeto de Gestos.atualizar + combo. Chamar depois dela
  function atualizar(s) {
    pS = s; const dt = s.dt; if (!(dt > 0)) return; qi.copy(s.q).conjugate(); sol.copy(s.solPos).sub(s.pos).normalize(); const frio = s.neve || s.P.tipo === 'gelo' || s.terra && Math.abs(s.radial.y) > .72;
    lugar(dt, s); nave(dt, s, frio); piloto(dt, s, frio); som(dt, s);
  }
  return Object.assign(o, { atualizar, ceu, _des: () => des, _: () => ({ poente, chovido: +chovido.toFixed(2), lua: +lua.toFixed(2), cid: +cid.toFixed(2), des: +des.toFixed(2), mar, frio: +frioT.toFixed(1), gelo: +geloT.toFixed(1), tapa: +tapa.toFixed(1), rolN }), _poente(i) { poente = i; } });
})();
