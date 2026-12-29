'use strict';
/* ============================================================
   MÓDULO: Contempla — o que acontece quando o jogador para para olhar
   Ninguém liga nada: basta pousar, ou soltar o foguete no espaço. Sem texto na tela.
   TELA: os números somem depois de uns segundos (qualquer tecla ou toque traz de volta), a vista gira bem devagar sozinha,
         e olhar parado para um mundo distante aproxima a imagem
   NAVE: confere os comandos ao parar, o motor esfria em brasa, estala e solta vapor, as luzes descansam, a cúpula abre em dia bom,
         o piloto vira a cabeça para onde você olha; no espaço, um sopro de correção de vez em quando
   GESTO: clique ou toque curto com a nave parada (L3 no controle): ela responde com asas e luzes; insistir rende outra resposta
   MUNDO: pássaros pousam na asa, vaga-lumes, grilos, peixes, estrelas cadentes, satélites, rivais que cumprimentam de passagem
   Peso: 2 pássaros, 1 lote de pontos, 1 linha; nada existe antes da primeira vez.
   ============================================================ */
const Contempla = (() => {
  const { scene, cam } = Cena, V = () => new THREE.Vector3(), clamp = Utils.clamp, R = Math.random, rnd = (a, b) => a + R() * (b - a);
  const a = V(), b = V(), dir = V(), Yn = new THREE.Vector3(0, 1, 0), qa = new THREE.Quaternion();
  const jeito = { ail: 0, flap: 0, dorme: 0, pisca: 0, cupula: 0, yaw: 0, pit: 0 }; // lido pelo Heroi (vista de fora) e pela Cabine (por dentro): a cúpula é uma só
  const o = { deriva: 0, fov: 0, k: 0, jeito, espanta: () => voar() };
  let quieto = 0, semOlhar = 0, parT = 0, hud = false, fita = 0, frioT = 0, estalo = 0, gestoT = 9, gestos = 0, gesto = 0, encT = 0, gasT = 12, somT = 3, peixeT = 9, rivalT = 8, riscoT = 12, satT = 25, seq = null, paradaAnt = false;
  // ---------- entrada: o que conta como "mexer" e o que é só olhar
  let toq = null; const acorda = () => { quieto = 0; };
  addEventListener('keydown', acorda); addEventListener('wheel', acorda, { passive: true });
  addEventListener('mousemove', e => { if (Math.abs(e.movementX) + Math.abs(e.movementY) > 1) { semOlhar = 0; if (toq) toq.d += Math.abs(e.movementX) + Math.abs(e.movementY); } });
  addEventListener('touchmove', () => { semOlhar = 0; }, { passive: true });
  addEventListener('pointerdown', e => { acorda(); toq = e.button > 0 || (e.target.closest && e.target.closest('button,.tbtn,#menu,#pausa,#cfg,#estudio')) ? null : { t: performance.now(), x: e.clientX, y: e.clientY, d: 0 }; });
  addEventListener('pointerup', e => { if (toq && performance.now() - toq.t < 280 && Math.hypot(e.clientX - toq.x, e.clientY - toq.y) < 10 && toq.d < 14) saudar(); toq = null; });
  let podeSaudar = false;
  function saudar() { // a nave responde ao carinho: 1ª vez balança as asas; na 2ª pisca num ritmo; insistindo, solta um sopro
    if (!podeSaudar) return false; semOlhar = 0; gestos = gestoT < 6 ? gestos + 1 : 0; gestoT = 0; gesto = 1.5; const q = gestos % 3; jeito.pisca = q === 1 ? 1.8 : .5; AudioFX.miudo('oi', q);
    if (q === 2) for (let i = 0; i < 8; i++) Heroi.gas(b.set(i & 1 ? .42 : -.42, .1, 1.2), dir.set(rnd(-.3, .3), 1, rnd(-.2, .5)).normalize(), 1.6, 1.1);
    voar(); Miudezas.late(); Gestos.saudou(); return true;
  }
  // ---------- pássaros que pousam na asa
  const aves = []; let aveT = 0;
  function criarAves() {
    const mt = c => new THREE.MeshLambertMaterial({ color: c, fog: false, side: THREE.DoubleSide }), corpoM = mt(0xf2f2ee), asaM = mt(0x9aa3ad), bicoM = mt(0xf0a030), gC = new THREE.SphereGeometry(.09, 10, 8); gC.scale(.75, .8, 1.7);
    const gA = new THREE.BufferGeometry(); gA.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.09, .34, 0, -.02, 0, 0, .09, .34, 0, -.02, .3, 0, .08, 0, 0, .09], 3)); gA.computeVertexNormals();
    for (const lado of [1, -1]) {
      const g = new THREE.Group(), cab = new THREE.Group(); g.add(new THREE.Mesh(gC, corpoM)); const h = new THREE.Mesh(new THREE.SphereGeometry(.055, 10, 8), corpoM), bi = new THREE.Mesh(new THREE.ConeGeometry(.018, .07, 6).rotateX(-Math.PI / 2), bicoM); bi.position.z = -.075; cab.add(h, bi); cab.position.set(0, .09, -.13); g.add(cab);
      const ra = new THREE.Mesh(gA, asaM), la = new THREE.Mesh(gA, asaM); ra.position.set(.05, .04, 0); la.position.set(-.05, .04, 0); la.scale.x = -1; g.add(ra, la);
      const pe = new THREE.Mesh(new THREE.BoxGeometry(.05, .06, .008), mt(0x5a4630)); pe.position.y = -.085; g.add(pe); g.visible = false; Heroi.grupo.add(g);
      aves.push({ g, cab, ra, la, fase: 0, t: 0, lado, casa: new THREE.Vector3(lado * rnd(1.5, 2.1), .19, rnd(.55, .85)), giro: rnd(-2.6, 2.6), olha: 0, prox: 0, pulo: 0, ini: V() });
    }
  }
  function voar() { for (const v of aves) if (v.fase === 1 || v.fase === 2) { v.fase = 3; v.t = 0; v.ini.copy(v.g.position); AudioFX.miudo('asa'); } aveT = rnd(-25, 0); } // espanta
  function passaros(dt, ok) { // fase: 0 longe · 1 chegando · 2 pousado · 3 indo embora
    if (ok) aveT += dt; else if (aves.length) voar();
    if (ok && aveT > 24) { if (!aves.length) criarAves(); const v = aves.find(x => !x.fase); if (v) { v.fase = 1; v.t = 0; v.ini.set(v.lado * rnd(14, 24), rnd(9, 15), rnd(-22, 10)); } aveT = rnd(4, 14); }
    for (const v of aves) { if (!v.fase) continue; v.t += dt; const g = v.g; let bate = 0; g.visible = true;
      if (v.fase === 1) { const k = Math.min(1, v.t / 4.2), s = 1 - (1 - k) * (1 - k); g.position.copy(v.ini).lerp(v.casa, s); g.position.y += Math.sin(k * Math.PI) * 1.2; a.copy(v.casa).sub(v.ini); g.rotation.y = Utils.lerp(Math.atan2(-a.x, -a.z), v.giro, Utils.suave(.8, 1, k)); g.rotation.x = .5 * Utils.suave(.75, .95, k) * (1 - Utils.suave(.95, 1, k)); bate = k < .5 ? .5 : 1; if (k >= 1) { v.fase = 2; v.t = 0; v.prox = 1; } }
      else if (v.fase === 2) { v.prox -= dt; if (v.prox <= 0) { v.prox = rnd(.5, 2.6); v.olha = rnd(-1.3, 1.3); if (R() < .22) v.pulo = .28; if (R() < .1) AudioFX.miudo('pio'); }
        if (v.pulo > 0) { v.pulo -= dt; g.position.y = v.casa.y + Math.sin(clamp(v.pulo / .28, 0, 1) * Math.PI) * .1; g.rotation.y += dt * 2.4; bate = .35; } else g.position.y = v.casa.y; g.rotation.x = 0; v.cab.rotation.y += (v.olha - v.cab.rotation.y) * Math.min(1, 14 * dt); if (v.t > 50 && R() < dt * .03) { v.fase = 3; v.t = 0; v.ini.copy(g.position); } }
      else { const k = v.t / 3.4; g.position.copy(v.ini).add(a.set(v.lado * (2 * k + 24 * k * k), 1.2 * Math.min(1, k * 5) + 15 * k * k, -16 * k * k)); g.rotation.y = -v.lado * .9; g.rotation.x = .25; bate = 1; if (k >= 1) { v.fase = 0; g.visible = false; } }
      v.w = bate ? Math.sin(v.t * 26) * .9 * bate : 0; const dob = bate ? 0 : 1; v.ra.rotation.set(dob * .1, -1.5 * dob, v.w - .5 * dob); v.la.rotation.set(dob * .1, 1.5 * dob, .5 * dob - v.w); v.ra.scale.setScalar(1 - .38 * dob); v.la.scale.set(dob * .38 - 1, 1 - .38 * dob, 1 - .38 * dob); }
  }
  // ---------- vaga-lumes em volta da nave pousada
  let vaga = null, vagaK = 0;
  function vagalumes(dt, on, s) {
    vagaK = clamp(vagaK + (on ? dt / 5 : -dt / 2), 0, 1); if (!vagaK) { if (vaga) vaga.visible = false; return; }
    if (!vaga) { const n = 26, P = new Float32Array(n * 3), F = new Float32Array(n); for (let i = 0; i < n; i++) { const g = R() * 6.283, r = rnd(4, 20); P[i * 3] = Math.cos(g) * r; P[i * 3 + 1] = rnd(-.4, 2.4); P[i * 3 + 2] = Math.sin(g) * r; F[i] = R() * 40; }
      const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('f', new THREE.BufferAttribute(F, 1));
      vaga = new THREE.Points(G, new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, k: { value: 0 }, px: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
        vertexShader: 'attribute float f;uniform float t,k,px;varying float vB;void main(){vec3 p=position+vec3(sin(t*.31+f)*1.6,sin(t*.47+f*2.)*.5,cos(t*.27+f*3.)*1.6);float c=fract(t*(.13+fract(f)*.09)+f);vB=k*smoothstep(0.,.08,c)*smoothstep(.34,.12,c);vec4 m=modelViewMatrix*vec4(p,1.);gl_PointSize=px*clamp(110./-m.z,2.,22.);gl_Position=projectionMatrix*m;}',
        fragmentShader: 'varying float vB;void main(){float d=length(gl_PointCoord-.5)*2.;float a=(exp(-d*d*9.)*1.3+exp(-d*d*2.5)*.25)*(1.-smoothstep(.8,1.,d));gl_FragColor=vec4(vec3(.72,1.,.28)*a*vB,1.);}' })); vaga.frustumCulled = false; vaga.renderOrder = 5; scene.add(vaga); }
    vaga.visible = true; if (on) { vaga.position.copy(s.pos); vaga.quaternion.setFromUnitVectors(Yn, s.radial); } const u = vaga.material.uniforms; u.t.value = fita; u.k.value = vagaK; u.px.value = Cena.ren.getPixelRatio();
  }
  // ---------- céu da noite: estrela cadente (linha) e satélite (ponto)
  let linha = null, risco = null, ponto = null, sat = null; const D = 2600;
  const noAlto = (s, out, m) => { out.set(0, 0, -1).applyQuaternion(cam.quaternion).multiplyScalar(m).add(a.set(R() - .5, R() - .5, R() - .5).normalize()).normalize(); const u = out.dot(s.radial); if (u < .3) out.addScaledVector(s.radial, .45 - u).normalize(); return out; };
  function ceu(dt, s, noite, k) {
    riscoT -= dt * (.25 + .75 * k) * (o.meteoros || 1); if (noite && riscoT <= 0 && !risco) { riscoT = rnd(7, 24); if (!linha) { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3)); G.setAttribute('color', new THREE.BufferAttribute(new Float32Array(6), 3)); linha = new THREE.Line(G, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); linha.frustumCulled = false; linha.renderOrder = 4; scene.add(linha); }
      const d0 = noAlto(s, V(), .9), v = V().set(R() - .5, R() - .5, R() - .5).cross(d0).normalize().addScaledVector(s.radial, -.5).normalize(); risco = { d0, v, t: 0, dur: rnd(.45, 1), L: rnd(.25, .55), c: R() < .25 ? [.5, 1, .7] : [1, .97, .9] }; }
    if (risco) { const r = risco; r.t += dt; const q = r.t / r.dur; if (q >= 1.25) { risco = null; linha.visible = false; } else { linha.visible = true; const P = linha.geometry.attributes.position, C = linha.geometry.attributes.color, h = Math.min(1, q), e = Math.max(0, q - .35), br = Math.sin(Math.min(1, q / 1.25) * Math.PI);
      a.copy(r.d0).addScaledVector(r.v, h * r.L).multiplyScalar(D); P.setXYZ(0, a.x, a.y, a.z); a.copy(r.d0).addScaledVector(r.v, e * r.L).multiplyScalar(D); P.setXYZ(1, a.x, a.y, a.z); C.setXYZ(0, r.c[0] * br, r.c[1] * br, r.c[2] * br); P.needsUpdate = C.needsUpdate = true; linha.position.copy(cam.position); } }
    if (k > .5 && noite) satT -= dt; if (satT <= 0 && !sat) { satT = rnd(50, 110); if (!ponto) { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3)); ponto = new THREE.Points(G, new THREE.PointsMaterial({ size: 2.4 * Cena.ren.getPixelRatio(), sizeAttenuation: false, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); ponto.frustumCulled = false; ponto.renderOrder = 4; scene.add(ponto); }
      const d0 = noAlto(s, V(), 1.2), ax = V().copy(s.radial).cross(d0).cross(d0).normalize().applyAxisAngle(d0, rnd(-1, 1)); sat = { d: d0.applyAxisAngle(ax, -.55), ax, t: 0 }; }
    if (sat) { sat.t += dt; const q = sat.t / 42; if (q >= 1 || !noite) { sat = null; ponto.visible = false; } else { ponto.visible = true; sat.d.applyAxisAngle(sat.ax, dt * .026); ponto.position.copy(cam.position).addScaledVector(sat.d, D); ponto.material.opacity = .85 * Utils.suave(0, .12, q) * (1 - Utils.suave(.62, .8, q)); } } // apaga no meio do céu: entrou na sombra do planeta
  }
  // ---------- quadro
  // s: calmo, parada, livre (vista solta), fp, agua, P, terra, pos, q, radial, dia, rho, chuva, alerta, corpos, bots, pad (analógico direito)
  const suave = k => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); }, anguloCupula = a => suave(a) * .8; // radianos: o mesmo giro nas duas vistas
  function atualizar(dt, s) {
    if (!(dt > 0)) return; fita += dt; quieto += dt; semOlhar = s.pad ? 0 : semOlhar + dt; gestoT += dt; podeSaudar = s.parada && !s.fp;
    if (!s.calmo) { quieto = semOlhar = 0; } const calma = s.calmo ? 1 : 0; o.k += (calma - o.k) * Math.min(1, dt * (calma ? .6 : 3));
    const esc = s.calmo && quieto > 7 && !s.alerta; if (esc !== hud) { hud = esc; document.body.classList.toggle('calmo', hud); } o.hud = hud;
    const terra = s.P === s.terra, arBom = terra && s.rho > .2, noite = s.rho > .2 && s.dia < .12 && s.chuva < .1, dia = arBom && s.dia > .35;
    // parou agora: confere os comandos; o metal começa a esfriar
    if (s.parada && !paradaAnt) { parT = 0; seq = 0; frioT = 45; estalo = 1.5; aveT = 0; } if (!s.parada && paradaAnt) voar(); paradaAnt = s.parada; if (s.parada) parT += dt;
    let ail = 0, flap = 0;
    if (seq !== null) { seq += dt; const q = seq - 1.2; if (q > 0 && q < 2.4) { ail = Math.sin(q / 2.4 * 6.283) * .42; } if (q > 2.2 && q < 4) flap = Math.sin((q - 2.2) / 1.8 * Math.PI) * .4; if (q > 4) seq = null; if (!s.parada) seq = null; }
    if (s.parada && terra && seq === null) ail += Math.sin(fita * 2.3) * Math.sin(fita * .71) * .05 * Math.min(1.2, Vento.u.uVF.value); // o vento mexe nas superfícies soltas
    if (gesto > 0) { gesto -= dt; ail += Math.sin(gesto * 12.6) * .4 * Math.min(1, gesto * 2); flap += .3 * Math.sin(clamp(gesto / 1.5, 0, 1) * Math.PI); }
    jeito.ail = ail; jeito.flap = flap; jeito.pisca = Math.max(0, jeito.pisca - dt); jeito.dorme = s.parada && parT > 18 && gestoT > 6 ? 1 : 0;
    // a cúpula abre em dia bom; fecha com chuva, poeira ou na hora de sair
    const abre = s.parada && arBom && parT > 11 && s.chuva < .05 && Ventania.estado.puxou < .05; if (abre !== encT) { encT = abre; if (parT > 1 || jeito.cupula > .2) AudioFX.miudo('cupula', abre ? 1 : 0); } jeito.cupula = clamp(jeito.cupula + (abre ? dt / 2.6 : -dt / 1.1), 0, 1);
    // o piloto olha para onde você olha; se um pássaro pousou e a vista está quieta, olha para ele
    dir.set(0, 0, -1).applyQuaternion(cam.quaternion).applyQuaternion(qa.copy(s.q).invert()); const av = semOlhar > 3 && aves.find(v => v.fase === 2); if (av) dir.copy(av.casa).sub(a.set(0, .42, -.5)).normalize();
    const yA = s.calmo ? clamp(Math.atan2(-dir.x, -dir.z), -1.35, 1.35) : 0, pA = s.calmo ? clamp(Math.asin(clamp(dir.y, -1, 1)), -.45, .6) : 0, kc = Math.min(1, 2.6 * dt); jeito.yaw += (yA - jeito.yaw) * kc; jeito.pit += (pA - jeito.pit) * kc;
    // motor quente depois do pouso: estalos cada vez mais espaçados e um fio de vapor
    if (frioT > 0 && s.parada) { frioT -= dt; estalo -= dt; if (estalo <= 0) { estalo = rnd(.4, 1.1) * (1 + (45 - frioT) * .12); AudioFX.miudo('tique', frioT / 45); if (!s.agua && s.P.rho0 > 0 && frioT > 14) Heroi.gas(b.set(R() < .5 ? .42 : -.42, .16, rnd(1.2, 1.8)), a.set(rnd(-.15, .15), 1, rnd(-.1, .2)).normalize(), .5, 1.6, .28); } }
    // vista: gira sozinha bem devagar; parada num mundo pequeno no céu, aproxima
    let fixo = false; if (s.livre && semOlhar > 2.2) { dir.set(0, 0, -1).applyQuaternion(cam.quaternion); for (const c of s.corpos) { if (c.sol || c.ativo === false || c.morre) continue; a.copy(c.mesh.position).sub(cam.position); const d = a.length(), an = c.R / d; if (an > .1 || an < .004 /* menor que isto é só um ponto */) continue; if (a.dot(dir) / d > Math.cos(Math.max(.05, an * 1.6))) { fixo = true; break; } } }
    o.fixo = fixo; o.fov += ((fixo ? -20 : hud && s.livre && !s.fp ? -4 : 0) - o.fov) * Math.min(1, dt * (s.calmo ? .7 : 4));
    const dv = s.livre && !s.fp && !fixo && semOlhar > 10 && quieto > 7 ? .03 : 0; o.deriva += (dv - o.deriva) * Math.min(1, dt * (dv ? .5 : 8));
    if (!s.parada && s.livre && s.rho < .01) { gasT -= dt; if (gasT <= 0) { gasT = rnd(13, 30); const l = R() < .5 ? 1 : -1; for (let i = 0; i < 3; i++) Heroi.gas(b.set(.5 * l, .05, .25), a.set(l, rnd(-.15, .15), rnd(-.15, .15)).normalize(), rnd(3, 5), .4); AudioFX.miudo('gas', l); } } // correção de posição
    passaros(dt, dia && s.parada && parT > 8 && gestoT > 5 && s.chuva < .05 && !s.fp);
    vagalumes(dt, arBom && noite && s.parada && !s.agua && !(Gestos.silencio > 6), s); // barulho apaga todos por uns segundos
    ceu(dt, s, noite, o.k);
    if (s.parada && arBom && !(Gestos.silencio > 0)) { somT -= dt; if (somT <= 0) { if (s.dia < .12 && !s.agua) { AudioFX.miudo('grilo'); somT = rnd(1.1, 3.6); } else if (s.dia > .3 && s.chuva < .1) { AudioFX.miudo(s.agua ? 'gaivota' : 'pio'); somT = rnd(4, 13); } else somT = 3; } }
    if (s.parada && s.agua && terra) { peixeT -= dt; if (peixeT <= 0) { peixeT = rnd(8, 22); const g = R() * 6.283; a.set(Math.cos(g), 0, Math.sin(g)).addScaledVector(s.radial, -a.dot(s.radial)).normalize(); b.copy(s.pos).addScaledVector(a, rnd(9, 26)).addScaledVector(s.radial, -1); Pouso.espirro(b, s.radial, 7); AudioFX.miudo('plop'); } }
    if (s.calmo) { rivalT -= dt; if (rivalT <= 0) { rivalT = 1; for (const x of s.bots) if (!(x.aceno > 0) && x.mesh.visible && x.mesh.position.distanceTo(s.pos) < 1100) { x.aceno = 2.6; rivalT = 45; break; } } }
  }
  return Object.assign(o, { atualizar, anguloCupula, saudar, sair() { quieto = 0; if (hud) { hud = false; document.body.classList.remove('calmo'); } }, _: () => ({ quieto, semOlhar, parT, aves: aves.map(v => v.fase), vaga: vagaK, risco: !!risco, sat: !!sat }), _t(n) { if (n.ave) aveT = n.ave; if (n.risco) riscoT = 0; if (n.sat) satT = 0; } });
})();
