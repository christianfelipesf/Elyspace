// Regras do jogo (porte reduzido de rings.js, boosts.js, bots.js e game.js):
// anéis em percurso curvo em volta do mundo mais próximo, poderes a cada 5 anéis, bônus por mundo novo,
// pilotos IA que viajam e orbitam mundos pontuando, placar e feed de eventos.
import { MeshBuilder, StandardMaterial, Color3, Vector3, Quaternion, TransformNode, Mesh } from '@babylonjs/core';
import { C, fmtKm } from './config.js';

const RR = 30;                                   // raio do anel (u), igual ao jogo original
const N_ANEIS = 10;
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const len = v => Math.hypot(v.x, v.y, v.z);
const nrm = v => { const l = len(v) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l }; };
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const hex = h => Color3.FromHexString(h);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

const PODERES = [
  { id: 'nitro', nome: 'NITRO DE VELOCIDADE · 8 s', dur: 8 },
  { id: 'ima', nome: 'ÍMÃ DE ANÉIS · 12 s', dur: 12 },
  { id: 'x2', nome: 'ANÉIS EM DOBRO · 10 s', dur: 10 },
  { id: 'escudo', nome: 'ESCUDO · 20 s', dur: 20 },
  { id: 'turbo', nome: 'TURBO INFINITO · 6 s', dur: 6 },
  { id: 'leve', nome: 'ASAS LEVES · 10 s', dur: 10 },
];
const BOTS = [['NOVA', .5, '#ff6ad5'], ['KAIRO', .62, '#7dff6a'], ['ZEPH', .72, '#ffb347'], ['LYRA', .82, '#6ab7ff'], ['ORION', .93, '#c99bff'], ['VEGA', .58, '#ff5a5a']];

