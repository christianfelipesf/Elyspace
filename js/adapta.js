'use strict';
/* ============================================================
   MÓDULO: Adapta — a inteligência adaptativa da nave (história em HISTORIA.md)
   Duas coisas:
   1) FORMA, na hora: conforme o lugar as asas varrem ou arqueiam e os filetes mudam de cor (heroi.js desenha).
      Ciano: normal · âmbar: calor · azul-gelo: frio · vermelho: perigo · branco: alguém está olhando (observador.js), antes de o piloto notar.
   2) APRENDER, para sempre: cada ambiente enfrentado vale de 0 a 1 (uns 4 min para completar; vento e poeira, que vêm em rajadas, 2) e fica em 'elyAdapta', mesmo em jogo novo.
      água: nada mais depressa · vento: é menos empurrada · calor: treme menos e perde menos tempo perto do Sol · pó: suja menos · frio: freia melhor no gelo.
   ============================================================ */
const Adapta = (() => {
  const NOMES = { agua: 'água', vento: 'vento', calor: 'calor', po: 'poeira', frio: 'frio' }, CH = Object.keys(NOMES), T = 240, C = (r, g, b) => new THREE.Color(r, g, b), lim = (x, a, b) => Math.min(b, Math.max(a, x));
  const n = {}; { let v = {}; try { v = JSON.parse(localStorage.getItem('elyAdapta')) || {}; } catch (_) {} for (const k of CH) n[k] = lim(+v[k] || 0, 0, 1); }
  const forma = { varre: 0, arco: 0, luz: C(0, 0, 0), k: 0, ritmo: 1 }, agora = {}, COR = { calor: C(1, .5, .08), frio: C(.62, .8, 1), perigo: C(1, .1, .08), olhar: C(1, 1, 1) }; let salvoT = 0, sujo = false, visto = 0;
  for (const k of CH) agora[k] = 0;
  const salvar = () => { sujo = false; salvoT = 0; try { localStorage.setItem('elyAdapta', JSON.stringify(n)); } catch (_) {} };
  // m: o estado do quadro (miS, em game.js) com calor, alerta, vento e pó
  function atualizar(m) {
    const dt = m.dt; if (!dt) return; const ar = m.rho > .05 && !m.hiper, P = m.P;
    agora.agua = m.mar ? 1 : 0; agora.calor = lim(m.calor * 1.6, 0, 1); agora.vento = !m.hiper && !m.mar && !m.parada ? lim(m.ventoF, 0, 1) : 0; agora.po = !m.hiper && !m.mar ? lim(m.po * 1.5, 0, 1) : 0; agora.frio = !m.mar && !m.hiper && agora.calor < .1 && (P.tipo === 'gelo' && m.alt < P.R * .3 || ar && m.neve) ? 1 : 0;
    for (const k of CH) if (agora[k] > .15 && n[k] < 1) { n[k] = Math.min(1, n[k] + agora[k] * dt / (k === 'vento' || k === 'po' ? T / 2 : T)); sujo = true; if (n[k] === 1) { salvar(); forma.ritmo = 4; Boosts.mostrar('a nave aprendeu · ' + NOMES[k]); } }
    if (sujo && (salvoT += dt) > 10) salvar();
    // forma. A água e o vácuo já têm a sua (heroi.js)
    const s = Math.min(1, dt * 1.6), baixo = m.solo ? 0 : 1; forma.varre += ((Math.max(.6 * agora.calor, .32 * agora.vento) * baixo) - forma.varre) * s; // no calor e no vendaval oferece menos asa
    forma.arco += (((agora.vento > .3 ? -.05 : 0) + (m.speed < 45 && ar && !agora.calor ? .035 : 0)) * baixo - forma.arco) * s; // devagar, arqueia para sustentar; na rajada, abaixa as pontas
    const o = Observador._.S, ve = !m.mar && (o.fase === 2 || o.fase === 3 || o.fase === 5); visto = ve ? visto + dt : 0;
    const c = m.alerta ? 'perigo' : visto > 0 && visto < 2.4 ? 'olhar' : agora.calor > .2 ? 'calor' : agora.frio ? 'frio' : ''; if (c) forma.luz.lerp(COR[c], Math.min(1, dt * (c === 'olhar' ? 9 : 4)));
    forma.k += ((c ? c === 'calor' ? lim(agora.calor * 1.4, .4, 1) : 1 : 0) - forma.k) * Math.min(1, dt * 4); forma.ritmo += ((m.alerta ? 2 : c === 'frio' ? .5 : 1) - forma.ritmo) * Math.min(1, dt);
  }
  return { n, agora, forma, atualizar, ganho: (k, v) => 1 + v * n[k] };
})();
