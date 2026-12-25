'use strict';
/* ============================================================
   MÓDULO: Gestos — comportamento do que já existe. Nenhuma peça nova: só cabeça, asa, luz, bruma, câmera e som.
   PILOTO: olha para dentro da curva, para o rival que passa, para trás ao deixar um mundo; afunda com a força da curva; cochila de noite
   NAVE: a asa balança ao tocar o chão e repousa parada; o casco estala ao entrar na sombra; o motor frio tosse; as últimas gotas da chuva
   MUNDO: ar lavado depois da chuva, manhã mais funda, bichos que se calam com barulho, eco nas montanhas
   CARAMELO: coça, espreguiça, persegue o rabo, uiva, se sacode depois da chuva
   ============================================================ */
const Gestos = (() => {
  const V = () => new THREE.Vector3(), { clamp, suave } = Utils, R = Math.random, rnd = (a, b) => a + R() * (b - a), a = V(), b = V(), t1 = V(), t2 = V(), sol = V();
  const o = { yaw: 0, pit: 0, rol: 0, asa: 0, fov: 0, silencio: 0, lavado: 0, z: 0, ail: 0, dif: 0, luz: 1, pressa: false, vento: 1, est: 1, neve: 0 }; // lidos por heroi, vento, space e audio
  // ---------- piloto
  let parAnt = false, olhaT = 0, solta = 0, trasT = 0, arAnt = false, simT = 0, paradaT = 0, sono = 0, passeio = 0, passeioT = 0, rv = null, rvT = 0;
  function piloto(dt, s) {
    let y = 0, p = 0, r = 0; const kc = Math.min(1, 4 * dt);
    if (!s.parada) { y = clamp(s.ctlYaw, -1.2, 1.2) * .55; r = clamp(s.ctlYaw, -1.2, 1.2) * .12; p = clamp(s.ctlPitch, -1, 1) * .16 - clamp((s.g - 1.6) * .07, 0, .3); // a cabeça vai antes da nave e pesa na curva
      rvT -= dt; if (rvT <= 0) { rvT = .4; rv = null; let m = 160; for (const x of s.bots) if (x.mesh.visible) { const d = x.mesh.position.distanceTo(s.pos); if (d < m) { m = d; rv = x; } } }
      if (rv) { a.copy(rv.mesh.position).sub(s.pos).applyQuaternion(s.qi); y = clamp(Math.atan2(-a.x, -a.z), -1.4, 1.4); p = clamp(Math.atan2(a.y, Math.hypot(a.x, a.z)), -.4, .6); }
      const ar = s.rho > .004; if (arAnt && !ar && !s.hiper) trasT = 3; arAnt = ar; if (trasT > 0) { trasT -= dt; y = 1.5; p = -.12; } // um último olhar para o mundo que ficou
      if (s.auto && !rv) { passeioT -= dt; if (passeioT <= 0) { passeioT = rnd(2, 6); passeio = rnd(-1.1, 1.1); } y += passeio; } }
    { a.copy(sol).applyQuaternion(s.qi); if (s.dia > .3 || s.rho < .01) if (a.z < -.93 && !rv && !s.parada) { p -= .24; y += a.x > 0 ? .3 : -.3; } } // Sol na cara: baixa a cabeça e desvia
    if (s.trem > .5 && !s.solo && s.hs < 90) p -= .3; // na descida, procura o chão
    if (!s.parada && parAnt && paradaT > 5) olhaT = 2.4; parAnt = s.parada; if (olhaT > 0) { olhaT -= dt; y = olhaT > 1.2 ? 1.15 : olhaT > .15 ? -1.15 : 0; } // antes de sair, confere os dois lados
    o.z += ((s.boost ? .035 : solta > 0 ? -.03 : 0) - o.z) * Math.min(1, 5 * dt); solta = s.boost ? .8 : solta - dt; // o empurrão cola no banco; ao soltar, o corpo vai para a frente
    if (simT > 0) { simT -= dt; p += Math.sin((1.1 - simT) * 11) * .2 * Math.min(1, simT * 3); } // responde ao aceno com a cabeça
    if (s.parada && s.chuva > .15) p += .4; // olha a chuva cair
    paradaT = s.parada ? paradaT + dt : 0; const quer = paradaT > 50 && s.noite && !s.mexeu; if (quer) { sono += dt * .09; if (sono > 1.08) sono = -.35; } else sono = Math.max(0, sono - dt * 3); p -= Math.max(0, sono) ** 2 * .55; r += Math.max(0, sono) * .16; // a cabeça vai caindo... e levanta de susto
    const kp = sono < 0 ? Math.min(1, 14 * dt) : kc; o.yaw += (y - o.yaw) * kc; o.pit += (p - o.pit) * kp; o.rol += (r - o.rol) * kc;
  }
  // ---------- nave
  let mola = 0, mv = 0, soloAnt = false, hsV = 0, hsAnt = 0, sombra = false, estala = 0, estT = 0, foraT = 0, boostAnt = false, goteja = 0, gotaT = 0;
  function nave(dt, s) {
    hsV += ((s.hs - hsAnt) / Math.max(dt, .001) - hsV) * Math.min(1, dt * 8); hsAnt = s.hs; if (s.solo && !soloAnt) mv -= clamp(Math.abs(hsV) * .035 + .12, .12, .7); soloAnt = s.solo;
    const h = Math.min(dt, .033); mv += (-(mola + (s.solo ? .014 : 0)) * 150 - mv * 4.2) * h; mola = clamp(mola + mv * h, -.07, .07); o.asa = mola;
    if (s.rho < .004 && !s.P.sol) { const q = s.radial.dot(sol), som = q < 0 && Math.sqrt(1 - q * q) * (s.P.R + s.alt) < s.P.R; if (som !== sombra) { sombra = som; estala = 6; } } if (estala > 0) { estala -= dt; estT -= dt; if (estT <= 0) { estT = rnd(.2, 1.1); AudioFX.miudo('tique', estala / 6); } }
    if (s.parada) foraT += dt; if (s.boost && !boostAnt) { if (foraT > 60 && s.rho > .1) AudioFX.miudo('pipoco'); foraT = 0; } boostAnt = s.boost;
    if (s.chuva > .2) goteja = 22; else if (goteja > 0) { goteja -= dt; if (s.parada) { gotaT -= dt; if (gotaT <= 0) { gotaT = rnd(.15, .5) * (1 + (22 - goteja) * .25); AudioFX.miudo('gota', goteja / 22); } } }
  }
  // superfícies, jatos e luzes
  let ferve = 0, ferveT = 0, assT = 0, vacAnt = false, racho = 12, rangeT = 6, molhado = false;
  function maquina(dt, s) {
    const vib = s.rho > .2 && s.hs < 400 ? clamp((s.speed - 140) / 90, 0, 1) : 0; o.ail = Math.sin(s.t * 47) * Math.sin(s.t * 5.3) * .035 * vib; o.dif += (clamp(s.ctlYaw, -1, 1) * .22 - o.dif) * Math.min(1, 5 * dt);
    o.luz += (1 + .6 * Math.min(1, s.chuva) + (s.noite ? .3 : 0) - o.luz) * Math.min(1, dt); o.pressa = s.voando && !s.parada && s.timer < 5 && s.timer > 0; o.neve += ((s.neve ? 1 : 0) - o.neve) * Math.min(1, dt * .5);
    if (s.agua && s.solo && !molhado && brasaT > 0) ferve = 3.2; molhado = s.agua && s.solo; brasaT = s.boost ? 25 : brasaT - dt; if (ferve > 0) { if (ferve === 3.2) AudioFX.miudo('chia', 1); ferve -= dt; ferveT -= dt; if (ferveT <= 0) { ferveT = .09; Heroi.gas(a.set(R() < .5 ? .42 : -.42, -.02, 2), b.set(rnd(-.3, .3), 1, rnd(.1, .6)).normalize(), 2.4, 1.1, .5 * ferve / 3.2); } } // motor quente na água
    const vac = s.rho < .004 && !s.solo && s.alt > 900; if (vac && !vacAnt && !s.hiper) AudioFX.miudo('respiro'); vacAnt = vac;
    a.set(0, 0, -1).applyQuaternion(s.q); assT -= dt; if (assT <= 0 && !s.boost && s.speed > 85 && s.rho > .3 && a.dot(s.radial) < -.22 && s.hs < 1200) { assT = rnd(3, 5); AudioFX.miudo('assobio', clamp((s.speed - 85) / 90, .2, 1)); } // planeio
    if (s.solo && !s.asfalto && !soloV) s.vibra(14); if (!s.solo && soloV) s.vibra(9); soloV = s.solo;
    if (s.parada) { racho -= dt; if (racho <= 0) { racho = rnd(14, 38); if (s.P.tipo === 'gelo' || s.terra && Math.abs(s.radial.y) > .7) AudioFX.miudo('gelo', .5); } rangeT -= dt; if (rangeT <= 0) { rangeT = rnd(5, 11); if (s.terra && Vento.u.uVF.value > .85) AudioFX.miudo('range', .8); } }
  }
  let brasaT = 0, soloV = true;
  // quem está embaixo responde ao rasante; o vento e o céu têm hora
  let rasT = 0, anuncio = 0, pingT = 0, seco = true, elAnt = 0, ocT = 0, escuro = 0, varAnt = 0; const fila = [];
  function vizinhos(dt, s) {
    rasT -= dt; if (s.terra && rasT <= 0 && s.speed > 105 && s.hs < 48 && !s.solo && !s.hiper) { rasT = rnd(14, 26); const m = Planetas.campoTerra(s.radial.x, s.radial.y, s.radial.z), cid = m.vila ? 0 : m.cid, mar = m.v < .001, u = m.u, k = 1 - s.hs / 90; if (cid > .12) fila.push({ t: 1.3, q: 'alarme', k }); else if (mar) fila.push({ t: 2.2, q: 'buzina', k: .8 }); else if (Math.abs(s.radial.y) < .7 && u < .6 && s.dia > .2) fila.push({ t: .25, q: 'revoada', k }); }
    for (let i = fila.length; i--;) if ((fila[i].t -= dt) <= 0) { AudioFX.miudo(fila[i].q, fila[i].k); fila.splice(i, 1); }
    if (seco && s.chuva > .02) { seco = false; anuncio = 9; } else if (s.chuva < .01) seco = true; anuncio -= dt; if (anuncio > 0 && s.solo && s.chuva < .3) { pingT -= dt; if (pingT <= 0) { pingT = rnd(.12, .3) + anuncio * .07; AudioFX.miudo('gota', .6); } } // as primeiras gotas, contadas
    const e = s.radial.dot(sol), tarde = s.terra ? clamp(1 - Math.abs(e - .03) / .13, 0, 1) : 0; o.vento += ((1 - .55 * tarde) * (anuncio > 0 ? 1.7 : 1) - o.vento) * Math.min(1, dt * .8); // calmaria no poente; rajada antes da chuva
    ocT -= dt; if (elAnt > .02 && e <= .02 && ocT <= 0 && !s.hiper && s.rho > .05 && !s.P.sol) { ocT = 240; AudioFX.miudo('ocaso'); } elAnt = e;
    escuro = s.noite && !s.boost && !s.hiper ? Math.min(40, escuro + dt) : Math.max(0, escuro - dt * 12); o.est = 1 + .4 * suave(6, 40, escuro); // os olhos se acostumam: mais estrelas; a luz do foguete estraga
  }
  // ---------- mundo: a bruma é a mesma de sempre, só muda quanto
  let choveu = false, chAnt = 0, br = 1;
  function mundo(dt, s) {
    if (s.chuva > .25) choveu = true; else if (choveu && s.chuva < .05) { choveu = false; o.lavado = 120; } o.lavado = Math.max(0, o.lavado - dt); const el = s.radial.dot(sol), alvo = s.terra ? (1 - .5 * Math.min(1, o.lavado / 40)) * (1 + .45 * clamp(1 - Math.abs(el - .1) / .16, 0, 1)) : 1; br += (alvo - br) * Math.min(1, dt * .3); if (s.terra) Planetas.uHazeK.value *= br;
    o.silencio = Math.max(0, o.silencio - dt); if (s.boost && s.hs < 200) o.silencio = Math.max(o.silencio, 9); if (s.chuva > chAnt + .0005 && s.chuva < .2) o.silencio = Math.max(o.silencio, 4); chAnt = s.chuva; // os bichos sentem a chuva chegar
    let f = 0; if (!s.fp) { if (s.parada) f = Math.sin(s.t * .7) * .3; else if (!s.hiper && s.rho > .05) { a.set(0, 0, -1).applyQuaternion(s.q); f = clamp(-a.dot(s.radial) - .35, 0, .6) * clamp((s.speed - 60) / 100, 0, 1) * 9; } } o.fov += (f - o.fov) * Math.min(1, dt * 1.5); // parada, a vista respira; no mergulho, ela abre
    for (let i = ecos.length; i--;) if ((ecos[i].t -= dt) <= 0) { AudioFX.miudo('eco', ecos[i].k); ecos.splice(i, 1); }
  }
  const ecos = []; let sU = null; function saudou() { simT = 1.1; paradaT = 0; sono = 0; const s = sU; if (!s || !(s.rho > .05) || s.P.sol) return; t1.set(s.radial.y, -s.radial.x, 0); if (t1.lengthSq() < 1e-4) t1.set(0, s.radial.z, -s.radial.y); t1.normalize(); t2.crossVectors(s.radial, t1); const h0 = s.superf(s.P, s.radial); let n = 0; // a montanha responde: quanto mais longe, mais tarde
    for (const d of [220, 450, 800]) for (let i = 0; i < 8 && n < 3; i++) { const g = i * .785, h = s.superf(s.P, b.copy(s.radial).addScaledVector(t1, Math.cos(g) * d / h0).addScaledVector(t2, Math.sin(g) * d / h0).normalize()) - h0; if (h > d * .07 + 8) { ecos.push({ t: .35 + d / 340, k: .8 / (1 + d / 300) }); n++; break; } } }
  // ---------- Caramelo: chamado por miudezas.js depois de posar o cachorro
  let ato = '', quer = '', atoT = 0, prox = 9, cMolh = false;
  function cao(D, s, dt) {
    if (s.chuva > .2) cMolh = true; const calmo = D.v < .3 && D.deita < .1; atoT -= dt; if (!calmo && ato !== 'sacode') atoT = 0; if (atoT <= 0) { ato = ''; prox -= dt; if (calmo && prox <= 0) { prox = rnd(7, 18); ato = quer ? quer : cMolh && s.chuva < .1 ? 'sacode' : ['coca', 'estica', 'rabo', 'curioso', 'curioso', s.noite ? 'uiva' : 'estica'][R() * 6 | 0]; quer = ''; if (ato === 'sacode') cMolh = false; D.dur = atoT = { coca: 2.2, estica: 2.4, rabo: 2.6, curioso: 2, uiva: 2.6, sacode: 1.4 }[ato]; if (ato === 'uiva') AudioFX.miudo('uivaC', clamp(1 - D.g.position.distanceTo(s.pos) / 160, 0, 1)); } if (!ato) { D.corpo.rotation.z = 0; return; } }
    const k = clamp(1 - atoT / D.dur, 0, 1), e = Math.sin(k * Math.PI), T = s.t;
    if (ato === 'coca') { D.pernas[2].rotation.x = -1.9 + Math.sin(T * 34) * .35; D.cab.rotation.z = .5 * e; D.cab.rotation.x += .12 * Math.sin(T * 34) * e; }
    else if (ato === 'estica') { D.corpo.rotation.x -= .5 * e; D.cab.position.z -= .44 * e; D.cab.rotation.x += .3 * e; }
    else if (ato === 'rabo') { D.g.rotateY(k * 6.283 * 2); D.cab.rotation.y = 1.1 * e; }
    else if (ato === 'curioso') D.cab.rotation.z = .45 * suave(0, .2, k) * (1 - suave(.8, 1, k));
    else if (ato === 'uiva') D.cab.rotation.x = .95 * suave(0, .2, k) * (1 - suave(.8, 1, k));
    else if (ato === 'sacode') { const w = Math.sin(T * 48) * e; D.corpo.rotation.z = w * .3; D.cab.rotation.z = -w * .45; return; }
    D.corpo.rotation.z = 0;
  }
  // s: o objeto de Miudezas.atualizar + ctlYaw, ctlPitch, g, bots, auto, mexeu. Chamar depois dela
  const qi = new THREE.Quaternion();
  function atualizar(s) { sU = s; const dt = s.dt; if (!(dt > 0)) return; s.qi = qi.copy(s.q).conjugate(); sol.copy(s.solPos).sub(s.pos).normalize(); piloto(dt, s); nave(dt, s); maquina(dt, s); mundo(dt, s); vizinhos(dt, s); }
  return Object.assign(o, { atualizar, saudou, cao, _: () => ({ yaw: +o.yaw.toFixed(2), pit: +o.pit.toFixed(2), sono: +sono.toFixed(2), asa: +o.asa.toFixed(3), fov: +o.fov.toFixed(2), sil: +o.silencio.toFixed(1), bruma: +br.toFixed(2), ecos: ecos.length, ato, z: +o.z.toFixed(3), dif: +o.dif.toFixed(2), luz: +o.luz.toFixed(2), vento: +o.vento.toFixed(2), est: +o.est.toFixed(2), pressa: o.pressa, fila: fila.map(f => f.q) }), _t(x) { if (x.ato) { ato = ''; atoT = 0; prox = 0; quer = x.ato; } if (x.sono) { paradaT = 99; sono = x.sono; } if (x.lavado) o.lavado = 120; if (x.ras) rasT = 0; } });
})();
