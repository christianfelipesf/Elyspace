'use strict';
/* ============================================================
   MÓDULO: Musica — trilha dramática e espacial, composta na hora (Web Audio, sem arquivos).
   Tudo em ré menor: cordas graves lentas, sinos com eco, tambor fundo. A cena muda o andamento, a harmonia e as camadas:
     altura (a Terra vista de cima: fá maior, abre devagar) · melancolia (um violoncelo só, lento) · guerra (batalha) · menu · espaco · mundo (rara, para deixar ouvir o lugar) · dobra · perigo · estranho (outro universo) · final
   Contexto próprio: toca no menu principal; na pausa ela some e para. Só existe depois do primeiro toque (regra do navegador).
   Celular: metade das vozes e eco simples no lugar da reverberação. Volume zero: nada é criado.
   ============================================================ */
const Musica = (() => {
  const leve = Cena.coarse || Cena.cru, HZ = m => 440 * Math.pow(2, (m - 69) / 12), rnd = (a, b) => a + Math.random() * (b - a), um = l => l[Math.random() * l.length | 0];
  const RE = [38, 57, 62, 65], SIB = [34, 58, 62, 65], FA = [41, 57, 60, 65], DO = [36, 55, 60, 64], SOL = [43, 58, 62, 67], LA = [33, 57, 61, 64], MIB = [39, 58, 63, 67], LAM = [33, 57, 60, 64];
  // bar: segundos por acorde · pad, sino, pulso, tambor: força de cada camada · brilho: abertura do filtro · falta: chance de o acorde não tocar
  const CENAS = {
    menu: { ac: [RE, SIB, SOL, LA], bar: 8, pad: 1, sino: .8, pulso: 0, tambor: .7, brilho: 1100, falta: 0 },
    espaco: { ac: [RE, SIB, FA, DO], bar: 11, pad: .8, sino: .55, pulso: 0, tambor: .22, brilho: 850, falta: .1 },
    mundo: { ac: [RE, FA, SIB, DO], bar: 13, pad: .42, sino: .3, pulso: 0, tambor: 0, brilho: 650, falta: .45 },
    dobra: { ac: [RE, RE, SIB, DO], bar: 4.8, pad: .75, sino: .25, pulso: 1, tambor: .9, brilho: 1700, falta: 0 },
    perigo: { ac: [RE, MIB], bar: 4, pad: .6, sino: 0, pulso: .8, tambor: 1, brilho: 800, falta: 0 },
    estranho: { ac: [[38, 56, 62, 68], [36, 58, 64, 66], [40, 56, 60, 66]], bar: 12, pad: .8, sino: .6, pulso: 0, tambor: .3, brilho: 1000, falta: .1, torto: 1 },
    melancolia: { ac: [RE, LAM, SIB, FA, SOL, RE, SIB, LA], bar: 9, pad: .62, sino: .22, pulso: 0, tambor: 0, brilho: 720, falta: 0, voz: [[[69, 0, 3], [65, 3, 1], [64, 4, 4]], [[64, 1, 2], [60, 3, 1], [57, 4, 4]], [[62, 0, 3], [65, 3, 1], [70, 4, 4]], [[69, 0, 4], [67, 4, 2], [65, 6, 2]], [[67, 0, 3], [70, 3, 1], [69, 4, 4]], [[65, 1, 3], [62, 4, 4]], [[62, 0, 2], [63, 2, 2], [62, 4, 4]], [[61, 1, 3], [57, 4, 4]]] },
    guerra: { ac: [RE, SIB, SOL, LA, RE, DO, SIB, LA], bar: 4.4, pad: .85, sino: 0, pulso: 1, tambor: 1.1, brilho: 1800, falta: 0, voz: [[[62, 0, 3], [65, 3, 1], [69, 4, 4]], [[70, 0, 4], [69, 4, 2], [65, 6, 2]], [[67, 0, 3], [70, 3, 1], [74, 4, 4]], [[73, 0, 6], [69, 6, 2]]] },
    altura: { ac: [FA, DO, RE, SIB, FA, LAM, SIB, DO], bar: 7, pad: 1.05, sino: .7, pulso: 0, tambor: 0, brilho: 1900, falta: 0, cresce: 1, voz: [[[69, 0, 4], [72, 4, 4]], [[76, 0, 3], [74, 3, 1], [72, 4, 4]], [[74, 0, 4], [77, 4, 4]], [[81, 0, 5], [79, 5, 1], [77, 6, 2]], [[81, 0, 4], [84, 4, 4]], [[79, 0, 3], [76, 3, 5]], [[77, 0, 4], [74, 4, 4]], [[76, 0, 4], [72, 4, 4]]] },
    final: { ac: [SIB, DO, RE, RE, SIB, FA, SOL, LA], bar: 6, pad: 1.1, sino: 1, pulso: .35, tambor: .9, brilho: 1900, falta: 0 },
  };
  const TEMA = [[74, 0, 2], [77, 2, 1], [76, 3, 1], [74, 4, 2], [69, 6, 2]], TEMA2 = [[70, 0, 2], [72, 2, 1], [74, 3, 1], [69, 4, 4]]; // a melodia do jogo: nota, início e duração em oitavos do compasso
  let ctx = null, g = null, vol = .55, geral = 1, mudo = false, baixo = 1, parada = false, tPara = 0, cena = 'menu', i = 0, prox = 0, timer = 0;
  function grafo(c) {
    const out = c.createGain(), bus = c.createGain(), eco = c.createGain(), cmp = c.createDynamicsCompressor(); cmp.threshold.value = -14; cmp.ratio.value = 5; cmp.attack.value = .01; cmp.release.value = .4; bus.connect(cmp); cmp.connect(out); out.connect(c.destination);
    if (leve) for (const [d, f] of [[.41, .5], [.67, .42]]) { const a = c.createDelay(1), r = c.createGain(), l = c.createBiquadFilter(); a.delayTime.value = d; r.gain.value = f; l.type = 'lowpass'; l.frequency.value = 2200; eco.connect(a); a.connect(l); l.connect(r); r.connect(a); l.connect(bus); }
    else { const s = 4.5, n = c.sampleRate * s | 0, b = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); let y = 0; for (let j = 0; j < n; j++) { const x = j / n; y += ((Math.random() * 2 - 1) - y) * (.5 - .42 * x); d[j] = y * Math.pow(1 - x, 2.6); } } const v = c.createConvolver(), r = c.createGain(); v.buffer = b; r.gain.value = 1.5; eco.connect(v); v.connect(r); r.connect(bus); }
    const nb = c.createBuffer(1, c.sampleRate, c.sampleRate), nd = nb.getChannelData(0); for (let j = 0; j < nd.length; j++) nd[j] = Math.random() * 2 - 1;
    return { c, out, bus, eco, nb };
  }
  const osc = (G, tipo, f, t, fim, alvo, det = 0) => { const o = G.c.createOscillator(); o.type = tipo; o.frequency.value = f; o.detune.value = det; o.connect(alvo); o.start(t); o.stop(fim); return o; };
  function pad(G, ac, t, d, C) { // cordas: sobem devagar e se cruzam com o acorde seguinte
    const e = G.c.createGain(), lp = G.c.createBiquadFilter(), fim = t + d * 1.35, k = .085 * C.pad; lp.type = 'lowpass'; lp.Q.value = .8;
    lp.frequency.setValueAtTime(C.brilho * .35, t); lp.frequency.linearRampToValueAtTime(C.brilho, t + d * .6); lp.frequency.linearRampToValueAtTime(C.brilho * .3, fim);
    e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(k, t + d * .4); e.gain.setValueAtTime(k, t + d * .85); e.gain.linearRampToValueAtTime(0, fim); lp.connect(e); e.connect(G.bus); e.connect(G.eco);
    ac.forEach((m, n) => { for (const s of leve || !n ? [0] : [-7, 7]) { const o = osc(G, 'sawtooth', HZ(m), t, fim, lp, s + rnd(-2, 2)); if (C.torto) o.detune.linearRampToValueAtTime(rnd(-45, 45), fim); } });
    const b = G.c.createGain(), kb = .17 * C.pad; b.gain.setValueAtTime(0, t); b.gain.linearRampToValueAtTime(kb, t + d * .25); b.gain.linearRampToValueAtTime(0, t + d * 1.15); b.connect(G.bus); osc(G, 'sine', HZ(ac[0]), t, fim, b); // o grave que se sente mais do que se ouve
  }
  function voz(G, m, t, d, k) { // violoncelo: entra macio, treme de leve e se apaga no eco
    const e = G.c.createGain(), l = G.c.createBiquadFilter(), v = G.c.createOscillator(), va = G.c.createGain(), fim = t + d + .5; l.type = 'lowpass'; l.Q.value = 1.4; l.frequency.setValueAtTime(380, t); l.frequency.linearRampToValueAtTime(1150, t + d * .45); l.frequency.linearRampToValueAtTime(420, fim);
    e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(.1 * k, t + Math.min(.5, d * .3)); e.gain.setValueAtTime(.09 * k, t + d * .75); e.gain.linearRampToValueAtTime(0, fim); l.connect(e); e.connect(G.bus); e.connect(G.eco);
    v.frequency.value = 5.1; va.gain.setValueAtTime(0, t); va.gain.linearRampToValueAtTime(9, t + d * .6); v.connect(va); v.start(t); v.stop(fim); for (const s of leve ? [0] : [-5, 5]) va.connect(osc(G, 'sawtooth', HZ(m - 12), t, fim, l, s).detune); }
  function sino(G, m, t, k, d = 4) { const e = G.c.createGain(); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(.1 * k, t + .012); e.gain.exponentialRampToValueAtTime(.0004, t + d); e.connect(G.bus); e.connect(G.eco); osc(G, 'sine', HZ(m), t, t + d, e);
    const h = G.c.createGain(); h.gain.setValueAtTime(.35, t); h.gain.exponentialRampToValueAtTime(.001, t + d * .35); h.connect(e); osc(G, 'sine', HZ(m) * 2.76, t, t + d * .4, h); }
  function tambor(G, t, k) { const e = G.c.createGain(); e.gain.setValueAtTime(.55 * k, t); e.gain.exponentialRampToValueAtTime(.001, t + 1.8); e.connect(G.bus); const o = osc(G, 'sine', 84, t, t + 1.9, e); o.frequency.exponentialRampToValueAtTime(34, t + .4);
    const n = G.c.createBufferSource(), l = G.c.createBiquadFilter(), a = G.c.createGain(); n.buffer = G.nb; l.type = 'lowpass'; l.frequency.value = 260; a.gain.setValueAtTime(.4 * k, t); a.gain.exponentialRampToValueAtTime(.001, t + .5); n.connect(l); l.connect(a); a.connect(G.bus); a.connect(G.eco); n.start(t); n.stop(t + .6); }
  function pulso(G, m, t, d, k) { for (let n = 0; n < 8; n++) { const x = t + n * d / 8, e = G.c.createGain(), l = G.c.createBiquadFilter(); l.type = 'lowpass'; l.frequency.setValueAtTime(700, x); l.frequency.exponentialRampToValueAtTime(140, x + d / 9); e.gain.setValueAtTime(0, x); e.gain.linearRampToValueAtTime((n % 4 ? .07 : .12) * k, x + .015); e.gain.exponentialRampToValueAtTime(.0005, x + d / 8.5); l.connect(e); e.connect(G.bus); osc(G, 'sawtooth', HZ(m + (n % 4 === 3 ? 12 : 0)), x, x + d / 8, l); } }
  function compasso(G, nome, n, t) {
    let C = CENAS[nome]; if (C.cresce) { const k = Math.min(1, .45 + n * .18); C = { ...C, pad: C.pad * k, brilho: C.brilho * (.35 + .65 * k), sino: n ? C.sino : 0, tambor: n === 3 ? .8 : 0 }; } // nasce quase só, abre a cada acorde; um único tambor, no auge
    const ac = C.ac[n % C.ac.length], d = C.bar; if (n % C.ac.length && Math.random() < C.falta) return d; // o primeiro acorde nunca falta
    pad(G, ac, t, d, C); if (C.tambor && (n % 2 === 0 || d < 7)) { tambor(G, t, C.tambor); if (d < 7) tambor(G, t + d * .75, C.tambor * .45); } if (C.pulso) pulso(G, ac[0] < 36 ? ac[0] + 12 : ac[0], t, d, C.pulso);
    if (C.voz) for (const [m, a, l] of C.voz[n % C.voz.length]) voz(G, m, t + a * d / 8, l * d / 8, nome === 'guerra' ? 1.1 : 1);
    if (C.sino) { if ((nome === 'menu' || nome === 'final') && n % 4 < 2) for (const [m, a, l] of n % 4 ? TEMA2 : TEMA) sino(G, m, t + a * d / 8, C.sino, 1.5 + l * d / 8); else for (let q = Math.random() < C.sino ? 2 : 1; q--;) sino(G, um(ac.slice(1)) + um([12, 12, 24]), t + rnd(.1, .8) * d, C.sino * rnd(.5, 1), 5); }
    return d;
  }
  const passo = () => { if (!ctx || ctx.state !== 'running') return; const t = ctx.currentTime; if (prox < t) prox = t + .1; while (prox < t + 1.2) prox += compasso(g, cena, i++, prox); };
  const nivel = () => mudo || parada ? 0 : vol * vol * geral * geral * baixo * 1.5, ajustar = () => { if (ctx) g.out.gain.setTargetAtTime(nivel(), ctx.currentTime, .5); dormir(); };
  function dormir() { if (ctx) try { const p = document.hidden || (parada && !tPara) || mudo || !vol || !geral ? ctx.suspend() : ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch (_) {} } // sem som, sem custo
  function acordar() { if (!ctx) { if (mudo || !vol || !geral) return; try { ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'playback' }); g = grafo(ctx); g.out.gain.value = 0; } catch (_) { ctx = null; return; } timer = setInterval(passo, 400); } if (ctx.state !== 'running' || !g.out.gain.value) ajustar(); }
  for (const e of ['pointerup', 'touchend', 'keydown']) addEventListener(e, acordar, { passive: true });
  document.addEventListener('visibilitychange', dormir);
  return {
    // a troca espera o acorde atual terminar; só o perigo, a dobra e o final entram logo
    cena(n) { if (n === cena || !CENAS[n]) return; cena = n; i = 0; if (ctx && (n === 'perigo' || n === 'guerra' || n === 'dobra' || n === 'final' || n === 'altura')) prox = Math.min(prox, ctx.currentTime + .3); },
    volume(m, g2, sem) { vol = m; geral = g2; mudo = sem; if (!ctx && navigator.userActivation && navigator.userActivation.hasBeenActive) acordar(); ajustar(); },
    // menu de pausa: some em meio segundo e o áudio dorme; ao voltar, continua de onde estava
    pausar(v) { if (v === parada) return; parada = v; clearTimeout(tPara); tPara = v ? setTimeout(() => { tPara = 0; dormir(); }, 900) : 0; if (ctx) g.out.gain.setTargetAtTime(nivel(), ctx.currentTime, v ? .15 : .5); dormir(); },
    abaixar(k) { if (k !== baixo) { baixo = k; ajustar(); } }, // rádio tocando
    get atual() { return cena; }, get tocando() { return !!ctx && ctx.state === 'running'; },
    async _render(nome, s) { const c = new OfflineAudioContext(2, 44100 * s, 44100), G = grafo(c); G.out.gain.value = vol * vol * 1.5; for (let t = .05, n = 0; t < s; n++) t += compasso(G, nome, n, t); return c.startRendering(); } };
})();
