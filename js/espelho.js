'use strict';
/* ============================================================
   MÓDULO: Espelho — reflexo plano na água e na pista molhada (só no ULTRA, em voo baixo)
   O reflexo que anda pela imagem (traco.js) só conhece o que está na tela: a costa fora do quadro, a barriga da nave e a parte de cima do prédio não apareciam.
   Aqui uma segunda câmera, espelhada para baixo do plano da água, desenha de novo o que está em volta, numa imagem menor. traco.js usa essa imagem onde ela
   tem algo, entorta com as ondas, e completa o resto (céu, nuvens) do jeito de antes. O céu não é desenhado aqui: a imagem fica com alfa 0 nele.
   Custo: quase uma segunda cena. Por isso só entra perto da água (some entre 120 e 260 u de altura), tem opção própria e sai sozinho se o quadro pesar.
   ============================================================ */
const Espelho = (() => {
  const { ren, scene } = Cena, V = () => new THREE.Vector3(), M4 = () => new THREE.Matrix4();
  const u = { tEs: { value: null }, uEs: { value: 0 }, uEn: { value: V() }, uEp: { value: V() }, uEv: { value: M4() } };
  const GLSL = `uniform sampler2D tEs;uniform float uEs;uniform vec3 uEsn,uEsp;uniform mat4 uEv;
// cor refletida em a (0 a 1). q: ponto que o raio alcançaria; a câmera espelhada olha direto para ele
vec4 espelho(vec3 p,vec3 d,float z){float h=abs(dot(p-uEsp,uEsn)),k=uEs*(1.-smoothstep(.8,3.,h))*(1.-smoothstep(5000.,9000.,z));if(k<=0.)return vec4(0.);
vec3 q=(uEv*vec4(p+d*(25.+z*.35),1.)).xyz;if(q.z>-.5)return vec4(0.);vec2 v=tela(q),b=smoothstep(vec2(0.),vec2(.03),min(v,1.-v));vec4 e=texture2D(tEs,clamp(v,0.,1.));if(ruim(e))return vec4(0.);
float a=clamp(abs(e.a)*1.7,0.,1.);return vec4(min(max(e.rgb,vec3(0.)),vec3(4.)),a*b.x*b.y*k);}
`;
  const U = { tEs: u.tEs, uEs: u.uEs, uEsn: u.uEn, uEsp: u.uEp, uEv: u.uEv };
  if (!Traco.pode) return { u: U, GLSL, passar() {}, quadro: () => false, soltar() {}, info: () => 'desligado' };
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const cE = new THREE.PerspectiveCamera(); cE.matrixAutoUpdate = cE.matrixWorldAutoUpdate = false; cE.layers.mask = 3; // 0 e 1, como a câmera do jogo; as cópias da sombra (4 e 5) não
  const FAR = 14000, up = V(), dl = V(), f = V(), pt = V(), c0 = V(), qi = new THREE.Quaternion(), S = M4(), pl = new THREE.Vector4(), qc = new THREE.Vector4(), corA = new THREE.Color(), some = [];
  let vez = 0, H = null, k = 0, lento = 0, caiu = false, ultimo = null;
  // altura da superfície que reflete, na frente da câmera: mar, lago, ou o aeroporto molhado. null: nada por perto
  function nivel(m, cam) {
    const R = Traco.raio(), terra = m === Espaco.terra, rel = m.userData.rel, eT = terra || m === Espaco.terra.mesh; if (!eT && !rel) return null;
    qi.copy(m.quaternion).invert(); f.set(0, 0, -1).applyQuaternion(cam.quaternion).addScaledVector(up, -f.dot(up)); if (f.lengthSq() < 1e-4) f.set(1, 0, 0); f.normalize();
    for (const x of [0, 40, 120, 300, 700, 1500]) { dl.copy(cam.position).addScaledVector(f, x).sub(m.position).normalize().applyQuaternion(qi); const { x: a, y: b, z: c } = dl;
      if (eT ? Planetas.agua(a, b, c) : Planetas.aguaDe(rel, a, b, c)) return Math.max(0, eT ? Planetas.alturaMalha(a, b, c) : Planetas.alturaDe(rel, a, b, c));
      if (eT && x < 200 && Planetas.uMol.value > .2 && Planetas.campoTerra(a, b, c).pista > .5) return Planetas.alturaMalha(a, b, c); }
    return null;
  }
  // depois da cena e antes de traco.js: usa a mesma câmera, já na posição deste quadro
  function passar(cam, w, h) {
    u.uEs.value = 0; const m = Traco.corpo(), op = Cena.op.espelho; if (!op || caiu || !m || !Traco.ativo || Vigia.alivio) { k = 0; return; }
    up.copy(cam.position).sub(m.position); const alt = up.length() - Traco.raio(); if (alt > 3000) { k = 0; return; } up.normalize();
    if (m !== ultimo || --vez <= 0) { vez = 8; ultimo = m; H = nivel(m, cam); }
    if (H === null) { k = 0; return; } const a = alt - H; k = 1 - Utils.suave(120, 260, a); if (k <= .01 || a < .25) return;
    const W = Math.max(1, Math.round(w * op)), A = Math.max(1, Math.round(h * op)); if (rt.width !== W || rt.height !== A) rt.setSize(W, A);
    // câmera espelhada: posição e olhar rebatidos; o eixo x troca de sinal para a rotação continuar sendo uma rotação (senão as faces viravam do avesso)
    pt.copy(m.position).addScaledVector(up, Traco.raio() + H); const e = cam.matrixWorld.elements, s = S.elements, reb = i => { const d = 2 * (e[i] * up.x + e[i + 1] * up.y + e[i + 2] * up.z); s[i] = e[i] - d * up.x; s[i + 1] = e[i + 1] - d * up.y; s[i + 2] = e[i + 2] - d * up.z; };
    S.identity(); reb(0); reb(4); reb(8); s[0] = -s[0]; s[1] = -s[1]; s[2] = -s[2]; c0.copy(cam.position).addScaledVector(up, -2 * a); s[12] = c0.x; s[13] = c0.y; s[14] = c0.z;
    cE.matrixWorld.copy(S); cE.matrixWorldInverse.copy(S).invert(); cE.position.copy(c0); cE.quaternion.setFromRotationMatrix(S); cE.near = 1; cE.far = FAR; cE.fov = cam.fov; cE.aspect = cam.aspect; cE.updateProjectionMatrix();
    { const p = cE.projectionMatrix.elements, i = cE.matrixWorldInverse; f.copy(up).transformDirection(i); dl.copy(pt).addScaledVector(up, .04).applyMatrix4(i); pl.set(f.x, f.y, f.z, -dl.dot(f)); // corte rente à água: o que está embaixo dela não entra na foto (plano de corte inclinado)
      qc.set((Math.sign(pl.x) + p[8]) / p[0], (Math.sign(pl.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]); pl.multiplyScalar(2 / pl.dot(qc)); p[2] = pl.x; p[6] = pl.y; p[10] = pl.z + 1; p[14] = pl.w; cE.projectionMatrixInverse.copy(cE.projectionMatrix).invert(); }
    some.length = 0; for (const o of scene.children) { if (!o.visible || o === m || o.isLight || o === cam) continue; const mt = Array.isArray(o.material) ? o.material[0] : o.material; // céu, estrelas, nuvens, chuva, névoa: fora. Luzes (pontos) ficam: são o melhor da água à noite
      if (o.isSprite || o === Nuvens.folha || o.position.distanceToSquared(cam.position) < 1 || mt && mt.transparent && !o.isPoints) { some.push(o); o.visible = false; } }
    const rt0 = ren.getRenderTarget(), au = scene.matrixWorldAutoUpdate, fu = scene.background, ne = scene.fog, ca = ren.getClearAlpha(); ren.getClearColor(corA); SombraU.u.uSmC.value = 0; // o mapa de sombra é relativo à câmera do jogo
    try { scene.matrixWorldAutoUpdate = false; scene.background = null; scene.fog = null; ren.setClearColor(0, 0); ren.setRenderTarget(rt); ren.clear(); Reflexo.pontos(A, () => ren.render(scene, cE)); }
    finally { scene.matrixWorldAutoUpdate = au; scene.background = fu; scene.fog = ne; ren.setClearColor(corA, ca); ren.setRenderTarget(rt0); for (const o of some) o.visible = true; }
    u.tEs.value = rt.texture; u.uEs.value = k; u.uEn.value.copy(up).transformDirection(cam.matrixWorldInverse); u.uEp.value.copy(pt).applyMatrix4(cam.matrixWorldInverse); u.uEv.value.multiplyMatrices(cE.matrixWorldInverse, cam.matrixWorld);
  }
  return { u: U, GLSL, passar, soltar() { rt.dispose(); rt.width = 0; k = 0; }, info: () => ({ k: +k.toFixed(2), H, w: rt.width, h: rt.height, caiu, escondidos: some.length }), imagem: rt,
    // automático: pesou por 3 s com o reflexo ligado, sai nesta partida (true = acabou de sair)
    quadro(dt, ms) { if (caiu || k <= .01 || Cena.modo === 'opcional' || Debug.testando) return false; lento = ms > 21 ? lento + dt : Math.max(0, lento - dt * 2); if (lento < 2) return false; lento = 0; caiu = true; rt.dispose(); rt.width = 0; return true; } };
})();
