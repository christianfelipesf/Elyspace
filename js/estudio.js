'use strict';
/* ============================================================
   MÓDULO: Estudio — câmera livre em volta da nave com o jogo congelado. Serve a duas telas:
   FOTO (menu de pausa): girar, aproximar e salvar. Sem filtros. Com "Câmera livre" a câmera se solta da nave e voa por perto (teclado e mouse, dois dedões ou os dois analógicos).
   PINTURA (só ao lado da sede da ABSOCORP): ver cor e acabamento na própria nave e pintar; o que é preciso para liberar cada um está em oficina.js.
   LOJA (menu de pausa): a mesma tela de pintura, em qualquer lugar. O que está preso pode ser comprado com o saldo de anéis.
   O jogo (game.js) passa em ligar() como abrir, fechar e salvar a foto.
   ============================================================ */
const Estudio = (() => {
  const el = document.createElement('div'); el.id = 'estudio'; el.style.display = 'none'; document.body.appendChild(el);
  let modo = '', ac = {}, yaw = 0, pit = 0, dist = 14, dA = 14, alvo = {}, antes = {};
  const pts = new Map(), f = new THREE.Vector3(), r = new THREE.Vector3(), up = new THREE.Vector3(), d = new THREE.Vector3();
  const bt = (txt, fn, cls) => { const b = document.createElement('button'); b.className = 'tbtn ' + (cls || ''); b.textContent = txt; b.onclick = e => { e.stopPropagation(); fn(b); }; el.appendChild(b); return b; };
  // ---------- CÂMERA LIVRE (só na foto): cp é o lugar dela a partir da nave; ly/lp, para onde olha
  const ALCANCE = 1500, cp = new THREE.Vector3(), l = new THREE.Vector3(), mv = new THREE.Vector3(), tecla = new Set(); let livre = false, solta = false, desf = 0, ly = 0, lp = 0, vel = 0, fov = 50, eixoX = 0, eixoY = 0;
  function soltar(b) { livre = !livre; solta = false; vel = 0; fov = 50; tecla.clear(); pts.clear(); b.textContent = livre ? 'Câmera na nave' : 'Câmera livre'; b.blur(); dica.textContent = livre ? Controle.diz('WASD anda · Q e E desce e sobe · Shift corre · arraste para olhar · roda dá zoom', 'dedo na esquerda anda · dedo na direita olha', 'analógico esquerdo anda · direito olha') : ''; }
  let dica = null;
  addEventListener('keydown', e => { if (livre && !e.ctrlKey && !e.metaKey && /^(Key[WASDQE]|Arrow\w+|Shift\w+)$/.test(e.code)) { tecla.add(e.code); e.preventDefault(); } });
  addEventListener('keyup', e => tecla.delete(e.code)); addEventListener('blur', () => { tecla.clear(); pts.clear(); });
  function voar(cam, pos, chao, dt) { // f, r e up já são o referencial da nave
    if (!solta) { solta = true; cp.copy(cam.position).sub(pos); l.copy(cp).multiplyScalar(-1).normalize(); ly = Math.atan2(l.dot(r), l.dot(f)); lp = Math.asin(Utils.clamp(l.dot(up), -1, 1)); }
    const T = (a, b) => (tecla.has(a) || tecla.has(b) ? 1 : 0); let x = T('KeyD', 'ArrowRight') - T('KeyA', 'ArrowLeft') + eixoX, y = T('KeyW', 'ArrowUp') - T('KeyS', 'ArrowDown') - eixoY; const z = T('KeyE') - T('KeyQ');
    for (const p of pts.values()) if (p[2]) { x += Utils.clamp((p[0] - p[3]) / 60, -1, 1); y -= Utils.clamp((p[1] - p[4]) / 60, -1, 1); }
    l.copy(f).multiplyScalar(Math.cos(ly)).addScaledVector(r, Math.sin(ly)).multiplyScalar(Math.cos(lp)).addScaledVector(up, Math.sin(lp)); d.copy(f).multiplyScalar(-Math.sin(ly)).addScaledVector(r, Math.cos(ly));
    mv.copy(l).multiplyScalar(y).addScaledVector(d, x).addScaledVector(up, z); const q = Math.min(1, mv.length()); vel = q > .02 ? Math.min(90, Math.max(8, vel) + 22 * dt) : 0; // começa devagar para enquadrar e ganha velocidade enquanto anda
    if (q > .02) cp.addScaledVector(mv.normalize(), vel * q * (T('ShiftLeft', 'ShiftRight') ? 4 : 1) * dt).clampLength(0, ALCANCE);
    cam.position.copy(pos).add(cp); chao(cam.position); cp.copy(cam.position).sub(pos); cam.up.copy(up); cam.lookAt(mv.copy(cam.position).add(l)); cam.up.set(0, 1, 0); if (Math.abs(cam.fov - fov) > .01) { cam.fov = fov; cam.updateProjectionMatrix(); }
  }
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
    modo = m; yaw = o.yaw; pit = o.pit; dist = dA = o.dist || 14; el.textContent = ''; el.className = m === 'loja' ? 'pintura' : m; pts.clear(); livre = false; eixoX = eixoY = 0;
    if (m === 'foto') { bt('Salvar foto', b => { ac.foto(); b.textContent = 'Salva ✓'; setTimeout(() => { b.textContent = 'Salvar foto'; }, 1600); }, 'sim'); bt('Câmera livre', soltar); if (Brilho.ligado && Brilho.foca) { desf = 0; Pos.ponto.set(-1, -1, .016); bt('Desfoque: não', b => { desf = (desf + 1) % 4; Pos.ponto.z = [.016, .007, .016, .03][desf]; if (!desf) Pos.ponto.x = -1; b.textContent = 'Desfoque: ' + ['não', 'leve', 'médio', 'forte'][desf]; b.classList.toggle('sim', desf > 0); b.setAttribute('aria-pressed', desf > 0); b.blur(); dica.textContent = desf ? 'Toque na imagem para escolher onde focar' : ''; }).setAttribute('aria-pressed', false); } bt('Voltar', () => fechar()); dica = document.createElement('div'); dica.className = 'info'; dica.setAttribute('aria-live', 'polite'); el.prepend(dica); }
    else montarPintura();
    el.style.display = 'flex'; document.body.classList.add('estudio');
  }
  function fechar() { if (!modo) return; clearTimeout(gasto); gasto = 0; if (modo !== 'foto') { Heroi.pintar(antes.cor); Heroi.acabar(antes.acab); } modo = ''; livre = false; desf = 0; Pos.foco = 0; tecla.clear(); el.style.display = 'none'; document.body.classList.remove('estudio'); ac.fechou(); }
  const naTela = e => modo && !el.contains(e.target);
  addEventListener('pointerdown', e => { if (naTela(e)) pts.set(e.pointerId, [e.clientX, e.clientY, livre && e.pointerType === 'touch' && e.clientX < innerWidth / 2, e.clientX, e.clientY]); });
  addEventListener('pointermove', e => {
    const p = modo && pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1];
    if (livre) { if (!p[2]) olhar(dx * .0045 * fov / 50, dy * .0045 * fov / 50); }
    else if (pts.size === 2) { const o = [...pts.entries()].find(k => k[0] !== e.pointerId)[1], a = Math.hypot(p[0] - o[0], p[1] - o[1]), b = Math.hypot(e.clientX - o[0], e.clientY - o[1]); zoom(a / Math.max(b, 1)); }
    else { yaw -= dx * .006; pit = Utils.clamp(pit + dy * .005, -1.4, 1.4); }
    p[0] = e.clientX; p[1] = e.clientY;
  });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { const p = pts.get(e.pointerId); if (n === 'pointerup' && p && desf && naTela(e) && Math.hypot(e.clientX - p[3], e.clientY - p[4]) < 6) { Pos.ponto.x = e.clientX / innerWidth; Pos.ponto.y = 1 - e.clientY / innerHeight; } pts.delete(e.pointerId); }); // toque sem arrastar: foca ali
  const olhar = (x, y) => { ly -= x; lp = Utils.clamp(lp + y, -1.5, 1.5); }; // arrastar puxa a paisagem
  const zoom = k => { if (livre) { fov = Utils.clamp(fov * k, 12, 85); return; } dist = Utils.clamp(dist * k, 6, modo === 'foto' ? 90 : 48); };
  addEventListener('wheel', e => { if (modo) zoom(Math.exp(Utils.dente(e) * .12)); }, { passive: true });
  // pos/nariz da nave e "para cima"; devolve a câmera pronta. chao(p): empurra p para fora do solo
  function camera(cam, pos, nose, cima, chao, dt) { enquadrar(cam, pos, nose, cima, chao, dt); Pos.foco = desf ? Math.max(1, cam.position.distanceTo(pos)) : 0; } // foco na nave
  function enquadrar(cam, pos, nose, cima, chao, dt) {
    dA += (dist - dA) * Math.min(1, 10 * dt); up.copy(cima); f.copy(nose).addScaledVector(up, -nose.dot(up)); if (f.lengthSq() < 1e-4) f.set(up.y, up.z, up.x).cross(up); f.normalize(); r.crossVectors(f, up);
    if (livre && solta) return voar(cam, pos, chao, dt); if (!livre && cam.fov !== 50) { cam.fov = 50; cam.updateProjectionMatrix(); }
    d.copy(f).multiplyScalar(-Math.cos(yaw)).addScaledVector(r, Math.sin(yaw)).multiplyScalar(Math.cos(pit)).addScaledVector(up, Math.sin(pit));
    cam.position.copy(pos).addScaledVector(d, dA); chao(cam.position); cam.up.copy(up); cam.lookAt(pos); if (modo !== 'foto') cam.rotateX(-cam.fov * .0048); cam.up.set(0, 1, 0); if (livre) voar(cam, pos, chao, dt); // solta de onde estava
  }
  return { abrir, fechar, camera, girar(x, y) { if (livre) { olhar(-x, -y); return; } yaw -= x; pit = Utils.clamp(pit + y, -1.4, 1.4); }, ligar(a) { ac = a; }, andar(x, y) { eixoX = x; eixoY = y; }, get livre() { return livre; }, get on() { return modo; } };
})();
