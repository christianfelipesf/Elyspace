'use strict';
/* ============================================================
   MÓDULO: Grafico — GRÁFICOS AVANÇADOS (o nível "Opcional")
   Cada nível pronto (Desempenho, Médio, Ultra) é um conjunto de valores para as opções daqui. Mexer em qualquer uma troca o
   nível para 'opcional', e aí NADA se ajusta sozinho: nem nível, nem resolução, nem nuvens, brilho ou path tracing.
   · só o que o jogador tocou fica guardado ('elyOpc'); o resto segue o padrão de "Visual" + "Renderização";
   · Cena.op (= op): os valores em uso, lidos pelos outros módulos. As opções com 'vivo' mudam na hora, com o jogo atrás do menu;
     as outras são lidas ao montar o jogo e pedem para recarregar (a tela mostra o botão).
   PROVA: gráfico novo fica "em prova" até desenhar 10 s de jogo ('elyProva' guarda o anterior). Se o jogo morrer nesse meio-tempo,
   a próxima abertura volta ao anterior. Morrer = sumir sem o navegador avisar (pagehide). Recarregar, fechar, trocar de aba ou de
   app avisam, e por isso não contam; a exceção é sair com a imagem parada há segundos: aí a pessoa fugiu de um travamento.
   A marca já nasce como "travou" (navegador morto ou PC reiniciado não gravam nada): o nosso recarregar deixa um passe de 20 s no
   sessionStorage, que não sobrevive a isso. E se em prova o jogo ficar abaixo de ~2 FPS, volta sozinho antes de travar de vez.
   OPÇÃO NOVA: uma linha em GRUPOS, a leitura de Cena.op.<id> no módulo dela e os textos em idioma.js.
   ============================================================ */
