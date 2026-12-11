'use strict';
/* ============================================================
   MÓDULO: Cabine — cockpit de jato em primeira pessoa
   - quadro da canopy + painel pintados em textura (uma vez por tamanho de tela)
   - telas (NAV e VOO), luzes de alerta, manche e manete em 3D, animados pelos comandos
   - HUD de verdade (escada de arfagem, horizonte, retículo, velocidade e altitude)
   - VIDRO reativo: gotas de chuva que escorrem com o vento relativo, flocos de neve,
     gelo nas bordas, plasma da reentrada, calor do Sol, reflexo do Sol, relâmpago e dobra
   Tudo é desenhado numa cena separada, por cima do mundo, com profundidade própria.
   ============================================================ */
const Cabine = (() => {
  const { ren } = Cena, U = Utils, coarse = Cena.coarse;
  const FOV = 50, D = 1, MG = 1.12, TV = Math.tan(FOV * Math.PI / 360);
  const CIANO = '#44ddff', AMBAR = '#ffb040', VERDE = '#7dffd2', VERM = '#ff5a4a';
  const fnt = (px, peso = 600, mono = false) => peso + ' ' + Math.round(px) + 'px ' + (mono ? 'ui-monospace,Menlo,Consolas,monospace' : 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif');
  const mk2d = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  // ---------- cena 3D da cabine
  const cena = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(FOV, 1, .05, 20);
  const raiz = new THREE.Group(); cena.add(raiz);
  const luzAmb = new THREE.AmbientLight(0xffffff, .55), luzSol = new THREE.DirectionalLight(0xfff0dc, .9), luzFogo = new THREE.PointLight(0xff7a2a, 0, 3);
<<<<<<< HEAD
  luzFogo.position.set(0, -.2, -.5); cena.add(luzAmb, luzSol); if (!coarse) cena.add(luzFogo);
=======
  luzFogo.position.set(0, -.2, -.5); cena.add(luzAmb, luzSol, luzFogo);
>>>>>>> 25afbcea7cad58214ed7f0c7488ae52cbcd96356

  // ---------- telas 2D por cima do WebGL
  const mkCv = (z, id) => { const c = document.createElement('canvas'); c.id = id; c.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;display:none;z-index:' + z; document.body.appendChild(c); return c; };
  const cvVidro = mkCv(1, 'cabVidro'), cvHud = mkCv(2, 'cabHud');
  const gv = cvVidro.getContext('2d'), gh = cvHud.getContext('2d');

<<<<<<< HEAD
  // nível de leveza: 0 = PC, 1 = celular, 2 = celular fraco (sobe sozinho se o jogo ficar lento com a cabine ligada)
  let nivel = coarse ? 1 : 0, perfDt = .016, perfT = 0, frameN = 0, accV = 0;
  let W = 1, H = 1, asp = 1, L = null, AB = [], ativo = false, boot = 0, tempo = 0, gs = coarse ? .3 : .5, hdpr = 1, GW = 1, GH = 1;
=======
  let W = 1, H = 1, asp = 1, L = null, AB = [], ativo = false, boot = 0, tempo = 0, gs = coarse ? .38 : .5, hdpr = 1, GW = 1, GH = 1;
>>>>>>> 25afbcea7cad58214ed7f0c7488ae52cbcd96356

  // ---------- layout (tudo em coordenadas NDC: u,v em [-1,1])
  const du = px => px / (W / 2), dv = px => px / (H / 2);
  function layout() {
    const portrait = asp < .95;
    const dashPx = U.clamp(H * (portrait ? .2 : .27), 84, 280);
    const dashTop = -1 + 2 * dashPx / H;
    const mfdH = dashPx * .58, mfdW = Math.min(mfdH * 1.38, W * .3), gap = mfdW * .1, centerW = Math.max(mfdW * (portrait ? .55 : .8), 54);
    const cx = centerW / 2 + gap + mfdW / 2;
    L = {
      portrait, dashPx, dashTop, bulge: dv(dashPx * .12), rise: dv(dashPx * (portrait ? .12 : .55)), riseU: portrait ? .86 : .72,
      mfdW, mfdH, centerW, cx, mirH: U.clamp(Math.min(W, H) * .09, 28, 78),
    };
    const rect = (uc, wPx, hPx, vTopOffPx) => { const vTop = dashV(uc) - dv(vTopOffPx); return { u: uc, v: vTop - dv(hPx / 2), w: du(wPx), h: dv(hPx) }; };
    L.mfdL = rect(du(-cx), mfdW, mfdH, dashPx * .27); L.mfdR = rect(du(cx), mfdW, mfdH, dashPx * .27);
    const lh = Math.max(16, dashPx * .15);
    L.lampL = rect(du(-cx), mfdW, lh, dashPx * .035); L.lampR = rect(du(cx), mfdW, lh, dashPx * .035);
    L.stickU = du(centerW * .34); L.stickV = dashV(L.stickU) - dv(dashPx * .5); L.stickH = dv(dashPx * 1.0);
    L.thrU = -.87; L.thrV = dashV(L.thrU) - dv(dashPx * .2); L.thrH = dv(dashPx * .8);
    buildOpening();
  }
  const dashV = u => {
    if (!L) return -.6;
    const a = Math.min(1.1, Math.abs(u)), c = Math.cos(Math.min(1, a) * Math.PI / 2);
    return L.dashTop + L.bulge * c * c + L.rise * U.suave(L.riseU, 1.05, a);
  };
  function chaikin(p, n) {
    for (let k = 0; k < n; k++) {
      const o = [];
      for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; o.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); }
      p = o;
    }
    return p;
  }
  function buildOpening() { // abertura do para-brisa: pilares inclinados, arco superior e entalhe do espelho
    const sx = L.portrait ? .975 : .945, top = L.portrait ? .968 : .956, mh = du(L.mirH), nh = dv(L.mirH * .62);
    const bl = dashV(-sx) + .004, ln = (a, b, t) => a + (b - a) * t;
    const inset = L.portrait ? .5 : 1;
    const esq = [[-sx, bl], [-sx + .008 * inset, ln(bl, top, .3)], [-sx + .04 * inset, ln(bl, top, .62)], [-sx + .12 * inset, top - .075],
      [-sx + .27 * inset, top - .016], [-mh - .07, top], [-mh, top], [-mh, top - nh]];
    const dir = esq.slice().reverse().map(p => [-p[0], p[1]]);
    const baixo = []; for (let u = sx - .1; u > -sx + .05; u -= .1) baixo.push([u, dashV(u) + .004]);
    AB = chaikin(esq.concat(dir, baixo), 2);
  }

  // ---------- QUADRO (pintado) ----------
  const fc = mk2d(8, 8), fx = fc.getContext('2d');
  const frameTex = new THREE.CanvasTexture(fc); frameTex.minFilter = THREE.LinearFilter; frameTex.generateMipmaps = false;
  const frameMat = new THREE.MeshBasicMaterial({ map: frameTex, transparent: true, fog: false, depthWrite: true });
  const frame = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), frameMat); frame.position.z = -D; raiz.add(frame);
  const rr = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
  let hachura = null;
  function paintFrame() {
<<<<<<< HEAD
    const cw = Math.round(U.clamp(W * MG, 640, coarse ? 1100 : 1700)), ch = Math.round(cw * H / W), k = cw / (W * MG);
=======
    const cw = Math.round(U.clamp(W * MG, 640, 1700)), ch = Math.round(cw * H / W), k = cw / (W * MG);
>>>>>>> 25afbcea7cad58214ed7f0c7488ae52cbcd96356
    fc.width = cw; fc.height = ch; const c = fx;
    const SX = cw / (2 * MG), SY = ch / (2 * MG), X = u => (u + MG) * SX, Y = v => (MG - v) * SY;
    const poly = pts => { pts.forEach((p, i) => i ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1]))); c.closePath(); };
    // 1) quadro: tudo fora da abertura
    let g = c.createLinearGradient(0, 0, 0, ch); g.addColorStop(0, '#04060c'); g.addColorStop(.45, '#0c142a'); g.addColorStop(1, '#060a16');
    c.fillStyle = g; c.beginPath(); c.rect(0, 0, cw, ch); poly(AB); c.fill('evenodd');
    // 2) volume do aro: faixas luminosas que se afastam da borda da abertura
    c.save(); c.beginPath(); c.rect(0, 0, cw, ch); poly(AB); c.clip('evenodd');
    g = c.createLinearGradient(0, Y(1), 0, Y(L.dashTop)); g.addColorStop(0, '#b4d2ff'); g.addColorStop(.55, '#6b92d6'); g.addColorStop(1, '#2d4678');
    c.strokeStyle = g; c.lineJoin = 'round';
    for (const [w, a] of [[120, .03], [84, .045], [58, .065], [38, .09], [24, .13], [13, .2], [6, .34], [2.4, .8]]) { c.lineWidth = w * k * 2; c.globalAlpha = a; c.beginPath(); poly(AB); c.stroke(); }
    c.globalAlpha = 1;
    // emendas concêntricas (painéis) e rebites
    const ccx = X(0), ccy = Y(.12);
    for (const s of [1.075, 1.16, 1.27]) {
      c.save(); c.translate(ccx, ccy); c.scale(s, s); c.translate(-ccx, -ccy);
      c.lineWidth = 2.2 * k / s; c.strokeStyle = 'rgba(1,3,8,.85)'; c.beginPath(); poly(AB); c.stroke();
      c.translate(0, 2.2 * k / s); c.lineWidth = 1 * k / s; c.strokeStyle = 'rgba(95,130,200,.28)'; c.beginPath(); poly(AB); c.stroke();
      c.restore();
    }
    for (let i = 0; i < AB.length; i += 3) {
      const p = AB[i]; if (p[1] < L.dashTop + dv(L.dashPx * .9)) continue;
      const dx = X(p[0]) - ccx, dy = Y(p[1]) - ccy, d = Math.hypot(dx, dy) || 1, px = X(p[0]) + dx / d * 17 * k, py = Y(p[1]) + dy / d * 17 * k;
      c.fillStyle = '#04070f'; c.beginPath(); c.arc(px, py, 2.6 * k, 0, 7); c.fill();
      c.fillStyle = 'rgba(150,180,235,.55)'; c.beginPath(); c.arc(px - .7 * k, py - .8 * k, 1 * k, 0, 7); c.fill();
    }
    g = c.createRadialGradient(cw / 2, ch * .45, ch * .35, cw / 2, ch * .5, ch * .95); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.55)');
    c.fillStyle = g; c.fillRect(0, 0, cw, ch);
    c.restore();
    // 3) espelho retrovisor no entalhe do topo
    { const mw = du(L.mirH) * SX * 2 * .86, mh = L.mirH * k * .5, mx = X(0) - mw / 2, my = Y(.956) + 3 * k;
      c.fillStyle = '#0a1020'; c.fillRect(X(0) - 3 * k, 0, 6 * k, my + 2);
      rr(c, mx - 4 * k, my - 3 * k, mw + 8 * k, mh + 8 * k, 6 * k); c.fillStyle = '#10182e'; c.fill(); c.strokeStyle = '#3b507f'; c.lineWidth = 1.6 * k; c.stroke();
      rr(c, mx, my, mw, mh, 4 * k); g = c.createLinearGradient(mx, my, mx + mw, my + mh); g.addColorStop(0, '#27406b'); g.addColorStop(.5, '#10213d'); g.addColorStop(1, '#0a1428'); c.fillStyle = g; c.fill();
      c.save(); rr(c, mx, my, mw, mh, 4 * k); c.clip(); c.fillStyle = 'rgba(190,225,255,.16)'; c.beginPath(); c.moveTo(mx + mw * .12, my); c.lineTo(mx + mw * .32, my); c.lineTo(mx + mw * .12 + mh * .6, my + mh); c.lineTo(mx - mw * .08 + mh * .6, my + mh); c.fill(); c.restore(); }
    // 4) painel de instrumentos
    const curva = []; for (let u = -MG - .05; u <= MG + .05; u += .02) curva.push([u, dashV(u)]);
    const dashPoly = () => { c.beginPath(); curva.forEach((p, i) => i ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1]))); c.lineTo(X(MG + .1), Y(-MG - .1)); c.lineTo(X(-MG - .1), Y(-MG - .1)); c.closePath(); };
    c.save(); dashPoly(); g = c.createLinearGradient(0, Y(L.dashTop + L.bulge), 0, ch); g.addColorStop(0, '#26396a'); g.addColorStop(.05, '#17234a'); g.addColorStop(.22, '#0d1632'); g.addColorStop(1, '#050813'); c.fillStyle = g; c.fill(); c.clip();
    const sh = L.dashPx * .2 * k; // quebra-sol: faixa anti-reflexo com textura diagonal
    if (!hachura) { hachura = mk2d(8, 8); const h = hachura.getContext('2d'); h.strokeStyle = 'rgba(160,190,255,.12)'; h.lineWidth = 1; h.beginPath(); h.moveTo(0, 8); h.lineTo(8, 0); h.stroke(); }
    c.beginPath(); curva.forEach((p, i) => i ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1]))); for (let i = curva.length - 1; i >= 0; i--) c.lineTo(X(curva[i][0]), Y(curva[i][1]) + sh); c.closePath();
    c.fillStyle = c.createPattern(hachura, 'repeat'); c.fill();
    g = c.createLinearGradient(0, Y(L.dashTop + L.bulge), 0, Y(L.dashTop + L.bulge) + sh * 1.4); g.addColorStop(0, 'rgba(120,160,235,.18)'); g.addColorStop(1, 'rgba(0,0,0,.35)'); c.fillStyle = g; c.fill();
    c.lineWidth = 2 * k; c.strokeStyle = 'rgba(2,4,10,.9)'; c.beginPath(); curva.forEach((p, i) => i ? c.lineTo(X(p[0]), Y(p[1]) + sh) : c.moveTo(X(p[0]), Y(p[1]) + sh)); c.stroke();
    c.lineWidth = 1 * k; c.strokeStyle = 'rgba(110,150,225,.35)'; c.beginPath(); curva.forEach((p, i) => i ? c.lineTo(X(p[0]), Y(p[1]) + sh + 2 * k) : c.moveTo(X(p[0]), Y(p[1]) + sh + 2 * k)); c.stroke();
    for (const [w, a, col] of [[14, .1, '#9cc0ff'], [6, .25, '#9cc0ff'], [2.4, .95, '#b4d0ff']]) { c.lineWidth = w * k; c.globalAlpha = a; c.strokeStyle = col; c.beginPath(); curva.forEach((p, i) => i ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1]))); c.stroke(); }
    c.globalAlpha = 1; c.restore();
    // molduras das telas + teclas
    for (const R of [L.mfdL, L.mfdR]) {
      const w = R.w * SX, h = R.h * SY, x = X(R.u) - w / 2, y = Y(R.v) - h / 2, pd = 9 * k;
      rr(c, x - pd, y - pd, w + pd * 2, h + pd * 2 + 9 * k, 10 * k); c.fillStyle = '#03050c'; c.fill(); c.lineWidth = 2 * k; c.strokeStyle = '#3a5085'; c.stroke();
      rr(c, x - 3 * k, y - 3 * k, w + 6 * k, h + 6 * k, 6 * k); c.lineWidth = 3 * k; c.strokeStyle = '#000'; c.stroke();
      for (const [sx2, sy2] of [[x - pd * .55, y - pd * .55], [x + w + pd * .55, y - pd * .55], [x - pd * .55, y + h + pd * .55], [x + w + pd * .55, y + h + pd * .55]]) { c.fillStyle = '#5d70a0'; c.beginPath(); c.arc(sx2, sy2, 2.2 * k, 0, 7); c.fill(); c.fillStyle = '#10172c'; c.fillRect(sx2 - 1.6 * k, sy2 - .4 * k, 3.2 * k, .8 * k); }
      const nk = 6, kw = w / (nk * 1.5);
      for (let i = 0; i < nk; i++) { const kx = x + (i + .25) * (w / nk) + kw * .15, ky = y + h + 3 * k; rr(c, kx, ky, kw, 5 * k, 1.5 * k); c.fillStyle = '#101a36'; c.fill(); c.lineWidth = 1 * k; c.strokeStyle = '#34487c'; c.stroke(); if (i % 2 === 0) { c.fillStyle = i % 4 ? 'rgba(255,176,64,.85)' : 'rgba(68,221,255,.85)'; c.fillRect(kx + kw * .3, ky + 1.5 * k, kw * .4, 1.2 * k); } }
    }
    // placa central e projetor do HUD
    { const cw2 = L.centerW * k * .92, cx0 = X(0) - cw2 / 2, cy0 = Y(dashV(0)) + L.dashPx * k * .36, chh = L.dashPx * k * .5;
      rr(c, cx0, cy0, cw2, chh, 7 * k); g = c.createLinearGradient(0, cy0, 0, cy0 + chh); g.addColorStop(0, '#141f3f'); g.addColorStop(1, '#080d1e'); c.fillStyle = g; c.fill(); c.lineWidth = 1.6 * k; c.strokeStyle = '#2f4378'; c.stroke();
      c.textAlign = 'center'; c.fillStyle = '#9fc0ee'; c.font = fnt(11 * k, 700); c.fillText('E L Y T R A', X(0), cy0 + chh * .38);
      c.fillStyle = AMBAR; c.font = fnt(8 * k, 700); c.fillText('M K · I I', X(0), cy0 + chh * .62);
      for (let i = 0; i < 3; i++) { c.fillStyle = ['#44ddff', '#ffb040', '#51ff9a'][i]; c.globalAlpha = .85; c.beginPath(); c.arc(X(0) + (i - 1) * 11 * k, cy0 + chh * .84, 2 * k, 0, 7); c.fill(); }
      c.globalAlpha = 1;
      const hw = L.centerW * k * .24, hh = L.dashPx * k * .2, by = Y(dashV(0)) + 2 * k;
      c.beginPath(); c.moveTo(X(0) - hw, by); c.lineTo(X(0) - hw * .74, by - hh); c.lineTo(X(0) + hw * .74, by - hh); c.lineTo(X(0) + hw, by); c.closePath();
      g = c.createLinearGradient(0, by - hh, 0, by); g.addColorStop(0, '#2a3b6c'); g.addColorStop(1, '#0a1124'); c.fillStyle = g; c.fill(); c.lineWidth = 1.4 * k; c.strokeStyle = '#4a64a0'; c.stroke();
      rr(c, X(0) - hw * .6, by - hh * .8, hw * 1.2, hh * .32, 2 * k); g = c.createLinearGradient(X(0) - hw * .6, 0, X(0) + hw * .6, 0); g.addColorStop(0, '#04101c'); g.addColorStop(.35, '#0b2a44'); g.addColorStop(1, '#03080f'); c.fillStyle = g; c.fill(); }
    // consoles laterais (só em tela larga): manete à esquerda, chaves à direita
    if (!L.portrait) {
      { const x0 = X(-.97), y0 = Y(dashV(-.87)) + 5 * k, w0 = SX * .21; rr(c, x0, y0, w0, L.dashPx * k * .62, 8 * k); c.fillStyle = '#0a1228'; c.fill(); c.lineWidth = 1.6 * k; c.strokeStyle = '#2f4378'; c.stroke();
        rr(c, X(-.87) - 5 * k, y0 + 8 * k, 10 * k, L.dashPx * k * .44, 5 * k); c.fillStyle = '#02040a'; c.fill();
        c.fillStyle = '#7e93c0'; c.font = fnt(8 * k, 700); c.textAlign = 'center'; c.fillText('PROP', X(-.87), y0 + L.dashPx * k * .55);
        c.strokeStyle = 'rgba(150,180,235,.5)'; c.lineWidth = 1 * k; for (let i = 0; i <= 5; i++) { const yy = y0 + 10 * k + i * L.dashPx * k * .08; c.beginPath(); c.moveTo(X(-.87) + 8 * k, yy); c.lineTo(X(-.87) + 13 * k, yy); c.stroke(); } }
      { const x0 = X(.76), y0 = Y(dashV(.87)) + 5 * k, w0 = SX * .21; rr(c, x0, y0, w0, L.dashPx * k * .62, 8 * k); c.fillStyle = '#0a1228'; c.fill(); c.lineWidth = 1.6 * k; c.strokeStyle = '#2f4378'; c.stroke();
        for (let i = 0; i < 4; i++) { const sx2 = x0 + w0 * (.2 + i * .2), sy2 = y0 + L.dashPx * k * .24; c.fillStyle = '#02040a'; c.beginPath(); c.arc(sx2, sy2, 4.5 * k, 0, 7); c.fill(); c.strokeStyle = '#6679a8'; c.lineWidth = 1 * k; c.stroke();
          c.strokeStyle = '#c5d3f0'; c.lineWidth = 2.2 * k; c.lineCap = 'round'; c.beginPath(); c.moveTo(sx2, sy2); c.lineTo(sx2 + (i % 2 ? 2 : -2) * k, sy2 - 8 * k); c.stroke();
          c.fillStyle = i % 2 ? 'rgba(81,255,154,.85)' : 'rgba(255,176,64,.85)'; c.beginPath(); c.arc(sx2, sy2 + 12 * k, 1.8 * k, 0, 7); c.fill();
          c.fillStyle = '#7e93c0'; c.font = fnt(7 * k, 700); c.textAlign = 'center'; c.fillText(['NAV', 'LUZ', 'DOBRA', 'SIS'][i], sx2, sy2 + 24 * k); } }
    }
    // 5) vidro: sombra nas bordas, reflexo e brilho dos instrumentos refletido na base
    c.save(); c.beginPath(); poly(AB); c.clip();
    c.strokeStyle = '#8fd8ff'; for (const [w, a] of [[44, .045], [20, .06], [7, .1]]) { c.lineWidth = w * k * 2; c.globalAlpha = a; c.beginPath(); poly(AB); c.stroke(); }
    c.globalAlpha = 1; c.rotate(-.5); g = c.createLinearGradient(0, 0, cw, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.42, 'rgba(210,235,255,.05)'); g.addColorStop(.5, 'rgba(255,255,255,.075)'); g.addColorStop(.58, 'rgba(210,235,255,.04)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(-cw * .2, ch * .25, cw * 1.4, ch * .22); c.setTransform(1, 0, 0, 1, 0, 0);
    g = c.createLinearGradient(0, Y(dashV(0)), 0, Y(dashV(0)) - ch * .14); g.addColorStop(0, 'rgba(70,200,255,.09)'); g.addColorStop(1, 'rgba(70,200,255,0)'); c.fillStyle = g; c.fillRect(0, Y(dashV(0)) - ch * .14, cw, ch * .15);
    c.restore();
    frameTex.needsUpdate = true;
  }

  // ---------- telas dinâmicas (canvas -> textura)
  const mkTela = (w, h) => { const cv = mk2d(w, h), t = new THREE.CanvasTexture(cv); t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
    const m = new THREE.MeshBasicMaterial({ map: t, fog: false }); const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); raiz.add(mesh); return { cv, ctx: cv.getContext('2d'), tex: t, mat: m, mesh, w, h }; };
