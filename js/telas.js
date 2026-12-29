'use strict';
/* ============================================================
   MÓDULO: Telas — tudo que é menu por cima do jogo: pausa, configurações, salvamentos, conquistas, novidades, créditos e o final.
   Uma tela por vez dentro de #pausa. O menu principal e a pausa abrem as mesmas telas; voltar() sobe um nível.
   Salvamentos: a partida automática ('elyPartida', do Menu) mais três espaços do jogador ('elySlot1' a '3').
   Nada aqui roda por quadro: só no toque. Com um menu aberto o painel do jogo some (body.pausado).
   ============================================================ */
const Telas = (() => {
  const $ = id => document.getElementById(id), el = $('pausa'), N = 3, TIT = { guia: 'Siga os anéis', pausa: 'Pausado', novo: 'Novo jogo', missoes: 'Missões', perdida: 'Você se afastou', config: 'Configurações', salvos: 'Partidas salvas', conquistas: 'Conquistas', novidades: 'Novidades', creditos: 'Créditos', testes: 'Testes', avancado: 'Gráficos avançados' };
  let ac = {}, tela = '', raiz = '', foco = null;
  const ler = i => { try { const p = JSON.parse(localStorage.getItem('elySlot' + i)); return p && p.v === 1 && Array.isArray(p.r) && p.r.concat(p.q).every(Number.isFinite) ? p : null; } catch (_) { return null; } };
  const novo = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
  // botão que pede um segundo toque: nada se perde por engano
  function confirmar(b, aviso, fn) { const rot = b.textContent; let t = 0; b.onclick = () => { if (t) { clearTimeout(t); t = 0; fn(); return; } b.textContent = aviso; b.classList.add('certeza'); t = setTimeout(() => { t = 0; b.textContent = rot; b.classList.remove('certeza'); }, 3500); }; }
  const quando = ms => ms ? new Date(ms).toLocaleString(Idioma.lang === 'pt' ? 'pt-BR' : Idioma.lang, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
  function salvos() {
    const L = $('tSalvos'); L.textContent = '';
    const linha = (nome, p, acoes) => { const d = novo('div', 'vaga'), t = novo('div'); t.append(novo('b', '', nome)); t.append(novo('small', '', p ? (p.rot || p.corpo) + ' · ' + p.count + (p.count === 1 ? ' anel' : ' anéis') : 'vazio')); if (p && p.quando) t.append(novo('small', '', quando(p.quando))); const b = novo('div', 'acoes'); b.append(...acoes); d.append(t, b); L.append(d); };
    const bt = (txt, fn) => { const b = novo('button', 'tbtn', txt); if (fn) b.onclick = fn; return b; };
    const carregar = p => { const b = bt('Carregar'); if (ac.jogando()) confirmar(b, 'Sair desta partida?', () => ac.carregar(p)); else b.onclick = () => ac.carregar(p); return b; };
    const a = Menu.ler(); linha('Automática', a, a && !ac.jogando() ? [carregar(a)] : []);
    for (let i = 1; i <= N; i++) { const p = ler(i), l = [];
      if (ac.jogando()) { const gravar = () => { const s = ac.partida(); let ok = false; if (s) try { localStorage.setItem('elySlot' + i, JSON.stringify(Object.assign({ v: 1, quando: Date.now() }, s))); ok = true; } catch (_) {} salvos(); $('tSalvosInfo').textContent = ok ? 'Partida salva.' : 'Não deu para salvar agora.'; focar(L); }, b = bt('Salvar aqui'); if (p) confirmar(b, 'Substituir?', gravar); else b.onclick = gravar; l.push(b); }
      if (p) { l.push(carregar(p)); const x = bt('Apagar'); confirmar(x, 'Apagar mesmo?', () => { try { localStorage.removeItem('elySlot' + i); } catch (_) {} salvos(); focar(L); }); l.push(x); }
      linha('Espaço ' + i, p, l); }
  }
  function conquistas() {
    const L = $('tConq'); L.textContent = ''; $('tConqN').textContent = Conquistas.feitas + '/' + Conquistas.total;
    for (const [id, [nome, como, , seg]] of Object.entries(Conquistas.LISTA)) { const ok = Conquistas.tem(id), d = novo('div', 'cq' + (ok ? ' ok' : '')); d.append(novo('i', '', ok ? '★' : '☆'), novo('b', '', ok || !seg ? nome : 'Segredo'), novo('small', '', ok || !seg ? como : 'continue voando')); L.append(d); }
  }
  // NOVO JOGO: o que se escolhe antes de voar. Os ajustes são os mesmos de Configurações (cada um mexe no controle de lá); só a dificuldade espera o Começar, para não mudar a partida salva de quem desiste
  let nDif = 0;
  function novoJogo() {
    $('nAviso').hidden = !Menu.ler(); const seg = (id, v, fn) => { for (const b of $(id).children) { const on = +b.dataset.v === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.onclick = () => { fn(+b.dataset.v); novoJogo(); }; } }, vira = (id, v) => { const c = $(id); if (c.checked !== v) c.click(); };
    seg('nDif', nDif, v => { nDif = v; }); $('nDifI').textContent = ['Anéis grandes e curvas calmas.', 'Anéis menores, inclinados e com mais curvas.', 'Anéis pequenos, bem inclinados e com curvas fortes.'][nDif];
    seg('nSim', +$('cSim').checked, v => vira('cSim', !!v)); $('nSimI').textContent = $('cSim').checked ? 'Como um jato: tem potência, perde velocidade nas curvas, pode cair e explodir.' : 'Leve e fácil: a nave vai para onde você aponta.';
    seg('nFp', +$('cFp').checked, v => vira('cFp', !!v));
    for (const [n, c] of [['nAnel', 'cAnel'], ['nInv', 'cInv']]) { $(n).checked = $(c).checked; $(n).onchange = () => vira(c, $(n).checked); }
  }
  $('nVai').onclick = () => { $('pDif').children[nDif].click(); ac.novo(); };
  let misT = 0;
  // painel de missões: a de agora (aceitar, cancelar, fixar) e a linha da campanha
  function missoes() {
    const L = $('tMissoes'), q = Missoes.resumo(), cg = Cargas.ativa; L.textContent = ''; clearInterval(misT); const bt = (txt, fn) => { const b = novo('button', 'tbtn', txt); if (fn) b.onclick = fn; return b; }, de = () => { missoes(); focar(L); };
    if (q.atual) { const m = q.atual, d = novo('div', 'vaga'), t = novo('div'), b = novo('div', 'acoes'); t.append(novo('b', '', m.nome), novo('small', '', 'Missão ' + m.num + '/' + Missoes.N + ' · ' + (q.aceita ? 'em andamento' : 'disponível') + ' · paga ' + q.paga + ' anéis'), novo('p', '', m.ordem), novo('small', '', m.nota));
      if (q.aceita) { const c = bt('Abandonar missão'); confirmar(c, 'Abandonar mesmo?', () => { Missoes.cancelar('voo livre · a missão continua fixada'); de(); }); b.append(bt('Reiniciar missão', () => { Missoes.reiniciar(); ac.fechar(); }), c); }
      else if (cg) b.append(novo('small', '', 'entregue ou cancele a carga primeiro'));
      else { b.append(bt('Aceitar missão', () => { Missoes.aceitar(); ac.fechar(); })); const f = bt(q.fixada ? 'Fixada' : 'Fixar', () => { Missoes.fixar(!q.fixada); de(); }); f.classList.toggle('on', q.fixada); f.setAttribute('aria-pressed', q.fixada); b.append(f); }
      d.append(t, b); L.append(d); L.append(novo('small', 'pinfo', q.aceita ? 'Longe dos anéis ou da área por alguns segundos, o jogo pergunta se você quer reiniciar ou abandonar.' : 'A missão fica sempre no mesmo lugar. Fixada, a seta e o portal levam até ela, e o planeta marcado é solto.')); }
    else L.append(novo('p', '', 'Campanha completa. As armas são suas.'));
    // cargas
    const tit = novo('h3', '', 'Cargas'), sal = novo('small', 'pinfo'); sal.append(novo('span', '', 'Saldo:'), ' ' + Carteira.saldo + ' ', novo('span', '', 'anéis')); L.append(tit, sal);
    const linhaC = (o, acoes, extra) => { const d = novo('div', 'vaga'), t = novo('div'), b = novo('div', 'acoes'), n = novo('b'), r = novo('small'); n.append(novo('span', '', o.c), ' · ', novo('span', '', extra + ' anéis')); r.append(novo('span', '', o.A.n), ' → ', novo('span', '', o.B.n), ' · ' + Cargas.dist(o.dist)); t.append(n, r); b.append(...acoes); d.append(t, b); L.append(d); };
    if (cg) { const c = bt('Cancelar carga'); confirmar(c, 'Cancelar mesmo?', () => { Cargas.cancelar(); de(); }); linhaC(cg, [c], Cargas.paga); L.append(novo('small', 'pinfo', cg.tem ? 'Carga a bordo. Batidas baixam o pagamento.' : 'Pouse no lugar de partida para pegar a carga.')); }
    else if (q.aceita) L.append(novo('small', 'pinfo', 'Termine ou cancele a missão para pegar cargas.'));
    else { const l = Cargas.ofertas(); for (const o of l) linhaC(o, [bt('Aceitar', () => { Cargas.aceitar(o); ac.fechar(); })], o.paga); const ou = bt('Sortear outras', () => { Cargas.outras(); de(); }); ou.classList.add('pbtn'); L.append(l.length ? ou : novo('small', 'pinfo', 'Nenhuma carga por aqui agora.')); }
    L.append(novo('h3', '', 'Campanha')); const trancas = [];
    const g = novo('div'); g.id = 'tMisL'; q.lista.forEach((m, i) => { const e = m.feita ? 'cumprida' : m.agora ? 'agora' : 'trancada', d = novo('div', 'cq' + (m.feita ? ' ok' : m.agora ? '' : ' presa')); if (e === 'trancada') { const x = novo('b'); x.setAttribute('aria-hidden', 'true'); trancas.push([x, 5 + i * 7 % 5]); d.append(novo('i', '', '☆'), x, novo('small', '', e)); g.append(d); return; } d.append(novo('i', '', m.feita ? '★' : m.agora ? '➤' : '☆'), novo('b', '', m.nome), novo('small', '', e)); g.append(d); }); L.append(g);
    // as trancadas não contam para onde vão: letras embaralhadas que mudam enquanto o painel está aberto (no CSS, fora do tradutor)
    const LET = 'ABCDEFGHJKLMNPRSTUVXZ0123456789#%&?', mexe = todas => { for (const [x, n] of trancas) { const v = (x.dataset.x || ' '.repeat(n)).split(''); for (let i = 0; i < n; i++) if (todas || Math.random() < .35) v[i] = LET[Math.random() * LET.length | 0]; x.dataset.x = v.join(''); } }; mexe(true);
    if (trancas.length && !matchMedia('(prefers-reduced-motion:reduce)').matches) misT = setInterval(() => { if (tela !== 'missoes') { clearInterval(misT); return; } mexe(false); }, 130);
  }
  function aba(n) { for (const b of el.querySelectorAll('#abas button')) { const v = b.dataset.aba === n; b.classList.toggle('on', v); b.setAttribute('aria-selected', v); } for (const p of el.querySelectorAll('[data-painel]')) p.hidden = p.dataset.painel !== n; $('tCorpo').scrollTop = 0; }
  for (const b of el.querySelectorAll('#abas button')) b.onclick = () => aba(b.dataset.aba);
  const focaveis = r => [...r.querySelectorAll('button,input,a')].filter(b => !b.disabled && b.getClientRects().length);
  const focar = r => { if (Cena.coarse && !Controle.ativo) return; const f = focaveis(r)[0]; if (f) f.focus({ preventScroll: true }); };
  // celular: o que saiu da faixa do topo durante o voo aparece aqui, na pausa
  function resumo() {
    const t = i => $(i) ? $(i).textContent.trim() : '', c = document.body.classList.contains('campanha'), L = [['Saldo', t('saldo')], c ? null : ['Recorde', t('rec')], ['Lugar', t('zone') + t('sys')], ['Hora', t('rel').split(' · ')[0]], ['Boost', t('prog')], ['Ativo', t('fx')], ['Destino', t('dest')]], p = $('pInfo'); p.textContent = '';
    for (const l of L) if (l && l[1]) { const d = document.createElement('div'), a = document.createElement('small'), b = document.createElement('b'); a.textContent = l[0]; b.textContent = l[1]; d.append(a, b); p.appendChild(d); }
    const r = $('rank'); if (r && !c && r.innerHTML && r.style.visibility !== 'hidden') { const d = document.createElement('div'), a = document.createElement('small'), b = document.createElement('p'); d.className = 'pRank'; a.textContent = 'Placar'; b.innerHTML = r.innerHTML; d.append(a, b); p.appendChild(d); }
  }
  // CLIQUE ADIANTADO: com a tela demorando a aparecer, o segundo toque ficava na fila e caía num botão que ninguém tinha visto (trocava o motor de desenho, por exemplo).
  // Só vale o toque que COMEÇOU depois de a tela estar pintada há um instante. Teclado conta igual; o clique dado pelo código (controle) não passa por aqui
  let livre = 0, desceu = 0, vezG = 0;
  function guarda() { const v = ++vezG; livre = Infinity; requestAnimationFrame(() => requestAnimationFrame(() => { if (v === vezG) livre = performance.now() + 160; })); }
  for (const t of ['pointerdown', 'mousedown', 'click']) addEventListener(t, e => {
    if (t === 'pointerdown') desceu = e.timeStamp; if (!e.isTrusted || !e.target.closest || !e.target.closest('#pausa,#vigia,#menu')) return;
    if ((t === 'click' && e.detail ? desceu : e.timeStamp) < livre) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  function mostrar(n) {
    if (n !== tela) guarda();
    Som.toca(tela && n === raiz ? 'volta' : 'abre');
    tela = n; el.style.display = 'flex'; el.className = 't-' + n; document.body.classList.add('pausado'); $('tTit').textContent = TIT[n]; $('tVolta').style.display = n === 'pausa' || n === 'guia' || n === 'perdida' ? 'none' : '';
    for (const s of el.querySelectorAll('[data-tela]')) s.hidden = s.dataset.tela !== n;
    if (n === 'pausa') { $('pObj').textContent = ac.objetivo(); if (Cena.coarse) resumo(); const m = ac.temMissao(); $('pMapa').hidden = !m; if (m) Missoes.mapa($('pMapa')); } else if (n === 'guia') { const L = Missoes.guiaLua, c = L ? ['Os anéis sobem até o espaço e seguem até ela.', Missoes.comandos()[1]] : Missoes.comandos(); if (L) $('tTit').textContent = 'Próximo destino: a Lua'; $('tGuiaT').textContent = L === 2 ? 'A Lua está atrás do horizonte, nesta direção.' : L ? 'É para lá que você vai agora.' : 'O anel mais forte é o próximo. Passe por dentro dele e siga até a base.'; $('tGuiaA').textContent = c[0]; $('tGuiaB').textContent = c[1]; } else if (n === 'novo') novoJogo(); else if (n === 'config') { aba('video'); ac.config(); } else if (n === 'salvos') { $('tSalvosInfo').textContent = ''; salvos(); } else if (n === 'avancado') Grafico.mostrar(); else if (n === 'conquistas') conquistas(); else if (n === 'missoes') missoes(); else if (n === 'perdida') $('tPerN').textContent = Missoes.ordem().nome; $('tCorpo').scrollTop = 0;
    focar(el.querySelector('[data-tela="' + n + '"]'));
  }
  function fechar() { if (!tela) return; Som.toca('volta'); tela = raiz = ''; el.style.display = 'none'; document.body.classList.remove('pausado'); if (Menu.aberto) guarda(); else { const c = document.body.classList; c.add('voltando'); setTimeout(() => c.remove('voltando'), 260); } if (foco && foco.isConnected && !Cena.coarse) foco.focus({ preventScroll: true }); foco = null; }
  // devolve true se só voltou um nível (a pausa continua aberta)
  const voltar = () => { if (tela && tela !== raiz) { mostrar(tela === 'testes' || tela === 'avancado' ? 'config' : raiz); return true; } return false; };
  $('tPerRei').onclick = () => { Missoes.reiniciar(); ac.fechar(); }; $('tPerSai').onclick = () => { Missoes.cancelar('voo livre · a missão continua fixada'); ac.fechar(); };
  $('tGuiaVai').onclick = () => ac.fechar();
  // carregamento do Ultra: o jogo só abre com as texturas prontas; sem internet, dá para tentar de novo ou jogar sem elas
  // da partida escolhida ao primeiro voo: a tela aparece no toque e só sai quando o chão, as árvores, a grama e as pedras em volta estão prontos E o 3D já corre solto (o primeiro desenho monta tudo e trava).
  // No máximo 25 s (90 se a placa ainda compila os shaders: entrar antes travaria a página): um aparelho muito lento entra mesmo assim, em vez de ficar preso aqui
  let prep = false; function preparar(fn) { const c = $('carga'); $('gFoto').src = Menu.foto; prep = true; $('gT').textContent = 'Preparando o voo'; $('gB').removeAttribute('value'); $('gP').textContent = ''; $('gO').hidden = true; c.hidden = false; Intro.segurar(true);
    let n = 0, bons = 0, ant = 0, t0 = 0, mais = 1, pv = 0, fr = 0; const falta = () => Planetas.falta() * 4 + Paisagem.falta() * 40 + [Grama, Pedras].reduce((s, m) => s + (m.falta ? m.falta() : 0), 0) + (ac.placa ? ac.placa() * 40 : 0); const passo = () => { const t = performance.now(); if (++n === 3) { prep = false; try { fn(); } catch (e) { c.hidden = true; Intro.segurar(false); throw e; } prep = true; t0 = performance.now(); } else if (n > 5) { const f = falta(); mais = Math.max(mais, f); const p = Math.min(99, Math.round((1 - f / mais) * 100)); if (mais > 1 && p > pv && t - fr > 120) { pv = p; fr = t; $('gB').value = p; $('gP').textContent = p + '%'; } bons = !f && t - ant < 70 ? bons + 1 : 0; if ((bons >= 6 && t - t0 > (Cena.ultra ? 1500 : 300)) || t - t0 > (ac.placa && ac.placa() ? 90000 : 25000)) { prep = false; c.hidden = true; Intro.segurar(false); return; } } ant = t; requestAnimationFrame(passo); }; requestAnimationFrame(passo); }
  const titulo = () => Pbr.salvas() ? 'Abrindo as texturas do Ultra' : 'Baixando as texturas do Ultra';
  let gT = 0; function carregar(fn) { const c = $('carga'); $('gFoto').src = Menu.foto; $('gT').textContent = titulo(); let v = -1, u = performance.now(); c.hidden = false; $('gO').hidden = true;
    const fim = () => { clearInterval(gT); gT = 0; c.hidden = true; fn(); };
    const ver = () => { const agora = performance.now(); Pbr.passo(Math.min(.1, (agora - u) / 1000)); u = agora; const p = Pbr.pct(), er = !!Pbr.erro(); if (p !== v) { v = p; $('gB').value = p; $('gP').textContent = p + '%'; } if (er === $('gO').hidden) { $('gO').hidden = !er; $('gT').textContent = er ? 'As texturas não baixaram' : titulo(); if (er) focar(c); } if (!Pbr.falta()) { Pbr.pronta(); fim(); } };
    $('gDeNovo').onclick = () => { Pbr.tentar(); ver(); }; $('gSem').onclick = () => { Pbr.desistir(); fim(); }; gT = setInterval(ver, 60); ver(); }
  $('tVolta').onclick = () => { if (!voltar()) ac.fechar(); };
  $('cMater').onclick = () => open('materiais.html?q=' + Cena.nivel + (Cena.ren.getContext().webgpu ? '&gpu=1' : ''), '_blank');
  for (const [b, t] of [['pMissoes', 'missoes'], ['pSalvos', 'salvos'], ['pConfig', 'config'], ['pConq', 'conquistas'], ['cTestes', 'testes'], ['pAvanc', 'avancado']]) $(b).onclick = () => mostrar(t);
  // setas sobem e descem pela lista; nos controles deslizantes, esquerda e direita mudam o valor
  addEventListener('keydown', e => { if (!tela || !/^Arrow(Up|Down)$/.test(e.code)) return; e.preventDefault(); const l = focaveis(el), i = l.indexOf(document.activeElement), d = e.code === 'ArrowDown' ? 1 : -1; if (l.length) l[(i + d + l.length) % l.length].focus(); });
  // apaga o que foi jogado e deixa as preferências do aparelho (gráficos, som, idioma)
  const FICA = ['elytraCfg', 'elytraRadio', 'elyLang', 'elyGrafico', 'elyOpc', 'elyGpu', 'elyAutoNivel', 'elyRes', 'elyResInutil', 'elyCam', 'elyRaios', 'elyDebug', 'elyDebugHit', 'elyBoot'];
  confirmar($('cApagar'), 'Apaga tudo, sem volta. Tocar de novo', () => { ac.travar(); try { for (const k of Object.keys(localStorage)) if (k.startsWith('ely') && !FICA.includes(k)) localStorage.removeItem(k); } catch (_) {} location.reload(); });

  addEventListener('keydown', e => { if (!fim.hidden && $('fOpcoes').hidden && !e.repeat && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); fim.click(); } }); // o texto do final também adianta pelo teclado
  // ---------- O FINAL: o mapa está completo (a história está em HISTORIA.md)
  const fim = $('final'); let fT = 0;
  function final(num, lugares, fn, campanha) {
    const L = campanha ? ['O Abismo não apaga nada.', 'Ele guarda.', 'Quinze mundos. Uma linha reta.', 'Os anéis nunca foram um jogo.', 'Eles mediam você.', 'Faltava uma medida:', 'quem entra sabendo que não há volta.', 'Obrigado, mapeador nº ' + num + '.', 'As armas são suas agora.', 'Acorde na pista.'] : ['O mapa está completo.', lugares + ' lugares. Todos têm nome.', 'Os anéis nunca foram um jogo.', 'Eles mediam você.', 'Cada curva. Cada dúvida. Cada desvio só para olhar.', 'A coleta terminou.', 'Obrigado, mapeador nº ' + num + '.', 'As cores serão apagadas para o próximo.'];
    const p = $('fTexto'), op = $('fOpcoes'); let i = -1; fim.hidden = false; op.hidden = true; $('fCred').hidden = true; document.body.classList.add('pausado'); Musica.pausar(false); Musica.cena('final'); requestAnimationFrame(() => fim.classList.add('on'));
    const passo = () => { clearTimeout(fT); if (++i < L.length) { p.classList.remove('on'); fT = setTimeout(() => { p.textContent = L[i]; p.classList.add('on'); fT = setTimeout(passo, 4600); }, i ? 900 : 2200); } else if (i === L.length) { p.classList.remove('on'); fT = setTimeout(() => { p.textContent = ''; $('fCred').hidden = false; op.hidden = false; focar(op); }, 900); } };
    fim.onclick = e => { if (!e.target.closest('button,a') && i >= 0 && i < L.length && p.classList.contains('on')) passo(); };
    const sair = novoMapa => { clearTimeout(fT); fim.classList.remove('on'); document.body.classList.remove('pausado'); setTimeout(() => { fim.hidden = true; }, 700); fn(novoMapa); };
    $('fSegue').onclick = () => sair(false); $('fNovo').onclick = () => sair(true); passo();
  }
  return { guarda, ligar(a) { ac = a; }, abrir(n) { foco = document.activeElement; nDif = 0; raiz = n; mostrar(n); }, abrirSub: mostrar, confirmar, fechar, voltar, final, carregar, preparar, get preparando() { return prep; }, get carregando() { return !!gT || prep; }, atual: () => tela, get noFinal() { return !fim.hidden; } };
})();
