'use strict';
/* ============================================================
   MÓDULO: Adapta — a inteligência adaptativa da nave (história em HISTORIA.md)
   Três coisas:
   1) FORMA, na hora: conforme o lugar as asas varrem ou arqueiam e os filetes mudam de cor (heroi.js desenha).
      Ciano: normal · âmbar: calor · azul-gelo: frio · vermelho: perigo · branco: alguém está olhando (observador.js), antes de o piloto notar.
   2) APRENDER, para sempre: cada ambiente enfrentado vale de 0 a 1 (uns 4 min para completar; vento e poeira, que vêm em rajadas, 2) e fica em 'elyAdapta', mesmo em jogo novo.
      água: nada mais depressa · vento: é menos empurrada · calor: treme menos e perde menos tempo perto do Sol · pó: suja menos · frio: freia melhor no gelo.
      gravidade: cai menos nos mundos pesados · raios: depois de quatro, a descarga sai pelas pontas das asas sem abalar a nave.
   3) O PILOTO: estilo de -1 (calmo) a 1 (agressivo), que deixa o leme até 8% mais macio ou mais vivo; a dobra fecha até 35% antes com o uso (12 viagens);
      depois da 3ª vez que é observada, em vez de avisar, apaga as luzes e se esconde. E, parada, às vezes faz coisas que ninguém pediu.
      Batidas: cada uma (até 5) faz a nave levantar o nariz um pouco antes sobre o relevo. Rotas: num mundo já visitado chega com a forma dele e as luzes piscam ao reconhecê-lo.
   ============================================================ */
