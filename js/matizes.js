'use strict';
/* ============================================================
   MÓDULO: Matizes — segunda leva de detalhes sem objeto: outros mundos, manhãs, câmera e o som de cada lugar
   CÉU: crepúsculo com a cor de cada mundo, brilho verde da noite, relâmpago de calor, Sol vermelho no horizonte e fosco na poeira, manhã mais pálida que a tarde
   NAVE: primeira chama azul, teste dos bicos ao partir, asa que sente a gravidade, água que corre no casco, orvalho
   CÂMERA (3ª pessoa): tranco do foguete, mundo que cresce de perto, vista que se fecha voando devagar e baixo
   PILOTO: procura a Terra no céu dos outros mundos, olha a Lua, confere o relógio, sente o peso, respira, assiste ao nascer do Sol
   SOM: cigarras, coro da alvorada, sapos depois da chuva, casco sob a pressão de Vênus, vento fino de Marte, o próprio coração no vazio, canto no mar
   ============================================================ */
const Matizes = (() => {
  const V = () => new THREE.Vector3(), { clamp, suave } = Utils, R = Math.random, rnd = (a, b) => a + R() * (b - a), a = V(), b = V(), sol = V(), qi = new THREE.Quaternion(), C = h => new THREE.Color(h);
  const o = { yaw: 0, pit: 0, fov: 0, azul: 0, bx: 0, by: 0, asa: 0, solV: 0, manha: false }; // lidos por heroi, game e space
  // ---------- CÉU: chamado por nuances.js, que manda nas cores do domo
  const CREP = { 'Vênus': C(0xffc24a), 'Marte': C(0x5fa8ff), 'Júpiter': C(0xffb27a), 'Saturno': C(0xffdc90), 'Urano': C(0x7af0e0), 'Netuno': C(0x6a7cff) }, PALIDO = C(0xffcfae), VERM = C(0xff5a26), t = V(), rd = V();
  let po = 0, relK = 0, relT = 20, relN = 0;
  const crep = (P, padrao) => P && CREP[P.nome] || padrao;
  function manha(c, corpo, sdc) { o.manha = t.crossVectors(Espaco.EIXO, sdc).dot(corpo.up) > 0; if (o.manha) c.lerp(PALIDO, .55); } // de manhã o ar está limpo: cor mais clara
  function ceu(u, e, limpo, rho) { u.uAg.value = suave(-.15, -.35, e) * limpo; u.uRl.value.set(rd.x, rd.y, rd.z, relK * suave(0, -.15, e) * limpo); o.solV = clamp(Math.max(Math.exp(-Math.pow(e / .16, 2)) * .75 * clamp(rho * 2, 0, 1), po), 0, .9); }
  const corSol = c => c.lerp(VERM, o.solV);
  function lugar(dt, s, e) {
    po += (clamp((Ventania.estado.po || 0) * .8, 0, .7) - po) * Math.min(1, dt); if (!s.terra) o.solV = po;
    relK = Math.max(0, relK - dt * 6); relT -= dt; if (relT <= 0) { relT = rnd(14, 40); if (s.terra && s.noite && s.chuva < .02 && Math.abs(s.radial.y) < .6) { a.set(R() - .5, R() - .5, R() - .5); rd.copy(a).addScaledVector(s.radial, -a.dot(s.radial)).normalize(); relN = 3; } }
    if (relN > 0 && relK < .25 && R() < dt * 9) { relK = rnd(.5, 1); relN--; } // tempestade longe demais para se ouvir
    if (s.terra) { const seco = Math.abs(s.radial.y) > .75 ? .6 : 1 + .4 * Nuances._des() * clamp(e * 2 - .6, 0, 1); hz += (seco - hz) * Math.min(1, dt * .4); Planetas.uHazeK.value *= hz; } // polo: ar seco, vê-se longe; deserto ao meio-dia: treme e embaça
  }
  let hz = 1;
  // ---------- NAVE
  const G = { 'Lua': -.6, 'Ceres': -1, 'Mercúrio': -.4, 'Marte': -.4, 'Plutão': -.8, 'Éris': -.8, 'Júpiter': 1, 'Saturno': .3, 'Netuno': .4 }; // quanto o mundo puxa, comparado à Terra
  let bAnt = false, semFogo = 99, bicoT = 0, parAnt = false, filT = 0, orvT = 0, soco = 0;
  function nave(dt, s, e) {
    if (s.boost && !bAnt) { if (semFogo > 6) o.azul = 1; if (semFogo > 1.5 && !s.hiper) soco = 1; } bAnt = s.boost; semFogo = s.boost ? 0 : semFogo + dt; if (s.boost) o.azul = Math.max(0, o.azul - dt / 1.3);
    if (parAnt && !s.parada) bicoT = 1.3; parAnt = s.parada; bicoT = Math.max(0, bicoT - dt); const w = Math.sin(clamp(bicoT / 1.3, 0, 1) * Math.PI) * .2; o.bx = Math.cos(bicoT * 9.7) * w; o.by = Math.sin(bicoT * 9.7) * w; // os bicos dão uma volta antes de empurrar
    const p = s.rho > .02 || s.solo ? G[s.P.nome] || 0 : 0; o.asa += (-.035 * p - o.asa) * Math.min(1, dt * .8);
    if (s.chuva > .4 && s.speed > 95 && !s.hiper && !s.mar) { filT -= dt; if (filT <= 0) { filT = .08; const l = R() < .5 ? 1 : -1; Heroi.gas(a.set(l * rnd(.8, 3), .07, rnd(.5, 1.1)), b.set(l * .06, .05, 1).normalize(), 11, .3, .3); } }
    if (s.terra && s.parada && !s.agua && s.chuva < .02 && o.manha && Math.abs(e) < .12) { orvT -= dt; if (orvT <= 0) { orvT = rnd(2.5, 7); AudioFX.miudo('gota', .1); } }
  }
  function vista(dt, s) { // só a abertura da lente, devagar: a câmera não sai do lugar
    soco = Math.max(0, soco - dt * 1.6); let f = 0; if (!s.fp && !s.hiper) { f = soco * soco * 4; if (s.rho < .004) f += 4 * suave(RJ(s.P.R) * .3, RJ(s.P.R) * .067, s.alt); else if (!s.solo && s.hs < 40 && s.speed < 45) f -= 3 * (1 - s.hs / 40); } o.fov += (f - o.fov) * Math.min(1, dt * 2);
  }
  // ---------- PILOTO
  let buscaT = 14, relo = 0, tmAnt = 30, terraC = null, luaC = null;
  function mira(p, s) { a.copy(p).sub(s.pos).normalize(); const alto = a.dot(s.radial); a.applyQuaternion(qi); b.set(clamp(Math.atan2(-a.x, -a.z), -1.4, 1.4), clamp(Math.atan2(a.y, Math.hypot(a.x, a.z)), -.4, .6), alto); return b; }
  function piloto(dt, s, e) {
    let y = 0, p = Math.sin(s.t * 1.5) * .012 - .07 * Math.max(0, G[s.P.nome] || 0) + (s.hiper ? .07 : 0); if (!terraC) { terraC = s.corpos.find(c => c.nome === 'Terra'); luaC = s.corpos.find(c => c.nome === 'Lua'); }
    buscaT -= dt; if (buscaT < -5) buscaT = rnd(16, 34);
    if (s.parada && s.terra && Math.abs(e - .02) < .07) { mira(s.solPos, s); y = b.x * .8; p += b.y * .5; } // para quem acordou cedo
    else if (buscaT < 0 && !s.hiper) { const q = s.parada && !s.terra ? terraC : s.noite && s.terra && !Aneis.lista[0] ? luaC : null; if (q && !q.morre && q !== s.P) { mira(q.mesh.position, s); if (b.z > .05) { y = b.x * .8; p += b.y * .8; } } } // de tão longe, ainda procura a casa
    if (s.voando && tmAnt >= 6 && s.timer < 6) relo = .8; tmAnt = s.timer; if (relo > 0) { relo -= dt; p -= .24; }
    const k = Math.min(1, 4 * dt); o.yaw += (y - o.yaw) * k; o.pit += (p - o.pit) * k;
  }
  // ---------- SOM: o de cada lugar, sempre baixo
  let cigT = 4, corT = 0, corN = 0, eAnt = 0, sapT = 0, sapo = 0, venT = 6, marT = 3, vazio = 0, corA = 0, canT = 12;
  function som(dt, s, e) {
    const quieto = s.terra && !(Gestos.silencio > 0) && s.chuva < .05 && !s.mar && !s.hiper, terraFirme = quieto && s.hs < 40 && s.speed < 60 && !s.agua;
    if (terraFirme && s.dia > .8 && e > .55 && Math.abs(s.radial.y) < .55) { cigT -= dt; if (cigT <= 0) { cigT = rnd(5, 11); AudioFX.miudo('cigarra', 1 - s.hs / 60); } } // sol a pino
    if (quieto && o.manha && eAnt < .01 && e >= .01 && s.hs < 150) corN = 14; eAnt = e; if (corN > 0) { corT -= dt; if (corT <= 0) { corT = rnd(.15, .6); corN--; AudioFX.miudo('pio'); } }
    if (s.terra && s.chuva > .3) sapo = 70; else if (sapo > 0) { sapo -= dt; sapT -= dt; if (terraFirme && s.dia < .4 && sapT <= 0) { sapT = rnd(.8, 2.6); AudioFX.miudo('sapo'); } }
    if (!s.hiper && s.rho > .01 && !s.mar) { if (s.P.nome === 'Vênus' && s.hs < 900) { venT -= dt; if (venT <= 0) { venT = rnd(5, 13); AudioFX.miudo('aperto', 1 - s.hs / 1200); } } else if (s.P.nome === 'Marte' && s.speed < 60 && s.hs < 200) { marT -= dt; if (marT <= 0) { marT = rnd(6, 12); AudioFX.miudo('fino', 1); } } }
    vazio = s.rho < .004 && !s.solo && !s.boost && !s.hiper && s.speed < 60 && s.alt > 900 ? vazio + dt : 0; if (vazio > 20) { corA -= dt; if (corA <= 0) { corA = .95 + .1 * Math.sin(s.t * .4); AudioFX.miudo('coracao', suave(20, 32, vazio)); } } // silêncio bastante para ouvir o peito
    if (s.mar && s.terra) { canT -= dt; if (canT <= 0) { canT = rnd(24, 60); AudioFX.miudo('canto', rnd(.5, 1)); } }
  }
  // s: o mesmo objeto de Nuances.atualizar. Chamar depois dela
  function atualizar(s) { const dt = s.dt; if (!(dt > 0)) return; qi.copy(s.q).conjugate(); sol.copy(s.solPos).sub(s.pos).normalize(); const e = s.radial.dot(sol); lugar(dt, s, e); nave(dt, s, e); vista(dt, s); piloto(dt, s, e); som(dt, s, e); }
  return Object.assign(o, { atualizar, crep, tarde: manha, ceu, corSol, _: () => ({ rel: +relK.toFixed(2), hz: +hz.toFixed(2), po: +po.toFixed(2), solV: +o.solV.toFixed(2), manha: o.manha }), _rel() { relT = 0; } });
})();
