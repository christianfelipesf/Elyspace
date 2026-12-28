'use strict';
/* ============================================================
   MÓDULO: Hotas — joystick de voo, alavanca de potência e pedais (só PC)
   Cada fabricante numera os eixos de um jeito, então o jogador ensina: escolhe a função e mexe o comando. Podem ser aparelhos diferentes ao mesmo tempo.
   Guardado em localStorage.elyHotas: { rol|nar|lem|pot: { id, e: eixo, s: sinal }, trem|flap|freio|fogo: { id, b: botão } }.
   Aparelho ensinado aqui deixa de ser lido como controle comum (controle.js), senão os botões dele abririam menus.
   ============================================================ */
const Hotas = (() => {
  const S = { rol: 0, nar: 0, lem: 0, pot: null, freio: false, fogo: false }, LS = 'elyHotas', EIXOS = { rol: ['Inclinar', 'leve o manche todo para a direita'], nar: ['Nariz', 'puxe o manche todo para trás'], lem: ['Leme', 'pise ou gire tudo para a direita'], pot: ['Potência', 'deixe no zero e leve ao máximo'] }, BOT = { trem: 'Trem', flap: 'Flaps', freio: 'Freio aerodinâmico', fogo: 'Foguete' };
  let M = {}, ant = {}, potA = null, cap = null, acao = null; try { const v = JSON.parse(localStorage.getItem(LS) || '{}'); if (v && typeof v === 'object') M = v; } catch (_) {}
  const todos = () => { try { return [...navigator.getGamepads()].filter(g => g && g.connected); } catch (_) { return []; } }, de = (l, id) => l.find(g => g.id === id), guarda = () => { try { localStorage.setItem(LS, JSON.stringify(M)); } catch (_) {} };
  const fino = v => { const a = Math.abs(v); return a < .06 ? 0 : Math.sign(v) * Math.pow((Math.min(1, a) - .06) / .94, 1.4); };
  function ler() { // uma vez por quadro
    S.rol = S.nar = S.lem = 0; S.pot = null; S.freio = S.fogo = false; if (cap) { capturar(); return S; } let tem = false; for (const k in M) { tem = true; break; } if (!tem) return S; const l = todos();
    for (const k in EIXOS) { const m = M[k], g = m && de(l, m.id); if (!g) continue; const v = (g.axes[m.e] || 0) * m.s; if (k !== 'pot') { S[k] = fino(v); continue; } let p = Utils.clamp((v + 1) / 2, 0, 1); p = p < .02 ? 0 : p > .98 ? 1 : p; if (potA === null) potA = p; if (Math.abs(p - potA) > .006 || p !== potA && (p === 0 || p === 1)) { potA = p; S.pot = p; } } // a alavanca só manda quando se mexe: teclado e mouse também ajustam a potência
    for (const k in BOT) { const m = M[k], g = m && de(l, m.id), v = !!(g && g.buttons[m.b] && g.buttons[m.b].pressed); if (k === 'freio' || k === 'fogo') S[k] = v; else if (v && !ant[k] && acao) acao(k); ant[k] = v; }
    return S;
  }
  // ---------- ensinar: compara com a posição de repouso e fica com o que mais mudou
  function capturar() {
    if (performance.now() > cap.fim) { fimCap('nada se mexeu'); return; }
    for (const g of todos()) { const r = cap.base[g.index] || (cap.base[g.index] = { a: [...g.axes], b: g.buttons.map(b => b.pressed) });
      if (cap.k in EIXOS) { let q = -1, d = .55; g.axes.forEach((v, i) => { const x = Math.abs(v - (r.a[i] || 0)); if (x > d) { d = x; q = i; } }); if (q < 0) continue; const v = g.axes[q]; if (performance.now() - (cap.t0 = cap.t0 || performance.now()) < 700) return; /* espera chegar ao fim do curso */ M[cap.k] = { id: g.id, e: q, s: Math.sign(v - (r.a[q] || 0)) || 1 }; if (cap.k === 'pot') potA = null; guarda(); fimCap(''); return; }
      const b = g.buttons.findIndex((b, i) => b.pressed && !r.b[i]); if (b >= 0) { M[cap.k] = { id: g.id, b }; ant[cap.k] = true; guarda(); fimCap(''); return; } }
  }
  function fimCap(erro) { const b = cap.bt; clearInterval(cap.iv); cap = null; nome(b); if (erro) { const t = b.textContent; b.textContent = erro; setTimeout(() => { if (!cap) b.textContent = t; }, 1800); } }
  const nome = b => { const k = b.dataset.k, m = M[k]; b.textContent = (EIXOS[k] ? EIXOS[k][0] : BOT[k]) + (m ? ' ✓' : ''); b.classList.toggle('on', !!m); };
  function montar(cx) { // botões na tela de controles
    const bs = []; for (const k of [...Object.keys(EIXOS), ...Object.keys(BOT)]) { const b = document.createElement('button'); b.className = 'tbtn'; b.dataset.k = k; nome(b); bs.push(b); cx.appendChild(b);
      b.onclick = () => { if (cap) { const o = cap; fimCap(''); if (o.k === k) return; } if (!todos().length) { b.textContent = 'aperte um botão do joystick'; setTimeout(() => nome(b), 2200); return; } b.textContent = EIXOS[k] ? EIXOS[k][1] : 'aperte o botão'; cap = { k, bt: b, base: {}, t0: 0, fim: performance.now() + 9000 }; cap.iv = setInterval(() => { if (cap) capturar(); }, 30); }; }
    const l = document.createElement('button'); l.className = 'tbtn'; l.textContent = 'Apagar tudo'; l.onclick = () => { if (cap) fimCap(''); M = {}; potA = null; guarda(); bs.forEach(nome); }; cx.appendChild(l);
  }
  return Object.assign(S, { ler, montar, ligar(f) { acao = f; }, meu: id => { for (const k in M) if (M[k].id === id) return true; return false; }, get ensinando() { return !!cap; } });
})();