<<<<<<< HEAD
  const TW = coarse ? 256 : 384, TH = Math.round(TW * .75), LH = Math.round(TW * 80 / 384);
  const telaNav = mkTela(TW, TH), telaVoo = mkTela(TW, TH), lampE = mkTela(TW, LH), lampD = mkTela(TW, LH);
  const posNDC = (obj, R, d) => { obj.position.set(R.u * d * TV * asp, R.v * d * TV, -d); obj.scale.set(R.w * d * TV * asp, R.h * d * TV, 1); };

  // manche e manete em 3D (iluminados pelo Sol, pelo fogo da reentrada e pela cabine)
  const mPh = (c, extra) => coarse ? new THREE.MeshLambertMaterial({ color: c }) : new THREE.MeshPhongMaterial(Object.assign({ color: c, shininess: 40, specular: 0x334466 }, extra || {}));
  const manche = new THREE.Group(), pivMan = new THREE.Group(); manche.add(pivMan);
  { const boot_ = new THREE.Mesh(new THREE.CylinderGeometry(.045, .095, .26, coarse ? 8 : 14), mPh(0x0b0f1c, { shininess: 8 })); boot_.position.y = .13; pivMan.add(boot_);
=======
  const telaNav = mkTela(384, 288), telaVoo = mkTela(384, 288), lampE = mkTela(384, 80), lampD = mkTela(384, 80);
  const posNDC = (obj, R, d) => { obj.position.set(R.u * d * TV * asp, R.v * d * TV, -d); obj.scale.set(R.w * d * TV * asp, R.h * d * TV, 1); };

  // manche e manete em 3D (iluminados pelo Sol, pelo fogo da reentrada e pela cabine)
  const mPh = (c, extra) => new THREE.MeshPhongMaterial(Object.assign({ color: c, shininess: 40, specular: 0x334466 }, extra || {}));
  const manche = new THREE.Group(), pivMan = new THREE.Group(); manche.add(pivMan);
  { const boot_ = new THREE.Mesh(new THREE.CylinderGeometry(.045, .095, .26, 14), mPh(0x0b0f1c, { shininess: 8 })); boot_.position.y = .13; pivMan.add(boot_);
>>>>>>> 25afbcea7cad58214ed7f0c7488ae52cbcd96356
    const haste = new THREE.Mesh(new THREE.CylinderGeometry(.032, .04, .66, 12), mPh(0x586a8f, { shininess: 90 })); haste.position.y = .55; pivMan.add(haste);
    const punho = new THREE.Mesh(new THREE.CylinderGeometry(.062, .052, .34, 14), mPh(0x141c33, { shininess: 25 })); punho.position.set(0, .98, -.02); punho.rotation.x = -.16; pivMan.add(punho);
    const topo = new THREE.Mesh(new THREE.SphereGeometry(.062, 14, 10), mPh(0x141c33)); topo.position.set(0, 1.15, -.05); topo.scale.y = .8; pivMan.add(topo);
    const gat = new THREE.Mesh(new THREE.SphereGeometry(.018, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff5a4a })); gat.position.set(.0, 1.08, -.1); pivMan.add(gat);
    const b2 = new THREE.Mesh(new THREE.SphereGeometry(.016, 8, 8), new THREE.MeshBasicMaterial({ color: 0x44ddff })); b2.position.set(.035, 1.17, -.08); pivMan.add(b2);
    const b3 = new THREE.Mesh(new THREE.BoxGeometry(.03, .014, .03), new THREE.MeshBasicMaterial({ color: 0xffb040 })); b3.position.set(-.035, 1.16, -.07); pivMan.add(b3); }
  raiz.add(manche);
  const manete = new THREE.Group(), pivMan2 = new THREE.Group(); manete.add(pivMan2);
  { const braco = new THREE.Mesh(new THREE.CylinderGeometry(.028, .034, .5, 10), mPh(0x586a8f, { shininess: 90 })); braco.position.y = .25; pivMan2.add(braco);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(.1, .17, .075), mPh(0x141c33)); cab.position.y = .56; pivMan2.add(cab);
    const bt = new THREE.Mesh(new THREE.SphereGeometry(.016, 8, 8), new THREE.MeshBasicMaterial({ color: 0x51ff9a })); bt.position.set(.0, .6, -.045); pivMan2.add(bt); }
  raiz.add(manete);

  // ---------- redimensionar
  function viewport() { return { w: Math.round(window.visualViewport?.width || innerWidth), h: Math.round(window.visualViewport?.height || innerHeight) }; }
  function redimensionar() {
<<<<<<< HEAD
    const v = viewport(); W = Math.max(2, v.w); H = Math.max(2, v.h); asp = W / H; ultW = W; ultH = H;
=======
    const v = viewport(); W = Math.max(2, v.w); H = Math.max(2, v.h); asp = W / H;
>>>>>>> 25afbcea7cad58214ed7f0c7488ae52cbcd96356
    cam.aspect = asp; cam.updateProjectionMatrix();
    layout(); paintFrame();
    frame.scale.set(2 * MG * D * TV * asp, 2 * MG * D * TV, 1);
    posNDC(telaNav.mesh, L.mfdL, D - .02); posNDC(telaVoo.mesh, L.mfdR, D - .02);
    posNDC(lampE.mesh, L.lampL, D - .02); posNDC(lampD.mesh, L.lampR, D - .02);
    const ds = D + .1, hs = L.stickH * ds * TV * 1.13 / 1.13;
    manche.position.set(L.stickU * ds * TV * asp, L.stickV * ds * TV, -ds); manche.scale.setScalar(hs);
    const dt2 = D - .035, ht = L.thrH * dt2 * TV;
    manete.position.set(L.thrU * dt2 * TV * asp, L.thrV * dt2 * TV, -dt2); manete.scale.setScalar(ht); manete.visible = !L.portrait;
<<<<<<< HEAD
    hdpr = coarse ? 1 : Math.min(window.devicePixelRatio || 1, 2);
=======
    hdpr = Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2);
