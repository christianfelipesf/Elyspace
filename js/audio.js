'use strict';
/* Áudio — tudo sintetizado: motor, vento, carga/entrada/saída da dobra, anéis em escala pentatônica
   que sobe a cada combo (viciante), fanfarra de nível, alerta de tempo e falha. */
const AudioFX = (() => {
  let ctx = null, mudo = false, mg, motorG, motorF, ventoG, cargaG, cargaO, cargaF;
  const PEN = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
  function pronta() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        mg = ctx.createGain(); mg.gain.value = mudo ? 0 : .8; mg.connect(ctx.destination); iniciar();
      } catch (_) { ctx = null; }
    }
    return ctx;
  }
  function iniciar() {
    const n = ctx.sampleRate * 2, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const fonte = () => { const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.start(); return s; };
    const f1 = ctx.createBiquadFilter(); f1.type = 'lowpass'; f1.frequency.value = 380; motorF = f1;
    motorG = ctx.createGain(); motorG.gain.value = 0; fonte().connect(f1); f1.connect(motorG); motorG.connect(mg);
    const f2 = ctx.createBiquadFilter(); f2.type = 'highpass'; f2.frequency.value = 900;
    ventoG = ctx.createGain(); ventoG.gain.value = 0; fonte().connect(f2); f2.connect(ventoG); ventoG.connect(mg);
    cargaO = ctx.createOscillator(); cargaO.type = 'sawtooth'; cargaO.frequency.value = 80;
    cargaF = ctx.createBiquadFilter(); cargaF.type = 'lowpass'; cargaF.frequency.value = 300;
    cargaG = ctx.createGain(); cargaG.gain.value = 0; cargaO.connect(cargaF); cargaF.connect(cargaG); cargaG.connect(mg); cargaO.start();
  }
  function tom(f0, f1, dur, tipo, vol, quando = 0) {
    if (!pronta()) return;
    const t = ctx.currentTime + quando, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = tipo; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(mg); o.start(t); o.stop(t + dur + .02);
  }
  function trovão() {
    if (!pronta()) return;
    const n = ctx.sampleRate * 2, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'lowpass'; f.frequency.value = 200; g.gain.value = 1.2;
    s.buffer = b; s.connect(f); f.connect(g); g.connect(mg); s.start();
  }
  return {
    destravar() { pronta(); },
    mutar(v) { mudo = !!v; if (mg) mg.gain.setTargetAtTime(mudo ? 0 : .8, ctx.currentTime, .03); },
    get mudo() { return mudo; },
    // contínuos (chamados todo quadro)
    motor(on, vel) { if (!ctx) return; const t = ctx.currentTime; motorG.gain.setTargetAtTime(on ? .17 : 0, t, .08); motorF.frequency.setTargetAtTime(300 + vel * 3, t, .1); },
    vento(vel, rho) { if (!ctx) return; ventoG.gain.setTargetAtTime(Math.min(.12, vel / 160 * Math.min(1, rho) * .12), ctx.currentTime, .15); },
    carga(f) { // f<0: desligado; 0..1: sobe de tom até a dobra
      if (!ctx) return; const t = ctx.currentTime;
      cargaG.gain.setTargetAtTime(f < 0 ? 0 : .1, t, .05);
      if (f >= 0) { cargaO.frequency.setTargetAtTime(80 + f * 600, t, .05); cargaF.frequency.setTargetAtTime(300 + f * 3000, t, .05); }
    },
    // eventos
    anel(combo = 1) { // cada anel seguido sobe a escala; combo alto ganha brilho extra
      const f = 523 * Math.pow(2, PEN[Math.min(Math.max(combo, 1) - 1, PEN.length - 1)] / 12);
      tom(f, f * 1.01, .24, 'sine', .22); tom(f * 2, f * 2, .16, 'triangle', .08, .02);
      if (combo >= 5) tom(f * 3, f * 3.02, .3, 'sine', .06, .05);
    },
    boost() { [392, 523, 659, 784].forEach((f, i) => tom(f, f, .12, 'square', .1, i * .07)); tom(784, 1568, .3, 'square', .1, .3); },
    nivel() { [523, 659, 784, 1046].forEach((f, i) => tom(f, f, .18, 'triangle', .18, i * .09)); },
    warpIn() { tom(120, 1600, .7, 'sawtooth', .1); tom(60, 400, .7, 'sine', .2); },
    warpOut() { tom(1600, 90, .6, 'sawtooth', .09); tom(400, 50, .6, 'sine', .18); },
    tick() { tom(1000, 1000, .05, 'square', .07); },
    bate() { tom(160, 40, .22, 'square', .2); },
    falha() { tom(440, 110, .8, 'sawtooth', .16); tom(330, 70, .9, 'sawtooth', .1, .15); },
    trovão,
  };
})();
