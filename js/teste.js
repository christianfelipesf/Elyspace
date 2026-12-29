'use strict';
/* ============================================================
   MÓDULO: Teste do aparelho (menu Testes → "Testar desempenho")
   Joga sozinho por ~1 min e meio (piloto automático, tempo congelado) e desliga UMA parte de cada vez, para medir o que pesa NESTE
   aparelho. Cada parte é medida duas vezes, em ordens opostas, porque o aparelho esquenta e o FPS oscila. No fim baixa um JSON
   com tudo: aparelho, bateria, cada quadro medido, tempo por módulo, camadas do HUD e inventário da cena.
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
    ['sem path tracing', '', () => Traco.pode ? Traco.testar(false) : null],
    ['sem nuvens volumétricas', '', () => Nuvens.testar(false)],
    ['sem feixes entre as nuvens', '', () => Feixes.testar(false)],
    ['sem feixes perto do chão', '', () => Feixes.perto ? Feixes.perto(false) : null],
    ['sem luz emitida', '', () => Traco.pode ? Emissao.testar(false) : null],
    ['sem câmera realista', '', () => Brilho.cam ? Brilho.cam(false) : null],
    ['sem texturas fotográficas', '', () => Pbr.testar ? Pbr.testar() : null],
    ['sem grama, folhas e pássaros', '', () => some(o => o.material && o.material.uniforms && o.material.uniforms.uVN)],
    ['sem som', '', () => { seguro(() => AudioFX.pausar(true)); return () => seguro(() => AudioFX.pausar(false)); }],
  ];
  const quadro = () => new Promise(ok => requestAnimationFrame(ok));
  const espera = async ms => { const t = performance.now(); while (performance.now() - t < ms && !parar) await quadro(); };

  // tempo de JS de cada quadro: usa os mesmos ganchos do painel de debug
  let ini = 0, jsQ = 0;
  function ganchos(on) { for (const k of ['ini', 'fim']) { if (on) { const f = Debug[k]; Debug[k] = function (...a) { if (k === 'ini') ini = performance.now(); const r = f.apply(this, a); if (k === 'fim') jsQ = performance.now() - ini; return r; }; Debug[k].orig = f; } else if (Debug[k].orig) Debug[k] = Debug[k].orig; } }
  async function medir(ms) {
    const dt = [], js = []; let ant = await quadro(); const t0 = ant;
    while (ant - t0 < ms && !parar) { const t = await quadro(); dt.push(r1(t - ant)); js.push(r1(jsQ)); ant = t; Debug.controle.manter(); }
    const o = [...dt].sort((a, b) => a - b), s = o.reduce((a, b) => a + b, 0) || 1, I = ren.info.render;
    return { fps: r1(1000 * o.length / s), medianaMs: o[o.length >> 1] || 0, p95Ms: o[Math.floor(o.length * .95)] || 0, piorMs: o[o.length - 1] || 0, jsMs: r1(js.reduce((a, b) => a + b, 0) / (js.length || 1)), draw: I.calls, tri: I.triangles, res: r1(ren.getPixelRatio() * 10) / 10, quadrosMs: dt, jsPorQuadro: js };
  }

  async function aparelho() {
    const n = navigator, gl = ren.getContext(), c = n.connection || {}, P = k => gl.getParameter(gl[k]);
    let bat = 'o navegador não informa', ua = null;
    try { const b = await n.getBattery(); bat = { nivel: Math.round(b.level * 100), carregando: b.charging }; } catch (_) {}
    try { ua = await n.userAgentData.getHighEntropyValues(['model', 'platform', 'platformVersion', 'architecture', 'fullVersionList']); } catch (_) {}
    return { ua: n.userAgent, modelo: ua, gpu: Cena.gpu || '', meiaPrecisao: typeof PlacaGpu !== 'undefined' && PlacaGpu.placa ? !!PlacaGpu.meia : null, nucleos: n.hardwareConcurrency, ramGB: n.deviceMemory || null, bateria: bat, rede: c.effectiveType || null,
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
  function entregar(dados, el) {
    const txt = JSON.stringify(dados), nome = 'elyspace-teste-' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + '.json', url = URL.createObjectURL(new Blob([txt], { type: 'application/json' }));
    const baixar = () => { const a = document.createElement('a'); a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove(); };
    el.innerHTML = '<b>Teste pronto</b><small></small><button class="tbtn">Baixar de novo</button><button class="tbtn">Fechar</button>'; el.className = 'fim';
    const [, info, b1, b2] = el.children; info.textContent = nome + ' · ' + Math.round(txt.length / 1024) + ' KB. Envie esse arquivo no chat.';
    b1.onclick = baixar; b2.onclick = () => { el.remove(); URL.revokeObjectURL(url); }; baixar();
  }

  async function rodar() {
    if (rodando) return; if (!Debug.controle || !Debug.controle.pronto()) { Boosts.mostrar('comece a voar antes de testar'); return; }
    rodando = true; parar = false; Debug.testando = true;
    const longas = [], P = painel(), st = document.createElement('style'), ligado = Debug.on, pr0 = ren.getPixelRatio(), R = PARTES.map(() => []), t0 = performance.now(); let obs = null, desfaz = null, fundo = false, dados = null;
    const esc = () => { if (document.hidden) { fundo = parar = true; } }; document.addEventListener('visibilitychange', esc);
    try { obs = new PerformanceObserver(l => { for (const e of l.getEntries()) longas.push([Math.round(e.startTime - t0), Math.round(e.duration)]); }); obs.observe({ entryTypes: ['longtask'] }); } catch (_) {}
    document.head.appendChild(st);
    try {
      const antes = { relatorio: seguro(() => JSON.parse(Debug.relatorio())), resolucao: pr0 }, disp = await aparelho();
      Debug.controle.comecar(); Debug.ligar(false); ganchos(true);
      P.passo('Medindo o voo normal…', 0); await espera(1500); const inicio = await medir(5000), cam = camadas(), inv = inventario(), ordem = PARTES.map((_, i) => i), total = PARTES.length * 2; let n = 0;
      for (const lista of [ordem, [...ordem].reverse()]) for (const i of lista) {
        if (parar) break; P.passo('Testando ' + (++n) + ' de ' + total + ': ' + PARTES[i][0], n / (total + 3));
        st.textContent = PARTES[i][1]; desfaz = PARTES[i][2] ? PARTES[i][2]() : null; await espera(PARTES[i][3] || T_ASSENTA); R[i].push({ emS: r1((performance.now() - t0) / 1000), ...await medir(T_MEDE) });
        if (desfaz) desfaz(); desfaz = null; st.textContent = '';
      }
      P.passo('Medindo o tempo de cada módulo…', .95); Debug.ligar(true); st.textContent = '#dbg{display:none!important}'; const fim = await medir(3500);
      const base = Math.min(...R[0].map(x => x.fps)), resumo = PARTES.map((p, i) => ({ parte: p[0], fps: R[i].map(x => x.fps), medianaMs: R[i].map(x => x.medianaMs), jsMs: R[i].map(x => x.jsMs) }));
      dados = { tipo: 'elyspace-teste', versao: 2, comoLer: 'resumo = cada parte desligada, medida 2 vezes em ordens opostas; compare o FPS com "tudo ligado". Se subir nas duas, aquela parte pesa. jsMs alto = processador; jsMs baixo com quadro longo = placa de vídeo ou navegador.', quando: new Date().toISOString(), completo: !parar, interrompidoEmSegundoPlano: fundo, grafico: { nivel: Cena.nivel, modo: Cena.modo, prMax: Cena.prMax, resolucaoFixa: Cena.resFixa, pathTracing: Traco.ligado, vigiaAliviou: Vigia.alivio }, aparelho: disp, guardado: guardado(), resumo, menorFpsTudoLigado: base, vooInicio: inicio, vooFimComModulos: fim, partes: PARTES.map((p, i) => ({ parte: p[0], medidas: R[i] })), travadasMs: (PerformanceObserver.supportedEntryTypes || []).includes('longtask') ? longas : 'este navegador não informa (veja piorMs)', camadasHUD: cam, cena: inv, memoria: { ...ren.info.memory, programas: ren.info.programs.length, heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null }, relatorioAntes: antes, relatorioDepois: seguro(() => JSON.parse(Debug.relatorio())) };
    } catch (e) { Debug.er('teste: ' + e.message); dados = { tipo: 'elyspace-teste', erro: e.message, pilha: String(e.stack).slice(0, 800), relatorio: seguro(() => Debug.relatorio()) }; }
    finally { if (desfaz) seguro(desfaz); st.remove(); ganchos(false); Debug.ligar(ligado); if (obs) obs.disconnect(); document.removeEventListener('visibilitychange', esc); if (ren.getPixelRatio() !== pr0) ren.setPixelRatio(pr0); Debug.controle.terminar(); Debug.testando = false; rodando = false; }
    if (parar && !fundo) P.el.remove(); else entregar(dados, P.el); // cancelado pelo botão: não baixa nada
  }
  return { rodar, get rodando() { return rodando; } };
})();
