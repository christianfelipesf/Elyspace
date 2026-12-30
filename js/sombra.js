'use strict';
/* ============================================================
   MÓDULO: Sombra — mapa de sombra do Sol em volta da nave (opção Sombras; padrão no Médio e no Ultra)
   Quem usa o mapa: o chão, a pista e a grama (sombrau.js) ou, com path tracing, traco.js. O mapa guarda também a COR de folhas e cristais.
   traco.js só enxerga o que está na tela; aqui árvores, prédios, pedras, bases e naves perto da câmera são desenhados também do
   ponto de vista do Sol, e a sombra deles continua mesmo quando eles saem do quadro.
   A câmera do Sol fica no MESMO lugar da câmera do jogo (com alcance para trás e para a frente): os shaders calculam tudo em
   relação à câmera, então nada muda neles. O quadro do mapa anda de texel em texel, preso ao mundo: a borda da sombra não treme.
   MAPA LONGE: cobre todo o lote de paisagem.js (4600 de lado no Ultra, 3000 no Médio; o que vem depois tem sombra própria em longe.js). Só o que não anda (camada 5: paisagem e aeroporto), refeito a cada ~0,7 s ou quando
   a câmera anda muito; entre um e outro, a conta leva cada ponto de volta ao lugar onde ele foi desenhado.
   Quem faz sombra: objetos na camada 4 (o.layers.enable(4)). O terreno não entra: o relevo já tem a sombra de traco.js.
   ============================================================ */
