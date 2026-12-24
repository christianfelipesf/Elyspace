'use strict';
/* ============================================================
   MÓDULO: Adapta — a inteligência adaptativa da nave (história em HISTORIA.md)
   Três coisas:
   1) FORMA, na hora: conforme o lugar as asas varrem ou arqueiam e os filetes mudam de cor (heroi.js desenha).
      Ciano: normal · âmbar: calor · azul-gelo: frio · vermelho: perigo · branco: alguém está olhando (observador.js), antes de o piloto notar.
   2) APRENDER, para sempre: cada ambiente enfrentado vale de 0 a 1 (uns 4 min para completar; vento e poeira, que vêm em rajadas, 2) e fica em 'elyAdapta', mesmo em jogo novo.
      água: nada mais depressa · vento: é menos empurrada · calor: treme menos e perde menos tempo perto do Sol · pó: suja menos · frio: freia melhor no gelo.
   3) O PILOTO: estilo de -1 (calmo) a 1 (agressivo), que deixa o leme até 8% mais macio ou mais vivo; a dobra fecha até 35% antes com o uso (12 viagens);
      depois da 3ª vez que é observada, em vez de avisar, apaga as luzes e se esconde. E, parada, às vezes faz coisas que ninguém pediu.
   ============================================================ */
const Adapta = (() => {
  const NOMES = { agua: 'água', vento: 'vento', calor: 'calor', po: 'poeira', frio: 'frio' }, CH = Object.keys(NOMES), T = 240, C = (r, g, b) => new THREE.Color(r, g, b), lim = (x, a, b) => Math.min(b, Math.max(a, x));
  const n = {}; { let v = {}; try { v = JSON.parse(localStorage.getItem('elyAdapta')) || {}; } catch (_) {} for (const k of CH) n[k] = lim(+v[k] || 0, 0, 1); }
  let v0 = {}; try { v0 = JSON.parse(localStorage.getItem('elyJeito')) || {}; } catch (_) {} const J = { estilo: lim(+v0.estilo || 0, -1, 1), dobra: lim(+v0.dobra || 0, 0, 1), visto: +v0.visto || 0, dito: !!v0.dito }; // o que ela sabe do piloto
  const forma = { bicoX: 0, bicoY: 0, apaga: 0, varre: 0, arco: 0, luz: C(0, 0, 0), k: 0, ritmo: 1 }, agora = {}, COR = { calor: C(1, .5, .08), frio: C(.62, .8, 1), perigo: C(1, .1, .08), olhar: C(1, 1, 1), so: C(.62, .3, 1), portal: C(0, 0, 0), buraco: C(1, .8, .6) }, FUNDO = C(.55, .02, 0); let salvoT = 0, sujo = false, visto = 0, emDobra = false, paradaT = 0, gesto = 0, gT = 0, gProx = 30, gX = 0, gY = 0, soT = 0, soProx = 500 + Math.random() * 700;
  for (const k of CH) agora[k] = 0;
  const salvar = () => { sujo = false; salvoT = 0; try { localStorage.setItem('elyAdapta', JSON.stringify(n)); localStorage.setItem('elyJeito', JSON.stringify(J)); } catch (_) {} };
  // m: o estado do quadro (miS, em game.js) com calor, alerta, vento e pó
  function atualizar(m) {
    if (m.fase >= 0 && m.real) { // portal: recolhe as asas para passar e abre na saída, com a cor do anel
      const d = m.real; forma.varre += ((m.fase < 2 ? 1 : 0) - forma.varre) * Math.min(1, d * 2.2); COR.portal.set(m.corP); forma.luz.lerp(COR.portal, Math.min(1, d * 6)); forma.k += (1 - forma.k) * Math.min(1, d * 3); forma.apaga = 0; return; }
    const dt = m.dt; if (!dt) return; const ar = m.rho > .05 && !m.hiper, P = m.P;
    agora.agua = m.mar ? 1 : 0; agora.calor = lim(m.calor * 1.6, 0, 1); agora.vento = !m.hiper && !m.mar && !m.parada ? lim(m.ventoF, 0, 1) : 0; agora.po = !m.hiper && !m.mar ? lim(m.po * 1.5, 0, 1) : 0; agora.frio = !m.mar && !m.hiper && agora.calor < .1 && (P.tipo === 'gelo' && m.alt < P.R * .3 || ar && m.neve) ? 1 : 0;
    for (const k of CH) if (agora[k] > .15 && n[k] < 1) { n[k] = Math.min(1, n[k] + agora[k] * dt / (k === 'vento' || k === 'po' ? T / 2 : T)); sujo = true; if (n[k] === 1) { salvar(); forma.ritmo = 4; Boosts.mostrar('a nave aprendeu · ' + NOMES[k]); } }
    if (sujo && (salvoT += dt) > 10) salvar();
    piloto(m, dt); proprio(m, dt);
    // forma. A água e o vácuo já têm a sua (heroi.js)
    const s = Math.min(1, dt * 1.6), baixo = m.solo ? 0 : 1; forma.varre += (Math.max(Math.max(.6 * agora.calor, .32 * agora.vento) * baixo, m.bn > .02 ? 1 + .12 * m.bn : 0, gesto === 1 ? .55 * Math.sin(gT / 3.4 * 3.1416) : 0) - forma.varre) * s; // no calor e no vendaval oferece menos asa
    forma.arco += (((agora.vento > .3 ? -.05 : 0) + (m.speed < 45 && ar && !agora.calor ? .035 : 0)) * baixo - forma.arco) * s; // devagar, arqueia para sustentar; na rajada, abaixa as pontas
    const o = Observador._.S, ve = !m.mar && (o.fase === 2 || o.fase === 3 || o.fase === 5); if (ve && !visto) { J.visto++; sujo = true; } visto = ve ? visto + dt : 0; const esconde = J.visto > 3; forma.apaga += ((ve && esconde && visto > .4 ? 1 : 0) - forma.apaga) * Math.min(1, dt * 6);
    if (m.bn > .02) COR.buraco.setRGB(1, .8, .6).lerp(FUNDO, Math.min(1, m.bn * 1.25)); // perto do horizonte a luz dela puxa para o vermelho e o pulso fica lento
    const c = m.bn > .02 ? 'buraco' : m.alerta ? 'perigo' : visto > 0 && !esconde && visto < 2.4 ? 'olhar' : forma.apaga > .1 ? '' : soT > 0 ? 'so' : agora.calor > .2 ? 'calor' : agora.frio ? 'frio' : ''; if (c) forma.luz.lerp(COR[c], Math.min(1, dt * (c === 'olhar' ? 9 : 4)));
    forma.k += ((c ? c === 'calor' ? lim(agora.calor * 1.4, .4, 1) : 1 : 0) - forma.k) * Math.min(1, dt * 4); forma.ritmo += ((c === 'buraco' ? 1.4 - 1.25 * m.bn : m.alerta ? 2 : c === 'frio' ? .5 : 1) - forma.ritmo) * Math.min(1, dt);
  }
  // aprende o jeito de voar e a dobra
  function piloto(m, dt) {
    if (m.hiper && !emDobra && J.dobra < 1) { J.dobra = Math.min(1, J.dobra + 1 / 12); salvar(); if (J.dobra === 1) Boosts.mostrar('a nave aprendeu · dobra'); } emDobra = m.hiper;
    if (m.hiper || m.auto || !m.voando || m.solo || m.speed < 20 || Orbita.on) return; const w = lim(Math.hypot(m.ctlYaw, m.ctlPitch) / 1.4, 0, 1), a = w * .6 + (m.boost ? .4 : 0);
    J.estilo += (lim((a - .3) * 4, -1, 1) - J.estilo) * dt / 200; sujo = true; if (!J.dito && Math.abs(J.estilo) > .6) { J.dito = true; salvar(); Boosts.mostrar('a nave pegou o seu jeito de voar'); }
  }
  // vontade própria: parada, estica as asas ou move as tubeiras como quem olha em volta; voando, bem raro, acende as luzes sem motivo
  function proprio(m, dt) {
    paradaT = m.parada && !m.mar ? paradaT + dt : 0; if (!paradaT) { gesto = 0; gProx = 25 + Math.random() * 20; }
    else if (gesto) { gT += dt; if (gT > (gesto === 1 ? 3.4 : 5)) { gesto = 0; gProx = paradaT + 30 + Math.random() * 45; } else if (gesto === 2 && gT % 1.6 < dt) { gX = (Math.random() - .5) * .4; gY = (Math.random() - .5) * .44; } }
    else if (paradaT > gProx) { gesto = Math.random() < .45 ? 1 : 2; gT = 0; gX = (Math.random() - .5) * .4; gY = (Math.random() - .5) * .44; if (Math.random() < .25) soT = 2.6; }
    const g2 = gesto === 2 ? 1 : 0; forma.bicoX += (gX * g2 - forma.bicoX) * Math.min(1, dt * 5); forma.bicoY += (gY * g2 - forma.bicoY) * Math.min(1, dt * 5);
    soT = Math.max(0, soT - dt); if (!m.hiper && (soProx -= dt) < 0) { soProx = 700 + Math.random() * 900; soT = 2.6; }
  }
  return { n, J, agora, forma, atualizar, get leme() { return 1 + .08 * J.estilo; }, get carga() { return Config.warpCarga * (1 - .35 * J.dobra); }, _: { gesto(g) { gesto = g; gT = 0; gX = .2; gY = -.2; }, so() { soT = 2.6; } }, ganho: (k, v) => 1 + v * n[k] };
})();
