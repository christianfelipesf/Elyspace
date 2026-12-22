// Regras do jogo (porte reduzido de rings.js, boosts.js, bots.js e game.js):
// anéis, tempo, combo, níveis e poderes com o código do original (rings.js, boosts.js, feedback.js via orig.gen.js);
// pilotos IA que viajam e orbitam mundos pontuando, placar e feed de eventos.
import { MeshBuilder, StandardMaterial, Color3, Vector3, Quaternion, TransformNode, Mesh } from '@babylonjs/core';
import { C } from './config.js';
import { THREE, converteGeometria } from './tres.js';
import { Utils, Config, criaAneis, criaBoosts, criaFeedback } from './orig.gen.js';

const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const len = v => Math.hypot(v.x, v.y, v.z);
const nrm = v => { const l = len(v) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l }; };
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const hex = h => Color3.FromHexString(h);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

const BOTS = [['NOVA', .5, '#ff6ad5'], ['KAIRO', .62, '#7dff6a'], ['ZEPH', .72, '#ffb347'], ['LYRA', .82, '#6ab7ff'], ['ORION', .93, '#c99bff'], ['VEGA', .58, '#ff5a5a']];

export function criarJogo(scene, mundo, alvos, SOL, ev = () => {}) {
  const el = id => document.getElementById(id);
  const elRank = el('rank'), elFeed = el('feed'), elAr = el('ar'), setT = (e, t) => { if (e.textContent !== t) e.textContent = t; };
  const S = { fAneis: 1, dil: 1, pontos: 0, combo: 0, tempo: 30, recorde: +(localStorage.getItem('elyBabylonBest') || 0), visitados: new Set(['Terra']), vento: { x: 0, y: 0, z: 0 }, mult: 1, leve: false, turbo: false, zona: false, morreu: false, impulso: 0 };
  const feed = [], aviso = t => Boosts.mostrar(t), noFeed = (t, cor) => { feed.unshift({ t, cor, vida: 6 }); if (feed.length > 3) feed.pop(); };
  const Boosts = criaBoosts({ boost: () => ev('poder') }, Config), Feedback = criaFeedback(THREE); Feedback.modo && Feedback.modo(true);

  // ---------- anéis (rings.js original; aqui só o desenho) ----------
  const cenaAneis = new Set(), Aneis = criaAneis(THREE, { scene: { add: m => cenaAneis.add(m), remove: m => cenaAneis.delete(m) } }, Utils, Config);
  Aneis.solo = (c, d) => c.R + (c.nome === 'Terra' ? S.alturaMalha(d.x, d.y, d.z) : 0);
  const corpos = alvos.filter(b => !b.deep).map(b => ({ nome: b.nome, R: b.R, sol: b === SOL, get g() { return b.fis ? b.fis.g : 0; }, sistema: b.estr ? b.estr.SISTEMA.nome : b.SISTEMA ? b.SISTEMA.nome : undefined, mesh: { position: new THREE.Vector3(b.p.x, b.p.y, b.p.z) }, b })); Aneis.corpos = corpos;
  const deB = b => corpos.find(c => c.b === b), pool = [], mats = new Map();
  const matDe = m => { let x = mats.get(m); if (!x) { x = new StandardMaterial('anel', scene); x.emissiveColor = new Color3(m.color.r, m.color.g, m.color.b); x.disableLighting = true; x.alpha = m.opacity; mats.set(m, x); } return x; };
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3(), P0 = new THREE.Vector3(), prev = new THREE.Vector3(), nose = new THREE.Vector3(), vento = new THREE.Vector3(), radial = new THREE.Vector3(); let temPrev = false, atrasT = 0, comboT = 0, ventoK = 0;
  const velV = v => v3.copy(nose).multiplyScalar(v);
  const gravaRec = () => { if (S.pontos > S.recorde) { S.recorde = S.pontos; try { localStorage.setItem('elyBabylonBest', S.recorde); } catch (_) {} } };
  function bonus(txt, n) { S.pontos += n; gravaRec(); Boosts.mostrar(txt); ev('mundo'); }
  function atravessar(r, frac) {
    const antes = S.pontos, tr = r.tier, pts = Math.round(Aneis.PTS[tr] * Boosts.usarX2() * S.fAneis), perfeito = frac < .12; S.combo = comboT > 0 ? S.combo + 1 : 1; comboT = 5;
    S.tempo = Math.min(40, S.tempo + Math.max(2.5, 6 - Math.floor(S.pontos / 10) * .35) * (1 + .3 * tr) + (perfeito ? 1.5 : 0)); S.pontos += pts + (S.combo % 5 === 0 ? 1 : 0) + (perfeito ? 1 : 0);
    Feedback.acerto(Aneis.CSS[r.ci], pts + (perfeito ? 1 : 0), perfeito, S.combo); if (perfeito) Boosts.mostrar('PERFEITO · +' + (pts + 1)); else if (S.combo % 10 === 0) Boosts.mostrar('combo ×' + S.combo);
    Aneis.nivel = Math.floor(S.pontos / 10); Aneis.fac = Math.max(.5, 1 - Aneis.nivel * .06); S.impulso = 14; ev('anel');
    if (Math.floor(S.pontos / 10) > Math.floor(antes / 10)) Boosts.mostrar('nível ' + (1 + Math.floor(S.pontos / 10)));
    if (Math.floor(S.pontos / Config.aneisParaBoost) > Math.floor(antes / Config.aneisParaBoost)) { Boosts.sortear(); Feedback.boost(); }
    gravaRec(); Aneis.consumir(r); atrasT = 0;
  }
  function errou(txt, custo, vel) { S.tempo -= custo; S.combo = 0; comboT = 0; atrasT = 0; Boosts.mostrar(txt); ev('alerta'); Feedback.erro(custo); Aneis.recuperar(P0, nose, velV(vel), vel); }
  function aneisAtualizar(dt, t, pos, vel, corpo, alt, hiper, livre) {
    P0.set(pos.x, pos.y, pos.z); if (!temPrev) { prev.copy(P0); temPrev = true; }
    if (prev.distanceTo(P0) > 5000 && !hiper) { Aneis.reiniciar(P0, velV(vel)); prev.copy(P0); }
    for (const c of corpos) c.mesh.position.set(c.b.p.x, c.b.p.y, c.b.p.z);
    Aneis.marcar(); Aneis.atualizar(t * 1000);
    const Z = Utils.clamp(corpo.R * 1.2, 1800, 6000), L = Aneis.lista; if (hiper) S.zona = false; else if (!S.zona && alt < Z) S.zona = true; else if (S.zona && alt > Z * 1.25) S.zona = false;
    if (!S.zona) { if (L.length) Aneis.apagarTudo(); atrasT = 0; } else if (!L.length && !Aneis.apagando()) Aneis.recuperar(P0, nose, velV(vel), vel);
    const r = L[0];
    if (r && S.zona) {
      if (r.rest !== null && r.rest <= 0) errou('O ANEL SE APAGOU · -2s', 2, vel);
      else { const dN = v1.copy(P0).sub(r.p).dot(r.d), dP = v2.copy(prev).sub(r.p).add(r.dp).dot(r.d);
        if ((dP < 0) !== (dN < 0)) { const f = dP / (dP - dN), dist = v1.copy(prev).sub(v2.copy(r.p).sub(r.dp)).lerp(v4.copy(P0).sub(r.p), f).length(), raio = Aneis.RR * Aneis.raioFator(r, nose) * (Boosts.tem('ima') ? 1.8 : 1);
          if (dist < raio) { if (r.aberto || S.piloto) atravessar(r, dist / raio); else errou('ANEL FECHADO · -2s', 2, vel); } else errou('PASSOU BATIDO · anéis renovados', 0, vel);
        } else { v1.copy(r.p).sub(P0); const dd = v1.length(); if (dd > 1800) errou('ANEL PERDIDO · anéis renovados', 0, vel); else if (dd > 380 && v1.dot(nose) < -.1 * dd) { atrasT += dt; if (atrasT > .8) errou('ANEL PERDIDO · anéis renovados', 0, vel); } else atrasT = 0; } }
    }
    prev.copy(P0); void livre;
    // desenho: uma malha por anel vivo (inclusive os que estão sumindo)
    let k = 0; for (const m of cenaAneis) { if (!m.visible) continue; let b = pool[k]; if (!b) { b = pool[k] = converteGeometria(scene, m.geometry, 'anelJ'); b.rotationQuaternion = new Quaternion(); } k++;
      b.setEnabled(true); b.position.copyFromFloats(m.position.x - pos.x, m.position.y - pos.y, m.position.z - pos.z); b.scaling.setAll(m.scale.x); const q = m.quaternion; b.rotationQuaternion.copyFromFloats(q.x, q.y, q.z, q.w); b.material = matDe(m.material); }
    for (; k < pool.length; k++) pool[k].setEnabled(false);
  }

  // ---------- pilotos IA ----------
  const bots = BOTS.map(([nome, hab, cor], i) => {
    const n = new TransformNode('bot' + nome, scene);
    const corpo = MeshBuilder.CreateCylinder('bc', { diameterTop: .1, diameterBottom: 1.6, height: 6, tessellation: 8 }, scene); corpo.rotation.x = Math.PI / 2; corpo.parent = n;
    const asa = MeshBuilder.CreateBox('ba', { width: 9, height: .15, depth: 2.6 }, scene); asa.position.z = -1.4; asa.parent = n;
    const mat = new StandardMaterial('bm' + nome, scene); mat.emissiveColor = hex(cor).scale(.75); mat.diffuseColor = hex(cor); corpo.material = asa.material = mat;
    for (const m of [corpo, asa]) { m.renderingGroupId = 1; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; }
    const idx = (i * 3 + 1) % (alvos.length - 1), c = alvos[idx];
    return { nome, hab, cor, n, pts: 0, alvo: idx, fase: 'orbita', mem: {}, ganho0: 0, t0: 0, t: 10 + i * 6, ang: i * 1.3, p: { x: c.p.x + c.R + 400, y: c.p.y, z: c.p.z }, base: c, u: { x: 0, y: 1, z: 0 }, v: { x: 0, y: 0, z: 1 }, dir: { x: 0, y: 0, z: 1 }, vel: 0 };
  });
  const base = (b) => { const c = b.base; const R = c.R + 320; b.p = { x: c.p.x + (b.u.x * Math.cos(b.ang) + b.v.x * Math.sin(b.ang)) * R, y: c.p.y + (b.u.y * Math.cos(b.ang) + b.v.y * Math.sin(b.ang)) * R, z: c.p.z + (b.u.z * Math.cos(b.ang) + b.v.z * Math.sin(b.ang)) * R }; };
  bots.forEach((b, i) => { b.u = nrm({ x: 1, y: .2 * i, z: .3 }); b.v = nrm(cross(b.u, { x: 0, y: 1, z: .1 * i })); base(b); });
  const escolher = b => {
    let w = alvos.map((c, i) => { const d = len(sub(c.p, b.p)); const sol = c === SOL; if (c.deep) return 0; return (i === b.alvo ? 0 : (b.mem[c.nome] ?? 1) * 1 / (1 + Math.log10(1 + d)) * (sol ? (b.hab > .8 ? .5 : .05) : 1) * (0.5 + Math.random())); });
    const tot = w.reduce((a, x) => a + x, 0); let r = Math.random() * tot, i = 0; for (; i < w.length - 1; i++) { r -= w[i]; if (r <= 0) break; } return i;
  };
  function botsAtualizar(dt) {
    for (const b of bots) {
      if (b.fase === 'orbita') {
        const c = b.base, tier = c === SOL ? 3 : 1; b.ang += dt * 150 / (c.R + 320); base(b);
        b.pts += dt * .12 * b.hab * tier; b.t -= dt; b.dir = nrm({ x: -b.u.x * Math.sin(b.ang) + b.v.x * Math.cos(b.ang), y: -b.u.y * Math.sin(b.ang) + b.v.y * Math.cos(b.ang), z: -b.u.z * Math.sin(b.ang) + b.v.z * Math.cos(b.ang) });
        if (c === SOL && Math.random() < dt * .04 * (1 - b.hab)) { b.pts = Math.max(0, b.pts - 6); noFeed('✖ ' + b.nome + ' falhou no Sol', b.cor); b.t = 0; }
        if (b.t <= 0) { const dur = Math.max(5, 25), ganho = b.pts - b.ganho0; b.mem[c.nome] = .6 * (b.mem[c.nome] ?? 1) + .4 * clamp(ganho / (dur * .12 * b.hab * tier), 0, 2); b.alvo = escolher(b); b.fase = 'viaja'; }
      } else {
        const c = alvos[b.alvo], r = sub(c.p, b.p), d = len(r), alt = d - c.R; b.dir = nrm(r);
        b.vel = clamp(alt * .7, 150, 2.5e6 * b.hab); const passo = Math.min(b.vel * dt, Math.max(0, alt - 320));
        b.p = { x: b.p.x + b.dir.x * passo, y: b.p.y + b.dir.y * passo, z: b.p.z + b.dir.z * passo };
        if (alt < 330) { b.fase = 'orbita'; b.base = c; b.ganho0 = b.pts; b.t = 25 + Math.random() * 30; b.u = nrm(sub(b.p, c.p)); b.v = nrm(cross(b.u, { x: 0, y: 1, z: .2 })); b.ang = 0; b.pts += 4; noFeed('◆ ' + b.nome + ' chegou em ' + c.nome, b.cor); }
      }
    }
  }

  const elN = el('n'), elRec = el('rec'), elTempo = el('tempo'), elZone = el('zone'), elMec = el('mec'); let quadro = 0;
  return {
    S, Aneis, Boosts, Feedback, aviso, bots, noFeed, bonus, corpos, deB, perdeCombo() { S.combo = 0; comboT = 0; },
    iniciar(alturaMalha) { S.alturaMalha = alturaMalha; },
    recomecar(pos, fwd, vel) { nose.set(fwd.x, fwd.y, fwd.z); P0.set(pos.x, pos.y, pos.z); prev.copy(P0); temPrev = true; Aneis.reiniciar(P0, velV(vel)); },
    // st: { pausa, hiper, livre, olharLivre, rho, calor, piloto }
    atualizar(dt, t, pos, fwd, vel, nearest, nearAlt, projetar, st) {
      nose.set(fwd.x, fwd.y, fwd.z); S.piloto = st.piloto; S.impulso = 0; const corpo = deB(nearest), alt = Math.max(0, nearAlt), hiper = st.hiper;
      S.mult = Boosts.tem('nitro') ? 1.5 : 1; S.turbo = Boosts.tem('turbo'); S.leve = Boosts.tem('leve');
      if (dt > 0 && corpo) {
        if (corpo.nome !== 'Terra' && alt < corpo.R * 2 && !S.visitados.has(corpo.nome)) { S.visitados.add(corpo.nome); bonus(corpo.nome + ' · +' + (corpo.sol ? 10 : 5), corpo.sol ? 10 : 5); S.tempo = Math.min(40, S.tempo + 8); }
        aneisAtualizar(dt, t, pos, vel, corpo, alt, hiper, st.livre);
        // vento lateral dos mundos ventosos
        radial.set(pos.x - nearest.p.x, pos.y - nearest.p.y, pos.z - nearest.p.z).normalize(); Aneis.vento(corpo, t * 1000, nose, radial, vento); ventoK = 1 - Utils.suave(corpo.R * .8, corpo.R * 2.5, alt); if (hiper) ventoK = 0; Aneis.ventoF *= ventoK; S.vento.x = vento.x * ventoK; S.vento.y = vento.y * ventoK; S.vento.z = vento.z * ventoK;
        comboT = Math.max(0, comboT - dt * S.dil); if (!comboT) S.combo = 0;
        if (!hiper && !st.olharLivre && !st.semRelogio) { S.tempo -= dt * (1 + st.calor * 1.6) * S.dil; if (S.tempo <= 0) { Feedback.impacto(1); Boosts.mostrar('tempo esgotado · ' + S.pontos + ' anéis'); S.final = S.pontos; S.pontos = 0; S.tempo = 30; S.combo = 0; Aneis.nivel = 0; Aneis.fac = 1; S.morreu = true; } }
        Boosts.atualizar(dt, S.pontos); botsAtualizar(dt);
      }
      for (const b of bots) {
        const r = sub(b.p, pos), d = len(r), vis = d < 30000; b.n.setEnabled(vis); b.rel = r; b.dist = d;
        if (vis && d < 22 && (t - (b.batida || -9)) > 2) { b.batida = t; S.colisao = b.nome; aviso('colisão com ' + b.nome); ev('engolido'); }
        if (vis) { b.n.position.copyFromFloats(r.x, r.y, r.z); b.n.lookAt(new Vector3(r.x + b.dir.x, r.y + b.dir.y, r.z + b.dir.z)); }
        if (!b.lab) { b.lab = document.createElement('div'); b.lab.className = 'botl'; b.lab.style.color = b.cor; document.body.appendChild(b.lab); }
        const p = vis && d > 30 ? projetar(new Vector3(r.x, r.y, r.z)) : null; b.lab.style.display = p ? '' : 'none'; if (p) { setT(b.lab, '◆ ' + b.nome + ' · ' + Math.floor(b.pts)); b.lab.style.transform = `translate(${(p.x + 10).toFixed(0)}px,${(p.y - 14).toFixed(0)}px)`; }
      }
      // HUD (mesmos campos do original)
      setT(elN, '' + S.pontos); setT(elRec, '' + S.recorde); setT(elTempo, '⏱ ' + Math.max(0, S.tempo).toFixed(0) + 's' + (S.combo > 1 ? '  ×' + S.combo : '')); elTempo.style.color = S.tempo < 8 ? '#ff6a5a' : '#fff'; Feedback.seq(S.pontos % Config.aneisParaBoost, Config.aneisParaBoost, S.combo);
      const rh = Aneis.lista[0] && !hiper ? Aneis.lista[0] : null, css = rh ? Aneis.CSS[rh.ci] : ''; elZone.style.color = css; elZone.style.opacity = rh ? 1 : '';
      setT(elZone, (rh ? Aneis.NOMES[rh.tier] + ' · ' : '') + (hiper ? 'hipervelocidade' : st.calor > .05 ? 'CALOR SOLAR · Sol' : st.rho > .02 ? nearest.nome + ' · atmosfera' : alt < nearest.R * 2.5 ? 'gravidade ' + nearest.nome : 'espaço'));
      let mt = ''; if (rh) { if (rh.pisca) mt = rh.aberto ? '✔ ABERTO' : '✖ FECHADO'; if (rh.rest !== null) mt += (mt ? ' · ' : '') + '⏳ ' + Math.max(0, rh.rest).toFixed(0) + 's'; if (Aneis.ventoF > .35) mt += (mt ? ' · ' : '') + '💨 vento'; } setT(elMec, mt); elMec.style.color = css;
      if ((++quadro & 15) === 1) { const peq = innerHeight < 480 || innerWidth < 640, max = peq ? 4 : 6; elRank.style.fontSize = peq ? '10px' : '12px'; elRank.style.top = (peq ? 88 : 118) + 'px';
        let l = [{ n: 'VOCÊ', p: S.pontos, w: '', c: '#fff', tc: '' }, ...bots.map(b => ({ n: b.nome, p: Math.floor(b.pts), w: b.fase === 'viaja' ? '→ ' + alvos[b.alvo].nome : b.base.nome, c: b.cor, tc: b.base === SOL ? '#ffd740' : '#44ddff' }))].sort((a, b) => b.p - a.p);
        if (l.length > max) { const iv = l.findIndex(e => e.n === 'VOCÊ'), topo = l.slice(0, max - 1); l = iv < max - 1 ? l.slice(0, max) : topo.concat(l[iv]); }
        elRank.innerHTML = l.map((e, i) => `<div style="color:${e.c}">${i + 1}. ${e.n} <b>${e.p}</b> <small style="opacity:.8">${e.tc ? `<span style="color:${e.tc}">●</span> ` : ''}${e.w}</small></div>`).join('');
        elFeed.innerHTML = feed.map(f => `<div style="color:${f.cor};opacity:${Math.min(1, f.vida / 2)}">${f.t}</div>`).join(''); }
      for (const f of feed) f.vida -= dt; while (feed.length && feed[feed.length - 1].vida <= 0) feed.pop();
      // seta/distância até o próximo anel
      elAr.style.display = rh && !st.cabine ? '' : 'none'; if (rh && !st.cabine) { elAr.style.color = css; const p = projetar(new Vector3(rh.p.x - pos.x, rh.p.y - pos.y, rh.p.z - pos.z), true), W = innerWidth, H = innerHeight; let x = p.x, y = p.y, dentro = !p.atras && x > 20 && x < W - 20 && y > 20 && y < H - 20, ang = 0;
        if (!dentro) { let dx = x - W / 2, dy = y - H / 2; if (p.atras) { dx = -dx; dy = -dy; } const k = Math.min((W / 2 - 40) / Math.max(1, Math.abs(dx)), (H / 2 - 60) / Math.max(1, Math.abs(dy))); x = W / 2 + dx * k; y = H / 2 + dy * k; ang = Math.atan2(dy, dx); }
        setT(elAr.firstChild, dentro ? '' : '➤'); elAr.firstChild.style.transform = `rotate(${ang}rad)`; elAr.style.transform = `translate(${x.toFixed(0)}px,${y.toFixed(0)}px)`; setT(elAr.lastChild, dentro ? '' : Math.round(Math.hypot(rh.p.x - pos.x, rh.p.y - pos.y, rh.p.z - pos.z)) + ' m'); }
    },
  };
}
