'use strict';
/* ============================================================
   MÓDULO: Altura — a primeira vista da Terra de cima
   Subindo com o foguete preso, a câmera se inclina aos poucos e o horizonte não sai mais da tela: vê-se a curva nascer embaixo da nave.
   Na Terra, depois do ar, a subida acelera até uns 450 km (cerca de 13 s) antes de a dobra poder se formar. Soltar o foguete e apertar de novo pula isso.
   Junto: o som de fora some, um fôlego do piloto, a música "altura" (fá maior, a única clara do jogo) e a tela limpa.
   Nada se move em volta do jogador e nenhum comando muda: só a câmera de fora olha mais para baixo. Solto o foguete, a vista fica; mexendo nela, ela segue de onde está.
   ============================================================ */
const Altura = (() => {
  const { clamp, suave } = Utils, V = () => new THREE.Vector3(), f = V(), eixo = V(), qr = new THREE.Quaternion(), qv = new THREE.Quaternion(), qAnt = new THREE.Quaternion(), GR = Math.PI / 180;
  const TETO = 680000, AR = 4200, RITMO = .38; // u: fim da subida, saída do ar · por segundo: a altura cresce nessa proporção
  const o = { k: 0, off: 0, fov: 0, silencio: 0, sobe: false, musica: false }; let on = false, tela = false, folego = false, somT = 0, solta = false;
  // s: dt, terra, alt, sc, up (nariz para cima, -1 a 1), hiper, boost, olhar (olhar livre), fp, ok (voo comum, sem cena), R
  function quadro(s) {
    const { dt } = s; if (dt <= 0) return; const sobeu = s.ok && !s.hiper && s.sc > .5 && s.up > .2 && s.alt > 500;
    if (sobeu) on = true; else if (!s.ok || s.hiper || s.alt < 900 || !s.olhar && !(s.sc > .1 && s.up > .05)) on = false; // soltou lá em cima: a vista fica
    o.sobe = !!s.terra && sobeu && s.alt < TETO; o.k += ((on ? suave(600, 9000, s.alt) : 0) - o.k) * Math.min(1, dt * (on ? .9 : 1.6)); if (o.k < .001) o.k = 0;
    const alto = s.terra && !s.hiper && s.ok && s.alt > AR; o.silencio += ((on && s.terra ? suave(AR, 30000, s.alt) : 0) - o.silencio) * Math.min(1, dt * 1.2);
    // a música começa ainda no ar, para chegar ao auge quando a curva aparece, e fica um bom tempo se o piloto ficar olhando
    if (on && s.terra && s.alt > 2200) somT = 40; else somT = s.hiper || !s.ok || s.alt < 1500 ? 0 : Math.max(0, somT - dt); o.musica = somT > 0;
    if (alto && on && s.alt > 60000 && !folego) { folego = true; AudioFX.miudo('respiro'); } if (s.alt < 3000) folego = false;
    const limpa = on && s.terra && s.alt > AR && !solta; if (limpa !== tela) { tela = limpa; document.body.classList.toggle('altura', tela); }
  }
  // supercruzeiro acima do ar: a velocidade é uma fração da altura, então a Terra encolhe num ritmo constante, sem tranco
  const ritmo = (alt, sc) => o.sobe ? sc * RITMO * alt * suave(3600, 9000, alt) : 0;
  // passando da vertical, o lado do eixo se invertia de um quadro para o outro e a câmera virava de cabeça para baixo. Agora ele é contínuo:
  // perto da vertical vale o lado direito da nave; subindo além dela, o ângulo passa de 90° em vez de voltar; se a nave ficou mesmo de costas, a vista volta a zero antes de trocar de lado
  const eS = V(), eD = V(); let lado = 1, valeS = false;
  function eixoLiso(q, radial, dt) {
    eD.set(1, 0, 0).applyQuaternion(q).addScaledVector(radial, -eD.dot(radial)); eixo.crossVectors(f, radial); const n = eixo.length(); if (n > 1e-4) eixo.multiplyScalar(1 / n); const firme = suave(.12, .5, n);
    if (!valeS || !o.off) { lado = 1; if (n < .5 && eixo.dot(eD) < 0) lado = -1; } else if (n > .12 && f.dot(radial) > .5) lado = eixo.dot(eS) < 0 ? -1 : 1;
    if (eD.lengthSq() > .01) eD.normalize(); else if (valeS) eD.copy(eS); else eD.copy(eixo); if (valeS && o.off && eD.dot(eS) < 0) eD.negate();
    eixo.multiplyScalar(lado * firme).addScaledVector(eD, 1 - firme); eixo.addScaledVector(f, -eixo.dot(f)); if (eixo.lengthSq() < 1e-6) return false; eixo.normalize();
    if (valeS && o.off) eS.lerp(eixo, Math.min(1, dt * 5)); else eS.copy(eixo); if (eS.lengthSq() < 1e-6) eS.copy(eixo); eS.normalize(); valeS = true; return true;
  }
  // vista de fora: gira q para baixo até o horizonte caber, sem inclinar de lado. Devolve q (sem mudar) quando não há o que fazer
  function vista(q, radial, alt, R, dt, olhar, mira) {
    let alvo = 0; f.set(0, 0, -1).applyQuaternion(q);
    const mexeu = olhar && dt > 0 && q.angleTo(qAnt) / dt > .12; qAnt.copy(q); if (!olhar) solta = false; // o passeio sozinho da câmera (contempla.js) é bem mais lento que isso
    if (mexeu && !solta) { solta = true; if (o.off && valeS) { qr.setFromAxisAngle(eS, -o.off); q.premultiply(qr); mira.premultiply(qr); qAnt.copy(q); o.off = 0; return q; } } // pegou a vista: ela continua de onde está
    if (!(o.k > 0 || o.off)) { valeS = false; return q; } if (!eixoLiso(q, radial, dt)) return q; const deCostas = lado < 0 && f.dot(radial) < .5; // girou por cima e já desceu do outro lado
    if (o.k > 0 && !deCostas) { const h = Math.max(0, alt), e = Math.asin(clamp(f.dot(radial), -1, 1)), g = (lado < 0 ? Math.PI - e : e) + Math.acos(clamp(R / (R + h), -1, 1)); alvo = clamp(Math.min(g - 17 * GR, Math.max(35 * GR, g - 33 * GR)), 0, 66 * GR); } // o nariz fica no alto da tela; só na subida quase reta ele sai dela
    o.off += ((solta ? 0 : alvo * o.k) - o.off) * Math.min(1, dt * 1.8); if (o.off < 1e-3) o.off = 0; o.fov = 14 * clamp(o.off / (35 * GR), 0, 1);
    if (!o.off) return q;
    return qv.copy(q).premultiply(qr.setFromAxisAngle(eS, -o.off));
  }
  return Object.assign(o, { quadro, vista, ritmo, TETO, _: () => ({ on, k: +o.k.toFixed(2), off: +(o.off / GR).toFixed(1), musica: o.musica, sil: +o.silencio.toFixed(2) }) });
})();
