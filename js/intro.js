'use strict';
/* Intro — do menu principal (menu.js) ao jogo. Fases: 'titulo' (menu aberto; nada da nave aparece) → 'decola' (câmera dá a volta na nave
   enquanto o motor acorda) → 'pronto' (o jogo assume a câmera no mesmo quadro). Toque durante a volta: pula. */
const Intro = (() => {
  const { cam, coarse } = Cena, DUR = 3.2;
  const PR_ALTO = Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2, Cena.nivel === 'desempenho' ? 1 : 9); // resolução da abertura; a adaptativa baixa aos poucos se precisar
  let fase = 'titulo', tt = 0, aoFim = null, espera = false, somOk = false, prOk = false, hudOk = false;
  const V = () => new THREE.Vector3(), up = V(), off = V(), aim = V(), fim = V(), qF = new THREE.Quaternion();
  document.body.classList.add('titulo'); // esconde o HUD até a câmera assentar
  function iniciar(cb) { if (fase !== 'titulo') return false; fase = 'decola'; tt = 0; aoFim = cb; somOk = hudOk = false; return true; }
  // chamada todo quadro, DEPOIS da atualização do jogo: c = { pos, q, nose, speed, st }
  function camera(dt, t, c) {
    if (fase === 'pronto') return;
    const eu = Terreno.eu, ts = t * .001; eu.visible = false;
    if (!prOk) { prOk = true; try { Cena.ren.setPixelRatio(Cena.prFixa || PR_ALTO); Cena.ajustar(); } catch (_) {} }
    if (fase === 'titulo') { Heroi.atualizar(eu, .05, ts, c.q, false, 0, c.st); return; } // atrás do menu: só aquece os materiais
    if (espera) dt = 0; tt += dt; const k = Utils.suave(0, DUR, tt), emp = c.speed > 1 ? .4 : .06 + .5 * Utils.suave(.6, DUR, tt);
    if (!hudOk && tt > DUR * .55) { hudOk = true; const b = document.body; b.classList.remove('titulo'); b.classList.add('entrando'); setTimeout(() => b.classList.remove('entrando'), 1700); }
    if (!somOk && tt > .5) { somOk = true; try { AudioFX.warpIn(); } catch (_) {} }
    eu.position.copy(c.pos); Heroi.atualizar(eu, emp, ts, c.q, true, 0, c.st); // mesma luz do voo: a de estúdio clareava também a pista, e o chão escurecia de repente na decolagem
    up.set(0, 1, 0).applyQuaternion(c.q);
    const a = 2.5 * (1 - k), d = 9.5 + (13 + Math.min((c.speed || 0) * .05, 8) - 9.5) * k; // da frente, de lado, até atrás da nave
    off.set(Math.sin(a) * d, 1.3 + 2.2 * k, Math.cos(a) * d).applyQuaternion(c.q); cam.position.copy(c.pos).add(off);
    cam.up.copy(up); cam.lookAt(aim.copy(c.pos).addScaledVector(up, -.1 * (1 - k))); cam.quaternion.slerp(qF.copy(c.q), k * k * k); // termina exatamente na câmera do jogo
    const fov = 46 + ((Brilho.camera ? 60 : 70) + ((c.speed || 0) - 24) * .22 - 46) * k; if (Math.abs(cam.fov - fov) > .01) { cam.fov = fov; cam.updateProjectionMatrix(); }
    if (tt >= DUR) { fase = 'pronto'; cam.up.set(0, 1, 0); document.body.classList.remove('titulo'); if (aoFim) aoFim(); }
  }
  const pular = () => { if (fase === 'decola' && tt > .6) tt = DUR; }; addEventListener('pointerdown', pular); addEventListener('keydown', e => { if (!e.repeat && (e.code === 'Space' || e.code === 'Enter')) pular(); });
  return { iniciar, camera, pular, segurar(v) { espera = v; }, // segurar: parada no primeiro quadro enquanto a tela de carregamento está na frente
    fase: () => fase, ativa: () => fase !== 'pronto' };
})();
