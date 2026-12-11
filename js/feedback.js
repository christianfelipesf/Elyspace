'use strict';
/* ============================================================
   MÓDULO: Feedback visual — para jogar SEM SOM (ou só por preferência)
   - tremida de câmera (impactos, erros e, no modo visual, acertos)
   - pulso colorido + "+pontos" ao acertar um anel (cor = dificuldade)
   - flash vermelho nas bordas ao errar / bater / tempo baixo (no lugar do "tick")
   - sequência: bolinhas até o próximo boost + barra de combo
   - anel de carga da hipervelocidade e indicador lateral de vento
   Os efeitos ficam sempre ligados, com ou sem som.
   ============================================================ */
const Feedback = (() => {
  let on = true, vA = 0, vC = '#ff3b3b', amp = 0, tS = 0, ultSeq = ''; // efeitos sempre ligados, com ou sem som
  const raiz = document.createElement('div');
  raiz.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2;overflow:hidden';
  const mk = (css, pai) => { const d = document.createElement('div'); d.style.cssText = css; (pai || raiz).appendChild(d); return d; };
  const vig = mk('position:absolute;inset:0;opacity:0');
  const bordaL = mk('position:absolute;left:0;top:15%;bottom:15%;width:15%;opacity:0;background:linear-gradient(90deg,#8fe9ffcc,transparent)');
  const bordaR = mk('position:absolute;right:0;top:15%;bottom:15%;width:15%;opacity:0;background:linear-gradient(270deg,#8fe9ffcc,transparent)');
  const seq = mk('position:absolute;left:50%;top:calc(env(safe-area-inset-top,0px) + 44px);transform:translateX(-50%);display:none;flex-direction:column;align-items:center;gap:5px');
  const pips = mk('display:flex;gap:6px', seq), barra = mk('width:120px;height:5px;border-radius:3px;background:#ffffff26;overflow:hidden', seq),
    barraF = mk('height:100%;width:0;background:linear-gradient(90deg,#44ddff,#ffd740,#ff3b3b);transition:width .15s', barra),
    comboT = mk('font:700 11px sans-serif;color:#fff;text-shadow:0 0 4px #000;min-height:13px', seq);
  // anel de carga da dobra: círculo SVG com traço proporcional ao progresso (sem máscara CSS, funciona em qualquer navegador)
  const carga = mk('position:absolute;left:50%;bottom:24%;width:70px;height:70px;margin-left:-35px;opacity:0');
  carga.innerHTML = '<svg viewBox="0 0 36 36" width="70" height="70"><circle cx="18" cy="18" r="15" fill="none" stroke="#ffffff33" stroke-width="3.2"/>' +
    '<circle id="fxc" cx="18" cy="18" r="15" fill="none" stroke="#7fe9ff" stroke-width="3.2" stroke-linecap="round" pathLength="100" stroke-dasharray="0 100" transform="rotate(-90 18 18)"/></svg>';
  const cargaArco = carga.querySelector('#fxc');
  document.body.appendChild(raiz);

  function flash(cor, a) { vC = cor; vA = Math.max(vA, a); }
  let gancho = null;
  function tremer(a) { amp = Math.max(amp, a); if (gancho) gancho(a); }
  function pulso(cor, escala = 2.4, dur = 520, largura = 3) {
    const d = mk('position:absolute;left:50%;top:46%;width:130px;height:130px;margin:-65px 0 0 -65px;border-radius:50%;border:' + largura + 'px solid ' + cor + ';box-shadow:0 0 18px ' + cor + ',inset 0 0 18px ' + cor);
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
    carga(f) { // f<0: desligado; 0..1: progresso até a hipervelocidade
      if (f < 0) { carga.style.opacity = 0; return; }
      carga.style.opacity = 1; cargaArco.setAttribute('stroke-dasharray', (f * 100).toFixed(1) + ' 100');
    },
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
    aplicar(dt, cam) { // chamada todo quadro depois da câmera: tremida + vinheta
      vA *= Math.exp(-5.5 * dt);
      if (vA > .01) { vig.style.opacity = Math.min(1, vA); vig.style.background = 'radial-gradient(ellipse at center,transparent 50%,' + vC + ' 140%)'; } else if (vig.style.opacity !== '0') vig.style.opacity = 0;
      if (amp > .003) {
        tS += dt; const ox = (Math.sin(tS * 53) + .6 * Math.sin(tS * 31 + 1)) * amp, oy = (Math.sin(tS * 47 + 2) + .6 * Math.sin(tS * 29)) * amp;
        cam.position.add(new THREE.Vector3(ox, oy, 0).applyQuaternion(cam.quaternion)); cam.rotateZ(Math.sin(tS * 41) * amp * .012);
        amp *= Math.exp(-8 * dt);
      } else amp = 0;
    },
  };
})();
