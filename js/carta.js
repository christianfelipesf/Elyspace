'use strict';
/* ============================================================
   MÓDULO: Carta — o mapa de todos os lugares (tecla M, toque no minimapa, LB no controle)
   Dois níveis: a GALÁXIA, com os sistemas, buracos negros e nebulosas na direção em que estão de verdade; e o SISTEMA, com a estrela (ou o buraco negro) no
   centro e os mundos nas órbitas em volta. Tocar num mundo mostra o que ele é; o botão (ou tocar de novo) fixa o destino: marca dourada, portal e dobra vão para lá.
   Cinza: ainda não descoberto (o portal não chega; a dobra, sim). O jogo fica parado enquanto o mapa está aberto; o HTML só é montado ao abrir. Nada aqui roda por quadro.
   ============================================================ */
const Carta = (() => {
  const no = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; }, NS = 'http://www.w3.org/2000/svg', BW = 86, BH = 54;
  const el = no('div'); el.id = 'carta'; el.style.display = 'none'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Mapa');
  const cab = no('header'), volta = no('button', 'cbt', '‹ Galáxia'), tit = no('h2'), x = no('button', 'cbt', 'Fechar'), palco = no('div', 'palco'), pe = no('footer'), pt = no('div'), pn = no('b'), ps = no('span'), vai = no('button', 'cbt sim'); for (const b of [volta, x, vai]) b.type = 'button';
  cab.append(volta, tit, x); pt.append(pn, ps); pe.append(pt, vai); el.append(cab, palco, pe); document.body.appendChild(el);
  let ac = null, aberta = false, D = null, grupo = null, sel = null, W = 0, H = 0, pecas = new Map();
  // ---------- desenho
  function linhas() { const s = document.createElementNS(NS, 'svg'); s.setAttribute('width', W); s.setAttribute('height', H); s.setAttribute('aria-hidden', 'true'); palco.append(s); return (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); s.append(e); }; }
  // it: { nome, cor, R, tipo ('sol' | 'buraco' | 'nuvem' | 'base' | ''), sub, dist, cinza, on, aqui }
  function peca(it, px, py, d, faz) {
    const b = no('button', 'lugar ' + (it.tipo || '') + (it.cinza ? ' cinza' : '') + (it.on ? ' on' : '') + (it.aqui ? ' aqui' : '')), i = no('i'); b.type = 'button'; b.dataset.n = it.nome; b.style.left = px.toFixed(1) + 'px'; b.style.top = py.toFixed(1) + 'px'; i.style.setProperty('--d', d.toFixed(0) + 'px'); i.style.setProperty('--c', it.cinza ? '#626c79' : it.cor);
    const a = Math.atan2(H / 2 - py, W / 2 - px); if (!it.tipo && grupo) { i.style.setProperty('--lx', (50 + Math.cos(a) * 32).toFixed(0) + '%'); i.style.setProperty('--ly', (50 + Math.sin(a) * 32).toFixed(0) + '%'); } // o lado iluminado olha para a estrela
    if (it.nome === 'Saturno') i.className = 'anel'; b.append(i, no('span', '', it.nome)); b.onclick = faz || (() => { if (sel === it && !it.aqui) fixar(); else escolher(it); }); palco.append(b); pecas.set(it, b); return b;
  }
  const tam = R => Utils.clamp(5 + Math.log10(1 + R / 1e5) * 5.5, 9, 26);
  function escolher(it) {
    if (sel && pecas.has(sel)) pecas.get(sel).classList.remove('sel'); sel = it; pe.classList.toggle('vazio', !it); if (!it) { pn.textContent = grupo ? 'Escolha um lugar' : 'Escolha um sistema'; ps.textContent = ''; vai.hidden = true; return; } if (pecas.has(it)) pecas.get(it).classList.add('sel');
    pn.textContent = it.nome; ps.textContent = [it.aqui ? 'você está aqui' : it.dist, it.cinza ? 'não descoberto: só a dobra chega lá' : it.sub].filter(Boolean).join(' · '); vai.hidden = !!it.aqui; vai.textContent = it.on ? 'Soltar destino' : 'Fixar destino';
  }
  const fixar = () => { if (!sel || sel.aqui) return; const s = sel; ac.fixar(s.c, s.on); fechar(); };
  // sobreposição entre duas etiquetas (0 = não se tocam)
  const bate = (a, b) => Math.max(0, BW - Math.abs(a[0] - b[0])) * Math.max(0, BH - Math.abs(a[1] - b[1]));
  function limpar(t) { palco.textContent = ''; pecas = new Map(); W = palco.clientWidth; H = palco.clientHeight; tit.textContent = t; volta.style.visibility = grupo ? '' : 'hidden'; }
  // ---------- SISTEMA: cada mundo na sua órbita, num ângulo em que o nome dele não cubra o de outro
  function sistema(g) {
    grupo = g; limpar(g.nome); const ln = linhas(), cx = W / 2, cy = H / 2 - 6, l = g.l.filter(i => !i.de), n = l.length, RX = Math.max(80, Math.min(W / 2 - 46, H * 1.15)), RY = Math.max(60, Math.min(H / 2 - 34, W * 1.05)), postos = [[cx, cy + 4], [cx, cy - 22]], lug = new Map();
    const dentro = (a, b) => a > 42 && a < W - 42 && b > 20 && b < H - 36, melhor = (f, a0) => { let m = null, k = 1e9; for (let j = 0; j < 48; j++) { const a = a0 + j * .1309 * (j & 1 ? 1 : -1), p = f(a); let c = j * 6 + (dentro(...p) ? 0 : 9000); for (const q of postos) c += bate(p, q) * 3; if (c < k) { k = c; m = p; } } return m; };
    l.forEach((it, k) => { it._f = n < 2 ? .6 : .3 + .7 * k / (n - 1); }); for (const it of l) ln('ellipse', { cx, cy, rx: it._f * RX, ry: it._f * RY });
    const ordem = l.map((it, k) => [it, k]).sort((a, b) => (g.l.some(i => i.de === b[0].nome) ? 1 : 0) - (g.l.some(i => i.de === a[0].nome) ? 1 : 0)); // quem tem lua escolhe primeiro
    for (const [it, k] of ordem) { const p = melhor(a => [cx + Math.cos(a) * it._f * RX, cy + Math.sin(a) * it._f * RY], k * 2.4 - .6); lug.set(it, p); postos.push(p); let r = 0; for (const s of g.l.filter(i => i.de === it.nome)) { r++; const R = Math.min(56 + r * 6, W * .2), q = melhor(a => [p[0] + Math.cos(a) * R * 1.5, p[1] + Math.sin(a) * R], -.6 + r * 2); ln('ellipse', { cx: p[0], cy: p[1], rx: R * 1.5, ry: R, class: 'lua' }); lug.set(s, q); postos.push(q); } }
    if (g.sol) peca(g.sol, cx, cy, g.sol.tipo === 'buraco' ? 40 : 44); for (const it of g.l) { const p = lug.get(it); if (p) peca(it, p[0], p[1], it.tipo ? 16 : tam(it.R)); }
    escolher([g.sol, ...g.l].find(i => i && i.on) || null);
  }
  // ---------- GALÁXIA: direções verdadeiras, vistas de cima; as distâncias são comprimidas e os vizinhos se afastam até os nomes caberem
  function galaxia() {
    grupo = null; limpar('Galáxia'); const ln = linhas(), L = D.grupos.map(g => ({ g, it: { ...(g.sol || g.l[0]), nome: g.nome, on: g.l.some(i => i.on) || g.sol && g.sol.on, aqui: g.l.some(i => i.aqui), de: 0 }, p: g.p })).concat(D.solos.map(it => ({ it, p: it.p }))), o = L[0].p;
    for (const e of L) { const a = Math.atan2(e.p.z - o.z, e.p.x - o.x), d = Math.pow(Math.hypot(e.p.x - o.x, e.p.z - o.z), .5); e.q = [Math.cos(a) * d, Math.sin(a) * d]; }
    let x0 = 1e30, x1 = -1e30, y0 = 1e30, y1 = -1e30; for (const { q } of L) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); } const A = 48, B = 30, bx = W - 48, by = H - 42;
    L.forEach((e, i) => { e.q = [A + (e.q[0] - x0) / (x1 - x0 || 1) * (bx - A) + i * .01, B + (e.q[1] - y0) / (y1 - y0 || 1) * (by - B)]; });
    const lw = BW + 8, lh = BH + 10; for (let k = 0; k < 400; k++) { let m = 0; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i].q, b = L[j].q, dx = b[0] - a[0], dy = b[1] - a[1], ox = lw - Math.abs(dx), oy = lh - Math.abs(dy); if (ox <= 0 || oy <= 0) continue; m++; if (ox / lw < oy / lh) { const s = (dx < 0 ? -1 : 1) * ox * .26; a[0] -= s; b[0] += s; } else { const s = (dy < 0 ? -1 : 1) * oy * .26; a[1] -= s; b[1] += s; } } for (const { q } of L) { q[0] = Utils.clamp(q[0], A, bx); q[1] = Utils.clamp(q[1], B, by); } if (!m) break; }
    const eu = L.find(e => e.it.aqui) || L[0], dst = L.find(e => e.it.on); if (dst && dst !== eu) ln('line', { x1: eu.q[0], y1: eu.q[1], x2: dst.q[0], y2: dst.q[1], class: 'rota' });
    for (const e of L) { if (e.g) for (const r of [17, 23]) ln('ellipse', { cx: e.q[0], cy: e.q[1], rx: r * 1.35, ry: r * .8 }); peca(e.it, e.q[0], e.q[1], e.it.tipo === 'nuvem' ? 26 : 20, e.g ? () => { sistema(e.g); foco(); } : null); }
    escolher(D.solos.find(i => i.on) || null);
  }
  const foco = () => { const f = palco.querySelector('.on') || palco.querySelector('.sol,.buraco') || palco.querySelector('button'); if (f) f.focus({ preventScroll: true }); };
  // d: { grupos: [{ nome, sol, l, p }], solos: [it], onde: grupo onde a nave está (ou null) }
  function abrir(d) { if (aberta) return; aberta = true; D = d; el.style.display = ''; const g = d.grupos.find(g => [g.sol, ...g.l].some(i => i && i.on)) || !d.solos.some(i => i.on) && d.onde; if (g) sistema(g); else galaxia(); foco(); }
  function fechar() { if (!aberta) return; aberta = false; el.style.display = 'none'; palco.textContent = ''; pecas = new Map(); D = grupo = sel = null; ac.fechou(); }
  const voltar = () => { if (grupo) { galaxia(); foco(); } else fechar(); };
  volta.onclick = voltar; x.onclick = fechar; vai.onclick = fixar; palco.addEventListener('click', e => { if (e.target === palco || e.target.closest('svg')) escolher(null); });
  addEventListener('resize', () => { if (aberta) setTimeout(() => { if (!aberta) return; const s = sel; if (grupo) sistema(grupo); else galaxia(); if (s && pecas.has(s)) escolher(s); }, 60); });
  return { ligar(a) { ac = a; }, abrir, fechar, voltar, get aberta() { return aberta; } };
})();
