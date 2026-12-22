'use strict';
/* Intro — tela de título DENTRO do jogo (logo e "toque para voar" desenhados na própria cena 3D, sem texto HTML) e a
   vinheta de decolagem. Na abertura o jogo "capricha": nave detalhada (Heroi), resolução alta, luzes de apoio, poeira
   luminosa e linhas de velocidade. Quando o jogo começa, a nave leve e a resolução normal voltam (o jogo roda leve).
   Toque de novo durante a vinheta para pular. */
const Intro = (() => {
  const { cam, scene } = Cena, coarse = Cena.coarse, DUR0 = 3.8, TW0 = 1.0, FRENTE0 = 90; // dur: duração (s) · tw: quando a nave começa a andar · frente: distância percorrida (u)
  let dur = DUR0, tw = TW0, frente = FRENTE0, modo = 'novo'; // modo 'retomar': volta de uma pausa — a nave NÃO anda (só a câmera), o jogo segue de onde parou
  const PR_ALTO = Math.min(window.devicePixelRatio || 1, matchMedia('(pointer:coarse)').matches ? 1.5 : 2, Cena.nivel === 'desempenho' ? 1 : 9); // resolução da abertura; o jogo a MANTÉM na saída (sem recriar o canvas = sem piscada) e a adaptativa baixa aos poucos se precisar
  let fase = 'titulo', tt = 0, aoFim = null, somOk = false, flashOk = false, prOk = false, poeiraOk = false, hudOk = false;
  const V = () => new THREE.Vector3(), tmp = V(), aim = V(), up = V(), pose0 = V(), off = V();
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
  const texCham2 = textura(1024, 96, (cx, w, h) => {
    cx.font = '500 44px ' + FONTE; cx.fillStyle = '#fff'; cx.shadowColor = '#2bbcff'; cx.shadowBlur = 16; cx.textBaseline = 'middle';
    letras(cx, coarse ? 'TOQUE PARA CONTINUAR' : 'CLIQUE PARA CONTINUAR', w / 2, h / 2 + 2, 10);
  });
  const mk = tex => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false })); s.renderOrder = 999; cam.add(s); return s; };
  const logo = mk(texLogo), cham = mk(texCham);
  document.body.classList.add('titulo'); // esconde o HUD até a decolagem terminar
  // ---- poeira luminosa no mundo (paralaxe de verdade quando a câmera gira e quando a nave dispara)
  const NP = 140, pp = new Float32Array(NP * 3);
  for (let i = 0; i < NP; i++) { const r = 6 + Math.random() * 40, a = Math.random() * 6.283, u = Math.random() * 2 - 1, s = Math.sqrt(1 - u * u); pp[i * 3] = Math.cos(a) * s * r; pp[i * 3 + 1] = u * r * .6 + 3; pp[i * 3 + 2] = Math.sin(a) * s * r; }
  const pc = document.createElement('canvas'); pc.width = pc.height = 32; const px = pc.getContext('2d'), pg = px.createRadialGradient(16, 16, 0, 16, 16, 16);
  pg.addColorStop(0, 'rgba(255,255,255,1)'); pg.addColorStop(.4, 'rgba(255,255,255,.4)'); pg.addColorStop(1, 'rgba(255,255,255,0)'); px.fillStyle = pg; px.fillRect(0, 0, 32, 32);
  const gP = new THREE.BufferGeometry(); gP.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const poeira = new THREE.Points(gP, new THREE.PointsMaterial({ size: .32, map: new THREE.CanvasTexture(pc), color: 0xffe0b0, transparent: true, opacity: .6, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  poeira.frustumCulled = false; scene.add(poeira);
  // ---- linhas de velocidade presas à câmera (aparecem na arrancada)
  const NL = 120, lx = new Float32Array(NL), ly = new Float32Array(NL), lz = new Float32Array(NL), ll = new Float32Array(NL), lp = new Float32Array(NL * 6);
  for (let i = 0; i < NL; i++) { const r = .7 + Math.random() * 6, a = Math.random() * 6.283; lx[i] = Math.cos(a) * r; ly[i] = Math.sin(a) * r; lz[i] = -(3 + Math.random() * 60); ll[i] = 2 + Math.random() * 9; }
  const gL = new THREE.BufferGeometry(); gL.setAttribute('position', new THREE.BufferAttribute(lp, 3));
  const linhas = new THREE.LineSegments(gL, new THREE.LineBasicMaterial({ color: 0xcfeaff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  linhas.frustumCulled = false; linhas.visible = false; cam.add(linhas);
  function moverLinhas(vel, dt, op) {
    linhas.visible = op > .01; if (!linhas.visible) return; linhas.material.opacity = op;
    const alongar = 1 + vel * .05;
    for (let i = 0; i < NL; i++) {
      lz[i] += vel * dt; if (lz[i] > -2) lz[i] -= 62;
      const k = i * 6; lp[k] = lx[i]; lp[k + 1] = ly[i]; lp[k + 2] = lz[i]; lp[k + 3] = lx[i]; lp[k + 4] = ly[i]; lp[k + 5] = lz[i] - ll[i] * alongar;
    }
    gL.attributes.position.needsUpdate = true;
  }
  function layout(op, t) {
    const d = 5, vh = 2 * d * Math.tan(cam.fov * Math.PI / 360), vw = vh * cam.aspect;
    const lh = Math.min(vh * .27, vw * .8 / 3.2), ch = Math.min(vh * .055, vw * .7 / 10.67);
    logo.scale.set(lh * 3.2, lh, 1); logo.position.set(0, vh * .17, -d); logo.material.opacity = op;
    cham.scale.set(ch * 10.67, ch, 1); cham.position.set(0, -vh * .31, -d); cham.material.opacity = op * (.55 + .45 * Math.sin(t * .004));
  }
  function iniciar(fim) {
    if (fase !== 'titulo') return false;
    fase = 'decola'; tt = 0; aoFim = fim; somOk = flashOk = hudOk = false; pose0.copy(cam.position);
    if (modo === 'retomar') { dur = 2.6; tw = .55; frente = 0; } else { dur = DUR0; tw = TW0; frente = FRENTE0; }
    return true;
  }
  // volta de uma pausa (aba em segundo plano): mostra a abertura onde a nave parou; tocar retoma o voo
  function pausar() {
    if (fase !== 'pronto') return false;
    fase = 'titulo'; modo = 'retomar'; cham.material.map = texCham2; poeira.visible = true; poeiraOk = false; prOk = false;
    logo.visible = cham.visible = true; document.body.classList.add('titulo'); return true;
  }
  function encerrar() {
    fase = 'pronto'; logo.visible = cham.visible = false; cam.up.set(0, 1, 0);
    poeira.visible = false; linhas.visible = false; // a nave NÃO é escondida aqui: o jogo a assume no mesmo quadro (sem piscada)
    document.body.classList.remove('titulo');
    const m = modo; modo = 'novo'; cham.material.map = texCham;
    if (aoFim) aoFim(frente, m);
  }
  // chamada todo quadro, DEPOIS da atualização do jogo: c = { pos, q, nose }
  function camera(dt, t, c) {
    if (fase === 'pronto') return;
    const eu = Terreno.eu, ts = t * .001; eu.visible = false; // a nave detalhada (Heroi) toma o lugar da leve
    if (!prOk) { prOk = true; try { Cena.ren.setPixelRatio(Cena.prFixa || PR_ALTO); Cena.ajustar(); } catch (_) {} } // resolução alta só na abertura
    if (!poeiraOk) { poeiraOk = true; poeira.position.copy(c.pos); }
    up.set(0, 1, 0).applyQuaternion(c.q);
    if (fase === 'titulo') {
      const fov = 48, a = .75 + t * .00009;
      if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
      const d = Math.max(14, 10.5 * 1.15 / (2 * Math.tan(fov * Math.PI / 360) * cam.aspect)); // enquadra a envergadura inteira, inclusive em tela vertical
      tmp.set(Math.sin(a) * d, d * .2 + Math.sin(t * .0003) * .8, Math.cos(a) * d).applyQuaternion(c.q).add(c.pos);
      cam.position.copy(tmp); cam.up.copy(up); cam.lookAt(aim.copy(c.pos).addScaledVector(up, d * .09));
      Heroi.atualizar(eu, .22 + .04 * Math.sin(ts * 3), ts, c.q);
      logo.visible = cham.visible = true; layout(1, t); return;
    }
    // ---- decolagem
    tt += dt;
    if (!hudOk && tt > dur * .4) { hudOk = true; const b = document.body; b.classList.remove('titulo'); b.classList.add('entrando'); setTimeout(() => b.classList.remove('entrando'), 1700); } // HUD surge suavemente durante a vinheta, não de uma vez no fim
    { const f = HudGL.camada('flash', document.getElementById('flash')); if (f && flashOk) { const o = parseFloat(f.style.opacity || 0); if (o > 0) f.style.opacity = Math.max(0, o - dt * 1.1); } }
    if (!somOk && tt > .3) { somOk = true; try { AudioFX.warpIn(); } catch (_) {} }
    const run = Math.min(1, Math.max(0, (tt - tw) / (dur - tw))), dist = frente * Math.pow(run, 2.2);
    if (!flashOk && tt > tw + .35) { flashOk = true; const f = HudGL.camada('flash', document.getElementById('flash')); if (f) f.style.opacity = .4; }
    eu.position.copy(c.pos).addScaledVector(c.nose, dist);
    const emp = .3 + 1.7 * smooth(0, 1.3, tt);
    Heroi.atualizar(eu, emp, ts, c.q);
    const s = smooth(0, dur, tt), w = smooth(0, tw, tt);
    const vFim = modo === 'retomar' ? (c.speed || 40) : 60, zFim = 13 + Math.min(vFim * .05, 8), fovFim = c.hiper ? 100 : Math.min(100, Math.max(62, 70 + (vFim - 24) * .22)); // onde a câmera normal do jogo vai estar
    off.set(0, 2.2 + 1.3 * s, 8.5 + (zFim - 8.5) * s).applyQuaternion(c.q).add(eu.position);
    cam.position.copy(pose0).lerp(off, w);
    const tre = Math.min(1, tt) * (1 - .85 * s) * .09; // tremor do motor
    cam.position.x += (Math.random() - .5) * tre; cam.position.y += (Math.random() - .5) * tre; cam.position.z += (Math.random() - .5) * tre;
    cam.up.copy(up); cam.lookAt(aim.copy(eu.position).addScaledVector(up, .5).addScaledVector(c.nose, 4 * s));
    cam.quaternion.slerp(c.q, s * s);
    const fov = 48 + (fovFim - 48) * s + 30 * Math.sin(Math.PI * run);
    if (Math.abs(cam.fov - fov) > .01) { cam.fov = fov; cam.updateProjectionMatrix(); }
    moverLinhas(20 + 160 * run * run, dt, .55 * smooth(tw, tw + .6, tt) * (1 - smooth(dur - .5, dur, tt)));
    const op = Math.max(0, 1 - tt / .45); logo.visible = cham.visible = op > .01; if (op > .01) layout(op, t);
    if (tt >= dur) encerrar();
  }
  addEventListener('pointerdown', () => { if (fase === 'decola' && tt > .6) tt = dur; }); // toque durante a vinheta: pula
  return { iniciar, pausar, camera, fase: () => fase, ativa: () => fase !== 'pronto' };
})();
