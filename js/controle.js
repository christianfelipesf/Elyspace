'use strict';
/* ============================================================
   MÓDULO: Controle — gamepad (Xbox, PlayStation e outros com mapeamento "standard" do navegador)
   Só lê enquanto há um controle ligado. Os analógicos ficam em x/y (nave) e rx/ry (olhar), com zona morta; os botões chamam as ações que o jogo passou em ligar().
   Nos menus: direcional ou analógico escolhe, A confirma, B volta.
   ============================================================ */
const Controle = (() => {
  const S = { x: 0, y: 0, rx: 0, ry: 0, turbo: false, freio: false, ativo: false };
  let ac = null, ant = [], preso = false, rodando = false, repT = 0, dirAnt = '', idx = -1;
  const morto = v => { const a = Math.abs(v); return a < .14 ? 0 : Math.sign(v) * Math.pow((a - .14) / .86, 1.6); }; // fino no centro
  const pegar = () => { try { const l = [...navigator.getGamepads()].filter(g => g && g.connected); return l.find(g => g.index === idx) || l[0] || null; } catch (_) { return null; } };
  const painel = () => ['carga', 'final', 'estudio', 'pausa', 'menu'].map(i => document.getElementById(i)).find(e => e && (e.id === 'menu' ? Menu.aberto : e.id === 'final' || e.id === 'carga' ? !e.hidden : e.style.display !== 'none')) || null;
  function focar(raiz, dir) { // vai para o botão mais próximo naquela direção
    const l = [...raiz.querySelectorAll('button,input,a')].filter(b => !b.disabled && b.getClientRects().length), f = document.activeElement;
    document.body.classList.add('pad'); if (!l.length) return; if (!l.includes(f)) { l[0].focus(); return; } if (!dir) return;
    const r0 = f.getBoundingClientRect(), x0 = r0.left + r0.width / 2, y0 = r0.top + r0.height / 2, v = dir === 'c' || dir === 'b', s = dir === 'b' || dir === 'd' ? 1 : -1; let m = null, mk = 1e9;
    for (const b of l) { if (b === f) continue; const r = b.getBoundingClientRect(), dx = r.left + r.width / 2 - x0, dy = r.top + r.height / 2 - y0, fr = (v ? dy : dx) * s, la = Math.abs(v ? dx : dy); if (fr < 4) continue; const k = fr + la * 2.2; if (k < mk) { mk = k; m = b; } }
    if (m) { m.focus(); m.scrollIntoView({ block: 'nearest' }); }
  }
  function passo() {
    const g = pegar(); if (!g) { rodando = false; S.x = S.y = S.rx = S.ry = 0; S.turbo = S.freio = S.ativo = false; document.body.classList.remove('pad'); return; }
    requestAnimationFrame(passo); if (!ac) return;
    const b = i => !!g.buttons[i] && (g.buttons[i].pressed || g.buttons[i].value > .35), ax = i => g.axes[i] || 0, agora = g.buttons.map((_, i) => b(i)), ap = i => agora[i] && !ant[i]; // ap: acabou de apertar
    const lx = morto(ax(0)), ly = morto(ax(1)), rx = morto(ax(2)), ry = morto(ax(3)), P = painel(), t = performance.now();
    if (agora.some(Boolean) || Math.max(...[0, 1, 2, 3].map(i => Math.abs(ax(i)))) > (S.ativo ? .14 : .35)) S.ativo = true; // quem mexeu por último manda: tocar na tela ou no teclado devolve o comando a eles
    if (P) {
      const d = b(12) || ax(1) < -.6 ? 'c' : b(13) || ax(1) > .6 ? 'b' : b(14) || ax(0) < -.6 ? 'e' : b(15) || ax(0) > .6 ? 'd' : '';
      if (d && (d !== dirAnt || t > repT)) { repT = t + (d !== dirAnt ? 380 : 140); { const f = document.activeElement; if (f && f.type === 'range' && (d === 'e' || d === 'd')) { d === 'd' ? f.stepUp() : f.stepDown(); f.dispatchEvent(new Event('input')); f.dispatchEvent(new Event('change')); } else focar(P, d); } } dirAnt = d;
      if (ap(0)) { const f = document.activeElement; if (P.contains(f) && f.click) f.click(); else focar(P, ''); }
      else if (ap(1) || (ap(9) && P.id !== 'menu')) ac.voltar();
      preso = true; S.x = S.y = S.rx = S.ry = 0; S.turbo = S.freio = false; if (P.id === 'estudio') { S.rx = rx; S.ry = ry; }
    } else if (Roda.aberta) {
      const x = lx || rx, y = ly || ry; if (x || y) Roda.mover(x * 60, y * 60);
      preso = true; S.x = S.y = S.turbo = 0; if (ap(0)) Roda.confirmar(); else if (ap(1) || ap(2)) Roda.fechar(); else if (ap(9)) ac.pausa();
    } else {
      S.x = lx; S.y = ly; S.rx = rx; S.ry = ry; S.freio = b(6);
      if (ac.cena()) { preso = true; if (ap(0)) ac.pular(); }
      if (ap(0) && Conversa.fase) { preso = true; if (Conversa.on) Conversa.aceitar(); else Conversa.avancar(); }
      if (!b(0) && !b(7)) preso = false; S.turbo = !preso && (b(0) || b(7)); // turbo segurado desde o menu, a roda ou o portal só vale depois de soltar
      if (ap(9)) ac.pausa();
      else if (!ac.cena()) { if (ap(1)) { if (ac.sede()) { ac.pintar(); preso = true; } else ac.pouso(); } if (ap(2)) ac.roda(); if (ap(3)) ac.vista(); if (ap(4)) ac.alvo(); if (ap(5)) ac.piloto(); if (ap(8)) ac.clean(); if (ap(10) || ap(11)) ac.frente(); if (ap(12)) ac.radio(); if (ap(13)) ac.foto(); if (ap(14)) ac.estacao(-1); if (ap(15)) ac.estacao(1); }
    }
    ant = agora;
  }
  for (const n of ['pointerdown', 'keydown']) addEventListener(n, () => { S.ativo = false; }, { capture: true, passive: true });
  const comecar = () => { if (!rodando) { rodando = true; ant = []; requestAnimationFrame(passo); } };
  addEventListener('gamepadconnected', e => { if (idx < 0 || !rodando) idx = e.gamepad.index; comecar(); Boosts.mostrar('controle conectado'); });
  addEventListener('mousemove', () => document.body.classList.remove('pad'));
  Object.defineProperty(S, 'ps', { get: () => /054c|sony|dualshock|dualsense|playstation/i.test((pegar() || {}).id || '') });
  // com que o jogador está pilotando agora: 'pad', 'toque' ou 'pc'. Os textos e as travas perguntam aqui
  Object.defineProperty(S, 'meio', { get: () => S.ativo ? 'pad' : Cena.coarse ? 'toque' : 'pc' });
  return Object.assign(S, { diz: (pc, toque, pad) => S.meio === 'pad' ? pad : S.meio === 'toque' ? toque : pc, ligar(a) { ac = a; if (pegar()) comecar(); },
    vibrar(ms) { const g = S.ativo && pegar(), v = g && g.vibrationActuator; if (!v || !v.playEffect) return; const d = Array.isArray(ms) ? ms.reduce((a, b) => a + b, 0) : ms; try { v.playEffect('dual-rumble', { duration: Math.min(600, d * 1.6), strongMagnitude: Math.min(1, .2 + d / 220), weakMagnitude: .5 }).catch(() => {}); } catch (_) {} } });
})();
