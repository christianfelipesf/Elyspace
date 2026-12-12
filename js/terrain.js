'use strict';
/* ============================================================
   MÓDULO: Terreno — só o avatar da nave em 3ª pessoa
   (o jogo é 100% 3D agora: sem voxel, os mundos são as esferas)
   ============================================================ */
const Terreno = (() => {
  const { scene } = Cena;
  // nave em 3ª pessoa — mesma identidade do cockpit: casco azul-marinho, canopy de vidro ciano, detalhes âmbar
  const eu = new THREE.Group(), mb = c => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide });
  eu.rotation.order = 'YXZ'; eu.scale.setScalar(1.5);
  const corpoLeve = new THREE.Group(); eu.add(corpoLeve); // só o casco simples: dá para esconder (o jogo usa o Heroi) sem sumir com chamas/plasma presos em eu
  const casco = mb(0x18284a), escuro = mb(0x0a1228), painelM = mb(0x22345e), cianoM = mb(0x44ddff), ambarM = mb(0xffb040);
  const vidroM = new THREE.MeshBasicMaterial({ color: 0x8fe9ff, transparent: true, opacity: .55, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const fusGeo = new THREE.CylinderGeometry(.46, .24, 2.9, 10); fusGeo.rotateX(Math.PI / 2);
  const fuselagem = new THREE.Mesh(fusGeo, casco); fuselagem.position.z = .15; corpoLeve.add(fuselagem);
  const narizGeo = new THREE.ConeGeometry(.24, 1.15, 10); narizGeo.rotateX(-Math.PI / 2);
  const nariz = new THREE.Mesh(narizGeo, painelM); nariz.position.z = -1.85; corpoLeve.add(nariz);
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(.34, 14, 10), vidroM);
  canopy.scale.set(.88, .52, 1.45); canopy.position.set(0, .28, -.55); corpoLeve.add(canopy);
  const faixaCasco = new THREE.Mesh(new THREE.BoxGeometry(.06, .03, 2.2), cianoM); faixaCasco.position.set(0, .43, .35); corpoLeve.add(faixaCasco);
  const luzesNave = [], brilhosMotor = [];
  for (const s of [1, -1]) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(
      [.35 * s, .05, -.7, 3.35 * s, -.12, .3, 2.9 * s, -.12, 1.5, .35 * s, .05, -.7, 2.9 * s, -.12, 1.5, .35 * s, .02, 1.05]), 3));
    corpoLeve.add(new THREE.Mesh(g, escuro)); // asa principal varrida
    const borda = new THREE.Mesh(new THREE.BoxGeometry(2.5, .045, .14), painelM);
    borda.position.set(1.85 * s, -.1, .78); borda.rotation.y = -s * .42; corpoLeve.add(borda);
    const cauda = new THREE.Mesh(new THREE.BoxGeometry(1.15, .05, .5), escuro);
    cauda.position.set(.75 * s, .02, 1.55); cauda.rotation.y = -s * .3; corpoLeve.add(cauda);
    const motor = new THREE.Mesh(new THREE.CylinderGeometry(.17, .21, .55, 10), escuro);
    motor.geometry.rotateX(Math.PI / 2); motor.position.set(.42 * s, -.04, 1.62); corpoLeve.add(motor);
    const brilho = new THREE.Mesh(new THREE.CircleGeometry(.1, 12),
      new THREE.MeshBasicMaterial({ color: s > 0 ? 0x44ddff : 0xffb040, transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    brilho.position.set(.42 * s, -.04, 1.92); corpoLeve.add(brilho); brilhosMotor.push(brilho);
    const luz = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 8),
      new THREE.MeshBasicMaterial({ color: s > 0 ? 0x44ddff : 0xffb040, fog: false }));
    luz.position.set(3.32 * s, -.1, .32); corpoLeve.add(luz); luzesNave.push(luz);
  }
  const leme = new THREE.Mesh(new THREE.BoxGeometry(.06, .72, .55), escuro); leme.position.set(0, .45, 1.35); leme.rotation.x = -.18; corpoLeve.add(leme);
  const pontaLeme = new THREE.Mesh(new THREE.BoxGeometry(.07, .1, .2), ambarM); pontaLeme.position.set(0, .82, 1.28); corpoLeve.add(pontaLeme);
  scene.add(eu);
  scene.add(Cena.cam); // a câmera fica na cena (o cockpit da 1ª pessoa agora vive em cabine.js)
  // luzes da nave e brilho dos motores (vistos em 3ª pessoa)
  function atualizar(t, st) { // st: {boost, hiper, carga, calor, frac}
    const warp = !!st.hiper;
    if (luzesNave.length) {
      const strobe = warp ? Math.sin(t * 14) > 0 : Math.sin(t * 2.6) > 0;
      luzesNave[0].visible = strobe; luzesNave[1].visible = !strobe;
    }
    for (const g of brilhosMotor) {
      g.material.opacity = .3 + .45 * (st.frac || 0) + (st.boost ? .2 : 0) + (warp ? .25 : 0);
      const s = 1 + (st.boost || warp ? .18 * Math.sin(t * 13) : .05 * Math.sin(t * 5));
      g.scale.setScalar(Math.max(.6, s));
    }
    canopy.material.opacity = .45 + .2 * (st.frac || 0);
  }
  return { eu, corpoLeve, atualizar };
})();