>>>>>>> 25afbcea7cad58214ed7f0c7488ae52cbcd96356
    cvHud.width = Math.round(W * hdpr); cvHud.height = Math.round(H * hdpr);
    GW = Math.round(W * gs); GH = Math.round(H * gs); cvVidro.width = GW; cvVidro.height = GH;
    vidroLimpo = false;
  }
<<<<<<< HEAD
  let vidroLimpo = false, ultW = 0, ultH = 0, rzT = 0;
  const pedirResize = () => { clearTimeout(rzT); rzT = setTimeout(() => { const v = viewport(); if (v.w !== ultW || v.h !== ultH) redimensionar(); }, 220); };
  addEventListener('resize', pedirResize);
  addEventListener('orientationchange', pedirResize);
  if (window.visualViewport) visualViewport.addEventListener('resize', pedirResize);
=======
  let vidroLimpo = false;
  addEventListener('resize', redimensionar);
  addEventListener('orientationchange', () => setTimeout(redimensionar, 300));
  if (window.visualViewport) visualViewport.addEventListener('resize', redimensionar);
>>>>>>> 25afbcea7cad58214ed7f0c7488ae52cbcd96356
  redimensionar();

  // ---------- estado interno
  const sunL = new THREE.Vector3(), qInv = new THREE.Quaternion(), qInvN = new THREE.Quaternion(), vt = new THREE.Vector3(), vt2 = new THREE.Vector3();
  let sx = 0, sy = 0, rx = 0, ry = 0, kick = 0, stickX = 0, stickY = 0, thr = 0, glare = 0, glareX = 0, glareY = 0, gelo = 0, telaT = 0, pisca = 0;
<<<<<<< HEAD
  const radar = { tx: 0, ty: 0, tf: 1, ta: false, n: 0, r: Array.from({ length: 4 }, () => ({ x: 0, y: 0, f: 1, d: 0, cor: '#fff' })) };
=======
  const radar = { tx: 0, ty: 0, tf: 1, ta: false, ax: 0, ay: 0, af: 1, aa: false };
