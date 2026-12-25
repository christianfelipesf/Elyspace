'use strict';
/* ============================================================
   MÓDULO: Orbita — perto de um corpo pequeno (sede da ABSOCORP, estação, telescópio, satélite, lua ou planeta anão) e sem comando nem foguete,
   a nave entra sozinha em órbita e a vista gira junto: o corpo fica no mesmo lugar da tela. O corpo anda e leva a nave com ele.
   DOCA: encaixe da nave na sede para pintar. 1 corte · 2 abre a pintura · 3 presa (até usar o foguete) · 4 solta · 5 sai.
   O jogo (game.js) chama passo() depois da física e usa a posição que sai daqui.
   ============================================================ */
const Orbita = (() => {
  const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), { clamp, suave } = Utils;
  const fixos = [{ nome: 'ABSOCORP', pos: Absocorp.sede.mesh.position, R: 170, min: 360, alc: 2000 }, ...Cosmos.pequenos];
  const o = { a: null, on: false, k: 0, parado: 0, rT: 0, n: V(), ult: V(), dito: null };
  const rel = V(), er = V(), tg = V(), dv = V(), dl = V(), t1 = V(), t2 = V(), qr = Q(), qf = Q(), qFim = Q(), m4 = new THREE.Matrix4(), O = V(), lua = [];
  const largar = () => { o.a = null; o.on = false; o.k = 0; o.parado = 0; };
  // o corpo pequeno mais perto (medido em relação ao alcance de cada um)
  function achar(s) {
    let m = null, mk = 1; const ver = (c, p) => { const k = c.chao ? Math.max(0, s.pos.distanceTo(p) - c.R) / (c.alc - c.R) : s.pos.distanceTo(p) / c.alc; if (k < mk) { mk = k; m = c; } };
    for (const c of fixos) if (!c.vivo || c.vivo()) ver(c, c.pos);
    if (!m && s.livre) { // chão de verdade: mantém a altura em que a nave está, e só se ela não estiver descendo nele
      lua.length = 0; const P = s.P, por = (nome, mesh, R) => { if (R > 4500 * Config.K || !mesh.visible) return; lua.push({ nome, pos: mesh.position, R, min: R + Math.min(R * .03, 120) + 20, alc: R + RJ(R) * 4 + 300, chao: true }); };
      if (!P.vazio && !P.sol) { por(P.nome, P.mesh, P.R); if (P.luas) for (const l of P.luas) if (l.mesh.scale.x > .999) por(l.nome, l.mesh, l.r); }
      for (const c of lua) { t1.copy(s.pos).sub(c.pos).normalize(); if (s.nose.dot(t1) > -.4) ver(c, c.pos); }
    }
    return m;
  }
  function girarTudo(s, r) { for (const q of [s.q, s.lookQ, s.camQ]) q.premultiply(r).normalize(); }
  // s: { dt, pos, prev, q, lookQ, camQ, nose, speed, solto, livre, hiper, P }. Devolve a velocidade nova, ou -1 se não mexeu
  function passo(s) {
    if (doca.f) return passoDoca(s);
    if (s.hiper || !s.ativo) { largar(); return -1; }
    const cmd = s.qIni.angleTo(qFim) > 4e-4 || s.cmd; o.parado = s.solto && !cmd ? o.parado + s.dt : 0;
    const espera = s.livre ? .35 : 1.6; // no olhar livre o mouse só gira a vista; fora dele, espera o piloto largar o comando
    if (!o.a) { if (o.parado > espera) { const c = achar(s); if (c) { o.a = c; o.ult.copy(c.pos); } } if (!o.a) { qFim.copy(s.q); return -1; } }
    const a = o.a; dl.copy(a.pos).sub(o.ult); o.ult.copy(a.pos); let v = -1; const d = s.prev.distanceTo(o.ult);
    if (dl.lengthSq() > 4e6 || (a.chao ? d - a.R > (a.alc - a.R) * 1.25 : d > a.alc * 1.25) || a.vivo && !a.vivo()) { largar(); qFim.copy(s.q); return -1; }
    if (o.parado > espera) {
      rel.copy(s.prev).add(dl).sub(a.pos); const r = Math.max(1, rel.length()); er.copy(rel).multiplyScalar(1 / r);
      if (!o.on) { o.on = true; o.k = 0; o.vira = 4; o.rT = clamp(r, a.min, a.chao ? a.R + (a.alc - a.R) * .8 : a.alc * .8); o.n.crossVectors(er, s.nose); if (o.n.lengthSq() < .02) o.n.crossVectors(er, t1.set(0, 1, 0).applyQuaternion(s.q)); if (o.n.lengthSq() < 1e-4) o.n.set(0, 1, 0); o.n.normalize();
        if (o.dito !== a) { o.dito = a; Boosts.mostrar('em órbita · ' + a.nome + Cena.cmd(' · segure o foguete para sair')); } }
      o.k = Math.min(1, o.k + s.dt / 2.2); const k = o.k * o.k * (3 - 2 * o.k), vO = clamp(o.rT * .06, 14, 60); v = s.speed + (vO - s.speed) * Math.min(1, 1.2 * s.dt);
      tg.crossVectors(o.n, er).normalize(); dv.copy(tg).multiplyScalar(v).addScaledVector(er, clamp((o.rT - r) * .4, -v * .8, v * .8)).normalize().lerp(s.nose, 1 - k).normalize();
      s.pos.copy(a.pos).add(rel).addScaledVector(dv, v * s.dt); const chao = a.chao ? a.R + Math.min(a.R * .02, 40) : a.R * 1.02; /* em u, não em % do raio: na Lua de tamanho real 2% são 52 mil u, e a nave era jogada lá para cima */ if (s.pos.distanceTo(a.pos) < chao) { t1.copy(s.pos).sub(a.pos).setLength(chao); s.pos.copy(a.pos).add(t1); }
      if (o.vira > 0 && !s.fp) { // o corpo estava fora da vista: a câmera vira devagar até ele, uma vez só
        o.vira -= s.dt; t2.copy(a.pos).sub(s.pos).normalize(); t1.set(0, 0, -1).applyQuaternion(s.lookQ); if (t1.dot(t2) > .93) o.vira = 0; else { m4.lookAt(O, t2, t1.set(0, 1, 0).applyQuaternion(s.lookQ)); s.lookQ.slerp(qf.setFromRotationMatrix(m4), Math.min(1, 1.8 * s.dt)); } }
      t1.copy(s.pos).sub(a.pos).normalize(); girarTudo(s, qr.setFromUnitVectors(er, t1)); // a vista e a nave giram com a órbita
      s.nose.set(0, 0, -1).applyQuaternion(s.q); qr.setFromUnitVectors(s.nose, dv); qf.identity().slerp(qr, Math.min(1, 1.6 * k * s.dt)); s.q.premultiply(qf).normalize(); s.nose.set(0, 0, -1).applyQuaternion(s.q);
    } else { o.on = false; if (!a.chao) s.pos.addScaledVector(dl, 1 - suave(a.alc * .5, a.alc * 1.2, d)); } // pilotando em volta: a estação ainda leva a nave junto (luas e planetas já fazem isso na física)
    qFim.copy(s.q); return v;
  }
  // ---------- DOCA: tudo em coordenadas da sede, que anda e gira. Apertou, corta: a nave já aparece presa no berço
  const doca = { f: 0, t: 0, T: 1, lado: 1, cb: null }, g = Absocorp.g, D = Absocorp.DOCA, qA = Q(), pl = V();
  function atracar(pos, cb) { if (doca.f) return; largar(); g.updateMatrixWorld(); doca.lado = g.worldToLocal(pl.copy(pos)).x < 0 ? -1 : 1; doca.f = 1; doca.t = 0; doca.cb = cb; }
  function passoDoca(s) {
    if (!s.ativo || s.hiper) { cancelar(); return -1; }
    const L = doca.lado; doca.t += s.dt; const u = clamp(doca.t / doca.T, 0, 1); let v = 1; pl.copy(D);
    if (doca.f === 1) { doca.f = 2; doca.t = 0; Absocorp.garras(1); s.corte(); AudioFX.pancada && AudioFX.pancada(.35); s.vibra(30); }
    else if (doca.f === 2) { if (doca.t > .06) { doca.f = 3; doca.cb(); } } // dois quadros já no lugar e a pintura abre
    else if (doca.f === 3) { if (s.foguete) { doca.f = 4; doca.t = 0; doca.T = .9; } } // fica presa até o piloto usar o foguete
    else if (doca.f === 4) { pl.y += 5 * suave(.3, 1, u); Absocorp.garras(1 - suave(0, .5, u)); if (u >= 1) { doca.f = 5; doca.t = 0; doca.T = 4; } }
    else { pl.y += 5 + 30 * u * u; pl.x -= L * 330 * u * u; v = 660 * u / doca.T; if (u >= 1) { doca.f = 0; Absocorp.garras(0); v = 60; } }
    g.updateMatrixWorld(); s.pos.copy(pl).applyMatrix4(g.matrixWorld);
    m4.lookAt(O, t1.set(-L, 0, 0), t2.set(0, 1, 0)); s.q.copy(qA.setFromRotationMatrix(m4).premultiply(g.quaternion)); s.nose.set(0, 0, -1).applyQuaternion(s.q);
    if (doca.f === 2 && !doca.t) { s.camQ.copy(s.q); s.prev.copy(s.pos); } s.lookQ.copy(s.camQ); qFim.copy(s.q); return v;
  }
  function cancelar() { doca.f = 0; Absocorp.garras(0); Absocorp.luzes(0); }
  return { passo, atracar, cancelar, zerar() { cancelar(); largar(); }, get atracando() { return doca.f; }, get presa() { return doca.f === 3; }, get saindo() { return doca.f > 3; }, get on() { return o.on; }, get corpo() { return o.a && o.a.nome; } };
})();
