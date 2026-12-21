// Evento aleatório: naves alienígenas passam por perto (discos e esferas com satélites), grandes e com luzes.
import { MeshBuilder, PBRMaterial, StandardMaterial, TransformNode, Vector3, Color3 } from '@babylonjs/core';
const ESC = 7;
export function criarAlien(scene, aviso) {
  const lista = []; let prox = 40 + Math.random() * 40;
  const emi = (h) => { const m = new StandardMaterial('ae', scene); m.emissiveColor = Color3.FromHexString(h); m.disableLighting = true; return m; };
  const casco = new PBRMaterial('ac', scene); casco.albedoColor = new Color3(.55, .6, .65); casco.metallic = .9; casco.roughness = .3;
  const marca = m => { m.renderingGroupId = 1; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; return m; };
  function criar(tipo) {
    const n = new TransformNode('alien', scene), luzes = [];
    if (tipo === 0) { // disco com anel de luzes e cúpula
      const d = marca(MeshBuilder.CreateSphere('d', { diameter: 7 * ESC, segments: 24 }, scene)); d.scaling.y = .22; d.parent = n; d.material = casco;
      const c = marca(MeshBuilder.CreateSphere('c', { diameter: 3 * ESC, segments: 16 }, scene)); c.position.y = .5 * ESC; c.scaling.y = .6; c.parent = n; c.material = emi('#7affc8');
      const ar = marca(MeshBuilder.CreateTorus('r', { diameter: 6.4 * ESC, thickness: .25 * ESC, tessellation: 40 }, scene)); ar.parent = n; ar.material = emi('#7affc8');
      for (let i = 0; i < 8; i++) { const l = marca(MeshBuilder.CreateSphere('l', { diameter: .4 * ESC, segments: 6 }, scene)); l.parent = n; l.material = emi(i % 2 ? '#ffb040' : '#ff5ad0'); luzes.push(l); }
    } else { // esfera brilhante com anel e faíscas em órbita
      const o = marca(MeshBuilder.CreateSphere('o', { diameter: 5 * ESC, segments: 20 }, scene)); o.parent = n; o.material = emi('#a58bff');
      const ar = marca(MeshBuilder.CreateTorus('r', { diameter: 8 * ESC, thickness: .3 * ESC, tessellation: 40 }, scene)); ar.parent = n; ar.rotation.x = 1.1; ar.material = casco;
      for (let i = 0; i < 6; i++) { const l = marca(MeshBuilder.CreateSphere('l', { diameter: .6 * ESC, segments: 6 }, scene)); l.parent = n; l.material = emi('#ffffff'); luzes.push(l); }
    }
    return { n, tipo, luzes };
  }
  return {
    lista, forcar() { prox = 0; },
    atualizar(dt, t, pos, nearAlt) {
      prox -= dt;
      if (prox <= 0 && nearAlt > 2500 && lista.length === 0) {
        prox = 90 + Math.random() * 60; const k = 1 + Math.floor(Math.random() * 3); const az = Math.random() * 6.283, d = 800 + Math.random() * 500;
        const base = { x: pos.x + Math.cos(az) * d, y: pos.y + (Math.random() - .5) * 300, z: pos.z + Math.sin(az) * d }, vd = { x: -Math.sin(az) * .8 - Math.cos(az) * .3, y: 0, z: Math.cos(az) * .8 - Math.sin(az) * .3 }, vl = Math.hypot(vd.x, vd.z), v = 70 + Math.random() * 80;
        for (let i = 0; i < k; i++) { const a = criar(Math.random() < .5 ? 0 : 1); a.p = { x: base.x + i * 60, y: base.y + i * 25, z: base.z + i * 50 }; a.v = { x: vd.x / vl * v, y: 0, z: vd.z / vl * v }; lista.push(a); }
        aviso('⚠ ' + k + (k > 1 ? ' naves desconhecidas' : ' nave desconhecida') + ' detectada' + (k > 1 ? 's' : '') + ' por perto');
      }
      for (const a of lista) {
        a.p.x += a.v.x * dt; a.p.y += a.v.y * dt; a.p.z += a.v.z * dt; a.n.position.copyFromFloats(a.p.x - pos.x, a.p.y - pos.y, a.p.z - pos.z); a.n.rotation.y += dt * .6;
        a.luzes.forEach((l, i) => { const w = t * 2 + i * 6.283 / a.luzes.length; l.position.set(Math.cos(w) * (a.tipo ? 4.6 : 3.3) * ESC, a.tipo ? Math.sin(w * 1.7) * 2 * ESC : -.05 * ESC, Math.sin(w) * (a.tipo ? 4.6 : 3.3) * ESC); });
      }
      for (let i = lista.length - 1; i >= 0; i--) { const a = lista[i], d = Math.hypot(a.p.x - pos.x, a.p.y - pos.y, a.p.z - pos.z); if (d > 5200) { a.n.getChildMeshes().forEach(m => m.dispose()); a.n.dispose(); lista.splice(i, 1); } }
    },
  };
}
