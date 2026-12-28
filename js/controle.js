'use strict';
/* ============================================================
   MÓDULO: Controle — gamepad (Xbox, PlayStation e outros com mapeamento "standard" do navegador)
   Só lê enquanto há um controle ligado. Os analógicos ficam em x/y (nave) e rx/ry (olhar), com zona morta; os botões chamam as ações que o jogo passou em ligar().
   Nos menus: direcional ou analógico escolhe, A confirma, B volta.
   ============================================================ */
const Controle = (() => {
  const S = { x: 0, y: 0, rx: 0, ry: 0, turbo: false, freio: false, leme: 0, ativo: false, tec: false };
  let ac = null, ant = [], preso = false, rodando = false, repT = 0, dirAnt = '', idx = -1;
  const morto = v => { const a = Math.abs(v); return a < .14 ? 0 : Math.sign(v) * Math.pow((a - .14) / .86, 1.6); }, eixo = v => S.ativo ? morto(v) : 0; // fino no centro. Controle parado na mesa, com o analógico gasto, não mexe em nada
  const pegar = () => { try { const l = [...navigator.getGamepads()].filter(g => g && g.connected && !Hotas.meu(g.id)); return l.find(g => g.index === idx) || l[0] || null; } catch (_) { return null; } };
  // vários controles ligados: vale o último em que um botão foi apertado
  let nBt = {}; const trocar = () => { try { for (const g of navigator.getGamepads()) if (g && g.connected && !Hotas.meu(g.id)) { const n = g.buttons.filter(b => b.pressed).length, a = nBt[g.index]; nBt[g.index] = n; if (a !== undefined && n > a && g.index !== idx) { idx = g.index; ant = []; } } } catch (_) {} };
  // sem o mapeamento "standard" (alguns controles no Linux), o navegador entrega a ordem crua: gatilhos e direcional vêm como eixos
  const PSID = /054c|sony|dualshock|dualsense|playstation/i, CRU = [0, 1, 2, 3, 4, 5, -1, -1, 6, 7, 9, 10], CRUPS = [0, 1, 3, 2, 4, 5, 6, 7, 8, 9, 11, 12];
  function ler(g) {
    const n = g.buttons.length, A = g.axes, bt = i => !!g.buttons[i] && (g.buttons[i].pressed || g.buttons[i].value > .35); if (g.mapping === 'standard' || A.length < 8 || n < 11 || n > 13) return { b: g.buttons.map((_, i) => bt(i)), a: [0, 1, 2, 3].map(i => A[i] || 0) };
    const b = (PSID.test(g.id) ? CRUPS : CRU).map((k, i) => k < 0 ? A[i === 6 ? 2 : 5] > .2 : bt(k)); b.push(A[7] < -.5, A[7] > .5, A[6] < -.5, A[6] > .5); return { b, a: [A[0], A[1], A[3], A[4]] };
  }
  const painel = () => ['vigia', 'carta', 'carga', 'final', 'estudio', 'pausa', 'menu'].map(i => document.getElementById(i)).find(e => e && (e.id === 'vigia' ? true : e.id === 'menu' ? Menu.aberto : e.id === 'final' || e.id === 'carga' ? !e.hidden : e.style.display !== 'none')) || null;
  function focar(raiz, dir) { // vai para o botão mais próximo naquela direção
    const l = [...raiz.querySelectorAll('button,input,a')].filter(b => !b.disabled && b.getClientRects().length), f = document.activeElement;
    document.body.classList.add('pad'); if (!l.length) return; if (!l.includes(f)) { l[0].focus(); return; } if (!dir) return;
    const r0 = f.getBoundingClientRect(), x0 = r0.left + r0.width / 2, y0 = r0.top + r0.height / 2, v = dir === 'c' || dir === 'b', s = dir === 'b' || dir === 'd' ? 1 : -1; let m = null, mk = 1e9;
    for (const b of l) { if (b === f) continue; const r = b.getBoundingClientRect(), dx = r.left + r.width / 2 - x0, dy = r.top + r.height / 2 - y0, fr = (v ? dy : dx) * s, la = Math.abs(v ? dx : dy); if (fr < 4) continue; const k = fr + la * 2.2; if (k < mk) { mk = k; m = b; } }
    if (m) { m.focus(); m.scrollIntoView({ block: 'nearest' }); }
  }
  function passo() {
    trocar(); const g = pegar(); if (!g) { if (S.ativo && ac) ac.pausa(); /* pilha acabou ou o cabo soltou: ninguém fica pilotando no escuro */ rodando = false; nBt = {}; S.x = S.y = S.rx = S.ry = 0; S.turbo = S.freio = S.ativo = false; document.body.classList.remove('pad'); return; }
    requestAnimationFrame(passo); if (!ac || Hotas.ensinando) return; S.leme = 0;
    const lido = ler(g), agora = lido.b, b = i => !!agora[i], ax = i => lido.a[i], ap = i => agora[i] && !ant[i]; // ap: acabou de apertar
    const lx = eixo(ax(0)), ly = eixo(ax(1)), rx = eixo(ax(2)), ry = eixo(ax(3)), P = painel(), t = performance.now();
    if (agora.some((v, i) => v && !ant[i]) || Math.max(...[0, 1, 2, 3].map(i => Math.abs(ax(i)))) > (S.ativo ? .14 : .35)) S.ativo = true; // quem mexeu por último manda: tocar na tela ou no teclado devolve o comando a eles
    if (P) {
      const lv = Estudio.livre, a0 = lv ? 0 : ax(0), a1 = lv ? 0 : ax(1) /* na câmera livre o analógico anda; os botões ficam no direcional */, d = b(12) || a1 < -.6 ? 'c' : b(13) || a1 > .6 ? 'b' : b(14) || a0 < -.6 ? 'e' : b(15) || a0 > .6 ? 'd' : '';
      if (d && (d !== dirAnt || t > repT)) { repT = t + (d !== dirAnt ? 380 : 140); { const f = document.activeElement; if (f && f.type === 'range' && (d === 'e' || d === 'd')) { d === 'd' ? f.stepUp() : f.stepDown(); f.dispatchEvent(new Event('input')); f.dispatchEvent(new Event('change')); } else focar(P, d); } } dirAnt = d;
      if (ap(0)) { const f = document.activeElement; if (P.contains(f) && f.click) f.click(); else if (P.id === 'final') P.click(); else focar(P, ''); }
      else if (ap(1) || (ap(9) && P.id !== 'menu')) ac.voltar();
      preso = true; S.x = S.y = S.rx = S.ry = 0; S.turbo = S.freio = false; if (P.id === 'estudio') { S.rx = rx; S.ry = ry; if (Estudio.livre) { S.x = lx; S.y = ly; } }
    } else if (Roda.aberta) {
      const x = lx || rx, y = ly || ry; if (x || y) Roda.mover(x * 60, y * 60);
      preso = true; S.x = S.y = S.turbo = 0; if (ap(0)) Roda.confirmar(); else if (ap(1) || ap(2)) Roda.fechar(); else if (ap(9)) ac.pausa();
    } else {
      S.x = lx; S.y = ly; S.rx = rx; S.ry = ry; S.freio = b(6); const sm = ac.sim(); if (sm) S.leme = (b(4) ? 1 : 0) - (b(5) ? 1 : 0); // simulador: LB/RB são o leme; mapa, piloto e flaps mudam de botão
      if (Intro.ativa()) { preso = true; if (ap(0)) Intro.pular(); }
      if (ac.cena()) { preso = true; if (ap(0)) ac.pular(); }
      if (ap(0) && Conversa.fase) { preso = true; if (Conversa.on) Conversa.aceitar(); else Conversa.avancar(); }
      if (!b(0) && !b(7)) preso = false; S.turbo = !preso && (b(0) || b(7)); // turbo segurado desde o menu, a roda ou o portal só vale depois de soltar
      if (ap(1) && Conversa.on) Conversa.recusar(); // agora não
      else if (ap(9)) ac.pausa();
      else if (!ac.cena()) { if (ap(1)) { if (ac.sede()) { ac.pintar(); preso = true; } else if (sm) ac.trem(true); else ac.pouso(); } else if (sm && !agora[1] && ant[1]) ac.trem(false); if (ap(2)) ac.roda(); if (ap(3)) ac.vista(); if (ap(sm ? 8 : 4)) ac.alvo(); if (ap(sm ? 10 : 5)) ac.piloto(); if (!sm && ap(8)) ac.clean(); if (!sm && ap(10) || ap(11)) ac.frente(); if (ap(12)) ac.radio(); if (ap(13)) { if (sm) ac.flaps(); else ac.foto(); } if (ap(14)) ac.estacao(-1); if (ap(15)) ac.estacao(1); }
    }
    ant = agora;
  }
  addEventListener('pointerdown', () => { S.ativo = S.tec = false; document.body.classList.remove('pad'); }, { capture: true, passive: true });
  addEventListener('keydown', e => { if (/^(Key|Digit|Numpad|Arrow|Space|Shift|Control|Enter|Escape|Tab)/.test(e.code)) { S.ativo = false; S.tec = true; } }, { capture: true, passive: true }); // tec: teclado ligado a um tablet ou celular
  const comecar = () => { if (!rodando) { rodando = true; ant = []; requestAnimationFrame(passo); } };
  addEventListener('gamepadconnected', e => { if (idx < 0 || !rodando) idx = e.gamepad.index; comecar(); Boosts.mostrar('controle conectado'); });
  addEventListener('mousemove', () => document.body.classList.remove('pad'));
  Object.defineProperty(S, 'ps', { get: () => PSID.test((pegar() || {}).id || '') });
  // com que o jogador está pilotando agora: 'pad', 'toque' ou 'pc'. Os textos e as travas perguntam aqui
  Object.defineProperty(S, 'meio', { get: () => S.ativo ? 'pad' : Cena.coarse && !S.tec ? 'toque' : 'pc' });
  return Object.assign(S, { diz: (pc, toque, pad) => S.meio === 'pad' ? pad : S.meio === 'toque' ? toque : pc, ligar(a) { ac = a; if (pegar()) comecar(); },
    vibrar(ms) { const g = S.ativo && pegar(), v = g && g.vibrationActuator; if (!v || !v.playEffect) return; const d = Array.isArray(ms) ? ms.reduce((a, b) => a + b, 0) : ms; try { v.playEffect('dual-rumble', { duration: Math.min(600, d * 1.6), strongMagnitude: Math.min(1, .2 + d / 220), weakMagnitude: .5 }).catch(() => {}); } catch (_) {} } });
})();
