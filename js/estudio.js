'use strict';
/* ============================================================
   MÓDULO: Estudio — câmera livre em volta da nave com o jogo congelado. Serve a duas telas:
   FOTO (menu de pausa): girar, aproximar e salvar. Sem filtros.
   PINTURA (só ao lado da sede da ABSOCORP): ver cor e acabamento na própria nave e pintar; o que é preciso para liberar cada um está em oficina.js.
   LOJA (menu de pausa): a mesma tela de pintura, em qualquer lugar. O que está preso pode ser comprado com o saldo de anéis.
   O jogo (game.js) passa em ligar() como abrir, fechar e salvar a foto.
   ============================================================ */
const Estudio = (() => {
  const el = document.createElement('div'); el.id = 'estudio'; el.style.display = 'none'; document.body.appendChild(el);
  let modo = '', ac = {}, yaw = 0, pit = 0, dist = 14, dA = 14, alvo = {}, antes = {};
  const pts = new Map(), f = new THREE.Vector3(), r = new THREE.Vector3(), up = new THREE.Vector3(), d = new THREE.Vector3();
  const bt = (txt, fn, cls) => { const b = document.createElement('button'); b.className = 'tbtn ' + (cls || ''); b.textContent = txt; b.onclick = e => { e.stopPropagation(); fn(b); }; el.appendChild(b); return b; };
  // cor e acabamento se combinam. Item bloqueado pode ser visto na nave, mas não aplicado: a linha de texto diz o que falta
  function montarPintura() {
    antes = { cor: Heroi.cor, acab: Heroi.acab }; alvo = Object.assign({}, antes);
    const info = document.createElement('div'); info.className = 'info'; const tt = document.createElement('b'); tt.className = 'pt'; tt.textContent = modo === 'loja' ? 'Loja de pinturas' : 'Pintura'; el.appendChild(tt); info.setAttribute('aria-live', 'polite'); const nm = {}; let sim;
    const fila = (lista, chave, por) => { const l = document.createElement('div'); l.className = 'cores'; for (const [id, nome, hex] of lista) { nm[id] = nome; const b = document.createElement('button'), f = Oficina.falta(id); b.className = 'cor' + (f ? ' presa' : ''); if (hex) b.style.background = hex; else b.dataset.ac = id; b.title = nome; b.setAttribute('aria-label', nome + (f ? ', bloqueado: ' + f : ''));
      b.dataset.id = id; b.onclick = e => { e.stopPropagation(); if (gasto) return; alvo[chave] = id; por(id); mostrar(); }; l.appendChild(b); } el.appendChild(l); };
    const mostrar = () => { for (const b of el.querySelectorAll('.cor')) { const on = b.dataset.id === alvo.cor || b.dataset.id === alvo.acab; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } el.style.setProperty('--tinta', Heroi.CORES.find(c => c[0] === alvo.cor)[2]);
      info.textContent = ''; const t = document.createElement('b'); t.textContent = nm[alvo.cor] + ' · ' + nm[alvo.acab]; info.appendChild(t); let ok = true;
      for (const id of [alvo.cor, alvo.acab]) { const f = Oficina.falta(id); if (!f) continue; ok = false; const p = document.createElement('p'); p.textContent = '🔒 ' + nm[id] + ': ' + f + ' · ' + Oficina.preco(id) + ' anéis'; info.appendChild(p); }
      const s = document.createElement('p'); s.className = 'saldo'; s.textContent = 'Saldo: ' + Carteira.saldo + ' anéis'; info.appendChild(s); const v = Oficina.preco(alvo.cor) + Oficina.preco(alvo.acab); sim.disabled = v > Carteira.saldo; sim.textContent = ok ? 'Pintar' : v > Carteira.saldo ? 'Faltam ' + (v - Carteira.saldo) + ' anéis' : 'Comprar por ' + v + ' anéis';
      for (const b of el.querySelectorAll('.cor.presa')) if (Oficina.livre(b.dataset.id)) { b.classList.remove('presa'); b.setAttribute('aria-label', nm[b.dataset.id]); } };
    const agir = () => { if (gasto) return; let comprou = false; for (const id of [alvo.cor, alvo.acab]) if (!Oficina.livre(id)) { if (!Oficina.comprar(id)) return; comprou = true; } if (comprou) { ac.comprou(); mostrar(); } else aplicar(); };
    el.appendChild(info); fila(Heroi.CORES, 'cor', Heroi.pintar); fila(Heroi.ACABAMENTOS, 'acab', Heroi.acabar); sim = bt('Pintar', agir, 'sim'); bt('Voltar', () => fechar()); mostrar();
  }
  // jato de tinta: a névoa cobre a nave, o som sai e a tela fecha com a pintura nova
  let gasto = 0;
  function aplicar() {
    if (gasto) return; if (!Carteira.tudo) try { localStorage.setItem('elyPintura', alvo.cor + '|' + alvo.acab); } catch (_) {} antes = alvo;
    const n = document.createElement('div'); n.className = 'nevoa'; for (let i = 0; i < 7; i++) n.appendChild(document.createElement('i')); el.appendChild(n); el.classList.add('jato'); ac.jato(); gasto = setTimeout(() => { gasto = 0; fechar(); }, 1500);
  }
  function abrir(m, o) {
    modo = m; yaw = o.yaw; pit = o.pit; dist = dA = o.dist || 14; el.textContent = ''; el.className = m === 'loja' ? 'pintura' : m; pts.clear();
    if (m === 'foto') { bt('Salvar foto', b => { ac.foto(); b.textContent = 'Salva ✓'; setTimeout(() => { b.textContent = 'Salvar foto'; }, 1600); }, 'sim'); bt('Voltar', () => fechar()); }
    else montarPintura();
    el.style.display = 'flex'; document.body.classList.add('estudio');
  }
  function fechar() { if (!modo) return; clearTimeout(gasto); gasto = 0; if (modo !== 'foto') { Heroi.pintar(antes.cor); Heroi.acabar(antes.acab); } modo = ''; el.style.display = 'none'; document.body.classList.remove('estudio'); ac.fechou(); }
  const naTela = e => modo && !el.contains(e.target);
  addEventListener('pointerdown', e => { if (naTela(e)) pts.set(e.pointerId, [e.clientX, e.clientY]); });
  addEventListener('pointermove', e => {
    const p = modo && pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1];
    if (pts.size === 2) { const o = [...pts.entries()].find(k => k[0] !== e.pointerId)[1], a = Math.hypot(p[0] - o[0], p[1] - o[1]), b = Math.hypot(e.clientX - o[0], e.clientY - o[1]); zoom(a / Math.max(b, 1)); }
    else { yaw -= dx * .006; pit = Utils.clamp(pit + dy * .005, -1.4, 1.4); }
    p[0] = e.clientX; p[1] = e.clientY;
  });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => pts.delete(e.pointerId));
  const zoom = k => { dist = Utils.clamp(dist * k, 6, modo === 'foto' ? 90 : 48); };
  addEventListener('wheel', e => { if (modo) zoom(Math.exp(Utils.dente(e) * .12)); }, { passive: true });
  // pos/nariz da nave e "para cima"; devolve a câmera pronta. chao(p): empurra p para fora do solo
  function camera(cam, pos, nose, cima, chao, dt) {
    dA += (dist - dA) * Math.min(1, 10 * dt); up.copy(cima); f.copy(nose).addScaledVector(up, -nose.dot(up)); if (f.lengthSq() < 1e-4) f.set(up.y, up.z, up.x).cross(up); f.normalize(); r.crossVectors(f, up);
    d.copy(f).multiplyScalar(-Math.cos(yaw)).addScaledVector(r, Math.sin(yaw)).multiplyScalar(Math.cos(pit)).addScaledVector(up, Math.sin(pit));
    cam.position.copy(pos).addScaledVector(d, dA); chao(cam.position); cam.up.copy(up); cam.lookAt(pos); if (modo !== 'foto') cam.rotateX(-cam.fov * .0048); cam.up.set(0, 1, 0);
  }
  return { abrir, fechar, camera, girar(x, y) { yaw -= x; pit = Utils.clamp(pit + y, -1.4, 1.4); }, ligar(a) { ac = a; }, get on() { return modo; } };
})();