const Sombra = (() => {
  const { ren, scene } = Cena, E = Cena.ultra ? 190 : 150, Z = 460, u = { tSM: { value: null }, tSC: { value: null }, uSM: { value: new THREE.Matrix4() }, uSmK: { value: 0 }, uSmT: { value: 1 / 1024 }, tSL: { value: null }, uSL: { value: new THREE.Matrix4() }, uSlK: { value: 0 }, tSR: { value: null }, uSR: { value: new THREE.Matrix4() }, uSrK: { value: 0 } }, D = SombraU.u; let T = Cena.op.sombra === 1 ? 1024 : 2048;
  if (!SombraU.on) return { u, passar() {}, longe() {}, serra() {}, direto() {}, onde() {}, soltar() {}, aliviar: () => false, testar: () => null, ativa: false };
  const cam = new THREE.OrthographicCamera(-E, E, E, -E, -Z, Z), X = new THREE.Vector3(), Y = new THREE.Vector3(), W = new THREE.Vector3(), O = new THREE.Vector3(), m = new THREE.Matrix4(), c = new THREE.Color(); cam.layers.set(4); cam.matrixAutoUpdate = false;
  const EL = Cena.ultra ? 2300 : 1500, ZL = 4200, camL = cam.clone(), vpL = new THREE.Matrix4(), cenL = new THREE.Vector3(), posL = new THREE.Vector3(), solL = new THREE.Vector3(), mv = new THREE.Matrix4(); camL.layers.set(5); camL.matrixAutoUpdate = false; camL.near = -ZL; camL.far = ZL; let rtL = null, idadeL = 1e9, comLonge = true, TL = Cena.ultra ? 3072 : 2048;
  let rt = null, ligada = true, luzT = 0, quem = [];
  // interessa a profundidade e a cor da luz que atravessa (userData.furo.cor; o resto é preto): cada material ganha um gêmeo com o mesmo vertex shader e um fragment vazio (folha recortada: userData.furo)
  const gemeos = new WeakMap(), lisos = {}, gemeo = m => { if (!m.isShaderMaterial) return lisos[m.side] || (lisos[m.side] = new THREE.MeshBasicMaterial({ side: m.side, color: 0, fog: false }));
    let g = gemeos.get(m); if (!g) { const f = m.userData.furo || {}; gemeos.set(m, g = new THREE.ShaderMaterial({ uniforms: m.uniforms, vertexShader: m.vertexShader, fragmentShader: 'precision highp float;' + (f.dec || '') + 'void main(){' + (f.cod || '') + 'gl_FragColor=vec4(' + (f.cor || '0.,0.,0.') + ',1.);}', side: m.side, fog: false })); } return g; };
  function juntar() { quem = []; scene.traverse(o => { if (o.isLight) { o.layers.enable(4); o.layers.enable(5); } /* as mesmas luzes nas duas câmeras: o three não refaz os materiais a cada quadro */ else if (o.layers.isEnabled(4)) { const m = [].concat(o.material || [])[0]; if (o.isMesh && m && !m.transparent) quem.push(o); else if (o.material) o.layers.disable(4); } }); }
  // sol: direção no mundo · cen: centro do planeta (a grade do mapa é presa a ele)
  function passar(jogo, sol, cen, vale) {
    u.uSmK.value = 0; D.tSMc.value = D.tSCc.value = null; /* quem entra no mapa não pode ler o mapa ao mesmo tempo (a pista recém-criada fazia isso) */ if (!ligada || !vale || !Cena.op.sombra) return;
    if (!rt) { rt = new THREE.WebGLRenderTarget(T, T, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }); rt.texture.minFilter = rt.texture.magFilter = THREE.LinearFilter; u.uSmT.value = 1 / T; rt.depthTexture = new THREE.DepthTexture(T, T, THREE.UnsignedIntType); }
    if (luzT-- <= 0) { luzT = 240; juntar(); }
    Paisagem.sombrear(jogo.position, sol, E, Z); // só o que pode cair no mapa
    pinta(cam, rt, E, T, jogo, sol, cen);
    u.uSM.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(jogo.matrixWorld); u.tSM.value = rt.depthTexture; u.tSC.value = rt.texture; u.uSmK.value = 1;
  }
  function pinta(cam, rt, E, T, jogo, sol, cen) {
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
  }
  // h: altura da câmera sobre o chão
  function longe(jogo, sol, cen, h) {
    u.uSlK.value = 0; if (!ligada || !comLonge || !cen || !Cena.op.sombra || h > 4000) return;
    if (!rtL) { rtL = new THREE.WebGLRenderTarget(TL, TL, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }); rtL.depthTexture = new THREE.DepthTexture(TL, TL, THREE.UnsignedIntType); idadeL = 1e9; }
    W.copy(jogo.position).sub(cen); if (++idadeL > 40 || W.distanceToSquared(posL) > 260 * 260 || sol.dot(solL) < .99999) {
      if (h > 420) luzT -= 40; if (!quem.length || luzT <= 0) { luzT = 240; juntar(); } idadeL = 0; posL.copy(W); solL.copy(sol); cenL.copy(cen); u.tSL.value = D.tSLc.value = null; pinta(camL, rtL, EL, TL, jogo, sol, cen); vpL.multiplyMatrices(camL.projectionMatrix, camL.matrixWorldInverse); }
    u.uSL.value.copy(vpL).multiply(mv.makeTranslation(cenL.x - cen.x, cenL.y - cen.y, cenL.z - cen.z)).multiply(jogo.matrixWorld); u.tSL.value = rtL.depthTexture; u.uSlK.value = 1;
  }
  // MAPA DA SERRA (só para os feixes de luz, feixes.js): o relevo em volta visto do Sol. Os blocos do chão emprestam a malha a peças simples numa cena à parte: nada do material
  // do chão é tocado. É pequeno e quase nunca refeito (a cada ~1,5 s, ou quando a câmera anda 400): o relevo não se mexe
  const ES = 4200, ZS = 9000, TS = 1024, cS = new THREE.Scene(), mS = new THREE.MeshBasicMaterial({ color: 0, fog: false, side: THREE.DoubleSide }), camS = cam.clone(), vpS = new THREE.Matrix4(), cenS = new THREE.Vector3(), posS = new THREE.Vector3(), solS = new THREE.Vector3(), pecas = [], oS = new THREE.Vector3(); camS.layers.set(0); camS.near = -ZS; camS.far = ZS; cS.matrixWorldAutoUpdate = false; camS.matrixAutoUpdate = camS.matrixWorldAutoUpdate = false; let rtR = null, idadeS = 1e9;
  function serra(jogo, sol, corpo) {
    u.uSrK.value = 0; if (!ligada || !corpo || !Cena.op.sombra) return; const cen = corpo.position; W.copy(jogo.position).sub(cen);
    if (!rtR) { rtR = new THREE.WebGLRenderTarget(TS, TS, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }); rtR.depthTexture = new THREE.DepthTexture(TS, TS, THREE.UnsignedIntType); idadeS = 1e9; }
    if (++idadeS > 90 || W.distanceToSquared(posS) > 400 * 400 || sol.dot(solS) < .9999) {
      idadeS = 0; posS.copy(W); solS.copy(sol); cenS.copy(cen); let n = 0;
      for (const o of corpo.children) { if (!o.userData.chao || !o.visible) continue; oS.setFromMatrixPosition(o.matrixWorld).sub(jogo.position); if (oS.length() - o.geometry.boundingSphere.radius > ES * 1.6) continue;
        let p = pecas[n]; if (!p) { p = pecas[n] = new THREE.Mesh(o.geometry, mS); p.matrixAutoUpdate = p.matrixWorldAutoUpdate = false; p.frustumCulled = false; cS.add(p); } p.geometry = o.geometry; p.matrixWorld.copy(o.matrixWorld); p.visible = true; n++; }
      for (let i = n; i < pecas.length; i++) pecas[i].visible = false; u.tSR.value = null;
      m.lookAt(sol, O.set(0, 0, 0), W.set(Math.abs(sol.y) < .9 ? 0 : 1, Math.abs(sol.y) < .9 ? 1 : 0, 0)); const e = jogo.matrixWorld.elements; O.setFromMatrixColumn(jogo.matrixWorld, 2).multiplyScalar(-ES * .5); O.x += e[12]; O.y += e[13]; O.z += e[14];
      camS.matrix.copy(m).setPosition(O); camS.matrixWorld.copy(camS.matrix); camS.matrixWorldInverse.copy(camS.matrixWorld).invert(); camS.left = camS.bottom = -ES; camS.right = camS.top = ES; camS.updateProjectionMatrix();
      const alvo = ren.getRenderTarget(), a = ren.getClearAlpha(); ren.getClearColor(c); ren.setRenderTarget(rtR); ren.setClearColor(0, 1); ren.clear(); ren.render(cS, camS); ren.setClearColor(c, a); ren.setRenderTarget(alvo); vpS.multiplyMatrices(camS.projectionMatrix, camS.matrixWorldInverse);
      for (let i = 0; i < pecas.length; i++) pecas[i].geometry = SEM; // não segura a malha de um bloco que já saiu
    }
    u.uSR.value.copy(vpS).multiply(mv.makeTranslation(cenS.x - cen.x, cenS.y - cen.y, cenS.z - cen.z)).multiply(jogo.matrixWorld); u.tSR.value = rtR.depthTexture; u.uSrK.value = 1;
  }
  const SEM = new THREE.BufferGeometry();
  // SEM PATH TRACING: o mapa é feito antes da cena, e o próprio chão o lê
  const S = new THREE.Vector3(), mundo = { mesh: null, R: 0 }, tr = new THREE.Matrix4();
  function direto(cena, jogo) {
    D.uSmC.value = D.uSlC.value = 0; const c = mundo.mesh; if (!c || !ligada || !Cena.op.sombra || Traco.ativo) return; const p = jogo.position, h = p.distanceTo(c.position) - mundo.R; if (h > 4000) return;
    Relat.aberrar(S.copy(Astros.atual.pos), p).sub(p).normalize(); const el = S.dot(W.copy(p).sub(c.position).normalize()); if (el < .02) return; // de noite não há o que desenhar
    cena.updateMatrixWorld(); const e = jogo.matrixWorld.elements;
    if (!Cena.ultra) { longe(jogo, S, c.position, h); if (u.uSlK.value) { D.uSLc.value.copy(vpL).multiply(mv.makeTranslation(cenL.x - c.position.x, cenL.y - c.position.y, cenL.z - c.position.z)).multiply(tr.makeTranslation(e[12], e[13], e[14])); D.tSLc.value = rtL.depthTexture; D.uSlT.value = TL; D.uSlC.value = Utils.suave(.02, .1, el) * (1 - Utils.suave(3000, 4000, h)); } }
    if (h > 420) return; passar(jogo, S, c.position, true); if (!u.uSmK.value) return;
    D.uSMc.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(tr.makeTranslation(e[12], e[13], e[14])); D.tSMc.value = rt.depthTexture; D.tSCc.value = rt.texture; D.uSmTc.value = 1 / T;
    D.uSmC.value = Utils.suave(.02, .1, el) * (1 - Utils.suave(330, 420, h));
  }
  const soltar = () => { if (rtR) { rtR.dispose(); rtR.depthTexture.dispose(); rtR = null; } u.tSR.value = null; u.uSrK.value = 0; if (rtL) { rtL.dispose(); rtL.depthTexture.dispose(); rtL = null; } u.tSL.value = D.tSLc.value = null; u.uSlK.value = D.uSlC.value = 0; if (rt) { rt.dispose(); rt.depthTexture.dispose(); rt = null; } u.tSM.value = u.tSC.value = D.tSMc.value = D.tSCc.value = null; u.uSmK.value = D.uSmC.value = 0; };
  return { u, passar, longe, serra, direto, onde(mesh, R) { mundo.mesh = mesh; mundo.R = R; }, soltar, get ativa() { return u.uSmK.value > 0 && (Traco.ativo || D.uSmC.value > .5); }, distante(v) { comLonge = v; }, aliviar() { if (rtL && TL > 1536) { TL = 1536; rtL.dispose(); rtL.depthTexture.dispose(); rtL = null; u.tSL.value = D.tSLc.value = null; u.uSlK.value = D.uSlC.value = 0; return true; } if (T <= 1024) return false; T = 1024; soltar(); return true; } /* pesou: o mapa encolhe, mas a sombra fica */, testar(v) { const a = ligada; ligada = v; return () => { ligada = a; }; } };
})();
