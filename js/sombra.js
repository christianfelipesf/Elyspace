'use strict';
/* ============================================================
   MÓDULO: Sombra — mapa de sombra do Sol em volta da nave (opção Sombras; padrão no Médio e no Ultra)
   Quem usa o mapa: o chão, a pista e a grama (sombrau.js) ou, com path tracing, traco.js. O mapa guarda também a COR de folhas e cristais.
   traco.js só enxerga o que está na tela; aqui árvores, prédios, pedras, bases e naves perto da câmera são desenhados também do
   ponto de vista do Sol, e a sombra deles continua mesmo quando eles saem do quadro.
   A câmera do Sol fica no MESMO lugar da câmera do jogo (com alcance para trás e para a frente): os shaders calculam tudo em
   relação à câmera, então nada muda neles. O quadro do mapa anda de texel em texel, preso ao mundo: a borda da sombra não treme.
   Quem faz sombra: objetos na camada 4 (o.layers.enable(4)). O terreno não entra: o relevo já tem a sombra de traco.js.
   ============================================================ */
const Sombra = (() => {
  const { ren, scene } = Cena, E = Cena.ultra ? 190 : 150, Z = 460, u = { tSM: { value: null }, tSC: { value: null }, uSM: { value: new THREE.Matrix4() }, uSmK: { value: 0 }, uSmT: { value: 1 / 1024 } }, D = SombraU.u; let T = Cena.op.sombra === 1 ? 1024 : 2048;
  if (!SombraU.on) return { u, passar() {}, direto() {}, onde() {}, soltar() {}, aliviar: () => false, testar: () => null, ativa: false };
  const cam = new THREE.OrthographicCamera(-E, E, E, -E, -Z, Z), X = new THREE.Vector3(), Y = new THREE.Vector3(), W = new THREE.Vector3(), O = new THREE.Vector3(), m = new THREE.Matrix4(), c = new THREE.Color(); cam.layers.set(4); cam.matrixAutoUpdate = false;
  let rt = null, ligada = true, luzT = 0, quem = [];
  // interessa a profundidade e a cor da luz que atravessa (userData.furo.cor; o resto é preto): cada material ganha um gêmeo com o mesmo vertex shader e um fragment vazio (folha recortada: userData.furo)
  const gemeos = new WeakMap(), lisos = {}, gemeo = m => { if (!m.isShaderMaterial) return lisos[m.side] || (lisos[m.side] = new THREE.MeshBasicMaterial({ side: m.side, color: 0, fog: false }));
    let g = gemeos.get(m); if (!g) { const f = m.userData.furo || {}; gemeos.set(m, g = new THREE.ShaderMaterial({ uniforms: m.uniforms, vertexShader: m.vertexShader, fragmentShader: 'precision highp float;' + (f.dec || '') + 'void main(){' + (f.cod || '') + 'gl_FragColor=vec4(' + (f.cor || '0.,0.,0.') + ',1.);}', side: m.side, fog: false })); } return g; };
  function juntar() { quem = []; scene.traverse(o => { if (o.isLight) o.layers.enable(4); /* as mesmas luzes nas duas câmeras: o three não refaz os materiais a cada quadro */ else if (o.layers.isEnabled(4)) { const m = [].concat(o.material || [])[0]; if (o.isMesh && m && !m.transparent) quem.push(o); else if (o.material) o.layers.disable(4); } }); }
  // sol: direção no mundo · cen: centro do planeta (a grade do mapa é presa a ele)
  function passar(jogo, sol, cen, vale) {
    u.uSmK.value = 0; D.tSMc.value = D.tSCc.value = null; /* quem entra no mapa não pode ler o mapa ao mesmo tempo (a pista recém-criada fazia isso) */ if (!ligada || !vale || !Cena.op.sombra) return;
    if (!rt) { rt = new THREE.WebGLRenderTarget(T, T, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }); rt.texture.minFilter = rt.texture.magFilter = THREE.LinearFilter; u.uSmT.value = 1 / T; rt.depthTexture = new THREE.DepthTexture(T, T, THREE.UnsignedIntType); }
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
    u.uSM.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(jogo.matrixWorld); u.tSM.value = rt.depthTexture; u.tSC.value = rt.texture; u.uSmK.value = 1;
  }
  // SEM PATH TRACING: o mapa é feito antes da cena, e o próprio chão o lê
  const S = new THREE.Vector3(), mundo = { mesh: null, R: 0 }, tr = new THREE.Matrix4();
  function direto(cena, jogo) {
    D.uSmC.value = 0; const c = mundo.mesh; if (!c || !ligada || !Cena.op.sombra || Traco.ligado) return; const p = jogo.position, h = p.distanceTo(c.position) - mundo.R; if (h > 420) return;
    Relat.aberrar(S.copy(Astros.atual.pos), p).sub(p).normalize(); const el = S.dot(W.copy(p).sub(c.position).normalize()); if (el < .02) return; // de noite não há o que desenhar
    cena.updateMatrixWorld(); passar(jogo, S, c.position, true); if (!u.uSmK.value) return;
    const e = jogo.matrixWorld.elements; D.uSMc.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(tr.makeTranslation(e[12], e[13], e[14])); D.tSMc.value = rt.depthTexture; D.tSCc.value = rt.texture; D.uSmTc.value = 1 / T;
    D.uSmC.value = Utils.suave(.02, .1, el) * (1 - Utils.suave(330, 420, h));
  }
  const soltar = () => { if (rt) { rt.dispose(); rt.depthTexture.dispose(); rt = null; } u.tSM.value = u.tSC.value = D.tSMc.value = D.tSCc.value = null; u.uSmK.value = D.uSmC.value = 0; };
  return { u, passar, direto, onde(mesh, R) { mundo.mesh = mesh; mundo.R = R; }, soltar, get ativa() { return u.uSmK.value > 0 && (Traco.ligado || D.uSmC.value > .5); }, aliviar() { if (T <= 1024) return false; T = 1024; soltar(); return true; } /* pesou: o mapa encolhe, mas a sombra fica */, testar(v) { const a = ligada; ligada = v; return () => { ligada = a; }; } };
})();
