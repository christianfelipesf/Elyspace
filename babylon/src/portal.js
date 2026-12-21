// Portais (porte reduzido de js/portal.js): pares de anéis que ligam dois mundos. Atravessar um leva ao outro.
import { MeshBuilder, ShaderMaterial, StandardMaterial, TransformNode, Vector3, Color3, Quaternion, Constants } from '@babylonjs/core';
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const len = v => Math.hypot(v.x, v.y, v.z);
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const PARES = [['Terra', 'Júpiter', '#8a5bff', '#44ddff'], ['Marte', 'Netuno', '#ff8a3a', '#ffd740']];

export function criarPortais(scene, mundo, alvos, aviso) {
  const lista = [], Z = new Vector3(0, 0, 1), tn = new Vector3();
  const mk = (corpo, c1, c2, par) => {
    const up = (() => { const r = { x: corpo.p.x - mundo.sol.x, y: corpo.p.y - mundo.sol.y, z: corpo.p.z - mundo.sol.z }; if (corpo.nome === 'Terra') return { x: .55, y: .1, z: .83 }; const l = len(r) || 1; return { x: -r.x / l, y: -r.y / l, z: -r.z / l }; })();
    const h = corpo.R + Math.max(2500, corpo.R * .6), R = 90;
    const nome = 'Portal · ' + corpo.nome;
    const raiz = new TransformNode(nome, scene); raiz.rotationQuaternion = new Quaternion();
    const n = { x: -up.z, y: 0, z: up.x }; const nl = Math.hypot(n.x, n.z) || 1; n.x /= nl; n.z /= nl; // anel de pé, de frente para quem vem do lado
    tn.copyFromFloats(n.x, n.y, n.z); Quaternion.FromUnitVectorsToRef(Z, tn, raiz.rotationQuaternion);
    const disco = MeshBuilder.CreateDisc('pd', { radius: 1, tessellation: 48 }, scene); disco.parent = raiz;
    const sm = new ShaderMaterial('pd', scene, 'portal', { attributes: ['position'], uniforms: ['worldViewProjection', 'uT', 'uC1', 'uC2'], needAlphaBlending: true });
    sm.setVector3('uC1', Vector3.FromArray([parseInt(c1.slice(1, 3), 16) / 255, parseInt(c1.slice(3, 5), 16) / 255, parseInt(c1.slice(5, 7), 16) / 255])); sm.setVector3('uC2', Vector3.FromArray([parseInt(c2.slice(1, 3), 16) / 255, parseInt(c2.slice(3, 5), 16) / 255, parseInt(c2.slice(5, 7), 16) / 255]));
    sm.setFloat('uT', 0); sm.alphaMode = Constants.ALPHA_ADD; sm.backFaceCulling = false; sm.disableDepthWrite = true; disco.material = sm;
    const aro = MeshBuilder.CreateTorus('pa', { diameter: 2, thickness: .09, tessellation: 48 }, scene); aro.parent = raiz; aro.rotation.x = Math.PI / 2; const am = new StandardMaterial('pa', scene); am.emissiveColor = Color3.FromHexString(c2); am.disableLighting = true; aro.material = am;
    for (const m of [disco, aro]) { m.renderingGroupId = 1; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; }
    const o = { nome, deep: true, tipo: -3, R, mesh: raiz, p: { x: corpo.p.x + up.x * h, y: corpo.p.y + up.y * h, z: corpo.p.z + up.z * h }, cor: c2, n, par, s0: null, sm };
    alvos.push(o); lista.push(o); return o;
  };
  PARES.forEach(([a, b, c1, c2]) => { const A = mk(mundo.corpos.find(c => c.nome === a), c1, c2), B = mk(mundo.corpos.find(c => c.nome === b), c1, c2); A.par = B; B.par = A; });
  // buraco de minhoca espontâneo: abre à frente da nave no espaço, dura 45 s e leva a um objeto do espaço profundo
  let proxW = 60 + Math.random() * 60, worm = null; const profundos = alvos.filter(a => a.deep && a.tipo === -2);
  function abrirWorm(pos, fwd) {
    const raiz = new TransformNode('Buraco de minhoca', scene); raiz.rotationQuaternion = new Quaternion(); tn.copyFromFloats(fwd.x, fwd.y, fwd.z); Quaternion.FromUnitVectorsToRef(Z, tn, raiz.rotationQuaternion);
    const disco = MeshBuilder.CreateDisc('wd', { radius: 1, tessellation: 40 }, scene); disco.parent = raiz; const sm = new ShaderMaterial('wd', scene, 'portal', { attributes: ['position'], uniforms: ['worldViewProjection', 'uT', 'uC1', 'uC2'], needAlphaBlending: true });
    sm.setVector3('uC1', new Vector3(.2, 1, .7)); sm.setVector3('uC2', new Vector3(.3, .4, 1)); sm.setFloat('uT', 0); sm.alphaMode = Constants.ALPHA_ADD; sm.backFaceCulling = false; sm.disableDepthWrite = true; disco.material = sm; disco.renderingGroupId = 1; disco.isPickable = false; disco.alwaysSelectAsActiveMesh = true;
    const dest = profundos[Math.floor(Math.random() * profundos.length)];
    worm = { raiz, sm, p: { x: pos.x + fwd.x * 2500, y: pos.y + fwd.y * 2500, z: pos.z + fwd.z * 2500 }, n: { x: fwd.x, y: fwd.y, z: fwd.z }, R: 120, vida: 45, s0: null, dest };
    aviso('🕳 buraco de minhoca aberto à frente → ' + dest.nome);
  }
  let cool = 0;
  return {
    lista,
    // devolve true se a nave atravessou um portal (pos é alterado)
    atualizar(dt, t, pos, fwd, livre) {
      cool -= dt; let salto = false;
      proxW -= dt; if (proxW <= 0 && livre && !worm && fwd) { proxW = 150 + Math.random() * 120; abrirWorm(pos, fwd); }
      if (worm) { worm.vida -= dt; worm.sm.setFloat('uT', t); worm.raiz.position.copyFromFloats(worm.p.x - pos.x, worm.p.y - pos.y, worm.p.z - pos.z); worm.raiz.scaling.setAll(worm.R * Math.min(1, worm.vida / 3));
        const d = sub(pos, worm.p), s = dot(d, worm.n), rad = Math.sqrt(Math.max(0, dot(d, d) - s * s));
        if (cool <= 0 && worm.s0 !== null && worm.s0 * s <= 0 && rad < worm.R) { const o = worm.dest, ux = o.p.x, uy = o.p.y, uz = o.p.z, L = Math.hypot(ux, uy, uz) || 1, off = (o.Rv ? 4e8 : 4e8); pos.x = ux - ux / L * off; pos.y = uy - uy / L * off; pos.z = uz - uz / L * off; cool = 3; salto = true; aviso('✦ Saída do buraco de minhoca: ' + o.nome); worm.vida = 0; }
        worm.s0 = s; if (worm.vida <= 0) { worm.raiz.getChildMeshes().forEach(m => m.dispose()); worm.raiz.dispose(); worm = null; } }
      for (const o of lista) {
        o.sm.setFloat('uT', t);
        const d = sub(pos, o.p), s = dot(d, o.n), rad = Math.sqrt(Math.max(0, dot(d, d) - s * s));
        if (cool <= 0 && o.s0 !== null && o.s0 * s <= 0 && rad < o.R) {
          const q = o.par, dir = s >= 0 ? 1 : -1; pos.x = q.p.x + q.n.x * dir * 140; pos.y = q.p.y + q.n.y * dir * 140; pos.z = q.p.z + q.n.z * dir * 140; cool = 3; salto = true;
          aviso('✦ Salto pelo portal → ' + q.nome.replace('Portal · ', '')); q.s0 = null; o.s0 = null; continue;
        }
        o.s0 = s;
      }
      return salto;
    },
  };
}
