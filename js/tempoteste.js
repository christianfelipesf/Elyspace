'use strict';
/* ============================================================
   MÓDULO: Tempo de teste — hora do dia, clima e mapa do tempo no menu Testes (Configurações → Testes)
   A hora vale para o lugar da nave, em qualquer mundo (na Terra anda o Sol; nos outros, gira o mundo com a nave: game.js). No espaço não há hora. O clima escolhido vale no planeta inteiro até voltar ao "natural"; no natural cada lugar tem o seu
   (meteo.js, tormenta.js) e o mapa mostra essas tempestades em volta da nave. Nada roda com o menu fechado.
   ============================================================ */
const TempoTeste = (() => {
  // chuva, neve, tempestade, nublado e a umidade que as nuvens veem
  const FORCA = { natural: [null, null, null, null, null], 'céu limpo': [0, false, null, 0, .2], 'nuvem carregada': [0, false, null, 1, .8], chuva: [.6, false, null, 1, .76], tempestade: [1, false, null, 1, .88], neve: [.8, true, null, 1, .76], nevasca: [.5, null, 'nevasca', 1, .8], granizo: [.8, null, 'granizo', 1, .88], 'chuva congelada': [.7, null, 'gelo', 1, .8], areia: [0, null, 'areia', 0, .3], terra: [0, null, 'terra', 0, .3] };
  const CORM = { nevasca: [255, 255, 255], soprada: [190, 215, 255], granizo: [90, 255, 235], gelo: [120, 170, 255], areia: [255, 205, 70], terra: [240, 120, 50] }, ALCS = [6e4, 2.4e5, 1.2e6], MW = 60, dP = new THREE.Vector3(), eL = new THREE.Vector3(), eN = new THREE.Vector3(), dQ = new THREE.Vector3();
  const caixa = document.getElementById('tTempo'), bts = {}; let escala = 0, climaAt = 'natural', pediu = 0;
  const lugar = () => dP.copy(Cena.cam.position).sub(Espaco.CEN).normalize(), naTerra = () => Espaco.luz.terra && Cena.cam.position.distanceTo(Espaco.CEN) < Config.terraR * 2.5;
  const cria = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; caixa.appendChild(e); return e; };
  const linha = () => cria('div', 'tempoL'), bot = (p, t, f) => { const b = document.createElement('button'); b.className = 'tbtn'; b.textContent = t; b.onclick = () => f(b); p.appendChild(b); return b; };
  const acertar = h => { if (naTerra()) { Espaco.acertarHora(lugar(), h); rotulo(); } else if (API.acertar && API.acertar(h)) rotulo(); }, marca = (g, k) => { for (const q in g) { g[q].classList.toggle('on', q === k); g[q].setAttribute('aria-pressed', q === k); } };
  // BIOMAS: leva a nave até o lugar mais perto daquele tipo (Mundos.achar) e deixa o dia claro
  cria('h3', '', 'Ir para um bioma'); const API = { FORCA, ir: null, acertar: null }; { const l = linha(); for (const n of Mundos.BIOMAS) bot(l, n[0].toUpperCase() + n.slice(1), b => { const t = b.textContent, d = naTerra() && API.ir && Mundos.achar(n, ...lugar().toArray()); if (!d) { b.textContent = 'não encontrado'; setTimeout(() => b.textContent = t, 2000); return; } API.ir(dP.fromArray(d), n); Espaco.acertarHora(dP, 9.5); }); }
  cria('small', 'pinfo', 'Leva a nave ao lugar mais perto desse tipo. Só funciona na Terra.');
  cria('h3', '', 'Hora do dia'); const rot = cria('div', 'tempoH'), slider = cria('input'); slider.type = 'range'; slider.min = 0; slider.max = 23.75; slider.step = .25; slider.setAttribute('aria-label', 'Hora do dia'); slider.oninput = () => acertar(+slider.value);
  { const l = linha(); for (const [t, h] of [['Amanhecer', 6.2], ['Meio-dia', 12], ['Pôr do sol', 17.7], ['Noite', 23]]) bot(l, t, () => { slider.value = h; acertar(h); }); }
  cria('h3', '', 'Clima'); { const l = linha(); for (const k in FORCA) bts[k] = bot(l, k, () => { climaAt = k; Espaco.forcarClima(...FORCA[k].slice(0, 4)); Meteo.forcar(FORCA[k][4]); marca(bts, k); }); bot(l, 'trazer furacão', b => { const ok = naTerra() && Meteo.trazer(lugar()); b.textContent = ok ? 'furacão perto ✓' : 'sem mar perto'; setTimeout(() => b.textContent = 'trazer furacão', 2500); mapa.y = mapa.i = mapa.t = 0; }); marca(bts, climaAt); }
  cria('small', 'pinfo', 'Natural: cada lugar tem o seu tempo. Os outros valem no planeta inteiro até você voltar ao natural.');
  cria('h3', '', 'Mapa do tempo'); const c = cria('canvas', 'tempoM'); c.width = c.height = MW; const mapa = { x: c.getContext('2d'), im: new ImageData(MW, MW), y: 0, i: 0, t: 0, base: new THREE.Vector3(), alc: 0 };
  { const l = linha(), e = {}; for (const [i, t] of ['40 km', '160 km', '800 km'].entries()) e[t] = bot(l, t, () => { escala = i; mapa.y = mapa.i = mapa.t = 0; marca(e, t); }); marca(e, '40 km'); }
  { const g = cria('div', 'tempoG'); for (const [t, k] of [['nuvens', [165, 175, 185]], ['chuva', [40, 110, 255]], ['temporal', [150, 60, 255]], ['nevasca', CORM.nevasca], ['neve soprada', CORM.soprada], ['granizo', CORM.granizo], ['chuva congelada', CORM.gelo], ['areia', CORM.areia], ['terra', CORM.terra], ['furacão', [255, 60, 70]]]) { const s = document.createElement('span'), i = document.createElement('i'); i.style.background = 'rgb(' + k + ')'; s.append(i, document.createTextNode(t)); g.appendChild(s); } }
  function rotulo() { const h = Espaco.relogio, tx = h.hora ? h.hora + ' · ' + h.data : 'no espaço'; if (rot.textContent !== tx) rot.textContent = tx; }
  function eixos(d) { eL.set(0, 1, 0).cross(d); if (eL.lengthSq() < 1e-6) eL.set(1, 0, 0); eL.normalize(); eN.crossVectors(d, eL); }
  // norte em cima, a nave no meio. Alguns pontos por quadro; pronto, espera e refaz (as tempestades andam)
  function quadro() {
    if (!caixa.offsetParent) { pediu = 0; return; } pediu = requestAnimationFrame(quadro); rotulo(); if (document.activeElement !== slider) slider.value = Espaco.relogio.h; if (!naTerra()) return; const m = mapa, agora = performance.now(); if (agora < m.t) return;
    if (m.y === 0 && m.i === 0) { m.base.copy(lugar()); m.alc = ALCS[escala] / Config.terraR; } eixos(m.base); const D = m.im.data, fim = agora + 7;
    while (m.y < MW && performance.now() < fim) { { const i = m.i; dQ.copy(m.base).addScaledVector(eL, (i / (MW - 1) * 2 - 1) * m.alc).addScaledVector(eN, (1 - m.y / (MW - 1) * 2) * m.alc).normalize(); const [n, k, nub, chu] = Tormenta.em(dQ.x, dQ.y, dQ.z), c = Planetas.campoTerra(dQ.x, dQ.y, dQ.z), mar = c.v < .001, q = (m.y * MW + i) * 4; let R = mar ? 16 : 58 + c.u * 60, G = mar ? 42 : 84, B = mar ? 74 : 46; const mis = (p, a) => { R += (p[0] - R) * a; G += (p[1] - G) * a; B += (p[2] - B) * a; }; mis([165, 175, 185], nub * .5); mis([40, 110, 255], Math.min(1, chu * 1.6) * .75); mis([150, 60, 255], Math.max(0, chu - .6) * 2); if (n) mis(CORM[n], Math.min(1, k * 1.3) * .9); D[q] = R; D[q + 1] = G; D[q + 2] = B; D[q + 3] = 255; } if (++m.i >= MW) { m.i = 0; m.y++; } }
    if (m.y < MW) return; m.y = 0; m.t = agora + 2500; const x = m.x; x.putImageData(m.im, 0, 0);
    for (const f of [Meteo.PERTO, Meteo.GIG]) if (f.dir) { dQ.set(...f.dir).sub(m.base); const X = (dQ.dot(eL) / m.alc + 1) * MW / 2, Y = (1 - dQ.dot(eN) / m.alc) * MW / 2, r = f.r / m.alc * MW / 2; if (dQ.length() > 1.5 || X + r < 0 || Y + r < 0 || X - r > MW || Y - r > MW) continue; x.strokeStyle = '#ff3c46'; x.lineWidth = 1.5; for (const q of [1, .6, .25]) { x.beginPath(); x.arc(X, Y, Math.max(1.5, r * q), 0, 7); x.stroke(); } }
    dQ.set(0, 0, -1).applyQuaternion(Cena.cam.quaternion); const w = Math.atan2(dQ.dot(eL), dQ.dot(eN)); x.save(); x.translate(MW / 2, MW / 2); x.rotate(w); x.fillStyle = '#fff'; x.strokeStyle = '#000'; x.lineWidth = .8; x.beginPath(); x.moveTo(0, -4.5); x.lineTo(3, 3.5); x.lineTo(0, 2); x.lineTo(-3, 3.5); x.closePath(); x.fill(); x.stroke(); x.restore();
  }
  new IntersectionObserver(e => { if (e[e.length - 1].isIntersecting && !pediu) { mapa.y = mapa.i = mapa.t = 0; pediu = requestAnimationFrame(quadro); } }).observe(caixa);
  return API;
})();
