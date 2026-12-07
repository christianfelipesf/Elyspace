'use strict';
/* Jogo — controle arcade leve (o foguete sempre voa para onde o nariz aponta) + gravidade planetária:
   perto de um mundo o foguete contorna o globo, se alinha com o "para cima" local e mergulhar/subir muda a velocidade. */
const Jogo = (() => {
  const { scene, cam, ren } = Cena, RR = Config.anelRaio;
  const $ = id => document.getElementById(id) || { textContent: '', style: {} };
  const V = () => new THREE.Vector3();
  const pos = V(), vel = V(), prev = V(), nose = V(), upV = V(), tmp = V(), radial = V(), rPrev = V(), Z0 = V(), dirC = V(),
    Xa = new THREE.Vector3(1, 0, 0), Ya = new THREE.Vector3(0, 1, 0), Za = new THREE.Vector3(0, 0, 1);
  const q = new THREE.Quaternion(), qd = new THREE.Quaternion(), qt = new THREE.Quaternion(), qs = new THREE.Quaternion(), qI = new THREE.Quaternion(),
    camQ = new THREE.Quaternion(), qB = new THREE.Quaternion(), m4 = new THREE.Matrix4();
  const CE = Cosmos.CENTRO;
  const terra = Object.assign({ nome: 'Terra', mesh: { position: CE }, R: Config.terraR, v: V() }, Planetas.fisica('Terra', 'oceano', Config.terraR));
  const corpos = [terra];
  for (const s of Cosmos.sistemas) for (const pl of s.planetas) corpos.push(pl);
  corpos.push(Cosmos.sol); // o Sol também é um destino
  for (const c of corpos) c.sky = new THREE.Color(c === terra ? 0x9ad0f0 : (c.atmoCor || 0x88aadd)).lerp(new THREE.Color(0xffffff), c === terra ? 0 : .25);
  Aneis.corpos = corpos; Aneis.solo = (c, d) => superf(c, d);
  const superf = (c, d) => c === terra ? c.R + Planetas.alturaTerra(d.x, d.y, d.z) : c.R; // d = direção unitária
  Bots.iniciar({ corpos, terra, superf });

  let count = 0, best = 0, started = false, boostSeg = 0, warpOn = false, travado = false, speedW = 0, speed = 40,
    keys = {}, mouseR = 0, tb = 0, down = false, wasBoost = false, arMode = '', pousado = false, alt = 0, calor = 0,
    infl = 1, rk = 0, hiper = false, visitados = new Set(), nTr = 0, timer = 30, combo = 0, comboT = 0, impT = 0, tickT = 0, chama = 0, ema = 16.7, pr = Cena.coarse ? Math.min(Cena.prMax, 1.25) : 1, tAdj = 0, tUp = 0, Pprev = null, bank = 0, yawAcc = 0;
  const info = { rho: 1, up: V(), cor: terra.sky, terra: true };
  const setT = (el, t) => { if (el._t !== t) { el._t = t; el.textContent = t; } }; // evita reflow do DOM quando nada mudou
  const vtmp = V(), tmp2 = V(), tmp3 = V(); let avisoP = null, sunHeat = 0, zonaOn = false, atrasT = 0;
  try { best = +localStorage.getItem('elytraBest') || 0; } catch (_) {}
  $('rec').textContent = best;

  const giro = (ax, a) => { qd.setFromAxisAngle(ax, a); q.multiply(qd).normalize(); };
  const yaw = a => { giro(Ya, a); yawAcc += a; };
  function pitch(a) { // inclina, mas não passa da vertical perto de um mundo (o controle nunca inverte)
    const s0 = Math.abs(nose.dot(radial)); qs.copy(q); giro(Xa, a);
    nose.set(0, 0, -1).applyQuaternion(q);
    const s1 = Math.abs(nose.dot(radial));
    if (infl > .3 && s1 > .985 && s1 > s0) { q.copy(qs); nose.set(0, 0, -1).applyQuaternion(q); }
  }
  const guiar = (dx, dy, s) => { const f = travado ? .45 : 1; yaw(-dx * s * f); pitch(-dy * s * f); };
  function olhar(d, up, out) { m4.lookAt(Z0, d, up); return out.setFromRotationMatrix(m4); }
  function respawn() { // voando baixo sobre a Terra, já contornando o globo
    dirC.set(1, 0, 0); pos.copy(CE).addScaledVector(dirC, terra.R + Planetas.alturaTerra(1, 0, 0) + 110);
    olhar(tmp.set(0, 0, -1), dirC, q); camQ.copy(q); speed = 40; Pprev = null; calor = 0; nTr = 0; hiper = false;
    nose.set(0, 0, -1).applyQuaternion(q); vel.copy(nose).multiplyScalar(speed);
    Aneis.reiniciar(pos, vel);
  }
  respawn();

  addEventListener('mousedown', e => { if (!started) return; if (e.button === 2) mouseR = 1; else { down = true; try { ren.domElement.requestPointerLock(); } catch (_) {} } });
  addEventListener('mouseup', e => { if (e.button === 2) mouseR = 0; down = false; });
  addEventListener('mousemove', e => { if (started && (document.pointerLockElement || down)) guiar(e.movementX, e.movementY, .0022); });
  addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('keydown', e => { keys[e.code] = 1; if (e.code === 'Space') e.preventDefault(); if (e.code === 'KeyR' && started) respawn(); if (e.code === 'KeyT' && started) alvoT(); });
  addEventListener('keyup', e => keys[e.code] = 0);
  // Toque: um dedo livre aponta a nave (rastreado pelo id, então segurar o foguete com o outro dedo não atrapalha)
  let sid = null, slt = null;
  const ehBotao = t => t.target && t.target.closest && t.target.closest('.tbtn');
  addEventListener('touchstart', e => { if (!started) return; for (const t of e.changedTouches) if (sid === null && !ehBotao(t)) { sid = t.identifier; slt = [t.clientX, t.clientY]; } }, { passive: true });
  addEventListener('touchmove', e => { if (sid === null) return; e.preventDefault(); for (const t of e.changedTouches) if (t.identifier === sid) { guiar(t.clientX - slt[0], t.clientY - slt[1], .0048); slt = [t.clientX, t.clientY]; } }, { passive: false });
  const fimToque = e => { for (const t of e.changedTouches) if (t.identifier === sid) sid = null; };
  addEventListener('touchend', fimToque); addEventListener('touchcancel', fimToque);
  const bt = $('b');
  bt.onpointerdown = e => { tb = 1; try { bt.setPointerCapture(e.pointerId); } catch (_) {} };
  bt.onpointerup = bt.onpointercancel = () => tb = 0;
  const alvoT = () => { const a = Cosmos.ciclar(pos); Boosts.mostrar(a ? 'alvo da dobra: ' + a.nome : 'sem alvo'); };
  $('bt').onclick = () => { if (started) alvoT(); };
  $('br').onclick = () => { if (started) respawn(); };
  $('bf').onclick = () => { // tela cheia + paisagem (onde o aparelho permite)
    try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {})).catch(() => {}); } catch (_) {}
  };
  let wl = null; const manterTela = async () => { try { if (navigator.wakeLock && !wl) { wl = await navigator.wakeLock.request('screen'); wl.addEventListener('release', () => wl = null); } } catch (_) {} };
  document.addEventListener('visibilitychange', () => { if (!document.hidden && started) manterTela(); });
  const vibra = ms => { if (Cena.coarse && navigator.vibrate) try { navigator.vibrate(ms); } catch (_) {} };
  $('ov').onclick = () => { started = true; AudioFX.destravar(); $('ov').style.display = 'none'; manterTela(); try { ren.domElement.requestPointerLock(); } catch (_) {} };

  // chamas 3D (propulsor e reentrada) presas à nave
  const mkCone = (r, l, cor) => { const geo = new THREE.ConeGeometry(r, l, 8, 1, true); geo.rotateX(Math.PI / 2); geo.translate(0, 0, l / 2 + .5);
    return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); };
  const chamaA = mkCone(.55, 4.5, 0xff7a1a), chamaB = mkCone(.28, 3, 0xffe08a), plasmaA = mkCone(2.4, 15, 0xff4a10), plasmaB = mkCone(1.3, 9, 0xffb040),
    bolha = new THREE.Mesh(new THREE.IcosahedronGeometry(2.4, 0), new THREE.MeshBasicMaterial({ color: 0xff8a30, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  bolha.position.z = -1.2; Terreno.eu.add(chamaA, chamaB, plasmaA, plasmaB, bolha);
  function fogos(boost) {
    const f = .85 + Math.random() * .3;
    chamaA.visible = chamaB.visible = boost; chamaA.material.opacity = .7; chamaB.material.opacity = .9; chamaA.scale.set(f, f, f); chamaB.scale.set(f, f, f * 1.1);
    const on = calor > .03; plasmaA.visible = plasmaB.visible = bolha.visible = on;
    if (on) { plasmaA.material.opacity = calor * .55; plasmaB.material.opacity = calor * .7; bolha.material.opacity = calor * .5;
      plasmaA.scale.set(f, f, f * (.6 + calor)); plasmaB.scale.set(f, f, f * (.6 + calor)); bolha.scale.setScalar((.8 + calor * .5) * f); }
  }
  // rasto: fita que gira para a câmera e some pela ponta
  const NT = 40, hist = Array.from({ length: NT }, () => V()), tgeo = new THREE.BufferGeometry(), tP = new Float32Array(NT * 6), tC = new Float32Array(NT * 6), idx = [];
  for (let i = 0; i < NT - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  tgeo.setAttribute('position', new THREE.BufferAttribute(tP, 3)); tgeo.setAttribute('color', new THREE.BufferAttribute(tC, 3)); tgeo.setIndex(idx);
  const trilhaM = new THREE.Mesh(tgeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  trilhaM.frustumCulled = false; scene.add(trilhaM);
  const tcol = new THREE.Color(.3, .8, 1), tAlvo = new THREE.Color(), sideV = V(), tanV = V(), toC = V();
  function trilha(dt, boost, warp) {
    trilhaM.visible = !warp; if (warp) { nTr = 0; return; }
    tmp.copy(pos).addScaledVector(nose, -3.5);
    if (!nTr || tmp.distanceToSquared(hist[0]) > 9) { const h = hist.pop(); h.copy(tmp); hist.unshift(h); nTr = Math.min(NT, nTr + 1); } else hist[0].copy(tmp);
    if (calor > .1) tAlvo.setRGB(1, .3, .08); else if (boost) tAlvo.setRGB(1, .55, .15); else tAlvo.setRGB(.3, .8, 1);
    tcol.lerp(tAlvo, Math.min(1, 6 * dt));
    const w0 = boost ? 1.8 : 1.1;
    for (let i = 0; i < NT; i++) {
      const a = hist[Math.min(i, nTr - 1)], b = hist[Math.min(i + 1, nTr - 1)], c0 = hist[Math.max(i - 1, 0)];
      tanV.copy(c0).sub(b); if (tanV.lengthSq() < 1e-6) tanV.copy(nose); tanV.normalize();
      toC.copy(cam.position).sub(a); sideV.crossVectors(tanV, toC).normalize();
      const f = i < nTr ? 1 - i / nTr : 0, w = w0 * f, k = i * 6, cc = f * f * .9;
      tP[k] = a.x + sideV.x * w; tP[k + 1] = a.y + sideV.y * w; tP[k + 2] = a.z + sideV.z * w;
      tP[k + 3] = a.x - sideV.x * w; tP[k + 4] = a.y - sideV.y * w; tP[k + 5] = a.z - sideV.z * w;
      tC[k] = tC[k + 3] = tcol.r * cc; tC[k + 1] = tC[k + 4] = tcol.g * cc; tC[k + 2] = tC[k + 5] = tcol.b * cc;
    }
    tgeo.attributes.position.needsUpdate = tgeo.attributes.color.needsUpdate = true;
  }
  const rankEl = document.createElement('div');
  rankEl.style.cssText = 'position:fixed;right:10px;top:calc(env(safe-area-inset-top,0px) + 96px);font:600 12px sans-serif;z-index:3;pointer-events:none;text-shadow:0 0 4px #000;text-align:right;line-height:1.35';
  document.body.appendChild(rankEl);
  // marcador do alvo da dobra
  const mira = document.createElement('div');
  mira.style.cssText = 'position:fixed;left:0;top:0;pointer-events:none;color:#7fe;font:600 12px sans-serif;z-index:3;display:none;text-shadow:0 0 4px #000;white-space:nowrap';
  document.body.appendChild(mira);
  const arEl = $('ar'), elZone = $('zone'), elFlash = $('flash'), elFogo = $('fogo');
  function atualizarCamera(dt) {
    Terreno.eu.position.copy(pos);
    qB.setFromAxisAngle(Za, bank); Terreno.eu.quaternion.copy(q).multiply(qB);
    camQ.slerp(q, Math.min(1, 10 * dt));
    tmp.set(0, 3.5, 13 + Math.min(speed * .05, 8)).applyQuaternion(camQ);
    cam.quaternion.copy(camQ); cam.position.copy(pos).add(tmp);
    for (const c of corpos) { // câmera nunca entra no terreno nem nos mundos
      const d = cam.position.distanceTo(c.mesh.position);
      if (d < c.R + 200) { dirC.copy(cam.position).sub(c.mesh.position).multiplyScalar(1 / d); const rs = superf(c, dirC) + 4; if (d < rs) cam.position.copy(c.mesh.position).addScaledVector(dirC, rs); }
    }
  }
  function bonus(txt, n) {
    count += n; if (count > best) { best = count; $('rec').textContent = best; try { localStorage.setItem('elytraBest', best); } catch (_) {} }
    $('n').textContent = count; Boosts.mostrar(txt); AudioFX.nivel();
  }
  function aoAtravessar(r, frac) {
    const nivel0 = Math.floor(count / 10), tr = r.tier, pts = Aneis.PTS[tr] * Boosts.usarX2(), antes = count, perfeito = frac < .3;
    combo = comboT > 0 ? combo + 1 : 1; comboT = 5;
    timer = Math.min(40, timer + Math.max(2.5, 6 - nivel0 * .35) * (1 + .3 * tr) + (perfeito ? 1.5 : 0)); // anel difícil dá mais tempo; no centro, mais ainda
    count += pts + (combo % 5 === 0 ? 1 : 0) + (perfeito ? 1 : 0);
    vibra(perfeito ? 35 : 18);
    if (tr > 0 || perfeito) Boosts.mostrar((perfeito ? 'PERFEITO · ' : '') + Aneis.NOMES[tr] + ' +' + (pts + (perfeito ? 1 : 0))); else if (combo % 5 === 0) Boosts.mostrar('combo ×' + combo);
    Aneis.nivel = Math.floor(count / 10); Aneis.fac = Math.max(.5, 1 - Aneis.nivel * .06);
    speed = Math.min(speed + 14, Boosts.tem('nitro') ? Config.velMaxEspaco : Config.velMax);
    for (let k = 0; k < 2; k++) { tmp.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(60).add(r.p); Faiscas.estouro(tmp, 16, Math.random(), 22); }
    AudioFX.anel(combo);
    if (Math.floor(count / 10) > Math.floor(antes / 10)) { AudioFX.nivel(); Boosts.mostrar('nível ' + (1 + Math.floor(count / 10))); }
    if (Math.floor(count / Config.aneisParaBoost) > Math.floor(antes / Config.aneisParaBoost)) { Boosts.sortear(); Faiscas.estouro(r.p, 40, Math.random(), 30); }
    if (count > best) { best = count; $('rec').textContent = best; try { localStorage.setItem('elytraBest', best); } catch (_) {} }
    $('n').textContent = count;
    Aneis.consumir(r); atrasT = 0; // se era o anel de recuperação, a cadeia nova nasce em sequência à frente
  }

  // Errou (passou batido, anel fechado, anel apagado ou ficou para trás): perde o combo, e TODOS os anéis são apagados em sequência.
  // Um anel novo nasce à frente na sua linha de voo; ao passar por ele a cadeia é gerada de novo. Nunca é preciso voltar.
  function errou(txt, custo, r) {
    if (custo) timer -= custo;
    combo = 0; comboT = 0; atrasT = 0; Boosts.mostrar(txt); AudioFX.bate(); vibra(custo ? [40, 30, 40] : 25);
    if (r) Faiscas.estouro(r.p, 14, .0, 14);
    Aneis.recuperar(pos, nose, vel, speed);
  }
  function fim(msg) {
    AudioFX.falha(); Boosts.mostrar((msg || 'tempo esgotado') + ' · ' + count + ' anéis');
    count = 0; $('n').textContent = 0; timer = 30; combo = 0; Aneis.nivel = 0; Aneis.fac = 1; respawn();
  }
  function update(dt, t) {
    prev.copy(pos); yawAcc = 0;
    const kf = travado ? .45 : 1; // em hipervelocidade a mira fica mais mansa
    nose.set(0, 0, -1).applyQuaternion(q);
    if (keys.KeyA || keys.ArrowLeft) yaw(1.6 * kf * dt);
    if (keys.KeyD || keys.ArrowRight) yaw(-1.6 * kf * dt);
    if (keys.KeyW || keys.ArrowUp) pitch(-1.2 * kf * dt);
    if (keys.KeyS || keys.ArrowDown) pitch(1.2 * kf * dt);
    const boost = !!(keys.Space || keys.ShiftLeft || keys.ShiftRight || mouseR || tb || Boosts.tem('turbo'));
    // mundo mais próximo: ar, céu, altitude, "para cima" local
    let P = terra, pa = 1e18, pd = 1;
    for (const c of corpos) { const d = pos.distanceTo(c.mesh.position), al = d - c.R; if (al < pa) { pa = al; P = c; pd = d; } }
    alt = Math.max(0, pa);
    sunHeat = P.sol ? Utils.clamp(1 - alt / 6000, 0, 1) : 0; // quanto mais perto do Sol, mais o relógio e a nave sofrem
    if (started && !hiper && P !== avisoP && alt < P.R * 1.6) { avisoP = P; const dsc = Aneis.perfilDe(P).desc; if (dsc) Boosts.mostrar(dsc); }
    radial.copy(pos).sub(P.mesh.position).multiplyScalar(1 / Math.max(1, pd));
    const rho = P.rho0 * Math.exp(-alt / P.H);
    infl = travado ? 0 : 1 - Utils.suave(P.R * .8, P.R * 2.5, alt);
    if (dt > 0 && infl > 0) {
      // Gravidade como alinhamento: gira o foguete junto com a curvatura do mundo (contorna o globo)...
      if (Pprev === P) { qt.setFromUnitVectors(rPrev, radial); qs.copy(qI.identity()).slerp(qt, infl); q.premultiply(qs); }
      // ...e endireita a asa: "para cima" aponta para longe do planeta
      nose.set(0, 0, -1).applyQuaternion(q); upV.set(0, 1, 0).applyQuaternion(q);
      tmp.copy(radial).addScaledVector(nose, -radial.dot(nose));
      if (tmp.lengthSq() > .02) { tmp.normalize(); qt.setFromUnitVectors(upV, tmp); qs.copy(qI.identity()).slerp(qt, Math.min(1, 3 * dt) * infl); q.premultiply(qs); }
    }
    rPrev.copy(radial); Pprev = P;
    nose.set(0, 0, -1).applyQuaternion(q); upV.set(0, 1, 0).applyQuaternion(q);
    info.rho = P.rho0 * Math.exp(-alt / (P.H * 4)); info.cor = P.sky; info.terra = P === terra; info.up.copy(radial);
    const esp = Espaco.atualizar(dt, pos.x, pos.z, P === terra ? alt / Config.bloco : 1e5, 0, t, info);
    const livre = rho < .01 && alt > Math.max(700, Math.min(P.R * .25, 1800)); // longe de ar e de chão: pode ligar a hipervelocidade
    boostSeg = (boost && livre && !hiper) ? boostSeg + dt : 0;
    if (!hiper && boost && livre && boostSeg >= Config.warpCarga) { hiper = true; speed = Math.max(speed, 400); AudioFX.warpIn(); elFlash.style.opacity = .6; Boosts.mostrar('hipervelocidade'); }
    const cz = Cosmos.atualizar(dt, t, { pos, dir: nose, camPos: cam.position, boost, boostSeg, altM: 0, hiper, vel: speed, dia: esp.dia });
    travado = hiper; pousado = false;
    if (started && !hiper) { // relógio: cada anel dá tempo; sem tempo, recomeça
      timer -= dt * (1 + sunHeat * 1.6); impT -= dt; comboT = Math.max(0, comboT - dt); if (!comboT) combo = 0;
      if (timer < 8 && timer > 0) { tickT -= dt; if (tickT <= 0) { tickT = timer < 4 ? .4 : .8; AudioFX.tick(); } }
      if (timer <= 0) fim();
    }
    AudioFX.carga(!hiper && boost && livre ? Math.min(1, boostSeg / Config.warpCarga) : -1);
    if (hiper) { // VIAGEM LIVRE: você pilota; o limite de velocidade cai com a distância ao chão (freio automático)
      const vLim = Utils.clamp(alt * .9, 240, 20000);
      speed = Math.min(speed * Math.exp(1.3 * dt), vLim);
      pos.addScaledVector(nose, speed * dt);
      if (alt < Math.max(500, Math.min(P.R * .2, 1500)) || keys.KeyX) { // chegou perto de um mundo (ou X): sai da hipervelocidade
        hiper = false; speed = Math.min(speed, 220); AudioFX.warpOut(); elFlash.style.opacity = .5;
        if (P !== terra && !visitados.has(P.nome) && P.nome) { visitados.add(P.nome); bonus(P.nome + ' · +' + (P.sol ? 10 : 5), P.sol ? 10 : 5); timer = Math.min(40, timer + 8); }
        vel.copy(nose).multiplyScalar(speed); Aneis.reiniciar(pos, vel); Pprev = null;
      }
    } else {
      // física arcade leve: subir cansa, mergulhar acelera; o ar puxa para o cruzeiro; o propulsor é forte
      const d = pd, grav = (6 + P.g * .6) * (P.R / d) * (P.R / d) * (1 - Utils.suave(P.R * 2, P.R * 5, alt));
      speed += -radial.dot(nose) * grav * (Boosts.tem('leve') ? .5 : 1) * dt;
      speed += (40 - speed) * (.12 + 1.1 * Math.min(1, rho)) * (boost ? .25 : 1) * dt;
      if (boost) speed += (45 + 60 * (1 - Math.min(1, rho))) * (Boosts.tem('nitro') ? 1.5 : 1) * dt;
      const vmax = rho > .05 ? Config.velMax : Config.velMaxEspaco;
      speed = Utils.clamp(speed, Config.velMin, boost ? vmax : Math.max(100, speed));
      if (P === terra && infl > .2 && speed > 28) { // assistente de terreno: sobe sozinho sobre montanhas à frente
        tmp.copy(pos).addScaledVector(nose, Math.max(90, speed * 1.4)).sub(CE); const dl = tmp.length(); tmp.multiplyScalar(1 / dl);
        const altA = dl - superf(terra, tmp);
        dirC.copy(pos).sub(CE).multiplyScalar(1 / pd); const clear = Math.min(altA, pd - superf(terra, dirC));
        if (clear < 90) giro(Xa, Math.min(1, (90 - clear) / 90) * 2.2 * dt);
      }
      pos.addScaledVector(nose, speed * dt);
      pos.addScaledVector(P.v, dt * (1 - Utils.suave(P.R, P.R * 2.5, alt))); // acompanha o mundo em órbita
      Aneis.vento(P, t, nose, radial, vtmp); // rajadas laterais: Marte, Júpiter, Netuno...
      if (vtmp.lengthSq() > 0) pos.addScaledVector(vtmp, dt * (1 - Utils.suave(P.R * .6, P.R * 2, alt)));
      else Aneis.ventoF = 0;
      if (speed < 24) pos.addScaledVector(radial, -(24 - speed) * .35 * Math.exp(-alt / (P.R * .6)) * dt); // queda lenta
      // terreno: a Terra tem colinas reais; os outros são esferas
      for (const c of corpos) {
        const dd = pos.distanceTo(c.mesh.position);
        if (dd > c.R + 200) continue;
        dirC.copy(pos).sub(c.mesh.position).multiplyScalar(1 / Math.max(dd, 1e-3));
        const rs = superf(c, dirC) + 5;
        if (dd < rs && c.sol) { fim('derreteu no Sol'); break; }
        if (dd < rs) {
          pos.copy(c.mesh.position).addScaledVector(dirC, rs); pousado = true;
          if (speed > 45) { Faiscas.estouro(pos, 40, .08, 14); speed = 45; if (impT <= 0) { impT = .6; timer -= 3; AudioFX.bate(); } }
          else if (!boost) speed += (13 - speed) * Math.min(1, 2 * dt); // táxi no chão
          if (nose.dot(dirC) < .05) giro(Xa, 1.5 * dt); // o nariz sobe sozinho: não cava o chão
        }
      }
    }
    vel.copy(nose).multiplyScalar(speed);
    // fogo de reentrada: só mergulho rápido dentro do ar
    calor = hiper ? 0 : Utils.clamp(rho * 1.8 * Utils.clamp((speed - 70) / 70, 0, 1) * (radial.dot(nose) < 0 ? 1.5 : .5), 0, 1);
    if (calor > .45 && speed > 45) speed = Math.max(45, speed - calor * 30 * dt);
    elFogo.style.opacity = Math.max(calor, sunHeat * .75).toFixed(2);
    AudioFX.motor(boost ? 1 : 0, speed); AudioFX.vento(speed, rho);
    fogos(boost);
    wasBoost = boost;
    // anéis
    const aneis = Aneis.lista;
    Aneis.marcar(); Aneis.atualizar(t);
    // zona de anéis: só existem perto de um mundo. No espaço aberto e na hiperviagem eles somem (em sequência) e
    // voltam ao entrar na zona de outro mundo, então explorar não gera anéis em lugar nenhum.
    const Z = Utils.clamp(P.R * 1.2, 1800, 6000);
    if (hiper) zonaOn = false; else if (!zonaOn && alt < Z) zonaOn = true; else if (zonaOn && alt > Z * 1.25) zonaOn = false;
    if (!zonaOn) { if (aneis.length) Aneis.apagarTudo(); atrasT = 0; }
    else if (!aneis.length && !Aneis.apagando()) Aneis.recuperar(pos, nose, vel, speed);
    const r = aneis[0];
    if (r && zonaOn) {
      if (r.rest !== null && r.rest <= 0) errou('O ANEL SE APAGOU · -2s', 2, r);
      else {
        // cruzou o plano do anel pelo SEU movimento (o anel também pode estar se mexendo)
        const dN = tmp.copy(pos).sub(r.p).dot(r.d), dP = tmp2.copy(prev).sub(r.p).add(r.dp).dot(r.d);
        if ((dP < 0) !== (dN < 0)) {
          const f = dP / (dP - dN), dist = tmp.copy(prev).sub(tmp2.copy(r.p).sub(r.dp)).lerp(tmp3.copy(pos).sub(r.p), f).length(), raio = RR * Aneis.raioFator(r, nose) * (Boosts.tem('ima') ? 1.8 : 1);
          if (dist < raio) { if (r.aberto) aoAtravessar(r, dist / raio); else errou('ANEL FECHADO · -2s', 2, r); }
          else errou('PASSOU BATIDO · anéis renovados', 0, r);
        } else { // ficou para trás sem cruzar (curva larga, meia-volta): também conta como errado, sem precisar voltar
          tmp.copy(r.p).sub(pos); const dd = tmp.length();
          if (dd > 1800) errou('ANEL PERDIDO · anéis renovados', 0, r);
          else if (dd > 380 && tmp.dot(nose) < -.1 * dd) { atrasT += dt; if (atrasT > .8) errou('ANEL PERDIDO · anéis renovados', 0, r); } else atrasT = 0;
        }
      }
    }
    Boosts.atualizar(dt, count);
    Bots.atualizar(dt, t, pos); if ((++rk & 15) === 0) { const peq = innerHeight < 480 || innerWidth < 640; rankEl.style.fontSize = peq ? '10px' : '12px'; rankEl.style.top = 'calc(env(safe-area-inset-top,0px) + ' + (peq ? 70 : 96) + 'px)'; rankEl.innerHTML = Bots.placar(count, peq ? 5 : 9); }
    bank += (Utils.clamp(dt > 0 ? yawAcc / dt * .22 : 0, -.7, .7) - bank) * Math.min(1, 5 * dt);
    atualizarCamera(dt); trilha(dt, boost, hiper);
    cam.fov += ((hiper ? 100 : 70 + (speed - 24) * .22) - cam.fov) * Math.min(1, 3 * dt); cam.updateProjectionMatrix();
    // HUD
    if (hiper) { setT($('sp'), (speed / Config.warpVel).toFixed(1) + 'c'); setT($('un'), 'luz'); }
    else { setT($('sp'), Math.round(speed * 3.6 / 1.5)); setT($('un'), 'km/h'); }
    setT($('al'), Math.round(alt));
    const eT = $('tempo'); setT(eT, '⏱ ' + Math.max(0, timer).toFixed(0) + 's' + (combo > 1 ? '  ×' + combo : '')); eT.style.color = timer < 8 ? '#ff6a5a' : '#fff';
    let dtx = hiper ? 'hipervelocidade · X sai · freia sozinho perto de planetas' : (livre ? (boost ? 'carregando hipervelocidade…' : 'segure o foguete 1 s: hipervelocidade · T trava um alvo') : '');
    setT($('dest'), dtx || '');
    const al = Cosmos.fixoAtual() ? Cosmos.alvoAtual(pos, nose) : null;
    if (al) {
      tmp.copy(al.pos).project(cam); let mx = tmp.x, my = tmp.y; const atras = tmp.z > 1; if (atras) { mx = -mx; my = -my; }
      const vis = !atras && Math.abs(mx) < .92 && Math.abs(my) < .88;
      if (!vis) { const k2 = 1 / Math.max(Math.abs(mx) / .92, Math.abs(my) / .88, 1e-4); mx *= k2; my *= k2; }
      mira.style.display = 'block'; mira.textContent = (vis ? '◎ ' : '➤ ') + al.nome + ' · ' + (pos.distanceTo(al.pos) / 1000).toFixed(1) + 'k';
      mira.style.transform = 'translate(' + ((mx * .5 + .5) * innerWidth - 8) + 'px,' + ((-my * .5 + .5) * innerHeight - 8) + 'px)';
    } else mira.style.display = 'none';
    setT($('sys'), Cosmos.contagem() ? ' · ' + Cosmos.contagem() + ' sistemas' : '');
    const fop = parseFloat(elFlash.style.opacity || 0); if (fop > 0) elFlash.style.opacity = Math.max(0, fop - dt * 1.1);
    const rh = aneis[0] && !hiper ? aneis[0] : null;
    elZone.style.color = rh ? Aneis.CSS[rh.tier] : ''; elZone.style.opacity = rh ? 1 : '';
    arEl.style.color = rh ? Aneis.CSS[rh.tier] : '';
    let mt = ''; if (rh) { if (rh.pisca) mt = rh.aberto ? '✔ ABERTO' : '✖ FECHADO'; if (rh.rest !== null) mt += (mt ? ' · ' : '') + '⏳ ' + Math.max(0, rh.rest).toFixed(0) + 's'; if (Aneis.ventoF > .35) mt += (mt ? ' · ' : '') + '💨 vento'; }
    setT($('mec'), mt); $('mec').style.color = rh ? Aneis.CSS[rh.tier] : '';
    setT(elZone, ((aneis[0] && !hiper) ? Aneis.NOMES[aneis[0].tier] + ' · ' : '') + (hiper ? 'hipervelocidade' : sunHeat > .05 ? 'CALOR SOLAR · Sol' : calor > .45 ? 'REENTRADA · ' + P.nome : pousado ? P.nome + ' · solo'
      : rho > .02 ? P.nome + ' · atmosfera' : alt < P.R * 2.5 ? 'gravidade ' + P.nome : 'espaço'));
    arEl.style.display = aneis[0] ? '' : 'none'; // sem anéis (espaço aberto), sem seta
    if (aneis[0]) {
      setT($('dist'), Math.round(pos.distanceTo(aneis[0].p)));
      const v = aneis[0].p.clone().project(cam);
      let sx = v.x, sy = v.y; const atras = v.z > 1;
      if (atras) { sx = -sx; sy = -sy; }
      const visivel = !atras && Math.abs(sx) < .9 && Math.abs(sy) < .85;
      if (!visivel) { const s = 1 / Math.max(Math.abs(sx) / .9, Math.abs(sy) / .85, 1e-4); sx *= s; sy *= s; }
      const m = visivel ? 'o' : 'a'; if (m !== arMode) { arMode = m; arEl.textContent = visivel ? '○' : '›'; }
      arEl.style.transform = 'translate(' + ((sx * .5 + .5) * innerWidth) + 'px,' + ((-sy * .5 + .5) * innerHeight) + 'px) rotate(' + (visivel ? 0 : Math.atan2(sx * innerWidth, sy * innerHeight)) + 'rad)';
    }
  }
  let ultimoT = 0;
  function frame(t) {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (t - ultimoT) / 1000 || 0); ultimoT = t;
    update(started ? dt : 0, t);
    ema += (dt * 1000 - ema) * .05; // resolução adaptativa: segura o FPS em aparelhos fracos
    if (started && t - tAdj > 1500) {
      tAdj = t; let np = pr;
      if (ema > 23) { np = Math.max(.5, pr - .15); tUp = t + 8000; } else if (ema < 17.5 && pr < Cena.prMax && t > tUp) np = Math.min(Cena.prMax, pr + .1);
      if (Math.abs(np - pr) > 1e-3) { pr = np; ren.setPixelRatio(pr); ren.setSize(innerWidth, innerHeight); Espaco.nuvensQ(pr < .8 ? .5 : 1); }
    }
    Faiscas.atualizar(dt);
    ren.render(scene, cam);
  }
  requestAnimationFrame(frame);
  return { pos, vel, bonus };
})();
