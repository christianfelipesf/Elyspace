'use strict';
/* ============================================================
   MÓDULO: Vigia — ninguém fica preso num gráfico que o aparelho não aguenta
   1) escolher um nível acima do que o aparelho parece aguentar pede confirmação;
   2) FPS muito baixo: alivia na hora, sem recarregar (resolução mínima, sem brilho, menos nuvens, reflexo parado);
   3) continuou travando: o jogo pausa e avisa; em 8 s troca sozinho para um nível mais leve (dá para manter);
   5) já no Desempenho e ainda muito lento: sugere, uma única vez, ligar a resolução dinâmica;
   4) travou antes de abrir (duas vezes seguidas) ou a placa caiu: volta num nível mais leve (ver também scene.js).
   Mede com o relógio de verdade: o dt do jogo é limitado a 50 ms e, a 2 FPS, faria 8 s virarem mais de um minuto.
   ============================================================ */
const Vigia = (() => {
  const NOME = { ultra: 'Ultra', medio: 'Médio', desempenho: 'Desempenho' }, JAN = 2500, RUIM = 18, PESSIMO = 6;
  const gl = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (_) {} return null; };
  const gs = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (_) {} return null; };
  let t0 = 0, n = 0, ini = 0, ruins = 0, boas = 0, voltou = false, alivio = false, aberto = false, bootOk = false, el = null, relogio = 0, cb = {};
  const zerar = () => { t0 = 0; n = 0; };
  document.addEventListener('visibilitychange', () => { zerar(); ruins = 0; });
  const abaixo = fps => { const N = Cena.NIVEIS, i = N.indexOf(Cena.nivel); return fps < PESSIMO ? N[0] : N[Math.max(0, i - 1)]; };
  // grava o nível novo e recarrega, guardando a partida
  function trocar(alvo, motivo) {
    if (Cena.modo !== 'auto') gl('elyGrafico', alvo); gl('elyAutoNivel', alvo); gl('elyBoot', null);
    Grafico.passe(); gs('elyAviso', motivo || ('gráfico em ' + NOME[alvo] + ' para o jogo não travar')); if (cb.salvar) { const v = cb.salvar(); if (v) gs('elyVolta', JSON.stringify(v)); }
    const u = new URL(location.href); u.searchParams.delete('q'); if (u.href !== location.href) location.replace(u.href); else location.reload();
  }
  function recarregar(aviso) { if (aviso) gs('elyAviso', aviso); Grafico.passe(); const v = cb.salvar && cb.salvar(); if (v) gs('elyVolta', JSON.stringify(v)); gl('elyBoot', null); const u = new URL(location.href); if (u.searchParams.has('q')) { u.searchParams.delete('q'); location.replace(u.href); } else location.reload(); }
  function fechar() { aberto = false; clearInterval(relogio); if (el) { el.remove(); el = null; } zerar(); if (cb.continuar) cb.continuar(); }
  function perguntar(fps) {
    const alvo = abaixo(fps); if (aberto || alvo === Cena.nivel) return;
    aberto = true; if (cb.pausar) cb.pausar(); Debug.ev('vigia: ' + fps.toFixed(1) + ' FPS em ' + Cena.nivel + ' → sugere ' + alvo);
    el = document.createElement('div'); el.id = 'vigia'; el.setAttribute('role', 'alertdialog');
    el.innerHTML = '<div class="vcx"><b>Este gráfico está pesado</b><p></p><button class="tbtn sim"></button><button class="tbtn nao"></button></div>';
    el.querySelector('p').textContent = 'O ' + NOME[Cena.nivel] + ' está rodando a ' + Math.max(1, Math.round(fps)) + ' FPS neste aparelho. Seus anéis e o tempo ficam guardados.';
    let s = 8; const sim = el.querySelector('.sim'), nao = el.querySelector('.nao'), txt = () => { sim.textContent = 'Mudar para ' + NOME[alvo] + ' (' + s + ')'; }; txt();
    for (const e of ['pointerdown', 'mousedown', 'touchstart', 'click']) el.addEventListener(e, x => x.stopPropagation());
    sim.onclick = () => trocar(alvo); nao.textContent = 'Manter ' + NOME[Cena.nivel]; nao.onclick = () => { gs('elyManter', Cena.nivel); fechar(); };
    relogio = setInterval(() => { if (document.hidden) return; if (--s <= 0) { clearInterval(relogio); trocar(alvo); } else txt(); }, 1000);
    try { document.exitPointerLock(); } catch (_) {}
    document.documentElement.appendChild(el); sim.focus(); // fora do body: a vinheta e a cena do portal escondem tudo que está nele
  }
  // já no nível mais leve e ainda muito lento: sugere a resolução dinâmica. Uma única vez por aparelho
  function sugerirRes(fps) {
    if (aberto || Cena.nivel !== Cena.NIVEIS[0] || !Cena.resFixa || !cb.resDinamica || gl('elyDicaRes')) return false;
    gl('elyDicaRes', '1'); aberto = true; if (cb.pausar) cb.pausar(); Debug.ev('vigia: ' + fps.toFixed(1) + ' FPS no Desempenho → sugere resolução dinâmica');
    el = document.createElement('div'); el.id = 'vigia'; el.setAttribute('role', 'alertdialog');
    el.innerHTML = '<div class="vcx"><b>O jogo está lento neste aparelho</b><p>Ligue a resolução dinâmica: o jogo baixa a nitidez sozinho quando pesar e fica mais fluido. Dá para mudar depois em Configurações.</p><button class="tbtn sim">Ligar resolução dinâmica</button><button class="tbtn nao">Agora não</button></div>';
    for (const e of ['pointerdown', 'mousedown', 'touchstart', 'click']) el.addEventListener(e, x => x.stopPropagation());
    const sim = el.querySelector('.sim'); sim.onclick = () => { fechar(); cb.resDinamica(); }; el.querySelector('.nao').onclick = fechar;
    try { document.exitPointerLock(); } catch (_) {}
    document.documentElement.appendChild(el); sim.focus(); return true;
  }
  // chamada a cada quadro desenhado, com o relógio do navegador (ms)
  function quadro(t, ativo) {
    if (!ini) ini = t; Grafico.quadro(t, !!(cb.jogando && cb.jogando()));
    if (!bootOk && t - ini > 3000) { bootOk = true; gl('elyBoot', null); } // abriu e desenhou por 3 s: o arranque deu certo
    if (Cena.modo === 'opcional') return; // gráficos avançados: o jogador escolheu, ninguém mexe
    if (!ativo || aberto || document.hidden || t - ini < 4000) { zerar(); return; } // os primeiros segundos compilam shaders: não contam
    if (!t0) { t0 = t; n = 0; return; } n++;
    const d = t - t0; if (d < JAN) return;
    const fps = n * 1000 / d; zerar();
    if (fps >= RUIM) { ruins = 0; boas = fps >= 45 ? boas + 1 : 0; // recuperou por 10 s: era lentidão passageira (carregamento, outro programa). Só uma vez, para não ficar indo e voltando
      if (alivio && boas >= 4 && !voltou) { voltou = true; alivio = false; if (cb.recuperar) cb.recuperar(); Debug.ev('vigia: recuperou (' + fps.toFixed(0) + ' FPS)'); } return; }
    boas = 0;
    ruins++; if (ruins >= 2 && sugerirRes(fps)) { ruins = 0; return; }
    if (!alivio) { if (ruins < 2 && fps >= PESSIMO) return; // uma janela ruim sozinha pode ser só um engasgo
      alivio = true; if (cb.aliviar) cb.aliviar(); Debug.ev('vigia: alívio (' + fps.toFixed(1) + ' FPS)'); ruins = fps < PESSIMO ? 1 : 0; return; } // dá tempo para o alívio fazer efeito
    if (ruins >= 2 && gs('elyManter') !== Cena.nivel) perguntar(fps);
  }
  Cena.ren.domElement.addEventListener('webglcontextlost', () => { if (Grafico.saindo) return; /* a página está saindo: não é travamento */ if (Grafico.emProva && !document.hidden) { Grafico.voltarAntes(); recarregar('o gráfico novo travou: voltou o anterior'); return; } if (!document.hidden && Cena.nivel !== Cena.NIVEIS[0]) trocar(abaixo(99), 'a placa de vídeo não aguentou: gráfico reduzido'); });
  let pend = '';
  return {
    quadro, get aberto() { return aberto; }, get alivio() { return alivio; },
    ligar(c) { cb = c; },
    // nível acima do que o aparelho parece aguentar: o 1º toque avisa, o 2º aplica
    confirmar(g) { const N = Cena.NIVEIS; if (g === 'auto' || N.indexOf(g) <= N.indexOf(Cena.capaz) || pend === g) { pend = ''; gs('elyManter', null); return ''; }
      pend = g; return 'Este aparelho pode travar no ' + NOME[g] + '. Toque de novo para usar assim mesmo; se pesar, o jogo volta para um mais leve.'; },
    // recarrega no meio da partida sem perder os anéis e o tempo (gráficos avançados)
    recarregar: () => recarregar(),
    aviso() { const a = gs('elyAviso') || Cena.avisoBoot; gs('elyAviso', null); return a; },
    volta() { let v = null; try { v = JSON.parse(gs('elyVolta')); } catch (_) {} gs('elyVolta', null); return v; },
  };
})();
