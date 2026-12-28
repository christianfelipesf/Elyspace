'use strict';
/* ============================================================
   MÓDULO: Simula — jogabilidade de simulador (Configurações → Controles → "Modo simulador"). Só teclado, mouse e controle.
   Potência: Shift sobe, Ctrl (ou X) desce, roda do mouse ajusta. Com ela no zero e a nave devagar, continuar no Ctrl pousa. Na dobra, qualquer redução sai dela. Ela fica onde foi deixada; no fim do curso liga o turbo.
   Nave: W/S nariz, A/D inclinam as asas (inclinada, ela curva), Q/E leme. Mouse: a nave segue a mira (Y liga e desliga); com o botão direito segurado, ou sem a mira, ele só olha em volta (B volta para a frente).
   Pouca velocidade no ar: estol. As asas param de segurar, o nariz cai e a nave desce até ganhar velocidade de novo.
   SÓ NO PC (PC): comando gradual, força G (limite de curva, perda de velocidade, visão escurecendo), trem/flaps/freio na mão e joystick de voo (hotas.js). No celular o modo segue como era.
   Aqui ficam potência, estol e câmera; quem aplica é game.js. A barra só muda na página quando o número muda.
   ============================================================ */
const Simula = (() => {
  const PC = !Cena.coarse, VEST = 56, VCRU = 220, GU = 20 /* v·w que dá 1 G */, e = { gas: 0, queda: 0, estol: false, g: 1, vis: 0, apagou: false, freio: false, flap: 0 }, qo = new THREE.Quaternion(), eo = new THREE.Euler(0, 0, 0, 'YXZ');
  const vest = () => VEST * (1 - .16 * e.flap), V = () => new THREE.Vector3(), Z0 = V(), Y1 = new THREE.Vector3(0, 1, 0), X1 = new THREE.Vector3(1, 0, 0), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  let yaw = 0, pit = 0, ys = 0, ps = 0, ocio = 0, el = null, barra, txt, inf, veu = null, antes = '', visto = null, chao = null, lib = 0;
  const por = v => { e.gas = Utils.clamp(v, 0, 1); };
  function painel(on) {
    if (on !== visto) { visto = on; document.body.classList.toggle('sim', on); if (on && !el) { el = document.createElement('div'); el.id = 'gas'; el.innerHTML = '<div></div><i><u></u></i><b></b>'; inf = el.firstChild; barra = el.querySelector('u'); txt = el.querySelector('b'); document.body.appendChild(el); if (PC) { veu = document.createElement('div'); veu.id = 'gveu'; document.body.appendChild(veu); } }
      if (!on) { soltaMira(); e.g = 1; e.vis = 0; e.apagou = e.freio = false; e.flap = 0; } if (veu) pintaVeu(); }
    if (!on) return; const n = Math.round(e.gas * 50) * 2, t = !PC ? '' : [Math.abs(e.g - 1) > .35 ? e.g.toFixed(1) + ' G' : '', Pouso.e.mao || Pouso.solo ? 'TREM' : '', e.flap ? 'FLAP ' + e.flap : '', e.freio ? 'FREIO' : ''].filter(Boolean).join('|'), k = n + (e.estol ? 'e' : '') + t; if (veu) pintaVeu(); if (k === antes) return; antes = k; if (inf.dataset.t !== t) { inf.dataset.t = t; inf.replaceChildren(...t.split('|').filter(Boolean).map(x => { const s = document.createElement('span'); s.textContent = x; return s; })); inf.classList.toggle('forte', e.g > 6.5 || e.g < -2); }
    barra.style.transform = 'scaleY(' + n / 100 + ')'; txt.textContent = e.estol ? 'ESTOL' : n >= 100 ? 'TURBO' : n + '%'; el.className = e.estol ? 'estol' : n >= 100 ? 'turbo' : '';
  }
  // ---------- FORÇA G: a visão fecha acima de 6 G e avermelha abaixo de -2; no fim, o piloto apaga e só volta a puxar quando a visão volta
  let veuA = ''; function pintaVeu() { const a = Math.round(e.vis * 40) / 40, k = a + (e.g < 0 ? 'v' : ''); if (k === veuA) return; veuA = k; veu.style.opacity = a <= 0 ? 0 : Math.min(1, .25 + a); veu.style.background = e.g < 0 && !e.apagou ? 'radial-gradient(circle,rgba(150,0,0,' + a * .45 + ') 0%,rgba(120,0,0,.85) 100%)' : 'radial-gradient(circle,rgba(0,0,0,' + Math.max(0, a - .55) * 2.1 + ') ' + Math.round(55 * (1 - a)) + '%,rgba(0,0,0,.96) ' + Math.round(110 - 55 * a) + '%)'; }
  // COMANDO: o que a mão pede (-1 a 1) vira giro aos poucos, como numa nave com peso; devagar demais, as asas respondem pouco
  const c = { r: 0, n: 0, l: 0 };
  // o: rl, nz, lm (pedidos) · v · ar (perto de um mundo, com ar) · cima (nariz para cima × gravidade) · curva (rad/s da curva da inclinação) · w (rad/s de nz = 1)
  function comandar(dt, o) {
    const f = o.ar ? Utils.clamp(o.v / 110, .3, 1) : 1, vai = (a, b, t) => a + (b - a) * (1 - Math.exp(-dt / t)); let nz = o.nz;
    if (o.ar) { const v = Math.max(20, o.v), mais = e.apagou ? 2.5 : Math.min(9, .6 + 1.2 * (v / vest()) ** 2), menos = e.apagou ? 1 : 3.2, ja = o.cima + o.curva * v / GU; nz = Utils.clamp(nz * o.w, (-menos - ja) * GU / v, Math.max(.4, mais - ja) * GU / v) / o.w; } // ja: o peso e a curva da inclinação já contam no limite
    c.r = vai(c.r, o.rl * f, o.rl ? .2 : .13); c.n = vai(c.n, nz, nz ? .22 : .15); c.l = vai(c.l, o.lm * f, .28); if (Math.abs(c.r) < .002) c.r = 0; if (Math.abs(c.n) < .002) c.n = 0; if (Math.abs(c.l) < .002) c.l = 0;
    const g = o.ar ? o.cima + (c.n * o.w + o.curva) * o.v / GU : 1; e.g += (g - e.g) * (1 - Math.exp(-7 * dt));
    e.vis = Utils.clamp(e.vis + (e.g > 6 ? (e.g - 6) * .13 : e.g < -2 ? (-2 - e.g) * .3 : -.4) * dt, 0, 1); if (e.vis >= 1 && !e.apagou) { e.apagou = true; Boosts.mostrar('força G demais · alivie o manche'); } if (e.apagou && e.vis < .45) e.apagou = false;
    return c;
  }
  // ---------- MIRA DO MOUSE: o jogador aponta, a nave inclina as asas, puxa o nariz e nivela sozinha ao chegar
  const mQ = new THREE.Quaternion(), mS = new THREE.Quaternion(), qU = new THREE.Quaternion(), qa = new THREE.Quaternion(), m4 = new THREE.Matrix4(), mD = V(), a = V(), nz0 = V(), P1 = { rl: 0, nz: 0, lm: 0 }; let mira = false, dxA = 0, dyA = 0, parado = 9, elM, elN;
  function soltaMira() { mira = false; dxA = dyA = 0; if (elM) elM.hidden = elN.hidden = true; }
  // vale: mouse no comando · perto: há "para cima" (up) · mao: tecla ou manche mexendo, a mira acompanha o nariz · puxado: portal ou anel guiando
  function pilotar(dt, vale, q, up, perto, mao, fp, puxado) {
    P1.rl = P1.nz = P1.lm = 0; if (!vale) { if (mira) soltaMira(); return P1; } nz0.set(0, 0, -1).applyQuaternion(q); if (!mira || q.angleTo(qU) > .6) { mira = true; /* salto, portal, recomeço: a mira velha não vale */ mQ.copy(q); mS.copy(q); yaw = pit = 0; }
    parado = dxA || dyA ? 0 : parado + dt; mD.set(0, 0, -1).applyQuaternion(mQ);
    if (perto) { const el = Math.asin(Utils.clamp(mD.dot(up), -1, 1)); mQ.premultiply(qa.setFromAxisAngle(up, -dxA)).multiply(qa.setFromAxisAngle(X1, Utils.clamp(el - dyA, -1.4, 1.4) - el)); } else mQ.multiply(qa.setFromAxisAngle(Y1, -dxA)).multiply(qa.setFromAxisAngle(X1, -dyA)); dxA = dyA = 0;
    if (mao) { mQ.slerp(q, 1 - Math.exp(-9 * dt)); parado = 0; } else if (puxado && parado > .6 && mD.angleTo(nz0) < .12) mQ.slerp(q, 1 - Math.exp(-3 * dt));
    mD.set(0, 0, -1).applyQuaternion(mQ); if (fp) { const an = Math.acos(Utils.clamp(mD.dot(nz0), -1, 1)); if (an > .36) mD.lerp(nz0, 1 - .36 / an).normalize(); } // na cabine a mira fica sempre no vidro
    if (perto || fp) { a.copy(perto ? up : a.set(0, 1, 0).applyQuaternion(q)); if (Math.abs(mD.dot(a)) < .995) mQ.setFromRotationMatrix(m4.lookAt(Z0, mD, a)); } mQ.normalize();
    qU.copy(q); if (mao) return P1;
    a.copy(mD).applyQuaternion(qa.copy(q).invert()); const x = a.x, y = a.y, off = Math.acos(Utils.clamp(-a.z, -1, 1)); let quer, rola;
    if (perto) { // inclinação pelo erro de rumo; no fim da curva ela volta a zero sozinha
      const n1 = nz0.dot(up), m1 = mD.dot(up), hz = Math.sqrt(Math.max(1e-4, (1 - n1 * n1) * (1 - m1 * m1))), er = Math.atan2(-up.dot(a.crossVectors(nz0, mD)), nz0.dot(mD) - n1 * m1) * Math.min(1, hz * 3);
      quer = Utils.clamp(er * 2.4, -1.35, 1.35); const inc = a.set(1, 0, 0).applyQuaternion(q).dot(up), be = Math.atan2(-inc, a.set(0, 1, 0).applyQuaternion(q).dot(up)); rola = wrap(quer - be);
    } else rola = off > .1 ? Math.atan2(x, y) * Math.min(1, off * 3) : 0;
    P1.rl = Utils.clamp(-rola * 1.9, -1, 1); P1.nz = Utils.clamp((off > 1.5 ? 1 : y * 3.4) * (perto ? 1 : Math.max(.15, Math.cos(rola))), -.7, 1); P1.lm = Utils.clamp(-x * 1.6, -.7, .7); return P1;
  }
  const poe = (el, cam, pos, d) => { a.copy(cam.position).addScaledVector(d, 900).project(cam); const f = mD.set(0, 0, -1).applyQuaternion(cam.quaternion).dot(d) > .05; el.hidden = !f; if (f) el.style.transform = `translate(${((a.x + 1) * innerWidth / 2).toFixed(1)}px,${((1 - a.y) * innerHeight / 2).toFixed(1)}px)`; }, dM = V();
  function marcas(cam, pos, nose, ver) { // círculo: a mira · cruz: para onde o nariz aponta
    if (!mira || !ver) { if (elM && !elM.hidden) elM.hidden = elN.hidden = true; return; } if (!elM) { elM = document.createElement('div'); elM.id = 'mirS'; elN = document.createElement('div'); elN.id = 'narS'; document.body.append(elM, elN); }
    poe(elM, cam, pos, dM.set(0, 0, -1).applyQuaternion(mQ)); poe(elN, cam, pos, nose);
  }
  return {
    e, painel, VCRU, PC, comandar, pilotar, marcas, vest, get mirando() { return mira; }, mirar(dx, dy) { dxA += dx; dyA += dy; },
    // o que a curva e o que está pendurado na nave custam (u/s²)
    arrasto(v, boost) { const n = Math.max(0, Math.abs(e.g) - 1); return Math.min(55, .38 * n * n * (boost ? 2.2 : 1)) + (e.freio ? 8 + .24 * v : 0) + (Pouso.e.trem * .022 + e.flap * .02) * v; },
    flaps() { e.flap = (e.flap + 1) % 3; Boosts.mostrar(e.flap ? 'flaps ' + e.flap : 'flaps recolhidos'); AudioFX.encaixe(1, true); },
    get turbo() { return e.gas >= .999; },
    comandos(dt, sobe, desce, noChao) {
      if (chao !== noChao) { if (noChao) { por(0); e.queda = 0; e.estol = false; } else if (e.gas < .6) por(.6); chao = noChao; } // pousou: motor em marcha lenta · decolou (também pelo foguete): segue com força
      if (sobe && !desce) por(e.gas + .42 * dt); if (desce && !sobe) por(Math.min(e.gas, .97) - .5 * dt);
    },
    roda(d) { por(e.gas - d * .05); },
    olhar(dx, dy) { yaw -= dx; pit = Utils.clamp(pit - dy, -1.35, 1.2); ocio = 0; if (Math.abs(yaw) > Math.PI) { const v = Math.sign(yaw) * 6.2832; yaw -= v; ys -= v; } },
    por, frente() { yaw = pit = 0; mira = false; },
    vista(q, dt) { // câmera em volta da nave; parada há um tempo, volta sozinha para trás dela
      if (mira) { mS.slerp(mQ, 1 - Math.exp(-18 * dt)); q.copy(mS); }
      ocio += dt; if (ocio > (mira ? .15 : 3.5)) { const k = Math.exp((mira ? -7 : -1.6) * dt); yaw *= k; pit *= k; } const k = 1 - Math.exp(-18 * dt); ys += (yaw - ys) * k; ps += (pit - ps) * k;
      return q.multiply(qo.setFromEuler(eo.set(ps, ys, 0)));
    },
    // velocidade que o motor sustenta: no ar há arrasto (menos com o motor fraco: ela plana); no vácuo ela só acompanha a potência
    motor(v, dt, rho, livre, freia) { const ar = Math.min(1, rho * 1.5), k = livre ? .5 : (.1 + .25 * e.gas) * (.35 + .65 * ar) + (freia ? .25 : 0); return v + (e.gas * (livre ? 320 : VCRU) - v) * Math.min(1, k * dt); },
    // devolve quanto o nariz cai (rad/s); e.queda é a velocidade com que ela afunda
    estolar(v, dt, vale, grav) {
      const f = vale ? Utils.clamp((vest() - v) / vest(), 0, 1) : 0; if (f > .08) e.queda = Math.min(75, e.queda + grav * 1.7 * f * dt); else e.queda *= Math.exp(-1.8 * dt); if (e.queda < .05) e.queda = 0;
      const a = e.estol; e.estol = e.estol ? f > .02 : f > .12; if (e.estol && !a) Boosts.mostrar('estol · baixe o nariz e dê potência'); return e.estol ? .25 + .9 * f : 0;
    },
  };
})();
