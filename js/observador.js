'use strict';
/* ============================================================
   MÓDULO: Observador — a nave que segue o jogador o jogo inteiro
   É a silhueta preta da própria nave do jogador, sem luz nenhuma. Nunca aparece no radar, nunca tem nome, nunca atira, nunca explica nada: nenhum texto.
   SEMPRE DE LONGE E SEMPRE VOANDO: nunca para no ar, nunca vem na direção do jogador. O normal é voar atrás dele, no alto, indo de um lado ao outro:
   está lá de verdade, e só a vê quem olha para trás ou faz uma curva fechada. Encarada, inclina e se afasta; volta a seguir um ou dois minutos depois.
   Raramente (10 a 18 min) passa pela vista: acompanha ao longe, no mesmo rumo, e fica para trás, ou cruza bem no alto e some à frente.
   ============================================================ */
const Observador = (() => {
  const { scene, cam } = Cena, V = () => new THREE.Vector3(), rnd = (a, b) => a + Math.random() * (b - a), lim = (x, a, b) => Math.min(b, Math.max(a, x)), sua = (a, b, x) => { const t = lim((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  // ---------- modelo: as peças do casco do jogador juntadas numa malha só (feito na primeira vez que ela aparece) ----------
  let geo = null;
  function modelo() {
    if (geo) return geo; const g = Heroi.g, P = [], N = [], a = V(), nm = new THREE.Matrix3(), M = new THREE.Matrix4(), I = new THREE.Matrix4();
    const some = o => { for (let q = o; q && q !== g; q = q.parent) if (!q.visible) return true; return false; };
    g.updateMatrixWorld(true); I.copy(g.matrixWorld).invert();
    g.traverse(o => { if (!o.isMesh || o.isInstancedMesh || !o.material.isMeshStandardMaterial || some(o)) return; const p = o.geometry.attributes.position, n = o.geometry.attributes.normal, ix = o.geometry.index, c = ix ? ix.count : p.count; if (!n || c < 450) return;
      M.multiplyMatrices(I, o.matrixWorld); nm.getNormalMatrix(M); const vira = M.determinant() < 0; // o lado espelhado troca a ordem dos cantos
      for (let k = 0; k < c; k++) { const q = vira ? k - k % 3 + 2 - k % 3 : k, i = ix ? ix.getX(q) : q; a.fromBufferAttribute(p, i).applyMatrix4(M); P.push(a.x, a.y, a.z); a.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); N.push(a.x, a.y, a.z); } });
    geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return geo;
  }
  const semAgua = { transparent: true, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
  const mat = new THREE.MeshLambertMaterial({ color: 0x08090b, emissive: 0x010102, side: THREE.DoubleSide, ...semAgua }), nave = new THREE.Mesh(new THREE.BufferGeometry(), mat); nave.visible = false; nave.scale.setScalar(11); scene.add(nave);
  const cv = document.createElement('canvas'); cv.width = cv.height = 32; { const x = cv.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(.25, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); }
  const tex = new THREE.CanvasTexture(cv);
  const sombra = new THREE.Mesh(new THREE.PlaneGeometry(46, 34), new THREE.MeshBasicMaterial({ map: tex, color: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, ...semAgua })); sombra.visible = false; scene.add(sombra);

  // fase: 0 longe (viajando atrás do jogador) · 1 seguindo fora do quadro · 2 acompanha ao longe · 3 passa no alto · 4 se afasta
  const S = { fase: 0, t: 0, chega: 15, espera: rnd(420, 720), D: 1300, fora: 0, dur: 20, olhado: 0, lado: 1, vista: 0, vezes: 0, op: 1, inc: 0, sT: 0, sProx: rnd(200, 420), fw: V(), o: V(), oA: V(), rumo: V(), nariz: V(), proximo: 0 };
  const f = V(), u = V(), up = V(), ant = V(), a = V(), b = V(), c = V(), n = V(), U = V(), nv = V(), uv = V(), sP = V(), sD = V(), Z = new THREE.Vector3(0, 0, 1); let tem = false;
  const meioH = () => Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect), meio = () => Math.hypot(cam.fov * Math.PI / 360, meioH()) + .06;
  const mira = p => a.copy(p).sub(cam.position).normalize().dot(f);
  function sumir() { S.fase = 1; S.t = 0; if (S.espera <= 0) S.espera = rnd(600, 1080); S.fora = rnd(50, 110); S.op = 0; S.olhado = 0; S.vista = 0; nave.visible = false; }

  function passarSombra(m, dt) { // às vezes algo passa por cima, contra o Sol
    if (S.sT > 0) { S.sT -= dt; sP.addScaledVector(sD, 170 * dt); const C = m.P.mesh.position; n.copy(sP).sub(C).normalize(); const h = m.superf(m.P, n);
      a.copy(n).addScaledVector(sD, 14 / h).normalize(); const ha = m.superf(m.P, a); b.crossVectors(n, sD).normalize(); c.copy(n).addScaledVector(b, 14 / h).normalize(); const hc = m.superf(m.P, c);
      sombra.position.copy(C).addScaledVector(n, h + 1.2); n.addScaledVector(sD, -(ha - h) / 14).addScaledVector(b, -(hc - h) / 14).normalize(); sombra.quaternion.setFromUnitVectors(Z, n);
      sombra.material.opacity = .42 * lim(S.sT, 0, 1) * lim(5 - S.sT, 0, 1); if (S.sT <= 0) sombra.visible = false; return; }
    if (!(m.dia > .5) || m.hs > 160 || m.mar || m.chuva > .2 || m.P.sol || S.fase !== 1) return;
    S.sProx -= dt; if (S.sProx > 0) return; S.sProx = rnd(420, 800); S.sT = 5;
    a.copy(f).addScaledVector(up, -f.dot(up)).normalize(); sD.crossVectors(up, a).normalize().multiplyScalar(Math.random() < .5 ? 1 : -1).addScaledVector(a, .25).normalize(); // cruza na frente, de um lado para o outro
    sP.copy(m.pos).addScaledVector(a, 130 + m.speed * 2.2).addScaledVector(sD, -410); sombra.visible = true; sombra.material.opacity = 0;
  }
  function frente(chao, F = f, up1 = u) { b.copy(F); if (chao) { b.addScaledVector(up, -F.dot(up)); if (b.lengthSq() < 1e-3) b.copy(up1); U.copy(up); } else U.copy(up1); return b.normalize(); }
  function atualizar(m) {
    const dt = m.dt; if (m.cena) { S.fase = 0; S.t = 0; S.chega = rnd(7, 15); S.sT = 0; nave.visible = sombra.visible = false; ant.copy(m.pos); return; } if (!dt) return; // na animação do portal ela não está: chega depois
    f.set(0, 0, -1).applyQuaternion(cam.quaternion); u.set(0, 1, 0).applyQuaternion(cam.quaternion); up.copy(m.radial);
    const salto = tem && ant.distanceTo(m.pos) > m.speed * dt * 4 + 3000; ant.copy(m.pos); tem = true;
    if (m.hiper || salto) { if (m.hiper || S.fase) { S.fase = 0; S.t = 0; S.chega = rnd(7, 15); } nave.visible = sombra.visible = false; S.sT = 0; if (m.hiper) return; }
    S.t += dt; const chao = m.alt < 3000 && !m.P.sol; passarSombra(m, dt);
    if (S.fase === 0) { if (S.t > S.chega && !m.mar) { S.fase = 1; S.t = 0; S.op = 0; S.fora = 0; S.espera = Math.max(120, S.espera); S.fw.copy(frente(chao, nv.set(0, 0, -1).applyQuaternion(m.q), uv.set(0, 1, 0).applyQuaternion(m.q))); S.novo = true; } return; }
    const nz = nv.set(0, 0, -1).applyQuaternion(m.q), uz = uv.set(0, 1, 0).applyQuaternion(m.q); // o rumo é o da nave, não o do olhar: quem vira a câmera para trás a encontra
    if (!nave.geometry.attributes.position) nave.geometry = modelo();
    if (S.fase === 1) {
      S.espera -= dt * (1 + .5 * Estranho.medo); if (S.espera <= 0 && !m.mar && (!m.solo || m.parada)) {
        S.lado = Math.random() < .5 ? -1 : 1; S.olhado = 0; S.t = 0; S.op = 1; S.vista = 0; S.inc = 0; S.D = (chao ? 1150 : 1300) * rnd(.9, 1.3); S.fw.copy(frente(chao, nz, uz));
        S.fase = S.proximo || (Math.random() < .5 ? 3 : 2); S.proximo = 0; S.dur = S.fase === 3 ? 18 : rnd(20, 28); S.o.set(0, 0, 0); S.oA.set(0, 0, 0); S.novo = true;
      }
    }
    if (m.mar) { nave.visible = false; if (S.fase > 1) sumir(); return; }
    // o lugar dela é contado a partir do jogador, num rumo que só acompanha o olhar devagar: virando a câmera dá para procurá-la
    const D = S.D, k = S.t / S.dur; S.oA.copy(S.o);
    if (S.fase === 1) { // atrás, no alto, em idas e vindas largas; parado, elas ficam mais largas ainda (ela não para no ar)
      if (S.fora > 0) { S.fora -= dt; nave.visible = false; S.novo = true; S.fw.copy(frente(chao, nz, uz)); return; }
      S.fw.lerp(frente(chao, nz, uz), 1 - Math.exp(-.4 * dt)).normalize(); a.crossVectors(S.fw, U).normalize(); const w = S.t * .13, L = m.speed < 80 ? 1.5 : .8;
      S.lg = (S.lg || L) + (L - (S.lg || L)) * Math.min(1, dt * .2); S.o.copy(S.fw).multiplyScalar(-1250 - 260 * Math.sin(w * .61)).addScaledVector(U, 430 + 90 * Math.sin(w * .8)).addScaledVector(a, 1000 * S.lg * Math.sin(w)); S.inc = -.3 * Math.sin(w); S.op = Math.min(1, S.op + dt / 5);
    } else if (S.fase === 2) {
      S.fw.lerp(frente(chao, nz, uz), 1 - Math.exp(-.35 * dt)).normalize(); const s = sua(0, .32, k) * sua(1, .68, k), g = meio() + .25 + (meioH() * .68 - meio() - .25) * s;
      S.o.copy(S.fw).applyAxisAngle(U, S.lado * g).addScaledVector(U, .13 + .05 * Math.sin(S.t * .21)).multiplyScalar(D * (1.3 - .3 * s)); S.inc += (S.lado * .28 * (1 - 2 * k) - S.inc) * Math.min(1, dt);
      if (k >= 1) { sumir(); return; }
    } else if (S.fase === 3) {
      frente(chao, nz, uz); a.crossVectors(S.fw, U).normalize(); const q = -1.1 + 6.6 * k; S.o.copy(S.fw).multiplyScalar(q * D).addScaledVector(U, D * .42).addScaledVector(a, -S.lado * D * (.3 + .14 * q)); S.op = sua(1, .8, k); S.inc = S.lado * .16;
      if (k >= 1) { sumir(); return; }
    } else { const v = 160 + 260 * S.t; S.o.addScaledVector(S.rumo, v * dt); S.op = sua(8, 5, S.t); S.inc += (S.lado * 1.05 * sua(7, 3, S.t) - S.inc) * Math.min(1, dt * 1.4); if (S.t > 8) { sumir(); return; } }
    nave.position.copy(m.pos).add(S.o); if (chao) { b.copy(nave.position).sub(m.P.mesh.position); const h = b.length(), s = m.superf(m.P, b.divideScalar(h)) + 130; if (h < s) nave.position.addScaledVector(b, s - h); }
    // o nariz aponta para onde ela voa de verdade: o avanço do jogador mais o dela
    c.copy(m.vel || S.fw); if (!m.vel) c.multiplyScalar(Math.max(140, m.speed)); if (!S.novo) c.addScaledVector(a.copy(S.o).sub(S.oA), 1 / dt); S.novo = false; if (c.lengthSq() < 1) c.copy(S.fw); c.normalize();
    S.nariz.lerp(c, S.nariz.lengthSq() < .1 || S.t < .1 && S.fase !== 4 ? 1 : Math.min(1, dt * 1.5)).normalize();
    nave.up.copy(U); nave.lookAt(a.copy(nave.position).sub(S.nariz)); nave.rotateZ(S.inc);
    { const e = lim(1 - m.rho * 12, 0, 1); mat.color.setRGB(.006 + .24 * e, .007 + .26 * e, .009 + .3 * e); mat.emissive.setRGB(.001 + .022 * e, .001 + .025 * e, .002 + .032 * e); } // no ar é uma silhueta preta; no vazio, um preto que mal se separa do céu
    mat.opacity = S.op * (m.rho > .05 ? .85 : 1); nave.visible = S.op > .01;
    const olho = mira(nave.position); if (S.op > .5 && olho > Math.cos(meio())) { const v0 = S.vista; S.vista += dt; if (v0 < .8 && S.vista >= .8) AudioFX.medo('presenca', .55); }
    if (S.fase < 3) { S.olhado = olho > Math.cos(.15) ? S.olhado + dt : Math.max(0, S.olhado - dt * .5); if (S.olhado > 1.6) { S.fase = 4; S.t = 0; S.rumo.copy(S.nariz).multiplyScalar(.75).addScaledVector(a.copy(S.o).normalize(), .8).addScaledVector(U, .22).normalize(); } }
  }
  // foto: uma em cada quatro sai com ela no fundo, só na imagem (na tela não aparece). Devolve quem desfaz
  function foto(m) {
    if (S.fase !== 1 || Math.random() > .25) return () => {}; const era = nave.visible;
    if (!nave.geometry.attributes.position) nave.geometry = modelo();
    f.set(0, 0, -1).applyQuaternion(cam.quaternion); u.set(0, 1, 0).applyQuaternion(cam.quaternion); up.copy(m.radial); const l = Math.random() < .5 ? -1 : 1, fr = frente(m.alt < 3000).clone();
    nave.position.copy(cam.position).addScaledVector(b.copy(f).applyAxisAngle(u, l * meioH() * .7).addScaledVector(U, .17).normalize(), 1500); nave.up.copy(U); nave.lookAt(a.copy(nave.position).sub(fr)); nave.rotateZ(.25 * l); mat.opacity = m.rho > .05 ? .85 : 1; nave.visible = true; return () => { nave.visible = era; };
  }
  let vez = 0; const chamar = () => { S.fase = 1; S.fora = 0; S.espera = 0; S.proximo = vez++ & 1 ? 3 : 2; }; // menu Testes
  return { atualizar, foto, chamar, modelo, _: { S, nave, sombra, tex } };
})();
