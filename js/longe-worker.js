'use strict';
/* Conta da camada distante (longe.js), fora da linha principal: que árvore, mata e prédio há em cada ladrilho do chão. Usa as MESMAS regras e sorteios de paisagem.js (que cuida do que está perto),
   para a peça de longe estar no lugar em que a de perto vai nascer. Roda o relevo de mundos.js, os campos e as cidades sem desenhar nada. */
self.Cena = { ultra: false, lite: false, cru: false };
const V = '?v=434', R = 9556500;
importScripts('mundos.js' + V);
let pronto = false, U = false, lite = false, CEL = 34, kq = 1;
function abrir(d) { U = Cena.ultra = d.ultra; lite = Cena.lite = d.lite; Cena.cru = d.cru; CEL = d.cel; kq = Math.max(1, R / 14400); importScripts('campos.js' + V, 'cidades.js' + V); pronto = true; }
const sst = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const hsh = (a, b, c, s) => { let n = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1274126177) + Math.imul(s, 362437) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const cache = new Float32Array(65536).fill(-1), hv = (i, j) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const vn = (x, z) => { const i = Math.floor(x), j = Math.floor(z); let f = x - i, g = z - j; f *= f * (3 - 2 * f); g *= g * (3 - 2 * g); const a = hv(i, j), b = hv(i + 1, j), c = hv(i, j + 1), d = hv(i + 1, j + 1); return a + (b - a) * f + (c - a) * g + (a - b - c + d) * f * g; };
const TROP = [.12, .4, .14], TEMP = [.3, .54, .2], TAI = [.15, .32, .2], TUN = [.5, .5, .4], SAV = [.64, .6, .3], DES = [.88, .73, .46], OUTONO = [[1.15, .42, .12], [1.2, .74, .16], [.95, .24, .14]];
function corChao(lat, u) { let v = mix(TROP, TEMP, sst(.12, .42, lat)); v = mix(v, TAI, sst(.5, .64, lat)); v = mix(v, TUN, sst(.66, .78, lat)); if (U) { const m = (v[0] + v[1] + v[2]) * .4; v = mix(v, [m * 1.15, m * 1.12, m * .62], .3); } let a = mix(DES, SAV, sst(.32, .52, lat)); a = mix(a, TUN, sst(.6, .74, lat)); return mix(v, a, sst(.45, .72, u)); }
const alt = p => Mundos.terra(p[0], p[1], p[2]).h;
function ponto(f, b, c) { const r2 = R * R - b * b - c * c; if (r2 <= 0) return null; const a = Math.sqrt(r2); if (a < Math.abs(b) || a < Math.abs(c)) return null; const p = [0, 0, 0]; p[f.ia] = f.sg * a / R; p[f.ib] = b / R; p[f.ic] = c / R; return p; }
let gI = [0, 0]; // quanto o chão sobe em cada eixo (para deitar a sombra na encosta)
function inclina(p, h0, passo) { const [x, y, z] = p; let tx = y, ty = -x, tz = 0; if (tx * tx + ty * ty < 1e-6) { tx = 0; ty = z; tz = -y; } const l = Math.hypot(tx, ty, tz); tx /= l; ty /= l; tz /= l; const e = passo / R, bx = y * tz - z * ty, by = z * tx - x * tz, bz = x * ty - y * tx, ha = alt([x + tx * e, y + ty * e, z + tz * e]) - h0, hb = alt([x + bx * e, y + by * e, z + bz * e]) - h0; gI = [ha / passo, hb / passo]; return 1 - 1 / Math.sqrt(1 + (ha * ha + hb * hb) / (passo * passo)); }
// eixos usados pelas faces (os mesmos de paisagem.js): ia, ib, ic
const FACES = []; for (let ia = 0; ia < 3; ia++) for (const sg of [1, -1]) FACES.push({ ia, ib: (ia + 1) % 3, ic: (ia + 2) % 3, sg });
const IPES = [[1.25, .86, .14], [1.18, .5, .8], [.78, .46, 1.1]];
// o feitio da árvore: a MESMA conta de paisagem.js
function especie(i, j, s0, x, y, z, pin, seco, lat) { // grupos do mesmo feitio, com intrusas no meio
    const m = Math.min(.999, Math.max(0, (vn((x * 95 + y * 40 + 21) * kq, (z * 95 - y * 33 + 14) * kq) - .5) * 1.7 + .5)), a = hsh(i, j, s0, 31) < .55 ? m : hsh(i, j, s0, 32);
    if (pin) return lat < .46 ? a < .55 ? 8 : a < .75 ? 6 : 0 : a < .35 ? 0 : a < .72 ? 6 : 7;
    return seco > .4 ? a < .6 ? 1 : a < .82 ? 4 : 5 : a < .28 ? 0 : a < .44 ? 3 : a < .6 ? 5 : a < .73 ? 2 : a < .86 ? 1 : 4; }
