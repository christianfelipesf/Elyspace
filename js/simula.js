'use strict';
/* ============================================================
   MÓDULO: Simula — jogabilidade de simulador (Configurações → Controles → "Modo simulador"). Só teclado, mouse e controle.
   Potência: Shift sobe, Ctrl (ou X) desce, roda do mouse ajusta. Com ela no zero e a nave devagar, continuar no Ctrl pousa. Na dobra, qualquer redução sai dela. Ela fica onde foi deixada; no fim do curso liga o turbo.
   Nave: W/S nariz, A/D inclinam as asas (inclinada, ela curva), Q/E leme. O mouse só olha em volta (B volta para a frente).
   Pouca velocidade no ar: estol. As asas param de segurar, o nariz cai e a nave desce até ganhar velocidade de novo.
   Aqui ficam potência, estol e câmera; quem aplica é game.js. A barra só muda na página quando o número muda.
   ============================================================ */
const Simula = (() => {
  const VEST = 38, VCRU = 135, e = { gas: 0, queda: 0, estol: false }, qo = new THREE.Quaternion(), eo = new THREE.Euler(0, 0, 0, 'YXZ');
  let yaw = 0, pit = 0, ys = 0, ps = 0, ocio = 0, el = null, barra, txt, antes = '', visto = null, chao = null;
  const por = v => { e.gas = Utils.clamp(v, 0, 1); };
  function painel(on) {
    if (on !== visto) { visto = on; document.body.classList.toggle('sim', on); if (on && !el) { el = document.createElement('div'); el.id = 'gas'; el.innerHTML = '<i><u></u></i><b></b>'; barra = el.querySelector('u'); txt = el.querySelector('b'); document.body.appendChild(el); } }
    if (!on) return; const n = Math.round(e.gas * 50) * 2, k = n + (e.estol ? 'e' : ''); if (k === antes) return; antes = k;
    barra.style.transform = 'scaleY(' + n / 100 + ')'; txt.textContent = e.estol ? 'ESTOL' : n >= 100 ? 'TURBO' : n + '%'; el.className = e.estol ? 'estol' : n >= 100 ? 'turbo' : '';
  }
  return {
    e, painel, VCRU,
    get turbo() { return e.gas >= .999; },
    comandos(dt, sobe, desce, noChao) {
      if (chao !== noChao) { if (noChao) { por(0); e.queda = 0; e.estol = false; } else if (e.gas < .6) por(.6); chao = noChao; } // pousou: motor em marcha lenta · decolou (também pelo foguete): segue com força
      if (sobe && !desce) por(e.gas + .42 * dt); if (desce && !sobe) por(Math.min(e.gas, .97) - .5 * dt);
    },
    roda(d) { por(Utils.clamp(e.gas - Math.sign(d) * .05, 0, 1)); },
    olhar(dx, dy) { yaw -= dx; pit = Utils.clamp(pit - dy, -1.35, 1.2); ocio = 0; if (Math.abs(yaw) > Math.PI) { const v = Math.sign(yaw) * 6.2832; yaw -= v; ys -= v; } },
    por, frente() { yaw = pit = 0; },
    vista(q, dt) { // câmera em volta da nave; parada há um tempo, volta sozinha para trás dela
      ocio += dt; if (ocio > 3.5) { const k = Math.exp(-1.6 * dt); yaw *= k; pit *= k; } const k = 1 - Math.exp(-18 * dt); ys += (yaw - ys) * k; ps += (pit - ps) * k;
      return q.multiply(qo.setFromEuler(eo.set(ps, ys, 0)));
    },
    // velocidade que o motor sustenta: no ar há arrasto (menos com o motor fraco: ela plana); no vácuo ela só acompanha a potência
    motor(v, dt, rho, livre, freia) { const ar = Math.min(1, rho * 1.5), k = livre ? .5 : (.1 + .25 * e.gas) * (.35 + .65 * ar) + (freia ? .25 : 0); return v + (e.gas * (livre ? 170 : VCRU) - v) * Math.min(1, k * dt); },
    // devolve quanto o nariz cai (rad/s); e.queda é a velocidade com que ela afunda
    estolar(v, dt, vale, grav) {
      const f = vale ? Utils.clamp((VEST - v) / VEST, 0, 1) : 0; if (f > .08) e.queda = Math.min(75, e.queda + grav * 1.7 * f * dt); else e.queda *= Math.exp(-1.8 * dt); if (e.queda < .05) e.queda = 0;
      const a = e.estol; e.estol = e.estol ? f > .02 : f > .12; if (e.estol && !a) Boosts.mostrar('estol · baixe o nariz e dê potência'); return e.estol ? .25 + .9 * f : 0;
    },
  };
})();
