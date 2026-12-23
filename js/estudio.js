'use strict';
/* ============================================================
   MÓDULO: Estudio — câmera livre em volta da nave com o jogo congelado. Serve a duas telas:
   FOTO (menu de pausa): girar, aproximar e salvar. Sem filtros.
   PINTURA (só ao lado da sede da ABSOCORP): ver as cores na própria nave e aplicar.
   O jogo (game.js) passa em ligar() como abrir, fechar e salvar a foto.
   ============================================================ */
const Estudio = (() => {
  const el = document.createElement('div'); el.id = 'estudio'; el.style.display = 'none'; document.body.appendChild(el);
  let modo = '', ac = {}, yaw = 0, pit = 0, dist = 14, dA = 14, alvo = '', antes = '';
  const pts = new Map(), f = new THREE.Vector3(), r = new THREE.Vector3(), up = new THREE.Vector3(), d = new THREE.Vector3();
  const bt = (txt, fn, cls) => { const b = document.createElement('button'); b.className = 'tbtn ' + (cls || ''); b.textContent = txt; b.onclick = e => { e.stopPropagation(); fn(b); }; el.appendChild(b); return b; };
  function abrir(m, o) {
    modo = m; yaw = o.yaw; pit = o.pit; dist = dA = o.dist || 14; el.textContent = ''; el.className = m; pts.clear();
    if (m === 'foto') { bt('Salvar foto', b => { ac.foto(); b.textContent = 'Salva ✓'; setTimeout(() => { b.textContent = 'Salvar foto'; }, 1600); }, 'sim'); bt('Voltar', () => fechar()); }
    else {
      antes = alvo = Heroi.cor; const l = document.createElement('div'); l.className = 'cores'; el.appendChild(l);
      for (const [id, nome, hex] of Heroi.CORES) { const b = document.createElement('button'); b.className = 'cor' + (id === alvo ? ' on' : ''); b.style.background = hex; b.title = nome; b.setAttribute('aria-label', nome); b.onclick = e => { e.stopPropagation(); alvo = id; Heroi.pintar(id); for (const x of l.children) x.classList.toggle('on', x === b); }; l.appendChild(b); }
      bt('Aplicar', () => { try { localStorage.setItem('elyPintura', alvo); } catch (_) {} antes = alvo; fechar(); }, 'sim'); bt('Voltar', () => fechar());
    }
    el.style.display = 'flex'; document.body.classList.add('estudio');
  }
  function fechar() { if (!modo) return; if (modo === 'pintura' && antes !== alvo) Heroi.pintar(antes); modo = ''; el.style.display = 'none'; document.body.classList.remove('estudio'); ac.fechou(); }
  const naTela = e => modo && !el.contains(e.target);
  addEventListener('pointerdown', e => { if (naTela(e)) pts.set(e.pointerId, [e.clientX, e.clientY]); });
  addEventListener('pointermove', e => {
    const p = modo && pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1];
    if (pts.size === 2) { const o = [...pts.entries()].find(k => k[0] !== e.pointerId)[1], a = Math.hypot(p[0] - o[0], p[1] - o[1]), b = Math.hypot(e.clientX - o[0], e.clientY - o[1]); zoom(a / Math.max(b, 1)); }
    else { yaw -= dx * .006; pit = Utils.clamp(pit + dy * .005, -1.4, 1.4); }
    p[0] = e.clientX; p[1] = e.clientY;
  });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => pts.delete(e.pointerId));
  const zoom = k => { dist = Utils.clamp(dist * k, 6, modo === 'foto' ? 90 : 26); };
  addEventListener('wheel', e => { if (modo) zoom(Math.exp(Math.sign(e.deltaY) * .12)); }, { passive: true });
  // pos/nariz da nave e "para cima"; devolve a câmera pronta. chao(p): empurra p para fora do solo
  function camera(cam, pos, nose, cima, chao, dt) {
    dA += (dist - dA) * Math.min(1, 10 * dt); up.copy(cima); f.copy(nose).addScaledVector(up, -nose.dot(up)); if (f.lengthSq() < 1e-4) f.set(up.y, up.z, up.x).cross(up); f.normalize(); r.crossVectors(f, up);
    d.copy(f).multiplyScalar(-Math.cos(yaw)).addScaledVector(r, Math.sin(yaw)).multiplyScalar(Math.cos(pit)).addScaledVector(up, Math.sin(pit));
    cam.position.copy(pos).addScaledVector(d, dA); chao(cam.position); cam.up.copy(up); cam.lookAt(pos); cam.up.set(0, 1, 0);
  }
  return { abrir, fechar, camera, girar(x, y) { yaw -= x; pit = Utils.clamp(pit + y, -1.4, 1.4); }, ligar(a) { ac = a; }, get on() { return modo; } };
})();
