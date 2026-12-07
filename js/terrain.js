'use strict';
/* ============================================================
   MÓDULO: Terreno — só o avatar do foguete em 3ª pessoa
   (o jogo é 100% 3D agora: sem voxel, os mundos são as esferas)
   ============================================================ */
const Terreno = (() => {
  const { scene } = Cena;
  // avatar em 3ª pessoa
  const eu = new THREE.Group(), mb = c => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide });
  eu.rotation.order = 'YXZ'; eu.scale.setScalar(1.5);
  const corpo = new THREE.Mesh(new THREE.BoxGeometry(.8, .4, 1.4), mb(0x3a8fd9)),
    cabeca = new THREE.Mesh(new THREE.BoxGeometry(.6, .6, .6), mb(0xe0b48c));
  cabeca.position.set(0, .05, -1); eu.add(corpo, cabeca);
  for (const s of [1, -1]) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(
      [.4 * s, .1, -.5, 3.4 * s, -.1, .2, 3 * s, -.1, 1.6, .4 * s, .1, -.5, 3 * s, -.1, 1.6, .4 * s, .1, 1.1]), 3));
    eu.add(new THREE.Mesh(g, mb(0x8a7fa8)));
  }
  scene.add(eu);
  return { eu };
})();
