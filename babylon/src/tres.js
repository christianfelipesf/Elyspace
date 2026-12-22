// Adaptador Three → Babylon. O código original monta geometrias e materiais com o Three (só matemática/geometria, na CPU);
// aqui elas viram malhas e ShaderMaterials do Babylon. O GLSL é o mesmo: só os nomes das matrizes e as declarações mudam.
import { Vector3, Vector2, Color, Quaternion, Matrix4, Euler, Object3D, Group, Mesh, InstancedMesh, BufferGeometry, BufferAttribute, Float32BufferAttribute, InstancedBufferAttribute,
  SphereGeometry, PlaneGeometry, CylinderGeometry, ConeGeometry, BoxGeometry, IcosahedronGeometry, DodecahedronGeometry, ShaderMaterial, UniformsUtils, BackSide, FrontSide, DoubleSide, AdditiveBlending, NormalBlending, DynamicDrawUsage, TorusGeometry, LatheGeometry, MeshBasicMaterial, LineBasicMaterial, PointsMaterial, LineSegments, Points, Sprite, SpriteMaterial, CanvasTexture, MeshStandardMaterial, MeshLambertMaterial, ColorManagement } from 'three';
import { Mesh as BMesh, VertexData, ShaderMaterial as BShader, Effect, Constants, Material, DynamicTexture } from '@babylonjs/core';

ColorManagement.enabled = false; // igual ao original: cores sem conversão sRGB
export const THREE = { Vector3, Vector2, Color, Quaternion, Matrix4, Euler, Object3D, Group, Mesh, InstancedMesh, BufferGeometry, BufferAttribute, Float32BufferAttribute, InstancedBufferAttribute, SphereGeometry, PlaneGeometry,
  CylinderGeometry, ConeGeometry, BoxGeometry, IcosahedronGeometry, DodecahedronGeometry, ShaderMaterial, UniformsUtils, BackSide, FrontSide, DoubleSide, AdditiveBlending, NormalBlending, DynamicDrawUsage, TorusGeometry, LatheGeometry, MeshBasicMaterial, LineBasicMaterial, PointsMaterial, LineSegments, Points, Sprite, SpriteMaterial, CanvasTexture, MeshStandardMaterial, MeshLambertMaterial,
  UniformsLib: { fog: { fogNear: { value: 1 }, fogFar: { value: 2000 }, fogColor: { value: new Color(1, 1, 1) } } } };

// uma declaração por linha (o Babylon processa linha a linha, no WebGL2 e no WebGPU) e sem comentários
export const normaliza = s => s.replace(/\/\/[^\n]*/g, '').replace(/\b(uniform|varying|attribute)\s+(\w+)\s+([^;{}()]+);/g, (_, q, t, n) => '\n' + n.split(',').map(x => `${q} ${t} ${x.trim()};`).join('\n') + '\n').replace(/precision highp float;/g, '');
const NEVOA = { '#include <fog_pars_vertex>': 'varying float vFogDepth;', '#include <fog_vertex>': 'vFogDepth=length(mvPosition.xyz);', '#include <fog_pars_fragment>': 'uniform vec3 fogColor;uniform float fogNear,fogFar;varying float vFogDepth;', '#include <fog_fragment>': 'gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,smoothstep(fogNear,fogFar,vFogDepth));' };
const incl = s => { for (const k in NEVOA) s = s.split(k).join(NEVOA[k]); return s; };
const TROCAS = [[/\bmodelViewMatrix\b/g, '(view*world)'], [/\bmodelMatrix\b/g, 'world'], [/\bviewMatrix\b/g, 'view'], [/\bprojectionMatrix\b/g, 'projection'], [/\bnormalMatrix\b/g, 'mat3(view*world)'], [/\bcameraPosition\b/g, 'uCamP'], [/\binstanceMatrix\b/g, 'mat4(world0,world1,world2,world3)']];
const troca = s => TROCAS.reduce((x, [a, b]) => x.replace(a, b), s);

