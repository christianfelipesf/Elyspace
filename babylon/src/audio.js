// Áudio procedural (Web Audio, sem arquivos): motor, vento, geiger, alarme, respiração, dobra, anéis, poderes, portais.
// No vácuo o som EXTERNO some (só ficam os sons da cabine: respiração, alarmes, geiger no painel).
export function criarAudio() {
  let ctx = null, mudo = false, mestre, motor, motorG, ventoG, warpG, geigerG, resp;
  const ruido = c => { const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = c.createBufferSource(); s.buffer = b; s.loop = true; return s; };
  function iniciar() {
    if (ctx) { ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ctx = new AC(); mestre = ctx.createGain(); mestre.gain.value = mudo ? 0 : .5; mestre.connect(ctx.destination);
    motor = ctx.createOscillator(); motor.type = 'sawtooth'; motor.frequency.value = 55; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 220; motorG = ctx.createGain(); motorG.gain.value = 0; motor.connect(lp); lp.connect(motorG); motorG.connect(mestre); motor.start();
    const vento = ruido(ctx), bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = .6; ventoG = ctx.createGain(); ventoG.gain.value = 0; vento.connect(bp); bp.connect(ventoG); ventoG.connect(mestre); vento.start();
    const w = ruido(ctx), wl = ctx.createBiquadFilter(); wl.type = 'lowpass'; wl.frequency.value = 500; warpG = ctx.createGain(); warpG.gain.value = 0; w.connect(wl); wl.connect(warpG); warpG.connect(mestre); w.start();
    resp = ruido(ctx); const rb = ctx.createBiquadFilter(); rb.type = 'bandpass'; rb.frequency.value = 600; rb.Q.value = .8; geigerG = ctx.createGain(); geigerG.gain.value = 0; resp.connect(rb); rb.connect(geigerG); geigerG.connect(mestre); resp.start();
  }
  const bip = (f, d, tipo, v, t0 = 0, f2) => { if (!ctx || mudo) return; const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + t0; o.type = tipo || 'sine'; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(v || .2, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g); g.connect(mestre); o.start(t); o.stop(t + d + .02); };
  let tGeiger = 0, tAlarme = 0, tResp = 0;
  return {
    iniciar, get mudo() { return mudo; },
    alternarMudo() { mudo = !mudo; if (mestre) mestre.gain.value = mudo ? 0 : .5; return mudo; },
    ev(n) {
      if (n === 'anel') { bip(880, .18, 'sine', .25); bip(1320, .22, 'sine', .2, .08); }
      else if (n === 'poder') [523, 659, 784, 1047].forEach((f, i) => bip(f, .25, 'triangle', .22, i * .07));
      else if (n === 'mundo') [392, 523, 659].forEach((f, i) => bip(f, .35, 'sine', .22, i * .12));
      else if (n === 'portal') bip(120, .9, 'sawtooth', .22, 0, 1200);
      else if (n === 'alerta') { bip(660, .12, 'square', .12); bip(660, .12, 'square', .12, .2); }
      else if (n === 'engolido') bip(300, 1.4, 'sawtooth', .3, 0, 30);
    },
    // vel: u/s · atm: densidade externa 0..1 · rad/turb: 0..1 · nivel: 0..2 · cabine: bool · dobra: 0..1 · relat: beta
    atualizar(dt, s) {
      if (!ctx) return; const t = ctx.currentTime, ext = .3 + .7 * s.atm, ext2 = s.cabine ? ext : 1;
      motorG.gain.setTargetAtTime(Math.min(.35, .04 + s.empuxo * .25) * (.35 + .65 * ext2), t, .1); motor.frequency.setTargetAtTime(48 + s.empuxo * 70 + s.vel * .02, t, .15);
      ventoG.gain.setTargetAtTime(Math.min(.3, s.atm * Math.min(1, s.vel / 500) * .5 + s.turb * .25), t, .2);
      warpG.gain.setTargetAtTime(s.dobra * .3, t, .3);
      geigerG.gain.setTargetAtTime(0, t, .05);
      tGeiger -= dt; if (s.rad > .05 && tGeiger <= 0) { tGeiger = .35 * (1.05 - s.rad) * (.3 + Math.random()); geigerG.gain.setValueAtTime(.4, t); geigerG.gain.setTargetAtTime(0, t + .01, .01); bip(2400 + Math.random() * 600, .02, 'square', .1); }
      tAlarme -= dt; if (s.nivel === 2 && tAlarme <= 0) { tAlarme = .7; bip(880, .25, 'square', .14, 0, 700); } else if (s.nivel === 1 && tAlarme <= 0) { tAlarme = 1.6; bip(660, .15, 'sine', .12); }
      tResp -= dt; if (s.cabine && tResp <= 0) { tResp = 3.4; bip(170, 1.1, 'sine', .035, 0, 130); }
    },
  };
}
