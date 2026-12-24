'use strict';
/* Alienígenas — naves raras que aparecem no espaço, vagam em curva lenta e somem num salto.
   Feito para o celular: no máximo 1 nave ativa no toque (2 no PC), 3 modelos pré-construídos e reaproveitados
   (nada é criado ou destruído durante o jogo), materiais simples sem neblina e zero alocação por quadro.
   Sem recompensa e sem HUD: é só ambiente vivo. Se o piloto chega perto, a nave se assusta e salta para longe. */
const Alienigenas = (() => {
  const { scene } = Cena;
  const MAX = Cena.lite ? 1 : 2;
  const ESC = 7;                              // as naves são grandes: imponentes, não pontinhos
  const PERTO = 420, LONGE = 5200;           // se o piloto chega a PERTO a nave se assusta; além de LONGE ela some
  const NASCE = 1.2, SAI = .6;               // duração (s) da entrada e da saída
  // brilho suave compartilhado por todas as naves (uma textura só)
  const cv = document.createElement('canvas'); cv.width = cv.height = 32;
  const cx = cv.getContext('2d'), gr = cx.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.4, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  cx.fillStyle = gr; cx.fillRect(0, 0, 32, 32);
  const tex = new THREE.CanvasTexture(cv);
  const aura = (cor, tam) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: cor, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
    s.scale.setScalar(tam); return s;
  };
  const lamb = (cor, em, ei) => Cena.ultra ? Reflexo.material('pintura', cor, { emissive: em, emissiveIntensity: ei || 1 }) : new THREE.MeshLambertMaterial({ color: cor, emissive: em, emissiveIntensity: ei || 1, fog: false });
  const bas = cor => new THREE.MeshBasicMaterial({ color: cor, fog: false });

  // ---- modelos (cada um é um Group pronto, reaproveitado a cada aparição)
  function disco() { // disco voador clássico
    const g = new THREE.Group(), giro = new THREE.Group();
    const corpo = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8), lamb(0x9aa6b8, 0x1a2230)); corpo.scale.set(15, 3.6, 15);
    const cup = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), lamb(0x7fffe0, 0x1fa080, 1.2)); cup.scale.set(6.5, 5, 6.5); cup.position.y = 2.4;
    const luzes = new THREE.Mesh(new THREE.TorusGeometry(12, .8, 4, 18), bas(0x9bffd0)); luzes.rotation.x = Math.PI / 2; luzes.position.y = -.4;
    giro.add(luzes);
    for (let i = 0; i < 10; i++) { // luzes de posição em volta da borda, giram junto
      const an = i / 10 * Math.PI * 2, l = new THREE.Mesh(new THREE.SphereGeometry(1, 6, 4), bas(i % 2 ? 0xffffff : 0xff6aa0));
      l.scale.setScalar(1.1); l.position.set(Math.cos(an) * 13.6, -.4, Math.sin(an) * 13.6); giro.add(l);
    }
    const casco = new THREE.Mesh(new THREE.TorusGeometry(14.2, 1.1, 6, 24), lamb(0x6e7a8e, 0x10151e)); casco.rotation.x = Math.PI / 2; casco.position.y = .2;
    const bojo = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), lamb(0x5c6679, 0x0e131c)); bojo.scale.set(7, 3.2, 7); bojo.position.y = -1.4;
    const a = aura(0x7fffd0, 80); g.add(corpo, casco, bojo, cup, giro, a);
    return { g, a, giro, tipo: 0, peso: 55, msg: '👽 nave desconhecida à vista' };
  }
  function orbe() { // esfera de energia que pulsa
    const g = new THREE.Group();
    const nuc = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), bas(0xd9c4ff)); nuc.scale.setScalar(5);
    const casca = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: 0x8a5cff, transparent: true, opacity: .28, depthWrite: false, fog: false })); casca.scale.setScalar(11);
    const sat = new THREE.Group();
    for (let i = 0; i < 3; i++) { // faíscas orbitando o núcleo
      const m = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), bas(i ? 0xc9a8ff : 0xffffff)); m.scale.setScalar(1.8);
      const an = i / 3 * Math.PI * 2; m.position.set(Math.cos(an) * 16, Math.sin(an * 2) * 4, Math.sin(an) * 16); sat.add(m);
    }
    const aro = new THREE.Mesh(new THREE.TorusGeometry(16, .35, 4, 32), new THREE.MeshBasicMaterial({ color: 0xb890ff, transparent: true, opacity: .55, depthWrite: false, fog: false })); aro.rotation.x = Math.PI / 2; sat.add(aro);
    const a = aura(0xa070ff, 110); g.add(nuc, casca, sat, a);
    return { g, a, casca, sat, tipo: 1, peso: 30, msg: '🔮 orbe de energia desconhecido' };
  }
  function anel() { // a mais rara: dois anéis girando em eixos diferentes em volta de um núcleo
    const g = new THREE.Group();
    const t1 = new THREE.Mesh(new THREE.TorusGeometry(14, 2, 6, 20), lamb(0xffb070, 0xff6a1a, 1.3));
    const t2 = new THREE.Mesh(new THREE.TorusGeometry(9, 1.4, 6, 16), lamb(0xffd9a0, 0xffa040, 1.3)); t2.rotation.y = Math.PI / 2;
    const nuc = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), bas(0xfff0d0)); nuc.scale.setScalar(3.2);
    const t3 = new THREE.Mesh(new THREE.TorusGeometry(19, .9, 6, 28), lamb(0xff8a40, 0xff5a10, 1.1)); t3.rotation.x = Math.PI / 2.4;
    const a = aura(0xff9a4d, 100); g.add(t1, t2, t3, nuc, a);
    return { g, a, t1, t2, t3, tipo: 2, peso: 15, msg: '✨ nave anelar rara! quase ninguém vê uma' };
  }
  const lista = [disco(), orbe(), anel()];
  for (const e of lista) {
    e.fase = -1; e.t = 0; e.vida = 0; e.vel = 0; e.taxa = 0; e.fl = 0;
    e.h = new THREE.Vector3(); e.eixo = new THREE.Vector3(); e.g.visible = false; scene.add(e.g);
  }
  const tmp = new THREE.Vector3(), dir = new THREE.Vector3();
  let prox = 150 + Math.random() * 150; // raros: só fora do Sistema Solar, um a cada 6 a 14 min lá fora

  function sortear() { // sorteio por peso entre os modelos que não estão ativos
    let tot = 0; for (const e of lista) if (e.fase < 0) tot += e.peso;
    if (!tot) return null;
    let r = Math.random() * tot; for (const e of lista) if (e.fase < 0) { r -= e.peso; if (r <= 0) return e; }
    return null;
  }
  function nascer(e, pos, nose) {
    // fica à frente do piloto (dentro de ~50°) e cruza o campo de visão
    dir.set(Math.random() - .5, (Math.random() - .5) * .6, Math.random() - .5).multiplyScalar(1.1).add(nose).normalize();
    e.g.position.copy(pos).addScaledVector(dir, 2400 + Math.random() * 900);
    tmp.set(Math.random() - .5, Math.random() - .5, Math.random() - .5);
    e.h.crossVectors(dir, tmp); if (e.h.lengthSq() < 1e-4) e.h.set(1, 0, 0); e.h.normalize();
    e.eixo.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize();
    e.taxa = (Math.random() - .5) * .3; e.vel = 70 + Math.random() * 80; e.vida = 22 + Math.random() * 28;
    e.fase = 0; e.t = 0; e.fl = 1; e.g.visible = true; e.g.scale.setScalar(.001 * ESC);
    Boosts.mostrar(e.msg);
  }
  function sair(e) { if (e.fase === 2) return; e.fase = 2; e.t = 0; }
  function mover(e, dt, t, pos) {
    e.t += dt; e.fl = Math.max(0, e.fl - dt * 1.5);
    let esc = 1, v = e.vel;
    if (e.fase === 0) { const u = Math.min(1, e.t / NASCE); esc = 1 - (1 - u) * (1 - u); if (u >= 1) { e.fase = 1; e.t = 0; } }
    else if (e.fase === 1) {
      e.vida -= dt; e.h.applyAxisAngle(e.eixo, e.taxa * dt); // curva lenta e suave
      const d2 = e.g.position.distanceToSquared(pos);
      if (e.vida <= 0 || d2 < PERTO * PERTO || d2 > LONGE * LONGE) sair(e);
    } else { // saída: acelera e encolhe num piscar de luz
      const u = Math.min(1, e.t / SAI); esc = Math.max(.001, 1 - u); v = e.vel * (1 + u * 14); e.fl = Math.max(e.fl, u);
      if (u >= 1) { e.fase = -1; e.g.visible = false; return; }
    }
    e.g.position.addScaledVector(e.h, v * dt); e.g.scale.setScalar(esc * ESC);
    e.a.material.opacity = Math.min(1, .5 + .2 * Math.sin(t * 4 + e.tipo) + e.fl);
    if (e.tipo === 0) { e.giro.rotation.y += dt * 2.5; e.g.rotation.z = Math.sin(t * .9) * .12; e.g.rotation.x = Math.cos(t * .7) * .06; }
    else if (e.tipo === 1) { e.casca.scale.setScalar(11 + Math.sin(t * 3) * 1.6); e.sat.rotation.y += dt * 1.6; e.sat.rotation.z += dt * .5; }
    else { tmp.copy(e.g.position).add(e.h); e.g.lookAt(tmp); e.t1.rotation.z += dt * 1.1; e.t2.rotation.x += dt * 1.9; e.t3.rotation.z -= dt * .8; }
  }
  function reiniciar() { for (const e of lista) { e.fase = -1; e.g.visible = false; } prox = Math.max(prox, 90); }
  function atualizar(dt, t, c) {
    const noEspaco = c.started && !c.hiper && c.alt > Config.orbita;
    let ativos = 0;
    for (const e of lista) if (e.fase >= 0) { ativos++; if (!noEspaco) sair(e); mover(e, dt, t, c.pos); }
    if (!noEspaco) return;
    if (Cosmos.noSolar()) { for (const e of lista) if (e.fase >= 0) sair(e); return; }
    prox -= dt;
    if (prox > 0) return;
    if (ativos < MAX) { const e = sortear(); if (e) nascer(e, c.pos, c.nose); prox = 360 + Math.random() * 480; }
    else prox = 10;
  }
  return { atualizar, reiniciar };
})();