const Adapta = (() => {
  const NOMES = { agua: 'água', vento: 'vento', calor: 'calor', po: 'poeira', frio: 'frio', peso: 'gravidade', raio: 'raios' }, CH = Object.keys(NOMES), T = 240, C = (r, g, b) => new THREE.Color(r, g, b), lim = (x, a, b) => Math.min(b, Math.max(a, x));
  const n = {}; { let v = {}; try { v = JSON.parse(localStorage.getItem('elyAdapta')) || {}; } catch (_) {} for (const k of CH) n[k] = lim(+v[k] || 0, 0, 1); }
  let v0 = {}; try { v0 = JSON.parse(localStorage.getItem('elyJeito')) || {}; } catch (_) {} const J = { estilo: lim(+v0.estilo || 0, -1, 1), dobra: lim(+v0.dobra || 0, 0, 1), visto: +v0.visto || 0, dito: !!v0.dito, bate: lim(+v0.bate || 0, 0, 1), rotas: v0.rotas && typeof v0.rotas === 'object' ? v0.rotas : {} }; // o que ela sabe do piloto
  let rota = null, rotaT = 0, rotaDe = '', rotaP = 0, raioProx = 40, choque = 0, descarga = 0;
  const forma = { noite: 0, forca: 1, bicoX: 0, bicoY: 0, apaga: 0, varre: 0, arco: 0, luz: C(0, 0, 0), k: 0, ritmo: 1 }, agora = {}, COR = { calor: C(1, .5, .08), frio: C(.62, .8, 1), perigo: C(1, .1, .08), olhar: C(1, 1, 1), so: C(.62, .3, 1), portal: C(0, 0, 0), noite: C(.2, .7, 1), rota: C(.27, .87, 1), descarga: C(.85, .92, 1), buraco: C(1, .8, .6) }, FUNDO = C(.55, .02, 0); let salvoT = 0, sujo = false, visto = 0, emDobra = false, paradaT = 0, gesto = 0, gT = 0, gProx = 30, gX = 0, gY = 0, soT = 0, soProx = 500 + Math.random() * 700;
  for (const k of CH) agora[k] = 0;
  const salvar = () => { sujo = false; salvoT = 0; try { localStorage.setItem('elyAdapta', JSON.stringify(n)); localStorage.setItem('elyJeito', JSON.stringify(J)); } catch (_) {} };
  // m: o estado do quadro (miS, em game.js) com calor, alerta, vento e pó
  function atualizar(m) {
    if (m.fase >= 0 && m.real) { Raios.naNave(null); // portal: recolhe as asas para passar e abre na saída, com a cor do anel
      const d = m.real; forma.varre += ((m.fase < 2 ? 1 : 0) - forma.varre) * Math.min(1, d * 2.2); COR.portal.set(m.corP); forma.luz.lerp(COR.portal, Math.min(1, d * 6)); forma.k += (1 - forma.k) * Math.min(1, d * 3); forma.apaga = 0; return; }
    const dt = m.dt; if (!dt) return; const ar = m.rho > .05 && !m.hiper, P = m.P;
    agora.agua = m.mar ? 1 : 0; agora.calor = lim(m.calor * 1.6, 0, 1); agora.vento = !m.hiper && !m.mar && !m.parada ? lim(m.ventoF, 0, 1) : 0; agora.po = !m.hiper && !m.mar ? lim(m.po * 1.5, 0, 1) : 0; agora.frio = !m.mar && !m.hiper && agora.calor < .1 && (P.tipo === 'gelo' && m.alt < P.R * .3 || ar && m.neve) ? 1 : 0;
    const perto = !P.sol && m.alt < RJ(P.R) * .17 && !m.hiper; agora.peso = perto && !m.solo ? lim((P.g - 23) / 20, 0, 1) : 0; const leve = perto && !m.mar && P.g < 12 ? 1 : 0;
    for (const k of CH) if (agora[k] > .15 && n[k] < 1) { n[k] = Math.min(1, n[k] + agora[k] * dt / (k === 'vento' || k === 'po' ? T / 2 : T)); sujo = true; if (n[k] === 1) { salvar(); forma.ritmo = 4; Boosts.mostrar('a nave aprendeu · ' + NOMES[k]); } }
    if (sujo && (salvoT += dt) > 10) salvar();
    piloto(m, dt); proprio(m, dt); rotas(m, dt); raios(m, dt);
    forma.noite += (((ar && m.dia < .15 || m.tunel) ? 1 : 0) - forma.noite) * Math.min(1, dt * .8); forma.forca += (1 + .35 * agora.peso - .18 * leve - forma.forca) * Math.min(1, dt); // no escuro as luzes crescem; no mundo pesado o motor empurra mais
    // forma. A água e o vácuo já têm a sua (heroi.js)
    const s = Math.min(1, dt * 1.6), baixo = m.solo ? 0 : 1; forma.varre += (Math.max(Math.max(.6 * agora.calor, .32 * agora.vento, .2 * leve, rota ? rota.v : 0) * baixo, m.bn > .02 ? 1 + .12 * m.bn : 0, gesto === 1 ? .55 * Math.sin(gT / 3.4 * 3.1416) : 0) - forma.varre) * s; // no calor e no vendaval oferece menos asa
    forma.arco += (((agora.vento > .3 ? -.05 : 0) + Math.max(m.speed < 80 && ar && !agora.calor ? .035 : 0, .06 * agora.peso)) * baixo - forma.arco) * s; // devagar, arqueia para sustentar; na rajada, abaixa as pontas
    const o = Observador._.S, ve = !m.mar && o.fase > 1 && o.vista > 0; if (ve && !visto) { J.visto++; sujo = true; } visto = ve ? visto + dt : 0; const esconde = J.visto > 3; forma.apaga += ((ve && esconde && visto > .4 ? 1 : choque > 0 && choque % .22 > .08 ? 1 : 0) - forma.apaga) * Math.min(1, dt * (choque > 0 ? 40 : 6));
    if (m.bn > .02) COR.buraco.setRGB(1, .8, .6).lerp(FUNDO, Math.min(1, m.bn * 1.25)); // perto do horizonte a luz dela puxa para o vermelho e o pulso fica lento
    const c = descarga > 0 ? 'descarga' : m.bn > .02 ? 'buraco' : m.alerta ? 'perigo' : visto > 0 && !esconde && visto < 2.4 ? 'olhar' : forma.apaga > .1 ? '' : soT > 0 ? 'so' : agora.calor > .2 ? 'calor' : rotaT > 0 ? 'rota' : m.tunel ? 'noite' : agora.frio ? 'frio' : forma.noite > .3 ? 'noite' : ''; if (c) forma.luz.lerp(COR[c], Math.min(1, dt * (c === 'descarga' ? 40 : c === 'olhar' ? 9 : 4)));
    forma.k += ((c ? c === 'calor' ? lim(agora.calor * 1.4, .4, 1) : c === 'noite' ? .4 : 1 : 0) - forma.k) * Math.min(1, dt * (c === 'descarga' ? 40 : 4)); forma.ritmo += ((c === 'buraco' ? 1.4 - 1.25 * m.bn : m.alerta || c === 'rota' ? 2.4 : c === 'frio' ? .5 : 1) - forma.ritmo) * Math.min(1, dt);
  }
  // aprende o jeito de voar e a dobra
  function piloto(m, dt) {
    if (m.hiper && !emDobra && J.dobra < 1) { J.dobra = Math.min(1, J.dobra + 1 / 12); salvar(); if (J.dobra === 1) Boosts.mostrar('a nave aprendeu · dobra'); } emDobra = m.hiper;
    if (m.hiper || m.auto || !m.voando || m.solo || m.speed < 20 || Orbita.on) return; const w = lim(Math.hypot(m.ctlYaw, m.ctlPitch) / 1.4, 0, 1), a = w * .6 + (m.boost ? .4 : 0);
    J.estilo += (lim((a - .3) * 4, -1, 1) - J.estilo) * dt / 200; sujo = true; if (!J.dito && Math.abs(J.estilo) > .6) { J.dito = true; salvar(); Boosts.mostrar('a nave pegou o seu jeito de voar'); }
  }
  // rotas: guarda como ficou em cada mundo e, na volta, já chega assim
  function rotas(m, dt) {
    const P = m.P, x = P.sol || !P.nome || m.hiper ? 9 : m.alt / RJ(P.R); if (x > 4 || P.nome !== rotaDe) { rota = null; rotaP = 0; rotaT = 0; rotaDe = x > 4 ? '' : P.nome || ''; if (x > 4) return; }
    rotaT = Math.max(0, rotaT - dt); const g = J.rotas[P.nome];
    if (g && !rota && x < 2.5 && x > .12) { rota = g; rotaT = 2.6; } // reconheceu
    if (x < .1 && !m.solo) { rotaP += dt; if (rotaP > 8) { rotaP = 0; const v = +Math.max(.6 * agora.calor, .32 * agora.vento).toFixed(2); if (g) g.v = +(g.v * .7 + v * .3).toFixed(2); else if (Object.keys(J.rotas).length < 80) J.rotas[P.nome] = { v }; sujo = true; } }
  }
  // tempestade: de vez em quando um raio acerta a nave (nunca duas vezes em menos de 50 s)
  function raios(m, dt) {
    choque = Math.max(0, choque - dt); descarga = Math.max(0, descarga - dt); if (m.solo || m.mar || m.auto || m.hiper || m.rho < .1 || (m.hs === undefined ? m.alt : m.hs) > 420 || Raios.u.uTemp.value < .45) { Raios.naNave(null); return; } // saiu da tempestade: o raio armado não vai atrás
    if ((raioProx -= dt) < 0) { raioProx = 50 + Math.random() * 70; Raios.naNave({ pos: m.pos, f: () => acertou(m) }); }
  }
  function acertou(m) {
    const k = n.raio; if (k < 1) { n.raio = Math.min(1, k + .25); salvar(); if (n.raio === 1) Boosts.mostrar('a nave aprendeu · ' + NOMES.raio); }
    descarga = .55; if (k < 1) { choque = .9 * (1 - k); Feedback.impacto(.4 * (1 - k)); m.vibra(Math.round(45 * (1 - k))); }
  }
  let bateT = 0; const bateu = () => { const a = performance.now(); if (a - bateT < 6000) return; bateT = a; if (J.bate < 1) { // quicar várias vezes conta como uma batida só
      J.bate = Math.min(1, J.bate + .2); salvar(); } };
  // vontade própria: parada, estica as asas ou move as tubeiras como quem olha em volta; voando, bem raro, acende as luzes sem motivo
  function proprio(m, dt) {
    paradaT = m.parada && !m.mar ? paradaT + dt : 0; if (!paradaT) { gesto = 0; gProx = 25 + Math.random() * 20; }
    else if (gesto) { gT += dt; if (gT > (gesto === 1 ? 3.4 : 5)) { gesto = 0; gProx = paradaT + 30 + Math.random() * 45; } else if (gesto === 2 && gT % 1.6 < dt) { gX = (Math.random() - .5) * .4; gY = (Math.random() - .5) * .44; } }
    else if (paradaT > gProx) { gesto = Math.random() < .45 ? 1 : 2; gT = 0; gX = (Math.random() - .5) * .4; gY = (Math.random() - .5) * .44; if (Math.random() < .25) soT = 2.6; }
    const g2 = gesto === 2 ? 1 : 0; forma.bicoX += (gX * g2 - forma.bicoX) * Math.min(1, dt * 5); forma.bicoY += (gY * g2 - forma.bicoY) * Math.min(1, dt * 5);
    soT = Math.max(0, soT - dt); if (!m.hiper && (soProx -= dt) < 0) { soProx = 700 + Math.random() * 900; soT = 2.6; }
  }
  return { n, J, agora, forma, atualizar, get leme() { return 1 + .08 * J.estilo; }, get carga() { return Config.warpCarga * (1 - .35 * J.dobra); }, _: { gesto(g) { gesto = g; gT = 0; gX = .2; gY = -.2; }, so() { soT = 2.6; }, raio() { raioProx = 0; }, get rota() { return rota; }, get choque() { return choque; } }, bateu, ganho: (k, v) => 1 + v * Math.min(1, n[k] + (rota ? .15 : 0)) };
})();
