// Radar do original (js/game.js): ícone + nome + distância de cada lugar, seta na borda para o que está fora da tela.
import { Vector3 } from '@babylonjs/core';
import { fmtKm, fmtLuz } from './config.js';
const ANOES = ['Ceres', 'Plutão', 'Éris'], clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const icone = b => b.nome === 'Terra' ? '◉' : b.nome === 'Sol' ? '☀' : b.nome === 'Lua' ? '☾' : ANOES.includes(b.nome) ? '◌' : b.nome.startsWith('Cometa') ? '☄' : b.nome.startsWith('Cinturão') ? '⁂' : b.nome.startsWith('Estação') ? '✚' : b.estrela ? '✦' : /Nebulosa|Berçário|Remanescente|Saco/.test(b.nome) ? '☁' : /Galáxia/.test(b.nome) ? '❂' : b.deep ? '✹' : '●';
export function criarRadar(alvos, projetar) {
  const raiz = document.getElementById('radar');
  const itens = alvos.map((b, i) => { const el = document.createElement('div'); el.className = 'rmk'; el.innerHTML = '<i></i><b></b><span></span>'; raiz.appendChild(el); el.style.setProperty('--c', b.cor || '#9cf'); el.style.display = 'none'; el.children[1].textContent = b.nome; return { b, i, el, ic: icone(b), cls: (b.area ? 'area' : 'mundo' + (ANOES.includes(b.nome) ? ' anao' : '')) }; });
  let q = 0;
  return { itens, quadro(noEspaco, iAlvo, nearest, alt, mv) {
    raiz.style.display = noEspaco ? '' : 'none'; if (!noEspaco) return; const W = innerWidth, H = innerHeight, peq = W < 640 || H < 480, ocup = []; raiz.classList.toggle('peq', peq); let borda = 0; q++;
    itens.sort((a, b) => (a.i === iAlvo ? -1 : b.i === iAlvo ? 1 : (a.b.dist - a.b.R) - (b.b.dist - b.b.R)));
    for (const it of itens) {
      const b = it.b, alvo = it.i === iAlvo, d = Math.max(0, b.dist - b.R); let on = !(b === nearest && alt < b.R * 2.5) && !(b.perto && d > b.perto) && !(b.pai && b.dist > 4e6 && !alvo) && !(b.luzPropria && !b.estrela && b.dist > 6e7 && !alvo) && !(b.area && d < 1500);
      const p = on && projetar(b.mp, true); if (on) { const vis = !p.atras && p.x > W * .02 && p.x < W * .98 && p.y > H * .03 && p.y < H * .97;
        if (!vis && !alvo && borda >= (peq ? 3 : 5)) on = false; else {
          let sx = p.x, sy = p.y, ang = 0; if (!vis) { borda++; let mx = (sx / W - .5) * 2, my = (sy / H - .5) * 2; if (p.atras) { mx = -mx; my = -my; } const k = 1 / Math.max(Math.abs(mx) / .9, Math.abs(my) / .86, 1e-4); mx *= k; my *= k; ang = Math.atan2(my * H, mx * W); sx = clamp((mx * .5 + .5) * W, 16, W - 16); sy = clamp((my * .5 + .5) * H, peq ? 96 : 132, H - (peq ? 64 : 72)); }
          const esq = sx > W * .62; let livre = true; for (const o of ocup) if (Math.abs(o[0] - sx) < 70 && Math.abs(o[1] - sy) < 16) { livre = false; break; } if (livre || alvo) ocup.push([sx, sy]);
          const cls = 'rmk ' + it.cls + (vis ? '' : ' borda') + (alvo ? ' alvo' : '') + (livre || alvo ? '' : ' mudo') + (esq ? ' esq' : ''); if (cls !== it.ca) it.el.className = it.ca = cls;
          if ((q & 7) === 1 || alvo !== it.al) { it.el.children[2].textContent = fmtKm(d) + (alvo ? ' · luz/rádio ' + fmtLuz(d) : ''); it.al = alvo; }
          it.el.style.transform = `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px)` + (esq ? ' translateX(calc(-100% + 18px))' : ''); const c = it.el.children[0], t = vis ? it.ic : '➤'; c.style.transform = vis ? '' : `rotate(${ang.toFixed(3)}rad)`; if (c.textContent !== t) c.textContent = t; } }
      if (on !== it.on) { it.el.style.display = on ? '' : 'none'; it.on = on; }
    } void mv; void Vector3;
  } };
}
