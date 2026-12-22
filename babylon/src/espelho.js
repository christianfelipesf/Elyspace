// Espelho: módulos do original montam e animam a cena deles em objetos do Three (só na CPU); a cada quadro este arquivo
// copia o que está visível para malhas do Babylon, já em relação à nave (origem flutuante) e trazendo o que está longe demais para LIM.
import { Mesh, VertexData, Quaternion, Material } from '@babylonjs/core';
import { THREE, converteMaterial, converteGeometria } from './tres.js';
import { C } from './config.js';
const perto = d => d > C.LIM ? (C.LIM * (2 - C.LIM / d)) / d : 1;
// normal correta em malhas esticadas (a casca da bolha é um elipsoide): inversa transposta de rotação × escala
const M = 'modelMatrix', NORMAL = `mat3(viewMatrix)*(mat3(${M})*(normal/vec3(${[0, 1, 2].map(i => `dot(${M}[${i}].xyz,${M}[${i}].xyz)`).join(',')})))`;
export function criarEspelho(scene, sol) { // sol: { value: direção do Sol }
  const raiz = new THREE.Group(), vivos = new Map(), mats = new Map(), geos = new Map(), plano = new THREE.PlaneGeometry(1, 1);
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  const feito = (mat, uniforms, vertexShader, fragmentShader) => converteMaterial(scene, new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, side: mat.side, transparent: mat.transparent, depthWrite: mat.depthWrite, blending: mat.blending }));
  const vivo = (mat, k) => ({ get value() { return mat[k]; } });
  function material(o) {
    const m = o.material; let b = mats.get(m); if (b) return b; const u = { uC: vivo(m, 'color'), uO: vivo(m, 'opacity') }, map = m.map ? { uMap: { value: m.map } } : {}, cor = m.vertexColors, tx = m.map ? '*texture2D(uMap,vUv)' : '', dTx = m.map ? 'uniform sampler2D uMap;varying vec2 vUv;' : '';
    if (m.isShaderMaterial) b = converteMaterial(scene, m, { ajuste: (v, f) => [v.replace(/normalMatrix\*normal/g, NORMAL), f] });
    else if (o.isSprite) b = feito(m, { ...u, ...map }, 'varying vec2 vUv;void main(){vUv=uv;vec4 mv=modelViewMatrix*vec4(0.,0.,0.,1.);mv.xy+=position.xy*vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));gl_Position=projectionMatrix*mv;}', dTx + 'uniform vec3 uC;uniform float uO;void main(){gl_FragColor=vec4(uC,uO)' + tx + ';}');
    else if (o.isPoints) b = feito(m, { ...u, ...map, uTam: vivo(m, 'size') }, 'attribute vec3 aC;attribute vec3 aQ;uniform float uTam;varying vec3 vC;varying vec2 vUv;void main(){vC=aC;vUv=aQ.xy*.5+.5;vec4 mv=modelViewMatrix*vec4(position,1.);mv.xy+=aQ.xy*aQ.z*uTam*.5/projectionMatrix[1][1];gl_Position=projectionMatrix*mv;}', dTx.replace('varying vec2 vUv;', '') + 'varying vec2 vUv;varying vec3 vC;uniform vec3 uC;uniform float uO;void main(){gl_FragColor=vec4(uC*vC,uO)' + tx + ';}');
    else if (o.isLineSegments) { b = feito(m, u, (cor ? 'attribute vec3 aC;' : '') + 'varying vec3 vC;void main(){vC=' + (cor ? 'aC' : 'vec3(1.)') + ';gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', 'varying vec3 vC;uniform vec3 uC;uniform float uO;void main(){gl_FragColor=vec4(uC*vC,uO);}'); b.fillMode = Material.LineListDrawMode; }
    else if (m.isMeshBasicMaterial) b = feito(m, u, 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', 'uniform vec3 uC;uniform float uO;void main(){gl_FragColor=vec4(uC,uO);}');
    else b = feito(m, { ...u, uE: vivo(m, 'emissive'), uMet: { value: m.metalness || 0 }, uSol: sol }, 'varying vec3 vN,vP;void main(){vN=mat3(modelMatrix)*normal;vec4 w=modelMatrix*vec4(position,1.);vP=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      'varying vec3 vN,vP;uniform vec3 uC,uE,uSol;uniform float uO,uMet;void main(){vec3 n=normalize(vN),v=normalize(vP);float d=max(dot(n,uSol),0.),e=pow(max(dot(n,normalize(v+uSol)),0.),24.);gl_FragColor=vec4(uC*(.2+1.15*d)+uE+vec3(uMet*e),uO);}');
    mats.set(m, b); return b;
  }
  const pronta = m => { m.renderingGroupId = 1; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.alphaIndex = 40; m.rotationQuaternion = new Quaternion(); return m; };
  function solido(o) { // malha ou sprite: a posição vem da matriz do objeto
    const g = o.isSprite ? plano : o.geometry; let b = geos.get(g); if (!b) { b = converteGeometria(scene, g, 'esp'); b.setEnabled(false); geos.set(g, b); }
    const m = pronta(b.clone('esp')); m.material = material(o);
    return { m, quadro(pos) { o.matrixWorld.decompose(p, q, s); p.x -= pos.x; p.y -= pos.y; p.z -= pos.z; const k = perto(p.length()); m.position.copyFromFloats(p.x * k, p.y * k, p.z * k); m.scaling.copyFromFloats(s.x * k, s.y * k, s.z * k); m.rotationQuaternion.copyFromFloats(q.x, q.y, q.z, q.w); } };
  }
  function solto(o) { // pontos e linhas: vértices em coordenadas do mundo, refeitos quando o original muda
    const A = o.geometry.attributes, n = A.position.count, v = o.isPoints ? 4 : 1, P = new Float32Array(n * v * 3), K = new Float32Array(n * v * 3).fill(1), Q = v > 1 && new Float32Array(n * v * 3), ix = new Uint32Array(v > 1 ? n * 6 : n), cor = o.material.vertexColors, can = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let i = 0; i < n; i++) if (v > 1) ix.set([0, 1, 2, 0, 2, 3].map(x => x + i * 4), i * 6); else ix[i] = i;
    const m = pronta(new Mesh('esp', scene)), vd = new VertexData(); vd.positions = P; vd.indices = ix; vd.applyToMesh(m, true); m.setVerticesData('aC', K, true, 3); if (Q) m.setVerticesData('aQ', Q, true, 3); m.material = material(o); if (Q) m.material.backFaceCulling = false;
    let ver = -1; const anc = { x: 0, y: 0, z: 0 };
    return { m, quadro(pos) {
      if (A.position.version !== ver) { ver = A.position.version; const a = A.position.array, c = cor && A.color.array; anc.x = pos.x; anc.y = pos.y; anc.z = pos.z;
        for (let i = 0; i < n; i++) { const x = a[i * 3] - pos.x, y = a[i * 3 + 1] - pos.y, z = a[i * 3 + 2] - pos.z, k = perto(Math.hypot(x, y, z)); for (let j = 0; j < v; j++) { const w = (i * v + j) * 3; P[w] = x * k; P[w + 1] = y * k; P[w + 2] = z * k; if (c) { K[w] = c[i * 3]; K[w + 1] = c[i * 3 + 1]; K[w + 2] = c[i * 3 + 2]; } if (Q) { Q[w] = can[j][0]; Q[w + 1] = can[j][1]; Q[w + 2] = k; } } }
        m.updateVerticesData('position', P); if (c) m.updateVerticesData('aC', K); if (Q) m.updateVerticesData('aQ', Q); }
      m.position.copyFromFloats(anc.x - pos.x, anc.y - pos.y, anc.z - pos.z); } };
  }
  function visita(o, vis, pos) {
    vis = vis && o.visible;
    if (o.material) { let r = vivos.get(o); if (!r && vis) { r = o.isPoints || o.isLineSegments ? solto(o) : solido(o); vivos.set(o, r); } if (r) { if (r.on !== vis) { r.on = vis; r.m.setEnabled(vis); } if (vis) r.quadro(pos); } }
    for (const f of o.children) visita(f, vis, pos);
  }
  return { cena: raiz, quadro(pos) { raiz.updateMatrixWorld(true); visita(raiz, true, pos); }, get malhas() { return [...vivos.values()].filter(r => r.on).length; } };
}
