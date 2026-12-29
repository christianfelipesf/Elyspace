'use strict';
/* ============================================================
   MÓDULO: Observador — a nave que segue o jogador o jogo inteiro
   É a silhueta preta da própria nave do jogador, sem luz nenhuma. Nunca aparece no radar, nunca tem nome, nunca atira, nunca explica nada: nenhum texto.
   SEMPRE DE LONGE E SEMPRE VOANDO: nunca para no ar, nunca vem na direção do jogador. O normal é voar atrás dele, no alto, indo de um lado ao outro:
   está lá de verdade, e só a vê quem olha para trás ou faz uma curva fechada. Encarada, foge da vista (FUGA): atrás de um morro, rente ao chão ou pelas costas dele; volta a seguir um ou dois minutos depois.
   Com o jogador parado ou devagar, ronda como um caça: voo com massa (inclina para virar, curva larga), de um flanco ao outro sempre por trás, sem passar pela frente dele.
   Parado por alguns segundos, ela procura um lugar plano e seco ali perto, atrás ou ao lado dele, e pousa. Quando ele parte, ela decola e volta a seguir. Sem lugar, continua a ronda.
   Raramente (10 a 18 min, só com ele voando) passa pela vista: acompanha ao longe, no mesmo rumo, e fica para trás, ou cruza bem no alto e some à frente.
   ============================================================ */
