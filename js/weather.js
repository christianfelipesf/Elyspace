'use strict';
/* ============================================================
   MÓDULO: Clima — chuva e neve finas, discretas, com vento
   ============================================================ */
const Clima = (() => {
  const { scene } = Cena, WB = Config.caixaClima;
  // Chuva: poucas linhas, curtas, finas e translúcidas
  const NCH = Config.chuvaQtd, gota = new Float32Array(NCH * 3), seg = new Float32Array(NCH * 6);
  for (let i = 0; i < NCH * 3; i++) gota[i] = Math.random() * 1000;
  const gChuva = new THREE.BufferGeometry();
  gChuva.setAttribute('position', new THREE.BufferAttribute(seg, 3));
  const chuva = new THREE.LineSegments(gChuva, new THREE.LineBasicMaterial({
    color: 0xbdd2ff, transparent: true, opacity: Config.chuvaOp, fog: false }));
  // Neve: pontos pequenos com atenuação (redondinhos, não bloqueiam a visão)
  const NNV = Config.neveQtd, flo = new Float32Array(NNV * 3), fase = new Float32Array(NNV);
  for (let i = 0; i < NNV * 3; i++) flo[i] = Math.random() * 1000;
  for (let i = 0; i < NNV; i++) fase[i] = Math.random() * 6.283;
  const gNeve = new THREE.BufferGeometry();
  gNeve.setAttribute('position', new THREE.BufferAttribute(flo.slice(), 3));
  const neve = new THREE.Points(gNeve, new THREE.PointsMaterial({
    color: 0xffffff, size: Config.neveTam, sizeAttenuation: true,
    transparent: true, opacity: Config.neveOp, fog: false, depthWrite: false }));
  for (const o of [chuva, neve]) { o.frustumCulled = false; o.visible = false; scene.add(o); }
  const envolta = (v, c) => (((v - c) % WB + WB) % WB) - WB / 2 + c;
  let intensidade = 0, vento = 0, friaAtual = false;
  function atualizar(dt, alvo, fria, cp, t) {
    // Transição suave: sem aparecer/desaparecer de repente
    intensidade += (Utils.clamp(alvo * 1.6, 0, 1) - intensidade) * Math.min(1, .8 * dt);
    vento += ((Math.random() - .5) * 4 - vento) * Math.min(1, .3 * dt);
    friaAtual = fria;
    const n = Math.floor((fria ? NNV : NCH) * intensidade);
    chuva.visible = !fria && n > 4;
    neve.visible = fria && n > 4;
    if (!chuva.visible && !neve.visible) return;
    if (chuva.visible) {
      for (let i = 0; i < n; i++) {
        const k = i * 3;
        gota[k + 1] -= 55 * dt; // queda moderada
        gota[k] += vento * dt;
        const x = envolta(gota[k], cp.x), y = envolta(gota[k + 1], cp.y), z = envolta(gota[k + 2], cp.z);
        const j = i * 6;
        seg[j] = x; seg[j + 1] = y; seg[j + 2] = z;
        seg[j + 3] = x - vento * .04 - .12; seg[j + 4] = y + Config.chuvaTam; seg[j + 5] = z;
      }
      gChuva.attributes.position.needsUpdate = true;
      gChuva.setDrawRange(0, n * 2);
    }
    if (neve.visible) {
      const pos = gNeve.attributes.position.array;
      for (let i = 0; i < n; i++) {
        const k = i * 3;
        flo[k + 1] -= 7 * dt; // flocos descem devagar
        flo[k] += (Math.sin(t * .001 + fase[i]) * 2 + vento * .3) * dt;
        pos[k] = envolta(flo[k], cp.x); pos[k + 1] = envolta(flo[k + 1], cp.y); pos[k + 2] = envolta(flo[k + 2], cp.z);
      }
      gNeve.attributes.position.needsUpdate = true;
      gNeve.setDrawRange(0, n);
    }
  }
  // nível 0..1 de chuva e de neve (o vidro da cabine reage a isso)
  const nivel = () => { const v = intensidade > .1 ? Math.min(1, intensidade) : 0; return { chuva: friaAtual ? 0 : v, neve: friaAtual ? v : 0 }; };
  return { atualizar, nivel };
})();
