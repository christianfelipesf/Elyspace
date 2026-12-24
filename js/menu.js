'use strict';
/* ============================================================
   MÓDULO: Menu — menu principal: botões à esquerda; à direita uma foto do jogo, a versão e as notas de atualização
   Para lançar uma versão nova: uma entrada no começo de NOTAS (a primeira é a versão atual).
   Setas/Tab escolhem, Enter confirma. A partida salva (Continuar) fica em localStorage 'elyPartida'.
   ============================================================ */
const Menu = (() => {
  const NOTAS = [
    { v: '1.9', titulo: 'Vento e anéis', itens: ['Pilotagem mais fina: o ar, o chão, os rivais e o jeito de fazer curva agora contam. Descubra voando', 'Pare e admire: pouse em qualquer lugar, solte o foguete e só olhe em volta', 'Fogo de reentrada: quem chega do espaço vira uma bola de fogo em todo mundo com ar', 'Vento que se vê: areia, poeira, rajadas, redemoinhos e tornados, conforme o clima', 'A nave se suja voando e se limpa na chuva; na doca da ABSOCORP os lasers consertam', 'Cada mundo criado com a Semente tem a própria dificuldade de anéis: Normal, Difícil, Muito difícil ou Extremo', 'Nenhum anel se mexe mais', 'Jogo em português, inglês e espanhol'] },
    { v: '1.8', titulo: 'Maravilhas do espaço', itens: ['Cemitério de Naves: voe por dentro dos cascos de uma batalha antiga', 'Casulo: esfera alienígena inacabada em volta de uma estrela', 'Voraz: um buraco negro devorando uma estrela', 'Algo enorme e gentil vive perto das nebulosas', 'Encontros raros durante a dobra', 'O planeta Errante agora brilha no escuro'] },
    { v: '1.7', titulo: 'Mundos de verdade', itens: ['Todo mundo rochoso e toda lua agora têm montanhas, vales e crateras de verdade', 'Lua, Marte e os outros conhecidos têm relevo fixo', 'Cada mundo novo é sorteado: água, gelo, lava, florestas de outras cores, cogumelos, cristais', 'Céu, nuvens, anéis, vento e gravidade também são sorteados', 'Pode chover granizo, brasas, diamantes, esporos ou água colorida', 'Sistema Solar duas vezes maior, com os tamanhos reais entre os mundos', 'Partida salva em outro mundo agora volta no mesmo lugar', 'Voo rente mais firme: a nave segue reta em relação ao chão de cada mundo e guarda a inclinação que você escolher', 'Esfera: só estrelas e gigantes viram buraco negro; mundos menores viram um ponto instável que se desintegra'] },
    { v: '1.6', titulo: 'Mergulho e criação', itens: ['Mergulhe no mar da Terra e dos mundos oceânicos: aponte para a água funda', 'Túnel de gelo que atravessa Plutão', 'Semente (tecla 3): cria mundos novos ou junta os destroços', 'A esfera deixa um buraco negro no lugar', 'Oficina na sede da ABSOCORP: 12 cores e 10 materiais, que você libera jogando', 'Modo foto no menu de pausa'] },
    { v: '1.5', titulo: 'Pista de pouso', itens: ['Armas (tecla 3): laser que explode mundos e esfera que os engole; fica no save', 'Estrela explodida vira supernova: a onda de choque varre o sistema', 'Mundos não descobertos: nome em cinza, sem radar e sem portal até entrar na atmosfera', 'Sede da ABSOCORP acima da Terra', 'Pilotos rivais de quatro corporações, no radar', 'Suporte a controle (gamepad)', '12 aeroportos na Terra: a nave começa na pista, acelera e decola', 'Ctrl (ou G) pousa em qualquer lugar', 'Modo Desempenho com visual cartoon', 'Portal na cabine: atravessa sem cortes', 'Portais com janela para o destino e túnel de buraco de minhoca', 'Trem anfíbio: rodas em terra, flutuadores na água', 'Parada, dá para ver a nave em 360°', 'Praias, navios, veleiros, faróis, golfinhos e baleias', 'Menu principal novo, com partida salva'] },
    { v: '1.4', titulo: 'Dobra e nuvens', itens: ['Portal no meio da dobra (tecla 1)', 'Nuvens volumétricas estáveis e tempestades', 'Materiais mais realistas'] },
    { v: '1.3', titulo: 'Cabine 3D', itens: ['Primeira pessoa com cabine completa', 'Controles da cabine no celular'] },
  ];
  // fotos do slider: [arquivo em img/, legenda]. A primeira carrega com o menu; as outras, logo depois
  const FOTOS = [['menu.webp', 'Costa com farol e píer'], ['menu-pista.webp', 'Decolagem'], ['menu-navios.webp', 'Navios em alto-mar'], ['menu-lua.webp', 'Pouso na Lua'], ['menu-cabine.webp', 'Dentro da cabine'], ['menu-praia.webp', 'Praia perto da cidade']];
  const el = document.getElementById('menu'), $ = id => document.getElementById(id), CH = 'elyPartida';
  const ler = () => { try { const p = JSON.parse(localStorage.getItem(CH)); return p && p.v === 1 && Array.isArray(p.r) && p.r.concat(p.q).every(Number.isFinite) ? p : null; } catch (_) { return null; } };
  $('mVersao').textContent = 'Versão ' + NOTAS[0].v;
  $('mNotas').innerHTML = NOTAS.map((n, i) => `<section><h3>${n.titulo}<span>${i ? 'v' + n.v : 'novo · v' + n.v}</span></h3><ul>${n.itens.map(t => `<li>${t}</li>`).join('')}</ul></section>`).join('');
  let ac = {}, aberto = true;
  // ---------- slider: troca sozinho a cada 6 s; para com o mouse em cima, fora da aba ou se o sistema pede menos movimento
  const slides = FOTOS.map(([f, t], i) => { const m = new Image(); m.alt = t; m.draggable = false; if (!i) m.src = 'img/' + f; $('mSlides').append(m); return m; });
  const pontos = FOTOS.map(([, t], i) => { const b = document.createElement('button'); b.setAttribute('aria-label', 'foto ' + (i + 1) + ': ' + t); b.onclick = () => ir(i); $('mPontos').append(b); return b; });
  const carregar = i => { if (!slides[i].src) slides[i].src = 'img/' + FOTOS[i][0]; };
  let foto = 0, tFoto = 0; const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const agendar = () => { clearTimeout(tFoto); if (aberto && !calmo) tFoto = setTimeout(() => ir(foto + 1), 6000); };
  function ir(i) { foto = (i + FOTOS.length) % FOTOS.length; carregar(foto); slides.forEach((m, k) => m.classList.toggle('on', k === foto)); pontos.forEach((b, k) => { b.classList.toggle('on', k === foto); b.setAttribute('aria-current', k === foto); }); $('mLegenda').textContent = FOTOS[foto][1]; if (el.classList.contains('pronto')) carregar((foto + 1) % FOTOS.length); agendar(); }
  ir(0); addEventListener('load', () => { el.classList.add('pronto'); carregar(1); });
  $('mAnt').onclick = () => ir(foto - 1); $('mProx').onclick = () => ir(foto + 1);
  { const F = $('mFotos'); let x0 = null; F.onpointerenter = e => { if (e.pointerType === 'mouse') clearTimeout(tFoto); }; F.onpointerleave = () => { x0 = null; agendar(); };
    F.onpointerdown = e => { x0 = e.clientX; }; F.onpointerup = e => { if (x0 !== null && Math.abs(e.clientX - x0) > 40) ir(foto + (e.clientX < x0 ? 1 : -1)); x0 = null; };
    F.onkeydown = e => { if (e.code === 'ArrowLeft') ir(foto - 1); else if (e.code === 'ArrowRight') ir(foto + 1); }; }
  const botoes = () => [...el.querySelectorAll('nav button')].filter(b => !b.hidden);
  function mostrar() {
    const p = ler(), rec = +(localStorage.getItem('elytraBest') || 0); $('mContinuar').hidden = !p; if (p) $('mContinuar').querySelector('small').textContent = (p.rot || p.corpo) + ' · ' + p.count + (p.count === 1 ? ' anel' : ' anéis');
    $('mComecar').querySelector('b').textContent = p ? 'Novo jogo' : 'Começar'; $('mRecorde').textContent = rec ? 'Recorde: ' + rec + ' anéis' : '';
    if (!Cena.coarse) botoes()[0].focus({ preventScroll: true });
  }
  $('mContinuar').onclick = () => { const p = ler(); if (p) ac.comecar(p); }; $('mComecar').onclick = () => ac.comecar(null);
  $('mOpcoes').onclick = () => ac.opcoes(); $('mTela').onclick = () => ac.tela();
  $('mControles').onclick = () => { const c = $('mAjuda'), v = c.hidden; c.hidden = !v; $('mNovidades').hidden = v; $('mControles').classList.toggle('on', v); };
  addEventListener('keydown', e => { if (!aberto || !['ArrowDown', 'ArrowUp'].includes(e.code) || $('pausa').style.display !== 'none') return; const l = botoes(), i = l.indexOf(document.activeElement); l[(i + (e.code === 'ArrowDown' ? 1 : l.length - 1)) % l.length].focus(); e.preventDefault(); });
  return { NOTAS, ligar(a) { ac = a; mostrar(); }, fechar() { aberto = false; clearTimeout(tFoto); el.classList.add('sai'); setTimeout(() => { el.style.display = 'none'; }, 450); }, get aberto() { return aberto; },
    salvar(p) { try { localStorage.setItem(CH, JSON.stringify(Object.assign({ v: 1 }, p))); } catch (_) {} } };
})();