const Observador = (() => {
  const { scene, cam } = Cena, V = () => new THREE.Vector3(), rnd = (a, b) => a + Math.random() * (b - a), lim = (x, a, b) => Math.min(b, Math.max(a, x)), sua = (a, b, x) => { const t = lim((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  // ---------- modelo: as peças do casco do jogador juntadas numa malha só (feito na primeira vez que ela aparece) ----------
  let geo = null;
  function modelo() {
    if (geo) return geo; const g = Heroi.g, P = [], N = [], a = V(), nm = new THREE.Matrix3(), M = new THREE.Matrix4(), I = new THREE.Matrix4();
    const some = o => { for (let q = o; q && q !== g; q = q.parent) if (!q.visible) return true; return false; };
    g.updateMatrixWorld(true); I.copy(g.matrixWorld).invert();
    g.traverse(o => { if (!o.isMesh || o.isInstancedMesh || !(o.material.isMeshStandardMaterial || o.material.isMeshLambertMaterial) || /* no gráfico Desempenho o casco é Lambert */ some(o)) return; const p = o.geometry.attributes.position, n = o.geometry.attributes.normal, ix = o.geometry.index, c = ix ? ix.count : p.count; if (!n || c < 450) return;
      M.multiplyMatrices(I, o.matrixWorld); nm.getNormalMatrix(M); const vira = M.determinant() < 0; // o lado espelhado troca a ordem dos cantos
      for (let k = 0; k < c; k++) { const q = vira ? k - k % 3 + 2 - k % 3 : k, i = ix ? ix.getX(q) : q; a.fromBufferAttribute(p, i).applyMatrix4(M); P.push(a.x, a.y, a.z); a.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); N.push(a.x, a.y, a.z); } });
    geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return geo;
  }
  const semAgua = { transparent: true, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
  const mat = new THREE.MeshLambertMaterial({ color: 0x08090b, emissive: 0x010102, side: THREE.DoubleSide, ...semAgua }), nave = new THREE.Mesh(new THREE.BufferGeometry(), mat); nave.visible = false; nave.scale.setScalar(11); scene.add(nave);
  const trem = new THREE.Group(); trem.visible = false; nave.add(trem); for (const [x, y, z] of [[0, -.26, -1.05], [.72, -.1, .72], [-.72, -.1, .72]]) { const L = 1.12 + y, h = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, L - .1, 6), mat), d = new THREE.Mesh(new THREE.CylinderGeometry(.17, .17, .12, 14), mat); h.position.set(x, y - (L - .1) / 2, z); d.rotation.z = Math.PI / 2; d.position.set(x, -.95, z); trem.add(h, d); } // só baixado no pouso
  const cv = document.createElement('canvas'); cv.width = cv.height = 32; { const x = cv.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(.25, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); }
  const tex = new THREE.CanvasTexture(cv);
  const sombra = new THREE.Mesh(new THREE.PlaneGeometry(46, 34), new THREE.MeshBasicMaterial({ map: tex, color: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, ...semAgua })); sombra.visible = false; scene.add(sombra);

  // fase: 0 longe (viajando atrás do jogador) · 1 seguindo fora do quadro · 2 acompanha ao longe · 3 passa no alto · 4 se afasta
  const S = { fase: 0, t: 0, chega: 15, espera: rnd(420, 720), D: 1300, fora: 0, dur: 20, olhado: 0, lado: 1, vista: 0, vezes: 0, op: 1, inc: 0, sT: 0, sProx: rnd(200, 420), fw: V(), o: V(), oA: V(), rumo: V(), nariz: V(), proximo: 0, vO: V(), le: 0, leV: 0, lg: 1, es: V(), esA: V(), vE: V() };
  const f = V(), u = V(), up = V(), ant = V(), a = V(), b = V(), c = V(), n = V(), U = V(), nv = V(), uv = V(), sP = V(), sD = V(), Z = new THREE.Vector3(0, 0, 1); let tem = false;
  const meioH = () => Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect), meio = () => Math.hypot(cam.fov * Math.PI / 360, meioH()) + .06;
  const mira = p => a.copy(p).sub(cam.position).normalize().dot(f);
  function sumir() { S.fase = 1; S.t = 0; if (S.espera <= 0) S.espera = rnd(600, 1080); S.fora = rnd(50, 110); S.op = 0; S.olhado = 0; S.vista = 0; nave.visible = false; }

  function passarSombra(m, dt) { // às vezes algo passa por cima, contra o Sol
    if (S.sT > 0) { S.sT -= dt; sP.addScaledVector(sD, 170 * dt); const C = m.P.mesh.position; n.copy(sP).sub(C).normalize(); const h = m.superf(m.P, n);
      a.copy(n).addScaledVector(sD, 14 / h).normalize(); const ha = m.superf(m.P, a); b.crossVectors(n, sD).normalize(); c.copy(n).addScaledVector(b, 14 / h).normalize(); const hc = m.superf(m.P, c);
      sombra.position.copy(C).addScaledVector(n, h + 1.2); n.addScaledVector(sD, -(ha - h) / 14).addScaledVector(b, -(hc - h) / 14).normalize(); sombra.quaternion.setFromUnitVectors(Z, n);
      sombra.material.opacity = .42 * lim(S.sT, 0, 1) * lim(5 - S.sT, 0, 1); if (S.sT <= 0) sombra.visible = false; return; }
    if (!(m.dia > .5) || m.hs > 160 || m.mar || m.chuva > .2 || m.P.sol || S.fase !== 1) return;
    S.sProx -= dt; if (S.sProx > 0) return; S.sProx = rnd(420, 800); S.sT = 5;
    a.copy(f).addScaledVector(up, -f.dot(up)).normalize(); sD.crossVectors(up, a).normalize().multiplyScalar(Math.random() < .5 ? 1 : -1).addScaledVector(a, .25).normalize(); // cruza na frente, de um lado para o outro
    sP.copy(m.pos).addScaledVector(a, 130 + m.speed * 2.2).addScaledVector(sD, -410); sombra.visible = true; sombra.material.opacity = 0;
  }
  function frente(chao, F = f, up1 = u) { b.copy(F); if (chao) { b.addScaledVector(up, -F.dot(up)); if (b.lengthSq() < 1e-3) b.copy(up1); U.copy(up); } else U.copy(up1); return b.normalize(); }
  // ---------- RONDA: um oito deitado atrás do jogador. Pontos [graus a partir da cauda, distância, altura acima dele]: flanco, recuo, outro flanco, recuo
  const PTS = [[72, 1250, 330], [34, 2350, 560], [-72, 1250, 330], [-34, 2350, 560]], G = 14.7 /* gravidade em u/s² */, R = { on: false, P: null, p: V(), h: V(), v: 175, vs: 0, rol: 0, i: 0, gr: 0, d: 0, alvo: [72, 1250, 330], q: 0, perto: 0, fora: 0, pi: 0, off: V(), offV: V(), mir: false, est: 0 /* 0 ronda · 1 vai pousar · 2 pousada · 3 decola */, T: V() /* lugar do pouso */, nT: V(), tem: false, par: 0, n: 0, te: 0, chao: 0 }, rn = V(), rd = V(), rg = V(), rt = V();
  function proximoPonto() { R.i = (R.i + 1) % 4; const k = R.perto > 0 ? .75 : 1; R.alvo = [PTS[R.i][0] * rnd(.85, 1.08), PTS[R.i][1] * rnd(.9, 1.15) * k, PTS[R.i][2] * rnd(.8, 1.3) * k]; R.d = 1e9; }
  function entrar(m, dt) { // começa de onde ela já está, com a velocidade que já tem
    R.on = true; R.P = m.P; S.o.addScaledVector(U, S.le); S.vO.addScaledVector(U, S.leV); S.le = S.leV = 0; R.p.copy(m.pos).addScaledVector(S.fw, -m.speed * dt).add(S.o).sub(m.P.mesh.position); rn.copy(R.p).normalize(); if (S.novo) R.h.crossVectors(S.fw, U); else R.h.copy(S.vO).addScaledVector(S.fw, m.speed);
    R.h.addScaledVector(rn, -R.h.dot(rn)); const v = R.h.length(); if (v < 1) R.h.crossVectors(S.fw, rn); R.h.normalize(); R.v = lim(v, 140, 900); R.vs = S.novo ? 0 : lim(S.vO.dot(rn), -125, 200); R.est = 0; R.tem = false; R.par = 0; R.n = 0; R.rol = -S.inc; R.gr = 0; R.q = 0; R.fora = 0; R.pi = 0; a.crossVectors(S.fw, U); R.i = R.h.dot(a) > 0 ? 3 : 1; proximoPonto(); // o flanco para onde ela já vai
  }
  // ---------- POUSO: um candidato a cada poucos quadros, de 260 a 650 u do jogador, da cauda até um pouco atrás das asas (nunca à frente dele)
  const molhado = (P, d) => P.nome === 'Terra' ? Planetas.agua(d.x, d.y, d.z) : P.mesh.userData && P.mesh.userData.rel ? Planetas.aguaDe(P.mesh.userData.rel, d.x, d.y, d.z) : P.tipo === 'gas';
  const vz = V(), ve = V(), vn = V();
  function serve(m, d) { // plano, seco e vazio num raio de uns 20 u: devolve a altura do chão, ou 0
    const P = m.P; if (molhado(P, d)) return 0; const h = m.superf(P, d); vz.crossVectors(d, S.fw).normalize(); ve.crossVectors(vz, d); vn.set(0, 0, 0); let mi = h, ma = h;
    for (let i = 0; i < 12; i++) { const w = i * .5236, r = i & 1 ? 20 : 9, x = Math.cos(w) * r, y = Math.sin(w) * r; rt.copy(d).multiplyScalar(h).addScaledVector(vz, x).addScaledVector(ve, y).normalize(); if (molhado(P, rt)) return 0; const q = m.superf(P, rt); mi = Math.min(mi, q); ma = Math.max(ma, q); vn.addScaledVector(vz, -x * (q - h) / r / r / 6).addScaledVector(ve, -y * (q - h) / r / r / 6); }
    if (ma - mi > 5) return 0; if (P.nome === 'Terra') { if (Planetas.altoPredios(d.x, d.y, d.z) > 20) return 0;
      for (const p of [Pista.atual]) if (p) { const x = (d.x * (p.h[1] * p.d[2] - p.h[2] * p.d[1]) + d.y * (p.h[2] * p.d[0] - p.h[0] * p.d[2]) + d.z * (p.h[0] * p.d[1] - p.h[1] * p.d[0])) * h, z = (d.x * p.h[0] + d.y * p.h[1] + d.z * p.h[2]) * h; if (d.x * p.d[0] + d.y * p.d[1] + d.z * p.d[2] > .5 && (Math.abs(x) < 60 && Math.abs(z) < Pista.L / 2 + 80 || x > 0 && x < 280 && Math.abs(z) < 220)) return 0; } // nem na pista, nem entre os hangares
      { const v = [d.x, d.y, d.z], x = Math.abs(d.x), y = Math.abs(d.y), z = Math.abs(d.z), f = x > y && x > z ? 0 : y > z ? 1 : 2, c = Campos.em(v[(f + 1) % 3] * P.R, v[(f + 2) % 3] * P.R); if (c.on && [Campos.ARROZ, Campos.SOLAR, Campos.ESTUFA, Campos.ACUDE, Campos.PEDREIRA].includes(c.t)) return 0; } // painéis, estufas e tanques
      if (Paisagem.obstaculo(d, 24, P.R)) return 0; }
    R.nT.copy(d).add(vn).normalize(); return h;
  }
  function procurar(m, dt) {
    R.par = m.speed < 4 && m.hs < 600 ? R.par + dt : 0; if (!R.par) { R.tem = false; R.n = 0; return; } if (R.tem || R.par < 4 || (R.te -= dt) > 0) return; R.te = .1;
    if (++R.n > 60) { R.n = 0; R.te = 25; return; } // nada por aqui: segue rondando e olha de novo depois
    const w = (R.n & 1 ? 1 : -1) * rnd(20, 72) / 57.3; rg.copy(S.fw).applyAxisAngle(U, Math.PI + w).multiplyScalar(rnd(260, 650)).add(m.pos).sub(m.P.mesh.position).normalize(); const h = serve(m, rg); if (h) { R.T.copy(rg).multiplyScalar(h + 1.12 * PE); R.tem = true; }
  }
  const PE = 5; // tamanho dela pousada (de longe ela é desenhada maior, para a silhueta ser vista)
  function pousar(m, dt) { // vem planando, freia e desce na vertical, como a nave do jogador
    const C = m.P.mesh.position, l = R.p.length(); rn.copy(R.p).divideScalar(l); R.h.addScaledVector(rn, -R.h.dot(rn)).normalize(); rd.crossVectors(R.h, rn).normalize(); const parte = m.speed > 14 || m.hs > 700; if (parte && R.est < 3) { R.est = 3; R.te = 0; }
    rt.copy(R.p).normalize(); const ch = m.superf(m.P, rt), alto = R.T.length(), alt = l - ch - 1.12 * PE; R.chao = alt; let acel = 0;
    if (R.est === 2) { R.v = R.vs = R.rol = 0; }
    else if (R.est === 1) {
      rt.copy(R.T).sub(R.p); rt.addScaledVector(rn, -rt.dot(rn)); const d = rt.length(), pa = sua(95, 40, R.v), an = Math.atan2(rt.dot(rd), rt.dot(R.h)); if (d > .01) rt.divideScalar(d); else rt.copy(R.h);
      const vq = Math.min(178, Math.sqrt(2 * 13 * d), d * .55) * (d < 700 && Math.abs(an) > .7 ? .5 : 1); /* passou do ponto: freia em vez de ficar em volta dele */ R.v += lim(vq - R.v, -24 * dt, 12 * dt); const quer = lim(an * 1.9, -1.13, 1.13) * (1 - pa); R.rol += lim((quer - R.rol) * 2.2, -1.15, 1.15) * dt; R.h.applyAxisAngle(rn, -G * Math.tan(R.rol) / Math.max(40, R.v) * dt);
      if (d > 40) R.h.applyAxisAngle(rn, -lim(an, -.5, .5) * pa * dt); R.p.addScaledVector(b.copy(R.h).lerp(rt, pa).normalize(), Math.min(R.v * dt, pa > .9 ? d : 1e9));
      const ha = d < 6 ? alto - 1 : Math.max(alto + 14 + d * .2, ch + 1.12 * PE + 14 + Math.min(60, d * .08)), vq2 = d < 6 ? -lim(alt * .4, 1.2, 60) : lim((ha - l) * .4, -70, 70); R.vs += lim(vq2 - R.vs, -26 * dt, 30 * dt);
      let nl = l + R.vs * dt; if (d < 6 && nl <= alto) { nl = alto; R.est = 2; R.v = R.vs = 0; } R.p.setLength(nl); if (d > 3200) R.est = 0;
    } else { // decola: sobe na vertical, recolhe o trem e acelera
      R.te += dt; R.vs += lim((alt < 25 ? 16 : lim((Math.max(R.gr, alto + 330) - l) * .3, 10, 60)) - R.vs, -20 * dt, 14 * dt); if (alt > 12) R.v += 26 * dt; R.rol += lim(-R.rol, -1, 1) * dt * 2;
      if (m.speed > 90) rt.copy(S.fw); else { rt.copy(S.o).addScaledVector(U, -S.o.dot(U)).normalize().addScaledVector(S.fw, -.5); } /* ele só taxiando: sai para fora e para trás, nunca pela frente */ const an = Math.atan2(rt.dot(rd), rt.dot(R.h)); R.h.applyAxisAngle(rn, -lim(an, -.45, .45) * sua(4, 20, alt) * dt); if ((R.q -= dt) <= 0) { R.q = .3; R.gr = 0; for (const s of [0, 1.5, 3, 5, 8]) { rt.copy(R.p).addScaledVector(R.h, Math.max(90, R.v) * s).normalize(); R.gr = Math.max(R.gr, m.superf(m.P, rt) + 160); } }
      R.p.addScaledVector(R.h, R.v * dt).setLength(l + R.vs * dt); if (R.v > 150) { R.est = 0; R.tem = false; R.par = 0; R.n = 0; R.fora = 0; R.pi = 0; proximoPonto(); }
    }
    S.o.copy(R.p).add(C).sub(m.pos); S.inc = -R.rol; const k = sua(35, 100, R.v); S.nariz.copy(R.h).multiplyScalar(Math.max(60, R.v)).addScaledVector(rn, R.vs * k + (R.est === 2 ? 0 : 7 * (1 - k) * sua(0, 12, alt))).normalize();
  }
  function rondar(m, dt) {
    if (R.est) return pousar(m, dt); procurar(m, dt);
    let mirar = false; if (R.tem) { rn.copy(R.p).normalize(); rt.copy(R.T).sub(R.p); rt.addScaledVector(rn, -rt.dot(rn)); const d = rt.length(), z = S.o.dot(S.fw); if (d > 1500 && z < -1300) R.mir = true; else if (d < 1050) R.mir = false; mirar = R.mir && !R.fora;
      if (mirar && d < 2900 && rt.dot(R.h) > .9 * d) { R.est = 1; R.gr = 0; return pousar(m, dt); } if (!R.mir) { R.alvo[0] = Math.sign(R.alvo[0]) * 22; R.alvo[1] = 2400; } } // primeiro recua, depois aponta para o lugar e, alinhada e com espaço para frear, vai
    const C = m.P.mesh.position; R.perto -= dt; let l = R.p.length(); rn.copy(R.p).divideScalar(l); R.h.addScaledVector(rn, -R.h.dot(rn)).normalize(); rd.crossVectors(R.h, rn).normalize(); // rd: a direita dela
    const w = Math.PI - R.alvo[0] * Math.PI / 180; rg.copy(S.fw).applyAxisAngle(U, -w).multiplyScalar(R.alvo[1]).add(m.pos).sub(C); rt.copy(rg).sub(R.p); rt.addScaledVector(rn, -rt.dot(rn)); const d = rt.length(); if (mirar) { rt.copy(R.T).sub(R.p); rt.addScaledVector(rn, -rt.dot(rn)); } else if (d < 330 || d > R.d + 30 && d < 1100) proximoPonto(); else R.d = Math.min(R.d, d);
    // vira inclinando: primeiro rola, depois a curva vem da inclinação (até 65°, uns 2,4 G)
    let an = Math.atan2(rt.dot(rd), rt.dot(R.h)); { // nunca pela frente dele: se a curva fosse passar da linha das asas do jogador, ela abre para o lado de fora e volta por trás
      const cf = R.h.dot(S.fw), z = S.o.dot(S.fw), x = b.crossVectors(S.fw, U).dot(S.o), raio = R.v * R.v / (G * 2.1); if (cf > -.1 && z + raio * (1 - Math.sqrt(Math.max(0, 1 - cf * cf))) + R.v * 1.6 * Math.max(0, cf) > -260) R.fora = R.fora || (Math.abs(x) > 60 ? Math.sign(x) : Math.sign(R.h.dot(b)) || 1); else if (cf < -.35 || z < -900) R.fora = 0; if (R.fora) an = R.fora * 1.5; }
    const quer = lim(an * 1.9, -1.13, 1.13); R.rol += lim((quer - R.rol) * 2.2, -1.15, 1.15) * dt; R.h.applyAxisAngle(rn, -G * Math.tan(R.rol) / R.v * dt);
    // altura: a do jogador mais a do ponto, e sempre folga do morro que vem à frente
    if ((R.q -= dt) <= 0) { R.q = .3; R.gr = 0; for (const s of [0, 2, 4, 6, 8.5, 11]) { rt.copy(R.p).addScaledVector(R.h, R.v * s).normalize(); R.gr = Math.max(R.gr, m.superf(m.P, rt) + 230); } for (const s of [.3, .55, .8, 1]) { rt.copy(R.p).lerp(rg, s).normalize(); R.gr = Math.max(R.gr, m.superf(m.P, rt) + 200); } } /* e o do caminho até o próximo ponto: a serra alta é vista com tempo de subir */
    const ha = Math.max(R.gr, rg.copy(m.pos).sub(C).length() + R.alvo[2]); R.vs += (lim((ha - l) * .3, -45, 125) - R.vs) * Math.min(1, dt * .8); { const p = R.pi; rt.copy(R.p).normalize(); const ch = m.superf(m.P, rt) + 90 - l; R.pi = ch > 0 ? Math.min(160, p + 90 * dt) : Math.max(0, p - 60 * dt); } // encosta em cima dela: sobe forte, sem degrau
    R.v += (lim(178 + 14 * Math.sin(S.t * .21) - 16 * Math.abs(R.rol) - R.vs * .25, 140, 215) - R.v) * Math.min(1, dt * .5);
    R.p.addScaledVector(R.h, R.v * dt).setLength(l + (R.vs + R.pi) * dt); S.o.copy(R.p).add(C).sub(m.pos); S.inc = -R.rol; S.nariz.copy(R.h).multiplyScalar(R.v).addScaledVector(rn, R.vs + R.pi).normalize();
  }
  // ---------- FUGA: encarada, ela tenta sair da vista voando de verdade. Escolhe para onde ir como um piloto: pôr um morro entre os dois, baixar rente ao chão, sair do quadro pelas costas dele ou, sem nada disso, ganhar distância.
  // Enquanto ele a acompanha com os olhos ela muda de ideia e continua tentando. Curva pela inclinação, acelera aos poucos (pós-combustor), nunca vem para cima dele. Só some quando ninguém a vê
  const F = { p: V(), h: V(), v: 0, vs: 0, rol: 0, q: 0, alvo: V(), baixo: 0, gr: 0, sumiu: 0, chao: false, P: null }, fn = V(), fd = V(), fh = V(), fp = V(), fc = V(), fe = V(), FUGA = [0, .35, -.35, .8, -.8, 1.4, -1.4, 2.2, -2.2];
  const origem = m => F.chao ? m.P.mesh.position : m.pos;
  // o chão tapa a linha do olho até p? (p a partir do centro do mundo)
  function tapado(m, p) { fc.copy(cam.position).sub(m.P.mesh.position); for (const s of [.12, .25, .4, .55, .7, .82, .92]) { fe.copy(fc).lerp(p, s); const l = fe.length(); if (m.superf(m.P, fe.divideScalar(l)) > l + 6) return true; } return false; }
  const noQuadro = p => { fe.copy(p).sub(cam.position).normalize(); return fe.dot(f) > Math.cos(meio() + .04); };
  function comecarFuga(m, chao) {
    if (S.fase === 1 && R.on) { fh.copy(R.h).multiplyScalar(R.v); F.rol = R.rol; fh.addScaledVector(U, R.vs); } else { fh.copy(m.vel || S.fw); if (!m.vel) fh.multiplyScalar(m.speed); if (!chao) fh.set(0, 0, 0); fh.add(S.vO); if (fh.length() < 60) fh.copy(S.nariz).multiplyScalar(160); F.rol = -S.inc; }
    F.chao = chao; F.P = m.P; F.p.copy(nave.position).sub(origem(m)); if (chao) fn.copy(F.p).normalize(); else fn.copy(U); F.vs = lim(fh.dot(fn), -120, 120); F.h.copy(fh).addScaledVector(fn, -fh.dot(fn)); F.v = lim(F.h.length(), 130, 700); if (F.h.lengthSq() < 1) F.h.crossVectors(S.fw, fn); F.h.normalize(); F.alvo.copy(F.h); F.q = 0; F.sumiu = 0; F.baixo = 0; F.gr = 0;
    R.on = false; R.off.set(0, 0, 0); S.le = S.leV = 0; S.fase = 4; S.t = 0;
  }
  function escolher(m) {
    const O = origem(m); fp.copy(cam.position).sub(O); const d0 = F.p.distanceTo(fp), eu = fp.clone(); let nota = -1e9; F.baixo = 0;
    for (const w of FUGA) { fh.copy(F.h).applyAxisAngle(fn, w); let q = -.12 * Math.abs(w) + .45 * fh.dot(F.alvo), bx = 0; const tv = Math.abs(w) / .2; // tempo da curva
      for (const T of [5, 10]) { const c = Math.min(tv, T); fp.copy(F.p).addScaledVector(F.h, F.v * c * .5).addScaledVector(fh, F.v * (T - c * .5)); if (F.chao) { const g = m.superf(m.P, fe.copy(fp).normalize()), sobe = (g + 90 - F.p.length()) / T; if (sobe > 90) q -= (sobe - 90) / 25; /* íngreme demais para passar por cima */ fp.setLength(Math.max(g + 80, fp.length() - 70 * T)); if (tapado(m, fp)) { q += 1.7; bx++; } }
        const d = fp.distanceTo(eu); q += lim((d - d0) / 1500, -1.5, 1) * .7; if (d < 700) q -= 3 * (1 - d / 700) + .5; if (!noQuadro(fc.copy(fp).add(O))) q += .7; }
      if (q > nota) { nota = q; F.novo = F.novo || V(); F.novo.copy(fh); F.baixo = bx; } }
    F.alvo.copy(F.novo);
  }
  function fugir(m, dt, chao) {
    if (chao !== F.chao || m.P !== F.P) { F.p.add(F.chao && F.P ? F.P.mesh.position : m.pos); F.chao = chao; F.P = m.P; F.p.sub(origem(m)); F.q = 0; } // mudou de mundo ou saiu do ar: a conta passa para o novo centro
    let l = F.p.length(); if (chao) fn.copy(F.p).divideScalar(l); else fn.copy(U); F.h.addScaledVector(fn, -F.h.dot(fn)).normalize(); F.alvo.addScaledVector(fn, -F.alvo.dot(fn)).normalize();
    if ((F.q -= dt) <= 0) { F.q = .4; escolher(m); if (chao) { F.gr = F.sub = 0; for (const s of [0, .5, 1, 1.7, 2.5, 3.5, 5, 7]) { fe.copy(F.h).applyAxisAngle(fn, -G * Math.tan(F.rol) / Math.max(90, F.v) * Math.min(s, 2) * .5); fe.multiplyScalar(F.v * s).add(F.p); const g = m.superf(m.P, fe.normalize()); F.gr = Math.max(F.gr, g); F.sub = Math.max(F.sub, (g + 60 - l) / Math.max(.8, s)); } } /* sub: quanto precisa subir por segundo para passar cada ponto à frente, já contando a curva */ }
    fd.crossVectors(F.h, fn).normalize(); const an = Math.atan2(F.alvo.dot(fd), F.alvo.dot(F.h)), quer = lim(an * 2, -1.2, 1.2); F.rol += lim((quer - F.rol) * 2.6, -1.5, 1.5) * dt; F.h.applyAxisAngle(fn, -G * Math.tan(F.rol) / Math.max(90, F.v) * dt);
    const vq = Math.max(330, Math.min(900, chao ? m.speed * 1.12 + 60 : 420)); F.v += lim((vq - F.v) * .5, -14, 24 - 8 * Math.abs(F.rol)) * dt; // na curva a energia vai para a curva
    let vq2 = -18; if (chao) { const piso = F.gr + (F.baixo ? 75 : 130); vq2 = Math.min(260, Math.max(lim((piso - l) * .35, F.baixo ? -95 : -55, 140), F.sub > 0 ? F.sub * 1.2 : -1e3)); } else vq2 = 40; F.vs += lim(vq2 - F.vs, -34 * dt, (F.sub > 60 ? 110 : 46) * dt);
    F.p.addScaledVector(F.h, F.v * dt); if (chao) F.p.setLength(l + F.vs * dt); else F.p.addScaledVector(fn, F.vs * dt);
    S.o.copy(F.p).add(origem(m)).sub(m.pos); S.inc = -F.rol; S.nariz.copy(F.h).multiplyScalar(F.v).addScaledVector(fn, F.vs).normalize();
    // escondida ou fora do quadro por 3 s: acabou, e ela volta a seguir um ou dois minutos depois. No aberto, a distância a engole
    const d = fe.copy(m.pos).add(S.o).distanceTo(cam.position); S.op = Math.min(S.op, 1) && sua(9500, 6000, d); const viu = S.op > .03 && noQuadro(fc.copy(m.pos).add(S.o)) && !(chao && tapado(m, F.p)); F.sumiu = viu ? 0 : F.sumiu + dt; F.viu = viu; if (F.sumiu > 3) sumir();
  }
  function atualizar(m) {
    const dt = m.dt; if (m.cena) { S.fase = 0; S.t = 0; S.chega = rnd(7, 15); S.sT = 0; nave.visible = sombra.visible = false; ant.copy(m.pos); return; } if (!dt) return; // na animação do portal ela não está: chega depois
    f.set(0, 0, -1).applyQuaternion(cam.quaternion); u.set(0, 1, 0).applyQuaternion(cam.quaternion); up.copy(m.radial);
    const salto = tem && ant.distanceTo(m.pos) > m.speed * dt * 4 + 3000; ant.copy(m.pos); tem = true;
    if (m.hiper || salto) { if (m.hiper || S.fase) { S.fase = 0; S.t = 0; S.chega = rnd(7, 15); } nave.visible = sombra.visible = false; S.sT = 0; if (m.hiper) return; }
    S.t += dt; const chao = m.alt < 3000 && !m.P.sol; passarSombra(m, dt);
    if (!R.on) R.est = 0; if (S.fase === 0) { R.on = false; R.off.set(0, 0, 0); if (S.t > S.chega && !m.mar) { S.fase = 1; S.t = 0; S.op = 0; S.fora = 0; S.espera = Math.max(120, S.espera); S.fw.copy(frente(chao, nv.set(0, 0, -1).applyQuaternion(m.q), uv.set(0, 1, 0).applyQuaternion(m.q))); S.novo = true; } return; }
    const nz = nv.set(0, 0, -1).applyQuaternion(m.q), uz = uv.set(0, 1, 0).applyQuaternion(m.q); // o rumo é o da nave, não o do olhar: quem vira a câmera para trás a encontra
    if (!nave.geometry.attributes.position) nave.geometry = modelo();
    if (S.fase === 1) {
      S.espera -= dt * (1 + .5 * Estranho.medo); if (S.espera <= 0 && chao && (m.speed < 170 || R.est)) { S.espera = rnd(240, 480); S.proximo = 0; R.perto = 60; } /* parado, em vez de cruzar a vista ela ronda mais perto por um minuto */ else if (S.espera <= 0 && !m.mar && !m.solo) {
        S.lado = Math.random() < .5 ? -1 : 1; S.olhado = 0; S.t = 0; S.op = 1; S.vista = 0; S.inc = 0; S.D = (chao ? 1150 : 1300) * rnd(.9, 1.3); S.fw.copy(frente(chao, nz, uz));
        R.on = false; R.off.set(0, 0, 0); S.fase = S.proximo || (Math.random() < .5 ? 3 : 2); S.proximo = 0; S.dur = S.fase === 3 ? 18 : rnd(20, 28); S.o.set(0, 0, 0); S.oA.set(0, 0, 0); S.novo = true;
      }
    }
    if (m.mar) { nave.visible = false; if (S.fase > 1) sumir(); return; }
    // o lugar dela é contado a partir do jogador, num rumo que só acompanha o olhar devagar: virando a câmera dá para procurá-la
    const D = S.D, k = S.t / S.dur; S.vO.copy(S.o).sub(S.oA).divideScalar(dt); S.oA.copy(S.o); /* vO: a velocidade dela em relação ao jogador no quadro anterior */
    if (S.fase === 1) { // atrás, no alto, em idas e vindas largas; parado, elas ficam mais largas ainda (ela não para no ar)
      if (S.fora > 0) { R.on = false; R.off.set(0, 0, 0); S.fora -= dt; nave.visible = false; S.novo = true; S.fw.copy(frente(chao, nz, uz)); return; }
      S.fw.lerp(frente(chao, nz, uz), 1 - Math.exp(-.4 * dt)).normalize(); a.crossVectors(S.fw, U).normalize(); const w = S.t * .13, L = m.speed < 80 ? 1.5 : .8;
      S.lg = (S.lg || L) + (L - (S.lg || L)) * Math.min(1, dt * .2); S.op = Math.min(1, S.op + dt / 5);
      S.esA.copy(S.es); S.es.copy(S.fw).multiplyScalar(-1250 - 260 * Math.sin(w * .61)).addScaledVector(U, 430 + 90 * Math.sin(w * .8)).addScaledVector(a, 1000 * S.lg * Math.sin(w)); S.vE.copy(S.es).sub(S.esA).divideScalar(dt);
      const ronda = chao && (R.est > 0 || m.speed < (R.on ? 170 : 130)), era = R.on && R.P === m.P; if (ronda) { if (!era) { if (S.novo) S.o.copy(S.fw).multiplyScalar(-1900).addScaledVector(U, 450); entrar(m, dt); } rondar(m, dt); }
      else { S.inc += (.6 * Math.sin(w) - S.inc) * Math.min(1, dt * 1.5); if (era) { R.off.copy(S.o).sub(S.esA); R.offV.copy(S.vO).sub(S.vE); S.le = S.leV = 0; } S.o.copy(S.es); /* menos a velocidade que a esteira já tem: sem tranco */
        R.on = false; if (R.off.lengthSq() > 1) { R.offV.addScaledVector(R.offV, -.34 * dt).addScaledVector(R.off, -.0289 * dt); R.off.addScaledVector(R.offV, dt); S.o.add(R.off); } } // o jogador acelerou: ela sai da ronda e entra na esteira dele aos poucos
    } else if (S.fase === 2) {
      S.fw.lerp(frente(chao, nz, uz), 1 - Math.exp(-.35 * dt)).normalize(); const s = sua(0, .32, k) * sua(1, .68, k), g = meio() + .25 + (meioH() * .68 - meio() - .25) * s;
      S.o.copy(S.fw).applyAxisAngle(U, S.lado * g).addScaledVector(U, .13 + .05 * Math.sin(S.t * .21)).multiplyScalar(D * (1.3 - .3 * s)); S.inc += (S.lado * .28 * (1 - 2 * k) - S.inc) * Math.min(1, dt);
      if (k >= 1) { sumir(); return; }
    } else if (S.fase === 3) {
      frente(chao, nz, uz); a.crossVectors(S.fw, U).normalize(); const q = -1.1 + 6.6 * k; S.o.copy(S.fw).multiplyScalar(q * D).addScaledVector(U, D * .42).addScaledVector(a, -S.lado * D * (.3 + .14 * q)); S.op = sua(1, .8, k); S.inc = S.lado * .16;
      if (k >= 1) { sumir(); return; }
    } else { fugir(m, dt, chao); if (!S.fase || S.fase === 1) return; }
    nave.position.copy(m.pos).add(S.o); if (chao) { b.copy(nave.position).sub(m.P.mesh.position); const h = b.length(), s = m.superf(m.P, b.divideScalar(h)) + (S.fase === 1 ? R.on ? R.est ? 1.12 * PE - .5 : 15 : 60 : S.fase === 4 ? 8 : 130); let le = 0; if (S.fase === 1 && !R.on) { for (const t of [0, 1.5, 3, 5]) { rt.copy(nave.position).addScaledVector(S.nariz, Math.max(140, m.speed) * t).sub(m.P.mesh.position).normalize(); le = Math.max(le, m.superf(m.P, rt) + 190 - h); } } // na esteira ela sobe antes da serra
      S.leV = (S.leV || 0) + lim(lim((le - (S.le || 0)) * .9, -40, 260) - (S.leV || 0), -160 * dt, 160 * dt); S.le = Math.max(0, (S.le || 0) + S.leV * dt); nave.position.addScaledVector(b, S.le); if (h + S.le < s) nave.position.addScaledVector(b, s - h - S.le); }
    // o nariz aponta para onde ela voa de verdade: o avanço do jogador mais o dela
    c.copy(m.vel || S.fw); if (!m.vel) c.multiplyScalar(Math.max(140, m.speed)); if (!S.novo) c.addScaledVector(a.copy(S.o).sub(S.oA), 1 / dt); S.novo = false; if (c.lengthSq() < 1) c.copy(S.fw); c.normalize();
    if (S.fase !== 4 && !(S.fase === 1 && R.on)) S.nariz.lerp(c, S.nariz.lengthSq() < .1 || S.t < .1 && S.fase !== 4 ? 1 : Math.min(1, dt * 1.5)).normalize();
    nave.up.copy(U); const pe = S.fase === 1 && R.est ? sua(260, 20, R.chao) : 0; S.pe = (S.pe || 0) + lim(pe - (S.pe || 0), -.4 * dt, .4 * dt); if (R.est && R.chao < 8) nave.up.lerp(R.nT, sua(8, 0, R.chao)).normalize(); if (R.est === 2) S.nariz.addScaledVector(R.nT, -S.nariz.dot(R.nT)).normalize();
    nave.scale.setScalar(11 + (PE - 11) * S.pe); trem.visible = S.pe > .75; nave.lookAt(a.copy(nave.position).sub(S.nariz)); nave.rotateZ(S.inc);
    { const e = lim(1 - m.rho * 12, 0, 1); mat.color.setRGB(.006 + .24 * e, .007 + .26 * e, .009 + .3 * e); mat.emissive.setRGB(.001 + .022 * e, .001 + .025 * e, .002 + .032 * e); } // no ar é uma silhueta preta; no vazio, um preto que mal se separa do céu
    mat.opacity = S.op * (m.rho > .05 ? .85 : 1); nave.visible = S.op > .01;
    const olho = mira(nave.position); if (S.op > .5 && olho > Math.cos(meio())) { const v0 = S.vista; S.vista += dt; if (v0 < .8 && S.vista >= .8) AudioFX.medo('presenca', .55); }
    if (S.fase !== 4) { const ve = olho > Math.cos(.17) && S.op > .4 && !(chao && tapado(m, fp.copy(nave.position).sub(m.P.mesh.position))); S.olhado = ve ? S.olhado + dt : Math.max(0, S.olhado - dt * .5); // atrás do morro ele não a encara
      if (S.olhado > (S.fase === 1 && R.on ? 3 : 1.4)) { if (R.est && S.fase === 1) { if (R.est === 1) R.est = 0; else if (R.est === 2) { R.est = 3; R.te = 0; } } /* pousada: primeiro decola */ if (!(R.est && S.fase === 1)) comecarFuga(m, chao); } }
  }
  // foto: uma em cada quatro sai com ela no fundo, só na imagem (na tela não aparece). Devolve quem desfaz
  function foto(m) {
    if (S.fase !== 1 || R.est || Math.random() > .25) return () => {}; const era = nave.visible;
    if (!nave.geometry.attributes.position) nave.geometry = modelo();
    f.set(0, 0, -1).applyQuaternion(cam.quaternion); u.set(0, 1, 0).applyQuaternion(cam.quaternion); up.copy(m.radial); const l = Math.random() < .5 ? -1 : 1, fr = frente(m.alt < 3000).clone();
    nave.position.copy(cam.position).addScaledVector(b.copy(f).applyAxisAngle(u, l * meioH() * .7).addScaledVector(U, .17).normalize(), 1500); nave.up.copy(U); nave.lookAt(a.copy(nave.position).sub(fr)); nave.rotateZ(.25 * l); mat.opacity = m.rho > .05 ? .85 : 1; nave.visible = true; return () => { nave.visible = era; };
  }
  let vez = 0; const chamar = () => { S.fase = 1; S.fora = 0; S.espera = 0; S.proximo = vez++ & 1 ? 3 : 2; }; // menu Testes
  return { atualizar, foto, chamar, modelo, _: { S, R, nave, sombra, tex, serve } };
})();
