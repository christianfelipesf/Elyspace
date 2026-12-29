'use strict';
/* ============================================================
   MÓDULO: Meteo — o mapa do tempo da Terra
   Cada lugar tem o seu: céu limpo, nublado, chuva, ventania. As regiões têm uns 18 mil u, andam devagar com o vento e não seguem a nave:
   dá para ver de longe a nuvem escura, entrar na chuva e sair do outro lado. No deserto quase não chove.
   FURACÕES: um parado sobre o mar a 35–70 mil u de onde se voa e um gigante (raio de 300 km), que se vê do espaço. furacao.js faz o vento, o olho e a parede;
   planetas.js pinta a espiral nas nuvens vistas do alto.
   CÉLULAS: as tempestades nascem, crescem, chovem e morrem. O ar quente e úmido sobe (mais à tarde, em terra úmida e na encosta da serra; quase nada no deserto, no frio e de madrugada),
   a nuvem engrossa e ganha altura, a chuva cai com raio, o ar frio que desce sopra em volta, e ela se desfaz. Esse sopro pode levantar outra logo adiante.
   v: "umidade" do lugar, 0..1 · nub e chu saem dela, então toda chuva tem nublado em volta
   ============================================================ */
const Meteo = (() => {
  const S = Utils.suave, vn = Mundos.vn3, R = Config.terraR, F = R / 18000, FV = R / 26000, d = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), g = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  let o = Math.random() * 500, pronto = false, baixo = false; const ult = new THREE.Vector3(); let espera = 0, semMar = 0, semMarG = 0; const fur = new THREE.Vector3(), LF = 9000, aqui = { v: 0, nub: 0, chu: 0, ven: 0, grad: g };
  // dois furacões: o de perto, para voar até ele, e o gigante, do tamanho dos de verdade, que se vê do espaço
  const PERTO = { dir: null, r: LF / R, olho: 620, vento: 54, cor: [1, 1, 1], tom: [.6, .64, .72] }, GIG = { dir: null, r: 450000 / R, olho: 2200, vento: 75, cor: [1, 1, 1], tom: [.56, .6, .7] }, longe = (D, x, y, z) => Math.sqrt((x - D.dir[0]) ** 2 + (y - D.dir[1]) ** 2 + (z - D.dir[2]) ** 2) * R;
  const bruto = (x, y, z) => { let v = .65 * vn(x * F + o, y * F + 9, z * F) + .35 * vn(x * F * 3.1 + o * 1.7, y * F * 3.1, z * F * 3.1 + 5); if (v > .46) v -= .3 * S(.5, .7, Planetas.campoTerra(x, y, z).u); for (const D of [PERTO, GIG]) if (D.dir) { const l = longe(D, x, y, z), r = D.r * R; if (l < r * 1.9) v = Math.max(v, .95 - .5 * S(r * .5, r * (D === GIG ? 1.05 : 1.7), l)); } for (const c of vivas) { const l = dist(c, x, y, z); if (l < c.r) v = Math.max(v, .42 + (c.pico - .42) * (1 - S(c.r * .25, c.r, l))); } return v; };
  // f: idade, 0..1 · pico: a umidade no meio dela (acima de ~.5 há nuvem, de ~.63 chove) · torre: quanto a nuvem sobe a mais · sopro: o vento frio que ela derrama
  const vivas = [], dist = (c, x, y, z) => Math.sqrt((x - c.d.x) ** 2 + (y - c.d.y) ** 2 + (z - c.d.z) ** 2) * R, PASSOS = [[0, .42], [.3, .64], [.42, 1], [.62, 1], [.8, .62], [1, .42]];
  function idade(c) { let i = 1; while (i < 5 && c.f > PASSOS[i][0]) i++; const [a, x] = PASSOS[i - 1], [b, y] = PASSOS[i], alto = v => v === 1 ? .68 + .14 * c.forca : v; c.pico = Utils.lerp(alto(x), alto(y), S(a, b, c.f)); c.r = c.r0 * (.55 + .45 * S(0, .4, c.f)); c.torre = S(.12, .45, c.f) * (1 - S(.65, .98, c.f)) * c.forca; c.sopro = S(.38, .55, c.f) * (1 - S(.7, .95, c.f)) * c.forca; }
  // energia para nascer num lugar: umidade, calor da hora e da latitude, serra que empurra o ar para cima
  function energia(p) { const c = Planetas.campoTerra(p.x, p.y, p.z), h = Espaco.relogio.h, tarde = Math.exp(-(((h - 15.5) / 3.6) ** 2)), mar = c.v < .001; return (mar ? .3 : (1 - S(.42, .58, c.u)) * (.12 + .88 * tarde) * (1 + .5 * S(80, 400, c.h))) * (1 - S(.55, .75, Math.abs(p.y))) * (.55 + .9 * bruto(p.x, p.y, p.z)); }
  function nascer(p, forca, r0, vida, f = 0) { const c = { d: p.clone().normalize(), forca, r0, vida, f, mae: false }; idade(c); vivas.push(c); return c; }
  let semCel = 8; function celulas(dt, p) {
    if (fixa !== null) return; const W = Vento.u.uVD.value;
    for (let i = vivas.length - 1; i >= 0; i--) { const c = vivas[i]; c.f += dt / c.vida; c.d.addScaledVector(W, dt * 17 / R).normalize(); /* ~40 km/h, com o vento */ idade(c);
      if (c.f > .6 && !c.mae) { c.mae = true; if (vivas.length < 6 && Math.random() < .5) { a.copy(c.d).addScaledVector(W, c.r0 * 1.25 / R).normalize(); const e = energia(a); if (e > .3) nascer(a, Math.min(1, .4 + e * .5), c.r0 * (.75 + Math.random() * .4), c.vida); } }
      if (c.f >= 1 || c.d.distanceTo(p) * R > 90000) vivas.splice(i, 1); }
    if ((semCel -= dt) <= 0) { semCel = 7; if (vivas.length < 5) { e1.set(0, 1, 0).cross(p).normalize(); e2.crossVectors(p, e1); const g1 = Math.random() * 6.283, l = (7000 + 33000 * Math.random()) / R; a.copy(p).addScaledVector(e1, Math.cos(g1) * l).addScaledVector(e2, Math.sin(g1) * l).normalize(); const e = energia(a); if (Math.random() < e * e * .6) nascer(a, Math.min(1, .45 + e * .5 + Math.random() * .15), 3800 + 4200 * Math.random(), 300 + 240 * Math.random()); } }
    if (vivas.length && (tVez -= dt) <= 0) { tVez = Cena.lite ? 8 : 4; M.vez++; } // as nuvens acompanham
  }
  let tVez = 0; const sopro = (x, y, z) => { let k = 0; for (const c of vivas) if (c.sopro > 0) k = Math.max(k, .95 * c.sopro * (1 - S(c.r * .5, c.r * 1.4, dist(c, x, y, z)))); return k; }, torre = (x, y, z) => { let k = 0; for (const c of vivas) if (c.torre > 0) k = Math.max(k, c.torre * (1 - S(c.r * .3, c.r, dist(c, x, y, z)))); return k; };
  const nub = v => S(.5, .66, v), chu = v => S(.63, .78, v), ven = (x, y, z) => Math.max(sopro(x, y, z), S(.6, .8, vn(x * FV + 40, y * FV + o * .7, z * FV)));
  function furacao(D, c, l0, l1, u) { // procura mar em volta; sem mar por perto, não há furacão. Fura só o mar aberto: nada de aeroporto embaixo
    D.dir = null; let mel = D === GIG ? 5 : 3; const n = D === GIG ? 60 : 40; (Math.abs(c.y) > .999 ? e1.set(1, 0, 0) : e1.set(0, 1, 0)).cross(c).normalize(); e2.crossVectors(c, e1); /* em cima do polo o eixo y não serve: o furacão nascia no polo exato */
    for (let i = 0; i < n && mel < 9; i++) { const q = Math.random() * 6.283, l = (l0 + Math.random() * (l1 - l0)) / R; a.copy(c).addScaledVector(e1, Math.cos(q) * l).addScaledVector(e2, Math.sin(q) * l).normalize(); if (Planetas.alturaTerra(a.x, a.y, a.z) > 0 || Pista.perto && Pista.perto(a)) continue;
      let m = 1; for (let k = 0; k < 8; k++) { b.copy(a).addScaledVector(e1, Math.cos(k * .785) * D.r * .6).addScaledVector(e2, Math.sin(k * .785) * D.r * .6).normalize(); if (Planetas.alturaTerra(b.x, b.y, b.z) <= 0) m++; } if (m > mel || !D.dir && m >= mel) { mel = m; D.dir = [a.x, a.y, a.z]; } } // fica com o lugar mais cercado de mar
    if (D.dir) u.value.set(...D.dir, D.r); else u.value.set(0, 1, 0, 0); if (D === PERTO && D.dir) fur.set(...D.dir);
  }
  // c: direção da câmera a partir do centro da Terra
  function passo(dt, c) {
    o += dt * 12 / 18000; celulas(dt, d.copy(c).normalize()); if ((espera -= dt) > 0) return aqui; espera = .4; const { x, y, z } = d.copy(c).normalize(), em = c.length() - R < 3000; if (em && baixo && ult.distanceTo(d) * R > 2e5) pronto = false; /* mudou de lugar de uma vez (nova partida) */ baixo = em; ult.copy(d);
    if (!PERTO.dir && (semMar -= .4) <= 0 || PERTO.dir && longe(PERTO, x, y, z) > 6e5) { semMar = 20; furacao(PERTO, d, 35000, 70000, Planetas.uFuT); }
    if (!GIG.dir && (semMarG -= .4) <= 0 || GIG.dir && (longe(GIG, x, y, z) > 6e6 || !pronto && longe(GIG, x, y, z) < 9e5)) { semMarG = 30; furacao(GIG, d, 1.2e6, 3e6, Planetas.uFgT); }
    Planetas.FURACOES.Terra = GIG.dir && longe(GIG, x, y, z) < GIG.r * R * 1.2 ? GIG : PERTO.dir ? PERTO : null;
    if (!pronto) { pronto = true; vivas.length = 0; for (let i = 0; i < 40 && (nub(bruto(x, y, z)) > .02 || ven(x, y, z) > .1); i++) o = Math.random() * 500; } // a partida começa com tempo bom
    const v = aqui.v = bruto(x, y, z), h = 1500 / R; aqui.nub = nub(v); aqui.chu = chu(v); aqui.ven = ven(x, y, z);
    e1.set(0, 1, 0).cross(d).normalize(); e2.crossVectors(d, e1); a.copy(d).addScaledVector(e1, h); b.copy(d).addScaledVector(e2, h); g.copy(e1).multiplyScalar((bruto(a.x, a.y, a.z) - v) / 1500).addScaledVector(e2, (bruto(b.x, b.y, b.z) - v) / 1500); return aqui;
  }
  // traz o furacão para perto da nave (menu de depuração). false: não há mar em volta
  function trazer(c) { const antes = PERTO.dir; a.copy(c).normalize(); furacao(PERTO, g.copy(a).clone(), 9000, 60000, Planetas.uFuT); if (PERTO.dir) return true; PERTO.dir = antes; if (antes) { Planetas.uFuT.value.set(...antes, PERTO.r); fur.set(...antes); } return false; }
  // umidade que as nuvens veem: a do lugar, ou uma só quando a depuração manda (forcar). vez: muda a cada troca, para o céu se refazer
  let fixa = null; const M = { vez: 0 }, nuv = (x, y, z) => fixa === null ? bruto(x, y, z) : fixa;
  return { nuv, vivas, nascer, energia, torre, forcar(v) { fixa = v; M.vez++; }, get fixa() { return fixa; }, get vez() { return M.vez; }, passo, trazer, aqui, em: bruto, nub, chu, ven, furacao: fur, PERTO, GIG };
})();
