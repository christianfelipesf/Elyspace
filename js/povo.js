'use strict';
/* ============================================================
   MÓDULO: Povo — quem vive por aí. Cada um decide sozinho o que fazer; ninguém machuca a nave.
   FORMAS: seis cascos — humanos (viatura, cargueiro, corredor) e de outros povos (disco, foice, agulha) — com luzes próprias que acendem à noite.
   CABEÇAS: civis (têm humor: a curiosa vem voar ao lado, a tímida desvia) · contrabandista (foge baixo, em ziguezague) · patrulha
   (persegue, prende e escolta; aparta brigas; se o piloto bate ou destrói um mundo, vem voar dos dois lados dele com as sirenes ligadas).
   BRIGA: duas naves de povos diferentes trocam tiros até uma fugir soltando fumaça. CORRIDA: quatro corredores passam pela nave; dá para entrar e vencer.
   Cada casco é um desenho por quadro e só existe a menos de 2 km da nave. Quem fica para trás reaparece longe, à frente.
   ============================================================ */
const Povo = (() => {
  const { scene, coarse } = Cena, V = () => new THREE.Vector3(), { clamp } = Utils, r = Math.random, rr = (a, b) => a + r() * (b - a);
  const NN = coarse ? 6 : 12, NT = coarse ? 10 : 24, NF = coarse ? 10 : 26, g = new THREE.Group(); g.visible = false; scene.add(g);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e1 = V(), a = V(), b = V(), c = V(), O = V(), eu = V(), u = V(), f = V(), l = V(), cen = V(), off = V(), cor = new THREE.Color();
  let T = null, S = null, corpo = null, t = 0, alerta = 0, calma = 0, avisou = false, n0 = 0;
  const NAVES = [], CORES = { policia: 0xffffff, fora: 0xb8372a, civil: [0xe0c36a, 0x8fb7c9, 0xc9886a, 0x9dbb8a, 0xd8d8d2, 0xa08cc0] };
  // peças: [geometria, cor, brilho próprio]
  const pc = (G, k, lz) => [G.index ? G.toNonIndexed() : G, k, lz ? 2.6 : 1], cx = (w, h, d, x, y, z, k, lz) => pc(new THREE.BoxGeometry(w, h, d).translate(x, y, z), k, lz), cone = (R, h, n, x, y, z, k, tras, lz) => pc(new THREE.ConeGeometry(R, h, n).rotateX(tras ? Math.PI / 2 : -Math.PI / 2).translate(x, y, z), k, lz), bola = (sx, sy, sz, x, y, z, k, lz) => pc(new THREE.SphereGeometry(1, 12, 8).scale(sx, sy, sz).translate(x, y, z), k, lz);
  const dois = fn => [fn(1), fn(-1)], roda = (n, fn) => Array.from({ length: n }, (_, i) => fn(i / n * Math.PI * 2)), W = 0xffffff, ESC = 0x2a323c, VID = 0x142430;
  const FORMAS = {
    viatura: () => [cone(1.1, 4.5, 6, 0, 0, -4.4, W), cx(2.1, 1.3, 5, 0, 0, .3, W), cx(1.3, .7, 1.8, 0, .85, -1.2, VID), cx(2.2, .35, 5.1, 0, 0, .3, 0x2456c8), ...dois(i => cx(3.4, .25, 2.4, i * 2.6, -.1, 1.2, W)), ...dois(i => cx(.4, 1.1, 3.8, i * 4.3, 0, .8, ESC)), cx(1.5, .8, .3, 0, 0, 2.95, 0x7fc4ff, 1)],
    cargueiro: () => [cx(2.6, 2.4, 3.2, 0, .4, -6.4, W), cx(2.2, .7, .3, 0, 1, -8.05, 0xffe2a8, 1), cx(1, 1, 11, 0, .4, 0, ESC), ...[-3, 0, 3].flatMap((z, i) => dois(l => cx(2, 2, 2.6, l * 1.6, .4, z, [0xc46a3a, 0x4f7f9c, 0xb8a04c][i]))), cx(5.4, 2.8, 2, 0, .4, 5.8, W), ...dois(i => cx(1.4, 1.4, .3, i * 1.5, .4, 6.95, 0xffb066, 1))],
    corredor: () => [cone(.75, 7, 5, 0, 0, -2.6, W), cx(.9, .5, 3, 0, .1, 2, W), cx(.6, .4, 1.4, 0, .5, .2, VID), ...dois(i => cone(.62, 5.4, 6, i * 2.3, -.1, 1.2, W)), ...dois(i => cx(1.7, .16, .9, i * 1.3, 0, 2.2, ESC)), ...dois(i => cx(.7, .7, .3, i * 2.3, -.1, 4, 0x66f0ff, 1)), ...dois(i => cx(.14, .1, 3.6, i * .72, .28, 1, 0xff4fa0, 1))],
    disco: () => [bola(4.6, .85, 4.6, 0, 0, 0, W), bola(1.7, 1.4, 1.7, 0, .7, 0, 0x7ef0c8, 1), pc(new THREE.TorusGeometry(4.5, .28, 5, 22).rotateX(Math.PI / 2), ESC), ...roda(9, a => bola(.3, .2, .3, Math.cos(a) * 3.5, -.6, Math.sin(a) * 3.5, 0xb6ff5a, 1)), bola(1.2, .5, 1.2, 0, -.75, 0, 0x7ef0c8, 1)],
    foice: () => [pc(new THREE.TorusGeometry(4.2, .85, 5, 16, Math.PI).rotateX(-Math.PI / 2).scale(1, .6, 1.5).translate(0, 0, 2), W), bola(1.2, .8, 2.4, 0, .1, -3.6, ESC), bola(.5, .35, .8, 0, .65, -4.6, 0xd06bff, 1), ...dois(i => cone(.5, 3, 5, i * 4.2, 0, 3.2, 0xd06bff, 1, 1))],
    agulha: () => [pc(new THREE.OctahedronGeometry(1, 0).scale(1, 1, 7), W), ...roda(3, a => pc(new THREE.OctahedronGeometry(1, 0).scale(.4, .4, 2.6).translate(Math.cos(a) * 2.3, Math.sin(a) * 2.3, 2), 0xff8a3c, 1)), pc(new THREE.TorusGeometry(2.3, .16, 5, 18).translate(0, 0, 2), ESC)],
  };
  const NOMES = Object.keys(FORMAS), ESCALA = { viatura: 1.5, cargueiro: 3.6, corredor: 1.5, disco: 2.6, foice: 2.1, agulha: 2.2 }, POVO = ['cargueiro', 'disco', 'foice', 'corredor', 'agulha'];
  function casco(l) {
    const n = l.reduce((s, [G]) => s + G.attributes.position.count, 0), P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3); let o = 0;
    for (const [G, k, br] of l) { P.set(G.attributes.position.array, o); N.set(G.attributes.normal.array, o); cor.set(k).multiplyScalar(br); for (let i = 0; i < G.attributes.position.count; i++) cor.toArray(C, o + i * 3); o += G.attributes.position.count * 3; }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N, 3)); G.setAttribute('color', new THREE.BufferAttribute(C, 3)); return G;
  }
  function montar() {
    // cor acima de 1 é luz própria
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x1a1e24, fog: false }); mat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=max(vColor.rgb-.95,0.)*.9;'); };
    const M = {}; for (const k of NOMES) { const m = M[k] = new THREE.InstancedMesh(casco(FORMAS[k]()), mat, NN); m.frustumCulled = false; m.count = 0; g.add(m); m.setColorAt(0, cor.set(W)); }
    for (let i = 0; i < NN; i++) { const papel = i < 2 ? 'policia' : i === 2 ? 'fora' : 'civil'; NAVES.push({ papel, forma: papel === 'policia' ? 'viatura' : papel === 'fora' ? 'corredor' : POVO[i % 5], cor: new THREE.Color(papel === 'civil' ? CORES.civil[i % 6] : CORES[papel]), p: V(), v: V(), rumo: V(), est: 'passeio', t: rr(3, 12), humor: r(), h: 100, vel: rr(60, 110), ph: r() * 9, on: false, dano: 0, espera: papel === 'civil' ? 0 : rr(15, 40), lado: i & 1 ? 1 : -1 }); }
    const tiro = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.5, 0), new THREE.MeshBasicMaterial({ fog: false }), NT); tiro.frustumCulled = false; g.add(tiro); for (let i = 0; i < NT; i++) tiro.setColorAt(i, cor.set(W));
    const fumo = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: 0x4a4744, emissive: 0x141210, transparent: true, opacity: .6, depthWrite: false, fog: false }), NF); fumo.frustumCulled = false; g.add(fumo);
    // sirenes: dois pontos de luz por viatura
    const cv = document.createElement('canvas'); cv.width = cv.height = 32; const x = cv.getContext('2d'), gr = x.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, '#fff'); gr.addColorStop(.3, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32); const tx = new THREE.CanvasTexture(cv);
    const luz = [0xff2a2a, 0x2a6bff, 0xff2a2a, 0x2a6bff].map(k => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, color: k, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); s.visible = false; g.add(s); return s; });
    T = { M, luz, tiro, fumo, tiros: Array.from({ length: NT }, () => ({ v: 0, p: V(), d: V() })), fumos: Array.from({ length: NF }, () => ({ v: 0, p: V() })), it: 0, jf: 0 };
    if (Cena.ultra) g.traverse(o => o.layers.set(1));
  }
  const lugar = (z, x, y, o) => o.copy(eu).addScaledVector(f, z).addScaledVector(l, x).addScaledVector(u, y);
  const cima = (p, o) => o.copy(p).sub(cen).normalize(), chao = p => { cima(p, e1); return p.distanceTo(cen) - S.superf(corpo, e1); };
  function virar(d, up, rolo) { m4.lookAt(O, d, up); q.setFromRotationMatrix(m4); if (rolo) { m4.makeRotationZ(rolo); q.multiply(qr.setFromRotationMatrix(m4)); } }
  const qr = new THREE.Quaternion();
  function trocar(P) { corpo = P; off.copy(S.pos).sub(P.mesh.position); for (const n of NAVES) n.on = false; briga = corrida = null; for (const k of [...T.tiros, ...T.fumos]) k.v = 0; }
  function nascer(n) { n.on = true; if (n.antes) { n.forma = n.antes; n.antes = ''; } lugar(rr(450, 1300), rr(-460, 460), 0, n.p); cima(n.p, a); n.h = chao(n.p); n.p.addScaledVector(a, rr(70, 260) - n.h); n.rumo.set(r() - .5, r() - .5, r() - .5).normalize(); n.v.copy(n.rumo).multiplyScalar(n.vel); n.est = 'passeio'; n.t = rr(2, 9); n.humor = r(); n.pego = 0; n.dano = 0; }

  // ---------- a cabeça de cada nave: escolhe a direção (a) e a velocidade
  function pensar(n, dt, i) {
    const d = n.p.distanceTo(eu), fora = NAVES[2], seg = S.solo ? 0 : S.speed; let v = n.vel, gira = 1.1; n.t -= dt; a.copy(n.rumo);
    if (n.est === 'briga' && briga) { const o = briga.a === n ? briga.b : briga.a; b.copy(o.p).sub(n.p); const k = b.length(); a.copy(b).normalize(); const mira = a.dot(e1.copy(n.v).normalize()); // um tenta ficar atrás do outro; perto demais, abre e volta
        if (k < 70) n.abre = 2.2; if ((n.abre -= dt) > 0) a.multiplyScalar(-.4).addScaledVector(l, Math.sin(t * 1.1 + n.ph) * 1.4).addScaledVector(u, Math.sin(t * .8 + n.ph) * .7).normalize();
        else if (mira > .75 && k < 420 && (n.gat = (n.gat || 0) - dt) < 0) { n.gat = r() < .75 ? .14 : rr(.8, 1.8); atirar(n, o); }
        lugar(210, 60, 60, b); const z = b.distanceTo(n.p); if (z > 130) a.lerp(b.sub(n.p).normalize(), clamp(z / 420, .3, .85)).normalize(); return [clamp(60 + k * .25, 65, 120) + clamp(z - 100, 0, 200) * .6 + seg * .4, 2.2]; }
    if (n.est === 'corrida' && corrida) { const j = corrida.l.indexOf(n); const z = 45 + Math.sin(t * .33 + n.ph) * 85, x = (j - 1.5) * 22 + Math.sin(t * .7 + j * 2.1) * 12; lugar(z, x < 0 ? x - 14 : x + 14, 10 + Math.sin(t * .9 + j) * 9, b); a.copy(b).sub(n.p); const k = a.dot(f); a.addScaledVector(f, 90 - k).normalize(); /* a corrida passa por onde a nave está: cada um tem a sua raia e a sua hora de atacar */ return [clamp(Math.max(seg, 60) + k * .7, 50, 230), 2.6]; }
    if (n.dano) { cima(n.p, b); a.copy(n.p).sub(eu).normalize().addScaledVector(b, .3).normalize(); return [120, 1]; }
    const aoLado = (x, z) => { lugar(z, x, 7 + Math.sin(t + n.ph) * 2, b); a.copy(b).sub(n.p); const k = a.length(); a.multiplyScalar(1 / (k || 1)); v = clamp(seg + (k - 6) * .6, 26, seg + 190); if (k < 60) a.lerp(f, 1 - k / 70).normalize(); gira = 2.4; };
    if (n.papel === 'policia') {
      if (alerta > 0) { n.est = 'escolta'; aoLado(n.lado * 34, S.solo ? 10 : 14); }
      else if (briga && briga.t > 20) { n.est = 'perseguir'; const o = n.lado > 0 ? briga.a : briga.b; a.copy(o.p).sub(n.p); const k = a.length(); a.normalize(); v = clamp(90 + k * .15, 90, 180); gira = 2; if (k < 110) apartar(); }
      else if (fora.on && !fora.pego && fora.p.distanceTo(n.p) < 2200) { n.est = 'perseguir'; a.copy(fora.p).sub(n.p); const k = a.length(); a.normalize(); v = clamp(100 + k * .15, 100, 175); gira = 2; if (k < 45) { fora.cerco = (fora.cerco || 0) + dt; if (fora.cerco > 2.5) { fora.pego = 1; fora.t = 9; } } }
      else if (fora.on && fora.pego) { n.est = 'prender'; a.copy(fora.p).addScaledVector(l, n.lado * 16).sub(n.p); const k = a.length(); a.normalize(); v = clamp(40 + k, 40, 150); gira = 2; }
      else n.est = 'passeio';
    } else if (n.papel === 'fora') {
      const p = NAVES[0].on ? NAVES[0] : NAVES[1]; b.copy(n.p).sub(p.p); const k = b.length();
      if (n.pego) { v = 45; cima(n.p, b); a.lerp(b, .5).normalize(); if (n.t < 0) { for (const x of NAVES.slice(0, 3)) { x.on = false; x.espera = rr(45, 90); x.pego = x.cerco = 0; } } }
      else if (p.on && k < 1300) { n.est = 'fugir'; a.copy(b).normalize().addScaledVector(l, Math.sin(t * 1.7 + n.ph) * .9).normalize(); n.rumo.copy(a); v = 122; gira = 2.2; }
    } else if (n.est === 'curiosa') { aoLado(n.lado * (22 + i * 4), 4); if (n.t < 0 || S.speed > 170) { n.est = 'passeio'; n.t = rr(15, 40); n.humor = .3; n.rumo.copy(f).addScaledVector(l, n.lado * 1.4).normalize(); } }
    else { if (d < 160 && n.humor < .3 && !S.solo) { b.copy(n.p).sub(eu).normalize(); a.lerp(b, .7).normalize(); v *= 1.4; gira = 1.8; }
      if (n.t < 0) { n.t = rr(8, 20); if (n.humor > .55 && d < 700 && alerta <= 0) { n.est = 'curiosa'; n.t = rr(9, 16); } else { n.rumo.set(r() - .5, r() - .5, r() - .5).normalize(); n.vel = rr(55, 115); } } }
    return [v, gira];
  }
  function mover(n, dt, i, v, gira, hMin, hMax) { // vira aos poucos, segue a curva do mundo e não bate no chão nem na nave
    cima(n.p, c); if ((n0 + i) % 9 === 0) n.h = chao(n.p); const livre = n.est === 'curiosa' || n.est === 'escolta' || n.est === 'corrida'; if (n.pego === 1 || !livre) a.addScaledVector(c, -a.dot(c) * (n.pego ? 0 : 1)); if (n.h < hMin) a.addScaledVector(c, (hMin - n.h) / hMin * 1.6); else if (n.h > hMax && !n.pego && !livre) a.addScaledVector(c, -.35);
    b.copy(n.p).sub(eu); const d = b.length(); if (d < 14) a.addScaledVector(b, 1.5 / (d || 1)); a.normalize(); e1.copy(n.v).normalize(); const antes = e1.dot(l0.crossVectors(a, c)); e1.lerp(a, Math.min(1, gira * dt)).normalize(); const vv = n.v.length(); n.v.copy(e1).multiplyScalar(vv + (v - vv) * Math.min(1, 1.2 * dt)); n.p.addScaledVector(n.v, dt); n.rolo = (n.rolo || 0) + (clamp(-antes * 1.3, -.9, .9) - (n.rolo || 0)) * Math.min(1, 3 * dt); return d;
  }
  const l0 = V();
  // ---------- briga e corrida ----------
  let briga = null, corrida = null, pausa = 14; const es = V();
  const livres = () => NAVES.filter(n => n.on && n.papel === 'civil' && n.est === 'passeio' && !n.dano);
  function atirar(n, o) { const k = T.tiros[T.it++ % NT]; k.v = 1.6; k.p.copy(n.p); k.d.copy(o.p).addScaledVector(o.v, n.p.distanceTo(o.p) / 520).sub(n.p).normalize(); k.d.x += rr(-.025, .025); k.d.y += rr(-.025, .025); k.de = n; k.em = o; T.tiro.setColorAt((T.it - 1) % NT, cor.set(n.forma === 'cargueiro' || n.forma === 'corredor' ? 0xff5a2a : 0x5cff9a)); T.tiro.instanceColor.needsUpdate = true; const d = n.p.distanceTo(eu); if (d < 420 && AudioFX.laser) AudioFX.laser(1 - d / 420); }
  function soltar(p) { const k = T.fumos[T.jf++ % NF]; k.v = 2.4; k.p.copy(p); }
  function apartar() { if (!briga) return; for (const n of [briga.a, briga.b]) { n.est = 'passeio'; n.t = 12; n.rumo.set(r() - .5, r() - .5, r() - .5).normalize(); } briga = null; pausa = rr(25, 50); }
  function comecarBriga() { const l = livres().sort((x, y) => x.p.distanceTo(eu) - y.p.distanceTo(eu)), x = l[0], y = l.find(n => n.forma !== (x && x.forma)); if (!y) return false; briga = { a: x, b: y, t: 0, golpes: 0 }; x.est = y.est = 'briga'; x.abre = y.abre = 0; return true; }
  function comecarCorrida() { const l = livres(); if (l.length < 3) return false; l.length = Math.min(4, l.length); corrida = { l, t: 0, dentro: 0 }; l.forEach((n, j) => { n.est = 'corrida'; if (n.forma === 'cargueiro') { n.antes = n.forma; n.forma = 'corredor'; } lugar(-260 - j * 16, 40 + j * 16, 0, n.p); cima(n.p, a); n.h = chao(n.p); n.p.addScaledVector(a, 90 - n.h); n.h = 90; n.v.copy(f).multiplyScalar(110); }); return true; }
  function fimCorrida(ganhou) { for (const n of corrida.l) { n.est = 'passeio'; n.t = rr(6, 14); n.rumo.copy(n.v).normalize(); } if (ganhou) { Boosts.mostrar('VOCÊ VENCEU A CORRIDA'); AudioFX.encaixe && AudioFX.encaixe(); } else if (corrida.dentro > 6) Boosts.mostrar('fim da corrida'); corrida = null; pausa = rr(30, 60); }
  function encontros(dt) {
    if (!briga && !corrida && (pausa -= dt) < 0 && alerta <= 0) { if (!(r() < .5 && !S.solo ? comecarCorrida() || comecarBriga() : comecarBriga())) pausa = 6; }
    if (briga) { briga.t += dt; if (!briga.a.on || !briga.b.on || briga.t > 45) apartar(); }
    if (corrida) { const L = corrida.l; corrida.t += dt; let lider = -1e9, perto = 1e9; for (const n of L) if (n.on) { lider = Math.max(lider, b.copy(n.p).sub(eu).dot(f)); perto = Math.min(perto, n.p.distanceTo(eu)); }
      if (perto < 160 && !S.solo && S.speed > 60) { if (!corrida.dentro) Boosts.mostrar('CORRIDA · termine na frente'); corrida.dentro += dt; } if (corrida.t > 38 || perto > 1700) fimCorrida(corrida.dentro > 6 && lider < 0 && lider > -900); }
    for (let i = 0; i < NT; i++) { const k = T.tiros[i]; if ((k.v -= dt) > 0) { k.p.addScaledVector(k.d, 520 * dt); if (k.p.distanceTo(k.em.p) < 17 && briga) { k.v = 0; soltar(k.em.p); if (++briga.golpes > 11) { const x = k.em; apartar(); x.dano = 1; x.t = 30; } } virar(k.d, u, 0); T.tiro.setMatrixAt(i, m4.compose(k.p, q, es.set(1.1, 1.1, 30))); } else T.tiro.setMatrixAt(i, m4.makeScale(0, 0, 0)); } T.tiro.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < NF; i++) { const k = T.fumos[i]; if ((k.v -= dt) > 0) { const e = 2.4 - k.v; T.fumo.setMatrixAt(i, m4.compose(k.p, q.identity(), es.setScalar((1 + e * 2.6) * Math.min(1, k.v)))); } else T.fumo.setMatrixAt(i, m4.makeScale(0, 0, 0)); } T.fumo.instanceMatrix.needsUpdate = true;
  }
  function naves(dt, calar) {
    for (const k of NOMES) T.M[k].count = 0;
    for (let i = 0; i < NN; i++) { const n = NAVES[i];
      if (!n.on) { n.espera -= dt; if (alerta > 0 && n.papel === 'policia') { nascer(n); lugar(-260, n.lado * 120, 60, n.p); n.v.copy(f).multiplyScalar(S.speed + 60); } else if (n.espera <= 0 && !calar && (n.papel !== 'policia' || NAVES[2].on || briga && briga.t > 20)) { nascer(n); if (n.papel === 'policia') n.p.copy((NAVES[2].on ? NAVES[2] : briga.a).p).addScaledVector(l, n.lado * 90).addScaledVector(f, 320); } }
      if (!n.on) continue;
      const [v, gi] = pensar(n, dt, i), d = mover(n, dt, i, v, gi, n.papel === 'fora' ? 28 : 45, n.papel === 'fora' ? 120 : 420); if (d > 2000) { n.on = false; n.espera = n.papel === 'civil' ? rr(1, 8) : n.papel === 'fora' ? rr(20, 60) : 0; }
      const ac = n.est === 'curiosa' && n.t > 5 && n.t < 7 ? Math.sin(t * 9) * .45 : 0; virar(e1.copy(n.v).normalize(), cima(n.p, c), (n.rolo || 0) + ac); { const m = T.M[n.forma]; m.setColorAt(m.count, n.cor); m.setMatrixAt(m.count++, m4.compose(n.p, q, es.setScalar(ESCALA[n.forma]))); if (n.dano && (n0 + i) % 5 === 0) soltar(n.p); } // a curiosa cumprimenta balançando as asas
      if (i < 2) { const liga = n.est !== 'passeio', k = Math.sin(t * 14 + i * 2) > 0; for (let j = 0; j < 2; j++) { const s = T.luz[i * 2 + j]; s.visible = liga; if (liga) { s.position.set(j ? 1.1 : -1.1, 1.7, 0).applyQuaternion(q).add(n.p); s.scale.setScalar(k === !!j ? 9 : 1.6); } } } }
    for (const k of NOMES) { const m = T.M[k]; m.visible = m.count > 0; if (m.count) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } } for (let i = 0; i < 2; i++) if (!NAVES[i].on) T.luz[i * 2].visible = T.luz[i * 2 + 1].visible = false;
  }
  function quadro(s, dt) { // s: o mesmo estado das missões
    S = s; const P = s.P, on = s.started && !s.uni && !s.cena && !s.hiper && P && P.nome && !P.sol && P.ativo !== false && !P.morre && s.alt < Math.min(1600, P.R * .9) && !s.mar;
    if (!on) { if (g.visible) { g.visible = false; corpo = null; alerta = 0; } return; } if (!(dt > 0)) return;
    if (!T) montar(); if (P !== corpo) trocar(P); g.visible = true; t += dt; n0++; g.position.copy(P.mesh.position).add(off); eu.copy(s.pos).sub(g.position); if (eu.lengthSq() > 4e7) { trocar(P); eu.set(0, 0, 0); g.position.copy(s.pos); }
    cen.copy(P.mesh.position).sub(g.position); u.copy(s.radial); a.copy(s.nose).addScaledVector(u, -s.nose.dot(u)); if (a.lengthSq() < .01) a.copy(f); f.copy(a).normalize(); l.crossVectors(f, u).normalize();
    if (alerta > 0) { if (!avisou && NAVES[0].on && NAVES[0].p.distanceTo(eu) < 90) { avisou = true; Boosts.mostrar('PATRULHA · voe com calma'); AudioFX.sirene && AudioFX.sirene(); } calma = s.speed < 65 ? calma + dt : 0; alerta -= dt; if (calma > 4 || alerta <= 0) { if (avisou) Boosts.mostrar('patrulha · pode seguir'); alerta = 0; for (const n of NAVES.slice(0, 2)) { n.est = 'passeio'; n.rumo.copy(f).addScaledVector(l, n.lado * 2).normalize(); n.t = 20; } } }
    const guerra = Cenas.tipo === 'guerra'; if (guerra) { for (const s of T.luz) s.visible = false; for (const k of NOMES) T.M[k].visible = false; T.tiro.visible = T.fumo.visible = false; } else { T.tiro.visible = T.fumo.visible = true; encontros(dt); naves(dt, false); }
  }
  return { quadro, brigar: () => !briga && comecarBriga(), correr: () => !corrida && !briga && comecarCorrida(), apartar, get briga() { return briga; }, get corrida() { return corrida; }, NAVES, get T() { return T; }, alertar(s = 26) { if (alerta > 0) return; alerta = s; calma = 0; avisou = false; }, get alerta() { return alerta; } };
})();
