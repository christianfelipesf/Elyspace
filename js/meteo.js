'use strict';
/* ============================================================
   MÓDULO: Meteo — o mapa do tempo da Terra
   Cada lugar tem o seu: céu limpo, nublado, chuva, ventania. As regiões têm uns 18 mil u, andam devagar com o vento e não seguem a nave:
   dá para ver de longe a nuvem escura, entrar na chuva e sair do outro lado. No deserto quase não chove.
   FURACÃO: um de cada vez, parado sobre o mar a 35–70 mil u de onde se voa (furacao.js faz o vento, o olho e a parede).
   v: "umidade" do lugar, 0..1 · nub e chu saem dela, então toda chuva tem nublado em volta
   ============================================================ */
const Meteo = (() => {
  const S = Utils.suave, vn = Mundos.vn3, R = Config.terraR, F = R / 18000, FV = R / 26000, d = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), g = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  let o = Math.random() * 500, pronto = false, baixo = false; const ult = new THREE.Vector3(); let espera = 0; const fur = new THREE.Vector3(), LF = 9000, aqui = { v: 0, nub: 0, chu: 0, ven: 0, grad: g };
  const bruto = (x, y, z) => { let v = .65 * vn(x * F + o, y * F + 9, z * F) + .35 * vn(x * F * 3.1 + o * 1.7, y * F * 3.1, z * F * 3.1 + 5); if (v > .46) v -= .3 * S(.5, .7, Planetas.campoTerra(x, y, z).u); if (Planetas.FURACOES.Terra) { const l = Math.sqrt((x - fur.x) ** 2 + (y - fur.y) ** 2 + (z - fur.z) ** 2) * R; v = Math.max(v, .95 - .5 * S(LF * .5, LF * 1.7, l)); } return v; };
  const nub = v => S(.5, .66, v), chu = v => S(.63, .78, v), ven = (x, y, z) => S(.6, .8, vn(x * FV + 40, y * FV + o * .7, z * FV));
  function furacao(c) { // procura mar em volta; sem mar por perto, não há furacão
    e1.set(0, 1, 0).cross(c).normalize(); e2.crossVectors(c, e1); for (let i = 0; i < 40; i++) { const q = Math.random() * 6.283, l = (35000 + Math.random() * 35000) / R; a.copy(c).addScaledVector(e1, Math.cos(q) * l).addScaledVector(e2, Math.sin(q) * l).normalize(); if (Planetas.alturaTerra(a.x, a.y, a.z) > 0 || Pista.perto && Pista.perto(a)) continue; fur.copy(a); Planetas.FURACOES.Terra = { dir: [a.x, a.y, a.z], r: LF / R, olho: 620, vento: 36, cor: [1, 1, 1], tom: [.6, .64, .72] }; return; }
    Planetas.FURACOES.Terra = null;
  }
  // c: direção da câmera a partir do centro da Terra
  function passo(dt, c) {
    o += dt * 6 / 18000; if ((espera -= dt) > 0) return aqui; espera = .4; const { x, y, z } = d.copy(c).normalize(), em = c.length() - R < 3000; if (em && baixo && ult.distanceTo(d) * R > 2e5) pronto = false; /* mudou de lugar de uma vez (nova partida) */ baixo = em; ult.copy(d);
    if (!pronto) { pronto = true; for (let i = 0; i < 40 && (nub(bruto(x, y, z)) > .02 || ven(x, y, z) > .1); i++) o = Math.random() * 500; } // a partida começa com tempo bom
    if (!Planetas.FURACOES.Terra || fur.distanceTo(d) * R > 6e5) furacao(d);
    const v = aqui.v = bruto(x, y, z), h = 1500 / R; aqui.nub = nub(v); aqui.chu = chu(v); aqui.ven = ven(x, y, z);
    e1.set(0, 1, 0).cross(d).normalize(); e2.crossVectors(d, e1); a.copy(d).addScaledVector(e1, h); b.copy(d).addScaledVector(e2, h); g.copy(e1).multiplyScalar((bruto(a.x, a.y, a.z) - v) / 1500).addScaledVector(e2, (bruto(b.x, b.y, b.z) - v) / 1500); return aqui;
  }
  return { passo, aqui, em: bruto, nub, chu, ven, furacao: fur };
})();
