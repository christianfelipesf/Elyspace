'use strict';
/* ============================================================
   MÓDULO: Estranho — o que não devia estar ali
   Só fora de casa: em outros mundos e no espaço longe da Terra. Raro (o primeiro depois de 1,5 a 3 min lá fora, os outros a cada 3 a 7),
   sem texto, sem aviso, sem dano e sem bichos. Nada nasce no meio da tela: entra esmaecendo, longe, e some apagando ou fora do quadro.
   ESPAÇO: vulto (casco colossal sem luz: só se percebe porque apaga as estrelas) · deriva (nave morta com uma luz ainda acesa) · luzes (três, em formação,
     que param quando alguém olha) · batidas (três, no casco, por fora) · sussurro (no rádio desligado) · silencio (tudo se cala e volta um coração)
   MUNDOS: laje (placa preta em pé; toda vez que ela reaparece está mais perto do caminho) · lamento · coro · respira · passos (com a nave pousada)
   SOLIDÃO (medo, de 0 a 1): cresce devagar longe de casa, em ~7 min, e passa em meio minuto perto da Terra. Com ele a música vai sumindo, ouvem-se
   ruídos distantes cada vez mais seguidos e a nave que vigia (observador.js) se mostra mais.
   A nave que segue o jogador é outro módulo (observador.js). API: atualizar(m), abafa (quanto a música abaixa), chamar() (menu Testes).
   ============================================================ */