export function criarJogo(scene, mundo, alvos, SOL, ev = () => {}) {
  const el = id => document.getElementById(id);
  const elPts = el('pts'), elRank = el('rank'), elFeed = el('feed'), elBan = el('banner'), elProx = el('proximo');
  const MEC = { Marte: { mov: 6 }, 'Júpiter': { mov: 6 }, Netuno: { mov: 6 }, Saturno: { orbita: 10 }, Sol: { mov: 40, vento: 14 } };
  const S = { casco: 100, vento: { x: 0, y: 0, z: 0 }, escudo: false, pontos: 0, aneis: 0, combo: 0, visitados: new Set(['Terra']), poderes: [], mult: 1, nitro: false };
  const feed = [];
  const aviso = t => { feed.unshift({ t, vida: 6 }); if (feed.length > 5) feed.pop(); };
  const banner = t => { elBan.textContent = t; elBan.classList.add('show'); clearTimeout(banner.id); banner.id = setTimeout(() => elBan.classList.remove('show'), 2400); };

  // ---------- anéis ----------
  const matAlvo = new Map(), corDe = hexs => { if (!matAlvo.has(hexs)) { const a = new StandardMaterial('anel' + hexs, scene); a.emissiveColor = hex(hexs); a.disableLighting = true; a.alpha = .55; const b = new StandardMaterial('anelA' + hexs, scene); b.emissiveColor = hex(hexs); b.disableLighting = true; matAlvo.set(hexs, [a, b]); } return matAlvo.get(hexs); };
  const meshes = Array.from({ length: N_ANEIS }, () => { const m = MeshBuilder.CreateTorus('anelJ', { diameter: (RR - 2) * 2, thickness: 4.4, tessellation: 36 }, scene); m.renderingGroupId = 1; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.setEnabled(false); m.rotationQuaternion = new Quaternion(); return m; });
  let curso = null; // { corpo, aneis:[{p,n,got}], prox, cor, esc }
  function gerar(corpo, pos, fwd) {
    const eh = corpo === SOL, h = clamp(corpo.R * .05 + 260, 260, 1400), r0 = corpo.R + h;
    const up = nrm(sub(pos, corpo.p)); let tg = sub(fwd, { x: up.x * dot(fwd, up), y: up.y * dot(fwd, up), z: up.z * dot(fwd, up) }); if (len(tg) < 1e-3) tg = cross(up, { x: 0, y: 1, z: 0.3 }); tg = nrm(tg);
    const arc = (eh ? 230 : 150) / r0, aneis = [];
    for (let k = 0; k < N_ANEIS; k++) {
      const a = (k + 2) * arc, rr = r0 + Math.sin(k * .9) * 60 * (eh ? 1.4 : 1);
      const dir = { x: up.x * Math.cos(a) + tg.x * Math.sin(a), y: up.y * Math.cos(a) + tg.y * Math.sin(a), z: up.z * Math.cos(a) + tg.z * Math.sin(a) };
      const n = { x: -up.x * Math.sin(a) + tg.x * Math.cos(a), y: -up.y * Math.sin(a) + tg.y * Math.cos(a), z: -up.z * Math.sin(a) + tg.z * Math.cos(a) };
      const p0 = { x: corpo.p.x + dir.x * rr, y: corpo.p.y + dir.y * rr, z: corpo.p.z + dir.z * rr }; aneis.push({ p: { ...p0 }, p0, u: nrm(cross(n, dir)), w: dir, n, got: false, s0: null, vida: eh ? 22 + k * 2 : 1e9 });
    }
    curso = { mec: MEC[corpo.nome] || {}, corpo, aneis, prox: 0, cor: eh ? '#ffd740' : '#44ddff', esc: eh ? .7 : 1.1 };
    aviso('Percurso de anéis · ' + corpo.nome + (eh ? ' · DIFÍCIL' : ''));
  }
  const Y = new Vector3(0, 1, 0), tn = new Vector3();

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
        if (c === SOL && Math.random() < dt * .04 * (1 - b.hab)) { b.pts = Math.max(0, b.pts - 6); aviso(b.nome + ' queimou no Sol'); b.t = 0; }
        if (b.t <= 0) { const dur = Math.max(5, 25), ganho = b.pts - b.ganho0; b.mem[c.nome] = .6 * (b.mem[c.nome] ?? 1) + .4 * clamp(ganho / (dur * .12 * b.hab * tier), 0, 2); b.alvo = escolher(b); b.fase = 'viaja'; }
      } else {
        const c = alvos[b.alvo], r = sub(c.p, b.p), d = len(r), alt = d - c.R; b.dir = nrm(r);
        b.vel = clamp(alt * .7, 150, 2.5e6 * b.hab); const passo = Math.min(b.vel * dt, Math.max(0, alt - 320));
        b.p = { x: b.p.x + b.dir.x * passo, y: b.p.y + b.dir.y * passo, z: b.p.z + b.dir.z * passo };
        if (alt < 330) { b.fase = 'orbita'; b.base = c; b.ganho0 = b.pts; b.t = 25 + Math.random() * 30; b.u = nrm(sub(b.p, c.p)); b.v = nrm(cross(b.u, { x: 0, y: 1, z: .2 })); b.ang = 0; b.pts += 4; aviso(b.nome + ' chegou a ' + c.nome); }
      }
    }
  }

  let ultimoCurso = null;
  return {
    S,
    atualizar(dt, t, pos, fwd, vel, nearest, nearAlt, projetar) {
      // poderes
      for (const p of S.poderes) p.resto -= dt; S.poderes = S.poderes.filter(p => p.resto > 0);
      const tem = id => S.poderes.some(p => p.id === id); S.mult = tem('nitro') ? 1.5 : 1; S.escudo = tem('escudo'); S.turbo = tem('turbo'); S.leve = tem('leve');
      { const mv = curso && curso.mec.vento && curso.corpo === nearest ? curso.mec.vento : 0; S.vento = { x: 0, y: 0, z: 0 }; if (mv && curso.aneis[0]) { const u = curso.aneis[0].u, f = Math.sin(t * .5) * mv; S.vento = { x: u.x * f, y: u.y * f, z: u.z * f }; } }
      // curso: gera perto de um mundo (altitude < 3×raio+2000), troca ao mudar de mundo ou ao terminar
      const perto = !nearest.deep && nearAlt < Math.max(5000, nearest.R * 1.5) && nearAlt > 60;
      if (perto && (!curso || curso.corpo !== nearest || curso.prox >= N_ANEIS)) { if (!curso || curso.corpo !== nearest || t - (ultimoCurso || -99) > 3) { gerar(nearest, pos, fwd); ultimoCurso = t; } }
      if (curso && curso.corpo !== nearest && nearAlt > 8000) curso = null;
      if (nearAlt < nearest.R * .6 + 450 && !S.visitados.has(nearest.nome)) { S.visitados.add(nearest.nome); S.pontos += 10; ev('mundo'); banner('NOVO MUNDO · ' + nearest.nome + ' +10'); aviso('Você chegou a ' + nearest.nome); }
      // anéis
      let prox = null;
      meshes.forEach(m => m.setEnabled(false));
      if (curso) curso.aneis.forEach((a, i) => {
        a.vida -= dt; const mc = curso.mec; if (mc.mov || mc.orbita) { const o = mc.orbita ? [Math.cos(t * .7 + i) * mc.orbita, Math.sin(t * .7 + i) * mc.orbita] : [Math.sin(t * .8 + i * 1.3) * mc.mov, 0]; a.p.x = a.p0.x + a.u.x * o[0] + a.w.x * o[1]; a.p.y = a.p0.y + a.u.y * o[0] + a.w.y * o[1]; a.p.z = a.p0.z + a.u.z * o[0] + a.w.z * o[1]; }
        const d = sub(pos, a.p), s = dot(d, a.n), rad = Math.sqrt(Math.max(0, dot(d, d) - s * s)); const esc = curso.esc * (tem('ima') ? 1.7 : 1);
        if (!a.got && a.s0 !== null && a.s0 * s <= 0 && rad < RR * esc) { a.got = true; curso.prox = Math.max(curso.prox, i + 1); S.aneis++; S.combo++; const pt = (curso.corpo === SOL ? 3 : 1) * (tem('x2') ? 2 : 1) * (1 + Math.floor(S.combo / 5)); S.pontos += pt; ev('anel'); banner('ANEL +' + pt + (S.combo > 1 ? ' · combo ' + S.combo : ''));
          if (S.aneis % 5 === 0) { const p = PODERES[Math.floor(Math.random() * PODERES.length)]; S.poderes = S.poderes.filter(x => x.id !== p.id); S.poderes.push({ id: p.id, nome: p.nome, resto: p.dur }); ev('poder'); banner('PODER · ' + p.nome); } }
        a.s0 = s;
        if (a.got && i < curso.prox - 3) return;
        const open = curso.corpo !== SOL || a.vida > 0 && Math.sin(t * 1.6 + i) > -.3; const m = meshes[i]; if (!m || a.vida < -5 && !a.got) return;
        m.setEnabled(true); m.position.copyFromFloats(a.p.x - pos.x, a.p.y - pos.y, a.p.z - pos.z); m.scaling.setAll(esc); tn.copyFromFloats(a.n.x, a.n.y, a.n.z); Quaternion.FromUnitVectorsToRef(Y, tn, m.rotationQuaternion);
        const alvoAtual = i === curso.prox; m.material = corDe(curso.cor)[alvoAtual && open ? 1 : 0]; if (a.got) m.material = corDe('#ffffff')[0];
        if (alvoAtual) prox = { x: a.p.x - pos.x, y: a.p.y - pos.y, z: a.p.z - pos.z, open };
      });
      if (curso && curso.prox === 0 && curso.aneis.every(a => a.vida < -5 && !a.got)) curso = null;
      if (curso && curso.aneis[0] && curso.aneis.filter(a => a.vida < -5 && !a.got).length === N_ANEIS) curso = null;
      // combo cai se o percurso ficou para trás
      // pilotos IA
      botsAtualizar(dt);
      for (const b of bots) {
        const r = sub(b.p, pos), d = len(r), vis = d < 30000; b.n.setEnabled(vis); b.rel = r; b.dist = d;
        if (vis && d < 22 && (t - (b.batida || -9)) > 2) { b.batida = t; S.colisao = b.nome; aviso('💥 Colisão com ' + b.nome); ev('engolido'); }
        if (vis) { b.n.position.copyFromFloats(r.x, r.y, r.z); b.n.lookAt(new Vector3(r.x + b.dir.x, r.y + b.dir.y, r.z + b.dir.z)); }
      }
      // HUD
      const lista = [{ nome: 'VOCÊ', pts: S.pontos, eu: 1 }, ...bots.map(b => ({ nome: b.nome, pts: Math.floor(b.pts), cor: b.cor }))].sort((a, b) => b.pts - a.pts);
      elRank.innerHTML = lista.map((r, i) => `<div style="color:${r.eu ? '#44ddff' : r.cor || '#fff'}">${i + 1}. ${r.nome} · ${r.pts}</div>`).join('');
      elPts.innerHTML = `<b>${S.pontos}</b> pts · ${S.aneis} anéis · casco <span style="color:${S.casco < 35 ? '#f65' : '#7fe8ff'}">${Math.round(S.casco)}%</span>` + (S.poderes.length ? ' · ' + S.poderes.map(p => p.nome.split(' · ')[0] + ' ' + Math.ceil(p.resto) + 's').join(' · ') : '');
      for (const f of feed) f.vida -= dt; while (feed.length && feed[feed.length - 1].vida <= 0) feed.pop();
      elFeed.innerHTML = feed.map(f => `<div style="opacity:${Math.min(1, f.vida / 2)}">${f.t}</div>`).join('');
      // marcador do próximo anel na tela
      const pr = prox ? projetar(new Vector3(prox.x, prox.y, prox.z)) : null;
      elProx.style.display = pr ? 'block' : 'none'; if (pr) { elProx.style.transform = `translate(${pr.x.toFixed(0)}px,${pr.y.toFixed(0)}px)`; elProx.textContent = '◎ ' + fmtKm(Math.hypot(prox.x, prox.y, prox.z)) + (prox.open ? '' : ' ✖'); }
    },
    aviso,
    resetCombo() { S.combo = 0; },
    bots,
  };
}
