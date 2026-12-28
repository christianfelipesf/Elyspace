'use strict';
/* ============================================================
   MÓDULO: Tempo de teste — local, hora do dia, clima e biomas no menu Testes (Configurações → Testes)
   O local é um texto só que vale em todo o universo e leva junto hora, clima, posição da nave, câmera, gráfico e versão; colar recria a cena (game.js: TempoTeste.local e irLocal). A hora vale para o lugar da nave, em qualquer mundo (na Terra anda o Sol; nos outros, gira o mundo com a nave: game.js). No espaço não há hora.
   O clima escolhido vale no planeta inteiro até voltar ao "natural"; no natural cada lugar tem o seu (meteo.js, tormenta.js). Nada roda com o menu fechado.
   ============================================================ */
const TempoTeste = (() => {
  // chuva, neve, tempestade, nublado e a umidade que as nuvens veem
  const FORCA = { natural: [null, null, null, null, null], 'céu limpo': [0, false, null, 0, .2], 'nuvem carregada': [0, false, null, 1, .8], chuva: [.6, false, null, 1, .76], tempestade: [1, false, null, 1, .88], neve: [.8, true, null, 1, .76], nevasca: [.5, null, 'nevasca', 1, .8], granizo: [.8, null, 'granizo', 1, .88], 'chuva congelada': [.7, null, 'gelo', 1, .8], areia: [0, null, 'areia', 0, .3], terra: [0, null, 'terra', 0, .3] };
  const dP = new THREE.Vector3();
  const caixa = document.getElementById('tTempo'), bts = {}; let climaAt = 'natural', pediu = 0, auto = '';
  const lugar = () => dP.copy(Cena.cam.position).sub(Espaco.CEN).normalize(), naTerra = () => Espaco.luz.terra && Cena.cam.position.distanceTo(Espaco.CEN) < Config.terraR * 2.5;
  const cria = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; caixa.appendChild(e); return e; };
  const linha = () => cria('div', 'tempoL'), bot = (p, t, f) => { const b = document.createElement('button'); b.className = 'tbtn'; b.textContent = t; b.onclick = () => f(b); p.appendChild(b); return b; };
  const acertar = h => { if (naTerra()) { Espaco.acertarHora(lugar(), h); rotulo(); } else if (API.acertar && API.acertar(h)) rotulo(); }, marca = (g, k) => { for (const q in g) { g[q].classList.toggle('on', q === k); g[q].setAttribute('aria-pressed', q === k); } };
  const API = { FORCA, ir: null, acertar: null, local: null, irLocal: null, clima: k => { if (k && FORCA[k]) bts[k].onclick(); return climaAt; } }, avisa = (b, t) => { if (!b.dataset.t) b.dataset.t = b.textContent; b.textContent = t; clearTimeout(b.tm); b.tm = setTimeout(() => { b.textContent = b.dataset.t; delete b.dataset.t; }, 2200); };
  // lista que abre e fecha com um botão (o controle só alcança botões): a tela começa curta
  const lista = t => { const b = bot(linha(), t, () => { l.hidden = !l.hidden; b.setAttribute('aria-expanded', !l.hidden); b.classList.toggle('aberta', !l.hidden); }), l = linha(); b.classList.add('tempoA'); b.setAttribute('aria-expanded', 'false'); l.hidden = true; return l; };
  // LOCAL: o campo mostra onde a nave está; colar outro local por cima e "Ir" leva até lá
  cria('h3', '', 'Local'); const campo = cria('input', 'tempoC'); campo.type = 'text'; campo.spellcheck = false; campo.autocomplete = 'off'; campo.setAttribute('aria-label', 'Local'); campo.onfocus = () => campo.select(); campo.onclick = () => { if (campo.value === auto) campo.select(); };
  const velho = t => { const v = campo.value; campo.value = t; campo.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (_) {} campo.value = v; return ok; }, irPara = b => { const e = API.irLocal ? API.irLocal(campo.value) : 'abra uma partida'; if (e) avisa(b, e); else { auto = campo.value = ''; campo.blur(); } };
  { const l = linha(); bot(l, 'Copiar local', async b => { const t = API.local && API.local(); if (!t) { avisa(b, 'sem local aqui'); return; } let ok = true; try { await navigator.clipboard.writeText(t); } catch (_) { ok = velho(t); } auto = campo.value = t; avisa(b, ok ? 'copiado ✓' : 'copie do campo abaixo'); }); const b = bot(l, 'Ir para o local', irPara);
    caixa.appendChild(campo); /* botões antes do campo: o primeiro da tela ganha o foco e, no celular, abriria o teclado */
    campo.addEventListener('keydown', e => { if (e.key === 'Escape') return; e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); irPara(b); } }); }
  cria('h3', '', 'Hora do dia'); const rot = cria('div', 'tempoH'), slider = cria('input'); slider.type = 'range'; slider.min = 0; slider.max = 23.75; slider.step = .25; slider.setAttribute('aria-label', 'Hora do dia'); slider.oninput = () => acertar(+slider.value);
  { const l = lista('Clima'); for (const k in FORCA) bts[k] = bot(l, k, () => { climaAt = k; Espaco.forcarClima(...FORCA[k].slice(0, 4)); Meteo.forcar(FORCA[k][4]); marca(bts, k); }); bot(l, 'trazer furacão', b => avisa(b, naTerra() && Meteo.trazer(lugar()) ? 'furacão perto ✓' : 'sem mar perto')); marca(bts, climaAt); }
  // BIOMAS: leva a nave até o lugar mais perto daquele tipo na Terra (Mundos.achar) e deixa o dia claro
  { const l = lista('Ir para um bioma'); for (const n of Mundos.BIOMAS) bot(l, n[0].toUpperCase() + n.slice(1), b => { const d = naTerra() && API.ir && Mundos.achar(n, ...lugar().toArray()); if (!d) { avisa(b, naTerra() ? 'não encontrado' : 'só na Terra'); return; } API.ir(dP.fromArray(d), n); Espaco.acertarHora(dP, 9.5); }); }
  function rotulo() { const h = Espaco.relogio, tx = h.hora ? h.hora + ' · ' + h.data : 'no espaço'; if (rot.textContent !== tx) rot.textContent = tx; }
  function quadro() {
    if (!caixa.offsetParent) { pediu = 0; return; } pediu = requestAnimationFrame(quadro); rotulo(); if (document.activeElement !== slider) slider.value = Espaco.relogio.h;
    if (campo.value === auto && (document.activeElement !== campo || !auto)) { const t = API.local && API.local() || ''; if (t !== auto) auto = campo.value = t; }
  }
  new IntersectionObserver(e => { if (e[e.length - 1].isIntersecting && !pediu) pediu = requestAnimationFrame(quadro); }).observe(caixa);
  return API;
})();
