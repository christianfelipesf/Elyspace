// Espaço profundo (porte reduzido de js/profundo.js + comet de fenomenos.js): nebulosas, pulsar, planetária, aglomerado globular,
// buraco negro, galáxias e um cometa. Tudo é "impostor" (mesma direção, mais perto) e vira alvo do radar/dobra/piloto automático.
import { texMapa } from './terreno.js';
import { MeshBuilder, ShaderMaterial, StandardMaterial, TransformNode, Vector3, Color3, Quaternion, Constants, Mesh } from '@babylonjs/core';
import { C } from './config.js';

const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const len = v => Math.hypot(v.x, v.y, v.z);
const dir = (az, el) => ({ x: Math.cos(el) * Math.sin(az), y: Math.sin(el), z: Math.cos(el) * Math.cos(az) });
const col = h => Vector3.FromArray([parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255]);

export function criarProfundo(scene, alvos, SOL) {
  const quad = (pai, modo, o) => {   // uma camada de nuvem: plano com vértice de billboard
    const m = MeshBuilder.CreatePlane('nv', { size: 2 }, scene); m.parent = pai; m.renderingGroupId = 1; m.isPickable = false; m.alwaysSelectAsActiveMesh = true;
    const s = new ShaderMaterial('nv', scene, 'nuvem', { attributes: ['position', 'uv'], uniforms: ['world', 'view', 'projection', 'uRot', 'uOff', 'uModo', 'uSeed', 'uK', 'uT', 'uC1', 'uC2', 'uTilt'], needAlphaBlending: true });
    s.setFloat('uModo', modo); s.setFloat('uSeed', o.seed || 0); s.setFloat('uK', o.k || 1); s.setFloat('uT', 0); s.setFloat('uRot', o.rot || 0); s.setFloat('uTilt', o.tilt || 1);
    s.setVector3('uC1', col(o.c1 || '#ffffff')); s.setVector3('uC2', col(o.c2 || o.c1 || '#ffffff')); s.setArray2('uOff', [(o.ox || 0), (o.oy || 0)]);
    s.alphaMode = modo === 5 ? Constants.ALPHA_COMBINE : Constants.ALPHA_ADD; s.backFaceCulling = false; s.disableDepthWrite = true; m.material = s; m.scaling.setAll(o.esc || 1); m.position.setAll(0);
    m.onBeforeRenderObservable.add(() => 0); return { m, s };
  };
  const feixeMat = (c, k) => { const s = new ShaderMaterial('fx', scene, 'feixe', { attributes: ['position', 'normal', 'uv'], uniforms: ['world', 'worldViewProjection', 'uCor', 'uK', 'uT'], needAlphaBlending: true }); s.setVector3('uCor', col(c)); s.setFloat('uK', k); s.setFloat('uT', 0); s.alphaMode = Constants.ALPHA_ADD; s.backFaceCulling = false; s.disableDepthWrite = true; return s; };
  const lista = [], upd = [];
  // cada objeto: raiz com escala 1 (o main aplica Rv*kk), filhos em tamanho real (u). R = raio físico (chegada/colisão).
  function novo(def) {
    const raiz = new TransformNode(def.nome, scene);
    const p = dir(def.az, def.el), d = def.d;
    const o = { nome: def.nome, deep: true, tipo: -2, R: def.R, Rv: 1, mesh: raiz, p: { x: p.x * d, y: p.y * d, z: p.z * d }, cor: def.cor, solido: !!def.solido };
    alvos.push(o); lista.push(o); return o;
  }
  const nuvens = (o, modo, camadas) => camadas.map(c => quad(o.mesh, modo, c));

  // --- nebulosas de emissão ---
  const neb = (nome, az, el, d, R, c1, c2, seed) => { const o = novo({ nome, az, el, d, R: R * .08, cor: c1 }); const cs = nuvens(o, 0, [0, 1, 2, 3].map(i => ({ seed: seed + i * 1.7, k: .9, rot: i * 1.1, esc: R * (1 - i * .12), c1, c2, ox: (i - 1.5) * .08, oy: ((i * 7) % 3 - 1) * .06 }))); upd.push(t => cs.forEach(c => c.s.setFloat('uT', t))); return o; };
  neb('Nebulosa do Caranguejo-Rosa', .6, .25, 2.2e9, 3.2e8, '#ff5a9a', '#7a8cff', 1);
  neb('Berçário de Órion', -1.9, -.18, 4.5e9, 5.5e8, '#ff9a4a', '#ff3a6a', 5);
  neb('Nebulosa da Lagoa Azul', 2.7, .5, 7e9, 4e8, '#4aa8ff', '#9a6aff', 9);
  // --- planetária com anã branca ---
  { const o = novo({ nome: 'Nebulosa do Olho', az: 1.2, el: -.45, d: 1.6e9, R: 2e6, cor: '#6fe6d4' }); const cs = nuvens(o, 4, [{ seed: 2, k: 1, esc: 1.6e8, c1: '#6fe6d4', c2: '#3a7bff' }, { seed: 6, k: .8, esc: 1.1e8, c1: '#ffffff', c2: '#6fe6d4', rot: 1 }]); const an = quad(o.mesh, 3, { k: 1, esc: 3e7, c1: '#ffffff' }); upd.push(t => cs.forEach(c => c.s.setFloat('uT', t))); }
  // --- aglomerado globular ---
  { const o = novo({ nome: 'Aglomerado Globular M-Ω', az: -.7, el: .6, d: 3.4e9, R: 1e7, cor: '#ffe2b0' }); nuvens(o, 1, [{ seed: 3, k: 1.1, esc: 2.4e8, c1: '#ffe2b0', c2: '#9ab8ff' }]); }
  // --- pulsar com feixes ---
  { const o = novo({ nome: 'Pulsar da Garra', az: 2.2, el: -.1, d: 2.8e9, R: 4e6, cor: '#8fd6ff' });
    nuvens(o, 0, [{ seed: 11, k: .55, esc: 3e8, c1: '#5aa0ff', c2: '#c08aff' }, { seed: 12, k: .45, esc: 2.2e8, c1: '#8fd6ff', c2: '#ff9ad0', rot: .9 }]);
    quad(o.mesh, 3, { k: 1.6, esc: 4e7, c1: '#dff4ff' });
    const eixo = new TransformNode('eixo', scene); eixo.parent = o.mesh; eixo.rotation.z = .5;
    const gira = new TransformNode('gira', scene); gira.parent = eixo; gira.rotation.x = .5;
    for (const s of [1, -1]) { const f = MeshBuilder.CreateCylinder('feixe', { diameterTop: 2.4e7, diameterBottom: 1e6, height: 4e8, tessellation: 20, cap: Mesh.NO_CAP }, scene); f.parent = gira; f.position.y = s * 2e8; if (s < 0) f.rotation.x = Math.PI; f.material = feixeMat('#9ad8ff', 1.4); f.renderingGroupId = 1; f.isPickable = false; f.alwaysSelectAsActiveMesh = true; upd.push(t => f.material.setFloat('uT', t)); }
    upd.push(t => { gira.rotation.y = t * 3.1; }); }
  // --- galáxias distantes ---
  [['Galáxia da Espiral Azul', .1, .8, 2.6e10, 2.4e9, '#aac8ff', 1.2, .5], ['Galáxia do Redemoinho', -2.4, -.7, 3.8e10, 3e9, '#ffd8a8', 4.1, .75], ['Galáxia Anã Ω', 1.9, .95, 3e10, 1.2e9, '#ffc0e0', 7, .45]].forEach(([nome, az, el, d, R, c, seed, tilt]) => {
    const o = novo({ nome, az, el, d, R: R * .02, cor: c }); nuvens(o, 2, [{ seed, k: 1, esc: R, c1: '#fff3dc', c2: c, tilt, rot: seed }]); });
  // --- buraco negro (horizonte sólido, disco, anel de fótons) ---
  const Rh = 25000; let bn;
  { const o = bn = novo({ nome: 'Buraco Negro Ouroboros', az: -2.2, el: .15, d: 1.2e9, R: Rh, cor: '#ffb070', solido: true }); o.grav = Rh * 30; o.Rv = 1;
    const hor = MeshBuilder.CreateSphere('hor', { diameter: Rh * 2, segments: 32 }, scene); hor.parent = o.mesh; const mh = new StandardMaterial('hor', scene); mh.emissiveColor = Color3.Black(); mh.disableLighting = true; mh.specularColor = Color3.Black(); hor.material = mh; hor.renderingGroupId = 1; hor.isPickable = false; hor.alwaysSelectAsActiveMesh = true;
    const inc = new TransformNode('inc', scene); inc.parent = o.mesh; inc.rotation.set(Math.PI / 2 + .3, 0, .2);
    const disco = MeshBuilder.CreateDisc('disco', { radius: Rh * 7, tessellation: 96 }, scene); disco.parent = inc; const sd = new ShaderMaterial('disco', scene, 'disco', { attributes: ['position'], uniforms: ['worldViewProjection', 'uIn', 'uT'], needAlphaBlending: true });
    sd.setFloat('uIn', 2.4 / 7); sd.setFloat('uT', 0); sd.alphaMode = Constants.ALPHA_ADD; sd.backFaceCulling = false; sd.disableDepthWrite = true; disco.material = sd; disco.renderingGroupId = 1; disco.isPickable = false; disco.alwaysSelectAsActiveMesh = true; upd.push(t => sd.setFloat('uT', t));
    quad(o.mesh, 4, { k: 1.3, esc: Rh * 4.2, c1: '#ffcf90', c2: '#ff8a3a', seed: 3 });
    quad(o.mesh, 3, { k: .9, esc: Rh * 22, c1: '#ffb070' }); }

  // --- quasar com jatos ---
  { const o = novo({ nome: 'Quasar Farol', az: -.3, el: -.7, d: 2.2e10, R: 1e7, cor: '#cfe2ff' }); quad(o.mesh, 3, { k: 2, esc: 6e8, c1: '#dfeaff' }); quad(o.mesh, 0, { seed: 21, k: .5, esc: 9e8, c1: '#8aa8ff', c2: '#ffffff' });
    for (const s of [1, -1]) { const f = MeshBuilder.CreateCylinder('jato', { diameterTop: 6e7, diameterBottom: 2e6, height: 2.4e9, tessellation: 20, cap: Mesh.NO_CAP }, scene); f.parent = o.mesh; f.position.y = s * 1.2e9; f.rotation.z = .35; if (s < 0) f.rotation.x = Math.PI; f.material = feixeMat('#9ab8ff', 1.2); f.renderingGroupId = 1; f.isPickable = false; f.alwaysSelectAsActiveMesh = true; upd.push(t => f.material.setFloat('uT', t)); } }
  // --- remanescente de supernova ---
  { const o = novo({ nome: 'Remanescente do Véu', az: 3.3, el: .3, d: 5.5e9, R: 3e7, cor: '#ff7ab0' }); const cs = nuvens(o, 4, [{ seed: 7, k: .9, esc: 5e8, c1: '#ff7ab0', c2: '#7a9aff' }, { seed: 9, k: .6, esc: 4e8, c1: '#7affc8', c2: '#ff9a4a', rot: 1.4 }]); const c2 = nuvens(o, 0, [{ seed: 31, k: .6, esc: 5.5e8, c1: '#ff5a8a', c2: '#5a8aff' }]); upd.push(t => [...cs, ...c2].forEach(c => c.s.setFloat('uT', t))); }
  // --- Anel de Cygnus (megaestrutura) ---
  { const o = novo({ nome: 'Anel de Cygnus', az: -1.1, el: -.35, d: 6e8, R: 2e7, cor: '#ffd9a0' }); const t = MeshBuilder.CreateTorus('anelC', { diameter: 4e8, thickness: 8e6, tessellation: 96 }, scene); t.parent = o.mesh; t.rotation.set(1.1, .4, 0); const m = new StandardMaterial('anelC', scene); m.emissiveColor = new Color3(1, .72, .35); m.disableLighting = true; t.material = m; t.renderingGroupId = 1; t.isPickable = false; t.alwaysSelectAsActiveMesh = true;
    const t2 = MeshBuilder.CreateTorus('anelC2', { diameter: 4e8, thickness: 3e7, tessellation: 96 }, scene); t2.parent = o.mesh; t2.rotation.set(1.1, .4, 0); t2.scaling.y = .12; const m2 = new StandardMaterial('anelC2', scene); m2.emissiveColor = new Color3(.25, .2, .12); m2.disableLighting = true; t2.material = m2; t2.renderingGroupId = 1; t2.isPickable = false; t2.alwaysSelectAsActiveMesh = true; }
 // --- nebulosa escura (Saco de Carvão): engole as estrelas atrás dela ---
  { const o = novo({ nome: 'Saco de Carvão', az: 1.55, el: .12, d: 1.5e9, R: 3e6, cor: '#9a8a7a' }); nuvens(o, 5, [0, 1, 2].map(i => ({ seed: 40 + i * 2.3, k: 1.6, rot: i * 1.3, esc: 2.4e8 * (1 - i * .14), ox: (i - 1) * .05, oy: (i % 2 - .5) * .05 }))); }
  // --- mundos em órbita do buraco negro (iluminados pelo disco de acreção) ---
  const mundosBN = [['Ouroboros I', 22, 1800, [90, 60, 40], [200, 130, 70]], ['Ouroboros II', 38, 2600, [60, 70, 110], [120, 150, 220]]].map(([nome, orbR, R, A, B], i) => {
    const mesh = MeshBuilder.CreateSphere(nome, { diameter: 2, segments: 40 }, scene); mesh.renderingGroupId = 1; mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true;
    const mat = new ShaderMaterial(nome, scene, 'planeta', { attributes: ['position', 'normal'], uniforms: ['world', 'worldViewProjection', 'uSun', 'uA', 'uB', 'uC', 'uTipo', 'uSeed', 'uAlt', 'uT', 'uR'], samplers: ['uHeight'] });
    mat.setVector3('uA', new Vector3(A[0] / 255, A[1] / 255, A[2] / 255)); mat.setVector3('uB', new Vector3(B[0] / 255, B[1] / 255, B[2] / 255)); mat.setVector3('uC', new Vector3(1, 1, 1)); mat.setFloat('uTipo', 1); mat.setFloat('uSeed', 11 + i); mat.setFloat('uR', R); mat.setFloat('uT', 0); mat.setFloat('uAlt', 1e6);
    const sunV = new Vector3(0, 0, 1); mat.setVector3('uSun', sunV); mat.setTexture('uHeight', texMapa); mesh.material = mat;
    const o = { nome, tipo: 1, R, mesh, mat, sunV, cor: '#ffb070', p: { x: bn.p.x, y: bn.p.y, z: bn.p.z }, orbR: Rh * orbR, ang: i * 2.4, w: .02 / (i + 1), luzPropria: true }; alvos.push(o); return o;
  });
  // --- cometa (órbita elíptica em dupla precisão, cauda sempre oposta ao Sol) ---
  const cometa = novo({ nome: 'Cometa Vagante', az: 0, el: 0, d: 1, R: 900, cor: '#bfe8ff' });
  { const m = cometa.mesh, nuc = MeshBuilder.CreateSphere('nuc', { diameter: 1800, segments: 12 }, scene); nuc.parent = m; const sn = new StandardMaterial('nuc', scene); sn.diffuseColor = new Color3(.35, .33, .3); sn.specularColor = Color3.Black(); nuc.material = sn; nuc.renderingGroupId = 1; nuc.isPickable = false; nuc.alwaysSelectAsActiveMesh = true;
    quad(m, 3, { k: .8, esc: 9000, c1: '#9ad8ff' });
    cometa.cauda = MeshBuilder.CreateCylinder('cauda', { diameterTop: 14000, diameterBottom: 600, height: 120000, tessellation: 16, cap: Mesh.NO_CAP }, scene); cometa.cauda.parent = m; cometa.cauda.material = feixeMat('#8fd6ff', 1.3); cometa.cauda.renderingGroupId = 1; cometa.cauda.isPickable = false; cometa.cauda.alwaysSelectAsActiveMesh = true; upd.push(t => cometa.cauda.material.setFloat('uT', t));
    cometa.cauda2 = MeshBuilder.CreateCylinder('cauda2', { diameterTop: 24000, diameterBottom: 900, height: 90000, tessellation: 16, cap: Mesh.NO_CAP }, scene); cometa.cauda2.parent = m; cometa.cauda2.material = feixeMat('#ffe8c0', .7); cometa.cauda2.renderingGroupId = 1; cometa.cauda2.isPickable = false; cometa.cauda2.alwaysSelectAsActiveMesh = true; }
  const Y = new Vector3(0, 1, 0), tn = new Vector3();
  function cometaOrbita(t) {
    const a = 2.4 * C.UA, e = .82, per = a * (1 - e), inc = .4, M = t * .0004, Ea = M + e * Math.sin(M); // órbita acelerada para dar para ver
    const x = a * (Math.cos(Ea) - e), z = a * Math.sqrt(1 - e * e) * Math.sin(Ea);
    cometa.p = { x: SOL.p.x + x * Math.cos(inc) - 0, y: SOL.p.y + x * Math.sin(inc) * .4, z: SOL.p.z + z };
    const s = sub(cometa.p, SOL.p), d = len(s), n = { x: s.x / d, y: s.y / d, z: s.z / d };
    const k = Math.min(3, Math.max(.25, 1.4 * C.UA / d)); tn.copyFromFloats(n.x, n.y, n.z);
    for (const [c, f] of [[cometa.cauda, 1], [cometa.cauda2, .75]]) { if (!c.rotationQuaternion) c.rotationQuaternion = new Quaternion(); Quaternion.FromUnitVectorsToRef(Y, tn, c.rotationQuaternion); c.scaling.set(1, k * f, 1); c.position.copyFromFloats(n.x * 60000 * k * f, n.y * 60000 * k * f, n.z * 60000 * k * f); }
    return per;
  }
  return {
    lista, bn,
    atualizar(t) { cometaOrbita(t); for (const f of upd) f(t); for (const o of mundosBN) { const a = o.ang + t * o.w; o.p = { x: bn.p.x + Math.cos(a) * o.orbR, y: bn.p.y, z: bn.p.z + Math.sin(a) * o.orbR }; const d = Math.hypot(bn.p.x - o.p.x, bn.p.z - o.p.z) || 1; o.sunV.copyFromFloats((bn.p.x - o.p.x) / d, 0, (bn.p.z - o.p.z) / d); } },
    // gravidade do buraco negro: puxa a nave (deslocamento em u/s) e engole ao cruzar o horizonte (tratado no main)
    forca(pos) { const b = bn, r = sub(b.p, pos), d = len(r); if (d > b.grav) return null; const g = 900 * Math.pow(b.grav / d, 2) * (b.R / d) * 6; const k = Math.min(g, 40000) / d; return { x: r.x * k, y: r.y * k, z: r.z * k }; },
  };
}