const texs = new Map(); // textura de canvas do Three → Babylon
const textura = (scene, t) => { let b = texs.get(t); if (!b) { b = new DynamicTexture('tx', t.image, scene, false); b.hasAlpha = true; b.update(false); texs.set(t, b); } return b; };
let n = 0;
// mat: ShaderMaterial do Three. ajuste(vs, fs) permite pequenas trocas no texto. Os uniforms são lidos do objeto original a cada desenho.
export function converteMaterial(scene, mat, { inst = false, ajuste, extras = {}, extrasDecl = '' } = {}) {
  let vs = incl(mat.vertexShader), fs = incl(mat.fragmentShader); if (ajuste) [vs, fs] = ajuste(vs, fs);
  vs = normaliza(troca(vs)); fs = normaliza(troca(fs)); const nome = 'tres' + n++;
  const usa = (t, x) => new RegExp('\\b' + x + '\\b').test(t), base = t => ['world', 'view', 'projection'].filter(x => usa(t, x)).map(x => `uniform mat4 ${x};\n`).join('') + (usa(t, 'uCamP') ? 'uniform vec3 uCamP;\n' : '');
  const at = [...vs.matchAll(/attribute (\w+) (\w+);/g)].map(m => m[2]); let decl = '';
  for (const [k, t] of [['position', 'vec3'], ['normal', 'vec3'], ['uv', 'vec2']]) if (!at.includes(k) && usa(vs, k)) { at.push(k); decl += `attribute ${t} ${k};\n`; }
  if (inst) for (let i = 0; i < 4; i++) decl += `attribute vec4 world${i};\n`;
  Effect.ShadersStore[nome + 'VertexShader'] = 'precision highp float;\n' + decl + base(vs) + normaliza(extrasDecl) + vs;
  Effect.ShadersStore[nome + 'FragmentShader'] = 'precision highp float;\n' + base(fs) + fs;
  const U = Object.assign({}, mat.uniforms, extras), sam = Object.keys(U).filter(k => U[k].value && U[k].value.isTexture), add = mat.blending === AdditiveBlending;
  const alfa = add || (mat.transparent && !mat.userData.opaco);
  const m = new BShader(nome, scene, nome, { attributes: at, uniforms: ['world', 'view', 'projection', 'uCamP', ...Object.keys(U).filter(k => !sam.includes(k))], samplers: sam, needAlphaBlending: alfa });
  for (const k of sam) { m.setTexture(k, textura(scene, U[k].value)); delete U[k]; }
  if (add) m.alphaMode = Constants.ALPHA_ADD; if (!mat.depthWrite) m.disableDepthWrite = true;
  if (mat.side === DoubleSide) m.backFaceCulling = false; else { m.backFaceCulling = true; m.cullBackFaces = mat.side !== BackSide; }
  m.onBindObservable.add(() => {
    const e = m.getEffect(); if (!e) return; const c = scene.activeCamera.globalPosition; e.setFloat3('uCamP', c.x, c.y, c.z);
    for (const k in U) { const v = U[k].value; if (typeof v === 'number') e.setFloat(k, v); else if (v.isColor) e.setFloat3(k, v.r, v.g, v.b); else if (Array.isArray(v)) { const f = v._f || (v._f = new Float32Array(v.length * 3)); v.forEach((p, i) => { f[i * 3] = p.x; f[i * 3 + 1] = p.y; f[i * 3 + 2] = p.z; }); e.setArray3(k, f); } else if (v.isVector3 || v.z !== undefined) e.setFloat3(k, v.x, v.y, v.z); }
  });
  m.U = U; return m;
}
export function converteGeometria(scene, geo, nome) {
  const m = new BMesh(nome, scene), vd = new VertexData(), A = geo.attributes; vd.positions = A.position.array; if (A.normal) vd.normals = A.normal.array; if (A.uv) vd.uvs = A.uv.array;
  const ix = geo.index ? Uint32Array.from(geo.index.array) : Uint32Array.from({ length: A.position.count }, (_, i) => i); for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } // frente das faces: convenção do Babylon
  vd.indices = ix; vd.applyToMesh(m, false);
  for (const k in A) if (!['position', 'normal', 'uv'].includes(k) && !A[k].isInstancedBufferAttribute) m.setVerticesData(k, A[k].array, false, A[k].itemSize);
  m.renderingGroupId = 1; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; return m;
}
// malha instanciada: matrizes e atributos por instância compartilham os MESMOS vetores do original; sincronizar() reenvia quando mudam
export function converteInstancias(scene, im, nome, opt = {}) {
  const m = converteGeometria(scene, im.geometry, nome), A = im.geometry.attributes, at = Object.keys(A).filter(k => A[k].isInstancedBufferAttribute); m.material = converteMaterial(scene, im.material, { inst: true, ...opt });
  m.thinInstanceSetBuffer('matrix', im.instanceMatrix.array, 16, false); for (const k of at) m.thinInstanceSetBuffer(k, A[k].array, A[k].itemSize, false);
  let ver = -1; m.sincronizar = () => { if (im.instanceMatrix.version !== ver) { ver = im.instanceMatrix.version; m.thinInstanceBufferUpdated('matrix'); for (const k of at) m.thinInstanceBufferUpdated(k); } m.thinInstanceCount = im.count; m.setEnabled(im.visible && im.count > 0); };
  m.sincronizar(); return m;
}
// segmentos de linha dinâmicos (poeira espacial, chuva): sincronizar(n) reenvia as posições; n = quantos vértices usar
export function converteLinhas(scene, ls, nome) {
  const geo = ls.geometry, pos = geo.attributes.position.array, m = new BMesh(nome, scene), vd = new VertexData(); vd.positions = pos; vd.indices = Uint32Array.from({ length: pos.length / 3 }, (_, i) => i); vd.applyToMesh(m, true);
  for (const k in geo.attributes) if (k !== 'position') m.setVerticesData(k, geo.attributes[k].array, false, geo.attributes[k].itemSize);
  let mat = ls.material; if (!mat.isShaderMaterial) mat = new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uC: { value: mat.color }, uO: { value: mat.opacity } }, vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 uC;uniform float uO;void main(){gl_FragColor=vec4(uC,uO);}' });
  m.material = converteMaterial(scene, mat); m.material.fillMode = Material.LineListDrawMode; m.renderingGroupId = 1; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.alphaIndex = 30;
  m.sincronizar = () => { m.setEnabled(ls.visible); if (ls.visible) { m.updateVerticesData('position', pos); const r = geo.drawRange; m.subMeshes[0].indexCount = Math.min(pos.length / 3, r.count === Infinity ? 1e9 : r.count); } }; return m;
}
