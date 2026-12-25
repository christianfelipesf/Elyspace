'use strict';
/* ============================================================
   MÓDULO: Feedback visual — para jogar SEM SOM (ou só por preferência)
   - tremida de câmera (impactos, erros e, no modo visual, acertos)
   - pulso colorido + "+pontos" ao acertar um anel (cor = dificuldade)
   - flash vermelho nas bordas ao errar / bater / tempo baixo (no lugar do "tick")
   - sequência: bolinhas até o próximo boost + barra de combo
   - barra de carga da hipervelocidade e indicador lateral de vento
   Os efeitos ficam sempre ligados, com ou sem som.
   ============================================================ */
const Feedback = (() => {
  let on = true, vA = 0, vC = '#ff3b3b', vCor = '', amp = 0, tS = 0, ultSeq = ''; // efeitos sempre ligados, com ou sem som
  const vT = new THREE.Vector3(), raiz = document.createElement('div');
  raiz.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2;overflow:hidden';
  const mk = (css, pai, tag) => { const d = document.createElement(tag || 'div'); d.style.cssText = css; (pai || raiz).appendChild(d); return d; };
  const toque = matchMedia('(pointer:coarse)').matches; // celular: sem brilhos borrados
  const vig = HudGL.on ? HudGL.camada('vig') : mk('position:absolute;inset:0;opacity:0'); if (!HudGL.on) Utils.soVisivel(vig);
  const bordaL = HudGL.on ? HudGL.camada('bordaL') : mk('position:absolute;left:0;top:0;bottom:0;width:20%;opacity:0;background:radial-gradient(ellipse 100% 60% at 0% 50%,rgba(143,233,255,.5),rgba(143,233,255,.18) 45%,transparent 100%)');
  const bordaR = HudGL.on ? HudGL.camada('bordaR') : mk('position:absolute;right:0;top:0;bottom:0;width:20%;opacity:0;background:radial-gradient(ellipse 100% 60% at 100% 50%,rgba(143,233,255,.5),rgba(143,233,255,.18) 45%,transparent 100%)');
  const seq = mk('position:absolute;left:50%;top:calc(env(safe-area-inset-top,0px) + 44px);transform:translateX(-50%);display:none;flex-direction:column;align-items:center;gap:5px');
  seq.id = 'pips'; const pips = mk('display:flex;gap:6px', seq), barra = mk('width:120px;height:5px;border-radius:3px;background:#ffffff26;overflow:hidden', seq),
    barraF = mk('height:100%;width:0;background:linear-gradient(90deg,#44ddff,#ffd740,#ff3b3b);transition:width .15s', barra),
    comboT = mk('font:700 11px sans-serif;color:#fff;text-shadow:0 0 4px #000;min-height:13px', seq);
  // INDICADOR DA DOBRA (visível sem som): círculo de carregamento embaixo do centro da tela + rótulo.
  // carga: o anel enche (peças saindo + carga) e o rótulo diz o que está acontecendo (ALINHANDO, FORMANDO BOLHA…);
  // em dobra: anel cheio girando e pulsando, velocidade no meio, e riscos de luz nas bordas da tela (mais fortes
  // quanto mais rápido). Se o poço gravitacional segura a nave, o rótulo avisa.
  const NS = 'http://www.w3.org/2000/svg', R0 = 24, CIRC = 2 * Math.PI * R0;
  const dob = mk('position:absolute;left:50%;bottom:15%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:4px;opacity:0;transition:opacity .25s');
  const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('width', 62); svg.setAttribute('height', 62); svg.setAttribute('viewBox', '0 0 62 62'); svg.style.overflow = 'visible';
  const circ = (sw, cor, op) => { const c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', 31); c.setAttribute('cy', 31); c.setAttribute('r', R0); c.setAttribute('fill', 'none'); c.setAttribute('stroke', cor); c.setAttribute('stroke-width', sw); c.setAttribute('stroke-opacity', op); svg.appendChild(c); return c; };
  circ(5, '#ffffff', .16);
  const arco = circ(5, '#5fd8ff', 1); arco.setAttribute('stroke-linecap', 'round'); arco.setAttribute('transform', 'rotate(-90 31 31)'); arco.setAttribute('stroke-dasharray', CIRC.toFixed(1)); arco.setAttribute('stroke-dashoffset', CIRC.toFixed(1));
  const giroA = circ(2, '#bfefff', .9); giroA.setAttribute('stroke-dasharray', '6 10'); giroA.setAttribute('r', R0 + 6);
  const meio = document.createElementNS(NS, 'text'); meio.setAttribute('x', 31); meio.setAttribute('y', 35); meio.setAttribute('text-anchor', 'middle'); meio.setAttribute('fill', '#fff'); meio.setAttribute('font-size', 12); meio.setAttribute('font-weight', 700); meio.setAttribute('font-family', 'system-ui,sans-serif'); svg.appendChild(meio);
  dob.id = 'dobraMostr'; svg.style.filter = 'drop-shadow(0 0 4px #000)'; dob.appendChild(svg);
  const rot = mk('font:700 10px system-ui,sans-serif;letter-spacing:2px;color:#cfefff;text-shadow:0 0 4px #000,0 0 2px #000;white-space:nowrap', dob);
  // riscos de luz nas bordas (túnel de dobra) — só CSS, quase sem custo
  // listras de velocidade da dobra: desenhadas em canvas, cada raio vai do anel interno até além do canto da tela,
  // então a cobertura é igual dos dois lados (o gradiente cônico girando num retângulo deixava falhas num lado)
  // As listras são pintadas UMA vez num quadrado que cobre a tela em qualquer ângulo; girar e pulsar é só transform (o
  // navegador faz na placa). Antes eram 64 degradês por quadro num canvas de tela cheia.
  const tunel = mk('position:absolute;left:50%;top:50%;opacity:0;display:none;will-change:transform', null, 'canvas'), tx = tunel.getContext('2d');
  const NR = 64, raios = Array.from({ length: NR }, (_, i) => ({ a: (i + Math.random() * .6) / NR * Math.PI * 2, w: Math.random(), l: Math.random(), f: Math.random() }));
  let corT = '214,240,255', tunSig = '';
  function pintarTunel() {
    const cx0 = innerWidth / 2, cy0 = innerHeight / 2, R = Math.ceil(Math.hypot(cx0, cy0) * 1.05) + 4, L = Math.min(1024, R * 2), q = L / (R * 2), r0 = Math.min(cx0, cy0) * .62;
    tunel.width = tunel.height = L; tunel.style.width = tunel.style.height = R * 2 + 'px'; tunel.style.margin = -R + 'px 0 0 ' + -R + 'px';
    tx.setTransform(q, 0, 0, q, L / 2, L / 2);
    for (const s of raios) {
      const i0 = r0 * (1 + .7 * s.l), hw = .0035 + .006 * s.w, P = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];
      const g = tx.createLinearGradient(...P(s.a, i0), ...P(s.a, R));
      g.addColorStop(0, 'rgba(' + corT + ',0)'); g.addColorStop(.45, 'rgba(' + corT + ',' + (.18 + .3 * s.f).toFixed(2) + ')'); g.addColorStop(1, 'rgba(' + corT + ',' + (.35 + .4 * s.f).toFixed(2) + ')');
      tx.fillStyle = g; tx.beginPath(); tx.moveTo(...P(s.a, i0)); tx.lineTo(...P(s.a - hw, R)); tx.lineTo(...P(s.a + hw, R)); tx.fill();
    }
  }
  function desenharTunel(rot, pulso) {
    const sig = innerWidth + 'x' + innerHeight + corT; if (sig !== tunSig) { tunSig = sig; pintarTunel(); }
    if (tunel.style.display) tunel.style.display = '';
    tunel.style.transform = 'rotate(' + rot.toFixed(4) + 'rad) scale(' + pulso.toFixed(3) + ')';
  }
  raiz.insertBefore(tunel, raiz.firstChild); // atrás de tudo
  let dobAng = 0, dobOn = false, ultTxt = '', ultMeio = '';
  function dobra(st) { // st: { modo: 'off'|'carga'|'dobra', f (0..1), meio (texto), rotulo, cor, k (0..1 intensidade do túnel), dt, t }
    if (!st || st.modo === 'off') { if (dobOn) { dobOn = false; document.body.classList.remove('dobrando'); dob.style.opacity = 0; tunel.style.opacity = 0; tunel.style.display = 'none'; } return; }
    if (!dobOn) document.body.classList.add('dobrando'); // o mostrador da dobra ocupa o lugar das bolinhas, do combo e do "sistemas normais"
    dobOn = true; dob.style.opacity = st.quieto ? 0 : 1;
    const f = Math.max(0, Math.min(1, st.f));
    arco.setAttribute('stroke-dashoffset', (CIRC * (1 - f)).toFixed(1)); arco.setAttribute('stroke', st.cor || '#5fd8ff');
    dobAng = (dobAng + (st.dt || .016) * (st.modo === 'dobra' ? 160 + 400 * (st.k || 0) : 60)) % 360;
    giroA.setAttribute('transform', 'rotate(' + dobAng.toFixed(1) + ' 31 31)'); giroA.setAttribute('stroke-opacity', st.modo === 'dobra' ? .9 : .35 * f);
    const pul = st.modo === 'dobra' ? 1 + .06 * Math.sin((st.t || 0) * 7) : 1; svg.style.transform = 'scale(' + pul.toFixed(3) + ')';
    if (st.meio !== ultMeio) { ultMeio = st.meio; meio.textContent = st.meio; }
    if (st.rotulo !== ultTxt) { ultTxt = st.rotulo; rot.textContent = st.rotulo; }
    corT = st.escudo ? '255,150,60' : '214,240,255'; giroA.setAttribute('stroke', st.escudo ? '#ffc58a' : '#bfefff'); rot.style.color = st.escudo ? '#ffd2a0' : '#cfefff';
    const k = st.modo === 'dobra' ? Math.max(st.escudo ? .6 : 0, .25 + .75 * (st.k || 0)) : 0;
    tunel.style.opacity = k.toFixed(2); if (k > 0) desenharTunel(dobAng * .15 * Math.PI / 180, 1 + .04 * Math.sin((st.t || 0) * 11));
  }
  document.body.appendChild(raiz);

  function flash(cor, a) { vC = cor; vA = Math.max(vA, a); }
  let gancho = null;
  function tremer(a) { amp = Math.max(amp, a); if (gancho) gancho(a); }
  function pulso(cor, escala = 2.4, dur = 520, largura = 3) {
    if (HudGL.pulso(cor, escala, dur, largura)) return;
    const d = mk('position:absolute;left:50%;top:46%;width:130px;height:130px;margin:-65px 0 0 -65px;border-radius:50%;border:' + largura + 'px solid ' + cor + '' + (toque ? ';will-change:transform,opacity' : ';box-shadow:0 0 18px ' + cor + ',inset 0 0 18px ' + cor));
    const an = d.animate([{ transform: 'scale(.3)', opacity: .95 }, { transform: 'scale(' + escala + ')', opacity: 0 }], { duration: dur, easing: 'ease-out' });
    an.onfinish = () => d.remove();
  }
  function texto(txt, cor, y = 40) {
    const d = mk('position:absolute;left:50%;top:' + y + '%;transform:translateX(-50%);font:700 15px sans-serif;letter-spacing:1px;color:' + cor + ';text-shadow:0 0 8px ' + cor + ',0 0 3px #000;white-space:nowrap;opacity:.9');
    d.textContent = txt;
    const an = d.animate([{ transform: 'translate(-50%,0) scale(.7)', opacity: 0 }, { transform: 'translate(-50%,-10px) scale(1)', opacity: .9, offset: .25 }, { transform: 'translate(-50%,-40px) scale(1)', opacity: 0 }], { duration: 700, easing: 'ease-out' });
    an.onfinish = () => d.remove();
  }
  return {
    modo(v) { on = true; seq.style.display = 'flex'; }, // sem "modo sem som": efeitos sempre visíveis
    ativo: () => on,
    flash, tremer, aoTremer(f) { gancho = f; },
    acerto(cor, pts, perfeito, combo) {
      pulso(cor, perfeito ? 3.2 : 2.6, perfeito ? 640 : 520, perfeito ? 4 : 3); // o anel em destaque, sempre
      if (perfeito) { texto('PERFEITO +' + pts, '#ffe27a', 32); flash('#ffe27a', .22); }
      else if (combo % 10 === 0 || pts >= 5) texto('+' + pts, cor); // texto só em marco raro
      tremer(perfeito ? .3 : .18);
    },
    erro(custo) { flash('#ff3b3b', custo ? .6 : .45); tremer(custo ? .55 : .4); },
    impacto(f) { flash('#ff8a30', .55 * f); tremer(1.2 * f); },
    boost() { flash('#ffd740', .35); pulso('#ffd740', 3.4, 700, 4); texto('BOOST!', '#ffd740', 36); tremer(.25); },
    tique(urgente) { flash('#ff2a2a', urgente ? .4 : .28); if (urgente) tremer(.08); }, // vinheta junto do "tic-tac"
    carga() {}, // (antigo: barra fina) — o indicador agora é Feedback.dobra
    dobra,
    seq(n, total, combo) { // bolinhas: quantos anéis faltam para o próximo boost + barra de combo
      const k = n + '/' + total + '/' + combo; if (k === ultSeq) return; ultSeq = k;
      if (pips.children.length !== total) { pips.textContent = ''; for (let i = 0; i < total; i++) mk('width:10px;height:10px;border-radius:50%;border:2px solid #fff9;box-sizing:border-box', pips); }
      for (let i = 0; i < total; i++) { const p = pips.children[i]; p.style.background = i < n ? '#ffd740' : 'transparent'; p.style.borderColor = i < n ? '#ffd740' : '#fff9'; p.style.boxShadow = i < n ? '0 0 8px #ffd740' : 'none'; }
      barraF.style.width = Math.min(100, combo * 10) + '%'; comboT.textContent = combo > 1 ? 'combo ×' + combo : '';
    },
    vento(f, sinal) { // rajada: a borda do lado para onde o vento empurra acende
      if (f < .35) { bordaL.style.opacity = bordaR.style.opacity = 0; return; }
      const o = Math.min(1, (f - .35) * 1.6); bordaR.style.opacity = sinal > 0 ? o : 0; bordaL.style.opacity = sinal > 0 ? 0 : o;
    },
    aplicar(dt, cam, cabine) { // chamada todo quadro depois da câmera: tremida + vinheta
      vA *= Math.exp(-5.5 * dt);
      if (vA > .01) { vig.style.opacity = Math.min(1, vA); if (vC !== vCor) { vCor = vC; vig.style.background = HudGL.on ? vC : 'radial-gradient(ellipse at center,transparent 50%,' + vC + ' 140%)'; } } else if (vig.style.opacity !== '0') vig.style.opacity = 0;
      if (amp > .003) {
        tS += dt; const ox = (Math.sin(tS * 53) + .6 * Math.sin(tS * 31 + 1)) * amp, oy = (Math.sin(tS * 47 + 2) + .6 * Math.sin(tS * 29)) * amp;
        if (!cabine) { cam.position.add(vT.set(ox, oy, 0).applyQuaternion(cam.quaternion)); cam.rotateZ(Math.sin(tS * 41) * amp * .012); } // na cabine quem balança é a cabeça do piloto (Cabine.cabeca)
        amp *= Math.exp(-8 * dt);
      } else amp = 0;
    },
  };
})();