const Estranho = (() => {
  const { scene, cam } = Cena, V = () => new THREE.Vector3(), rnd = (a, b) => a + Math.random() * (b - a), { clamp, suave } = Utils;
  const semAgua = { transparent: true, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
  const f = V(), r = V(), u = V(), a = V(), b = V(), h = V(), off = V(), vel = V(), alvoP = V(), M = new THREE.Matrix4(), O = V();
  const matV = new THREE.MeshBasicMaterial({ color: 0, depthWrite: false, ...semAgua }), matL = new THREE.MeshBasicMaterial({ color: 0x020203, ...semAgua }), matD = new THREE.MeshLambertMaterial({ color: 0x2b2d31, emissive: 0x08090b, ...semAgua });
  const peca = (g, m, x, y, z, rx = 0, rz = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); return o; }, caixa = (x, y, z) => new THREE.BoxGeometry(x, y, z), grupo = (...l) => { const g = new THREE.Group(); g.add(...l); g.visible = false; scene.add(g); return g; };
  let feito = null; // os modelos só nascem no primeiro encontro
  function fazer() {
    if (feito) return feito; const luz = c => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: Observador._.tex, color: c, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); s.visible = false; scene.add(s); return s; };
    return feito = { vulto: grupo(peca(caixa(9000, 520, 760), matV, 0, 0, 0), peca(caixa(2600, 1250, 900), matV, 2500, 420, 0), peca(caixa(420, 2300, 300), matV, 3100, 1300, 0, 0, .22), peca(caixa(3800, 260, 1900), matV, -1700, -380, 0), peca(caixa(300, 1500, 240), matV, -3600, -700, 0, 0, -.3)),
      laje: grupo(peca(caixa(34, 150, 9), matL, 0, 62, 0)),
      deriva: grupo(peca(new THREE.CylinderGeometry(5, 7, 44, 10), matD, 0, 0, 0, Math.PI / 2), peca(new THREE.ConeGeometry(5, 15, 10), matD, 0, 0, 29.5, Math.PI / 2), peca(caixa(30, .9, 13), matD, 17, 0, -6, 0, -.1), peca(caixa(11, .9, 12), matD, -9, -1.5, -7, 0, .5), peca(caixa(.9, 13, 9), matD, 0, 9, -16, 0, .12)),
      luz: [luz(0xffd9a0), luz(0xcfe0ff), luz(0xcfe0ff)] };
  }
  const ESPACO = ['vulto', 'batidas', 'deriva', 'sussurro', 'luzes', 'silencio'], MUNDO = ['laje', 'lamento', 'coro', 'respira'];
  const S = { ev: null, t: 0, espera: rnd(90, 180), medo: 0, tC: 40, tH: 0, hs: 0, er: V(), eu: V(), ult: [], k: 0, n: 0, visto: 0, P: null, d: 0, abafa: 1, passo: 0, tP: 0, saiu: false, forcar: false, iE: 0, iM: 0, vez: 0 };
  const meioH = () => Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect), fora = p => a.copy(p).sub(cam.position).normalize().dot(f) < Math.cos(Math.hypot(cam.fov * Math.PI / 360, meioH()) + .15);
  const ancorar = m => { S.P = m.P; off.sub(m.P.mesh.position); }, onde = o => o.copy(S.P.mesh.position).add(off);
  function fim() { if (feito) { feito.vulto.visible = feito.laje.visible = feito.deriva.visible = false; for (const l of feito.luz) l.visible = false; } S.ev = null; S.espera = rnd(240, 440) * (1 - .3 * S.medo); S.tC = rnd(30, 60); }
  function plano(m) { h.copy(f).addScaledVector(m.radial, -f.dot(m.radial)); if (h.lengthSq() < 1e-4) h.copy(u).addScaledVector(m.radial, -u.dot(m.radial)); return h.normalize(); }

  function comecar(m, ev) {
    S.ev = ev; S.t = 0; S.visto = 0; S.n = 0; S.passo = 0; S.tP = 0; S.lado = Math.random() < .5 ? -1 : 1; S.ult.push(ev); if (S.ult.length > 3) S.ult.shift(); const F = fazer();
    if (ev === 'vulto') { // longe do mundo de perto: precisa de estrelas atrás
      b.copy(m.P.mesh.position).sub(m.pos).normalize(); let mel = 9; for (const l of [-1, 1]) { a.copy(f).applyAxisAngle(u, l * meioH() * .7).addScaledVector(u, .22).normalize(); const q = a.dot(b); if (q < mel) { mel = q; S.lado = l; off.copy(a); } }
      vel.copy(r).multiplyScalar(-S.lado * 170); a.copy(off); off.multiplyScalar(26000).add(m.pos); ancorar(m); F.vulto.quaternion.setFromRotationMatrix(M.lookAt(O, a, u)); F.vulto.rotateZ(rnd(-.35, .35)); AudioFX.medo('presenca'); }
    else if (ev === 'deriva') { off.copy(m.pos).addScaledVector(f, Math.max(950, m.speed * 9)).addScaledVector(r, S.lado * 260).addScaledVector(u, 90); ancorar(m); F.deriva.scale.setScalar(2.4); F.deriva.rotation.set(rnd(0, 6), rnd(0, 6), rnd(0, 6)); S.apagou = 0; }
    else if (ev === 'luzes') { off.copy(m.pos).addScaledVector(a.copy(f).applyAxisAngle(u, S.lado * meioH() * .72).addScaledVector(u, .1).normalize(), 3600); vel.copy(r).multiplyScalar(-S.lado * 60).addScaledVector(u, 12); ancorar(m); S.apagou = 0; S.er.copy(r); S.eu.copy(u); }
    else if (ev === 'laje') { S.n = 0; porLaje(m); }
    else if (ev === 'silencio') S.passo = 0;
    else AudioFX.medo(ev);
  }
  // a placa sempre reaparece mais perto do caminho. Voando: lá na frente, esmaecendo. Parado: fora do quadro, em volta
  function porLaje(m) {
    const F = fazer(), n = S.n++; if (n > 4) { AudioFX.medo('lamento'); fim(); return; } plano(m); const parado = m.speed < 20 || m.parada, lado = b.crossVectors(h, m.radial).normalize();
    if (parado) { off.copy(h).applyAxisAngle(m.radial, S.lado * (meioH() + rnd(.7, 1.5))).multiplyScalar([460, 270, 160, 100, 70][n]); S.lado *= -1; }
    else off.copy(h).multiplyScalar(Math.max(900, m.speed * 9)).addScaledVector(lado, S.lado * [260, 160, 105, 75, 58][n]);
    off.add(m.pos); const C = m.P.mesh.position; a.copy(off).sub(C).normalize(); const R = m.superf(m.P, a); off.copy(a).multiplyScalar(R).add(C); S.k = parado ? 1 : 0; S.parado = parado; S.visto = 0; S.idade = 0;
    b.copy(m.pos).sub(off); b.addScaledVector(a, -b.dot(a)).normalize(); F.laje.up.copy(a); F.laje.position.copy(off); h.copy(off).add(b); F.laje.up.copy(a); F.laje.lookAt(h); ancorar(m); if (n) AudioFX.medo('presenca', .5 + n * .15);
  }
  function luz(i, p, tam, k) { const l = feito.luz[i]; l.visible = k > .01; if (!l.visible) return; l.position.copy(p); l.scale.setScalar(tam); l.material.opacity = Math.min(1, k); }

  const CENAS = {
    vulto(m, dt) { const o = feito.vulto, D = 62; off.addScaledVector(vel, dt); onde(o.position); const d = o.position.distanceTo(m.pos), k = suave(0, 9, S.t) * suave(D, D - 9, S.t) * suave(7000, 13000, d); S.perto = d < 13000 || S.perto; matV.opacity = k; o.visible = k > .004; S.abafa = 1 - .8 * k;
      const q = S.t - 34; // já indo embora, uma fileira de luzes fracas acende e apaga, de ponta a ponta
      if (q > 0 && q < 9) { alvoP.set(-4000 + q / 9 * 8000, 300, -480).applyQuaternion(o.quaternion).add(o.position); luz(0, alvoP, 420, k * .55 * Math.pow(Math.sin(q * 3.1), 2)); } else feito.luz[0].visible = false;
      if (S.t > D || d < 7000 || d > 9e4) fim(); },
    deriva(m, dt) { const o = feito.deriva; onde(o.position); const d = o.position.distanceTo(m.pos), nasce = suave(0, 5, S.t); matD.opacity = nasce; o.visible = true;
      if (!S.apagou) { o.rotateX(.045 * dt); o.rotateZ(.03 * dt); if (d < 420) S.visto += dt; if (d < 190 || S.visto > 5) { S.apagou = S.t; AudioFX.medo('sussurro'); } }
      const q = S.apagou ? S.t - S.apagou : 0; S.abafa = S.apagou ? .1 : 1 - .6 * suave(1200, 400, d);
      if (q > 2.5 && !S.passo && fora(o.position)) S.passo = 1; // fora da vista ela se vira para quem passou
      if (q > 3 && (S.passo || q > 7)) { M.lookAt(m.pos, o.position, u); const G = CENAS.q || (CENAS.q = new THREE.Quaternion()); G.setFromRotationMatrix(M); o.quaternion.slerp(G, S.passo ? 1 : Math.min(1, dt * .25)); }
      alvoP.set(0, 14, 34).applyQuaternion(o.quaternion).add(o.position); const pisca = Math.sin(S.t * 23) * Math.sin(S.t * 3.7) > -.25 ? 1 : .12; luz(0, alvoP, 90, S.apagou ? (q > 9 ? .8 * suave(9, 9.4, q) : 0) : nasce * pisca); if (q > 9 && S.passo < 2) { S.passo = 2; AudioFX.medo('presenca', 1); }
      if ((S.t > 25 || q > 14) && fora(o.position) || d > 9000 && S.t > 6) fim(); },
    luzes(m, dt) { const olha = a.copy(onde(alvoP)).sub(cam.position).normalize().dot(f) > Math.cos(.2); if (!S.apagou) { off.addScaledVector(vel, dt); S.visto = olha ? S.visto + dt : Math.max(0, S.visto - dt * .3); if (S.visto > 1.3 || S.t > 26) { S.apagou = S.t; S.passo = 0; } }
      const q = S.apagou ? S.t - S.apagou : 0, n = Math.floor(Math.max(0, q - 1.6) / .9); if (S.apagou && q > 1.6 && S.passo <= n && S.passo < 3) { S.passo++; AudioFX.medo('gota', 1 - S.passo * .15); }
      for (let i = 0; i < 3; i++) { b.copy(alvoP).addScaledVector(S.er, (i - 1) * 190).addScaledVector(S.eu, i === 1 ? 120 : 0); luz(i, b, 210, i < S.passo ? 0 : suave(0, 4, S.t)); }
      S.abafa = S.apagou ? .15 : .6; if (S.passo === 3 && q > 5.5) { AudioFX.medo('presenca', 1); fim(); } },
    laje(m, dt) { const o = feito.laje; S.idade += dt; onde(o.position); const d = o.position.distanceTo(m.pos), some = fora(o.position); S.k = Math.min(1, S.k + dt / 3); matL.opacity = S.k * (m.rho > .05 ? .95 : 1); o.visible = true; S.abafa = 1 - .75 * suave(900, 250, d);
      if (!some) S.visto += dt; if (S.parado && m.speed > 40) { if (some) { S.idade = 0; porLaje(m); } return; }
      if (some && (S.parado ? S.visto > 1.2 : S.idade > 4 && (S.visto > .5 || d > 2500))) { S.tP += dt; if (S.tP > (S.parado ? 2.5 : 5)) { S.tP = 0; porLaje(m); } } else if (some && S.idade > 45) fim(); if (d > 6000 && some) fim(); },
    silencio(m, dt) { S.abafa = 0; if (S.t > 6 && S.passo < 6 && S.t > 6 + S.passo * (1.15 - S.passo * .07)) { S.passo++; AudioFX.miudo('coracao', .8 + S.passo * .28); } if (S.t > 14 && S.passo === 6) { S.passo = 7; AudioFX.medo('batidas', .8); } if (S.t > 19) fim(); }
  };
  const DUR = { batidas: 8, sussurro: 7, lamento: 9, coro: 10, respira: 11, passos: 7 };
  function atualizar(m) {
    const dt = m.dt; if (!dt) return; const k = Math.min(1, dt * 1.2);
    if (m.cena || m.hiper || m.mar) { if (S.ev) { const e = S.espera; fim(); S.espera = Math.max(60, S.espera * .5); } S.abafa = 1; api.abafa += (1 - api.abafa) * k; return; }
    f.set(0, 0, -1).applyQuaternion(cam.quaternion); r.set(1, 0, 0).applyQuaternion(cam.quaternion); u.set(0, 1, 0).applyQuaternion(cam.quaternion);
    const P = m.P, casa = P === m.terraC && m.alt < P.R * .25; S.medo = clamp(S.medo + (casa ? -dt / 30 : dt / 420), 0, 1); // em casa nada disso acontece
    if (S.ev) { S.t += dt; S.abafa = 1; if (CENAS[S.ev]) CENAS[S.ev](m, dt); else { S.abafa = .12; if (S.t > DUR[S.ev]) fim(); } if (!S.ev) S.abafa = 1; api.abafa += (S.abafa - api.abafa) * k; return; }
    if ((S.tH -= dt) <= 0 || S.forcar) { S.tH = 1; S.hs = m.alt > 3e4 || P.sol ? m.alt : m.pos.distanceTo(P.mesh.position) - m.superf(P, m.radial); } // altura de verdade: em planalto alto, m.hs é só a altitude
    const chao = !P.sol && S.hs < 900 && P.mesh.userData && P.mesh.userData.rel, vazio = m.alt > 6000 && S.hs > 3000; api.abafa += (1 - .6 * S.medo - api.abafa) * k;
    if (!casa && !Conversa.on && (S.tC -= dt) <= 0) { S.tC = rnd(35, 75) * (1.2 - .7 * S.medo); const v = .35 + .65 * S.medo; // longe, quase nada: dá para duvidar de que ouviu
      const q = Math.random(); if (q < .3) AudioFX.miudo('fino', v); else if (q < .5) AudioFX.miudo('aperto', v * .7); else if (q < .68) AudioFX.medo('presenca', v * .4); else if (q < .84) AudioFX.medo('gota', .4 + .3 * v); else AudioFX.medo('sussurro', v * .3); }
    if (!S.forcar) { if (casa || Conversa.on || Conversa.fase === 'chama' || m.alerta) return; S.espera -= dt; if (S.espera > 0) return; }
    let l = chao ? MUNDO.concat(m.solo && m.parada ? 'passos' : []) : vazio ? ESPACO : MUNDO.slice(1); if (S.forcar) { S.forcar = false; comecar(m, !vazio ? l[S.iM++ % l.length] : l[S.iE++ % l.length]); return; }
    l = l.filter(x => !S.ult.includes(x)); comecar(m, l[Math.random() * l.length | 0]);
  }
  const api = { atualizar, abafa: 1, get medo() { return S.medo; }, chamar() { if (S.ev) fim(); S.forcar = true; }, _: { S, comecar, fazer, fim } };
  return api;
})();
