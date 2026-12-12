'use strict';
/* Intro — tela de título DENTRO do jogo (logo e "toque para voar" desenhados na própria cena 3D, sem texto HTML) e a
   vinheta de decolagem: a câmera gira em volta da nave parada; ao tocar, o motor acende, a nave dispara e a câmera
   vai se acomodando atrás dela até virar a câmera normal do jogo. Toque de novo durante a vinheta para pular. */
const Intro = (() => {
  const { cam } = Cena, coarse = Cena.coarse, DUR = 3.6, TW = .9, FRENTE = 90; // DUR: duração (s) · TW: quando a nave começa a andar · FRENTE: distância percorrida (u)
  let fase = 'titulo', tt = 0, aoFim = null, somOk = false, flashOk = false;
  const V = () => new THREE.Vector3(), tmp = V(), aim = V(), up = V(), pose0 = V(), off = V(), look = V();
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // ---- logo e chamada desenhados em canvas (espaçamento de letras manual: funciona em qualquer navegador)
  function letras(cx, txt, x, y, esp) {
    let w = -esp; for (const ch of txt) w += cx.measureText(ch).width + esp;
    let px = x - w / 2; cx.textAlign = 'left';
    for (const ch of txt) { cx.fillText(ch, px, y); px += cx.measureText(ch).width + esp; }
  }
  function textura(w, h, fn) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; return t;
  }
  const FONTE = '"Segoe UI", system-ui, -apple-system, sans-serif';
  const texLogo = textura(1024, 320, (cx, w, h) => {
    cx.textBaseline = 'alphabetic';
    cx.font = '600 150px ' + FONTE; cx.shadowColor = '#2bbcff'; cx.shadowBlur = 46; cx.fillStyle = '#7fdcff'; letras(cx, 'ELYTRA', w / 2, 170, 34);
    const g = cx.createLinearGradient(0, 60, 0, 180); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#8fe4ff');
    cx.shadowBlur = 14; cx.fillStyle = g; letras(cx, 'ELYTRA', w / 2, 170, 34);
    cx.shadowBlur = 0; cx.font = '300 44px ' + FONTE; cx.fillStyle = 'rgba(255,255,255,.78)'; letras(cx, 'INFINITO', w / 2, 262, 30);
  });
  const texCham = textura(1024, 96, (cx, w, h) => {
    cx.font = '500 44px ' + FONTE; cx.fillStyle = '#fff'; cx.shadowColor = '#2bbcff'; cx.shadowBlur = 16; cx.textBaseline = 'middle';
    letras(cx, coarse ? 'TOQUE PARA VOAR' : 'CLIQUE PARA VOAR', w / 2, h / 2 + 2, 10);
  });
  const mk = tex => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false })); s.renderOrder = 999; cam.add(s); return s; };
  const logo = mk(texLogo), cham = mk(texCham);
  document.body.classList.add('titulo'); // esconde o HUD até a decolagem terminar
  function layout(op, t) {
    const d = 5, vh = 2 * d * Math.tan(cam.fov * Math.PI / 360), vw = vh * cam.aspect;
    const lh = Math.min(vh * .27, vw * .8 / 3.2), ch = Math.min(vh * .055, vw * .7 / 10.67);
    logo.scale.set(lh * 3.2, lh, 1); logo.position.set(0, vh * .17, -d); logo.material.opacity = op;
    cham.scale.set(ch * 10.67, ch, 1); cham.position.set(0, -vh * .31, -d); cham.material.opacity = op * (.55 + .45 * Math.sin(t * .004));
  }
  function iniciar(fim) {
    if (fase !== 'titulo') return false;
    fase = 'decola'; tt = 0; aoFim = fim; somOk = flashOk = false; pose0.copy(cam.position); return true;
  }
  function encerrar(c) {
    fase = 'pronto'; logo.visible = cham.visible = false; cam.up.set(0, 1, 0);
    document.body.classList.remove('titulo');
    if (aoFim) aoFim(FRENTE);
  }
  // chamada todo quadro, DEPOIS da atualização do jogo: c = { pos, q, nose }
  function camera(dt, t, c) {
    if (fase === 'pronto') return;
    const eu = Terreno.eu; eu.visible = true;
    up.set(0, 1, 0).applyQuaternion(c.q);
    if (fase === 'titulo') {
      const a = .7 + t * .00011;
      tmp.set(Math.sin(a) * 17, 4.2 + Math.sin(t * .0003) * 1.2, Math.cos(a) * 17).applyQuaternion(c.q).add(c.pos);
      cam.position.copy(tmp); cam.up.copy(up); cam.lookAt(aim.copy(c.pos).addScaledVector(up, .6));
      if (cam.fov !== 62) { cam.fov = 62; cam.updateProjectionMatrix(); }
      Terreno.atualizar(t * .001, { boost: false, hiper: false, carga: 0, calor: 0, frac: .25 });
      logo.visible = cham.visible = true; layout(1, t); return;
    }
    // ---- decolagem
    tt += dt;
    if (!somOk && tt > .3) { somOk = true; try { AudioFX.warpIn(); } catch (_) {} }
    const x = smooth(0, 1, (tt - TW) / (DUR - TW)), dist = tt > TW ? FRENTE * Math.pow(Math.min(1, (tt - TW) / (DUR - TW)), 2.2) : 0;
    if (!flashOk && tt > TW + .35) { flashOk = true; const f = document.getElementById('flash'); if (f) f.style.opacity = .4; }
    eu.position.copy(c.pos).addScaledVector(c.nose, dist);
    Terreno.atualizar(t * .001, { boost: true, hiper: false, carga: 0, calor: 0, frac: Math.min(1, tt / 1.1) });
    const s = smooth(0, DUR, tt), w = smooth(0, TW, tt);
    off.set(0, 2 + 1.5 * s, 6.5 + 8.5 * s).applyQuaternion(c.q).add(eu.position);
    cam.position.copy(pose0).lerp(off, w);
    const tre = Math.min(1, tt / 1) * (1 - .85 * s) * .09; // tremor do motor
    cam.position.x += (Math.random() - .5) * tre; cam.position.y += (Math.random() - .5) * tre; cam.position.z += (Math.random() - .5) * tre;
    cam.up.copy(up); cam.lookAt(aim.copy(eu.position).addScaledVector(up, .5).addScaledVector(c.nose, 4 * s));
    cam.quaternion.slerp(c.q, s * s);
    const fov = 62 + 11 * s + 30 * Math.sin(Math.PI * Math.min(1, Math.max(0, (tt - TW) / (DUR - TW))));
    if (Math.abs(cam.fov - fov) > .01) { cam.fov = fov; cam.updateProjectionMatrix(); }
    const op = Math.max(0, 1 - tt / .45); logo.visible = cham.visible = op > .01; if (op > .01) layout(op, t);
    if (tt >= DUR) encerrar(c);
  }
  addEventListener('pointerdown', () => { if (fase === 'decola' && tt > .6) tt = DUR; }); // toque durante a vinheta: pula
  return { iniciar, camera, fase: () => fase, ativa: () => fase !== 'pronto' };
})();
