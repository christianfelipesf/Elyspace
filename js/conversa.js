'use strict';
/* ============================================================
   MÓDULO: Conversa — quem passa a missão fala pelo rádio com o jogo rolando: nada para, a nave continua nas mãos do jogador.
   Fases: chamada (bipes, enquanto a nave de quem fala chega) → falas, uma por vez, com voz de rádio → a ordem, que fica até ser aceita.
   Toque no painel, Enter ou A no controle passam para a próxima fala. Decolar também vale: a conversa segue e se fecha sozinha no fim.
   O texto só troca de fala em fala; as barras da voz são animação de CSS.
   ============================================================ */
const Conversa = (() => {
  const $ = id => document.getElementById(id), el = $('conversa'), bt = $('tMisVai');
  let fase = '', L = [], i = 0, t = 0, dur = 0, bip = 0, voz = null, parada = false, dono = null;
  const VOZ = { humano: 1, disco: .62, foice: 1.5, agulha: 1.9 };
  const classe = () => { el.className = 'f-' + fase + (fase === 'fala' && i === L.length - 1 ? ' ordem' : ''); };
  function cabeca(m) { if (dono === m) return; dono = m; const de = m.de; $('cvNome').textContent = de ? de.nome : 'Base'; $('tMisR').hidden = !de; if (de) Povo.retrato($('tMisR'), de); voz = de ? { k: (VOZ[de.povo] || 1) * (de.forma === 'cargueiro' || de.leve ? 1.35 : 1), alien: de.povo !== 'humano' } : { k: 1, alien: false }; }
  function chamar(m) { if (fase) return; fase = 'chama'; t = bip = 0; cabeca(m); $('cvN').textContent = ''; $('cvTxt').textContent = 'Chamada de rádio'; bt.hidden = true; classe(); el.hidden = false; }
  function mostrar() { const fim = i === L.length - 1; $('cvTxt').textContent = L[i]; dur = 1.6 + L[i].length * .055; t = 0; bt.hidden = !fim; classe(); el.classList.remove('nova'); void el.offsetWidth; el.classList.add('nova'); AudioFX.comunica('fala', voz.k, dur - 1.3, voz.alien); }
  function comecar(m) { cabeca(m); fase = 'fala'; L = [m.noticia, m.nota, m.ordem].filter(Boolean); i = 0; $('cvN').textContent = m.num + '/' + Missoes.N + ' · ' + m.nome; el.hidden = false; AudioFX.comunica('abre'); mostrar(); }
  function parar() { if (!fase) return; fase = ''; dono = null; el.hidden = true; }
  function avancar() { if (fase !== 'fala' || t < .25) return; if (i < L.length - 1) { i++; mostrar(); } else { AudioFX.comunica('fecha'); parar(); } }
  function quadro(s, dt) {
    if (!fase || !(dt > 0)) return; parada = s.parada; t += dt;
    if (fase === 'chama') { if (!Visita.vis) { parar(); return; } if ((bip -= dt) < 0) { bip = 2.4; AudioFX.comunica('chama'); } return; }
    if (i < L.length - 1 ? t > dur : t > dur + 5 && !s.parada) avancar(); // em voo ninguém precisa largar os comandos para aceitar
  }
  el.addEventListener('click', e => { e.stopPropagation(); avancar(); }); for (const n of ['mousedown', 'touchstart', 'pointerdown']) el.addEventListener(n, e => e.stopPropagation(), { passive: true });
  addEventListener('keydown', e => { if (fase === 'fala' && !e.repeat && (e.code === 'Enter' || e.code === 'NumpadEnter') && !document.body.classList.contains('pausado')) { e.preventDefault(); avancar(); } });
  return { chamar, comecar, avancar, quadro, parar, get on() { return fase === 'fala'; }, get fase() { return fase; }, get parada() { return parada; } };
})();
