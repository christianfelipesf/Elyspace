'use strict';
/* ============================================================
   MÓDULO: Cena — renderer, câmera, luz ambiente via cores
   ============================================================ */
const Cena = (() => {
  const coarse = matchMedia('(pointer:coarse)').matches; // celular/tablet
  const ren = new THREE.WebGLRenderer({ antialias: !coarse, powerPreference: 'high-performance' });
  // ULTRA: PC forte (8+ núcleos, WebGL2, placa que não é de software/integrada básica). Forçar: ?q=ultra · desligar: ?q=normal
  const gpu = (() => { try { const gl = ren.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info'); return ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : ''; } catch (_) { return ''; } })();
  const qp = new URLSearchParams(location.search).get('q');
  const ultra = qp === 'ultra' || (qp !== 'normal' && !coarse && ren.capabilities.isWebGL2 && (navigator.hardwareConcurrency || 4) >= 8 && !/swiftshader|llvmpipe|software|microsoft basic|intel\(r\) (hd|uhd) graphics/i.test(gpu));
  const dpr = window.devicePixelRatio || 1;
  const prMax = ultra ? Math.min(2, Math.max(dpr, 1.5)) : Math.min(dpr, 1.5); // ultra: até 2× (supersampling numa tela comum)
  ren.setPixelRatio(Math.min(prMax, coarse ? 1 : 1.5)); // celular começa leve; a resolução adaptativa sobe se sobrar
  const aniso = ultra ? ren.capabilities.getMaxAnisotropy() : 4; // filtro de textura (nitidez vista de lado)
  const viewport = () => ({ w: Math.round(window.visualViewport?.width || innerWidth), h: Math.round(window.visualViewport?.height || innerHeight) });
  const vp = viewport();
  ren.setSize(vp.w, vp.h);
  document.body.prepend(ren.domElement);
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
  // Sol de verdade para o terminador dia/noite: a direção é atualizada
  // todo quadro em Espaco.atualizar (aponta do sol para a câmera).
  const solReal = new THREE.DirectionalLight(0xfff4e0, 1.15);
  const amb = new THREE.AmbientLight(0x8a9ab5, .36); // lado escuro: azulado e legível
  scene.add(solReal, solReal.target, amb);
  return { ren, scene, cam, solReal, coarse, prMax, ajustar, ultra, aniso };
})();
