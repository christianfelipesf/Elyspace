'use strict';
/* ============================================================
   MÓDULO: Teste do aparelho (menu Testes → "Testar desempenho")
   Uns 3 minutos, sozinho. 1) CENAS PESADAS: a nave fica parada na mata, na cidade à noite, no mar, na tempestade, entre explosões e com
   tudo junto; cada uma dá o FPS, a pior travada e o tempo da placa de vídeo. 2) Parada, desliga UMA parte de cada vez, para saber o que
   pesa NESTE aparelho: duas vezes, em ordens opostas, porque o aparelho esquenta e o FPS oscila. No fim mostra o resultado e o que mudar
   nos gráficos, e baixa um JSON com tudo: aparelho, bateria, cada quadro, tempo por módulo, camadas do HUD e inventário da cena.
   ============================================================ */
const Teste = (() => {
  const { ren, scene } = Cena, T_ASSENTA = 300, T_MEDE = 900;
  let rodando = false, parar = false;
  const r1 = x => Math.round(x * 10) / 10, seguro = (f, d = null) => { try { return f(); } catch (e) { return d === null ? 'erro: ' + e.message : d; } };
  const H = s => s + '{visibility:hidden!important}' + s.split(',').map(x => x + ' *').join(',') + '{visibility:hidden!important}';
  // objetos 3D: escondidos pela camada (layers), que o jogo não mexe — ele mexe no visible a cada quadro
  function some(f) { const m = []; scene.traverse(o => { if (!o.isLight && f(o)) { m.push(o, o.layers.mask); o.layers.mask = 0; } }); return () => { for (let i = 0; i < m.length; i += 2) m[i].layers.mask = m[i + 1]; }; }
  const mats = o => [].concat(o.material || []);
  const transp = o => mats(o).some(m => m.transparent);
  const res = v => () => { const a = ren.getPixelRatio(); ren.setPixelRatio(v); return () => ren.setPixelRatio(a); };
  // cada parte: [nome, css, liga() -> desliga()]
  const PARTES = [
    ['tudo ligado', ''],
    ['sem HUD nenhum', H('body>*:not(canvas):not(#teste)')],
    ['sem painéis de texto', H('#hud,#tempo,#alerta,#boost,#rank,#feed,#fen')],
    ['sem seta e radar', H('#ar,#radar')],
    ['sem botões', H('#tc,#b,#quick')],
    ['HUD no estilo antigo', '', () => { const c = document.documentElement.classList, t = c.contains('leve'); c.remove('leve'); return () => t && c.add('leve'); }],
    ['resolução 0,3', '', res(.3)],
    ['resolução 1,5', '', res(1.5)],
    ['sem 3D nenhum', '', () => { scene.visible = false; return () => { scene.visible = true; }; }],
    ['sem o chão', '', () => some(o => o === Espaco.terra || o.userData.chao)],
    ['sem árvores e prédios', '', () => some(o => o.isInstancedMesh && !transp(o))],
    ['sem nuvens', '', () => { const g = new Set(); for (const n of [Espaco.nuvensTerra, NuvLeve.L.m, NuvLeve.L.bolotas.m]) n.traverse(o => g.add(o)); return some(o => g.has(o)); }],
    ['sem céu e atmosfera', '', () => some(o => o.isMesh && transp(o) && o.geometry.parameters && o.geometry.parameters.radius > 500)],
    ['sem a nave', '', () => { const g = new Set(); Heroi.grupo.traverse(o => g.add(o)); return some(o => g.has(o)); }],
    ['sem os anéis', '', () => { const g = new Set(); Aneis.lista.forEach(r => r.m.traverse(o => g.add(o))); return some(o => g.has(o)); }],
    ['sem partículas e brilhos', '', () => some(o => o.isPoints || o.isSprite)],
    ['sem nada transparente (menos o chão)', '', () => some(o => transp(o) && !o.userData.chao)],
    ['material simples em tudo', '', () => { const m = new THREE.MeshBasicMaterial({ color: 0x6688aa }); scene.overrideMaterial = m; return () => { scene.overrideMaterial = null; m.dispose(); }; }],
    ['anéis sendo coletados', '', () => { let i = 0; const f = () => Feedback.acerto('#44ddff', 1, i++ % 3 === 0, i), t = setInterval(f, 450); f(); return () => clearInterval(t); }],
    ['chovendo', '', () => { Espaco.forcarClima(1, false); return () => Espaco.forcarClima(null); }, 1800],
    ['tempestade sem as gotas', '', () => { Espaco.forcarClima(1, false); const v = some(o => o === Clima.chuva); return () => { v(); Espaco.forcarClima(null); }; }, 1800],
    ['nevando', '', () => { Espaco.forcarClima(1, true); return () => Espaco.forcarClima(null); }, 1800],
    ['sem mapa de sombra', '', () => Sombra.testar(false)],
    ['sem path tracing', '', () => Traco.pode && Traco.ligado ? Traco.testar(false) : null],
    ['sem nuvens volumétricas', '', () => Nuvens.on ? Nuvens.testar(false) : null],
    ['sem feixes entre as nuvens', '', () => Cena.ultra ? Feixes.testar(false) : null],
    ['sem feixes perto do chão', '', () => Cena.ultra && Feixes.perto ? Feixes.perto(false) : null],
    ['sem luz emitida', '', () => Traco.pode ? Emissao.testar(false) : null],
    ['sem câmera realista', '', () => Brilho.cam ? Brilho.cam(false) : null],
    ['sem texturas fotográficas', '', () => Pbr.testar ? Pbr.testar() : null],
    ['sem grama, folhas e pássaros', '', () => some(o => o.material && o.material.uniforms && o.material.uniforms.uVN)],
    ['sem som', '', () => { seguro(() => AudioFX.pausar(true)); return () => seguro(() => AudioFX.pausar(false)); }],
  ];
  // EXPLOSÕES em série na frente da nave: chama, fumaça e faísca enchendo a tela, sempre no mesmo desenho
  const explosoes = () => { let i = 0; const f = () => { const p = Debug.controle.frente(24 + i * 17 % 40, (i * 29 % 60) - 30, 3 + i * 7 % 16); i++; Faiscas.bola(p, null); Faiscas.estouro(p, 60, .08, 16); }, t = setInterval(f, 220); f(); return () => clearInterval(t); };
  // cada cena: [nome, lugar, hora, clima, liga() -> desliga(), ms a mais antes de medir]
  const CENAS = [
    ['Pousada na mata', 'mata', 10, 'céu limpo'],
    ['Cidade à noite', 'cidade', 21, 'céu limpo'],
    ['Mar no pôr do sol', 'mar', 17.5, 'céu limpo'],
    ['Tempestade', 'pesado', 14, 'tempestade', null, 2500],
    ['Explosões', 'pesado', 14, 'céu limpo', explosoes, 2500],
    ['Tudo junto', 'cidade', 17.5, 'tempestade', explosoes, 2500],
  ];
  // o que fazer quando uma parte pesa: [parte medida, opção dos Gráficos avançados, o que pôr nela]
  const DICAS = [
    ['sem path tracing', 'Path tracing', 'Desligado'], ['sem nuvens volumétricas', 'Tipo de nuvem', 'Leves'], ['sem mapa de sombra', 'Sombras', 'Médio'],
    ['sem texturas fotográficas', 'Texturas de foto', 'Desligado'], ['sem grama, folhas e pássaros', 'Grama e pedras soltas', 'Perto'], ['sem árvores e prédios', 'Árvores e prédios', 'Médio'], ['sem câmera realista', 'Câmera realista', 'Desligado'],
  ];
  // o Sol, as peças e o chão chegam aos poucos: espera nada faltar por 40 quadros seguidos
  async function assentar(max) { const t = performance.now(); let ok = 0; while (ok < 40 && performance.now() - t < max && !parar) { await quadro(); Debug.controle.manter(); ok = Debug.controle.falta() ? 0 : ok + 1; } return ok >= 40; }
  const visto = new Set();
  async function levar(c) { const K = Debug.controle; K.levar(c[1], c[2], c[3]); let ok = await assentar(12000); if (!visto.has(c[1]) && !parar) { visto.add(c[1]); K.vaga(c[1]); K.levar(c[1], c[2], c[3]); ok = await assentar(8000); } return ok; }
  const quadro = () => new Promise(ok => requestAnimationFrame(ok));
  const espera = async ms => { const t = performance.now(); while (performance.now() - t < ms && !parar) await quadro(); };

  // tempo de JS de cada quadro: usa os mesmos ganchos do painel de debug
  let ini = 0, jsQ = 0;
  function ganchos(on) { for (const k of ['ini', 'fim']) { if (on) { const f = Debug[k]; Debug[k] = function (...a) { if (k === 'ini') ini = performance.now(); const r = f.apply(this, a); if (k === 'fim') jsQ = performance.now() - ini; return r; }; Debug[k].orig = f; } else if (Debug[k].orig) Debug[k] = Debug[k].orig; } }
  async function medir(ms) {
    const dt = [], js = [], gpu = Debug.medirGpu(true) || []; let ant = await quadro(); const t0 = ant;
    while (ant - t0 < ms && !parar) { const t = await quadro(); dt.push(r1(t - ant)); js.push(r1(jsQ)); ant = t; Debug.controle.manter(); }
    const gp = [...gpu].sort((a, b) => a - b); Debug.medirGpu(false);
    const o = [...dt].sort((a, b) => a - b), s = o.reduce((a, b) => a + b, 0) || 1, I = ren.info.render;
    return { fps: r1(1000 * o.length / s), medianaMs: o[o.length >> 1] || 0, p95Ms: o[Math.floor(o.length * .95)] || 0, piorMs: o[o.length - 1] || 0, jsMs: r1(js.reduce((a, b) => a + b, 0) / (js.length || 1)), gpuMs: gp.length > 2 ? r1(gp[gp.length >> 1]) : null, draw: I.calls, tri: I.triangles, res: r1(ren.getPixelRatio() * 10) / 10, quadrosMs: dt, jsPorQuadro: js };
  }

  async function aparelho() {
    const n = navigator, gl = ren.getContext(), c = n.connection || {}, P = k => gl.getParameter(gl[k]);
    let bat = 'o navegador não informa', ua = null;
    try { const b = await n.getBattery(); bat = { nivel: Math.round(b.level * 100), carregando: b.charging }; } catch (_) {}
    try { ua = await n.userAgentData.getHighEntropyValues(['model', 'platform', 'platformVersion', 'architecture', 'fullVersionList']); } catch (_) {}
    return { ua: n.userAgent, modelo: ua, gpu: Cena.gpu || '', nucleos: n.hardwareConcurrency, ramGB: n.deviceMemory || null, bateria: bat, rede: c.effectiveType || null,
      dpr: devicePixelRatio, janela: innerWidth + 'x' + innerHeight, tela: screen.width + 'x' + screen.height, orientacao: seguro(() => screen.orientation.type), toque: Cena.coarse, telaCheia: !!document.fullscreenElement, menosMovimento: matchMedia('(prefers-reduced-motion:reduce)').matches,
      webgl: seguro(() => ({ versao: P('VERSION'), texturaMax: P('MAX_TEXTURE_SIZE'), precisao: ren.capabilities.precision, canvas: ren.domElement.width + 'x' + ren.domElement.height, atributos: gl.getContextAttributes(), extensoes: gl.getSupportedExtensions() })) };
  }
  // o que o navegador tem de compor por cima do jogo
  const camadas = () => [...document.body.querySelectorAll('*')].map(e => [e, getComputedStyle(e)]).filter(([e, s]) => !['SCRIPT', 'STYLE'].includes(e.tagName) && e.offsetWidth && s.display !== 'none' && (s.position === 'fixed' || s.willChange !== 'auto' || s.mixBlendMode !== 'normal' || s.filter !== 'none' || s.animationName !== 'none'))
    .slice(0, 80).map(([e, s]) => ({ el: e.id || String(e.className).slice(0, 30) || e.tagName, tam: e.offsetWidth + 'x' + e.offsetHeight, opacidade: s.opacity, visivel: s.visibility, z: s.zIndex, willChange: s.willChange, mistura: s.mixBlendMode, filtro: s.filter, sombra: s.boxShadow !== 'none', animacao: s.animationName }));
  function inventario() {
    const L = {}; scene.traverseVisible(o => { if (!o.geometry) return; const g = o.geometry, v = (g.index ? g.index.count : g.attributes.position ? g.attributes.position.count : 0), n = o.isInstancedMesh ? o.count : 1;
      const k = (o.type) + ' ' + mats(o).map(m => m.type + (m.transparent ? '+transp' : '') + (m.blending === 2 ? '+soma' : '')).join() + (o.name ? ' ' + o.name : ''); const x = L[k] || (L[k] = { objetos: 0, instancias: 0, ktri: 0 }); x.objetos++; x.instancias += n; x.ktri += o.isMesh || o.isSprite ? v * n / 3000 : 0; });
    return Object.entries(L).map(([tipo, x]) => ({ tipo, ...x, ktri: r1(x.ktri) })).sort((a, b) => b.ktri - a.ktri);
  }
  const guardado = () => { const o = {}; for (const k of ['elyGrafico', 'elyOpc', 'elyRes', 'elyRaios', 'elyCam', 'elyAutoNivel', 'elyResInutil', 'elyBoot', 'elyDebug']) o[k] = seguro(() => localStorage.getItem(k), ''); return o; };

  function painel() {
    const el = document.createElement('div'); el.id = 'teste'; el.innerHTML = '<b></b><i><u></u></i><button class="tbtn">Cancelar</button>'; document.documentElement.appendChild(el);
    const [t, barra, bt] = el.children; bt.onclick = () => { parar = true; };
    return { el, passo(txt, f) { t.textContent = txt; barra.firstChild.style.width = Math.round(f * 100) + '%'; } };
  }
  // o que o jogador lê no fim: a tabela das cenas, quem é o limite (placa ou processador) e o que mudar
  function conclusao(d) {
    const C = d.cenas || [], pior = C.reduce((a, b) => !a || b.fps < a.fps ? b : a, null), P = n => (d.partes.find(p => p.parte === n) || { medidas: [] }).medidas, base = P('tudo ligado'), dicas = []; if (!pior || !base.length) return { pior, dicas, limite: '' };
    // ganho em ms de desligar a parte: pela placa de vídeo quando ela informa (não esbarra no limite do monitor), senão pelo tempo do quadro. Só vale se ganhou nas duas voltas
    const val = (m, g) => g ? m.gpuMs : 1000 / m.fps, ganho = n => { const m = P(n), g = m.length && base.every(x => x.gpuMs) && m.every(x => x.gpuMs); if (m.length < 2 || base.length < 2) return 0; const q = m.map((x, i) => (val(base[i], g) - val(x, g)) / val(base[i], g)); return Math.min(...q); };
    for (const [n, op, por] of DICAS) { const k = ganho(n); if (k > .06) dicas.push({ op, por, ganho: Math.round(k * 100) }); } dicas.sort((a, b) => b.ganho - a.ganho);
    const kr = ganho('resolução 0,3'), js = pior.jsMs / (1000 / pior.fps), limite = pior.fps >= d.telaHz * .93 ? 'sobra' : js > .7 ? 'processador' : kr > .15 || pior.gpuMs > 700 / pior.fps ? 'placa' : '';
    if (kr > .2 && limite === 'placa') dicas.unshift({ op: 'Resolução', por: 'um nível abaixo', ganho: 0 }); return { pior: pior.cena, limite, dicas: dicas.slice(0, 4) };
  }
  const LIM = { sobra: 'Seu aparelho aguenta tudo: nem a pior cena caiu do limite da tela.', placa: 'Quem segura o FPS é a placa de vídeo.', processador: 'Quem segura o FPS é o processador: baixar a resolução quase não ajuda.' };
  function entregar(dados, el) {
    const txt = JSON.stringify(dados), nome = 'elyspace-teste-' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + '.json', url = URL.createObjectURL(new Blob([txt], { type: 'application/json' }));
    const baixar = () => { const a = document.createElement('a'); a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove(); };
    el.innerHTML = '<b>Teste pronto</b><div class="tR"></div><small></small><button class="tbtn">Baixar de novo</button><button class="tbtn">Fechar</button>'; el.className = 'fim';
    const [, tab, info, b1, b2] = el.children; info.textContent = nome + ' · ' + Math.round(txt.length / 1024) + ' KB. Envie esse arquivo no chat.';
    const pe = (t, k) => { const e = document.createElement(k || 'p'); e.textContent = t; tab.appendChild(e); return e; };
    if (dados.erro) pe('O teste parou com um erro. O arquivo explica.'); else if (dados.cenas && dados.cenas.length) { const t = document.createElement('table'), li = (a, k) => { const r = t.insertRow(); for (const x of a) { const e = document.createElement(k); e.textContent = x; r.appendChild(e); } return r; };
      li(['Cena', 'FPS', 'Pior travada', 'Placa'], 'th'); for (const c of dados.cenas) li([c.cena, Math.round(c.fps), Math.round(c.piorMs) + ' ms', c.gpuMs ? c.gpuMs + ' ms' : '–'], 'td').className = c.fps < 30 ? 'ruim' : c.fps < 50 ? 'meio' : ''; tab.appendChild(t);
      const c = dados.conclusao; if (LIM[c.limite]) pe(LIM[c.limite]); if (c.limite !== 'sobra' && c.dicas.length) { pe('O que mais ajuda nos Gráficos avançados:'); for (const x of c.dicas) pe(x.op + ' → ' + x.por + (x.ganho ? ' (' + x.ganho + '%)' : '')).className = 'dica'; }
      if (!dados.cenas.some(x => x.gpuMs)) pe('Este navegador não informa o tempo da placa.'); if (dados.limiteFps) pe('O limite de FPS foi desligado só durante o teste.'); }
    b1.onclick = baixar; b2.onclick = () => { el.remove(); URL.revokeObjectURL(url); }; baixar();
  }

  async function rodar() {
    if (rodando) return; if (!Debug.controle || !Debug.controle.pronto()) { Boosts.mostrar('comece a voar antes de testar'); return; }
    rodando = true; parar = false; Debug.testando = true;
    const longas = [], P = painel(), st = document.createElement('style'), ligado = Debug.on, pr0 = ren.getPixelRatio(), R = PARTES.map(() => []), t0 = performance.now(); let obs = null, desfaz = null, fundo = false, dados = null; const cenas = [], lim0 = Cena.op.fps; Cena.op.fps = 0; visto.clear();
    const esc = () => { if (document.hidden) { fundo = parar = true; } }; document.addEventListener('visibilitychange', esc);
    try { obs = new PerformanceObserver(l => { for (const e of l.getEntries()) longas.push([Math.round(e.startTime - t0), Math.round(e.duration)]); }); obs.observe({ entryTypes: ['longtask'] }); } catch (_) {}
    document.head.appendChild(st);
    try {
      const antes = { relatorio: seguro(() => JSON.parse(Debug.relatorio())), resolucao: pr0 }, disp = await aparelho();
      Debug.controle.comecar(); Debug.ligar(false); ganchos(true);
      P.passo('Medindo o voo normal…', 0); await espera(1500); const inicio = await medir(4000), cam = camadas(), inv = inventario(), ordem = PARTES.map((_, i) => i), total = PARTES.length * 2, pes = Debug.controle.cenas(); let n = 0;
      if (pes) { for (const c of CENAS) { if (parar) break; P.passo('Cena pesada: ' + c[0], cenas.length / CENAS.length * .4); const ok = await levar(c); if (parar) break; desfaz = c[4] ? c[4]() : null; await espera(c[5] || 800); const m = await medir(5000); if (desfaz) desfaz(); desfaz = null; if (!parar) cenas.push({ cena: c[0], ...m, carregou: ok, parada: Debug.controle.parada() }); }
        if (!parar) { P.passo('Voltando para comparar as partes…', .4); await levar(['', 'pesado', 14, 'céu limpo']); await espera(2500); } }
      for (const lista of [ordem, [...ordem].reverse()]) for (const i of lista) {
        if (parar) break; P.passo('Testando ' + (++n) + ' de ' + total + ': ' + PARTES[i][0], (pes ? .4 : 0) + n / (total + 3) * (pes ? .55 : .95));
        st.textContent = PARTES[i][1]; desfaz = PARTES[i][2] ? PARTES[i][2]() : null; if (PARTES[i][2] && !desfaz) { st.textContent = ''; continue; } /* desligada neste gráfico: nada a medir */ await espera(PARTES[i][3] || T_ASSENTA); R[i].push({ emS: r1((performance.now() - t0) / 1000), ...await medir(T_MEDE) });
        if (desfaz) desfaz(); desfaz = null; st.textContent = '';
      }
      P.passo('Medindo o tempo de cada módulo…', .95); Debug.ligar(true); st.textContent = '#dbg{display:none!important}'; const fim = await medir(3500);
      const base = Math.min(...R[0].map(x => x.fps)), resumo = PARTES.map((p, i) => ({ parte: p[0], fps: R[i].map(x => x.fps), medianaMs: R[i].map(x => x.medianaMs), jsMs: R[i].map(x => x.jsMs), gpuMs: R[i].map(x => x.gpuMs) }));
      dados = { tipo: 'elyspace-teste', versao: 3, comoLer: 'cenas = situações pesadas com a nave parada (gpuMs = tempo da placa por quadro). resumo = cada parte desligada, medida 2 vezes em ordens opostas; compare o FPS com "tudo ligado". Se subir nas duas, aquela parte pesa. jsMs alto = processador; jsMs baixo com quadro longo = placa de vídeo ou navegador.', quando: new Date().toISOString(), completo: !parar, interrompidoEmSegundoPlano: fundo, grafico: { nivel: Cena.nivel, modo: Cena.modo, prMax: Cena.prMax, resolucaoFixa: Cena.resFixa, pathTracing: Traco.ligado, vigiaAliviou: Vigia.alivio }, aparelho: disp, guardado: guardado(), cenas, telaHz: Math.max(30, ...[inicio, ...R.flat(), ...cenas].map(x => x.fps)), limiteFps: lim0 || 0, resumo, menorFpsTudoLigado: base, vooInicio: inicio, vooFimComModulos: fim, partes: PARTES.map((p, i) => ({ parte: p[0], medidas: R[i] })), travadasMs: (PerformanceObserver.supportedEntryTypes || []).includes('longtask') ? longas : 'este navegador não informa (veja piorMs)', camadasHUD: cam, cena: inv, memoria: { ...ren.info.memory, programas: ren.info.programs.length, heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null }, relatorioAntes: antes, relatorioDepois: seguro(() => JSON.parse(Debug.relatorio())) }; dados.conclusao = conclusao(dados);
    } catch (e) { Debug.er('teste: ' + e.message); dados = { tipo: 'elyspace-teste', erro: e.message, pilha: String(e.stack).slice(0, 800), relatorio: seguro(() => Debug.relatorio()) }; }
    finally { Cena.op.fps = lim0; Debug.medirGpu(false); if (desfaz) seguro(desfaz); st.remove(); ganchos(false); Debug.ligar(ligado); if (obs) obs.disconnect(); document.removeEventListener('visibilitychange', esc); if (ren.getPixelRatio() !== pr0) ren.setPixelRatio(pr0); Debug.controle.terminar(); Debug.testando = false; rodando = false; }
    if (parar && !fundo) P.el.remove(); else entregar(dados, P.el); // cancelado pelo botão: não baixa nada
  }
  return { rodar, get rodando() { return rodando; } };
})();
