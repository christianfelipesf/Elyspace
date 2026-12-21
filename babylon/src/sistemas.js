// Sistemas distantes (Trappist, Cygnus, Lyra): cada um com estrela própria, cor de luz própria e planetas em órbita.
// Os planetas são iluminados pela estrela do sistema; estrelas dão radiação e viram alvo do radar/dobra/piloto.
import { texMapa } from './terreno.js';
import { MeshBuilder, ShaderMaterial, TransformNode, Vector3, Constants, Mesh } from '@babylonjs/core';
const dir = (az, el) => ({ x: Math.cos(el) * Math.sin(az), y: Math.sin(el), z: Math.cos(el) * Math.cos(az) });
const rgb = h => new Vector3(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);
const SIS = [
  { nome: 'Trappist', az: .9, el: .15, d: 1.0e9, R: 22000, cor: '#ff7a4a', tint: [1.3, .6, .35], planetas: [['Trappist b', 1, 2500, 14e4, '#7a6a5a', '#c8b098'], ['Trappist d', 2, 3600, 26e4, '#4a7a5a', '#8ac8a0'], ['Trappist f', 3, 4200, 40e4, '#6a8ac8', '#c8e0ff']] },
  { nome: 'Cygnus', az: -2.6, el: -.2, d: 1.5e9, R: 45000, cor: '#aac8ff', tint: [.75, .9, 1.4], planetas: [['Cygnus I', 2, 18000, 55e4, '#d8a070', '#f0d8b0'], ['Cygnus II', 1, 3000, 25e4, '#9a5a3a', '#d89a6a']] },
  { nome: 'Lyra', az: 2.1, el: .5, d: 1.9e9, R: 38000, cor: '#ffd27a', tint: [1.1, .95, .6], planetas: [['Lyra a', 1, 2800, 20e4, '#8a8a7a', '#c8c8b8'], ['Lyra b', 3, 3000, 36e4, '#c8d8e8', '#f4f8ff'], ['Lyra c', 2, 21000, 70e4, '#c8a0e0', '#f0e0ff']] },
];
export function criarSistemas(scene, alvos) {
  const todos = [];
  const marca = m => { m.renderingGroupId = 1; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; return m; };
  for (const S of SIS) {
    const c = dir(S.az, S.el), p = { x: c.x * S.d, y: c.y * S.d, z: c.z * S.d };
    const mesh = marca(MeshBuilder.CreateSphere(S.nome, { diameter: 2, segments: 40 }, scene));
    const mat = new ShaderMaterial('sol' + S.nome, scene, 'sol', { attributes: ['position', 'normal'], uniforms: ['world', 'worldViewProjection', 'uT', 'uTint'] }); mat.setVector3('uTint', new Vector3(...S.tint)); mesh.material = mat;
    const cor = marca(MeshBuilder.CreatePlane('corona', { size: 2 }, scene)); cor.parent = mesh; cor.scaling.setAll(5); cor.billboardMode = Mesh.BILLBOARDMODE_ALL;
    const mc = new ShaderMaterial('cor' + S.nome, scene, 'corona', { attributes: ['position', 'uv'], uniforms: ['worldViewProjection', 'uCor', 'uK'], needAlphaBlending: true }); mc.setVector3('uCor', new Vector3(S.tint[0] * .8, S.tint[1] * .7, S.tint[2] * .55)); mc.setFloat('uK', .9); mc.alphaMode = Constants.ALPHA_ADD; mc.backFaceCulling = false; mc.disableDepthWrite = true; cor.material = mc;
    const estrela = { nome: 'Estrela ' + S.nome, luzPropria: true, sunV: new Vector3(), estrela: true, tipo: -1, R: S.R, p, mesh, mat, cor: S.cor, SISTEMA: S };
    alvos.push(estrela); todos.push(estrela);
    S.planetas.forEach(([nome, tipo, R, orb, A, B], i) => {
      const pm = marca(MeshBuilder.CreateSphere(nome, { diameter: 2, segments: 44 }, scene));
      const m = new ShaderMaterial(nome, scene, 'planeta', { attributes: ['position', 'normal'], uniforms: ['world', 'worldViewProjection', 'uSun', 'uA', 'uB', 'uC', 'uTipo', 'uSeed', 'uAlt', 'uT', 'uR'], samplers: ['uHeight'] });
      m.setVector3('uA', rgb(A)); m.setVector3('uB', rgb(B)); m.setVector3('uC', rgb(B).scale(.8)); m.setFloat('uTipo', tipo); m.setFloat('uSeed', 20 + i * 3 + SIS.indexOf(S)); m.setFloat('uR', R); m.setFloat('uT', 0); m.setFloat('uAlt', 1e6);
      const sunV = new Vector3(0, 0, 1); m.setVector3('uSun', sunV); m.setTexture('uHeight', texMapa); pm.material = m;
      const o = { nome, tipo, R, mesh: pm, mat: m, sunV, luzPropria: true, cor: B, p: { ...p }, estr: estrela, orbR: S.R * (6 + i * 5) + orb, ang: i * 2.1 + SIS.indexOf(S), w: .03 / (i + 1) };
      alvos.push(o); todos.push(o);
    });
  }
  return {
    atualizar(t) {
      for (const o of todos) if (o.estr) { const e = o.estr, a = o.ang + t * o.w; o.p = { x: e.p.x + Math.cos(a) * o.orbR, y: e.p.y + Math.sin(a * .7) * o.orbR * .05, z: e.p.z + Math.sin(a) * o.orbR }; const dx = e.p.x - o.p.x, dy = e.p.y - o.p.y, dz = e.p.z - o.p.z, d = Math.hypot(dx, dy, dz) || 1; o.sunV.copyFromFloats(dx / d, dy / d, dz / d); }
        else o.mat.setFloat('uT', t);
    },
  };
}
