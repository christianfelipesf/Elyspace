'use strict';
/* ============================================================
   MÓDULO: Cena — renderer, câmera, luz ambiente via cores
   ============================================================ */
const Cena = (() => {
  const coarse = matchMedia('(pointer:coarse)').matches; // celular/tablet
  const prMax = Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 1.5); // celular: tela pequena e densa, 1,5 já é nítido
  const ren = new THREE.WebGLRenderer({ antialias: !coarse, powerPreference: 'high-performance' });
  ren.setPixelRatio(Math.min(prMax, coarse ? 1 : 1.5)); // celular começa leve; a resolução adaptativa sobe se sobrar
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
  return { ren, scene, cam, solReal, coarse, prMax, ajustar };
})();