const Grafico = (() => {
  const coarse = matchMedia('(pointer:coarse)').matches, NIVEIS = ['desempenho', 'medio', 'ultra'], LIGA = [[0, 'Desligado'], [1, 'Ligado']];
  const ler = () => { try { const o = JSON.parse(localStorage.getItem('elyOpc')); return o && typeof o === 'object' ? o : {}; } catch (_) { return {}; } };
  const lsv = k => { try { return localStorage.getItem(k); } catch (_) { return null; } };
  // [id, nome, explicação, valores, padrão(nível: 0 desempenho, 1 médio, 2 ultra), peso(valor), { vivo, so: 'ultra' | 'pc' (avançada no computador) }]
  const GRUPOS = [
    ['Renderização', [
      ['visual', 'Visual', 'Cartoon: cores chapadas e contorno na nave. Normal: luz e materiais de verdade.', [['cartoon', 'Cartoon'], ['normal', 'Normal']], n => n ? 'normal' : 'cartoon', v => v === 'normal' ? 10 : 0],
      ['motor', 'Renderização', 'A avançada libera path tracing, nuvens volumétricas, sombras e grama. Mudar aqui troca o padrão do resto.', [[0, 'Simples'], [1, 'Avançada']], n => +(n === 2), v => 4 + v * 12],
      ['serrilhado', 'Suavizar bordas', 'Tira os degraus das linhas inclinadas.', [[0, 'Desligado'], [2, 'Médio'], [4, 'Alto']], n => n === 2 || n === 1 && !coarse ? 4 : 0, v => v],
      ['relevo', 'Detalhe do relevo', 'Quantos pedaços formam montanhas e vales.', [[0, 'Baixo'], [1, 'Médio'], [2, 'Alto']], n => coarse ? 0 : n ? 2 : 1, v => [2, 4, 7][v]],
      ['filtro', 'Nitidez das texturas', 'Chão, pista e casco vistos de lado.', [[1, 'Baixa'], [4, 'Média'], [16, 'Alta']], n => n === 2 || n === 1 && !coarse ? 16 : 4, v => v > 4 ? 2 : 1],
      ['texturas', 'Texturas de foto', 'Terra, pedra e rua feitas com fotos. Baixa os arquivos uma vez.', LIGA, (n, t) => +(n === 2 && !(t && t.visual === 'cartoon')), v => v * 7, { so: 'ultra' }],
      ['fps', 'Limite de FPS', 'Limitar esquenta menos o aparelho e gasta menos bateria.', [[30, '30'], [60, '60'], [0, 'Livre']], () => 0, () => 0, { vivo: 1 }],
    ]],
    ['Luz', [
      ['bloom', 'Bloom', 'Halo em volta do Sol, dos motores e das luzes.', [[0, 'Desligado'], [.5, 'Fraco'], [1, 'Normal'], [1.7, 'Forte']], n => n === 2 ? 1 : n === 1 && !coarse ? .5 : 0, v => v && 5, { vivo: 'pos' }],
      ['camera', 'Câmera realista', 'Cores de filme, exposição que se adapta e bordas mais escuras.', LIGA, n => +((n === 2 || n === 1 && !coarse) && lsv('elyCam') !== '0'), v => v * 4, { vivo: 'pos' }],
      ['raios', 'Raios do Sol', 'Feixes de luz e reflexos de lente.', [[0, 'Desligado'], [.5, 'Fraco'], [1, 'Normal'], [1.7, 'Forte']], n => +(n === 2), v => v && 2, { vivo: 1, so: 'ultra' }],
      ['tracado', 'Path tracing', 'Luz que rebate no chão, reflexos e sombras suaves. É o que mais pesa.', LIGA, n => +(n === 2 && lsv('elyRaios') !== '0'), v => v * 26, { vivo: 1, so: 'pc' }],
      ['sombra', 'Sombras', 'Sombra da nave, das árvores e dos prédios no chão. No alto, mais nítida.', [[0, 'Desligado'], [1, 'Médio'], [2, 'Alto']], n => coarse ? 0 : n, v => v * 3.5],
      ['cantos', 'Sombra nos cantos', 'Escurece onde as coisas se encontram. Na renderização avançada sem path tracing, também mantém a sombra em prédios, árvores e nave.', LIGA, n => +(n > 0 && !coarse), v => v * 3, { vivo: 'pos' }],
      ['metal', 'Reflexo no metal', 'Nave e hangares espelham o que está na tela. Precisa do path tracing.', LIGA, n => +(n === 2), v => v * .5, { vivo: 1, so: 'pc' }],
      ['espelho', 'Reflexo plano na água', 'Mar, lago e pista molhada espelham também o que está fora da tela. Só em voo baixo. É pesado perto da água.', [[0, 'Desligado'], [.35, 'Médio'], [.5, 'Alto']], n => n === 2 ? .35 : 0, v => v * 16, { vivo: 1, so: 'pc' }],
      ['luzAr', 'Luz no ar', 'Faróis, holofotes e carros acendem o ar à noite, mais ainda com chuva.', [[0, 'Desligado'], [.6, 'Fraco'], [1, 'Normal'], [1.6, 'Forte']], n => +(n === 2), v => v && 1.5, { vivo: 1, so: 'pc' }],
      ['alcance', 'Alcance do path tracing', 'Até onde vão a luz que rebate e as sombras do relevo.', [[0, 'Normal'], [1, 'Longe']], n => +(n === 2), v => v * .5, { vivo: 1, so: 'pc' }],
      ['sombraLuz', 'Sombra das luzes', 'Postes e motores também fazem sombra. Precisa do path tracing.', LIGA, n => +(n === 2), v => v * .5, { vivo: 1, so: 'pc' }],
      ['reflexo', 'Reflexo na nave', 'O casco espelha o lugar onde você está.', [[0, 'Desligado'], [1, 'Médio'], [2, 'Alto']], n => n === 2 ? 2 : 0, v => v * 2.5, { so: 'ultra' }],
    ]],
    ['Céu', [
      ['nuvens', 'Tipo de nuvem', 'Volumétricas: só na renderização avançada, em computador.', [['nao', 'Sem nuvens'], ['leves', 'Leves'], ['volume', 'Volumétricas']], n => n === 2 && !coarse ? 'volume' : 'leves', v => ({ nao: 0, leves: 3, volume: 8 })[v], { vivo: 1 }],
      ['nuvQual', 'Qualidade das volumétricas', 'Só vale com nuvens volumétricas.', [[3, 'Mínima'], [2, 'Baixa'], [1, 'Média'], [0, 'Alta']], () => 0, v => (3 - v) * 3.5, { vivo: 1, so: 'pc' }],
      ['nuvQtd', 'Quantidade de nuvens leves', '', [[.35, 'Poucas'], [.65, 'Médio'], [1, 'Muitas']], () => 1, v => v * 3, { vivo: 1 }],
      ['nuvPerto', 'Volume das nuvens leves', 'De perto a nuvem ganha volume de verdade.', [[0, 'Desligado'], [1, 'Normal'], [2, 'Alto']], () => 1, v => v * 3, { vivo: 1 }],
      ['chuva', 'Chuva e neve', '', [[.4, 'Pouca'], [1, 'Normal'], [2, 'Bastante'], [3, 'Muita']], n => n === 2 ? 3 : n && !coarse ? 2 : 1, v => v],
    ]],
    ['Cenário', [
      ['paisagem', 'Árvores e prédios', 'Quantidade e distância em que aparecem.', [[0, 'Poucos'], [1, 'Médio'], [2, 'Muitos']], n => n === 2 ? 2 : n && !coarse ? 1 : 0, v => [2, 6, 13][v]],
      ['longe', 'Alcance do cenário', 'Até onde existem matas e prédios de verdade, antes de o chão ser só pintura.', [[0, 'Perto'], [1, 'Médio'], [2, 'Longe'], [3, 'Muito longe']], n => n === 2 ? coarse ? 2 : 3 : n && !coarse ? 2 : 1, v => v * 1.5],
      ['grama', 'Grama e pedras soltas', 'Até onde a grama aparece em volta da nave.', [[0, 'Desligado'], [1, 'Perto'], [2, 'Longe']], n => n === 2 ? 2 : n && !coarse ? 1 : 0, v => v * 3, { so: 'medio' }],
      ['vida', 'Pássaros e folhas', '', LIGA, () => 1, v => v * 1],
      ['vento', 'Poeira no vento', 'Areia e terra levantadas pelo vento. O vento continua empurrando a nave.', [[0, 'Desligado'], [.4, 'Pouca'], [1, 'Normal']], () => 1, v => v * 2, { vivo: 1 }],
    ]],
  ];
  const TODAS = GRUPOS.flatMap(g => g[1]), op = {}; let toque = ler(), boot = {}, tem2 = true, cb = {}, el = null;
  const pode = (so, base) => !so || so === 'medio' && base !== 'desempenho' && !coarse || base === 'ultra' && (so === 'ultra' || !coarse && tem2);
  const valido = (o, v) => o[3].some(x => x[0] === v);
  // valores que valem para um estilo + o que o jogador tocou
  function montar(base, t) {
    const n = NIVEIS.indexOf(base), r = {}; for (const o of TODAS) { const [id, , , , pad, , x] = o; let v = t && valido(o, t[id]) ? t[id] : pad(n, t); if (x && !pode(x.so, base)) v = id === 'nuvQual' ? 0 : 0; r[id] = v; }
    r.motor = +(base === 'ultra'); if (r.nuvens === 'volume' && !pode('pc', base)) r.nuvens = 'leves'; if (!tem2) r.bloom = r.camera = r.cantos = 0; return r;
  }
  // os níveis prontos são três das quatro combinações; Cartoon + Avançada só existe aqui
  const base = () => toque.motor ? 'ultra' : toque.visual === 'cartoon' ? 'desempenho' : 'medio';
  // chamado uma vez por scene.js, quando o nível já está decidido
  function iniciar(nivel, opcional, webgl2) { tem2 = webgl2; if (!opcional) toque = {}; Object.assign(op, montar(nivel, opcional ? toque : null)); boot = { ...op }; return op; }
  // esta opção pode mudar sem recarregar? O brilho e a câmera precisam do caminho HDR montado na abertura
  const naHora = o => { const v = o[6] && o[6].vivo; return v === 'pos' ? Brilho.pode : !!v; };
  // ---------- prova do gráfico novo
  const CH = 'elyProva', lp = () => { try { return JSON.parse(localStorage.getItem(CH)); } catch (_) { return null; } }, gp = p => { try { p ? localStorage.setItem(CH, JSON.stringify(p)) : localStorage.removeItem(CH); } catch (_) {} };
  let prova = null, saindo = false, quadroT = 0, provaT = 0; const CAMPOS = ['elyGrafico', 'elyOpc', 'elyAutoNivel', 'elyRes', 'elyCam', 'elyRaios'];
  const provar = () => { if (!prova) { prova = { a: CAMPOS.map(lsv) }; } prova.v = 1; provaT = 0; gp(prova); };
  const voltarAntes = () => { try { CAMPOS.forEach((k, i) => prova.a[i] === null || prova.a[i] === undefined ? localStorage.removeItem(k) : localStorage.setItem(k, prova.a[i])); localStorage.removeItem('elyBoot'); } catch (_) {} prova = null; gp(null); };
  // scene.js chama antes de ler as escolhas. true = o gráfico em prova travou e o anterior voltou
  function conferir() { prova = lp(); if (!prova || !Array.isArray(prova.a)) { prova = null; return false; } let passe = 0; try { passe = +sessionStorage.getItem('elyPasse'); sessionStorage.removeItem('elyPasse'); } catch (_) {} if (prova.v && !(Date.now() - passe < 20000)) { voltarAntes(); toque = ler(); return true; } prova.v = document.hidden ? 0 : 1; gp(prova); return false; }
  let lentos = 0; const parado = () => lentos > 2 || performance.now() - quadroT > (quadroT ? 3000 : 12000); // nem um quadro há segundos: travou
  const despedir = () => { if (parado()) return; if (prova) { prova.v = 0; gp(prova); } try { localStorage.removeItem('elyBoot'); localStorage.removeItem('elyGpuBoot'); } catch (_) {} };
  addEventListener('beforeunload', () => { saindo = true; setTimeout(() => { saindo = false; }, 3000); }); addEventListener('pagehide', () => { const nosso = (() => { try { return sessionStorage.getItem('elyPasse'); } catch (_) {} })(); saindo = true; if (!nosso) despedir(); }); addEventListener('pageshow', () => { saindo = false; });
  document.addEventListener('visibilitychange', () => { if (document.hidden) despedir(); else { quadroT = performance.now(); if (prova) { prova.v = 1; gp(prova); } } });
  // a cada quadro desenhado · jogando: dentro do jogo (na pausa também)
  function quadro(t, jogando) { if (medindo) { quadroT = t; return; } const g = quadroT ? t - quadroT : 0, d = Math.min(500, g); quadroT = t; if (jogando) lentos = g > 500 ? lentos + 1 : 0; if (prova && lentos >= 8) { lentos = 0; voltarAntes(); cb.pesado(); return; } if (prova && jogando && !document.hidden && (provaT += d) > 10000) { prova = null; gp(null); } }
  let quer = null; const alvo = () => quer || (quer = { ...op });
  const pendente = () => { const q = alvo(); return TODAS.some(o => q[o[0]] !== (naHora(o) ? op[o[0]] : boot[o[0]])); };
  function gravar() { try { localStorage.setItem('elyOpc', JSON.stringify(toque)); localStorage.setItem('elyGrafico', 'opcional'); } catch (_) {} }
  function mudar(o, v) {
    provar();
    if (Cena.modo !== 'opcional') { toque = {}; for (const x of TODAS) if (op[x[0]] !== montar(Cena.nivel, null)[x[0]]) toque[x[0]] = op[x[0]]; toque.visual = op.visual; toque.motor = op.motor; Cena.modo = 'opcional'; cb.opcional(); }
    toque[o[0]] = v; quer = montar(base(), toque); gravar(); ms = null; if (el) el.querySelector('.gvRes').textContent = '';
    if (base() === Cena.nivel) for (const x of TODAS) if (naHora(x) && op[x[0]] !== quer[x[0]]) { op[x[0]] = quer[x[0]]; cb.vivo(x[0], op[x[0]]); }
    pintar();
  }
  // o que depende de outra opção desligada não pesa
  const vale = (id, q) => !(id === 'nuvQual' && q.nuvens !== 'volume' || /^nuv(Qtd|Perto)$/.test(id) && q.nuvens !== 'leves' || /^(metal|alcance|sombraLuz)$/.test(id) && !q.tracado || id === 'espelho' && !q.tracado && !q.cantos), pesa = (o, q) => vale(o[0], q) ? o[5](q[o[0]]) || 0 : 0;
  const peso = q => { let s = 0; for (const o of TODAS) s += pesa(o, q); return Math.max(4, Math.min(100, Math.round(s / 1.36))); };
  const demais = () => peso(alvo()) > { desempenho: 24, medio: 52, ultra: 101 }[Cena.capaz], AVISO = 'Isto é pesado demais para este aparelho e pode travar o navegador. Se travar, abra o jogo de novo: o gráfico anterior volta sozinho.';
  const novo = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
  function criar() {
    el = document.getElementById('tAvancado'); const topo = novo('div', 'gvTopo'), m = novo('div', 'gvPeso'); topo.append(novo('b', 'gvModo'), novo('small', 'pinfo gvFps'));
    m.append(novo('span', '', 'Peso'), novo('i'), novo('b')); m.querySelector('i').append(novo('u')); topo.append(m); const med = novo('button', 'tbtn gvMedir', 'Medir neste aparelho'); med.onclick = medir; topo.append(med, novo('small', 'pinfo gvRes')); el.append(topo);
    for (const [nome, l] of GRUPOS) { el.append(novo('h3', '', nome)); for (const o of l) { const d = novo('div', 'gv'), t = novo('div', 'gvT'), s = novo('div', 'pseg'); d.dataset.id = o[0]; d.setAttribute('role', 'group'); d.setAttribute('aria-label', o[1]); { const n = novo('b', '', o[1]); if (o[3].some(x => o[5](x[0]))) { const m = novo('span', 'gvm'); for (let i = 0; i < 5; i++) m.append(novo('i')); n.append(m); } n.append(novo('em')); t.append(n, novo('small', '', o[2])); }
      for (const [v, r] of o[3]) { const b = novo('button', 'tbtn', r); b.onclick = () => mudar(o, v); b._v = v; s.append(b); } d.append(t, s); el.append(d); } }
    const p = novo('button', 'tbtn pbtn', 'Voltar o resto ao padrão'); p.onclick = () => { if (Cena.modo !== 'opcional') return; for (const k of ['elyCam', 'elyRaios']) try { localStorage.removeItem(k); } catch (_) {} toque = { visual: toque.visual, motor: toque.motor }; mudar(TODAS[0], toque.visual); }; el.append(p);
    const f = novo('div', 'gvFim'), a = novo('button', 'tbtn', 'Recarregar para aplicar'); a.onclick = () => { if (demais() && !a._ok) { a._ok = true; a.textContent = 'Aplicar assim mesmo'; el.querySelector('.gvFim small').textContent = AVISO; return; } a.textContent = 'Aplicando…'; provar(); cb.recarregar(); }; f.append(novo('small', '', 'Algumas mudanças entram quando o jogo recarrega.'), a); el.append(f);
  }
  // CUSTO REAL: com o jogo parado atrás do menu, desenha a mesma imagem com e sem cada parte e espera a placa terminar (readPixels).
  // cb.partes(): { id: tira() -> repõe() } · resultado em ms por quadro; some quando algo muda, porque deixa de valer.
  let ms = null, medindo = false;
  async function medir() {
    const B = el.querySelector('.gvMedir'), R = el.querySelector('.gvRes'); if (medindo) return; if (!cb.jogando()) { R.textContent = 'Comece a voar e abra este menu pela pausa para medir.'; return; }
    medindo = true; ms = {}; B.disabled = true; const P = Object.entries(cb.partes()), um = async () => { const a = performance.now(); await cb.desenhar(); return performance.now() - a; }, meio = l => l.sort((a, b) => a - b)[l.length >> 1], folego = () => new Promise(r => setTimeout(r, 30)); let todo = 0, i = 0;
    try { for (let k = 0; k < 3; k++) await um(); todo = meio([await um(), await um(), await um(), await um(), await um()]);
      for (const [id, tira] of P) { if (!el.offsetParent) break; B.textContent = 'Medindo… ' + Math.round(100 * i++ / P.length) + '%'; await folego(); const n = todo > 120 ? 3 : 7, com = [], sem = []; await um(); for (let k = 0; k < n; k++) com.push(await um()); const volta = tira(); try { await um(); await um(); for (let k = 0; k < n; k++) sem.push(await um()); } finally { volta(); } await um(); for (let k = 0; k < n; k++) com.push(await um()); ms[id] = Math.max(0, meio(com) - meio(sem)); }
      R.textContent = 'Imagem inteira: ' + todo.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' ms por quadro, neste lugar. Menos é melhor: 16,7 ms dão 60 FPS.';
    } finally { medindo = false; quadroT = performance.now(); lentos = 0; B.disabled = false; B.textContent = 'Medir de novo'; pintar(); }
  }
  function pintar() {
    if (!el) criar(); const q = alvo(), B = q.motor ? 'ultra' : 'medio', P = (s, t) => { const e = el.querySelector(s); if (e.textContent !== t) e.textContent = t; }, k = peso(q);
    P('.gvModo', Cena.modo === 'opcional' ? 'Opcional' : 'Mude algo para criar o seu'); P('.gvFps', Cena.modo === 'opcional' ? 'O gráfico fica do seu jeito: nada muda sozinho.' : 'O jogo passa para o modo Opcional e para de se ajustar sozinho.');
    P('.gvPeso b', k < 25 ? 'Leve' : k < 50 ? 'Médio' : k < 78 ? 'Pesado' : 'Muito pesado'); const u = el.querySelector('.gvPeso u'); u.style.width = k + '%'; u.style.background = k < 25 ? '#5fe08a' : k < 50 ? '#44ddff' : k < 78 ? '#ffc64a' : '#ff7a6a';
    for (const o of TODAS) { const d = el.querySelector('[data-id="' + o[0] + '"]'), x = o[6], ok = pode(x && x.so, B) && vale(o[0], q) && !(/^(bloom|camera|cantos)$/.test(o[0]) && !tem2);
      const w = pesa(o, q), nb = w ? Math.min(5, Math.ceil(w / 3.5)) : 0, bar = d.querySelector('.gvm'); if (bar) { bar.title = 'Peso'; bar.dataset.n = nb; [...bar.children].forEach((b, i) => b.classList.toggle('on', i < nb)); }
      { const e = d.querySelector('em'), x = ms && ms[o[0]] !== undefined ? ms[o[0]].toLocaleString(Idioma.lang === 'pt' ? 'pt-BR' : Idioma.lang, { maximumFractionDigits: 1, minimumFractionDigits: 1 }) + ' ms' : ''; if (e.textContent !== x) e.textContent = x; }
      d.classList.toggle('fora', !ok); const s = d.querySelector('small'), tx = pode(x && x.so, B) ? o[2] : x.so === 'pc' ? 'Só na renderização avançada, em computador.' : 'Só na renderização avançada.'; if (s.textContent !== tx) s.textContent = tx;
      for (const b of d.querySelectorAll('button')) { const on = b._v === q[o[0]]; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.disabled = !ok || b._v === 'volume' && !pode('pc', B); } }
    const f = el.querySelector('.gvFim'), a = f.querySelector('button'); a._ok = false; a.textContent = 'Recarregar para aplicar'; f.querySelector('small').textContent = demais() ? AVISO : 'Algumas mudanças entram quando o jogo recarrega.'; f.classList.toggle('on', pendente()); f.classList.toggle('risco', demais());
  }
  return { conferir, provar, quadro, passe() { saindo = true; try { sessionStorage.setItem('elyPasse', String(Date.now())); } catch (_) {} }, get saindo() { return saindo; }, get emProva() { return !!prova; }, voltarAntes, NIVEIS, op, iniciar, base: () => { toque = ler(); return base(); }, salvo: () => lsv('elyOpc') !== null, mostrar() { quer = Cena.modo === 'opcional' ? montar(base(), toque) : { ...op }; pintar(); }, ligar(c) { cb = c; }, peso: () => peso(op) };
})();
