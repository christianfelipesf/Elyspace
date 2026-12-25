'use strict';
/* ============================================================
   MÓDULO: Detalhes — coisas pequenas e baratas que dão "peso" ao mundo
   · sombra da nave no chão (voando baixo, no lado de dia): um único quadrado com gradiente, projetado na direção do Sol
   · fantasma do recorde: o caminho da sua melhor partida aparece bem fraco perto do mundo onde você está
     (pontos guardados em relação ao centro de cada mundo, então seguem o planeta na órbita)
   ============================================================ */
const Detalhes = (() => {
  const { scene } = Cena, V = () => new THREE.Vector3();
  // ---------- sombra ----------
  const sc = document.createElement('canvas'); sc.width = sc.height = 64; const sx = sc.getContext('2d');
  const gr = sx.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(.45, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  sx.fillStyle = gr; sx.fillRect(0, 0, 64, 64);
  const sombra = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false, opacity: 0, fog: false,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  sombra.renderOrder = 2; sombra.visible = false; scene.add(sombra);
  const Zp = new THREE.Vector3(0, 0, 1), sd = V(), dS = V(), pS = V(), fw = V(), qS = new THREE.Quaternion(), qY = new THREE.Quaternion();
  let opS = 0;
  // s: { pos, P, centro, superf(P,dir), alt, solPos, nose, ativo }
  function atualizarSombra(dt, s) {
    let alvo = 0;
    if (s.ativo && s.P && !s.P.sol && s.alt < RJ(s.P.R) * .067) {
      sd.copy(s.solPos).sub(s.pos).normalize(); dS.copy(s.pos).sub(s.centro); const r = dS.length(); dS.multiplyScalar(1 / r);
      const cosS = sd.dot(dS);
      const h = r - s.superf(s.P, dS); // altura real sobre o chão (a Terra tem relevo)
      if (cosS > .12 && h < 90) { // de dia: a sombra cai do lado oposto ao Sol
        pS.copy(s.pos).addScaledVector(sd, -h / Math.max(cosS, .35)).sub(s.centro).normalize(); // direção do ponto sombreado
        const rr = s.superf(s.P, pS) + .35; sombra.position.copy(s.centro).addScaledVector(pS, rr);
        qS.setFromUnitVectors(Zp, pS); fw.copy(s.nose).applyQuaternion(qY.copy(qS).invert()); // gira junto com o rumo da nave
        sombra.quaternion.copy(qS).multiply(qY.setFromAxisAngle(Zp, Math.atan2(-fw.x, fw.y)));
        const k = Math.max(0, h) / 90; sombra.scale.set(10 + k * 8, 6.5 + k * 8, 1); // longe do chão: maior e mais clara
        alvo = Sombra.ativa && Heroi.grupo.visible ? 0 : (1 - k) * (1 - k) * Utils.clamp((cosS - .12) * 4, 0, 1) * .42;
      }
    }
    opS += (alvo - opS) * Math.min(1, 6 * dt); sombra.material.opacity = opS; sombra.visible = opS > .01;
  }
  // ---------- fantasma do recorde ----------
  const MAX = 1400, PASSO = .25;
  let atual = [], fantasma = null, ehRecorde = false, acc = 0;
  try { const j = localStorage.getItem('elytraFantasma'); if (j) fantasma = JSON.parse(j); } catch (_) { fantasma = null; }
  const gF = new THREE.BufferGeometry(), posF = new Float32Array(MAX * 6);
  gF.setAttribute('position', new THREE.BufferAttribute(posF, 3).setUsage(THREE.DynamicDrawUsage)); gF.setDrawRange(0, 0);
  const linhaF = new THREE.LineSegments(gF, new THREE.LineBasicMaterial({ color: 0x9fe6ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  linhaF.frustumCulled = false; linhaF.visible = false; scene.add(linhaF);
  let montado = '', opF = 0;
  function montar(nome) { // só os trechos no mundo atual; quebra onde houve salto
    let n = 0; const f = fantasma || [];
    for (let i = 1; i < f.length && n < MAX; i++) {
      const a = f[i - 1], b = f[i]; if (a[0] !== nome || b[0] !== nome) continue;
      if ((a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2 + (a[3] - b[3]) ** 2 > 4e6) continue;
      const o = n * 6; posF[o] = a[1]; posF[o + 1] = a[2]; posF[o + 2] = a[3]; posF[o + 3] = b[1]; posF[o + 4] = b[2]; posF[o + 5] = b[3]; n++;
    }
    gF.setDrawRange(0, n * 2); gF.attributes.position.needsUpdate = true; montado = nome;
  }
  // s: { pos, P, centro, gravar, mostrar }
  function atualizarFantasma(dt, s) {
    if (s.gravar && s.P) {
      acc += dt;
      if (acc >= PASSO && atual.length < MAX) { acc = 0; atual.push([s.P.nome, Math.round(s.pos.x - s.centro.x), Math.round(s.pos.y - s.centro.y), Math.round(s.pos.z - s.centro.z)]); }
    }
    const nome = s.P ? s.P.nome : '';
    if (fantasma && nome && montado !== nome) montar(nome);
    const alvo = s.mostrar && fantasma ? .2 : 0; opF += (alvo - opF) * Math.min(1, 3 * dt);
    linhaF.material.opacity = opF; linhaF.visible = opF > .01 && gF.drawRange.count > 0;
    if (linhaF.visible) linhaF.position.copy(s.centro);
  }
  return {
    atualizar(dt, s) { atualizarSombra(dt, s); atualizarFantasma(dt, s); },
    novaCorrida() { fechar(); atual = []; acc = 0; },
    recorde() { ehRecorde = true; }, // esta partida bateu o recorde: ao terminar, ela vira o fantasma (o antigo continua visível até lá)
    fechar, _sombra: sombra,
  };
  function fechar() { if (!ehRecorde) return; ehRecorde = false; fantasma = atual.slice(); montado = ''; try { localStorage.setItem('elytraFantasma', JSON.stringify(fantasma)); } catch (_) {} }
})();
