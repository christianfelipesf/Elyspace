'use strict';
/* ============================================================
   MÓDULO: Roda — roda de ações (tecla 1)
   Abre no centro da tela; a mira (mouse com o ponteiro preso, ou o cursor/toque) escolhe a fatia; clique, Enter ou 1
   de novo confirma; Esc, Q ou botão direito fecha. Por enquanto só há uma ação: o Portal (a dobra continua no
   propulsor, como sempre). As outras fatias ficam vazias, à espera de novas ações.
   ============================================================ */
const Roda = (() => {
  const N = 6, R1 = 62, R2 = 150, NS = 'http://www.w3.org/2000/svg';
  const DES = { '◎': 'portal', '⌂': 'casa', '↺': 'retorno', '⚄': 'dado', '✚': 'estacao', '✺': 'armas', '◐': 'tinta' }; // os desenhos ficam no topo do index.html
  const fundo = document.createElement('div'); fundo.id = 'rodaFundo'; document.body.appendChild(fundo); // escurece a tela; tocar fora fecha
  fundo.addEventListener('click', () => fechar());
  const el = document.createElement('div'); el.id = 'roda';
  const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '-170 -170 340 340'); el.appendChild(svg);
  const meio = document.createElement('div'); meio.className = 'rMeio'; el.appendChild(meio);
  document.body.appendChild(el);
  const arco = (a0, a1, r1, r2) => { const p = (a, r) => (r * Math.sin(a)).toFixed(1) + ' ' + (-r * Math.cos(a)).toFixed(1), g = a1 - a0 > Math.PI ? 1 : 0;
    return `M${p(a0, r2)}A${r2} ${r2} 0 ${g} 1 ${p(a1, r2)}L${p(a1, r1)}A${r1} ${r1} 0 ${g} 0 ${p(a0, r1)}Z`; };
  let itens = [], fatias = [], sel = -1, aberta = false, mx = 0, my = 0, aoFechar = null;
  function montar() {
    svg.innerHTML = ''; fatias = [];
    const passo = Math.PI * 2 / N, folga = .025;
    for (let i = 0; i < N; i++) {
      const it = itens[i], a0 = i * passo - passo / 2 + folga, a1 = (i + 1) * passo - passo / 2 - folga, am = i * passo;
      const g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'rF' + (it ? (it.ok ? ' ok' : ' off') : ' vazia'));
      const path = document.createElementNS(NS, 'path'); path.setAttribute('d', arco(a0, a1, R1, R2)); g.appendChild(path);
      if (it) {
        const cx = Math.sin(am) * (R1 + R2) / 2, cy = -Math.cos(am) * (R1 + R2) / 2;
        const de = DES[it.icone || '◎'], ic = document.createElementNS(NS, de ? 'use' : 'text'); ic.setAttribute('x', de ? cx - 12 : cx); ic.setAttribute('y', de ? cy - 29 : cy - 6); if (de) { ic.setAttribute('width', 24); ic.setAttribute('height', 24); ic.setAttribute('href', '#ic-' + de); } else ic.textContent = it.icone; ic.setAttribute('class', de ? 'ic' : 'rIc'); g.appendChild(ic);
        const t1 = document.createElementNS(NS, 'text'); t1.setAttribute('x', cx); t1.setAttribute('y', cy + 16); t1.setAttribute('class', 'rNome'); t1.textContent = it.nome; g.appendChild(t1);
        const t2 = document.createElementNS(NS, 'text'); t2.setAttribute('x', cx); t2.setAttribute('y', cy + 30); t2.setAttribute('class', 'rSub'); t2.textContent = it.sub || ''; g.appendChild(t2);
        g.addEventListener('pointerenter', () => marcar(i)); g.addEventListener('click', e => { e.stopPropagation(); marcar(i); confirmar(); });
      }
      svg.appendChild(g); fatias.push(g);
    }
  }
  function marcar(i) {
    if (i !== sel) Som.toca('passo'); sel = i; fatias.forEach((g, k) => g.classList.toggle('sel', k === i));
    const it = itens[i]; meio.style.removeProperty('--c');
    if (it && it.ok && it.destino) { meio.style.setProperty('--c', it.cor || '#fff'); meio.innerHTML = `<b>${it.nome}</b><em>→ ${it.destino}</em><span>${it.dica || ''}</span>`; }
    else meio.innerHTML = it ? `<b>${it.nome}</b><span>${it.ok ? (it.dica || '') : it.trava ? 'não descoberto<br>vá pela dobra' : (it.sub || '')}</span>` : '<b>AÇÕES</b><span>' + Controle.diz('Esc fecha', 'toque fora fecha', 'B fecha') + '</span>';
  }
  function abrir(lista, fechado) {
    Som.toca('abre'); itens = lista; aoFechar = fechado || null; mx = my = 0; montar(); aberta = true; el.classList.add('on'); fundo.classList.add('on');
    if (itens[0] && itens[0].trava) marcar(0); else marcar(itens.findIndex(it => it && it.ok) >= 0 ? itens.findIndex(it => it && it.ok) : -1);
  }
  function fechar() { if (!aberta) return; Som.toca('volta'); aberta = false; el.classList.remove('on'); fundo.classList.remove('on'); const f = aoFechar; aoFechar = null; if (f) f(); }
  function mover(dx, dy) { // mouse preso: a direção do movimento escolhe a fatia
    if (!aberta) return; mx = (mx + dx) * .9; my = (my + dy) * .9;
    if (Math.hypot(mx, my) < 18) return;
    const a = Math.atan2(mx, -my), i = ((Math.round(a / (Math.PI * 2 / N)) % N) + N) % N;
    if (i !== sel && itens[i]) marcar(i);
  }
  function girar(d) { if (!aberta) return; for (let k = 1; k <= N; k++) { const i = (Math.max(sel, 0) + d * k + N * k) % N; if (itens[i]) { marcar(i); return; } } } // setas do teclado
  function confirmar() {
    if (!aberta) return; const it = itens[sel];
    if (!it || !it.ok) { Som.toca('aviso'); el.classList.remove('nega'); void el.offsetWidth; el.classList.add('nega'); return; }
    Som.toca('toque'); fechar(); it.acao();
  }
  return { abrir, fechar, mover, girar, confirmar, get aberta() { return aberta; } };
})();