>>>>>>> 25afbcea7cad58214ed7f0c7488ae52cbcd96356

  // ---------- VIDRO: gotas, flocos, riscos de velocidade ----------
  const gota = mk2d(64, 64);
  { const c = gota.getContext('2d'); let g = c.createRadialGradient(32, 34, 6, 32, 32, 30); g.addColorStop(0, 'rgba(120,165,225,.10)'); g.addColorStop(.75, 'rgba(170,210,255,.22)'); g.addColorStop(1, 'rgba(225,242,255,.55)');
    c.fillStyle = g; c.beginPath(); c.arc(32, 32, 30, 0, 7); c.fill();
    c.strokeStyle = 'rgba(0,10,30,.45)'; c.lineWidth = 5; c.beginPath(); c.arc(32, 32, 24, .2, 1.55); c.stroke();
    g = c.createRadialGradient(22, 20, 0, 22, 20, 12); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }
  const floco = mk2d(32, 32);
  { const c = floco.getContext('2d'), g = c.createRadialGradient(16, 16, 0, 16, 16, 15); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(.6, 'rgba(240,248,255,.6)'); g.addColorStop(1, 'rgba(240,248,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 32, 32); }
  let geloCv = null, riscosCv = null;
  function criaGelo() { // cristais de gelo: ramos aleatórios, mais densos nas bordas
    const w = 512, h = 288, cv = mk2d(w, h), c = cv.getContext('2d'); c.lineCap = 'round';
    for (let i = 0; i < 520; i++) {
      let x = Math.random() * w, y = Math.random() * h; const dx = x - w / 2, dy = y - h / 2, edge = Math.min(1, Math.hypot(dx / (w / 2), dy / (h / 2)));
      if (Math.random() > edge * edge + .08) continue;
      let a = Math.atan2(dy, dx) + Math.PI + (Math.random() - .5) * 1.8; const len = 5 + Math.random() * 20 * edge;
      c.strokeStyle = 'rgba(225,240,255,' + (.25 + Math.random() * .45) + ')'; c.lineWidth = .6 + Math.random() * 1.1;
      for (let s = 0; s < 4; s++) { c.beginPath(); c.moveTo(x, y); x += Math.cos(a) * len / 3; y += Math.sin(a) * len / 3; c.lineTo(x, y); c.stroke();
        if (Math.random() < .5) { const b = a + (Math.random() < .5 ? 1 : -1) * (.6 + Math.random() * .6); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(b) * len * .4, y + Math.sin(b) * len * .4); c.stroke(); } a += (Math.random() - .5) * .5; }
    }
    c.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 70; i++) { const x = Math.random() * w, y = Math.random() * h, dx = x / w - .5, dy = y / h - .5, e = Math.min(1, Math.hypot(dx * 2, dy * 2)); const g = c.createRadialGradient(x, y, 0, x, y, 6 + Math.random() * 16); g.addColorStop(0, 'rgba(235,246,255,' + (.08 + .2 * e * e) + ')'); g.addColorStop(1, 'rgba(235,246,255,0)'); c.fillStyle = g; c.fillRect(x - 24, y - 24, 48, 48); }
    c.globalCompositeOperation = 'destination-in'; const m = c.createRadialGradient(w / 2, h / 2, h * .26, w / 2, h / 2, h * .82); m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(.6, 'rgba(0,0,0,.65)'); m.addColorStop(1, 'rgba(0,0,0,1)'); c.fillStyle = m; c.fillRect(0, 0, w, h);
    return cv;
  }
  function criaRiscos() { // arranhões e manchas que só aparecem contra o Sol
    const w = 512, h = 288, cv = mk2d(w, h), c = cv.getContext('2d'); c.lineCap = 'round';
    for (let i = 0; i < 46; i++) { const x = Math.random() * w, y = Math.random() * h, a = Math.random() * 3.14, l = 6 + Math.random() * 40; c.strokeStyle = 'rgba(255,255,255,' + (.05 + Math.random() * .22) + ')'; c.lineWidth = .5 + Math.random() * .8; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
    for (let i = 0; i < 26; i++) { const x = Math.random() * w, y = Math.random() * h, r = 6 + Math.random() * 26, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
    return cv;
  }
<<<<<<< HEAD
  const NG = coarse ? 40 : 130, NF = coarse ? 24 : 50, NS = coarse ? 40 : 120;
=======
  const NG = coarse ? 70 : 130, NF = 50, NS = coarse ? 70 : 120;
>>>>>>> 25afbcea7cad58214ed7f0c7488ae52cbcd96356
  const gotas = Array.from({ length: NG }, () => ({ on: 0, x: 0, y: 0, r: 2, vx: 0, vy: 0, age: 0, life: 3, mov: 0 }));
  const flocos = Array.from({ length: NF }, () => ({ on: 0, x: 0, y: 0, r: 3, age: 0, life: 4 }));
  const riscos = Array.from({ length: NS }, () => ({ on: 0, x: 0, y: 0, vx: 0, vy: 0, len: 10, w: 1, age: 0, life: 1, r: 255, g: 255, b: 255, a: 1 }));
  let gi = 0, fi = 0, ri = 0, acG = 0, acF = 0, acS = 0;
  const livre = (arr, i0) => { for (let n = 0; n < arr.length; n++) { const o = arr[(i0 + n) % arr.length]; if (!o.on) return o; } return arr[i0 % arr.length]; };
  function novaGota(r, x, y, mov) { const o = livre(gotas, gi++); o.on = 1; o.x = x === undefined ? Math.random() * GW : x; o.y = y === undefined ? GH * (.05 + Math.random() * .8) : y; o.r = r; o.age = 0; o.life = 2.5 + Math.random() * 3.5; o.mov = mov ? 1 : 0; o.vx = o.vy = 0; return o; }
  function novoRisco(x, y, ang, v, len, w, life, r, g, b, a) { const o = livre(riscos, ri++); o.on = 1; o.x = x; o.y = y; o.vx = Math.cos(ang) * v; o.vy = Math.sin(ang) * v; o.len = len; o.w = w; o.age = 0; o.life = life; o.r = r; o.g = g; o.b = b; o.a = a; }

  function poligonoVidro(c, offX, offY) { c.beginPath(); AB.forEach((p, i) => { const x = (p[0] + 1) / 2 * GW + offX, y = (1 - p[1]) / 2 * GH + offY; i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.closePath(); }

  function desenharVidro(dt, t, st) {
    const sp = st.hiper ? 1 : U.clamp(st.speed / 130, 0, 1), k = GH / 360, c = gv;
    const chuva = st.chuva, neve = st.neve, calor = Math.max(st.calor, st.sunHeat * .85), warp = st.hiper ? 1 : 0;
    // gelo: cresce com neve, derrete com calor
    gelo = U.clamp(gelo + (neve > .05 ? neve * .1 * dt : -.03 * dt) - calor * .5 * dt, 0, 1);
    const algo = chuva > .02 || neve > .02 || calor > .03 || glare > .02 || st.raio > .02 || warp || gelo > .01;
    let vivos = 0; for (const o of gotas) vivos += o.on; for (const o of flocos) vivos += o.on; for (const o of riscos) vivos += o.on;
    if (!algo && !vivos) { if (!vidroLimpo) { c.clearRect(0, 0, GW, GH); vidroLimpo = true; } return; }
    vidroLimpo = false;
    // --- geração
    if (chuva > .02) { acG += dt * (14 + 90 * chuva) * (1 - sp * .35); while (acG > 1) { acG--; novaGota(1.2 * k + Math.random() * Math.random() * 4.6 * k * (.6 + chuva), undefined, undefined, sp > .55 && Math.random() < .4); } }
    if (neve > .02) { acF += dt * (6 + 36 * neve); while (acF > 1) { acF--; const o = livre(flocos, fi++); o.on = 1; o.x = Math.random() * GW; o.y = GH * (.04 + Math.random() * .85); o.r = (1.6 + Math.random() * 3.6) * k; o.age = 0; o.life = 2.5 + Math.random() * 4; } }
    const cxs = GW / 2, cys = GH * .46;
    if ((chuva > .05 || neve > .05) && sp > .35) { acS += dt * (30 * sp) * Math.max(chuva, neve); while (acS > 1) { acS--; const a = Math.random() * 6.283, r0 = GH * (.05 + Math.random() * .1); const v = (500 + 900 * sp) * k * (.5 + Math.random()); novoRisco(cxs + Math.cos(a) * r0, cys + Math.sin(a) * r0, a, v, (14 + 50 * sp) * k, (.7 + Math.random()) * k, .55 + Math.random() * .4, 215, 232, 255, neve > chuva ? .7 : .38); } }
    if (calor > .05) { const n = Math.floor(calor * 3.5 + Math.random() * calor * 3.5); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r0 = GH * (.03 + Math.random() * .15), v = (700 + 1400 * Math.random()) * k, sol = st.sunHeat > st.calor; novoRisco(cxs + Math.cos(a) * r0, cys + Math.sin(a) * r0, a, v, (30 + 90 * Math.random()) * k * calor, (1 + Math.random() * 2.2) * k, .35 + Math.random() * .35, 255, sol ? 235 : 150 + Math.random() * 90, sol ? 170 : 40 + Math.random() * 60, .35 + .55 * calor); } }
    if (warp) { acS += dt * 55; while (acS > 1) { acS--; const a = Math.random() * 6.283, r0 = GH * (.06 + Math.random() * .2), v = (900 + 1700 * Math.random()) * k; novoRisco(cxs + Math.cos(a) * r0, cys + Math.sin(a) * r0, a, v, (60 + 160 * Math.random()) * k, (.7 + Math.random() * 1.3) * k, .45, 150, 215, 255, .5); } }
    // --- movimento
    const subir = U.suave(.2, .7, sp);
    for (const o of gotas) {
      if (!o.on) continue; o.age += dt;
      if (o.age > o.life) { o.on = 0; continue; }
      if (!o.mov && o.r > (5.2 - 3.4 * sp) * k * (.7 + .6 * Math.random()) && Math.random() < dt * 2.5) o.mov = 1;
      if (o.mov) {
        const v = (30 + 700 * sp * sp + 90 * (1 - sp)) * k * (.45 + o.r / (5 * k)), dir = -Math.PI / 2 * subir + Math.PI / 2 * (1 - subir) + ((o.x - GW / 2) / (GW / 2)) * .6 * sp + (Math.sin(t * 1.3 + o.x) * .12);
        o.vx += (Math.cos(dir) * v - o.vx) * Math.min(1, 6 * dt); o.vy += (Math.sin(dir) * v - o.vy) * Math.min(1, 6 * dt);
        o.x += o.vx * dt; o.y += o.vy * dt; o.r *= 1 - .22 * dt * (.4 + sp);
        if (o.y < -10 * k || o.y > GH + 10 * k || o.x < -10 || o.x > GW + 10 || o.r < .45 * k) o.on = 0;
      } else if (Math.random() < dt * .5 && o.r < 3.6 * k) o.r += .35 * k; // gotas paradas engordam devagar
    }
    for (const o of flocos) { if (!o.on) continue; o.age += dt; if (o.age > o.life) { o.on = 0; if (calor < .1 && Math.random() < .5) novaGota(o.r * .7, o.x, o.y, false); } }
    for (const o of riscos) { if (!o.on) continue; o.age += dt; if (o.age > o.life || o.x < -200 || o.x > GW + 200 || o.y < -200 || o.y > GH + 200) { o.on = 0; continue; } const ac = 1 + 2.2 * dt; o.vx *= ac; o.vy *= ac; o.x += o.vx * dt; o.y += o.vy * dt; }
    // --- desenho
    c.clearRect(0, 0, GW, GH);
    const offX = sx * GW * .5, offY = -sy * GH * .5;
    c.save(); poligonoVidro(c, offX, offY); c.clip();
    if (gelo > .01) { if (!geloCv) geloCv = criaGelo(); c.globalAlpha = Math.min(1, gelo * 1.1); c.drawImage(geloCv, 0, 0, GW, GH); c.globalAlpha = 1; }
    c.lineCap = 'round';
    for (const o of gotas) { // rastros d'água
      if (!o.on || !o.mov) continue; const m = Math.hypot(o.vx, o.vy) || 1, l = Math.min(m * .16, 60 * k), al = .16 * Math.min(1, (o.life - o.age) * 2);
      c.strokeStyle = 'rgba(205,228,255,' + al.toFixed(3) + ')'; c.lineWidth = Math.max(.8, o.r * .85); c.beginPath(); c.moveTo(o.x - o.vx / m * l, o.y - o.vy / m * l); c.lineTo(o.x, o.y); c.stroke();
    }
    for (const o of gotas) { if (!o.on) continue; const al = Math.min(1, (o.life - o.age) * 1.6), r = o.r; c.globalAlpha = al; c.drawImage(gota, o.x - r, o.y - r * (o.mov ? 1.35 : 1), r * 2, r * 2 * (o.mov ? 1.35 : 1)); }
    for (const o of flocos) { if (!o.on) continue; const f = 1 - o.age / o.life; c.globalAlpha = Math.min(1, f * 2.2) * .85; const r = o.r * (.55 + .45 * f); c.drawImage(floco, o.x - r * 1.4, o.y - r * 1.4, r * 2.8, r * 2.8); }
    c.globalAlpha = 1;
    for (const o of riscos) { // riscos de velocidade: chuva, neve, plasma e dobra
      if (!o.on) continue; const m = Math.hypot(o.vx, o.vy) || 1, f = Math.min(1, (o.life - o.age) * 3) * Math.min(1, o.age * 8), ux = o.vx / m, uy = o.vy / m;
      c.lineWidth = o.w; c.strokeStyle = 'rgba(' + o.r + ',' + o.g + ',' + o.b + ',' + (o.a * f * .45).toFixed(3) + ')'; c.beginPath(); c.moveTo(o.x - ux * o.len, o.y - uy * o.len); c.lineTo(o.x, o.y); c.stroke();
      c.lineWidth = o.w * .6; c.strokeStyle = 'rgba(' + Math.min(255, o.r + 40) + ',' + Math.min(255, o.g + 60) + ',' + Math.min(255, o.b + 90) + ',' + (o.a * f).toFixed(3) + ')'; c.beginPath(); c.moveTo(o.x - ux * o.len * .4, o.y - uy * o.len * .4); c.lineTo(o.x, o.y); c.stroke();
    }
    if (glare > .03) { if (!riscosCv) riscosCv = criaRiscos(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(.9, glare * .8); c.drawImage(riscosCv, 0, 0, GW, GH); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
    c.restore();
    // --- luz que vaza para a cabine (sem recorte): calor, Sol, relâmpago, dobra
    c.globalCompositeOperation = 'lighter';
    if (calor > .03) {
      const sol = st.sunHeat > st.calor, fl = .8 + .2 * Math.sin(t * 47) * Math.sin(t * 13 + 1) + (Math.random() - .5) * .12 * calor;
      const cr = sol ? '255,225,140' : '255,105,25', cr2 = sol ? '255,245,200' : '255,60,10';
      let g = c.createRadialGradient(GW / 2, GH * .46, GH * .1, GW / 2, GH * .5, GH * .98);
      g.addColorStop(0, 'rgba(' + cr + ',' + (.06 * calor * fl).toFixed(3) + ')'); g.addColorStop(.5, 'rgba(' + cr + ',' + (.2 * calor * fl).toFixed(3) + ')'); g.addColorStop(1, 'rgba(' + cr2 + ',' + (.75 * calor * fl).toFixed(3) + ')');
      c.fillStyle = g; c.fillRect(0, 0, GW, GH);
      if (calor > .5) { c.fillStyle = 'rgba(255,230,190,' + (.09 * (calor - .5) * 2 * fl).toFixed(3) + ')'; c.fillRect(0, 0, GW, GH); }
    }
    if (glare > .02) {
      const gx = (glareX + 1) / 2 * GW, gy = (1 - glareY) / 2 * GH, R = GH * (.35 + .55 * glare);
      let g = c.createRadialGradient(gx, gy, 0, gx, gy, R); g.addColorStop(0, 'rgba(255,250,235,' + (.95 * glare).toFixed(3) + ')'); g.addColorStop(.18, 'rgba(255,236,190,' + (.45 * glare).toFixed(3) + ')'); g.addColorStop(1, 'rgba(255,200,120,0)'); c.fillStyle = g; c.fillRect(0, 0, GW, GH);
      c.fillStyle = 'rgba(255,246,228,' + (.13 * glare * glare).toFixed(3) + ')'; c.fillRect(0, 0, GW, GH);
      const mx = GW / 2, my = GH / 2;
      for (const [f, rad, col] of [[-.35, .05, '120,200,255'], [.35, .035, '255,190,120'], [.7, .08, '150,255,200'], [1.25, .045, '255,150,150']]) {
        const px = gx + (mx - gx) * f * 1.6, py = gy + (my - gy) * f * 1.6, r = GH * rad * (.6 + glare);
        g = c.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(' + col + ',' + (.18 * glare).toFixed(3) + ')'); g.addColorStop(.7, 'rgba(' + col + ',' + (.1 * glare).toFixed(3) + ')'); g.addColorStop(1, 'rgba(' + col + ',0)'); c.fillStyle = g; c.fillRect(px - r, py - r, r * 2, r * 2);
      }
    }
    if (st.raio > .02) { c.fillStyle = 'rgba(205,220,255,' + (st.raio * .5).toFixed(3) + ')'; c.fillRect(0, 0, GW, GH); }
    if (warp) { const g = c.createRadialGradient(GW / 2, GH / 2, GH * .3, GW / 2, GH / 2, GH * .9); g.addColorStop(0, 'rgba(90,190,255,0)'); g.addColorStop(1, 'rgba(90,190,255,.25)'); c.fillStyle = g; c.fillRect(0, 0, GW, GH); }
    c.globalCompositeOperation = 'source-over';
  }

  // ---------- HUD ----------
<<<<<<< HEAD
  // Indicador do próximo anel: colchetes sobre o anel quando ele está na janela; seta presa na borda da janela quando está fora.
  function desenharAnel(st, t, c, w, h, un, s, corHud) {
    if (!st.anelOk) return;
    const vb = L.dashTop + L.bulge + .07, vt0 = .9, vcen = (vt0 + vb) / 2, cxw = w / 2, cyw = (1 - vcen) / 2 * h, rxw = w / 2 * .8, ryw = (vt0 - vb) / 2 * (h / 2) * .92;
    let sx = st.anelSx, sy = st.anelSy; if (st.anelAtras) { sx = -sx; sy = -sy; }
    const px = (sx * .5 + .5) * w, py = (-sy * .5 + .5) * h, dx = (px - cxw) / rxw, dy = (py - cyw) / ryw, cr = st.anelCor || '#ffd740';
    const dist = Math.round(st.anelDist) + ' m'; c.strokeStyle = c.fillStyle = cr; c.shadowColor = nivel === 0 ? cr : 'transparent';
    if (!st.anelAtras && dx * dx + dy * dy < 1) { // visível: colchetes que pulsam
      const r = un * (3.4 + .35 * Math.sin(t * 7)), b = r * .45; c.lineWidth = Math.max(2 * s, un * .3);
      for (const [ax, ay] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { c.beginPath(); c.moveTo(px + ax * r, py + ay * (r - b)); c.lineTo(px + ax * r, py + ay * r); c.lineTo(px + ax * (r - b), py + ay * r); c.stroke(); }
      c.font = fnt(un * 1.9, 800, true); c.textAlign = 'center'; c.fillText(dist, px, py + r + un * 2.3);
    } else { // fora da janela: seta na borda apontando para o anel
      let vx = px - cxw, vy = py - cyw; if (Math.abs(vx) + Math.abs(vy) < 1) vy = 1;
      const nx = vx / rxw, ny = vy / ryw, k = 1 / Math.hypot(nx, ny), ex = cxw + nx * k * rxw * .96, ey = cyw + ny * k * ryw * .96, ang = Math.atan2(vy, vx), m = un * 2.6;
      c.save(); c.translate(ex, ey); c.rotate(ang); c.globalAlpha = .75 + .25 * Math.sin(t * 9);
      c.beginPath(); c.moveTo(m, 0); c.lineTo(-m * .7, m * .9); c.lineTo(-m * .25, 0); c.lineTo(-m * .7, -m * .9); c.closePath(); c.fill(); c.restore(); c.globalAlpha = 1;
      c.font = fnt(un * 1.7, 800, true); c.textAlign = 'center'; c.fillText(dist, ex - Math.cos(ang) * m * 3.2, ey - Math.sin(ang) * m * 3.2);
    }
    c.shadowColor = corHud;
  }

=======
>>>>>>> 25afbcea7cad58214ed7f0c7488ae52cbcd96356
  function desenharHud(st, t) {
    const c = gh, w = cvHud.width, h = cvHud.height, s = hdpr;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h);
    if (st.clean) return;
    const cx = w / 2, cy = h / 2, un = Math.min(w, h * 1.35) / 100; // "unidade" proporcional ao tamanho da tela
    const cor = st.calor > .45 ? '#ffb060' : VERDE;
<<<<<<< HEAD
    if (nivel === 0) { c.shadowColor = st.dia > .4 ? 'rgba(0,25,40,.9)' : cor; c.shadowBlur = (st.dia > .4 ? 3 : 5) * s; } else c.shadowBlur = 0; c.strokeStyle = cor; c.fillStyle = cor; c.lineWidth = Math.max(1.6 * s, un * (nivel ? .24 : .2)); c.lineCap = 'round'; c.textBaseline = 'middle';
=======
    c.shadowColor = st.dia > .4 ? 'rgba(0,25,40,.9)' : cor; c.shadowBlur = (st.dia > .4 ? 3 : 5) * s; c.strokeStyle = cor; c.fillStyle = cor; c.lineWidth = Math.max(1.4 * s, un * .2); c.lineCap = 'round'; c.textBaseline = 'middle';
>>>>>>> 25afbcea7cad58214ed7f0c7488ae52cbcd96356
    const tanV = Math.tan(st.fov * Math.PI / 360);
    // escada de arfagem e horizonte (só perto de um mundo, onde "para cima" existe)
    if (st.perto && !st.hiper) {
      vt.set(1, 0, 0).applyQuaternion(st.camQ); vt2.set(0, 1, 0).applyQuaternion(st.camQ);
      const rxs = st.radial.dot(vt), rys = st.radial.dot(vt2), pit = Math.asin(U.clamp(st.nose.dot(st.radial), -1, 1)), ang = Math.atan2(-rxs, rys);
      const yDe = p => -(h / 2) * Math.tan(p - pit) / tanV;
      c.save(); c.translate(cx, cy); c.rotate(-ang);
      c.beginPath(); c.arc(0, 0, h * .36, 0, 7); c.clip();
      const larg = un * 11;
      for (let d = -50; d <= 50; d += 10) {
        const y = yDe(d * Math.PI / 180), al = U.clamp(1 - Math.abs(y) / (h * .34), 0, 1) * .9; if (al < .05 && d) continue;
        c.globalAlpha = Math.max(al, d === 0 ? .55 : 0);
        if (d === 0) { c.beginPath(); c.moveTo(-larg * 2.6, y); c.lineTo(-larg * .55, y); c.moveTo(larg * .55, y); c.lineTo(larg * 2.6, y); c.stroke(); continue; }
        const dn = d < 0; c.setLineDash(dn ? [un * .9, un * .6] : []);
        c.beginPath(); c.moveTo(-larg, y); c.lineTo(-larg * .34, y); c.moveTo(larg * .34, y); c.lineTo(larg, y); c.moveTo(-larg, y); c.lineTo(-larg, y + (dn ? -1 : 1) * un * .8); c.moveTo(larg, y); c.lineTo(larg, y + (dn ? -1 : 1) * un * .8); c.stroke(); c.setLineDash([]);
        c.font = fnt(un * 1.55, 600, true); c.textAlign = 'right'; c.fillText(String(Math.abs(d)), -larg - un * .7, y); c.textAlign = 'left'; c.fillText(String(Math.abs(d)), larg + un * .7, y);
      }
      c.restore(); c.globalAlpha = 1;
    }
    // retículo / vetor de voo (a nave voa para onde o nariz aponta)
    c.beginPath(); c.arc(cx, cy, un * 1.5, 0, 7); c.moveTo(cx - un * 3.4, cy); c.lineTo(cx - un * 1.5, cy); c.moveTo(cx + un * 1.5, cy); c.lineTo(cx + un * 3.4, cy); c.moveTo(cx, cy - un * 1.5); c.lineTo(cx, cy - un * 2.8); c.stroke();
    c.beginPath(); c.arc(cx, cy, un * .16, 0, 7); c.fill();
    // velocidade (esquerda) e altitude (direita)
    const bx = un * 13, by = un * 2.1;
    for (const [lado, rot, val] of [[-1, st.hiper ? 'c' : 'km/h', st.vel], [1, 'ALT m', Math.round(st.alt)]]) {
      const x0 = cx + lado * bx; c.beginPath(); c.rect(x0 - un * 4.6, cy - by, un * 9.2, by * 2); c.stroke();
      c.font = fnt(un * 2.5, 700, true); c.textAlign = 'center'; c.fillText(String(val), x0, cy + un * .1, un * 8.6);
      c.font = fnt(un * 1.3, 600); c.globalAlpha = .75; c.fillText(rot, x0, cy - by - un * 1.1); c.globalAlpha = 1;
    }
    // faixa superior: modo e avisos
    let msg = '', aviso = false;
    if (st.calor > .45) { msg = 'REENTRADA · CASCO ' + Math.round(20 + st.calor * 2600) + '°C'; aviso = true; }
    else if (st.sunHeat > .3) { msg = 'CALOR SOLAR'; aviso = true; }
    else if (st.hiper) msg = 'DOBRA ESPACIAL';
    else if (st.autoPilot) msg = st.autoTravel ? 'PILOTO AUTO · ROTA ATÉ O ALVO' : 'PILOTO AUTO · SEGUINDO ANÉIS';
    if (msg) { c.font = fnt(un * 1.9, 700); c.textAlign = 'center'; if (!aviso || Math.sin(t * 9) > -.3) c.fillText(msg, cx, un * 9 + (st.fp_topo || 0)); }
    if (st.perto && st.alt < 140 && st.vs < -10 && !st.pousado) { c.fillStyle = c.strokeStyle = VERM; c.shadowColor = VERM; if (Math.sin(t * 14) > -.2) { c.font = fnt(un * 4.2, 800); c.textAlign = 'center'; c.fillText('PUXE ↑ PUXE ↑', cx, cy + un * 14); } }
<<<<<<< HEAD
    desenharAnel(st, t, c, w, h, un, s, cor);
=======
>>>>>>> 25afbcea7cad58214ed7f0c7488ae52cbcd96356
    c.shadowBlur = 0;
  }

  // ---------- telas ----------
<<<<<<< HEAD
  // Todas as telas são desenhadas num espaço fixo de 384x288 (lâmpadas 384x80); no celular a textura é menor e o contexto escala.
  const barra = (c, x, y, w, h, f, cor) => { c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect(x, y, w, h); c.fillStyle = cor; c.fillRect(x, y, w * U.clamp(f, 0, 1), h); };
  const fundos = {};
  function fundoTela(c, cor, T) { // fundo com grade: pintado uma vez por cor e reaproveitado
    const key = cor + T.w; let f = fundos[key];
    if (!f) { f = fundos[key] = mk2d(T.w, T.h); const g2 = f.getContext('2d'); g2.scale(T.w / 384, T.h / 288);
      const g = g2.createLinearGradient(0, 0, 0, 288); g.addColorStop(0, '#071a2c'); g.addColorStop(1, '#030a14'); g2.fillStyle = g; g2.fillRect(0, 0, 384, 288);
      g2.strokeStyle = 'rgba(68,221,255,.06)'; g2.lineWidth = 1; g2.beginPath(); for (let x = 0; x < 384; x += 24) { g2.moveTo(x, 0); g2.lineTo(x, 288); } for (let y = 0; y < 288; y += 24) { g2.moveTo(0, y); g2.lineTo(384, y); } g2.stroke();
      g2.strokeStyle = cor; g2.globalAlpha = .55; g2.lineWidth = 3; g2.strokeRect(2, 2, 380, 284); }
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(f, 0, 0); c.restore();
  }
  const seta = (v, pos, neg) => v > 0 ? pos : neg;
  function desenharNav(st, t) { // RADAR: nariz no centro, borda = atrás de você; mostra os próximos anéis e o alvo
    const T = telaNav, c = T.ctx, w = 384, h = 288, cor = st.cor || CIANO;
    c.setTransform(1, 0, 0, 1, 0, 0); fundoTela(c, cor, T); c.setTransform(T.w / w, 0, 0, T.h / h, 0, 0);
    c.textBaseline = 'alphabetic'; c.textAlign = 'left'; c.font = fnt(20, 700); c.fillStyle = '#7fb4d6'; c.fillText('RADAR', 16, 30);
    c.textAlign = 'right'; c.fillStyle = cor; c.fillText(st.modo || 'VOO', w - 16, 30); barra(c, 16, 40, w - 32, 6, st.barra, cor);
    const rx2 = 108, ry2 = 170, R = 84;
    c.fillStyle = 'rgba(10,60,80,.35)'; c.beginPath(); c.arc(rx2, ry2, R, 0, 7); c.fill();
    c.strokeStyle = 'rgba(68,221,255,.45)'; c.lineWidth = 1.5; for (const f of [1, .66, .33]) { c.beginPath(); c.arc(rx2, ry2, R * f, 0, 7); c.stroke(); }
    c.beginPath(); c.moveTo(rx2 - R, ry2); c.lineTo(rx2 + R, ry2); c.moveTo(rx2, ry2 - R); c.lineTo(rx2, ry2 + R); c.stroke();
    c.fillStyle = '#eaf9ff'; c.beginPath(); c.moveTo(rx2, ry2 - 7); c.lineTo(rx2 + 5, ry2 + 5); c.lineTo(rx2 - 5, ry2 + 5); c.closePath(); c.fill(); // você (nariz)
    c.font = fnt(10, 700); c.fillStyle = 'rgba(160,210,235,.6)'; c.textAlign = 'center'; c.fillText('FRENTE', rx2, ry2 - R - 4); c.fillText('ATRÁS', rx2, ry2 + R + 12);
    const pos = (o) => { const ang = Math.acos(U.clamp(o.f, -1, 1)), m = Math.hypot(o.x, o.y) || 1, r = ang / Math.PI * R; return [rx2 + o.x / m * r, ry2 - o.y / m * r]; };
    for (let i = radar.n - 1; i >= 0; i--) { // do último para o primeiro: o próximo anel fica por cima
      const o = radar.r[i], p = pos(o), cr = o.cor, prim = i === 0, rad = prim ? 8 : 5;
      c.strokeStyle = c.fillStyle = cr; c.lineWidth = prim ? 3 : 2;
      if (prim) { c.globalAlpha = .35 + .25 * Math.sin(t * 8); c.beginPath(); c.arc(p[0], p[1], rad + 6, 0, 7); c.stroke(); c.globalAlpha = 1; }
      c.globalAlpha = prim ? 1 : .65; c.beginPath(); c.arc(p[0], p[1], rad, 0, 7); if (o.f > 0) c.fill(); else c.stroke(); c.globalAlpha = 1;
      if (prim) { c.font = fnt(13, 800); c.textAlign = 'center'; c.fillStyle = '#04101c'; if (o.f > 0) c.fillText('1', p[0], p[1] + 4.5); }
    }
    if (radar.ta) { const p = pos({ x: radar.tx, y: radar.ty, f: radar.tf }); c.strokeStyle = c.fillStyle = AMBAR; c.lineWidth = 2.5; c.beginPath(); c.moveTo(p[0], p[1] - 8); c.lineTo(p[0] + 7, p[1]); c.lineTo(p[0], p[1] + 8); c.lineTo(p[0] - 7, p[1]); c.closePath(); if (radar.tf > 0) c.fill(); else c.stroke(); }
    c.textAlign = 'left'; const x0 = 214;
    if (radar.n) {
      const o = radar.r[0], gx = Math.atan2(o.x, o.f) * 180 / Math.PI, gy = Math.asin(U.clamp(o.y, -1, 1)) * 180 / Math.PI, alinhado = Math.abs(gx) < 5 && Math.abs(gy) < 5 && o.f > 0;
      c.font = fnt(12, 700); c.fillStyle = '#7fb4d6'; c.fillText('PRÓXIMO ANEL', x0, 76);
      c.font = fnt(34, 800, true); c.fillStyle = o.cor; c.fillText(Math.round(o.d) + ' m', x0, 112, w - x0 - 10);
      c.font = fnt(14, 700); c.fillStyle = '#9fc0d8'; c.fillText(String(st.anelNome || '').toUpperCase(), x0, 134, w - x0 - 10);
      c.font = fnt(22, 800, true);
      if (alinhado) { c.fillStyle = '#51ff9a'; c.fillText('● ALINHADO', x0, 170); }
      else { c.fillStyle = '#eaf9ff'; c.fillText(o.f < 0 && Math.abs(gx) > 100 ? '↺ VIRE' : (seta(gx, '► ', '◄ ') + Math.abs(Math.round(gx)) + '°'), x0, 164); c.fillText(seta(gy, '▲ ', '▼ ') + Math.abs(Math.round(gy)) + '°', x0, 192); }
    } else { c.font = fnt(16, 700); c.fillStyle = '#47607d'; c.fillText('SEM ANÉIS', x0, 112); c.font = fnt(12, 600); c.fillText('espaço aberto', x0, 134); }
    c.font = fnt(12, 700); c.fillStyle = '#7fb4d6'; c.fillText('ALVO', x0, 226); c.font = fnt(20, 800); c.fillStyle = AMBAR; c.fillText(st.alvoNome || '—', x0, 250, w - x0 - 10);
    c.font = fnt(15, 700, true); c.fillStyle = '#9fc0d8'; c.fillText(st.alvoNome && st.alvoDist >= 0 ? st.alvoDist.toFixed(1) + ' k  ·  ' + String(st.local || '').toUpperCase() : '', x0, 274, w - x0 - 6);
    efeitosTela(c, w, h, st, t); T.tex.needsUpdate = true;
  }
  function desenharVoo(st, t) {
    const T = telaVoo, c = T.ctx, w = 384, h = 288, cor = st.hiper ? AMBAR : st.calor > .45 ? VERM : CIANO;
    c.setTransform(1, 0, 0, 1, 0, 0); fundoTela(c, cor, T); c.setTransform(T.w / w, 0, 0, T.h / h, 0, 0);
    c.textBaseline = 'alphabetic'; c.textAlign = 'left'; c.font = fnt(20, 700); c.fillStyle = '#7fb4d6'; c.fillText('VOO', 16, 30);
    c.textAlign = 'right'; c.fillStyle = st.autoPilot ? '#51ff9a' : '#47607d'; c.fillText(st.autoPilot ? 'PILOTO AUTO' : 'MANUAL', w - 16, 30);
    const gx2 = 104, gy2 = 170, R = 76, a0 = Math.PI * .75, a1 = Math.PI * 2.25, f = U.clamp(st.hiper ? st.speed / Config.warpVel : st.speed / Config.velMaxEspaco, 0, 1);
    c.lineWidth = 9; c.strokeStyle = 'rgba(255,255,255,.12)'; c.beginPath(); c.arc(gx2, gy2, R, a0, a1); c.stroke();
    c.strokeStyle = cor; c.beginPath(); c.arc(gx2, gy2, R, a0, a0 + (a1 - a0) * f); c.stroke();
    c.lineWidth = 2; c.strokeStyle = 'rgba(200,230,255,.6)'; c.beginPath(); for (let i = 0; i <= 10; i++) { const a = a0 + (a1 - a0) * i / 10, r2 = R - (i % 5 ? 20 : 26); c.moveTo(gx2 + Math.cos(a) * (R - 14), gy2 + Math.sin(a) * (R - 14)); c.lineTo(gx2 + Math.cos(a) * r2, gy2 + Math.sin(a) * r2); } c.stroke();
    const an = a0 + (a1 - a0) * f; c.strokeStyle = '#eaf9ff'; c.lineWidth = 3; c.beginPath(); c.moveTo(gx2, gy2); c.lineTo(gx2 + Math.cos(an) * (R - 16), gy2 + Math.sin(an) * (R - 16)); c.stroke(); c.fillStyle = '#eaf9ff'; c.beginPath(); c.arc(gx2, gy2, 5, 0, 7); c.fill();
    c.textAlign = 'center'; c.font = fnt(34, 700, true); c.fillText(String(st.vel), gx2, gy2 + 46, 120); c.font = fnt(14, 600); c.fillStyle = '#7fb4d6'; c.fillText(st.hiper ? 'c · dobra' : 'km/h', gx2, gy2 + 64);
    c.textAlign = 'left'; const x0 = 206;
    c.font = fnt(13, 600); c.fillStyle = '#7fb4d6'; c.fillText('ALTITUDE', x0, 78); c.font = fnt(28, 700, true); c.fillStyle = '#eaf9ff'; c.fillText(Math.round(st.alt) + ' m', x0, 108, w - x0 - 12);
    const vs = Math.round(st.vs); c.font = fnt(13, 600); c.fillStyle = '#7fb4d6'; c.fillText('RAZÃO', x0, 138); c.font = fnt(20, 700, true); c.fillStyle = vs < -25 && st.perto ? VERM : '#eaf9ff'; c.fillText((vs > 1 ? '▲ ' : vs < -1 ? '▼ ' : '– ') + Math.abs(vs) + ' m/s', x0, 162, w - x0 - 12);
    const temp = Math.round(20 + st.calor * 2600), q = st.calor, cc = q > .6 ? VERM : q > .25 ? AMBAR : '#51ff9a';
    c.font = fnt(13, 600); c.fillStyle = '#7fb4d6'; c.fillText('CASCO', x0, 192); c.font = fnt(20, 700, true); c.fillStyle = cc; c.fillText(temp + ' °C', x0, 216, w - x0 - 12);
    barra(c, x0, 224, w - x0 - 16, 8, q, cc);
    c.font = fnt(13, 600); c.fillStyle = '#7fb4d6'; c.fillText('FORÇA G', x0, 258); c.font = fnt(20, 700, true); c.fillStyle = '#eaf9ff'; c.fillText(st.g.toFixed(1) + ' g', x0, 280);
    efeitosTela(c, w, h, st, t); T.tex.needsUpdate = true;
=======
  const barra = (c, x, y, w, h, f, cor) => { c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect(x, y, w, h); c.fillStyle = cor; c.fillRect(x, y, w * U.clamp(f, 0, 1), h); };
  function fundoTela(c, w, h, cor, st) {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#071a2c'); g.addColorStop(1, '#030a14'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(68,221,255,.06)'; c.lineWidth = 1; for (let x = 0; x < w; x += 24) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (let y = 0; y < h; y += 24) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    c.strokeStyle = cor; c.globalAlpha = .55; c.lineWidth = 3; c.strokeRect(2, 2, w - 4, h - 4); c.globalAlpha = 1;
  }
  function desenharNav(st, t) {
    const { ctx: c, w, h } = telaNav, cor = st.cor || CIANO; fundoTela(c, w, h, cor, st);
    c.textBaseline = 'alphabetic'; c.textAlign = 'left'; c.font = fnt(20, 700); c.fillStyle = '#7fb4d6'; c.fillText('NAV', 16, 30);
    c.textAlign = 'right'; c.fillStyle = cor; c.fillText(st.modo || 'VOO', w - 16, 30); barra(c, 16, 40, w - 32, 6, st.barra, cor);
    c.textAlign = 'left'; c.font = fnt(13, 600); c.fillStyle = '#7fb4d6'; c.fillText(st.rotulo || '', 16, 64);
    c.font = fnt(32, 700); c.fillStyle = '#eaf9ff'; c.fillText(String(st.local || '—').toUpperCase(), 16, 98, w - 32);
    // radar relativo ao nariz: centro = nariz; borda = atrás de você
    const rx2 = 94, ry2 = 198, R = 64;
    c.strokeStyle = 'rgba(68,221,255,.4)'; c.lineWidth = 1.5; for (const f of [1, .66, .33]) { c.beginPath(); c.arc(rx2, ry2, R * f, 0, 7); c.stroke(); }
    c.beginPath(); c.moveTo(rx2 - R, ry2); c.lineTo(rx2 + R, ry2); c.moveTo(rx2, ry2 - R); c.lineTo(rx2, ry2 + R); c.stroke();
    c.fillStyle = '#eaf9ff'; c.beginPath(); c.moveTo(rx2, ry2 - 9); c.lineTo(rx2 + 6, ry2 + 6); c.lineTo(rx2 - 6, ry2 + 6); c.closePath(); c.fill();
    const ponto = (x, y, f, cr, anel) => { const ang = Math.acos(U.clamp(f, -1, 1)), m = Math.hypot(x, y) || 1, r = ang / Math.PI * R, px = rx2 + x / m * r, py = ry2 - y / m * r;
      c.strokeStyle = c.fillStyle = cr; c.lineWidth = 2.5; c.beginPath(); c.arc(px, py, anel ? 5 : 7, 0, 7); if (f > 0) c.fill(); else c.stroke(); };
    if (radar.aa) ponto(radar.ax, radar.ay, radar.af, '#ffd740', true);
    if (radar.ta) ponto(radar.tx, radar.ty, radar.tf, AMBAR, false);
    c.textAlign = 'left'; const x0 = 188;
    c.font = fnt(13, 600); c.fillStyle = '#7fb4d6'; c.fillText('ALVO', x0, 156); c.font = fnt(24, 700); c.fillStyle = AMBAR; c.fillText(st.alvoNome || '—', x0, 182, w - x0 - 12);
    c.font = fnt(13, 600); c.fillStyle = '#7fb4d6'; c.fillText('DISTÂNCIA', x0, 212); c.font = fnt(22, 700, true); c.fillStyle = '#eaf9ff'; c.fillText(st.alvoNome && st.alvoDist >= 0 ? st.alvoDist.toFixed(1) + ' k' : '—', x0, 236);
    c.font = fnt(13, 600); c.fillStyle = '#7fb4d6'; c.fillText('ANEL', x0, 260); c.font = fnt(18, 700); c.fillStyle = '#ffd740'; c.fillText(radar.aa ? 'ADIANTE' : '—', x0, 282);
    efeitosTela(c, w, h, st, t); telaNav.tex.needsUpdate = true;
  }
  function desenharVoo(st, t) {
    const { ctx: c, w, h } = telaVoo, cor = st.hiper ? AMBAR : st.calor > .45 ? VERM : CIANO; fundoTela(c, w, h, cor, st);
    c.textBaseline = 'alphabetic'; c.textAlign = 'left'; c.font = fnt(20, 700); c.fillStyle = '#7fb4d6'; c.fillText('VOO', 16, 30);
    c.textAlign = 'right'; c.fillStyle = st.autoPilot ? '#51ff9a' : '#47607d'; c.fillText(st.autoPilot ? 'PILOTO AUTO' : 'MANUAL', w - 16, 30);
    // velocímetro analógico
    const gx2 = 104, gy2 = 170, R = 76, a0 = Math.PI * .75, a1 = Math.PI * 2.25, f = U.clamp(st.hiper ? st.speed / Config.warpVel : st.speed / Config.velMaxEspaco, 0, 1);
    c.lineWidth = 9; c.strokeStyle = 'rgba(255,255,255,.12)'; c.beginPath(); c.arc(gx2, gy2, R, a0, a1); c.stroke();
    c.strokeStyle = cor; c.beginPath(); c.arc(gx2, gy2, R, a0, a0 + (a1 - a0) * f); c.stroke();
    c.lineWidth = 2; c.strokeStyle = 'rgba(200,230,255,.6)'; for (let i = 0; i <= 10; i++) { const a = a0 + (a1 - a0) * i / 10; c.beginPath(); c.moveTo(gx2 + Math.cos(a) * (R - 14), gy2 + Math.sin(a) * (R - 14)); c.lineTo(gx2 + Math.cos(a) * (R - (i % 5 ? 20 : 26)), gy2 + Math.sin(a) * (R - (i % 5 ? 20 : 26))); c.stroke(); }
    const an = a0 + (a1 - a0) * f; c.strokeStyle = '#eaf9ff'; c.lineWidth = 3; c.beginPath(); c.moveTo(gx2, gy2); c.lineTo(gx2 + Math.cos(an) * (R - 16), gy2 + Math.sin(an) * (R - 16)); c.stroke(); c.fillStyle = '#eaf9ff'; c.beginPath(); c.arc(gx2, gy2, 5, 0, 7); c.fill();
    c.textAlign = 'center'; c.font = fnt(34, 700, true); c.fillStyle = '#eaf9ff'; c.fillText(String(st.vel), gx2, gy2 + 46, 120); c.font = fnt(14, 600); c.fillStyle = '#7fb4d6'; c.fillText(st.hiper ? 'c · dobra' : 'km/h', gx2, gy2 + 64);
    // coluna direita: altitude, razão de subida, casco e G
    c.textAlign = 'left'; const x0 = 206;
    c.font = fnt(13, 600); c.fillStyle = '#7fb4d6'; c.fillText('ALTITUDE', x0, 78); c.font = fnt(28, 700, true); c.fillStyle = '#eaf9ff'; c.fillText(Math.round(st.alt) + ' m', x0, 108, w - x0 - 12);
    const vs = Math.round(st.vs); c.font = fnt(13, 600); c.fillStyle = '#7fb4d6'; c.fillText('RAZÃO', x0, 138); c.font = fnt(20, 700, true); c.fillStyle = vs < -25 && st.perto ? VERM : '#eaf9ff'; c.fillText((vs > 1 ? '▲ ' : vs < -1 ? '▼ ' : '– ') + Math.abs(vs) + ' m/s', x0, 162, w - x0 - 12);
    const temp = Math.round(20 + st.calor * 2600), q = st.calor;
    c.font = fnt(13, 600); c.fillStyle = '#7fb4d6'; c.fillText('CASCO', x0, 192); c.font = fnt(20, 700, true); c.fillStyle = q > .6 ? VERM : q > .25 ? AMBAR : '#51ff9a'; c.fillText(temp + ' °C', x0, 216, w - x0 - 12);
    barra(c, x0, 224, w - x0 - 16, 8, q, q > .6 ? VERM : q > .25 ? AMBAR : '#51ff9a');
    c.font = fnt(13, 600); c.fillStyle = '#7fb4d6'; c.fillText('FORÇA G', x0, 258); c.font = fnt(20, 700, true); c.fillStyle = '#eaf9ff'; c.fillText(st.g.toFixed(1) + ' g', x0, 280);
    efeitosTela(c, w, h, st, t); telaVoo.tex.needsUpdate = true;
>>>>>>> 25afbcea7cad58214ed7f0c7488ae52cbcd96356
  }
  function efeitosTela(c, w, h, st, t) { // interferência quando o calor sobe
    const q = Math.max(st.calor, st.sunHeat * .6); if (q < .35) return;
    for (let i = 0; i < Math.floor(q * 6); i++) { const y = Math.random() * h; c.fillStyle = 'rgba(' + (Math.random() < .5 ? '255,120,60' : '200,230,255') + ',' + (.08 + Math.random() * .12) + ')'; c.fillRect(0, y, w, 1 + Math.random() * 5); }
    if (Math.random() < q * .12) { c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(0, 0, w, h); }
    c.fillStyle = 'rgba(255,90,40,' + (.08 * q * (.5 + .5 * Math.sin(t * 20))) + ')'; c.fillRect(0, 0, w, h);
  }
  function lampada(c, x, y, w, h, txt, cor, on, flash, t) {
    const lig = on && (!flash || Math.sin(t * 10) > -.2);
    rr(c, x, y, w, h, 7); c.fillStyle = lig ? cor : '#070b17'; c.globalAlpha = lig ? .92 : 1; c.fill(); c.globalAlpha = 1; c.lineWidth = 2; c.strokeStyle = lig ? '#ffffff88' : '#26365e'; c.stroke();
<<<<<<< HEAD
    if (lig && nivel === 0) { c.shadowColor = cor; c.shadowBlur = 14; c.fillStyle = cor; rr(c, x + 3, y + 3, w - 6, h - 6, 5); c.fill(); c.shadowBlur = 0; }
    c.font = fnt(h * .46, 800); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = lig ? '#06101c' : '#2c3f68'; c.fillText(txt, x + w / 2, y + h / 2 + 1, w - 6);
  }
  let lampSig = '';
  function desenharLampadas(st, t) {
    const solo = st.perto && st.alt < 140 && st.vs < -10 && !st.pousado;
    const warn = st.calor > .5 || solo || st.sunHeat > .5 || st.timer < 6;
    const E = [['ALERTA', VERM, warn, true], ['CALOR', '#ff8a30', st.calor > .22 || st.sunHeat > .2, st.calor > .6], ['SOLO', '#ffd740', solo, true], ['GELO', '#8fe9ff', gelo > .25 || st.neve > .25, false]];
    const Dr = [['PILOTO', '#51ff9a', st.autoPilot, false], ['PROP', '#5aa8ff', st.boost && !st.hiper, false], ['DOBRA', '#ffb040', st.hiper || st.carga > 0, !st.hiper], ['CHUVA', '#8fe9ff', st.chuva > .1, false]];
    // só redesenha quando alguma lâmpada muda (ou pisca): evita subir textura à toa
    const fase = Math.floor(t * 10) % 2; let sig = '', pisca2 = false;
    for (const it of E.concat(Dr)) { sig += it[2] ? 1 : 0; if (it[2] && it[3]) pisca2 = true; } if (pisca2) sig += fase;
    if (sig === lampSig) return; lampSig = sig;
    for (const [T, items] of [[lampE, E], [lampD, Dr]]) {
      const c = T.ctx, w = 384, h = 80; c.setTransform(T.w / w, 0, 0, T.h / h, 0, 0); c.clearRect(0, 0, w, h); const cw = w / items.length;
=======
    if (lig) { c.shadowColor = cor; c.shadowBlur = 14; c.fillStyle = cor; rr(c, x + 3, y + 3, w - 6, h - 6, 5); c.fill(); c.shadowBlur = 0; }
    c.font = fnt(h * .46, 800); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = lig ? '#06101c' : '#2c3f68'; c.fillText(txt, x + w / 2, y + h / 2 + 1, w - 6);
  }
  function desenharLampadas(st, t) {
    const warn = st.calor > .5 || (st.perto && st.alt < 140 && st.vs < -10 && !st.pousado) || st.sunHeat > .5 || st.timer < 6;
    for (const [T, items] of [[lampE, [['ALERTA', VERM, warn, true], ['CALOR', '#ff8a30', st.calor > .22 || st.sunHeat > .2, st.calor > .6], ['SOLO', '#ffd740', st.perto && st.alt < 140 && st.vs < -10 && !st.pousado, true], ['GELO', '#8fe9ff', gelo > .25 || st.neve > .25, false]]],
      [lampD, [['PILOTO', '#51ff9a', st.autoPilot, false], ['PROP', '#5aa8ff', st.boost && !st.hiper, false], ['DOBRA', '#ffb040', st.hiper || st.carga > 0, !st.hiper], ['CHUVA', '#8fe9ff', st.chuva > .1, false]]]]) {
      const c = T.ctx, w = T.w, h = T.h; c.clearRect(0, 0, w, h); const cw = w / items.length;
>>>>>>> 25afbcea7cad58214ed7f0c7488ae52cbcd96356
      items.forEach((it, i) => lampada(c, i * cw + 4, 6, cw - 8, h - 12, it[0], it[1], it[2], it[3], t)); T.tex.needsUpdate = true;
    }
  }

  // ---------- quadro a quadro ----------
<<<<<<< HEAD
  const ldir = (alvo, pos, qN, o) => { vt.copy(alvo).sub(pos); const d = vt.length(); if (d < 1e-3) return false; vt.multiplyScalar(1 / d).applyQuaternion(qN); o.x = vt.x; o.y = vt.y; o.f = -vt.z; o.d = d; return true; };
=======
  const ldir = (alvo, pos, qN, o) => { vt.copy(alvo).sub(pos); const d = vt.length(); if (d < 1e-3) return false; vt.multiplyScalar(1 / d).applyQuaternion(qN); o.x = vt.x; o.y = vt.y; o.f = -vt.z; return true; };
>>>>>>> 25afbcea7cad58214ed7f0c7488ae52cbcd96356
  const tmpO = { x: 0, y: 0, f: 1 };
  function atualizar(dt, t, st) {
    if (!ativo) return;
    tempo += dt; boot = Math.min(1, boot + dt * 1.6); pisca += dt;
    // balanço da cabeça (inércia), tremor de reentrada e batidas
    const aS = Math.min(1, 6 * dt);
    sx += (-U.clamp(st.ctlYaw, -2, 2) * .012 - sx) * aS; sy += (U.clamp(st.ctlPitch, -2, 2) * .01 - sy) * aS;
    const q = Math.max(st.calor, st.sunHeat * .5), trem = Math.min(.03, q * q * .012 + (st.boost ? .0012 : 0) + (st.hiper ? .003 : U.clamp(st.speed, 0, 220) * 1e-5) + kick);
    kick *= Math.exp(-7 * dt);
    rx = (Math.sin(tempo * 61) + .6 * Math.sin(tempo * 37 + 1)) * trem; ry = (Math.sin(tempo * 53 + 2) + .6 * Math.sin(tempo * 29)) * trem;
    raiz.position.set((sx + rx) * D * TV * asp, (sy + ry) * D * TV, 0); raiz.rotation.z = (st.bank || 0) * -.04 + Math.sin(tempo * 47) * q * .004;
    // comandos animados
    stickX += (U.clamp(st.ctlYaw / 1.2, -1, 1) - stickX) * Math.min(1, 9 * dt); stickY += (U.clamp(st.ctlPitch / 1.0, -1, 1) - stickY) * Math.min(1, 9 * dt);
    pivMan.rotation.z = stickX * .32; pivMan.rotation.x = stickY * .34;
    const thrA = st.hiper ? 1 : st.boost ? .8 : .22 + .3 * U.clamp(st.speed / 180, 0, 1); thr += (thrA - thr) * Math.min(1, 5 * dt);
    pivMan2.rotation.x = .55 - thr * 1.15;
    // Sol: direção na câmera, oclusão por planetas, brilho no vidro
    vt2.copy(Espaco.solPos).sub(st.camPos); const dSol = vt2.length(); vt2.multiplyScalar(1 / dSol);
    let oculto = false;
    for (const b of st.corpos) { vt.copy(b.mesh.position).sub(st.camPos); const tca = vt.dot(vt2); if (tca > 0 && vt.lengthSq() - tca * tca < b.R * b.R * .98) { oculto = true; break; } }
    qInv.copy(st.camQ).conjugate(); sunL.copy(vt2).applyQuaternion(qInv);
    let alvoG = 0;
    if (!oculto && sunL.z < 0) {
      const cosA = -sunL.z, tgv = TV * (st.fov ? Math.tan(st.fov * Math.PI / 360) / TV : 1), px = sunL.x / -sunL.z / (tgv * asp), py = sunL.y / -sunL.z / tgv;
      alvoG = U.suave(.34, .985, cosA) * U.clamp(1.25 - dSol / 1.4e6, .4, 1) * (st.dia > 0 || st.noEspaco ? 1 : .6);
      glareX += (U.clamp(px, -1.6, 1.6) - glareX) * Math.min(1, 12 * dt); glareY += (U.clamp(py, -1.6, 1.6) - glareY) * Math.min(1, 12 * dt);
    }
    glare += (alvoG - glare) * Math.min(1, 6 * dt);
    luzSol.position.copy(sunL).multiplyScalar(5); luzSol.intensity = (oculto ? .08 : .25 + .9 * U.clamp(glare * 1.2 + st.dia * .8, 0, 1));
    luzAmb.intensity = (.28 + .5 * U.clamp(st.dia, 0, 1) + st.raio * 1.2) * boot; luzFogo.intensity = (q * (1.6 + .8 * Math.sin(t * 31))) * 1.4;
    luzFogo.color.setHex(st.sunHeat > st.calor ? 0xffe0a0 : 0xff6a20);
    const tint = U.clamp(.42 + .58 * st.dia + st.raio * .5 + glare * .1, .38, 1);
    frameMat.color.setRGB(tint + q * .35, tint * (1 - q * .12) + q * .1, tint * (1 - q * .45) + q * .02);
    for (const T of [telaNav, telaVoo, lampE, lampD]) T.mat.color.setScalar(boot * boot);
    // radar (alvo e próximo anel no referencial da nave)
    qInvN.copy(st.q).conjugate(); radar.ta = !!(st.alvoPos && ldir(st.alvoPos, st.pos, qInvN, tmpO)); if (radar.ta) { radar.tx = tmpO.x; radar.ty = tmpO.y; radar.tf = tmpO.f; }
<<<<<<< HEAD
    radar.n = 0; const an = st.aneis || []; for (let i = 0; i < an.length && radar.n < 4; i++) { if (!ldir(an[i].p, st.pos, qInvN, tmpO)) continue; const o = radar.r[radar.n++]; o.x = tmpO.x; o.y = tmpO.y; o.f = tmpO.f; o.d = tmpO.d; o.cor = st.anelCSS[an[i].tier] || '#ffd740'; }
    // desempenho: se a cabine deixar o jogo lento, vai ficando mais leve (HUD/vidro com menos quadros, telas mais espaçadas)
    perfDt += (Math.min(dt, .2) - perfDt) * .05; perfT += dt;
    if (perfT > 3) { perfT = 0; if (perfDt > .036 && nivel < 2) { nivel++; gs = nivel > 1 ? .22 : gs; GW = Math.round(W * gs); GH = Math.round(H * gs); cvVidro.width = GW; cvVidro.height = GH; vidroLimpo = false; lampSig = ''; } }
    const cad = [1, 2, 3][nivel], telaCad = [.08, .14, .3][nivel]; frameN++; accV += dt;
    telaT -= dt; if (telaT <= 0) { telaT = telaCad; desenharNav(st, t); desenharVoo(st, t); desenharLampadas(st, t); }
    if (nivel < 2 || frameN % 2 === 0) desenharHud(st, t);
    if (frameN % cad === 0) { desenharVidro(accV, t, st); accV = 0; const vis = vidroLimpo ? 'none' : 'block'; if (cvVidro.style.display !== vis) cvVidro.style.display = vis; }
=======
    radar.aa = !!(st.anelPos && ldir(st.anelPos, st.pos, qInvN, tmpO)); if (radar.aa) { radar.ax = tmpO.x; radar.ay = tmpO.y; radar.af = tmpO.f; }
    // telas a ~12 Hz
    telaT -= dt; if (telaT <= 0) { telaT = .08; desenharNav(st, t); desenharVoo(st, t); desenharLampadas(st, t); }
    desenharHud(st, t); desenharVidro(dt, t, st);
>>>>>>> 25afbcea7cad58214ed7f0c7488ae52cbcd96356
  }
  function desenhar() {
    if (!ativo) return;
    ren.autoClear = false; ren.clearDepth(); ren.render(cena, cam); ren.autoClear = true;
  }
  function ligar(on) {
<<<<<<< HEAD
    on = !!on; if (on === ativo) return; ativo = on; cvHud.style.display = on ? 'block' : 'none'; cvVidro.style.display = 'none';
    if (on) { boot = 0; telaT = 0; vidroLimpo = false; lampSig = ''; perfDt = .016; perfT = 0; redimensionar(); } else { gv.clearRect(0, 0, GW, GH); gh.clearRect(0, 0, cvHud.width, cvHud.height); }
=======
    on = !!on; if (on === ativo) return; ativo = on; cvVidro.style.display = cvHud.style.display = on ? 'block' : 'none';
    if (on) { boot = 0; telaT = 0; vidroLimpo = false; redimensionar(); } else { gv.clearRect(0, 0, GW, GH); gh.clearRect(0, 0, cvHud.width, cvHud.height); }
>>>>>>> 25afbcea7cad58214ed7f0c7488ae52cbcd96356
  }
  return { ligar, atualizar, desenhar, redimensionar, tremer: a => { kick = Math.min(.03, kick + a * .012); }, ativo: () => ativo };
})();
