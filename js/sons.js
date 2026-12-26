'use strict';
/* ============================================================
   MÓDULO: Sons — o som de cada lugar da Terra e das tempestades
   A cada meio segundo olha onde a nave está (cidade, vila, mata, campo, deserto, gelo, montanha, praia), a hora, a altura e o tempo que faz.
   CAMADAS contínuas (AudioFX.lugar): cidade, mar, rio, insetos, árvores balançando, vento fraco, vento forte, furacão, areia, neve, granizo. Com volume zero elas dormem.
   VOZES soltas (AudioFX.voz): cada lugar tem as suas, sorteadas por quantas vezes por minuto costumam soar. Chuva, vento forte e velocidade calam os bichos.
   NAVE: braço do trem de pouso e motor que gira ao pousar e ao partir. O vidro da cabine está em contempla.js + AudioFX.miudo('cupula').
   ============================================================ */
const Sons = (() => {
  const { clamp } = Utils, suave = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, R = Math.random, V = () => new THREE.Vector3();
  const L = { cidade: 0, mar: 0, rio: 0, insetos: 0, furacao: 0, areia: 0, neve: 0, granizo: 0, arvores: 0, brisa: 0, vento: 0 }, g = { cid: 0, vila: 0, mar: 0, rio: 0, seco: 0, mata: 0, campo: 0, frio: 0, monte: 0, calor: 0 }, alvo = { ...g };
  const a = V(), b = V(), c = V(), dir = V(); let olhaT = 0, vao = 0, tremA = 0, parA = null, bandoT = 0, taxas = {};
  function olhar(s) { // o ponto embaixo e quatro em volta: a praia e a cidade se ouvem antes de chegar
    const r = s.radial, d = 170 / s.P.R; a.set(0, 1, 0).cross(r); if (a.lengthSq() < 1e-6) a.set(1, 0, 0); a.normalize(); b.crossVectors(r, a); let mar = 0, cid = 0, vila = 0, rio = 0, seco = 0, h = 0, terra = 0;
    for (let i = 0; i < 5; i++) { c.copy(r); if (i) c.addScaledVector(i < 3 ? a : b, i & 1 ? d : -d).normalize(); const m = Planetas.campoTerra(c.x, c.y, c.z), p = i ? .15 : .4; if (m.v < .001) mar += p; else { terra += p; seco += p * m.u; } if (m.cid > .1) { if (m.vila) vila += p; else cid += p * clamp(m.cid * 2.2, .35, 1); } if (m.rio < .05 || m.lago > -.02) rio += p; if (!i) h = m.v; }
    seco = terra ? seco / terra : 0; const lat = Math.abs(r.y), A = alvo; A.mar = mar; A.cid = cid; A.vila = vila; A.rio = rio * (1 - mar); A.frio = suave(.68, .8, lat); A.seco = terra * suave(.52, .64, seco) * (1 - A.frio); A.monte = terra * suave(.3, .55, h);
    const verde = terra * (1 - A.seco) * (1 - A.frio) * (1 - .7 * A.monte) * (1 - Math.min(1, cid * 1.6)); A.mata = verde * suave(.5, .36, seco); A.campo = verde - A.mata; A.calor = suave(.6, .3, lat);
  }
  // vozes por minuto em cada lugar, no volume cheio
  function sortes(s) {
    const T = taxas = {}, n = s.noite ? 1 : 0, dia = 1 - n, cedo = s.dia > .1 && s.dia < .45 ? 1 : 0, calmo = clamp(1 - s.chuva * 1.6, 0, 1) * (1 - Math.max(L.furacao, L.areia, L.neve, L.granizo)), v = g.vila, k = g.cid;
    T.passaro = dia * calmo * (g.mata * 26 + g.campo * 14 + v * 12 + k * 3) * (1 + cedo); T.pomba = dia * calmo * (v * 3 + k * 3 + g.campo); T.corvo = dia * (g.campo * 1.2 + g.monte * 1.5 + g.frio * .6); T.picapau = dia * calmo * g.mata * 2; T.arara = dia * calmo * g.mata * g.calor * 3.5;
    { const w = clamp(Vento.u.uVF.value, 0, 1.5), q = g.mata + g.campo * .45 + v * .4; T.galho = q * (1 + w * 9); T.folhagem = q * (2 + w * 8); }
    T.gaivota = dia * calmo * Math.min(1, g.mar * 2) * (1 - g.mar * .5) * 9; T.navio = g.mar * .8;
    T.galo = calmo * v * (cedo ? 6 : dia * 1.2); T.cachorro = v * 4 + k * 1.2; T.galinha = dia * calmo * v * 4; T.vaca = dia * calmo * (v * 2 + g.campo * 1.6); T.ovelha = dia * calmo * (v * 1.5 + g.campo + g.monte * 1.2); T.sino = v * .9 + k * .25; T.martelo = dia * calmo * v * 1.6;
    T.buzinas = k * (dia * 8 + 3); T.moto = k * 3.5; T.onibus = k * 3; T.obra = dia * k * 2.2; T.sirenes = k * (.6 + n * .7); T.metro = k * 1.2; T.helicoptero = k * .7;
    T.aguia = dia * calmo * (g.seco * 2 + g.monte * 2.4); T.cascavel = calmo * g.seco * 1.3; T.duna = g.seco * 3; T.areiaSopro = g.seco * 5; T.coiote = n * g.seco * 1.4;
    T.coruja = n * calmo * (g.mata * 4 + g.campo * 2 + v); T.sapo = n * calmo * (g.rio * 14 + g.mata * 4 * g.calor) + g.rio * 2; T.lobo = n * (g.frio + g.monte) * 1.1; T.geleira = g.frio * 3.5; T.ventania = (g.frio + g.monte) * 3; T.pedras = g.monte * 1.2;
    T.destroco = L.furacao * 14; T.lufada = L.furacao * 20 + (L.areia + L.neve + L.granizo) * 12 + clamp(s.chuva - .35, 0, 1) * 14; T.trovoada = (clamp(s.chuva - .3, 0, 1) * 1.4 + L.granizo) * 5; T.ventania += 3 * clamp(Vento.u.uVF.value, 0, 1.5) + Alturas.estado.k * 10; T.lufada += Alturas.estado.k * 8;
  }
  const lado = s => clamp(a.dot(b.set(1, 0, 0).applyQuaternion(Cena.cam.quaternion)), -1, 1) * .8;
  function bandos(dt, s, perto) { // quem voa de verdade perto da nave: chama, e bate asas quando se assusta
    bandoT -= dt; if (bandoT > 0 || !Vida.bandos || s.noite || !(perto > 0)) return; bandoT = .5; let m = null, dm = 150; dir.copy(s.pos).sub(s.cen); for (const q of Vida.bandos) if (q.vivo && !(q.pouso > .5)) { const d = q.p.distanceTo(dir); if (d < dm) { dm = d; m = q; } }
    if (!m) return; a.copy(m.p).sub(dir).normalize(); const k = 1 - dm / 150; if (m.medo > .4) { AudioFX.voz('revoada', k, lado(s)); bandoT = 1.6; } else if (R() < .3) { AudioFX.voz(!m.rev && m.tam > 1.8 ? 'grasnado' : 'bando', k, lado(s)); bandoT = rndT(); }
  }
  const rndT = () => 1.5 + R() * 4;
  // TRÂNSITO, TREM, MÁQUINAS E AERONAVES que passam perto de verdade: o som sai do lado em que estão e some com a distância. Fila parada buzina
  const espera = {}; let filaT = 0, apT = 0;
  function passantes(dt, s) {
    for (const k in espera) espera[k] -= dt; filaT -= dt; apT -= dt; if (document.hidden) return; dir.copy(s.pos).sub(s.cen); const toca = (n, d, al, esp, p) => { const k = 1 - d / al; if (k <= .04 || espera[n] > 0) return false; espera[n] = esp * (.8 + R() * .5); a.copy(p).sub(dir).normalize(); AudioFX.voz(n, Math.min(1, k * k * 1.1 + .05), lado(s)); return true; };
    for (const v of Veiculos.sons) if (v.d < 1e17) toca(v.n, v.p.distanceTo(dir), v.al, v.esp, v.p);
    const d = Paisagem.tremPerto(dir, c); if (d < 420) toca('trilhos', d, 420, 2.05, c); if (d < 900 && apT <= 0) { apT = 25 + R() * 30; a.copy(c).sub(dir).normalize(); AudioFX.voz('apito', 1 - d / 950, lado(s)); }
    if (filaT <= 0 && Veiculos.lotado > 7) { filaT = 2.5 + R() * 7; AudioFX.voz('buzinas', .55 * suave(240, 20, s.hs), R() * 1.4 - .7); }
  }
  function atualizar(s) {
    const dt = s.dt; if (!(dt > 0)) { for (const k in L) L[k] = 0; AudioFX.lugar(L); return; }
    const vivo = !s.hiper && !s.mar && s.rho > .05, terra = vivo && s.terra && s.hs < 1500, perto = terra ? suave(620, 25, s.hs) : 0;
    if (terra) { olhaT -= dt; if (olhaT <= 0) { olhaT = .5; olhar(s); sortes(s); } } else for (const k in alvo) alvo[k] = 0;
    const e = Math.min(1, dt * 1.2); for (const k in g) g[k] += (alvo[k] - g[k]) * e;
    const t = Tormenta.estado, tk = vivo ? t.k : 0, tor = vivo ? clamp(Math.max(Ventania.estado.puxou || 0, (Ventania.estado.tor || 0) * .8), 0, 1) : 0, chuva = clamp(s.chuva, 0, 1);
    L.cidade = clamp(g.cid * 1.3 + g.vila * .16, 0, 1) * (terra ? suave(1500, 60, s.hs) : 0) * (s.noite ? .6 : 1); L.mar = Math.min(1, g.mar * 1.5) * perto; L.rio = g.rio * suave(160, 10, s.hs) * (terra ? 1 : 0);
    L.insetos = (s.noite ? 1 : .25 * g.calor) * clamp(g.mata + g.campo + g.vila * .7 + g.seco * .3, 0, 1) * suave(300, 10, s.hs) * (terra ? 1 : 0) * clamp(1 - chuva * 1.5, 0, 1);
    L.arvores = clamp((g.mata + g.campo * .45 + g.vila * .4 + g.monte * .25) * (.25 + .85 * Vento.u.uVF.value), 0, 1) * suave(380, 15, s.hs) * (terra ? 1 : 0);
    { const w = vivo ? clamp(Vento.u.uVF.value * .75 + (Ventania.estado.raj || 0) * .5 + chuva * .25 + Alturas.estado.k * .9, 0, 1.3) : 0; const q = Math.min(1, s.rho * 1.4 + Alturas.estado.k), forte = suave(.5, 1.05, w); L.brisa = q * suave(0, .4, w) * (1 - .75 * forte); L.vento = q * forte; } // em qualquer mundo com ar; cresce com a altura e na montanha (alturas.js)
    L.furacao = vivo ? Math.max(Furacao.estado.k, Furacao.estado.perto * .3, tor) : 0; L.areia = t.tipo === 'areia' || t.tipo === 'terra' ? tk : g.seco * perto * .16; L.neve = t.tipo === 'nevasca' || t.tipo === 'soprada' ? tk : g.frio * perto * .14; L.granizo = t.tipo === 'granizo' ? tk : t.tipo === 'gelo' ? tk * .5 : 0;
    AudioFX.lugar(L);
    vao -= dt; const f = Math.max(perto * clamp(1.15 - s.speed / 240, .3, 1), L.furacao, terra ? chuva * .8 : 0, vivo ? Alturas.estado.k * .9 : 0); if (f > .05 && vao <= 0 && !document.hidden) for (const k in taxas) if (R() < taxas[k] * dt / 60 && (perto > .05 || /lufada|destroco|ventania|trovoada/.test(k))) { AudioFX.voz(k, f * (.55 + .45 * R()), R() * 1.6 - .8); vao = .35; break; }
    if (!terra) { taxas = {}; if (vivo) { taxas.lufada = L.furacao * 20 + Alturas.estado.k * 8; taxas.ventania = Alturas.estado.k * 10; } }
    bandos(dt, s, perto); if (terra) passantes(dt, s);
    // nave: o braço do trem anda; o motor para e volta a girar
    const tr = s.trem || 0; if (tr > tremA && tremA < .02 && tr > 0) AudioFX.voz('trem', 1, 0); else if (tr < tremA && tremA > .98) AudioFX.voz('trem', .8, 0); tremA = tr;
    if (parA !== null && s.parada !== parA) AudioFX.voz(s.parada ? 'desliga' : 'liga', 1, 0); parA = !!s.parada;
  }
  return { atualizar, niveis: L, lugar: g, info: () => ({ L: { ...L }, g: { ...g }, taxas }) };
})();
