'use strict';
/* ============================================================
   MÓDULO: Movimento — VETORES DE MOVIMENTO (Ultra): onde estava, no quadro anterior, cada ponto do que se mexe
   A estabilização no tempo (traco.js) sabia só como a CÂMERA andou: carro, avião e nave deixavam rastro ou borravam. Aqui eles são desenhados de novo,
   sem cor, guardando (quanto andou na tela em x e y, distância que tinha, o quanto se sabe). a = 1: sabido · a = .5: mexe, mas não se sabe de onde veio
   (peça que acabou de entrar na lista) → a imagem antiga não vale ali.
   QUEM ENTRA: o.userData.move = true, num grupo ou numa malha (só as peças opacas). Peça repetida (InstancedMesh): a lista se reorganiza a cada quadro, então
   a posição antiga só vale se for perto da atual (SALTO), senão é outro carro.
   ============================================================ */
const Movimento = (() => {
  const { ren, scene } = Cena, LONGE = 1400, SALTO = 7, cV = new THREE.Scene(), u = { tVe: { value: null }, uVe: { value: 0 } }, pecas = new Map(), sz = new THREE.Vector2();
  cV.matrixWorldAutoUpdate = false; let rt = null, conta = 0, n = 0; const mvA = new THREE.Matrix4(), visA = new THREE.Matrix4(), p = new THREE.Vector3();
  const mk = inst => new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthTest: false, depthWrite: false, fog: false, blending: THREE.NoBlending,
    uniforms: { uMa: { value: new THREE.Matrix4() }, uAnt: { value: new THREE.Matrix4() }, uPm: { value: new THREE.Vector4() }, uPmA: { value: new THREE.Vector4() }, tD: { value: null } },
    vertexShader: `${inst ? 'attribute vec3 aAnt;' : ''}uniform mat4 uMa,uAnt;varying vec3 vA,vB;varying float vS;void main(){vec3 q=position,a=position;vS=1.;vec4 v;
${inst ? 'mat3 I=mat3(instanceMatrix);vec3 o=instanceMatrix[3].xyz;q=I*position+o;a=I*position+aAnt;v=modelViewMatrix*vec4(o,1.);vec3 e=(uAnt*v).xyz-(uMa*vec4(aAnt,1.)).xyz;vS=dot(e,e)<' + (SALTO * SALTO).toFixed(1) + '?1.:.5;' : ''}
v=modelViewMatrix*vec4(q,1.);vA=v.xyz;vB=(uMa*vec4(a,1.)).xyz;gl_Position=projectionMatrix*v;}`,
    fragmentShader: `precision highp float;precision highp sampler2D;uniform sampler2D tD;uniform vec4 uPm,uPmA;varying vec3 vA,vB;varying float vS;
void main(){float d=texelFetch(tD,ivec2(gl_FragCoord.xy),0).r,z=uPm.z/max(1.-d*(1.-uPm.z/uPm.w),uPm.z*1e-6);if(abs(z+vA.z)>z*.012+.12)discard; // tem de ser o que está na imagem
vec2 a=vA.xy/(-vA.z*uPm.xy),b=vB.xy/(max(-vB.z,.01)*uPmA.xy);gl_FragColor=vec4((b-a)*.5,-vB.z,vB.z<-.3?vS:.5);}` });
  const mM = mk(false), mI = mk(true);
  function juntar() {
    const vale = new Set(); scene.traverse(g => { if (g.userData.move) g.traverse(o => { const m = [].concat(o.material || [])[0]; if (o.isMesh && m && !m.transparent && o.geometry && o.geometry.attributes.position) vale.add(o); }); });
    for (const o of pecas.keys()) if (!vale.has(o)) { cV.remove(pecas.get(o).q); pecas.delete(o); }
    for (const o of vale) if (!pecas.has(o)) { const I = o.isInstancedMesh, q = I ? new THREE.InstancedMesh(o.geometry, mI, 0) : new THREE.Mesh(o.geometry, mM), e = { q, ant: new THREE.Matrix4(), vez: -9, k: 0, g: null };
      q.matrixAutoUpdate = q.matrixWorldAutoUpdate = false; q.frustumCulled = false; q.onBeforeRender = () => { const M = q.material; M.uniforms.uMa.value.multiplyMatrices(visA, e.ant); M.uniformsNeedUpdate = true; }; pecas.set(o, e); cV.add(q); }
  }
  // lugar antigo das peças repetidas: um atributo a mais na geometria (o desenho normal não o lê)
  function guardar(o, e) { const m = o.instanceMatrix, t = m.count; if (!e.a || e.a.count !== t) e.a = new THREE.InstancedBufferAttribute(new Float32Array(t * 3), 3).setUsage(THREE.DynamicDrawUsage); const s = m.array, d = e.a.array; for (let i = 0; i < o.count; i++) { d[i * 3] = s[i * 16 + 12]; d[i * 3 + 1] = s[i * 16 + 13]; d[i * 3 + 2] = s[i * 16 + 14]; } e.k = o.count; e.a.needsUpdate = true; }
  const aparece = o => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; };
  // prof: profundidade da cena · uAnt: câmera de agora -> câmera do quadro anterior (preso ao planeta) · segue: o quadro anterior vale
  function passar(cam, prof, w, h, uAnt, P, PA, segue) {
    n++; u.uVe.value = 0; if (conta-- <= 0) { conta = 90; juntar(); } if (!pecas.size) return;
    if (!rt) { rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }); } if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
    let tem = 0; const novos = [];
    for (const [o, e] of pecas) { const I = o.isInstancedMesh, v = (!I || o.count > 0) && aparece(o) && (I || p.setFromMatrixPosition(o.matrixWorld).distanceToSquared(cam.position) < LONGE * LONGE); e.q.visible = false; if (!v) continue; novos.push([o, e]);
      if (!segue || e.vez !== n - 1) continue; const q = e.q; q.geometry = o.geometry; q.matrixWorld.copy(o.matrixWorld); if (I) { q.instanceMatrix = o.instanceMatrix; q.count = Math.min(o.count, e.k); if (!q.count) continue; if (o.geometry.attributes.aAnt !== e.a) o.geometry.setAttribute('aAnt', e.a); } q.visible = true; tem++; }
    if (tem) { for (const m of [mM, mI]) { const U = m.uniforms; U.uAnt.value.copy(uAnt); U.uPm.value.copy(P); U.uPmA.value.copy(PA); U.tD.value = prof; }
      const a = ren.getRenderTarget(), ca = ren.getClearAlpha(), cc = ren.getClearColor(new THREE.Color()), cl = cam.layers.mask; cam.layers.enable(0); ren.setRenderTarget(rt); ren.setClearColor(0, 0); ren.clear(); ren.render(cV, cam); cam.layers.mask = cl; ren.setClearColor(cc, ca); ren.setRenderTarget(a); u.tVe.value = rt.texture; u.uVe.value = 1; }
    for (const [o, e] of novos) { e.ant.copy(o.matrixWorld); e.vez = n; if (o.isInstancedMesh) guardar(o, e); }
    visA.copy(cam.matrixWorldInverse);
  }
  return { u, passar, soltar() { if (rt) rt.dispose(); rt = null; u.uVe.value = 0; u.tVe.value = null; }, get pecas() { return pecas.size; },
    // vel(u): o que se mexe neste ponto, ou nos vizinhos colados (a borda suavizada também anda)
    GLSL: `uniform sampler2D tVe;uniform float uVe;vec4 vel(vec2 u){if(uVe<.5)return vec4(0.);vec4 v=texture2D(tVe,u);if(v.a>.1)return v;vec2 e=1./vec2(textureSize(tVe,0));for(int i=0;i<4;i++){vec4 b=texture2D(tVe,u+(i<2?vec2(float(i)*2.-1.,0.):vec2(0.,float(i)*2.-5.))*e);if(b.a>.1)return b;}return v;}` };
})();
