'use strict';
/* ============================================================
   MÓDULO: Casco — sujeira da nave e conserto na doca da ABSOCORP.
   SUJEIRA: voar baixo no ar junta poeira da cor do mundo, e a reentrada deixa fuligem; rajada, redemoinho e tornado de poeira sujam rápido. Quanto mais sujo, mais rápido suja.
   Chuva e mergulho tiram só uma parte (nunca abaixo de 70% do pior ponto); limpeza completa, na doca e nas bases. É só visual: não muda o voo.
   CONSERTO: cinco torres da doca passam lasers no casco, com faíscas no ponto de solda, até a nave ficar limpa; depois seguem mais devagar.
   NAS BASES: a nave para, um abrigo sobe do piso ali perto e abre a porta; as quatro navinhas operárias que moram nele saem das vagas, soltam os mesmos lasers no casco,
   trocando de lugar enquanto trabalham, e voltam cada uma para a sua vaga. A porta fecha e o abrigo desce.
   ============================================================ */
const Casco = (() => {
  const V = () => new THREE.Vector3(), { clamp } = Utils, e = { s: 0, pico: 0, avisou: false }, cor = new THREE.Color(0x5a4836), alvoC = new THREE.Color(), TERRA = new THREE.Color(0x5a4836), CINZA = new THREE.Color(0x6e6a66);
  const TIPO = { deserto: 1.7, rocha: 1.4, lava: 1.8, gelo: .5, gas: .5, oceano: .5 };
  const por = () => { e.pico = Math.max(e.pico, e.s); Heroi.sujar(e.s, cor); };
  function sujar(dt, st) {
    if (!(dt > 0)) return; const s0 = e.s, P = st.P;
    if (st.mar || st.chuva > .15) { const f = e.pico * .7; if (e.s > f) e.s = Math.max(f, e.s - dt * (st.mar ? .02 : .009 * st.chuva)); }
    else if (P && !P.vazio && !P.sol && !st.hiper) {
      const ar = P.rho0 > 0, baixo = Math.exp(-Math.max(0, st.alt) / (ar ? 700 : 50)); let r = (ar ? .15 : 0) * Math.min(1, st.rho * 2) + 1.4 * baixo;
      r *= clamp(st.speed / 90, .1, 1.7) * (TIPO[P.tipo] || 1) / 850; if (r > 1e-6) { if (P.nome === 'Terra') alvoC.copy(TERRA); else if (ar && P.refl) alvoC.copy(P.refl).lerp(TERRA, .35).multiplyScalar(.8); else alvoC.copy(CINZA); cor.lerp(alvoC, Math.min(1, dt * .02)); }
      if (st.po > .02) { r += st.po * .0045; alvoC.setRGB(st.poC[0], st.poC[1], st.poC[2]).multiplyScalar(.72); cor.lerp(alvoC, Math.min(1, dt * .15 * Math.min(2, st.po))); } /* poeira no vento, com a cor dela */ r += st.calor * .006; e.s = Math.min(1, e.s + r * dt * (.7 + 1.3 * e.s));
    }
    if (e.s > .8 && !e.avisou) { e.avisou = true; Boosts.mostrar('casco muito sujo · pouse em uma base para limpar'); }
    if (e.s !== s0) por();
  }
  // ---------- LASERS: tudo em coordenadas da doca (perto da origem dela não falta precisão)
  const doca = Absocorp.doca, feixes = [], gF = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true).rotateX(Math.PI / 2).translate(0, 0, .5);
  const mat = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, fog: false }), mNuc = mat(0xffc9a0, .95), mHalo = mat(0xff3a12, .4); // sem soma de luz: sobre o piso branco um feixe aditivo sumiria
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; { const x = cv.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.18, '#ffe2b0'); g.addColorStop(.42, 'rgba(255,120,40,.55)'); g.addColorStop(1, 'rgba(255,60,10,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }
  const tx = new THREE.CanvasTexture(cv);
  for (const t of Absocorp.torres) { const n = new THREE.Mesh(gF, mNuc), h = new THREE.Mesh(gF, mHalo), b = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false, fog: false })); for (const o of [n, h, b]) { o.visible = false; o.renderOrder = 7; o.frustumCulled = false; doca.add(o); } feixes.push({ t, n, h, b, a: null, z: null, u: 0, T: 1, on: false, esp: Math.random() * .8, dir: V(), mira: V() }); }
  const NF = 90, fp = new Float32Array(NF * 3).fill(-1e4), fv = new Float32Array(NF * 3), fl = new Float32Array(NF), gP = new THREE.BufferGeometry(); gP.setAttribute('position', new THREE.BufferAttribute(fp, 3).setUsage(THREE.DynamicDrawUsage));
  const fa = new THREE.Points(gP, new THREE.PointsMaterial({ size: .22, map: tx, color: 0xffb070, transparent: true, depthWrite: false, fog: false })); fa.frustumCulled = false; fa.visible = false; fa.renderOrder = 8; doca.add(fa); let iF = 0, dk = doca, nF = feixes.length, boca = 1.5;
  let pts = null, vivo = false; const p1 = V(), n1 = V(), p2 = V(), inv = new THREE.Matrix4(), m3 = new THREE.Matrix3(), m4 = new THREE.Matrix4(), O = V();
  function amostrar() { pts = []; Heroi.grupo.traverse(o => { if (!o.isMesh || o.userData.junta || !Heroi.pintadas.includes(o.material)) return; const g = o.geometry; g.computeBoundingSphere(); if (g.boundingSphere.radius < .35) return; const p = g.attributes.position, n = g.attributes.normal, k = Math.max(1, Math.ceil(p.count / 70)); for (let i = 0; i < p.count; i += k) pts.push([o, V().fromBufferAttribute(p, i), V().fromBufferAttribute(n, i)]); }); }
  const naDoca = (q, out) => out.copy(q[1]).applyMatrix4(q[0].matrixWorld).applyMatrix4(inv);
  // ponto do casco virado para a torre; com "perto", continua a solda ao lado do ponto anterior
  function escolher(f, perto) { let m = null, mk = 1e9; for (let i = 0; i < 14; i++) { const q = pts[Math.random() * pts.length | 0]; if (perto && q[0] !== perto[0]) continue; naDoca(q, p1); n1.copy(q[2]).applyMatrix3(m3.getNormalMatrix(q[0].matrixWorld)).transformDirection(inv); p2.copy(f.t.position).sub(p1).normalize(); if (n1.dot(p2) < .3) continue; const k = perto ? p1.distanceTo(naDoca(perto, p2)) : Math.random(); if (perto && (k > 1.4 || k < .1)) continue; if (k < mk) { mk = k; m = q; } } return m; }
  function apagar() { if (!vivo) return; vivo = false; for (const f of feixes) { f.on = f.n.visible = f.h.visible = f.b.visible = false; f.esp = Math.random() * .6; } fl.fill(0); fp.fill(-1e4); gP.attributes.position.needsUpdate = true; fa.visible = false; }
  // ---------- OPERÁRIAS: quatro navinhas, em coordenadas próprias (origem na nave parada). O bico do laser aponta para +z
  const campo = new THREE.Group(), naves = [], relC = V(); campo.visible = false; Cena.scene.add(campo);
  // ABRIGO: caixa com quatro vagas (duas em cima, duas embaixo). A frente é +z, virada para a nave; y = 0 é o piso
  const abrigo = new THREE.Group(), corpoA = new THREE.Group(), porta = new THREE.Group(), AL = 3.1, VAGA = [[-1.15, 2.05], [1.15, 2.05], [-1.15, .85], [1.15, .85]], ab = { x: 0, z: 0, y: 0, g: 0 };
  const juntar = l => { const n = l.reduce((s, x) => s + x[0].attributes.position.count, 0), p = new Float32Array(n * 3), no = new Float32Array(n * 3), co = new Float32Array(n * 3); let o = 0; for (const [g, c, x, y, z] of l) { g.translate(x, y, z); p.set(g.attributes.position.array, o); no.set(g.attributes.normal.array, o); for (let i = 0; i < g.attributes.position.count; i++) c.toArray(co, o + i * 3); o += g.attributes.position.count * 3; g.dispose(); } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(p, 3)); G.setAttribute('normal', new THREE.BufferAttribute(no, 3)); G.setAttribute('color', new THREE.BufferAttribute(co, 3)); return G; };
  { const L = () => { const l = []; l.b = (c, w, h, d, x, y, z) => l.push([new THREE.BoxGeometry(w, h, d).toNonIndexed(), new THREE.Color(c), x, y, z]); return l; }, mA = Reflexo.chapa(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x14181c })), l = L(), f = L(), q = L(), u = L();
    for (const x of [-2.45, 2.45]) l.b(0xd7dce0, .2, AL, 2.6, x, AL / 2, 0); l.b(0xaab2b9, 5.1, AL, .2, 0, AL / 2, -1.3); l.b(0xf2b632, 5.2, .22, 2.8, 0, AL + .02, 0); l.b(0x39424b, 4.7, .12, 2.5, 0, .1, 0); l.b(0x59626c, 4.7, .1, 2.3, 0, 1.42, -.05); l.b(0x59626c, .1, AL - .2, 2.3, 0, AL / 2, -.05); l.b(0x39424b, 1.1, .3, 1, -1.4, AL + .25, -.5); // paredes, teto, prateleira, divisória e máquina no teto
    for (const x of [-1.15, 1.15]) for (const y of [1.3, AL - .16]) u.b(0xffe7b0, 1.5, .06, .12, x, y, .9); u.b(0xff7a2a, .34, .26, .34, 1.9, AL + .25, .9); // luz de cada vaga e sinaleiro
    q.b(0x8b949c, 4.72, AL - .1, .1, 0, -(AL - .1) / 2, 0); for (let i = 1; i < 5; i++) q.b(i === 4 ? 0xf2b632 : 0x59626c, 4.72, .07, .13, 0, -i * (AL - .1) / 5, 0); // porta de enrolar: encolhe para cima
    for (const z of [-1.62, 1.62]) f.b(0x2b333b, 5.7, .5, .26, 0, -.05, z); for (const x of [-2.75, 2.75]) f.b(0xf2b632, .26, .5, 3.5, x, -.05, 0); // moldura no piso
    corpoA.add(new THREE.Mesh(juntar(l), mA), new THREE.Mesh(juntar(u), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })), porta); porta.add(new THREE.Mesh(juntar(q), mA)); porta.position.set(0, AL - .06, 1.24); abrigo.add(new THREE.Mesh(juntar(f), mA), corpoA); campo.add(abrigo); }
  function porAbrigo(o, pe) { // ao lado e à frente da nave; se ali o piso não for plano, tenta os outros lados
    const R = relC.length(), chao = (x, z) => { p2.set(x, 0, z).applyQuaternion(campo.quaternion).add(relC); const d = p2.length(); return o.superf(o.P, p2.multiplyScalar(1 / d)) - R; }, h0 = chao(0, 0); let mel = 1e9;
    for (const [sx, sz] of [[1, -1], [-1, -1], [1, 1], [-1, 1]]) { const x = sx * (pe ? 4.6 : 7.5), z = sz * (pe ? 11 : 9.5); let k = 0, y = -1e9; for (const [i, j] of [[0, 0], [-3, -2], [3, -2], [-3, 2], [3, 2]]) { const h = chao(x + i, z + j); y = Math.max(y, h); k = Math.max(k, Math.abs(h - h0)); } if (k < mel - .4) { mel = k; ab.x = x; ab.z = z; ab.y = y; } if (mel < .4) break; }
    ab.g = Math.atan2(-ab.x, -ab.z); abrigo.position.set(ab.x, ab.y, ab.z); abrigo.rotation.y = ab.g; naves.forEach((n, i) => { const [x, y] = VAGA[i], c = Math.cos(ab.g), s = Math.sin(ab.g), P = (z, v) => v.set(ab.x + x * c + z * s, ab.y + y, ab.z - x * s + z * c); P(-.25, n.vaga); P(2.6, n.saida); n.qv.setFromAxisAngle(p2.set(0, 1, 0), ab.g); });
  }
  { const l = [], P = (g, c, x, y, z) => l.push([g.index ? g.toNonIndexed() : g, new THREE.Color(c), x, y, z]), B = (w, h, d) => new THREE.BoxGeometry(w, h, d), Ci = (a, b, h) => new THREE.CylinderGeometry(a, b, h, 8).rotateX(Math.PI / 2);
    P(new THREE.SphereGeometry(.5, 10, 7).scale(1, .8, 1.25), 0xf2b632, 0, 0, 0); P(B(.62, .2, .3), 0x16202c, 0, .16, .46); P(B(1.7, .09, .34), 0x59626c, 0, .04, -.1); // casco amarelo, visor e travessa
    for (const x of [-.92, .92]) { P(Ci(.2, .24, .86), 0xe6eaee, x, .04, -.12); P(B(.07, .42, .4), 0xf2b632, x, .34, -.34); } P(Ci(.09, .13, .7), 0x3a424b, 0, -.24, .72); P(B(.5, .1, .6), 0x59626c, 0, -.4, -.05); // motores, lemes e bico
    const G = juntar(l);
    const gl = new Float32Array(12 * 9 * 2); let w = 0; for (const x of [-.92, .92]) for (let i = 0; i < 12; i++) for (const [rr, zz, k] of [[0, -.57, 0], [.18, -.57, i + 1], [.18, -.57, i]]) { const h = k / 12 * Math.PI * 2; gl[w++] = x + Math.cos(h) * rr; gl[w++] = .04 + Math.sin(h) * rr; gl[w++] = zz; }
    const GL = new THREE.BufferGeometry(); GL.setAttribute('position', new THREE.BufferAttribute(gl, 3));
    const mt = Reflexo.chapa(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x2a2418 })), mg = new THREE.MeshBasicMaterial({ color: 0x7fe4ff, side: THREE.DoubleSide, fog: false });
    for (const [x, y, z] of [[-4.9, 3, -4.2], [4.7, 3.4, -4.8], [-5.1, 3.3, 1.8], [4.9, 2.8, 2.4]]) { const g = new THREE.Group(); g.add(new THREE.Mesh(G, mt), new THREE.Mesh(GL, mg)); g.scale.setScalar(.8); campo.add(g); naves.push({ g, x0: x, casa: V().set(x, y, z), p: V(), alvo: V(), vaga: V(), saida: V(), qv: new THREE.Quaternion(), t: 0, f: Math.random() * 6 }); }
    campo.traverse(o => { if (Cena.ultra) o.layers.set(1); if (SombraU.on) o.layers.enable(4); }); }
  function lugar(g) { // os feixes trabalham na doca ou no campo, nunca nos dois
    if (dk === g) return; apagar(); dk = g; boca = g === campo ? .87 : 1.5; campo.visible = g === campo; nF = g === campo ? 4 : feixes.length;
    feixes.forEach((f, i) => { f.t = g === campo && i < 4 ? naves[i].g : Absocorp.torres[i]; f.mira.set(0, 0, 0); f.dir.set(0, 0, 0); for (const o of [f.n, f.h, f.b]) { g.add(o); o.layers.set(g === campo && Cena.ultra ? 1 : 0); } }); g.add(fa); fa.layers.set(g === campo && Cena.ultra ? 1 : 0);
  }
  const sv = { voou: false, on: false, sobe: 0, abre: 0, k: 0, t: 0, taxa: 0, P: null }, suave = x => x * x * (3 - 2 * x), qA = new THREE.Quaternion(); // sobe: abrigo · abre: porta · k: voo das navinhas. Um só anda quando o anterior acabou, na ida e na volta
 
  function base(dt, t, o) {
    if (!o.solo) sv.voou = true;
    if (o.on && sv.voou && dt > 0) { // acabou de chegar
      sv.voou = false; sv.on = true; sv.t = sv.sobe = sv.abre = sv.k = 0; sv.P = o.P; sv.taxa = Math.max(.11, e.s / 3); lugar(campo); relC.copy(o.pos).sub(o.P.mesh.position); p1.copy(o.nose).addScaledVector(o.cima, -o.nose.dot(o.cima)).normalize();
      campo.quaternion.setFromRotationMatrix(m4.lookAt(O, p1, o.cima)); const pe = innerHeight > innerWidth; for (const n of naves) { n.casa.x = n.x0 * (pe ? .62 : 1); /* celular em pé: mais perto, para caber na tela */ n.p.copy(n.casa); n.alvo.copy(n.casa); n.t = 1 + Math.random(); } porAbrigo(o, pe);
    }
    if (dk !== campo) { AudioFX.operarias(0, 0); return; } if (!o.on) sv.on = false;
    if (o.pos.distanceToSquared(p1.copy(sv.P.mesh.position).add(relC)) > 9e6) { apagar(); AudioFX.operarias(0, 0); sv.sobe = sv.abre = sv.k = 0; lugar(doca); return; } // foi embora de vez
    const anda = (k, s) => clamp(sv[k] + (sv.on ? dt : -dt) / s, 0, 1), a0 = sv.abre;
    if (sv.on) { if (sv.sobe < 1) sv.sobe = anda('sobe', .7); else if (sv.abre < 1) sv.abre = anda('abre', .4); else sv.k = anda('k', 1.6); }
    else if (sv.k) sv.k = anda('k', 1.8); else if (sv.abre) sv.abre = anda('abre', .4); else sv.sobe = anda('sobe', .8);
    if (dt > 0 && AudioFX.encaixe && (!a0 && sv.abre || a0 && !sv.abre)) AudioFX.encaixe(.3);
    campo.position.copy(sv.P.mesh.position).add(relC); corpoA.position.y = (suave(sv.sobe) - 1) * (AL + .7); abrigo.children[0].scale.set(Math.min(1, .02 + sv.sobe * 4), 1, Math.min(1, .02 + sv.sobe * 4)); porta.scale.y = 1 - .94 * suave(sv.abre);
    naves.forEach((n, i) => {
      if (sv.k === 1 && (n.t -= dt) < 0) { n.t = 1.2 + Math.random() * 1.4; n.alvo.copy(n.casa); n.alvo.x += (Math.random() - .5) * 2; n.alvo.y += Math.random() * 1.6 - .5; n.alvo.z += (Math.random() - .5) * 3; } // muda de lugar para alcançar outra parte
      n.p.lerp(n.alvo, Math.min(1, 1.8 * dt)); const u = suave(clamp(sv.k * 1.6 - i * .2, 0, 1)), g = n.g.position; // uma de cada vez
      if (u < .25) g.lerpVectors(n.vaga, n.saida, u / .25); else { const w = (u - .25) / .75; p1.lerpVectors(n.vaga, n.saida, 1.9); p1.y += 1.6; p2.copy(p1).lerp(n.p, w); g.copy(n.saida).lerp(p1, w).lerp(p2, w); } // sai reto da vaga e sobe em curva até o casco
      g.y += Math.sin(t * 2.1 + n.f) * .12 * u + (u ? 0 : corpoA.position.y); // guardada, sobe e desce com o abrigo
      if (sv.k < 1) { if (u < .25) n.g.quaternion.slerp(n.qv, u ? Math.min(1, 9 * dt) : 1); else { p1.copy(g).normalize(); qA.setFromRotationMatrix(m4.lookAt(p1, O, p2.set(0, 1, 0))); n.g.quaternion.slerp(qA, Math.min(1, 6 * dt)); } } // na vaga, de frente para a porta; no ar, de frente para a nave
    });
    campo.updateMatrixWorld(true); AudioFX.operarias(dt > 0 ? sv.k : 0, sv.on && vivo ? acesos() : 0, o.ar);
    if (!sv.on) { apagar(); if (!sv.sobe) lugar(doca); return; }
    if (sv.k < 1) return; sv.t += dt; consertar(dt, t, campo, sv.taxa); if (sv.t > 2.6 && !e.s) { sv.on = false; o.pronta(); }
  }
  const acesos = () => { let n = 0; for (let i = 0; i < nF; i++) if (feixes[i].on) n++; return Math.min(1, n / 2.5); };
  function consertar(dt, t, onde = doca, taxa = .11) {
    lugar(onde); if (onde === doca) AudioFX.operarias(dt > 0 ? .8 : 0, acesos(), 0);
    if (!pts) amostrar(); if (!pts.length) return; vivo = true; fa.visible = true; Heroi.grupo.updateMatrixWorld(true); inv.copy(dk.matrixWorld).invert();
    if (e.s > 0) { e.s = Math.max(0, e.s - dt * taxa); if (e.s < .02) e.s = 0; e.pico = e.s; if (!e.s) e.avisou = false; Heroi.sujar(e.s, cor); }
    for (let i = 0; i < nF; i++) { const f = feixes[i];
      if (!f.on) { f.esp -= dt; if (f.esp <= 0 && (f.a = escolher(f))) { f.z = escolher(f, f.a) || f.a; f.on = true; f.u = 0; f.T = .7 + Math.random() * 1.1; f.voltas = 1 + (Math.random() * 3 | 0); } }
      if (f.on) {
        f.u += dt / f.T; naDoca(f.a, p1).lerp(naDoca(f.z, p2), Math.min(1, f.u)); p1.x += Math.sin(t * 31 + f.T * 9) * .015; p1.y += Math.sin(t * 23) * .01; f.mira.copy(p1);
        if (f.u >= 1) { const q = f.voltas-- > 0 && escolher(f, f.z); if (q) { f.a = f.z; f.z = q; f.u = 0; } else { f.on = false; f.esp = (e.s > 0 ? .15 : .5) + Math.random() * (e.s > 0 ? .5 : 1.6); } }
        for (let k = Math.random() < dt * 26 ? 2 : 0; k--;) { const i = iF++ % NF, j = i * 3; fp[j] = p1.x; fp[j + 1] = p1.y; fp[j + 2] = p1.z; p2.copy(f.t.position).sub(p1).normalize(); for (let c = 0; c < 3; c++) fv[j + c] = p2.getComponent(c) * 1.6 + (Math.random() - .5) * 4; fl[i] = .3 + Math.random() * .45; }
      }
      if (f.mira.lengthSq()) { f.dir.lerp(p2.copy(f.mira).sub(f.t.position).normalize(), Math.min(1, 14 * dt)).normalize(); f.t.quaternion.setFromRotationMatrix(m4.lookAt(f.dir, O, p2.set(0, 1, 0))); } // a torre acompanha o ponto
      const v = f.on; f.n.visible = f.h.visible = f.b.visible = v; if (!v) continue;
      p2.copy(f.dir).multiplyScalar(boca).add(f.t.position); const L = p2.distanceTo(f.mira), tr = .85 + .15 * Math.sin(t * 57 + f.T * 20);
      for (const [o, r] of [[f.n, .022], [f.h, .07]]) { o.position.copy(p2); o.quaternion.setFromRotationMatrix(m4.lookAt(f.mira, p2, n1.set(0, 1, 0))); o.scale.set(r * tr, r * tr, L); }
      f.b.position.copy(f.mira); f.b.scale.setScalar(.75 * tr + Math.random() * .25);
    }
    for (let i = 0; i < NF; i++) if (fl[i] > 0) { const j = i * 3; fl[i] -= dt; for (let c = 0; c < 3; c++) { fv[j + c] *= 1 - 1.5 * dt; fp[j + c] += fv[j + c] * dt; } if (fl[i] <= 0) fp[j + 1] = -1e4; }
    gP.attributes.position.needsUpdate = true;
  }
  return { sujar, consertar, apagar, base, campo, get servico() { return sv.on; }, get sujeira() { return e.s; }, por(k) { e.s = clamp(k, 0, 1); por(); }, guardar: () => [+e.s.toFixed(3), +e.pico.toFixed(3), cor.getHex()], carregar(a) { if (!Array.isArray(a)) return; e.s = clamp(+a[0] || 0, 0, 1); e.pico = Math.max(e.s, clamp(+a[1] || 0, 0, 1)); cor.setHex(a[2] >>> 0 & 0xffffff); e.avisou = e.s > .8; por(); } };
})();
