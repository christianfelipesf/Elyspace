'use strict';
/* ============================================================
   MÓDULO: Sombra — mapa de sombra do Sol em volta da nave (só no ULTRA)
   traco.js só enxerga o que está na tela; aqui árvores, prédios, pedras, bases e naves perto da câmera são desenhados também do
   ponto de vista do Sol, e a sombra deles continua mesmo quando eles saem do quadro.
   A câmera do Sol fica no MESMO lugar da câmera do jogo (com alcance para trás e para a frente): os shaders calculam tudo em
   relação à câmera, então nada muda neles. O quadro do mapa anda de texel em texel, preso ao mundo: a borda da sombra não treme.
   Quem faz sombra: objetos na camada 4 (o.layers.enable(4)). O terreno não entra: o relevo já tem a sombra de traco.js.
   ============================================================ */
const Sombra = (() => {
  const { ren, scene } = Cena, E = 190, Z = 460, T = Cena.op.sombra === 1 ? 1024 : 2048, u = { tSM: { value: null }, uSM: { value: new THREE.Matrix4() }, uSmK: { value: 0 }, uSmT: { value: 1 / T } };
  if (!Cena.ultra || Cena.coarse || !ren.capabilities.isWebGL2) return { u, passar() {}, soltar() {}, aliviar: () => false, testar: () => null, ativa: false };
  const cam = new THREE.OrthographicCamera(-E, E, E, -E, -Z, Z), X = new THREE.Vector3(), Y = new THREE.Vector3(), W = new THREE.Vector3(), O = new THREE.Vector3(), m = new THREE.Matrix4(), c = new THREE.Color(); cam.layers.set(4); cam.matrixAutoUpdate = false;
  let rt = null, ligada = true, luzT = 0, quem = [];
  // só a profundidade interessa: cada material ganha um gêmeo com o mesmo vertex shader e um fragment vazio (folha recortada: userData.furo)
  const gemeos = new WeakMap(), lisos = {}, gemeo = m => { if (!m.isShaderMaterial) return lisos[m.side] || (lisos[m.side] = new THREE.MeshBasicMaterial({ side: m.side, colorWrite: false, fog: false }));
    let g = gemeos.get(m); if (!g) { const f = m.userData.furo || {}; gemeos.set(m, g = new THREE.ShaderMaterial({ uniforms: m.uniforms, vertexShader: m.vertexShader, fragmentShader: 'precision highp float;' + (f.dec || '') + 'void main(){' + (f.cod || '') + 'gl_FragColor=vec4(1.);}', side: m.side, colorWrite: false, fog: false })); } return g; };
  function juntar() { quem = []; scene.traverse(o => { if (o.isLight) o.layers.enable(4); /* as mesmas luzes nas duas câmeras: o three não refaz os materiais a cada quadro */ else if (o.layers.isEnabled(4)) { const m = [].concat(o.material || [])[0]; if (o.isMesh && m && !m.transparent) quem.push(o); else if (o.material) o.layers.disable(4); } }); }
  // sol: direção no mundo · cen: centro do planeta (a grade do mapa é presa a ele)
  function passar(jogo, sol, cen, vale) {
    u.uSmK.value = 0; if (!ligada || !vale || !Cena.op.sombra) return;
    if (!rt) { rt = new THREE.WebGLRenderTarget(T, T, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }); rt.depthTexture = new THREE.DepthTexture(T, T, THREE.UnsignedIntType); }
    if (luzT-- <= 0) { luzT = 240; juntar(); }
    m.lookAt(sol, O.set(0, 0, 0), W.set(Math.abs(sol.y) < .9 ? 0 : 1, Math.abs(sol.y) < .9 ? 1 : 0, 0)); X.setFromMatrixColumn(m, 0); Y.setFromMatrixColumn(m, 1);
    cam.matrix.copy(m).setPosition(jogo.matrixWorld.elements[12], jogo.matrixWorld.elements[13], jogo.matrixWorld.elements[14]); cam.matrixWorld.copy(cam.matrix); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    const t = 2 * E / T; W.setFromMatrixPosition(cam.matrixWorld).sub(cen); O.setFromMatrixColumn(jogo.matrixWorld, 2).multiplyScalar(-E * .5); // o quadro vai um pouco à frente de quem olha
    const px = W.dot(X), py = W.dot(Y), ox = Math.round((px + O.dot(X)) / t) * t - px, oy = Math.round((py + O.dot(Y)) / t) * t - py;
    cam.left = ox - E; cam.right = ox + E; cam.top = oy + E; cam.bottom = oy - E; cam.updateProjectionMatrix();
    const au = scene.matrixWorldAutoUpdate, fundo = scene.background, a = ren.getClearAlpha(), alvo = ren.getRenderTarget(); ren.getClearColor(c);
    scene.matrixWorldAutoUpdate = false; scene.background = null; cam.matrixWorldAutoUpdate = false; // as posições já foram calculadas neste quadro
    ren.setRenderTarget(rt); ren.setClearColor(0, 1); ren.clear();
    for (const o of quem) { o.__m = o.material; o.material = gemeo([].concat(o.material)[0]); }
    try { ren.render(scene, cam); } finally { for (const o of quem) { o.material = o.__m; o.__m = null; } }
    scene.matrixWorldAutoUpdate = au; scene.background = fundo; ren.setClearColor(c, a); ren.setRenderTarget(alvo);
    u.uSM.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(jogo.matrixWorld); u.tSM.value = rt.depthTexture; u.uSmK.value = 1;
  }
  const soltar = () => { if (rt) { rt.dispose(); rt.depthTexture.dispose(); rt = null; } u.tSM.value = null; u.uSmK.value = 0; };
  return { u, passar, soltar, get ativa() { return u.uSmK.value > 0; }, aliviar() { if (!ligada) return false; ligada = false; soltar(); return true; }, testar(v) { const a = ligada; ligada = v; return () => { ligada = a; }; } };
})();
