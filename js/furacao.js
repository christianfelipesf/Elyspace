'use strict';
/* ============================================================
   MÓDULO: Furacao — as tempestades que nunca param: a Grande Mancha de Júpiter, as menores de Saturno e Netuno e a da Terra (lugar sorteado em meteo.js)
   O desenho girando no planeta é de planetas.js (FURACOES guarda lugar, raio e giro). Aqui: o vento, o olho e a parede de nuvens.
   VENTO: arrasta em círculo e um pouco para dentro; cresce até a parede do olho. OLHO: ar parado e céu aberto. Acima das nuvens, nada.
   O foguete vence o vento com folga. Raios caem mais (raios.js) e a nave sente como vendaval (adapta.js).
   ============================================================ */
const Furacao = (() => {
  const V = () => new THREE.Vector3(), { suave, clamp } = Utils, N = Cena.cru ? 84 : Cena.lite ? 110 : 190, rd = (a, b) => a + Math.random() * (b - a);
  const w = NuvLeve.novo(N), n = V(), F = V(), a = V(), b = V(), e1 = V(), e2 = V(), C0 = V(), qa = new THREE.Quaternion(), qg = new THREE.Quaternion(), m4 = new THREE.Matrix4();
  const res = { k: 0, olho: 0, perto: 0, puxa: V(), nome: '' }; let P0 = null, D = null, D0 = null, giro = 0;
  // parede: anéis de nuvem que se abrem para cima, e dois braços em espiral por fora
  function montar(P) {
    const R = P.R, o = D.olho; F.set(...D.dir).normalize(); e1.set(0, 1, 0).cross(F).normalize(); e2.crossVectors(F, e1); const par = Math.floor(N * .68);
    for (let i = 0; i < N; i++) {
      let r, h, s, q; if (i < par) { const l = i % 4; q = i / par * 6.283 * 7 + rd(-.08, .08); h = 110 + l * o * .24 + rd(-40, 40); r = o * (1.12 + l * .2) + rd(-.05, .05) * o; s = o * (.2 + l * .035) * rd(.85, 1.2); } else { const t = (i - par) / (N - par), br = i & 1; q = br * 3.1416 - t * 4.6 + rd(-.12, .12); r = o * (1.75 + t * 3.2); h = 190 + rd(0, 160); s = o * .24 * rd(.7, 1.25); }
      const x = r / R; a.copy(F).multiplyScalar(Math.cos(x)).addScaledVector(e1, Math.cos(q) * Math.sin(x)).addScaledVector(e2, Math.sin(q) * Math.sin(x)).multiplyScalar(R + h).addScaledVector(F, -R); w.P.array.set([a.x, a.y, a.z], i * 3); w.S.array.set([s * (Cena.cru ? 2.6 : 1.5), Math.random(), clamp(h / (o * .9), 0, 1), h], i * 4);
    }
    w.P.needsUpdate = w.S.needsUpdate = true; w.g.instanceCount = N; D0 = D; w.u.uAnc.value.copy(F).multiplyScalar(R); /* medida do olho, não do centro do mundo: na escala real tremeria */ w.u.uRa.value = D.olho * 7; w.u.uTom.value.set(...D.tom);
  }
  function atualizar(dt, P, pos, alt, ativo) {
    res.k = res.olho = res.perto = 0; res.puxa.set(0, 0, 0); const Dn = P && !P.morre && Planetas.FURACOES[P.nome]; if (!Dn || !ativo || alt > 9000) { w.m.visible = false; return; }
    D = Dn; if (P0 !== P || D0 !== D) { P0 = P; montar(P); } const me = P.mesh.quaternion ? P.mesh : Espaco.terra; giro = (giro + dt * D.vento / (D.olho * 1.3)) % 6.283185;
    n.copy(pos).sub(me.position).normalize(); F.set(...D.dir).normalize(); qg.setFromAxisAngle(F, giro); w.u.uQ.value.setFromMatrix4(m4.makeRotationFromQuaternion(qa.copy(me.quaternion).multiply(qg))); F.applyQuaternion(me.quaternion);
    const c = n.dot(F), d = c > 0 ? Math.acos(Math.min(1, c)) * P.R : 1e9, RT = D.r * P.R, baixo = suave(2600, 1200, alt); // d: distância ao centro, rente ao planeta
    w.u.uUp.value.copy(n); w.u.uK.value = suave(8500, 4500, alt); w.u.uSol.value.copy((me.material.uniforms || w.u).uSol.value); w.m.position.copy(me.position).addScaledVector(F, P.R); w.m.visible = d < D.olho * 12;
    if (d > RT * 1.1) return; res.nome = P.nome; res.perto = baixo * suave(RT * 1.1, RT * .7, d); res.olho = baixo * suave(D.olho * 1.05, D.olho * .7, d);
    const k = res.k = res.perto * suave(D.olho * .75, D.olho * 1.15, d) * (.45 + .55 * suave(RT * .8, D.olho * 1.6, d)); if (k < .01) return;
    a.copy(n).addScaledVector(F, -c).addScaledVector(n, 0); a.addScaledVector(n, -a.dot(n)).normalize(); b.crossVectors(n, a); res.puxa.copy(b).multiplyScalar(D.vento * k).addScaledVector(a, -9 * k); // em volta, e um pouco para dentro
  }
  return { atualizar, estado: res, parede: w };
})();
