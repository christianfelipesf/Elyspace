'use strict';
/* ============================================================
   MÓDULO: Conversa — quem passa a missão fala pelo rádio com o mundo rolando atrás. A nave do jogador fica presa (Missoes.fx.presa) até a missão ser aceita.
   Fases: chamada (faixa pequena e bipes, enquanto a nave de quem fala chega; tocar nela pula a espera) → painel grande: as falas aparecem uma a uma
   e ficam, com o mapa e o botão. Tocar no painel adianta a próxima fala; o botão, Enter ou A no controle aceitam; "Agora não" volta ao voo livre. Só muda o HTML quando muda a fala.
   ============================================================ */
const Conversa = (() => {
  const $ = id => document.getElementById(id), el = $('conversa'), bt = $('tMisVai');
  let fase = '', L = [], i = 0, t = 0, dur = 0, bip = 0, voz = null, dono = null, pulou = false, HUM = [];
  const VOZ = { humano: 1, disco: .62, foice: 1.5, agulha: 1.9 };
  let rosto = ''; const cara = (de, e) => { const k = de.nome + e; if (k !== rosto) { rosto = k; Povo.retrato($('tMisR'), de, e); } }; // só redesenha quando a expressão muda
  function cabeca(m) { if (dono === m) return; dono = m; const de = m.de; $('cvNome').textContent = de ? de.nome : 'Base'; $('tMisR').hidden = !de; if (de) cara(de, 'neutro'); voz = de ? { k: (VOZ[de.povo] || 1) * (de.forma === 'cargueiro' || de.leve ? 1.35 : 1), alien: de.povo !== 'humano' } : { k: 1, alien: false }; }
  function chamar(m) { if (fase) return; fase = 'chama'; t = bip = 0; pulou = false; cabeca(m); $('tMisT').textContent = ''; $('tMisN').textContent = 'Chamada de rádio'; el.className = 'f-chama'; el.hidden = false; }
  function mostrar() { if (dono && dono.de) cara(dono.de, (dono.hum || [])[HUM[i]] || 'neutro'); const p = $('cvL').children[i], n = L[i].length; p.classList.add('on'); dur = 1.6 + n * .055; t = 0; el.classList.toggle('fim', i === L.length - 1); AudioFX.comunica('fala', voz.k, dur - 1.3, voz.alien); }
  function comecar(m) {
    cabeca(m); fase = 'fala'; i = 0; L = [m.ordem, m.nota, m.noticia].filter(Boolean); HUM = [m.ordem, m.nota, m.noticia].map((x, k) => x ? k : -1).filter(k => k >= 0); $('tMisT').textContent = m.nome; $('tMisN').textContent = 'Missão ' + m.num + '/' + Missoes.N;
    $('cvL').replaceChildren(...L.map((x, k) => { const p = document.createElement('p'); p.textContent = x; if (!k) p.className = 'o'; else if (x === m.noticia) p.className = 'j'; return p; })); // todas já no lugar, apagadas: o painel não pula
    { const k = bt.querySelector('kbd'), t = Controle.meio === 'pad' ? Controle.ps ? '✕' : 'A' : 'Enter'; if (k && k.textContent !== t) k.textContent = t; }
    el.className = 'f-fala'; el.hidden = false; el.scrollTop = 0; Missoes.mapa($('tMapa')); AudioFX.comunica('abre'); mostrar();
  }
  function parar() { if (!fase) return; fase = ''; dono = null; el.hidden = true; }
  function avancar() { if (fase === 'chama') pulou = true; else if (fase === 'fala' && t > .25 && i < L.length - 1) { i++; mostrar(); } }
  function aceitar() { if (fase !== 'fala' || !i && t < .4) return; AudioFX.comunica('fecha'); parar(); Missoes.aceitar(); }
  function recusar() { if (fase !== 'fala') return; AudioFX.comunica('fecha'); parar(); Missoes.recusar(); }
  function quadro(dt) {
    if (!fase || !(dt > 0)) return; t += dt;
    if (fase === 'chama') { if (!Visita.vis) { parar(); return; } if ((bip -= dt) < 0) { bip = 2.4; AudioFX.comunica('chama'); } return; }
    if (t > dur) avancar();
  }
  el.addEventListener('click', e => { e.stopPropagation(); if (e.target.closest('#tMisVai')) aceitar(); else if (e.target.closest('#tMisNao')) recusar(); else avancar(); }); for (const n of ['mousedown', 'touchstart', 'pointerdown']) el.addEventListener(n, e => e.stopPropagation(), { passive: true });
  addEventListener('keydown', e => { if (fase && !e.repeat && (e.code === 'Enter' || e.code === 'NumpadEnter') && !document.body.classList.contains('pausado')) { e.preventDefault(); fase === 'fala' ? aceitar() : avancar(); } });
  return { chamar, comecar, avancar, aceitar, recusar, quadro, parar, get on() { return fase === 'fala'; }, get fase() { return fase; }, get pulou() { return fase === 'chama' && pulou; } };
})();
