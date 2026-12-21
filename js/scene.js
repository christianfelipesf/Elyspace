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
  const NIVEIS = ['retro', 'desempenho', 'medio', 'ultra']; // retro: PIXEL ART (resolução interna baixíssima + paleta reduzida), o mais leve de todos
  let qp = new URLSearchParams(location.search).get('q'); if (qp === 'normal') qp = 'medio';
  const modo = NIVEIS.includes(qp) ? qp : (['auto', ...NIVEIS].includes(ls('elyGrafico')) ? ls('elyGrafico') : 'auto');
  const ren = new THREE.WebGLRenderer({ antialias: !coarse && modo !== 'retro' && !(modo === 'desempenho' || (modo === 'auto' && ls('elyAutoNivel') === 'desempenho')), powerPreference: 'high-performance' });
  // capacidade: PC forte (8+ núcleos, WebGL2, placa que não é de software/integrada básica) aguenta o ULTRA
  const gpu = (() => { try { const gl = ren.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info'); return ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : ''; } catch (_) { return ''; } })();
  const capaz = !coarse && ren.capabilities.isWebGL2 && (navigator.hardwareConcurrency || 4) >= 8 && !/swiftshader|llvmpipe|software|microsoft basic|intel\(r\) (hd|uhd) graphics/i.test(gpu) ? 'ultra' : 'medio';
  const aprendido = ls('elyAutoNivel');
  const nivel = modo !== 'auto' ? modo : (NIVEIS.includes(aprendido) && NIVEIS.indexOf(aprendido) <= NIVEIS.indexOf(capaz) ? aprendido : capaz);
  const ultra = nivel === 'ultra', retro = nivel === 'retro', cru = nivel === 'desempenho' || retro, lite = coarse || cru; // cru: DESEMPENHO — sombreamento simples, sem detalhe fino // lite: menos detalhe (planetas, partículas, paisagem)
  const RETRO_H = 224; // altura interna do modo retrô (linhas de pixels reais); a tela só amplia, sem suavizar
  const dpr = window.devicePixelRatio || 1;
  const prRetro = () => Math.min(1, RETRO_H / Math.max(1, Math.round(window.visualViewport?.height || innerHeight)));
  const prMax = retro ? prRetro() : ultra ? Math.min(2, Math.max(dpr, 1.5)) : cru ? Math.min(dpr, .85) : Math.min(dpr, 1.5); // desempenho: abaixo de 1× (imagem um pouco mais macia, bem mais leve) // ultra: até 2× (supersampling numa tela comum)
  ren.setPixelRatio(retro ? prMax : Math.min(prMax, coarse ? 1 : 1.5));
  if (retro) ren.domElement.style.imageRendering = 'pixelated'; if (retro) document.body.classList.add('retro'); // HUD combina: fontes monoespaçadas, cantos retos, sombras duras // celular começa leve; a resolução adaptativa sobe se sobrar
  const aniso = ultra ? ren.capabilities.getMaxAnisotropy() : 4; // filtro de textura (nitidez vista de lado)
  const viewport = () => ({ w: Math.round(window.visualViewport?.width || innerWidth), h: Math.round(window.visualViewport?.height || innerHeight) });
  const vp = viewport();
  ren.setSize(vp.w, vp.h);
  document.body.prepend(ren.domElement);
  ren.outputColorSpace = THREE.LinearSRGBColorSpace; ren.useLegacyLights = true; // mantém o visual do r128 (cor e luz sem conversão física)
  const CEU = new THREE.Color(0x9ad0f0);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(CEU);
  scene.fog = new THREE.Fog(CEU.getHex(), 250, 1000); // visibilidade aberta na base
  const cam = new THREE.PerspectiveCamera(70, vp.w / vp.h, 1, Config.camLonge);
  cam.rotation.order = 'YXZ';
  const ajustar = () => { const { w, h } = viewport(); if (retro) ren.setPixelRatio(prRetro()); ren.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  addEventListener('resize', ajustar);
  addEventListener('orientationchange', () => setTimeout(ajustar, 300)); // iOS reporta o tamanho antigo logo após girar
  if (window.visualViewport) visualViewport.addEventListener('resize', ajustar);
  // Sol de verdade para o terminador dia/noite: a direção é atualizada
  // todo quadro em Espaco.atualizar (aponta do sol para a câmera).
  const solReal = new THREE.DirectionalLight(0xfff4e0, 1.15);
  const amb = new THREE.AmbientLight(0x8a9ab5, .36); // lado escuro: azulado e legível
  scene.add(solReal, solReal.target, amb);
  return { gpu, ren, scene, cam, solReal, amb, retro, coarse, prMax, ajustar, ultra, aniso, lite, cru, modo, nivel, capaz, NIVEIS };
})();
