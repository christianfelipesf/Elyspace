'use strict';
/* ============================================================
   MÓDULO: Som — sons da interface (botões, menus, chaves, controles deslizantes e o manche)
   Tem o próprio contexto de áudio: o do jogo fica suspenso na pausa, e os menus precisam soar assim mesmo.
   Dorme sozinho 2 s depois do último som, para não gastar bateria. Volume: o geral do jogo.
   ============================================================ */
const Som = (() => {
  let ctx = null, sai = null, vol = 1, mudo = false, tD = 0, ult = -1e9, buf = null;
  const agora = () => performance.now();
  function pronto() {
    if (mudo || vol <= 0) return false;
    if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return false; try { ctx = new C({ latencyHint: 'interactive' }); } catch (_) { return false; }
      sai = ctx.createGain(); sai.connect(ctx.destination); buf = ctx.createBuffer(1, ctx.sampleRate * .12, ctx.sampleRate); const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    if (ctx.state === 'suspended') { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); }
    sai.gain.value = .8 * vol * vol; clearTimeout(tD); tD = setTimeout(() => { if (ctx.state === 'running') { const p = ctx.suspend(); if (p && p.catch) p.catch(() => {}); } }, 2000); return true;
  }
  // nota curta: frequência que desliza de a para b · estalo: ruído filtrado, a parte "mecânica" do botão
  function nota(q, a, b, d, g, tipo = 'sine') { const t = ctx.currentTime + .004 + q, o = ctx.createOscillator(), v = ctx.createGain(); o.type = tipo; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + d); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + .004); v.gain.exponentialRampToValueAtTime(.0004, t + d); o.connect(v); v.connect(sai); o.start(t); o.stop(t + d + .02); }
  function estalo(q, f, d, g) { const t = ctx.currentTime + .004 + q, s = ctx.createBufferSource(), k = ctx.createBiquadFilter(), v = ctx.createGain(); s.buffer = buf; k.type = 'bandpass'; k.frequency.value = f; k.Q.value = 1.4; v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.0004, t + d); s.connect(k); k.connect(v); v.connect(sai); s.start(t); s.stop(t + d + .02); }
  const S = {
    toque() { estalo(0, 2600, .03, .35); nota(0, 620, 540, .07, .2); },
    foco() { estalo(0, 3400, .018, .14); nota(0, 880, 860, .03, .05); },
    passo() { estalo(0, 3000, .016, .16); },
    abre() { estalo(0, 1800, .04, .25); nota(0, 330, 495, .12, .17); nota(.05, 495, 660, .14, .11); },
    volta() { estalo(0, 1800, .035, .22); nota(0, 520, 330, .13, .17); },
    liga() { estalo(0, 2800, .025, .3); nota(.015, 520, 780, .09, .17); },
    desliga() { estalo(0, 2200, .025, .3); nota(.015, 560, 370, .1, .17); },
    aviso() { nota(0, 440, 440, .07, .16, 'triangle'); nota(.1, 440, 440, .09, .16, 'triangle'); },
    sobe() { estalo(0, 1500, .05, .4); nota(0, 140, 420, .2, .32, 'triangle'); estalo(.1, 900, .07, .6); nota(.1, 95, 62, .12, .5); }, // o manche corre e trava em cima
    desce() { estalo(0, 1300, .045, .32); nota(0, 380, 130, .18, .26, 'triangle'); estalo(.1, 700, .07, .5); nota(.1, 80, 52, .12, .42); }
  };
  // dois pedidos quase juntos (o botão e o menu que ele abre) viram um som só; o manche sempre toca
  function toca(n) { const t = agora(), m = n === 'sobe' || n === 'desce'; if (!m && t - ult < 70 || document.hidden || !pronto()) return; ult = t; api.ultimo = n; api.n++; S[n](); }
  const fora = e => e.id === 'b' || e.closest('#conversa'); // o manche e o rádio têm som próprio
  addEventListener('click', e => { const b = e.target.closest && e.target.closest('button,a'); if (!b || b.disabled || fora(b)) return; toca(/^(tVolta|tGuiaVai)$/.test(b.id) ? 'volta' : 'toque'); }, true);
  addEventListener('change', e => { if (e.target.type === 'checkbox') toca(e.target.checked ? 'liga' : 'desliga'); });
  addEventListener('input', e => { if (e.target.type === 'range') toca('passo'); });
  let porTecla = 0; addEventListener('keydown', e => { if (/^(Tab|Arrow)/.test(e.key)) porTecla = agora(); }, true);
  addEventListener('focusin', e => { if (e.target.matches('button,a,input') && (agora() - porTecla < 120 || typeof Controle !== 'undefined' && Controle.ativo)) toca('foco'); });
  if (matchMedia('(hover:hover) and (pointer:fine)').matches) { let em = null; addEventListener('pointerover', e => { const b = e.target.closest && e.target.closest('button,a'); if (b === em) return; em = b; if (b && ctx && !b.disabled && !fora(b)) toca('foco'); }); } // mouse passando por cima, bem baixo
  const api = { toca, volume(v, m) { vol = v; mudo = !!m; }, ultimo: '', n: 0 };
  return api;
})();
