'use strict';
/* ============================================================
   MÓDULO: Observador — a nave que segue o jogador o jogo inteiro
   Pequena, escura, sem luz nenhuma. Nunca aparece no radar, nunca tem nome, nunca atira, nunca explica nada.
   Quase sempre está fora do quadro (e então nem é desenhada). A cada 3 a 6 minutos se deixa ver por alguns segundos num lado da tela, com uma nota grave
   ou espiando por trás de uma lua. Encarada, congela, abre uma luz vermelha e vai embora. Quanto mais vezes foi vista, mais perto ela chega (fica guardado). A distância é sempre a dela: não dá para alcançar.
   ============================================================ */
const Observador = (() => {
  const { scene, cam } = Cena, V = () => new THREE.Vector3(), rnd = (a, b) => a + Math.random() * (b - a), lim = (x, a, b) => Math.min(b, Math.max(a, x));
  // ---------- modelo: um dardo achatado, um desenho só ----------
  const v = [], tri = (a, b, c) => v.push(...a, ...b, ...c), dois = (a, b, c) => { tri(a, b, c); const e = p => [-p[0], p[1], p[2]]; tri(e(a), e(c), e(b)); };
  { const N = [0, -.4, 15], T = [0, 2.6, -3], B = [0, -2.4, -4], F = [0, .6, -9], L = [3.4, 0, -4], W = [17, -1.6, -9], W2 = [5, 0, -8.5], D = [3, 7.5, -11], D2 = [1.2, 1.6, -5];
    dois(N, L, T); dois(N, B, L); dois(T, L, F); dois(L, B, F); dois([2, 0, 2], W, W2); dois([2, 0, 2], W2, W); dois(D2, D, F); dois(D2, F, D); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.computeVertexNormals();
  const semAgua = { transparent: true, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
  const mat = new THREE.MeshLambertMaterial({ color: 0x23272f, emissive: 0x04050a, side: THREE.DoubleSide, ...semAgua }), nave = new THREE.Mesh(geo, mat); nave.visible = false; scene.add(nave);
  const cv = document.createElement('canvas'); cv.width = cv.height = 32; { const x = cv.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(.25, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); }
  const tex = new THREE.CanvasTexture(cv);
  const brilho = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); brilho.visible = false; scene.add(brilho); // clarão da chegada e reflexo do Sol no casco
  const sombra = new THREE.Mesh(new THREE.PlaneGeometry(46, 34), new THREE.MeshBasicMaterial({ map: tex, color: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, ...semAgua })); sombra.visible = false; scene.add(sombra);

  // fase: 0 longe (viajando atrás do jogador) · 1 seguindo fora do quadro · 2 à vista · 3 pega no flagra · 4 indo embora · 5 espiando atrás de um astro
  const S = { fase: 0, t: 0, chega: 20, espera: rnd(80, 150), dist: 620, d: new THREE.Vector3(0, 0, 1), dur: 6, olhado: 0, quieto: 0, luz: 0, lk: 0, op: 1, lado: 1, vista: 0, vezes: 0, astro: null, sT: 0, sProx: rnd(200, 420), radio: false };
  let vistas = 0; try { vistas = +localStorage.getItem('elytraVigia') || 0; } catch (_) {}
  const olho = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xff2a1c, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); olho.visible = false; scene.add(olho); // só acende quando ela é encarada
  const f = V(), r = V(), u = V(), al = V(), up = V(), ant = V(), a = V(), b = V(), c = V(), n = V(), eixo = V(), sP = V(), sD = V(), Z = new THREE.Vector3(0, 0, 1); let tem = false;
  const meioH = () => Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect), meio = () => { const y = cam.fov * Math.PI / 360; return Math.hypot(y, meioH()) + .06; };
  const mira = p => a.copy(p).sub(cam.position).normalize().dot(f);
  // gira S.d na direção de al, com velocidade máxima w
  function girar(w, dt) { const g = Math.acos(lim(S.d.dot(al), -1, 1)); if (g < 1e-4) return; eixo.crossVectors(S.d, al); if (eixo.lengthSq() < 1e-6) eixo.copy(up); S.d.applyAxisAngle(eixo.normalize(), Math.min(g, w * dt, g * 1.6 * dt)).normalize(); }
  function acimaDoChao(x, min) { const e = x.dot(up); if (e < min) x.addScaledVector(up, min - e).normalize(); }
  function sumir() { S.fase = 1; S.t = 0; S.espera = S.vezes && S.vista < 1 ? rnd(35, 80) : rnd(180, 360); // ninguém a viu: tenta de novo logo
    S.olhado = 0; S.astro = null; nave.visible = false; }
  function pos0(m, dist) { nave.position.copy(m.pos).addScaledVector(S.d, dist); nave.scale.setScalar(m.rho > .05 ? 1.7 : 2.2); }
  function encarar(m) { nave.up.copy(u); nave.lookAt(m.pos); nave.rotateX(m.rho > .05 ? .3 : .75); nave.rotateZ(.35 * S.lado); } // meio de lado: de frente ela é tão fina que some entre os pixels

  function passarSombra(m, dt) { // às vezes algo passa por cima, contra o Sol
    if (S.sT > 0) { S.sT -= dt; sP.addScaledVector(sD, 95 * dt); const C = m.P.mesh.position; n.copy(sP).sub(C).normalize(); const h = m.superf(m.P, n);
      a.copy(n).addScaledVector(sD, 14 / h).normalize(); const ha = m.superf(m.P, a); b.crossVectors(n, sD).normalize(); c.copy(n).addScaledVector(b, 14 / h).normalize(); const hc = m.superf(m.P, c);
      sombra.position.copy(C).addScaledVector(n, h + 1.2); n.addScaledVector(sD, -(ha - h) / 14).addScaledVector(b, -(hc - h) / 14).normalize(); sombra.quaternion.setFromUnitVectors(Z, n);
      sombra.material.opacity = .42 * lim(S.sT, 0, 1) * lim(5 - S.sT, 0, 1); if (S.sT <= 0) sombra.visible = false; return; }
    if (!(m.dia > .5) || m.hs > 160 || m.mar || m.chuva > .2 || m.P.sol || S.fase !== 1) return;
    S.sProx -= dt; if (S.sProx > 0) return; S.sProx = rnd(420, 800); S.sT = 5;
    a.copy(f).addScaledVector(up, -f.dot(up)).normalize(); sD.crossVectors(up, a).normalize().multiplyScalar(Math.random() < .5 ? 1 : -1).addScaledVector(a, .25).normalize(); // cruza na frente, de um lado para o outro
    sP.copy(m.pos).addScaledVector(a, 130 + m.speed * 2.2).addScaledVector(sD, -230); sombra.visible = true; sombra.material.opacity = 0;
  }

  function atualizar(m) {
    const dt = m.dt; if (m.cena) { S.fase = 0; S.t = 0; S.chega = rnd(7, 15); S.sT = S.luz = 0; nave.visible = brilho.visible = sombra.visible = olho.visible = false; ant.copy(m.pos); return; } if (!dt) return; // na animação do portal ela não está: chega depois
   
    f.set(0, 0, -1).applyQuaternion(cam.quaternion); r.set(1, 0, 0).applyQuaternion(cam.quaternion); u.set(0, 1, 0).applyQuaternion(cam.quaternion); up.copy(m.radial);
    const salto = tem && ant.distanceTo(m.pos) > m.speed * dt * 4 + 3000; ant.copy(m.pos); tem = true;
    if (m.hiper || salto) { if (m.hiper || S.fase) { S.fase = 0; S.t = 0; S.chega = rnd(5, 10); } nave.visible = brilho.visible = sombra.visible = olho.visible = false; S.sT = S.luz = 0; if (m.hiper) return; }
    olho.visible = false; S.t += dt; S.quieto = m.parada && !m.mexeu ? S.quieto + dt : 0;
    const chao = m.alt < 3000 && !m.P.sol, perto = S.quieto > 25; S.dist += ((perto ? 300 : chao ? 520 : 620) * (1 - .3 * Math.min(1, vistas / 12) - .2 * Estranho.medo) - S.dist) * Math.min(1, dt * .15);
    passarSombra(m, dt);
    { const e = lim(1 - m.rho * 12, 0, 1); mat.color.setRGB(.017 + .16 * e, .02 + .175 * e, .028 + .2 * e); mat.emissive.setRGB(.004 + .012 * e, .005 + .014 * e, .008 + .02 * e); } // no ar é uma silhueta; no vazio, um cinza que mal se separa do preto
    if (S.luz > 0) { S.luz -= dt / S.lk; const k = Math.max(0, S.luz); brilho.position.copy(nave.position); brilho.scale.setScalar(nave.scale.x * (S.lk > .5 ? 70 : 34) * Math.sin(k * 3.14)); brilho.visible = k > 0; }

    if (S.fase === 0) { // ainda chegando: um clarão pequeno, longe, segundos depois do jogador
      if (S.t < S.chega || m.mar) return;
      S.lado = Math.random() < .5 ? -1 : 1; S.d.copy(f).applyAxisAngle(u, S.lado * meioH() * rnd(.72, .92)); if (chao) acimaDoChao(S.d, .3); S.d.normalize();
      pos0(m, S.dist * 1.7); S.luz = 1; S.lk = .7; sumir(); S.espera = rnd(40, 110); return;
    }
    if (S.fase === 1) { // fora do quadro, atrás e um pouco acima
      if (nave.visible) nave.visible = false;
      S.espera -= dt * (perto ? 2.5 : 1) * (1 + Estranho.medo); /* longe de casa ela se mostra mais */ if (S.espera > 0 || m.mar || m.solo && !m.parada) return;
      S.lado = Math.random() < .5 ? -1 : 1; S.olhado = 0; S.t = 0; S.radio = Math.random() < .4; S.op = 1; S.vezes++; S.vista = 0;
      const R = m.P.R, dC = b.copy(m.P.mesh.position).sub(m.pos).length();
      if (!m.P.sol && Planetas.uFo.value.x + Planetas.uFo.value.y < .1 && m.alt > RJ(R) * .067 && dC < R * 7 && b.normalize().dot(f) > .5) { S.fase = 5; S.astro = m.P; S.dur = rnd(7, 11); return; }
      S.fase = 2; S.dur = rnd(9, 14); S.d.copy(f).applyAxisAngle(u, S.lado * (meio() + .1)); if (chao) acimaDoChao(S.d, .28); return;
    }
    if (S.fase === 5) { // espia pela borda da lua ou do planeta e volta a se esconder; do tamanho que teria a distância dela
      const P = S.astro, C = P.mesh.position, k = S.t / S.dur; b.copy(C).sub(m.pos); const d = b.length(); if (d < P.R * 1.12 || k >= 1) { sumir(); return; }
      b.divideScalar(d); eixo.copy(u).addScaledVector(b, -u.dot(b)).normalize(); const lk = Math.asin(P.R / d), g = lk * (.9 + .17 * Math.min(1, Math.sin(Math.min(1, k * (S.olhado > .5 ? 2 : 1)) * 3.1416) * 1.7));
      S.d.copy(b).applyAxisAngle(eixo, S.lado * g); const L = Math.sqrt(d * d - P.R * P.R); pos0(m, L); nave.scale.setScalar(lim(L / 620, 1, P.R / 40)); mat.opacity = 1; nave.visible = true; encarar(m); reflexo(m, dt); return;
    }
    // 2, 3 e 4: à vista
    if (m.mar) { sumir(); return; }
    let dist = S.dist;
    if (S.fase === 2) {
      al.copy(f).applyAxisAngle(u, S.lado * meioH() * .66).addScaledVector(u, .13).normalize(); if (chao) acimaDoChao(al, .22); girar(.3, dt);
      const olho = mira(nave.position); if (S.t > 1 && olho > Math.cos(.16)) S.olhado += dt; else S.olhado = Math.max(0, S.olhado - dt * .5);
      if (S.olhado > .5) { S.fase = 3; S.t = 0; S.dur = rnd(1.8, 2.6); AudioFX.medo('gota', .5); } else if (S.t > S.dur) { S.fase = 4; S.t = 0; }
    } else if (S.fase === 3) { if (S.t > S.dur) { S.fase = 4; S.t = 0; } }
    else { const k = S.t / 5; dist *= 1 + 5 * k * k; S.op = 1 - lim((k - .55) / .45, 0, 1); al.copy(S.d).addScaledVector(r, S.lado * .5).addScaledVector(up, .2).normalize(); girar(.12 + k * .3, dt); if (k >= 1) { sumir(); return; } }
    pos0(m, dist); if (chao) { b.copy(nave.position).sub(m.P.mesh.position); const h = b.length(), s = m.superf(m.P, b.divideScalar(h)) + 60; if (h < s) nave.position.addScaledVector(b, s - h); }
    nave.position.addScaledVector(up, Math.sin(m.t * .5) * 5); mat.opacity = S.op * (m.rho > .05 ? .72 : 1); encarar(m); if (S.fase === 4) nave.rotateY(Math.min(1, S.t) * 2.4 * S.lado); nave.visible = S.op > .01; reflexo(m, dt);
    if (S.fase === 3 || S.fase === 4 && S.t < 1.2 && S.olhado > .5) { olho.position.copy(nave.position).addScaledVector(a.copy(m.pos).sub(nave.position).normalize(), 12); olho.scale.setScalar(24 * nave.scale.x); olho.material.opacity = S.fase === 3 ? lim(S.t * 3, 0, 1) : lim(1.2 - S.t, 0, 1); olho.visible = true; }
  }
  function reflexo(m, dt) { // um único lampejo do Sol no casco, e às vezes um chiado curto no rádio
    if (mira(nave.position) > Math.cos(meio())) { const v0 = S.vista; S.vista += dt; if (v0 < 1.6 && S.vista >= 1.6) { if (m.dia > .4 || m.rho < .02) { S.luz = 1; S.lk = .32; } if (S.radio) AudioFX.miudo('escuta'); } if (v0 < .4 && S.vista >= .4) { AudioFX.medo('presenca', .9); vistas++; try { localStorage.setItem('elytraVigia', vistas); } catch (_) {} } }
  }
  // foto: uma em cada quatro sai com ela no fundo, só na imagem (na tela não aparece). Devolve quem desfaz
  function foto(m) {
    if (S.fase !== 1 || Math.random() > .25) return () => {};
    f.set(0, 0, -1).applyQuaternion(cam.quaternion); u.set(0, 1, 0).applyQuaternion(cam.quaternion); up.copy(m.radial);
    al.copy(f).applyAxisAngle(u, (Math.random() < .5 ? -1 : 1) * meioH() * .72).addScaledVector(u, .16).normalize(); if (m.alt < 3000) acimaDoChao(al, .12);
    nave.position.copy(cam.position).addScaledVector(al, 800); nave.scale.setScalar(1); nave.up.copy(u); nave.lookAt(cam.position); nave.rotateX(.5); nave.rotateZ(.3); mat.opacity = m.rho > .05 ? .7 : 1; nave.visible = true; return () => { nave.visible = false; };
  }
  const chamar = () => { if (S.fase === 0) S.chega = 0; else if (S.fase === 1) S.espera = 0; }; // menu Testes
  return { atualizar, foto, chamar, _: { S, nave, brilho, sombra, tex } };
})();
