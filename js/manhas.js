'use strict';
/* ============================================================
   MÓDULO: Manhas — regras pequenas de pilotagem que o jogo não explica
   Nada aqui tem texto nem ícone: o piloto sente no voo e aprende sozinho. Tudo é conta simples, sem malha nem HTML.
   VOO: efeito solo, rasante que vira impulso, térmicas, vento a favor e contra, vácuo atrás de um rival, curva que gasta e
        devolve velocidade, motor descansado, saída de redemoinho, foguete mais forte no fundo do poço de gravidade
   ANÉIS: borda que perdoa, anel que acabou de fechar, combo que não morre de uma vez, ajuda depois de vários erros
   RELÓGIO: folga ao sair do chão/dobra/portal, últimos segundos mais longos, salvamento no limite, descanso no chão
   DOBRA: carga que não se perde num deslize do dedo, bolha ainda quente
   ============================================================ */
const Manhas = (() => {
  const V = () => new THREE.Vector3(), clamp = Utils.clamp, a = V(), n = V();
  let rel = 0, gas = 0, frio = 0, bAnt = false, tenso = 0, rasa = 0, preso = 0, triz = 0, folga = 0, erros = 0, acertos = 0, perf = 0, perdeu = -99, memo = 0, memoT = -9, quente = 0, hAnt = false, sinal = 0, sinalT = 0;
  const giros = [], est = { solo: 0, termica: 0, vento: 0, vacuo: 0, curva: 0 };
  const impulso = v => { gas = Math.min(26, gas + v); };
  // ---------- VOO: devolve quanto a velocidade muda neste quadro
  function voo(s) { // s: dt, pos, nose, radial, P, terra, h (altura sobre o chão), alt, speed, boost, livre, rho, grav, w (giro rad/s), yaw, auto, sol, bots
    const { dt, nose, radial, P, speed } = s; if (!(dt > 0)) return 0; let v = 0; const sobe = radial.dot(nose), ar = P.rho0 > 0 && s.rho > .02;
    // efeito solo: o ar preso entre a asa e o chão (ou o mar) segura a nave; rasante longo guarda energia para a subida
    est.solo = ar && speed > 55 ? clamp((26 - s.h) / 18, 0, 1) : 0; v += 13 * est.solo * dt;
    if (est.solo > .3) rasa = Math.min(4, rasa + dt); else if (rasa > 0) { if (rasa > 1.5 && s.h > 32 && sobe > .12) { impulso(5 + rasa * 2.5); rasa = 0; } else rasa = Math.max(0, rasa - dt * .8); }
    // térmicas: de dia o chão quente sopra para cima em colunas; subir por dentro delas cansa menos. Na água não há
    est.termica = 0; if (ar && s.h > 25 && s.h < 600 && sobe > .02 && radial.dot(s.sol) > .15) {
      a.copy(radial).multiplyScalar(P.R * .006 % 1e6); const k = clamp((Utils.vn(a.x + a.y * .7 + 40, a.z - a.y * .6 + 9) - .52) * 5, 0, 1);
      if (k > 0) { const r = P.mesh.userData && P.mesh.userData.rel, mar = P === s.terra ? Planetas.agua(radial.x, radial.y, radial.z) : r ? Planetas.aguaDe(r, radial.x, radial.y, radial.z) : false; if (!mar) est.termica = k; } }
    v += s.grav * Math.max(0, sobe) * .75 * est.termica * dt;
    // o vento da Terra empurra quem vai com ele e segura quem vai contra
    est.vento = P === s.terra ? Vento.u.uVD.value.dot(nose) * Math.min(1.2, Vento.u.uVF.value) * clamp(1 - s.alt / 900, 0, 1) : 0; v += 6 * est.vento * dt;
    // curva fechada gasta velocidade; endireitar logo depois devolve uma parte
    const w = s.w; est.curva = clamp((w - .9) / 1.6, 0, 1) * (ar ? 1 : 0); v -= speed * .13 * est.curva * dt;
    if (est.curva > .25) tenso = Math.min(1.6, tenso + dt); else if (tenso > 0) { if (tenso > .7 && w < .4) { impulso(tenso * 7); tenso = 0; } else tenso = Math.max(0, tenso - dt * .9); }
    // motor descansado: depois de uns segundos sem foguete, o primeiro empurrão vem mais forte
    if (s.boost) { if (!bAnt && frio > 1.5 && !s.auto) impulso(Math.min(5, frio) * 2.6); frio = 0; } else frio += dt; bAnt = s.boost;
    // fundo do poço: no vácuo, acelerar perto de um mundo rende mais do que longe dele
    if (s.boost && s.livre) v += 18 * clamp(1 - s.alt / (RJ(P.R) * .5), 0, 1) * dt;
    // escapar de um redemoinho ou tornado joga a nave para fora com velocidade
    const px = Ventania.estado.puxou || 0; if (px > .25) preso = Math.min(1.5, preso + dt); else if (preso > 0) { if (preso > .3 && px < .05) { impulso(10 + preso * 6); preso = 0; } else if (px < .05) preso = 0; }
    // rivais: atrás deles o ar já vem aberto; passar raspando dá um respiro no relógio
    est.vacuo = 0; triz = Math.max(0, triz - dt); let tempo = 0;
    for (const b of s.bots) { a.copy(b.mesh.position).sub(s.pos); const d = a.length(); if (d > 260 || !b.mesh.visible) continue; a.multiplyScalar(1 / Math.max(d, 1e-3));
      if (d > 12 && a.dot(nose) > .95 && b.nose.dot(nose) > .6) est.vacuo = Math.max(est.vacuo, 1 - d / 260);
      if (d < 34 && speed > 50 && triz <= 0 && !s.auto) { triz = 20; tempo = 1.5; AudioFX.passagem(1); } }
    v += 24 * est.vacuo * dt;
    if (gas > 0) { const q = Math.min(gas, 34 * dt); gas -= q; v += q; }
    res.tempo = tempo; return v;
  }
  const res = { tempo: 0 };
  // balançar as asas (esquerda-direita-esquerda) perto de um rival: ele responde do mesmo jeito
  function aceno(dt, yaw, pos, bots) {
    const sg = yaw > .55 ? 1 : yaw < -.55 ? -1 : 0; if (sg) sinalT = rel; else if (rel - sinalT > .9) sinal = 0; if (sg && sg !== sinal) { sinal = sg; giros.push(rel); if (giros.length > 4) giros.shift(); }
    if (giros.length === 4 && rel - giros[0] < 2.6) { giros.length = 0; let m = null, md = 900; for (const b of bots) { const d = b.mesh.position.distanceTo(pos); if (d < md) { md = d; m = b; } } if (m) m.aceno = 2.6; }
    for (const b of bots) if (b.aceno > 0) { b.aceno -= dt; const r = b.aceno > 0 && b.aceno < 2 ? Math.sin(b.aceno * 9.42) * .75 * Math.min(1, b.aceno * 2) : 0; for (const c of b.mesh.children) c.rotation.z = r; }
  }
  return {
    est, res, voo, aceno,
    tick(dt, fora, hiper) { rel += dt; if (fora) folga = 2.5; else folga = Math.max(0, folga - dt); if (hAnt && !hiper) quente = 25; hAnt = hiper; quente = Math.max(0, quente - dt); },
    // ---------- RELÓGIO: o jogo não tem pressa logo que você chega, e o fim dá uma última chance
    taxa: timer => folga > 0 ? 0 : timer < 3 ? .72 : 1,
    descanso: (timer, dt) => timer < 30 ? Math.min(30, timer + dt * .5) : timer, // parada no chão, o relógio se recupera devagar
    salva: timer => timer < 2 ? 2 : 0,
    // batida: de raspão custa pouco, de frente custa tudo
    batida: cos => .35 + .65 * clamp(cos / .3, 0, 1),
    // ---------- ANÉIS
    ritmo(r, pos, nose) { if (!r) return 1; a.copy(r.p).sub(pos); const d = a.length(); return d > 110 && a.dot(nose) > .9 * d ? .55 : 1; }, // indo direto para o próximo anel, o combo espera
    visto(r) { if (r.aberto) r.tAb = rel; },
    aberto: r => r.aberto || rel - (r.tAb || -9) < .2, // fechou no último instante: ainda vale
    passa: (dist, raio) => dist < raio * 1.1, // a borda perdoa um pouco
    acertou(perfeito, frac) { erros = 0; if (++acertos >= 3) Aneis.ajuda = Math.max(1, (Aneis.ajuda || 1) - .06); if (frac > .88) { AudioFX.pedra(.35); return 0; } perf = perfeito ? perf + 1 : 0; if (perf < 3) return 0; perf = 0; impulso(20); return 2; }, // raspou no aro: tinido · três perfeitos seguidos: impulso e tempo
    // errou: combo alto cai pela metade na primeira vez; quem erra seguido recebe anéis um pouco maiores até se achar
    errou(combo, leve) { acertos = 0; perf = 0; erros++; Aneis.ajuda = erros >= 2 ? Math.min(1.36, 1 + .12 * (erros - 1)) : Aneis.ajuda || 1; if (!leve || combo < 10 || rel - perdeu < 30) return 0; perdeu = rel; return combo >> 1; },
    zerar() { erros = acertos = perf = 0; gas = tenso = rasa = preso = 0; memoT = -9; Aneis.ajuda = 1; },
    // ---------- DOBRA
    carga(seg, dt) { if (!seg && memo > 0 && rel - memoT < .7) { const m = memo; memo = 0; return m * .85 + dt; } return seg + dt * (quente > 0 ? 1.3 : 1); }, // soltou sem querer? volta de onde estava · bolha ainda quente fecha antes
    larga(seg) { if (seg > 0) { memo = seg; memoT = rel; } return 0; },
    _: () => ({ gas, frio, tenso, rasa, folga, erros, quente, memo, ajuda: Aneis.ajuda }),
  };
})();
