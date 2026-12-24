'use strict';
/* ============================================================
   MÓDULO: Passagem — o que se ouve e se sente quando outra nave passa perto.
   Quem desenha uma nave avisa a cada quadro: Passagem.ouvir(objeto, posição, forma). As mais próximas ganham um motor contínuo
   (o tom sobe ao chegar e cai ao se afastar, o som vai de um ouvido ao outro); no ponto mais perto vêm o vento, a tremida e a vibração.
   Viatura com a sirene ligada: Passagem.sirene(objeto, posição).
   ============================================================ */
const Passagem = (() => {
  const { clamp } = Utils, VOZES = Cena.coarse ? 2 : 3, ALC = 520, PERTO = 300, d0 = new THREE.Vector3(), dir = new THREE.Vector3();
  // tom do motor (Hz) e corpo do som (0 = zumbido limpo dos outros povos, 1 = jato)
  const TOM = { cargueiro: [46, 1.3], onibus: [84, 1], corredor: [150, 1], viatura: [118, 1], disco: [196, .15], foice: [132, .3], agulha: [262, .12], caca: [112, 1.3], rival: [140, 1] };
  const perto = []; let sirD = 1e9, sirP = 0, cam = null, eu = null, n = 0, cool = 0, vibrar = null, dtA = 0;
  function comecar(s, dt) { cam = s.cam; eu = s.pos; dtA = dt; n++; perto.length = 0; sirD = 1e9; cool -= dt; }
  function lado(p) { dir.set(1, 0, 0).applyQuaternion(cam.quaternion); return clamp(d0.copy(p).sub(cam.position).normalize().dot(dir), -1, 1); }
  function ouvir(o, p, forma) {
    if (!(dtA > 0)) return; const d = p.distanceTo(eu); if (d > ALC) { o.pD = undefined; return; }
    if (o.pN !== n - 1 || o.pD === undefined) { o.pD = d; o.pV = 0; o.pM = 1e9; } const v = (d - o.pD) / dtA; if (Math.abs(v) < 900) o.pV += (v - o.pV) * Math.min(1, dtA * 6); o.pD = d; o.pN = n; o.pP = lado(p); o.pF = forma; perto.push(o);
    if (d < o.pM) { o.pM = d; o.pS = 1; } else if (o.pS && d > o.pM + 6) { o.pS = 0; if (o.pM < PERTO && o.pV > 12 && cool <= 0) { // acabou de passar
      cool = 1.1; const k = 1 - o.pM / PERTO, g = forma === 'cargueiro' ? 1.35 : 1; AudioFX.passou(Math.min(1, (.35 + k * .65) * g), o.pP); Feedback.tremer(Math.min(.45, .4 * k * g)); if (vibrar) vibrar(k > .7 ? [35, 25, 60] : k > .35 ? [40] : [18]); } }
    if (d > o.pM + 140) o.pM = d; // voltou: pode passar de novo
  }
  function sirene(p) { const d = p.distanceTo(eu); if (d < sirD) { sirD = d; sirP = lado(p); } }
  function terminar() {
    if (!eu) return; perto.sort((a, b) => a.pD - b.pD);
    for (let i = 0; i < VOZES; i++) { const o = perto[i]; if (!o || !(dtA > 0)) { AudioFX.trafego(i, 0); continue; } const T = TOM[o.pF] || TOM.rival, k = 1 - o.pD / ALC; AudioFX.trafego(i, k * k, T[0], T[1], clamp(343 / (343 + o.pV), .6, 1.7), o.pP); }
    AudioFX.sirenes(sirD < 900 && dtA > 0 ? Math.pow(1 - sirD / 900, 1.6) : 0, sirP);
  }
  return { ligar(v) { vibrar = v; }, comecar, ouvir, sirene, terminar, get perto() { return perto; } };
})();