// VERDE: d.passo: quantas casas da grade de paisagem.js cada peça cobre · d.moita: peças grandes do anel de fora
function verde(d, O) {
  const f = FACES[d.f], P = [], C = [], G = [], cel = CEL * d.passo, n = Math.round(d.lado / cel), i0 = Math.round(d.b / cel), j0 = Math.round(d.c / cel), s0 = (f.ia * 2 + (f.sg > 0 ? 0 : 1)) * 7919;
  const por = (p, h, e, sy, tipo, c, k, esp = 0) => { const r = R + h; P.push(p[0] * r - O[0], p[1] * r - O[1], p[2] * r - O[2], e, sy, tipo); G.push(gI[0], gI[1], esp); for (let q = 0; q < 3; q++) C.push(Math.max(0, Math.min(255, c[q] * k[q] * 255))); };
  for (let a = 0; a < n; a++) for (let b_ = 0; b_ < n; b_++) { gI = [0, 0];
    const i = (i0 + a) * d.passo, j = (j0 + b_) * d.passo, pb = (i + .1 + .8 * hsh(i, j, s0, 1)) * CEL, pc = (j + .1 + .8 * hsh(i, j, s0, 2)) * CEL, p = ponto(f, pb, pc); if (!p) continue;
    const cp = { ...Mundos.terra(p[0], p[1], p[2]) }, lat = Math.abs(p[1]), cc = cp.vila ? cp.cid > .27 ? 1 : 0 : cp.cid; if (cp.pista > .5 || cc > .08 || cp.v <= .06 || cp.v > .5 || lat > .66 || cp.lago > -.03 || cp.rio < .052 || cp.bd > .45 || cp.bl > .45 || cp.oa > .3 || cp.il && cp.il < 3) continue;
    if (U) { const s = hsh(i, j, s0, 88), m = vn((p[0] * 211 + p[1] * 60 + 3) * kq, (p[2] * 211 - p[1] * 47 + 8) * kq), dp = (.16 + 1.5 * m * m) * (d.moita ? 1.5 : 1); // blocos de rocha na encosta (a mesma conta de paisagem.js); no anel de fora, maiores
      if (s < dp) { const ic = inclina(p, cp.h, 14); if (s < dp * Math.max(sst(.03, .1, ic), .7 * sst(.42, .6, cp.v)) * (1 - sst(.13, .24, ic))) { const h = hsh(i, j, s0, 87), e = d.moita ? 5 + h * h * 11 : 2 + h * h * h * 7.5, q = .44 + hsh(i, j, s0, 5) * .2, oc = hsh(i, j, s0, 6); por(p, cp.h - .5 * e, e, e * (.8 + oc * .75), 3, [q * (1.02 + .12 * oc), q, q * (.97 - .16 * oc)], [.8, .8, .78]); continue; } } }
    const seco = cp.u, v = hsh(i, j, s0, 93), sorte = hsh(i, j, s0, 3); let mata = false, dens = 0;
    if (cp.ba > .5) mata = true; else if (cp.bp > .5) { if (vn((p[0] * 131 + 7) * kq, (p[2] * 131 + p[1] * 80) * kq) < .6 || sorte > .5) continue; dens = 1; }
    else if (Campos.floresta(pb, pc) > 0 && Campos.arboriza(cp, lat, 0)) mata = true;
    if (!mata && !dens) { if (Campos.serve(cp, lat, 0)) { const ca = Campos.em(pb, pc); if (ca.on) { if (ca.sitio < 62) continue; if (cp.rio < .083 || ca.t === Campos.MATA && !(ca.estrada && ca.d < 9)) mata = true; else if (d.moita || ca.estrada || !ca.cerca || ca.d > cel * .6 || hsh(i, j, s0, 21) < .1) continue; else { const q = ponto(f, pb + ca.db, pc + ca.dc); if (!q) continue; const h = alt(q), e = .72 * (.9 + 1.3 * hsh(i, j, s0, 7)), c = corChao(lat, seco); por(q, h - .5, e, e, lat > .5 ? 1 : 0, c, [.62, .72, .58]); continue; } } }
      if (!mata) { const m = vn((p[0] * 61 + p[1] * 17 + 40) * kq, (p[2] * 61 - p[1] * 23 + 9) * kq); dens = (U ? .38 + 1.1 * m * m : lite ? .28 + .87 * m : .42 + .95 * m) * (1 - sst(.45, .72, seco) * .9) * (1 - sst(.3, .42, cp.v)); if (sorte > dens * (d.moita ? .8 : 1)) continue; } }
    const inc = inclina(p, cp.h, d.moita ? 40 : 14); if (inc > .13) { if (inc > .2 || sst(.07, .17, inc) > .9) continue; mata = false; }
    const c = corChao(lat, seco), k = .44 + v * .16, frio = sst(.42, .55, lat), pin = lat > .5 || cp.v > .26 || lat > .35 && hsh(i, j, s0, 8) < .5; let cor = [c[0] * k * .85, c[1] * k, c[2] * k * (.8 + .3 * frio)], um = [1, 1, 1];
    const mf = vn((p[0] * 150 + 7) * kq, (p[2] * 150 + p[1] * 90) * kq), out = lat > .33 && lat < .56 && !pin && hsh(i, j, s0, 11) < sst(.42, .64, mf) * .85; if (out && !d.moita) { const q = OUTONO[hsh(i, j, s0, 13) * 3 | 0]; cor = [q[0] * .24 + .04, q[1] * .36 + .04, q[2] * .3 + .04]; } else if (out) { const q = OUTONO[v * 3 | 0]; cor = mix(cor, [q[0] * .3, q[1] * .3, q[2] * .3], .35); }
    else if (!pin && !mata && lat <= .33 && seco < .56 && hsh(i, j, s0, 11) < sst(.6, .76, mf) * .7 + .025) { const q = IPES[hsh(i, j, s0, 13) * 3 | 0]; cor = [q[0] * .24 + .04, q[1] * .36 + .04, q[2] * .3 + .04]; }
    if (d.moita) { const e = cel / 46 * (.8 + v * .35) * (mata ? 1.05 : .72); por(p, cp.h - 2, e, mata ? 1.15 + v * .5 + frio * .2 : .95 + v * .3, 2, cor, um); }
    else if (mata) por(p, cp.h - 1, cel / 46 * (.98 + v * .2), .9 + v * .35 + frio * .2, 2, cor, um);
    else { const e = (.9 + hsh(i, j, s0, 7) * 1.3) * (cp.ba > .5 ? 1.25 : 1), sy = e * (.85 + .3 * hsh(i, j, s0, 9)); por(p, cp.h - .6 * e, e, sy, pin ? 1 : 0, cor, um, especie(i, j, s0, p[0], p[1], p[2], pin, seco, lat)); }
  }
  return { P: new Float32Array(P), C: new Uint8Array(C), G: new Float32Array(G) };
}
// PRÉDIOS de uma quadra grande de cidades.js (a mesma conta de cidade() em paisagem.js, só com o que se vê de longe)
const CORES_P = [[.62, .6, .57], [.72, .68, .6], [.48, .5, .53], [.55, .58, .62], [.78, .74, .66], [.4, .42, .46]], GALP = [[.74, .76, .78], [.5, .58, .66], [.68, .62, .54], [.58, .3, .24], [.8, .78, .72]], CASA = [[.88, .86, .82], [.82, .7, .56], [.72, .5, .4], [.8, .76, .7], [.66, .42, .32]];
function predios(d, O) {
  const f = FACES[d.f], Z = Cidades, Q = Z.Q, P = [], C = [], G = [], ci = d.i, cj = d.j; let tem = false;
  for (let k = 0; k < 25 && !tem; k++) { const g = Z.lugar(ci, cj, (k % 5 + .5) * Q / 5, ((k / 5 | 0) + .5) * Q / 5), p = ponto(f, g[0], g[1]); if (p && Mundos.terra(...p).cid > .05) tem = true; }
  if (tem) for (let id = 0; id < 4; id++) { const D = Z.bairro(ci, cj, id, false); for (const B of Z.quadras(D)) {
    const um = (B.x0 + B.x1) / 2, vm = (B.y0 + B.y1) / 2, l0 = Z.local(D, um, vm), g0 = Z.lugar(ci, cj, l0[0], l0[1]), p0 = ponto(f, g0[0], g0[1]); if (!p0) continue; const T = Mundos.terra(...p0), cid = T.cid, por = T.por, molha = T.rio < .16 || T.lago > -.3 || T.v < .07; if (cid < .25 || T.vila || T.pista > .02 || inclina(p0, T.h, 10) > .04) continue;
    const h = k => hsh(B.i, B.j, D.s + ci * 31 + cj * 57, 100 + k), h1 = (B.h & 255) / 255, h2 = (B.h >>> 8 & 255) / 255, w = B.x1 - B.x0, dd = B.y1 - B.y0, pequena = por < .5, tp = D.tp, centro = cid * (pequena ? .45 : por < .8 ? .75 : 1);
    const cubo = (u, v, m, a, alt_, b, cor, s) => { const q = Z.local(D, u, v), x = q[0], y = q[1]; if (Z.folga(D, x, y) < m) return; const g = Z.lugar(ci, cj, x, y), b0 = g[0], c0 = g[1], p = ponto(f, b0, c0); if (!p) return;
      const X = b0 + 70 * Math.sin(c0 * .000546364) + 20 * Math.sin(c0 * .002731819 + 1), Y = c0 + 70 * Math.sin(b0 * .000546364 + 2) + 20 * Math.sin(b0 * .002731819), e = Campos.ROD; if (Math.min(Math.abs(Campos.mod(X + e / 2, e) - e / 2), Math.abs(Campos.mod(Y, e) - e / 2)) < 13 + m || Math.abs(Campos.mod(X, e) - e / 2) < 9 + m) return;
      const t = Mundos.terra(...p); if (molha && (t.v <= .012 || t.rio < .046 || t.lago > -.012)) return; const H = R + t.h - 3, q2 = Z.local(D, u + 3, v), g2 = Z.lugar(ci, cj, q2[0], q2[1]), e1 = [0, 0, 0]; e1[f.ib] = g2[0] - b0; e1[f.ic] = g2[1] - c0; const pr = e1[0] * p[0] + e1[1] * p[1] + e1[2] * p[2]; for (let k = 0; k < 3; k++) e1[k] -= pr * p[k]; const L = Math.hypot(...e1) || 1;
      P.push(p[0] * H - O[0], p[1] * H - O[1], p[2] * H - O[2], a, alt_ + 3, b, e1[0] / L, e1[1] / L, e1[2] / L); G.push(gI[0], gI[1], 0); for (let k = 0; k < 3; k++) C.push(Math.min(255, cor[k] * s * 255)); };
    if (tp !== 4 && h1 < Z.PRACA || (tp === 1 || tp === 3) && h1 < Z.CAMPO) continue;
    if (tp === 4) { const cor = GALP[h(3) * 4 | 0]; if (!pequena && h2 < .42) { cubo(um, vm, 30, 78, 12, 46, cor, 1); cubo(um + 30, vm + 16, 4, 4, 40, 4, [.8, .8, .8], 1); } else for (let k = 0; k < 2; k++) if (h(20 + k * 9) < .7) cubo(B.x0 + (k + .5) * w / 2, vm, 20, w * .36, 8 + h(24 + k) * 7, dd * .62, GALP[h(23 + k) * 5 | 0], 1); continue; }
    if (tp === 3) { for (let k = 0; k < 2; k++) cubo(um, k ? B.y1 - 6.2 : B.y0 + 6.2, 9, w * .9, 5 + h(22 + k) * 3, 9, [.62, .5, .42], .95); continue; }
    if (tp === 2) { if (centro > .52 && h2 < .45) for (let k = 0; k < 2; k++) { const s = 20 + k * 6; cubo(um + (k - .5) * w * .5, vm, 11, 17 + h(s + 2) * 4, 32 + h(s) * (12 + centro * 55), 17, CORES_P[h(s + 1) * 6 | 0], 1.15); } else { const n = Math.max(1, w / 26 | 0); for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) { const s = 20 + k * 14 + j * 7; if (h(s) > .5 + cid * .7) continue; cubo(B.x0 + (k + .5) * w / n, (j ? B.y1 : B.y0) + (j ? -1 : 1) * (13 + h(s + 2) * 4), 8, 12 + h(s + 3) * 4, 7 + h(s + 4) * 2, 11 + h(s + 5) * 3, CASA[h(s + 1) * 5 | 0], .85); } } continue; }
    if (tp === 0 && por >= .5 && cid > .5 && h2 < .16 + cid * .14) { const n = w > 62 ? 2 : 1; for (let k = 0; k < n; k++) { const s = 20 + k * 6, a = por < .8 ? 20 + h(s) * (12 + cid * 38) : 32 + h(s) * (24 + cid * 92), W = Math.min(26, w / n - 6); cubo(B.x0 + (k + .5) * w / n, vm, W * .6, W - h(s + 3) * 5, a, W - h(s + 4) * 5, CORES_P[h(s + 1) * 6 | 0], 1.15); } continue; }
    const com = tp === 0, n = Math.max(1, Math.round(w / (com ? 15 : 13.5))), lg = w / n; for (let j = 0; j < 2; j++) for (let k = 0; k < n; k++) { const s = 20 + k * 12 + j * 6; if (h(s) > (com ? .62 : .55) + cid * .45) continue; const pr = com ? .25 + centro * .75 : centro > .42 ? (centro - .42) * .9 : pequena && h(s + 1) > .97 ? 1 : 0, pre = h(s + 1) < pr, fu = dd / 2 - 1.5, W = pre ? lg * (com ? .96 : .86) : Math.min(11, lg * .78), Dp = Math.min(fu, pre ? 14 + h(s + 2) * 4 : 10 + h(s + 2) * 3), rec = pre && com ? .4 : 1.6 + h(s + 3) * 2.4;
      cubo(B.x0 + (k + .5) * lg, j ? B.y1 - rec - Dp / 2 : B.y0 + rec + Dp / 2, Math.max(W, Dp) * .5, W, pre ? 10 + Math.pow(h(s + 4), 1.7) * (pequena ? 7 : por < .8 ? 12 + centro * 24 : 14 + centro * 48) : 5 + h(s + 4) * 2.6, Dp, (pre ? CORES_P : CASA)[h(s + 5) * (pre ? 6 : 5) | 0], pre ? 1.12 : .85); }
  } }
  return { P: new Float32Array(P), C: new Uint8Array(C), G: new Float32Array(G) };
}
self.onmessage = ({ data: d }) => { if (d.abrir) { abrir(d); return; } if (!pronto) return; const t = Date.now(), r = d.cidade ? predios(d, d.O) : verde(d, d.O); r.id = d.id; r.ms = Date.now() - t; self.postMessage(r, [r.P.buffer, r.C.buffer, r.G.buffer]); };
