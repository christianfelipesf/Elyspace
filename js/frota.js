'use strict';
/* ============================================================
   MÓDULO: Frota — desenha todas as naves que o jogador cruza por aí (trânsito, rodovia, portos, corrida, patrulha, brigas)
   Usa os mesmos cascos de Visita. Perto: casco inteiro, propulsores que giram e chama; longe: a mesma nave, mais simples. Tudo em peças repetidas.
   Quem chama só diz onde a nave está e para onde aponta. A inclinação, o ângulo dos propulsores e a chama saem do movimento dela.
   ============================================================ */
const Frota = (() => {
  const { coarse } = Cena, { clamp } = Utils, V = () => new THREE.Vector3(), PERTO = coarse ? 170 : 360, NP = coarse ? 3 : 8, FOGO = coarse ? 420 : 1100, NF = coarse ? 60 : 220;
  // giro (rad/s) e aceleração máximos em voo livre, e quanto o casco deita na curva
  const AGIL = { cargueiro: { giro: .3, a: 8, rola: .3 }, onibus: { giro: .5, a: 12, rola: .5 }, corredor: { giro: 1.5, a: 30, rola: .95 }, viatura: { giro: 1.6, a: 38, rola: .9 }, disco: { giro: 1.3, a: 28, rola: .55 }, foice: { giro: 1.4, a: 28, rola: .9 }, agulha: { giro: .9, a: 22, rola: .45 } };
  const mats = {}, GEO = {}, m4 = new THREE.Matrix4(), mL = new THREE.Matrix4(), q = new THREE.Quaternion(), qr = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1), UM = new THREE.Vector3(1, 1, 1), O = V(), a = V(), b = V(), c = V(), w = V(), e = V(), cor = new THREE.Color(); let fogo = null, uT = null, n0 = 0, T = 0;
  function geo(f) { if (GEO[f]) return GEO[f]; const P = Visita.pecas(f); mats[P.c.livre ? 1 : 0] = mats[P.c.livre ? 1 : 0] || Visita.lataria(P.c.livre ? .14 : 1); return GEO[f] = { ...P, mat: mats[P.c.livre ? 1 : 0], jato: new THREE.Color(P.c.jato[1]) }; }
  function chama() { if (fogo) return fogo; const m = Heroi.fogo.mat(0, 0xf4f8ff, 0xffffff, 1.5, 0, 3); // a cor da ponta vem de cada nave
    m.vertexShader = 'varying vec3 vN,vV,uC2;varying vec2 vUv;void main(){vUv=uv;uC2=instanceColor;mat3 I=mat3(instanceMatrix);vec4 mv=modelViewMatrix*instanceMatrix*vec4(position,1.);vN=normalMatrix*(I*(normal/vec3(dot(I[0],I[0]),dot(I[1],I[1]),dot(I[2],I[2]))));vV=-mv.xyz;gl_Position=projectionMatrix*mv;}';
    m.fragmentShader = m.fragmentShader.replace('uniform vec3 uC1,uC2;', 'uniform vec3 uC1;varying vec3 uC2;'); m.uniforms.uI.value = 1.35; uT = m.uniforms.uT; return fogo = m; }
  // um grupo de naves com a mesma origem. nd: quantas de cada tipo cabem ao longe
  function nova(pai, nd) {
    const F = {}, inst = (G, m, n) => { const i = new THREE.InstancedMesh(G, m, n); i.userData.move = true; i.frustumCulled = false; i.count = 0; i.visible = false; i.setColorAt(0, cor.set(0xffffff)); if (Cena.ultra) i.layers.set(1); pai.add(i); return i; }, fg = inst(Heroi.fogo.geo, chama(), NF); fg.renderOrder = 6;
    const tipo = f => F[f] || (F[f] = (G => ({ G, perto: inst(G.casco, G.mat, NP), nac: inst(G.nac, G.mat, NP * G.c.bocas.length), longe: inst(G.simples, G.mat, nd) }))(geo(f)));
    const todos = fn => { for (const f in F) { fn(F[f].perto); fn(F[f].nac); fn(F[f].longe); } fn(fg); };
    const labareda = (M, x, y, z, ang, R, L, k) => { if (fg.count >= NF) return; mL.compose(b.set(x, y, z), qr.setFromAxisAngle(X, ang), a.set(R, R, L)); fg.setColorAt(fg.count, k); fg.setMatrixAt(fg.count++, mL.premultiply(M)); };
    return {
      comecar(t) { n0++; T = t; if (uT) uT.value = t % 1000; todos(m => { m.count = 0; }); },
      terminar() { todos(m => { m.visible = m.count > 0; if (m.visible) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } }); },
      esconder() { todos(m => { m.visible = false; }); },
      // p: posição no grupo · org: origem do grupo em relação ao mundo · dir: nariz · cima · k: memória da nave · eu: jogador no grupo · devolve o quaternion
      por(f, p, org, dir, cima, tinta, k, dt, eu) {
        const t = tipo(f), A = AGIL[f], C = t.G.c, S = k.fr || (k.fr = { p: V(), v: V(), a: V(), rolo: 0, ang: 1.5, emp: 1, n: -9 }); w.copy(p).add(org);
        if (S.n < n0 - 3 || S.p.distanceToSquared(w) > 9e4) { S.p.copy(w); S.a.set(0, 0, 0); S.novo = 1; } else if (dt > 0) { a.copy(w).sub(S.p).multiplyScalar(1 / dt); if (S.novo) { S.v.copy(a); if (!(S.novo = S.novo > 3 ? 0 : S.novo + 1)) S.solta = 1; } else { b.copy(a).sub(S.v).multiplyScalar(1 / dt); if (b.lengthSq() > 3600) b.setLength(60); S.a.lerp(b, Math.min(1, dt * 1.6)); S.v.copy(a); } S.p.copy(w); } S.n = n0;
        c.crossVectors(dir, cima).normalize(); const lat = S.a.dot(c), fr = S.a.dot(dir) + S.v.dot(dir) * .04, vel = S.v.length(), su = Math.max(2, 9.8 * (1 - clamp((vel - 22) / 80, 0, .72)) + S.a.dot(cima)); S.rolo += (clamp(-Math.atan(lat / 11) * A.rola, -1.15, 1.15) - S.rolo) * Math.min(1, dt * (.5 + A.giro * 1.6));
        const an = clamp(Math.atan2(su, fr * (vel > 30 && fr > 0 ? 2.4 : 1)), .12, 2.15); if (S.novo) S.ang = an; else S.ang += clamp(an - S.ang, -1.2 * dt, 1.2 * dt); S.emp += (clamp(Math.hypot(su, fr) / 9.8, .25, 1.8) - S.emp) * Math.min(1, dt * 3);
        m4.lookAt(O, dir, cima); q.setFromRotationMatrix(m4); if (S.rolo) q.multiply(qr.setFromAxisAngle(Z, S.rolo)); const d = p.distanceTo(eu); m4.compose(p, q, UM); const perto = d < PERTO && t.perto.count < NP, i = perto ? t.perto : t.longe; if (i.count < i.instanceMatrix.count) { i.setColorAt(i.count, tinta); i.setMatrixAt(i.count++, m4); }
        if (perto) for (const [x, y, z, R] of C.bocas) { t.nac.setColorAt(t.nac.count, tinta); t.nac.setMatrixAt(t.nac.count++, mL.compose(b.set(x, y, z), qr.setFromAxisAngle(X, S.ang), a.setScalar(R)).premultiply(m4)); }
        if (d < FOGO) { const j = .93 + .07 * Math.sin(T * 41 + p.x), z0 = C.livre ? .35 : 1.15, ang = perto ? S.ang : 0; for (const [x, y, z, R] of C.bocas) labareda(m4, x, y - Math.sin(ang) * R * z0, z + Math.cos(ang) * R * z0, ang, R * .72, R * (1.7 * S.emp + .4) * j, t.G.jato); const fre = clamp(fr / A.a, 0, 1) * .7 + clamp(vel / 150, 0, .55); if (fre > .12) for (const [x, y, z, R] of C.tras) labareda(m4, x, y, z, 0, R, R * (1 + 5 * fre) * j, t.G.jato); }
        if (vel > 45 && d < 700 && !S.novo) Barreira.outra(S, pai.localToWorld(a.copy(p)), q, vel, S.rolo, 1.3, dt);
        return q;
      },
    };
  }
  return { nova, AGIL, PERTO };
})();
