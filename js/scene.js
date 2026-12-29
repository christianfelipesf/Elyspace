'use strict';
/* ============================================================
   MÓDULO: Cena — renderer, câmera, luz ambiente via cores
   ============================================================ */
const Cena = (() => {
  const coarse = matchMedia('(pointer:coarse)').matches; // celular/tablet
  // GRÁFICOS (menu de pausa, Esc): 'auto' | 'ultra' | 'medio' | 'desempenho', guardado no aparelho.
  // AUTO: começa pelo que o aparelho aguenta (detecção abaixo) e o jogo corrige pelo FPS real (game.js): o nível
  // aprendido fica guardado em 'elyAutoNivel'. Forçar por URL: ?q=ultra | ?q=medio | ?q=desempenho (?q=normal = médio).
  const ls = k => { try { return localStorage.getItem(k); } catch (_) { return null; } };
  const NIVEIS = ['desempenho', 'medio', 'ultra']; // do mais leve ao mais bonito
  const travouNovo = !new URLSearchParams(location.search).has('q') && Grafico.conferir(); // o gráfico recém-escolhido travou o jogo: o anterior já voltou
  let qp = new URLSearchParams(location.search).get('q'); if (qp === 'normal') qp = 'medio';
  let modo = NIVEIS.includes(qp) || qp === 'opcional' ? qp : (['auto', 'opcional', ...NIVEIS].includes(ls('elyGrafico')) ? ls('elyGrafico') : 'auto'); // 'opcional': gráficos avançados (grafico.js); nada se ajusta sozinho
  const opBase = modo === 'opcional' ? Grafico.base() : '', opSer = modo === 'opcional' ? (() => { try { return JSON.parse(ls('elyOpc')).serrilhado; } catch (_) {} })() : undefined; // o serrilhado se decide ao criar o canvas
  // celular: canvas opaco (sem transparência), para o navegador não precisar misturar a tela inteira com o fundo
  if (coarse) document.documentElement.classList.add('leve'); // HUD leve (style.css)
  const opaco = (() => { if (!coarse) return {}; const canvas = document.createElement('canvas'), context = canvas.getContext('webgl2', { alpha: false, depth: true, stencil: false, antialias: opSer > 0, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' }); return context ? { canvas, context } : {}; })();
  const suave = opSer !== undefined ? !!opSer : !coarse && opBase !== 'desempenho' && !(modo === 'desempenho' || (modo === 'auto' && ls('elyAutoNivel') === 'desempenho'));
  // WEBGPU (webgpu.js): se a placa já respondeu, o three.js desenha por ela; senão, WebGL 2 como sempre
  if (typeof PlacaGpu !== 'undefined' && PlacaGpu.placa) { const canvas = document.createElement('canvas'); canvas.style.display = 'block'; Object.assign(opaco, { canvas, context: PlacaGpu.contexto(canvas, { antialias: suave, alpha: !coarse }) }); }
  const ren = new THREE.WebGLRenderer({ ...opaco, antialias: suave, powerPreference: 'high-performance' });
  if (ren.getContext().webgpu) PlacaGpu.acelera(ren); // chão gravado na placa (webgpu.js)
  Protege.ligar(ren.getContext()); // todo shader passa por protege.js antes de compilar
  // capacidade: PC forte (8+ núcleos, WebGL2, placa que não é de software/integrada básica) aguenta o ULTRA
  const gpu = (() => { try { const gl = ren.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info'); return ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : ''; } catch (_) { return ''; } })();
  const fraco = /swiftshader|llvmpipe|software|microsoft basic/i.test(gpu) || (navigator.hardwareConcurrency || 4) <= 2 || (navigator.deviceMemory || 4) <= 2; // sem placa de vídeo de verdade ou muito fraco
  const capaz = fraco ? 'desempenho' : !coarse && ren.capabilities.isWebGL2 && (navigator.hardwareConcurrency || 4) >= 8 && !/swiftshader|llvmpipe|software|microsoft basic|intel\(r\) (hd|uhd) graphics/i.test(gpu) ? 'ultra' : 'medio';
  const aprendido = ls('elyAutoNivel');
  const nivel0 = opBase || (modo !== 'auto' ? modo : (NIVEIS.includes(aprendido) && NIVEIS.indexOf(aprendido) <= NIVEIS.indexOf(capaz) ? aprendido : capaz));
  // ARRANQUE: a marca só é apagada depois de 3 s desenhando (vigia.js). Se ela ficou de duas aberturas seguidas, o jogo
  // travou antes de abrir: começa num nível mais leve em vez de travar de novo.
  let avisoBoot = travouNovo ? 'o gráfico novo travou: voltou o anterior' : '', falhas = 0, rebaixou = false; { const a = String(ls('elyBoot') || '').split(':'); if (a[0] === nivel0) falhas = (+a[1] || 0) + 1; }
  const nivel = falhas >= 2 && !qp ? NIVEIS[Math.max(0, NIVEIS.indexOf(nivel0) - 1)] : nivel0;
  const caiu = falhas >= 2 && !qp && modo === 'opcional'; // o conjunto do jogador travou duas vezes ao abrir: volta a um nível pronto (o que ele montou continua guardado)
  try { if (nivel !== nivel0 || caiu) { rebaixou = true; avisoBoot = 'o jogo travou ao abrir: gráfico reduzido'; localStorage.setItem(modo === 'auto' ? 'elyAutoNivel' : 'elyGrafico', nivel); falhas = 0; } if (!document.hidden) localStorage.setItem('elyBoot', nivel + ':' + falhas); } catch (_) {}
  if (caiu) modo = nivel; const op = Grafico.iniciar(nivel, modo === 'opcional', ren.capabilities.isWebGL2);
  const ultra = nivel === 'ultra', cru = op.visual === 'cartoon', lite = coarse || cru && !ultra; // cru: DESEMPENHO — sombreamento simples, sem detalhe fino // lite: menos detalhe (planetas, partículas, paisagem)
  const dpr = window.devicePixelRatio || 1;
  const prMax = ultra ? Math.min(2, Math.max(dpr, 1.5)) : cru ? Math.min(dpr, .85) : Math.min(dpr, 1.5); // desempenho: abaixo de 1× (imagem um pouco mais macia, bem mais leve) // ultra: até 2× (supersampling numa tela comum)
  // resolução escolhida pelo jogador, em fração da resolução real da tela (null = dinâmica); ver o menu de pausa
  // padrão: resolução fixa (PC em 100%; celular no máximo do nível, porque 100% de uma tela 2,6× são até 9 vezes mais pontos). A dinâmica só para quem ligar.
  const resLida = parseFloat(ls('elyRes')), resFixa = resLida >= .2 && resLida <= 2 ? resLida : ls('elyRes') === 'dinamica' && modo !== 'opcional' ? null : coarse ? Math.min(1, Math.max(.2, prMax / dpr)) : cru && /intel.*\b(hd graphics|gma)/i.test(gpu) ? .75 : ultra && dpr >= 1 ? .75 /* reconstruída no tamanho da tela (pos.js): quase metade dos pontos */ : 1; // Intel HD (PC de escritório) no Desempenho: 75%, quase metade dos pontos. A 100% uma HD 4400 fazia 14 a 18 FPS
  ren.setPixelRatio(resFixa ? resFixa * dpr : Math.min(prMax, coarse ? 1 : 1.5)); // celular começa leve; a resolução adaptativa sobe se sobrar
  const aniso = Math.min(op.filtro, ren.capabilities.getMaxAnisotropy()); // filtro de textura (nitidez vista de lado)
  const viewport = () => ({ w: Math.round(window.visualViewport?.width || innerWidth), h: Math.round(window.visualViewport?.height || innerHeight) });
  const vp = viewport();
  ren.setSize(vp.w, vp.h);
  // RECONSTRUÇÃO: enquanto brilho.js estiver ligado, o canvas fica do tamanho da tela mesmo com a cena desenhada menor (pos.js completa a diferença). Para o three o tamanho continua o da cena
  let recon = false; const poeTam = ren.setSize.bind(ren), poePr = ren.setPixelRatio.bind(ren), c0 = ren.domElement, tela = () => { const s = ren.getSize(new THREE.Vector2()), pr = ren.getPixelRatio(); if (!recon || pr >= dpr - .01) return; const W = Math.floor(s.x * dpr), H = Math.floor(s.y * dpr); c0.width = W; c0.height = H; ren.setViewport(0, 0, W / pr, H / pr); };
  const normal = () => { const s = ren.getSize(new THREE.Vector2()); ren.setViewport(0, 0, s.x, s.y); };
  ren.setSize = (w, h, e) => { poeTam(w, h, e); tela(); }; ren.setPixelRatio = v => { poePr(v); normal(); tela(); };
  const reconstruir = v => { if (v === recon) return; recon = v; ren.setPixelRatio(ren.getPixelRatio()); };
  document.body.prepend(ren.domElement);
  ren.outputColorSpace = THREE.LinearSRGBColorSpace; ren.useLegacyLights = true; // mantém o visual do r128 (cor e luz sem conversão física)
  // DESEMPENHO = visual CARTOON: todo Lambert do jogo (nave, prédios, árvores, navios) recebe a luz em degraus. Custa o mesmo que a luz normal.
  if (cru) {
    const K = THREE.ShaderChunk, a = 'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );';
    if (K.lights_lambert_pars_fragment.includes(a)) K.lights_lambert_pars_fragment = K.lights_lambert_pars_fragment.replace(a, a + `
	dotNL = .55 * smoothstep( .02, .08, dotNL ) + .4 * smoothstep( .45, .5, dotNL );
	#ifdef CASCO
		dotNL += .5 * smoothstep( .93, .95, dot( geometryNormal, normalize( directLight.direction + geometryViewDir ) ) ) + .3 * smoothstep( .68, .72, 1. - dot( geometryNormal, geometryViewDir ) ); // brilho e fio de luz chapados
	#endif`);
  }
  const CEU = new THREE.Color(0x9ad0f0);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(CEU);
  scene.fog = new THREE.Fog(CEU.getHex(), 250, 1000); // visibilidade aberta na base
  const cam = new THREE.PerspectiveCamera(70, vp.w / vp.h, 1, Config.camLonge);
  cam.rotation.order = 'YXZ';
  const ajustar = () => { const { w, h } = viewport(); ren.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  addEventListener('resize', ajustar);
  addEventListener('orientationchange', () => setTimeout(ajustar, 300)); // iOS reporta o tamanho antigo logo após girar
  if (window.visualViewport) visualViewport.addEventListener('resize', ajustar);
  scene.matrixAutoUpdate = false; // a raiz nunca se move: sem isto o three força o recálculo de TODOS os objetos a cada quadro
  // Sol de verdade para o terminador dia/noite: a direção é atualizada
  // todo quadro em Espaco.atualizar (aponta do sol para a câmera).
  const solReal = new THREE.DirectionalLight(0xfff4e0, 1.15);
  const amb = new THREE.AmbientLight(0x8a9ab5, .36); // lado escuro: azulado e legível
  scene.add(solReal, solReal.target, amb);
  // celular usa manche; teclado, mouse e controle usam botão: o mesmo aviso, com a palavra certa
  const cmd = t => coarse && !(typeof Controle !== 'undefined' && Controle.meio !== 'toque') ? t.replace('segure o foguete até', 'deixe o manche em cima até').replace('segure o foguete', 'suba o manche').replace('Segure o foguete', 'Suba o manche').replace('solte o foguete', 'baixe o manche') : t;
  return { cmd, reconstruir, resFixa, get prFixa() { return this.resFixa ? this.resFixa * (window.devicePixelRatio || 1) : 0; }, avisoBoot, gpu, ren, scene, cam, solReal, amb, coarse, prMax, ajustar, ultra, aniso, lite, cru, modo: rebaixou && modo !== 'auto' ? nivel : modo, op, nivel, capaz, NIVEIS };
})();
