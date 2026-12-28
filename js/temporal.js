'use strict';
/* ============================================================
   MÓDULO: Temporal — o que a chuva, o vento e o raio fazem com o que já existe. Nenhuma malha, textura ou texto.
   Mede uma vez por quadro: a rajada que passa pela nave AGORA (a mesma onda que deita a grama), o raio (de onde, a que distância) e quanto o casco está molhado.
   Quem usa: weather (gotas), space (céu), planetas e grama (chão), heroi (casco, asas, piloto), cabine (vidro e telas), audio (mato, casco, trovão).
   ============================================================ */
const Temporal = (() => {
  const V = () => new THREE.Vector3(), { clamp, suave } = Utils, R = Math.random, rnd = (a, b) => a + R() * (b - a), a = V(), b = V(), qi = new THREE.Quaternion(), EX = new THREE.Vector3(.3, .9, .2);
  const N = 6, v4 = () => Array.from({ length: N }, () => new THREE.Vector4());
  const u = { uCh: { value: 0 }, uPi: { value: new THREE.Vector2() }, uRc: { value: new THREE.Vector4(0, 1, 0, 0) }, uLp: { value: v4() }, uLc: { value: v4() } }; // casco molhado · (chuva agora, segundos) · clarão: direção e força · luzes da nave para as gotas
  const o = { u, raj: 0, forca: 0, lado: 0, ail: 0, asa: 0, bal: 0, yaw: 0, pit: 0, raio: 0, dir: V(), dist: 1e4, choque: 0, aperto: 0, embaca: 0, chuva: 0, nuvem: 0 };
  // a mesma conta de vento.js, no processador: assim o som sobe quando a onda da grama chega
  const fr = x => x - Math.floor(x), hV = (x, y) => { let p = fr(x * .1031), q = fr(y * .1031), r = p; const d = p * (q + 33.33) + q * (r + 33.33) + r * (p + 33.33); p += d; q += d; r += d; return fr((p + q) * r); };
  const nV = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const m = (p, q, k) => p + (q - p) * k; return m(m(hV(i, j), hV(i + 1, j), f), m(hV(i, j + 1), hV(i + 1, j + 1), f), g); };
  function rajada(p) { const U = Vento.u, D = U.uVD.value, T = U.uVT.value, A = U.uVA.value, x = p.dot(D), y = p.dot(b.crossVectors(D, EX)) + p.y * .37, g = nV((x - A) * .022, y * .03) * .75 + nV((x - A * .8) * .07, y * .08 + 7) * .25; return (.45 + 1.1 * nV(x * .0045 + T * .012, (y - p.y * .37) * .0045 + T * .012)) * (g * g * 1.7 + .08) * U.uVF.value; }
  let aceso = false, olha = 0, choqT = -1, choqF = 0, brasa = 0, vapT = 0, pingT = 0, nevT = 0, chiou = 0, chao = 0, chaoT = 0; const som = { mato: 0, vento: 0, lado: 0, f: 4300, k: 1 };
  function golpe(s) { // o raio acendeu
    const g = Raios.golpe; if (!g) return; a.copy(g.p).sub(Cena.cam.position); o.dist = g.d; o.dir.copy(a).normalize(); const perto = clamp(1 - g.d / 1500, 0, 1);
    if (s.fp) AudioFX.estatica(.4 + .6 * perto); // o rádio estala NA HORA; o trovão só chega depois
    olha = R() < .75 ? 2.2 : 0; if (g.toca && g.d < 620) { choqT = g.d * .0029; choqF = 1 - g.d / 900; } if (perto > .25) o.aperto = Math.max(o.aperto, perto);
  }
  function atualizar(s) {
    const dt = s.dt; if (!(dt > 0)) return; const ar = clamp(s.rho * 2, 0, 1) * (s.hiper || s.mar ? 0 : 1), ch = s.neve ? 0 : s.chuva * ar; o.chuva = ch; o.nuvem += ((s.terra ? Math.min(1, ch * 1.4) : 0) - o.nuvem) * Math.min(1, dt * .4); // nuvem: quanto do céu está fechado (esconde as estrelas)
    u.uPi.value.set(ch, s.t % 1000); u.uCh.value = clamp(u.uCh.value + (ch > .08 ? dt * ch / 5 : -dt / (s.speed > 120 ? 14 : 45)), 0, 1); // o casco molha em segundos e seca devagar (voando, mais depressa)
    // ---------- vento no lugar da nave
    a.copy(s.pos).sub(s.cen).sub(Ancora.mundo.A); const F = s.hs < 400 && ar > 0 ? rajada(a) * ar : 0; o.forca += (F - o.forca) * Math.min(1, dt * 5); o.raj = clamp(o.forca / 1.1, 0, 1); qi.copy(s.q).conjugate(); a.copy(Vento.u.uVD.value).applyQuaternion(qi); o.lado = a.x;
    const pousada = s.solo && s.parada && !s.agua, w = pousada ? o.raj * o.raj : 0, treme = Math.sin(s.t * 11) * Math.sin(s.t * 3.7) + .5 * Math.sin(s.t * 17.3); // parada: o vento mexe nas superfícies soltas, nas pontas das asas e na suspensão
    o.ail = treme * .11 * w; o.asa += ((pousada ? o.raj * .022 + treme * .006 * w : 0) - o.asa) * Math.min(1, dt * 6); o.bal += ((pousada ? -o.lado * o.raj * .011 + Math.sin(s.t * 2.1) * .003 * w : 0) - o.bal) * Math.min(1, dt * 2.5);
    // ---------- raio
    const cl = Raios.brilho; if (cl > .4 && !aceso) { aceso = true; golpe(s); } else if (cl < .05) aceso = false; o.raio = s.hiper || s.mar ? 0 : cl > .07 ? cl : 0; u.uRc.value.set(o.dir.x, o.dir.y, o.dir.z, o.raio * clamp(1.25 - o.dist / 2600, .3, 1));
    if (choqT >= 0 && (choqT -= dt) < 0) { o.choque = clamp(choqF, 0, 1); if (s.fp) AudioFX.miudo('abalo', o.choque); } o.choque = Math.max(0, o.choque - dt * 1.6); o.aperto = Math.max(0, o.aperto - dt / 9);
    if (!Cena.ultra && Espaco.terra.material.uniforms) { const U = Espaco.terra.material.uniforms, on = o.raio > 0 && s.terra; if (on || o.solAceso) { a.copy(o.dir).addScaledVector(s.radial, .8).normalize(); U.uXd.value.copy(a); U.uXc.value.set(.5, .6, .85).multiplyScalar(on ? o.raio * 1.1 : 0); } o.solAceso = on; } // no ultra quem ilumina o chão é a Emissão
    olha = Math.max(0, olha - dt); let y = 0, p = 0; if (olha > 0 && olha < 1.9) { a.copy(o.dir).applyQuaternion(qi); y = clamp(Math.atan2(-a.x, -a.z), -1.2, 1.2) * .8; p = .12; } o.yaw += (y - o.yaw) * Math.min(1, dt * 5); o.pit += (p - o.pit) * Math.min(1, dt * 5); // o piloto procura onde caiu
    // ---------- ar e vidro
    if (s.terra && ch > .05) Planetas.uHazeK.value *= 1 + 4.5 * ch * (.8 + .3 * o.raj); // cortina de chuva: a distância some
    o.embaca = clamp(o.embaca + (ch > .3 && s.speed < 85 ? dt / 40 : -dt / 9), 0, 1);
    // ---------- casco: névoa das gotas estourando e bocal quente que vira vapor
    brasa = s.boost ? 26 : Math.max(0, brasa - dt * (1 + ch)); if (ch > .25 && brasa > 0 && !s.boost && s.speed < 110) { if (!chiou) { chiou = 1; AudioFX.miudo('chia', .5); } vapT -= dt; if (vapT <= 0) { vapT = rnd(.1, .22); Heroi.gas(a.set(R() < .5 ? .42 : -.42, .14, rnd(1.9, 2.2)), b.set(rnd(-.2, .2) + o.lado * .4, 1, rnd(0, .4)).normalize(), 1.5, 1.4, .3 * Math.min(1, brasa / 14)); } } else if (s.boost) chiou = 0;
    if (ch > .45 && !s.fp && s.speed < 120) { nevT -= dt; if (nevT <= 0) { nevT = (Cena.cru ? .16 : .09) / ch; const l = R() < .5 ? -1 : 1, x = R() < .6 ? rnd(.7, 3) : rnd(0, .3); Heroi.gas(a.set(l * x, x > .5 ? .07 : .5, rnd(.1, 1.1)), b.set(o.lado * .8, 1, rnd(-.3, .5)).normalize(), 1.3, .28, .14); } }
    // ---------- som: que chão a chuva acerta, a grama no vento, as gotas no metal
    chaoT -= dt; if (chaoT <= 0) { chaoT = .6; const c = s.terra ? Planetas.campoTerra(s.radial.x, s.radial.y, s.radial.z) : null; chao = !c ? 0 : c.v < .001 ? 2 : Planetas.pavimento(s.radial.x, s.radial.y, s.radial.z) ? 1 : c.u < .6 ? 3 : 0; } // 1 asfalto · 2 mar · 3 grama
    const baixo = suave(160, 8, s.hs), f = chao === 1 ? 5400 : chao === 2 ? 3300 : chao === 3 ? 2500 : 4300; som.f += (4300 + (f - 4300) * baixo - som.f) * Math.min(1, dt); som.k = .75 + .35 * o.raj + .4 * o.aperto;
    som.mato = (chao === 3 ? .15 : chao === 2 ? .05 : .03) * o.raj * o.raj * baixo * (1 + .5 * u.uCh.value); som.vento = .3 * o.raj * suave(420, 20, s.hs) * (s.speed < 120 ? 1 : 0); som.lado = clamp(o.lado * -.6, -.7, .7); AudioFX.temporal(som);
    if (ch > .2 && pousada) { pingT -= dt; if (pingT <= 0) { pingT = rnd(.09, .38) / (.5 + ch); AudioFX.miudo('gota', .05 + .2 * R()); } }
    // ---------- luzes da nave que as gotas pegam: posição relativa à câmera
    let n = 0; if (ch > .02 && Clima.chuva.visible && !s.hiper) Heroi.emissores((A, B, c, k) => { if (n >= N || k > 60 && n > N - 1) return; a.copy(A).lerp(B, .5).sub(Cena.cam.position); u.uLp.value[n].set(a.x, a.y, a.z, Math.min(k, 26) * 1.6 + 1.5); u.uLc.value[n++].set(c.r, c.g, c.b, 1); }); for (; n < N; n++) u.uLc.value[n].w = 0;
  }
  Planetas.uPi.value = u.uPi.value;
  return Object.assign(o, { atualizar });
})();
