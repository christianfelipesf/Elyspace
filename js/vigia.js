'use strict';
/* ============================================================
   MÓDULO: Vigia — ninguém fica preso num gráfico que o aparelho não aguenta
   1) trocar de nível pede confirmação num aviso na tela (e diz se o aparelho pode travar);
   2) travando: o jogo pausa e recomenda ligar a resolução dinâmica, baixar o gráfico ou manter. Só abaixo de 6 FPS troca sozinho, em 12 s;
   3) escolheu manter (vale até fechar a aba) e está muito lento: alivia sem recarregar (resolução mínima, sem brilho, menos nuvens, reflexo parado);
   4) travou antes de abrir (duas vezes seguidas) ou a placa caiu: volta num nível mais leve (ver também scene.js).
   Mede com o relógio de verdade: o dt do jogo é limitado a 50 ms e, a 2 FPS, faria 8 s virarem mais de um minuto.
   ============================================================ */
const Vigia = (() => {
  const NOME = { ultra: 'Ultra', medio: 'Médio', desempenho: 'Desempenho' }, JAN = 2500, LENTO = 25, RUIM = 18, PESSIMO = 6;
  const gl = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (_) {} return null; };
  const gs = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (_) {} return null; };
  let t0 = 0, n = 0, ini = 0, ruins = 0, boas = 0, voltou = false, alivio = false, aberto = false, bootOk = false, el = null, relogio = 0, espera = 0, calado = false, cb = {};
  const zerar = () => { t0 = 0; n = 0; };
  document.addEventListener('visibilitychange', () => { zerar(); ruins = 0; });
  const abaixo = fps => { const N = Cena.NIVEIS, i = N.indexOf(Cena.nivel); return fps < PESSIMO ? N[0] : N[Math.max(0, i - 1)]; };
  // grava o nível novo e recarrega, guardando a partida
  function trocar(alvo, motivo) {
    if (Cena.modo !== 'auto') gl('elyGrafico', alvo); gl('elyAutoNivel', alvo); gl('elyBoot', null);
    Grafico.passe(); gs('elyAviso', motivo || ('gráfico em ' + NOME[alvo] + ' para o jogo não travar')); if (cb.salvar) { const v = cb.salvar(); if (v) gs('elyVolta', JSON.stringify(v)); }
    const u = new URL(location.href); u.searchParams.delete('q'); if (u.href !== location.href) location.replace(u.href); else location.reload();
  }
  function recarregar(aviso) { if (aviso) gs('elyAviso', aviso); Grafico.passe(); const v = cb.salvar && cb.salvar(); if (v) gs('elyVolta', JSON.stringify(v)); gl('elyBoot', null); gl('elyGpuBoot', null); const u = new URL(location.href); if (u.searchParams.has('q')) { u.searchParams.delete('q'); location.replace(u.href); } else location.reload(); }
  function fechar() { aberto = false; clearInterval(relogio); if (el) { el.remove(); el = null; } zerar(); ruins = 0; if (!calado && cb.continuar) cb.continuar(); }
  // AVISO NA TELA: título, texto e botões [rótulo, ação, principal?]. O último botão é sempre o "deixa como está" (Esc)
  function caixa(titulo, texto, botoes, noMenu) {
    aberto = true; calado = !!noMenu; if (!calado && cb.pausar) cb.pausar(); const foco = document.activeElement;
    el = document.createElement('div'); el.id = 'vigia'; el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-modal', 'true');
    const cx = document.createElement('div'), b = document.createElement('b'), p = document.createElement('p'); cx.className = 'vcx'; b.textContent = titulo; p.textContent = texto; cx.append(b, p); el.append(cx); Telas.guarda();
    const l = botoes.map(([rot, fn, sim]) => { const x = document.createElement('button'); x.className = 'tbtn ' + (sim ? 'sim' : 'nao'); x.textContent = rot; x.onclick = () => { fechar(); if (foco && foco.focus) try { foco.focus(); } catch (_) {} fn && fn(); }; cx.append(x); return x; });
    for (const e of ['pointerdown', 'mousedown', 'touchstart', 'click']) el.addEventListener(e, x => x.stopPropagation());
    el.addEventListener('keydown', x => { x.stopPropagation(); if (x.key === 'Escape') { x.preventDefault(); l[l.length - 1].click(); } else if (/^(Arrow(Up|Down)|Tab)$/.test(x.key)) { x.preventDefault(); l[(l.indexOf(document.activeElement) + (x.key === 'ArrowUp' || x.shiftKey ? l.length - 1 : 1)) % l.length].focus(); } });
    try { document.exitPointerLock(); } catch (_) {}
    document.documentElement.appendChild(el); l[0].focus(); return l; // fora do body: a vinheta e a cena do portal escondem tudo que está nele
  }
  // está travando: recomenda a resolução dinâmica, um gráfico mais leve ou manter. Vale em qualquer aparelho e nível. false: não há o que oferecer
  function perguntar(fps) {
    if (aberto || gs('elyManter') === Cena.nivel) return false; const alvo = abaixo(fps), din = Cena.modo !== 'opcional' && !!Cena.resFixa && !!cb.resDinamica, baixa = alvo !== Cena.nivel; if (!din && !baixa) return false;
    Debug.ev('vigia: ' + fps.toFixed(1) + ' FPS em ' + Cena.nivel + ' → oferece' + (din ? ' resolução dinâmica' : '') + (baixa ? ' ' + alvo : ''));
    const B = []; if (din) B.push(['Ligar resolução dinâmica', () => { espera = performance.now() + 15000; cb.resDinamica(); }, true]); if (baixa) B.push(['Mudar para ' + NOME[alvo], () => trocar(alvo), !din]); B.push(['Manter como está', () => gs('elyManter', Cena.nivel)]);
    const l = caixa('O jogo está lento neste aparelho', 'O ' + NOME[Cena.nivel] + ' está rodando a ' + Math.max(1, Math.round(fps)) + ' FPS neste aparelho. Seus anéis e o tempo ficam guardados.' + (din ? ' A resolução dinâmica baixa a nitidez sozinha quando pesar.' : ''), B);
    if (fps < PESSIMO && baixa) { let s = 12; const b = l[din ? 1 : 0], txt = () => { b.textContent = 'Mudar para ' + NOME[alvo] + ' (' + s + ')'; }; txt(); relogio = setInterval(() => { if (document.hidden) return; if (--s <= 0) { clearInterval(relogio); trocar(alvo); } else txt(); }, 1000); } // quase parado: pode ser que nem dê para tocar no botão
    return true;
  }
  // chamada a cada quadro desenhado, com o relógio do navegador (ms)
  function quadro(t, ativo) {
    if (!ini) ini = t; Grafico.quadro(t, !!(cb.jogando && cb.jogando()));
    if (!bootOk && t - ini > 3000) { bootOk = true; gl('elyBoot', null); gl('elyGpuBoot', null); } // abriu e desenhou por 3 s: o arranque deu certo
    if (Grafico.emProva) { zerar(); return; }
    if (!ativo || aberto || document.hidden || t - ini < 4000 || t < espera) { zerar(); return; } // os primeiros segundos compilam shaders: não contam
    if (!t0) { t0 = t; n = 0; return; } n++;
    const d = t - t0; if (d < JAN) return;
    const fps = n * 1000 / d; zerar();
    const lento = Math.min(LENTO, (Cena.op.fps || 99) * .75); // quem limitou o FPS de propósito não está travando
    if (fps >= lento) { ruins = 0; boas = fps >= 45 ? boas + 1 : 0; // recuperou por 10 s: era lentidão passageira (carregamento, outro programa). Só uma vez, para não ficar indo e voltando
      if (alivio && boas >= 4 && !voltou) { voltou = true; alivio = false; if (cb.recuperar) cb.recuperar(); Debug.ev('vigia: recuperou (' + fps.toFixed(0) + ' FPS)'); } return; }
    boas = 0; ruins++;
    if (ruins >= (fps < RUIM ? 2 : 3) && perguntar(fps)) { ruins = 0; return; } // 5 s travando, ou 7,5 s só lento: pergunta. Uma janela ruim sozinha pode ser um engasgo
    if (Cena.modo === 'opcional' || alivio || fps >= RUIM || ruins < 2 && fps >= PESSIMO) return; // gráficos avançados: o jogador escolheu, ninguém mexe
    alivio = true; if (cb.aliviar) cb.aliviar(); Debug.ev('vigia: alívio (' + fps.toFixed(1) + ' FPS)');
  }
  addEventListener('gpucaiu', () => { if (Grafico.saindo) return; gl('elyGpu', '0'); const u = new URL(location.href); u.searchParams.delete('gpu'); history.replaceState(null, '', u); recarregar('o WebGPU parou: o jogo voltou para o WebGL 2'); }); // guarda o voo e reabre no WebGL 2
  Cena.ren.domElement.addEventListener('webglcontextlost', () => { if (Grafico.saindo) return; /* a página está saindo: não é travamento */ if (Grafico.emProva && !document.hidden) { Grafico.voltarAntes(); recarregar('o gráfico novo travou: voltou o anterior'); return; } if (!document.hidden && Cena.nivel !== Cena.NIVEIS[0]) trocar(abaixo(99), 'a placa de vídeo não aguentou: gráfico reduzido'); });
  return {
    quadro, get aberto() { return aberto; }, get alivio() { return alivio; },
    ligar(c) { cb = c; },
    get manteve() { return gs('elyManter') === Cena.nivel; },
    // trocar o gráfico recarrega o jogo: pede confirmação num aviso na tela (antes era um segundo toque no mesmo botão, fácil de esquecer)
    confirmar(g, nome, base, jogando, aplicar) { const N = Cena.NIVEIS, pesa = g !== 'auto' && N.indexOf(base) > N.indexOf(Cena.capaz); if (aberto) return;
      caixa('Mudar o gráfico para ' + nome + '?', (pesa ? 'Este aparelho pode travar no ' + nome + '. ' : '') + (jogando ? 'O jogo vai recarregar. A partida fica guardada: depois é só tocar em Continuar.' : 'O jogo vai recarregar e voltar ao menu.'), [['Mudar agora', () => { gs('elyManter', null); aplicar(); }, true], ['Cancelar']], true); },
    // recarrega no meio da partida sem perder os anéis e o tempo (gráficos avançados)
    recarregar: () => recarregar(),
    aviso() { const a = gs('elyAviso') || Cena.avisoBoot; gs('elyAviso', null); return a; },
    volta() { let v = null; try { v = JSON.parse(gs('elyVolta')); } catch (_) {} gs('elyVolta', null); return v; },
  };
})();
