'use strict';
/* ============================================================
   MÓDULO: Áudio v2 — tudo sintetizado em tempo real (Web Audio), sem arquivos.
   Dois ambientes de escuta:
     · 3ª pessoa: o som "de fora" — vento que muda de direção quando a nave gira, motor, chuva, trovão,
       sopros de manobra (RCS) no vácuo e o som ambiente de cada mundo (emissões de rádio reais, transpostas para o audível).
     · 1ª pessoa: o som "de dentro" — o de fora abafado pelo casco + ventilação, zumbido elétrico, turbina, assobio da
       canopy, estrutura rangendo nas curvas, peças chacoalhando na turbulência, estalos de calor e gelo, alarmes.
       E um RÁDIO de cabine (F liga/desliga, Q/E sintoniza, Z volta ao automático) que capta emissões reais:
       coro do amanhecer e assobios da Terra, aurora (AKR), rajadas de Júpiter, SKR de Saturno, pulsar, linha do hidrogênio…
   Tudo é dirigido por AudioFX.atualizar(dt, estado) uma vez por quadro (sem setTimeout), o que também permite renderizar
   offline para testes. As emissões são RECRIAÇÕES procedurais inspiradas nas gravações reais (missões Voyager, Cassini,
   Juno, Van Allen Probes, Apollo, rádio-astronomia); não são os arquivos originais.
   ============================================================ */
const AudioFX = (() => {
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, rnd = (a, b) => a + Math.random() * (b - a), lerp = (a, b, t) => a + (b - a) * t;
  const sgn = v => v < 0 ? -1 : 1, suave = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  // MÚSICA DOS ANÉIS (ré menor, como a trilha): não há melodia gravada. Cada parte sorteia acordes, dois desenhos de melodia, ritmo e timbre;
  // a frase segue pergunta, variação, segundo desenho e final, então soa composta e não se repete
  const an = { t: -99, n: 0, j: 0, p: null, ult: 74, usou: [] }, GRAU = [0, 2, 3, 5, 7, 8, 10], nota = g => 62 + 12 * Math.floor(g / 7) + GRAU[((g % 7) + 7) % 7];
  const PROG = [[0, 5, 2, 6], [0, 3, 6, 2], [5, 6, 0, 0], [0, 6, 5, 6], [3, 5, 0, 6], [2, 6, 3, 5], [0, 2, 5, 3], [5, 2, 6, 0]];
  const DES = [[0, 2, 4, 7], [7, 4, 2, 4], [4, 5, 4, 2], [0, 4, 2, 7], [2, 3, 4, 2], [0, 0, 4, 2], [7, 4, 9, 7], [0, 1, 2, 4], [4, 2, 0, 4], [7, 8, 7, 4], [2, 4, 7, 9], [4, 7, 4, 2]], FIM = [[4, 2, 1, 0], [2, 4, 1, 0], [7, 4, 2, 0], [1, 2, 4, 7]];
  const RIT = [[1, 1, 1, 1], [1.5, .5, 1.5, .5], [.75, .75, .5, 2], [1, .5, .5, 2], [.5, 1, .5, 2], [1.33, .67, 1.33, .67]], TIMB = 5;
  const sorteio = (l, k) => { let v, x = 0; do v = Math.random() * l | 0; while (an.usou.includes(k + v) && ++x < 12); an.usou.push(k + v); if (an.usou.length > 14) an.usou.shift(); return v; };
  const parte = () => ({ pr: PROG[sorteio(PROG.length, 'p')], a: DES[sorteio(DES.length, 'd')], b: DES[sorteio(DES.length, 'd')], f: FIM[sorteio(FIM.length, 'f')], r: RIT[sorteio(RIT.length, 'r')], v: sorteio(TIMB, 'v'), g: Math.random() * 3 | 0 });
  let ctx = null, pausado = false, mudo = false, geral = 1, pronto = false, fp = false, acc = 0, tAnt = 0;
  const nivelG = () => mudo ? 0 : .85 * geral * geral;
  let mg, comp, revIn, busExt, extLP, extG, busCab, cabG, busFx, busRadio, radioG;
  const B = {}; // buffers de ruído
  const N = {}; // nós das camadas contínuas

  // ---------- utilidades de grafo ----------
  const G = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const bq = (tipo, f, Q = .7) => { const b = ctx.createBiquadFilter(); b.type = tipo; b.frequency.value = Math.min(f, ctx.sampleRate * .49); b.Q.value = Q;
    for (const p of [b.frequency, b.Q, b.gain, b.detune]) try { p.automationRate = 'k-rate'; } catch (_) {} // recalcula o filtro a cada bloco de 128 amostras, não a cada amostra (era o que mais pesava no som)
    return b; };
  const ligar = (...nos) => { for (let i = 0; i < nos.length - 1; i++) nos[i].connect(nos[i + 1]); return nos[nos.length - 1]; };
  const laco = (buf, destino) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(0, Math.random() * buf.duration); if (destino) s.connect(destino); return s; };
  const osc = (tipo, f, destino) => { const o = ctx.createOscillator(); o.type = tipo; o.frequency.value = f; o.start(); if (destino) o.connect(destino); return o; };
  // CAMADAS QUE DORMEM: com volume zero por mais de 1,5 s, a camada é desligada do grafo e o navegador para de processá-la
  // (ruído + filtros); quando o volume volta, ela é religada antes de subir. porta(ganho, saída) registra; alvo() controla.
  const portas = new Map(), ultimo = new Map();
  const porta = (g, saida) => { portas.set(g.gain, { g, saida, on: true, zero: 0 }); return g; };
  function alvo(p, v, t, tc) {
    const P = portas.get(p);
    if (P) { if (v > 1e-4) { P.zero = 0; if (!P.on) { P.on = true; P.g.connect(P.saida); } } else if (P.on) { if (!P.zero) P.zero = t; else if (t - P.zero > Math.max(1.5, tc * 7)) { P.on = false; P.g.disconnect(P.saida); } } }
    const u = ultimo.get(p); if (u !== undefined && Math.abs(v - u) <= Math.abs(u) * .004 + 1e-6) return; // nada mudou: não agenda de novo
    ultimo.set(p, v); p.setTargetAtTime(v, t, tc);
  }
  const pan = v => { const p = ctx.createStereoPanner(); p.pan.value = v; return p; };

  // Ruído estéreo (canais independentes), com emenda cruzada para o laço não "estalar".
  function mkBuf(tipo, seg) {
    const sr = ctx.sampleRate, n = Math.floor(sr * seg), X = Math.floor(sr * .25), tot = n + X, b = ctx.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) {
      const d = new Float32Array(tot); let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
      if (tipo === 'chuva') { // gotas esparsas (baque seco) sobre um chiado fraco
        for (let i = 0; i < tot; i++) d[i] = (Math.random() * 2 - 1) * .05;
        const q = Math.floor(seg * 260);
        for (let k = 0; k < q; k++) { const p = Math.floor(Math.random() * (tot - 900)), a = .25 + Math.random() * Math.random() * .9, len = 80 + Math.floor(Math.random() * 500); for (let i = 0; i < len; i++) d[p + i] += (Math.random() * 2 - 1) * a * Math.exp(-i / (len * .22)); }
      } else if (tipo === 'estalo') { // estalos agudos e esparsos (crepitar)
        const q = Math.floor(seg * 55);
        for (let k = 0; k < q; k++) { const p = Math.floor(Math.random() * (tot - 400)), a = Math.pow(Math.random(), 2.2) * .95 + .05, len = 12 + Math.floor(Math.random() * 90); for (let i = 0; i < len; i++) d[p + i] += (Math.random() * 2 - 1) * a * Math.exp(-i / (len * .3)); }
      } else {
        for (let i = 0; i < tot; i++) {
          const w = Math.random() * 2 - 1;
          if (tipo === 'branco') d[i] = w;
          else if (tipo === 'rosa') { b0 = .99886 * b0 + w * .0555179; b1 = .99332 * b1 + w * .0750759; b2 = .969 * b2 + w * .153852; b3 = .8665 * b3 + w * .3104856; b4 = .55 * b4 + w * .5329522; b5 = -.7616 * b5 - w * .016898; d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * .5362) * .11; b6 = w * .115926; }
          else { last = (last + .02 * w) / 1.02; d[i] = last * 3.5; } // marrom
        }
      }
      let pk = 0; for (let i = 0; i < tot; i++) pk = Math.max(pk, Math.abs(d[i]));
      const k = (tipo === 'chuva' || tipo === 'estalo') ? 1 / Math.max(1, pk) * .95 : .9 / (pk || 1), o = b.getChannelData(c);
      for (let i = 0; i < n; i++) {
        if (i < X) { const w = i / X, a = Math.sin(w * Math.PI / 2), z = Math.cos(w * Math.PI / 2); o[i] = (d[i] * a + d[n + i] * z) * k; } else o[i] = d[i] * k;
      }
    }
    return b;
  }
  function mkIR(seg) { // reverberação: ruído que decai e vai perdendo agudos (ar absorve)
    const sr = ctx.sampleRate, n = Math.floor(sr * seg), b = ctx.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { const t = i / n, a = lerp(.7, .06, Math.pow(t, .5)); y += ((Math.random() * 2 - 1) - y) * a; d[i] = y * Math.pow(1 - t, 2.4) * (i < 600 ? i / 600 : 1); } }
    return b;
  }

  // ---------- primitivas de evento (agendadas no relógio do áudio) ----------
  const viz = [], posta = (q, v, tc) => q.setTargetAtTime(v, ctx.currentTime, tc); let sirV = null, oper = null, visV = null; // vozes das naves vizinhas e a sirene
  function pip(dest, t, f0, f1, dur, vol, tipo = 'sine', att = .008) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = tipo;
    o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + .03);
  }
  function sopro(dest, t, buf, dur, f0, f1, Q, vol, tipo = 'bandpass', att = .01, pn = 0) {
    const s = ctx.createBufferSource(), f = bq(tipo, f0, Q), g = ctx.createGain(); s.buffer = buf;
    f.frequency.setValueAtTime(f0, t); if (f1 && f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    let u = s; s.connect(f); u = f; u.connect(g); u = g;
    if (pn) { const p = pan(pn); u.connect(p); u = p; }
    u.connect(dest); s.start(t, Math.random() * Math.max(0, buf.duration - dur - .3)); s.stop(t + dur + .03);
  }
  const casco = (fn) => { fn(busExt); }; // sons físicos de fora (ganham filtro de casco na cabine)

  // ---------- perfis sonoros por mundo ----------
  // wf: timbre do vento · hiss: chiado · wg: volume do vento · howl: [fmin,fmax] e ganho do uivo · rum: rumor grave · pad: acordes graves · padG
  const PERFIL = {
    terra:    { wf: 1,   hiss: 1,   wg: 1,   howl: null,        howlG: 0,   rum: .35, pad: [55, 82.4, 123.5],   padG: .25, est: 'terra_vlf' },
    lua:      { wf: 1,   hiss: 0,   wg: 0,   howl: null,        howlG: 0,   rum: 0,   pad: [43.7, 65.4],        padG: .35, est: 'lua' },
    mercurio: { wf: 1,   hiss: 0,   wg: 0,   howl: null,        howlG: 0,   rum: 0,   pad: [98, 147, 196],      padG: .3,  est: 'mercurio' },
    venus:    { wf: .5,  hiss: .35, wg: 1.1, howl: [85, 140],   howlG: .30, rum: 2.2, pad: [41.2, 61.8],        padG: .5,  est: 'venus' },
    marte:    { wf: .8,  hiss: 1.15,wg: .85, howl: [330, 540],  howlG: .34, rum: .3,  pad: [73.4, 110],         padG: .3,  est: 'marte' },
    jupiter:  { wf: .42, hiss: .5,  wg: 1.2, howl: [60, 100],   howlG: .30, rum: 3,   pad: [36.7, 54.5, 73.4],  padG: .6,  est: 'jupiter' },
    saturno:  { wf: .6,  hiss: .6,  wg: 1,   howl: [140, 230],  howlG: .16, rum: 1.4, pad: [55, 82.5, 110.3, 165], padG: .6, est: 'saturno' },
    urano:    { wf: 1.5, hiss: 1.3, wg: 1,   howl: [900, 1500], howlG: .30, rum: .5,  pad: [82.4, 123.5],       padG: .35, est: 'urano' },
    netuno:   { wf: 1.7, hiss: 1.5, wg: 1.1, howl: [600, 1300], howlG: .42, rum: 1.5, pad: [61.7, 92.5],        padG: .4,  est: 'netuno' },
    sol:      { wf: .4,  hiss: .6,  wg: 1,   howl: null,        howlG: 0,   rum: 3.5, pad: [65.4, 98, 130.8, 196], padG: .7, est: 'sol' },
    vazio:    { wf: 1,   hiss: 0,   wg: 0,   howl: null,        howlG: 0,   rum: 0,   pad: [41.2, 61.8, 82.4],  padG: .35, est: 'hidrogenio' },
  };
  const POR_NOME = { Terra: 'terra', Lua: 'lua', 'Mercúrio': 'mercurio', 'Vênus': 'venus', Marte: 'marte', 'Júpiter': 'jupiter', Saturno: 'saturno', Urano: 'urano', Netuno: 'netuno', Sol: 'sol' };
  const POR_TIPO = { oceano: 'terra', lua: 'lua', deserto: 'marte', gas: 'jupiter', gelo: 'urano', lava: 'venus' };
  const perfilDe = c => !c ? 'vazio' : (POR_NOME[c.nome] || (c.sol ? 'sol' : POR_TIPO[c.tipo]) || 'vazio');

  // ---------- ESTAÇÕES DE RÁDIO (emissões reais recriadas) ----------
  // Cada gerador recebe o "S" da estação (S.out = saída, S.src/S.osc = fontes que se encerram junto, S.cada = eventos aleatórios).
  const apito = (dest, t, vol, D) => { // "whistler": relâmpago dispersado na magnetosfera → tom que despenca (f = (D/t)²)
    const t0 = .2, fim = D / Math.sqrt(260), o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine';
    o.frequency.setValueAtTime(Math.min(9000, (D / t0) ** 2), t);
    for (let k = 1; k <= 14; k++) { const tt = lerp(t0, fim, k / 14); o.frequency.linearRampToValueAtTime(Math.max(240, (D / tt) ** 2), t + (tt - t0)); }
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .05); g.gain.exponentialRampToValueAtTime(.0001, t + (fim - t0) + .1);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + (fim - t0) + .15);
    sopro(dest, t - .005, B.branco, .03, 4200, 4200, .5, vol * 1.4, 'highpass', .002); // estalo do raio que o originou
  };
  const coro = (dest, t, vol, rapido) => { // "dawn chorus": trilados ascendentes em grupos
    let tt = t; const n = rapido ? 10 + Math.floor(Math.random() * 14) : 5 + Math.floor(Math.random() * 9);
    for (let k = 0; k < n; k++) { const f0 = rnd(rapido ? 1800 : 900, rapido ? 3200 : 1900); pip(dest, tt, f0, f0 * rnd(1.3, 2.1), rapido ? rnd(.06, .16) : rnd(.14, .42), vol * rnd(.4, 1), 'sine', .02); tt += rapido ? rnd(.04, .12) : rnd(.08, .3); }
  };
  const estalos = (dest, t, vol, n) => { for (let k = 0; k < n; k++) sopro(dest, t + k * rnd(.004, .05), B.branco, rnd(.004, .02), rnd(2500, 7000), 0, .6, vol * rnd(.3, 1), 'highpass', .001); };
  function cantar(S, o) { // sons "cantados": tons que sobem e descem devagar (AKR da Terra, SKR de Saturno, Urano)
    const partes = [];
    for (let k = 0; k < o.n; k++) {
      const g = ctx.createGain(); g.gain.value = 0; const f = bq('lowpass', o.lp || 3200, .5), os = S.osc(o.tipo || 'triangle', rnd(o.fmin, o.fmax));
      const vib = S.osc('sine', rnd(3.5, 6.5)), vg = G(o.vib || 6); vib.connect(vg); vg.connect(os.frequency);
      ligar(os, g, f, S.out); partes.push({ os, g });
    }
    const mover = () => { const dur = rnd(o.seg[0], o.seg[1]), t = ctx.currentTime;
      partes.forEach((p, i) => { p.os.frequency.setTargetAtTime(rnd(o.fmin, o.fmax) * (1 + i * (o.harm || 0)), t, dur / 3.2); p.g.gain.setTargetAtTime(Math.random() < (o.vazio || .25) ? 0 : rnd(.18, .55) * (o.vol || 1) / (1 + i * .5), t, dur / 4); }); };
    mover(); S.cada(o.seg[0], o.seg[1], mover);
  }
  const GER = {
    voyager(S) { // Voyager 1: o "zumbido" do plasma interestelar — um tom fino que oscila e desliza
      const o = S.osc('sine', 420), v = S.osc('sine', .18), vg = G(14), g = G(.5); v.connect(vg); vg.connect(o.frequency);
      const o2 = S.osc('sine', 840), g2 = G(.05), r = S.src(B.rosa); const rf = bq('bandpass', 420, 8), rg = G(.25);
      ligar(o, g, S.out); ligar(o2, g2, S.out); ligar(r, rf, rg, S.out);
      S.cada(3, 7, () => { const t = ctx.currentTime, f = rnd(380, 520); o.frequency.setTargetAtTime(f, t, 2.5); o2.frequency.setTargetAtTime(f * 2.003, t, 2.5); rf.frequency.setTargetAtTime(f, t, 2.5); });
    },
    terra_vlf(S) { // Terra, VLF: whistlers, coro do amanhecer, chiado de tempestades e a ressonância Schumann (7,83 Hz) 3 oitavas acima
      const h = [62.6, 109.4, 156.6].map((f, i) => { const o = S.osc('sine', f), g = G(.045 / (1 + i)), lf = S.osc('sine', .08 + i * .05), lg = G(.018 / (1 + i)); lf.connect(lg); lg.connect(g.gain); ligar(o, g, S.out); return o; });
      const r = S.src(B.rosa), lp = bq('lowpass', 2600, .4); ligar(r, lp, G(.07), S.out);
      S.cada(170, 190, () => apito(S.out, ctx.currentTime + .02, rnd(.07, .15), rnd(10, 16)), 60);
      S.cada(80, 160, () => coro(S.out, ctx.currentTime + .05, .05, false), 25);
      S.cada(7, 25, () => estalos(S.out, ctx.currentTime, .05, 1 + Math.floor(Math.random() * 2)));
    },
    terra_akr(S) { cantar(S, { n: 3, fmin: 240, fmax: 1100, seg: [1.4, 3.2], tipo: 'triangle', vib: 7, harm: .5, vol: 1 }); const r = S.src(B.rosa); ligar(r, bq('bandpass', 1400, .5), G(.035), S.out); },
    lua(S) { // Apollo: tons Quindar (2525 Hz abre, 2475 Hz fecha) entre silêncio e estalos
      const r = S.src(B.rosa); ligar(r, bq('highpass', 600), bq('lowpass', 4000), G(.03), S.out);
      S.cada(11, 35, () => estalos(S.out, ctx.currentTime, .06, 1));
      S.cada(90, 170, () => { const t = ctx.currentTime + .05, f = 2525; pip(S.out, t, f, f, .25, .17, 'sine', .004); const m = rnd(1.4, 3.4); sopro(S.out, t + .4, B.rosa, m, 1400, 900, .7, .09, 'bandpass', .3); pip(S.out, t + .3 + m + .3, 2475, 2475, .25, .17, 'sine', .004); }, 40);
    },
    mercurio(S) { // magnetosfera: coro rápido de trilados + zumbido do vento solar
      const r = S.src(B.rosa), f = bq('bandpass', 1800, 1.6), am = S.osc('sine', 38), amg = G(.4), g = G(.5); am.connect(amg); amg.connect(g.gain); ligar(r, f, g, S.out); S.out.gain.value = 0;
      S.cada(6, 22, () => coro(S.out, ctx.currentTime, .05, true), 4); S.cada(2, 5, () => f.frequency.setTargetAtTime(rnd(900, 3200), ctx.currentTime, 1.2));
    },
    venus(S) { // Vênus: raios (cachos de estalos) e whistlers fracos sobre um chiado denso e grave
      const r = S.src(B.marrom); ligar(r, bq('lowpass', 420, .5), G(.35), S.out); const r2 = S.src(B.rosa); ligar(r2, bq('bandpass', 900, .6), G(.03), S.out);
      S.cada(5, 20, () => estalos(S.out, ctx.currentTime, .1, 4 + Math.floor(Math.random() * 12)));
      S.cada(170, 190, () => apito(S.out, ctx.currentTime, .05, rnd(10, 15)), 90);
    },
    marte(S) { // Marte: telemetria UHF — surtos de tons digitais (FSK) e portadora
      const c = S.osc('sine', 1100), cg = G(.002); ligar(c, cg, S.out); const r = S.src(B.rosa); ligar(r, bq('bandpass', 2200, .5), G(.025), S.out);
      S.cada(25, 60, () => { const n = Math.floor(rnd(20, 70)), o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; let t = ctx.currentTime + .02; const t0 = t;
        g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.05, t + .03);
        for (let k = 0; k < n; k++) { o.frequency.setValueAtTime([1200, 1800, 2400, 3000][Math.floor(Math.random() * 4)], t); t += rnd(.018, .04); }
        g.gain.setValueAtTime(.05, t); g.gain.exponentialRampToValueAtTime(.0001, t + .08); o.connect(g); g.connect(S.out); o.start(t0); o.stop(t + .1); });
      S.cada(70, 140, () => pip(S.out, ctx.currentTime, 700, 2600, .35, .04, 'sine', .03));
    },
    jupiter(S) { // Júpiter, decamétrico (20,1 MHz): "ondas quebrando" + estouros S em chuva de pips
      const r = S.src(B.rosa), f = bq('bandpass', 620, .8), g = G(0); ligar(r, f, g, S.out);
      const m = S.src(B.marrom); ligar(m, bq('lowpass', 160), G(.3), S.out);
      const onda = () => { const t = ctx.currentTime, a = rnd(.9, 1.8), d = rnd(1.8, 3.6); g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(rnd(.35, .7), t + a); g.gain.linearRampToValueAtTime(.03, t + a + d); f.frequency.setTargetAtTime(rnd(450, 1100), t, a); };
      onda(); S.cada(3, 6, onda);
      let ativo = 0; S.cada(40, 90, () => { ativo = rnd(1.2, 3.5); });
      S.cada(.045, .12, () => { if (ativo <= 0) return; ativo -= .08; const f0 = rnd(1500, 2600); pip(S.out, ctx.currentTime, f0, f0 * .35, rnd(.03, .07), rnd(.03, .07), 'sine', .003); });
    },
    saturno(S) { cantar(S, { n: 3, fmin: 300, fmax: 1500, seg: [3, 6.5], tipo: 'sine', vib: 3, harm: .25, vol: 1.1, lp: 2400, vazio: .15 }); const r = S.src(B.marrom); ligar(r, bq('lowpass', 200), G(.22), S.out); },
    urano(S) { // Urano (Voyager 2): "chiados" suaves e trilados curtos de plasma
      cantar(S, { n: 2, fmin: 700, fmax: 2200, seg: [.9, 2], tipo: 'sine', vib: 10, harm: .5, vol: .8, vazio: .4 });
      S.cada(2, 5, () => sopro(S.out, ctx.currentTime, B.rosa, rnd(.7, 1.4), 600, rnd(2500, 4200), 1.4, .16, 'bandpass', .35));
    },
    netuno(S) { // Netuno: o feixe gira com o planeta → pulsos lentos "wub" + varredura grave
      const r = S.src(B.rosa), f = bq('bandpass', 900, 1.1), g = G(0), lfo = S.osc('sine', .32), lg = G(.3); lfo.connect(lg); lg.connect(g.gain); g.gain.value = .3; ligar(r, f, g, S.out);
      const o = S.osc('sine', 62), og = G(.18), lo = S.osc('sine', .32), lgg = G(.12); lo.connect(lgg); lgg.connect(og.gain); ligar(o, og, S.out);
      S.cada(2, 5, () => { f.frequency.setTargetAtTime(rnd(500, 1800), ctx.currentTime, 1); o.frequency.setTargetAtTime(rnd(50, 80), ctx.currentTime, 1.4); });
    },
    sol(S) { // Sol: oscilações (modos-p ~3 mHz acelerados) em zumbido grave que "bate" + rajadas tipo III (varredura de cima para baixo)
      [66, 99.2, 132.1, 165.4, 198].forEach((fr, i) => { const o = S.osc('sine', fr), o2 = S.osc('sine', fr + .35 + i * .1), g = G(.16 / (1 + i * .5)); ligar(o, g, S.out); ligar(o2, g, S.out); });
      const r = S.src(B.estalo); ligar(r, bq('highpass', 2000), G(.1), S.out);
      S.cada(2.5, 8, () => sopro(S.out, ctx.currentTime, B.rosa, rnd(.5, 1.1), rnd(3500, 6000), rnd(250, 500), 1.6, .2, 'bandpass', .04));
    },
    pulsar(S) { // PSR B0329+54: pulso a cada 0,7145 s com cauda dispersada
      const per = .7145, r = S.src(B.rosa); ligar(r, bq('lowpass', 900), G(.02), S.out); let prox = ctx.currentTime + .1;
      S.pre = () => { const t = ctx.currentTime; while (prox < t + .25) { sopro(S.out, prox, B.branco, .07, 1900, 260, .8, .16, 'bandpass', .002); pip(S.out, prox, 900, 140, .09, .07, 'sine', .002); prox += per; } };
    },
    hidrogenio(S) { // linha de 21 cm: respiração lenta do gás da galáxia
      const r = S.src(B.rosa), f = bq('bandpass', 700, .5), g = G(.18), lfo = S.osc('sine', .07), lg = G(.1); lfo.connect(lg); lg.connect(g.gain); ligar(r, f, g, S.out);
      const m = S.src(B.marrom); ligar(m, bq('lowpass', 260), G(.12), S.out);
      S.cada(8, 16, () => { f.frequency.setTargetAtTime(rnd(450, 1100), ctx.currentTime, 4); });
    },
  };
  // freq em kHz (mostrada no mostrador), nome, mundo dono do sinal (força depende da distância a ele), nível de normalização
  const ESTACOES = [
    { id: 'voyager',    kHz: 2.6,       nome: 'Voyager 1 · plasma interestelar',        corpo: null,      niv: 0.12 },
    { id: 'terra_vlf',  kHz: 4.0,       nome: 'Terra · assobios e coro do amanhecer',   corpo: 'Terra',   niv: 0.9 },
    { id: 'mercurio',   kHz: 25,        nome: 'Mercúrio · coro da magnetosfera',        corpo: 'Mercúrio',niv: 0.8 },
    { id: 'urano',      kHz: 31,        nome: 'Urano · plasma (Voyager 2)',             corpo: 'Urano',   niv: 0.14 },
    { id: 'venus',      kHz: 128,       nome: 'Vênus · raios e assobios',               corpo: 'Vênus',   niv: 0.8 },
    { id: 'saturno',    kHz: 200,       nome: 'Saturno · rádio quilométrico (SKR)',     corpo: 'Saturno', niv: 0.13 },
    { id: 'terra_akr',  kHz: 300,       nome: 'Terra · aurora (AKR)',                   corpo: 'Terra',   niv: 0.17 },
    { id: 'netuno',     kHz: 800,       nome: 'Netuno · pulsos do feixe',               corpo: 'Netuno',  niv: 0.85 },
    { id: 'jupiter',    kHz: 20100,     nome: 'Júpiter · ondas decamétricas',           corpo: 'Júpiter', niv: 1.1 },
    { id: 'sol',        kHz: 80000,     nome: 'Sol · oscilações e rajadas tipo III',    corpo: 'Sol',     niv: 0.3 },
    { id: 'lua',        kHz: 296800,    nome: 'Lua · eco de Apollo (tons Quindar)',     corpo: 'Lua',     niv: 1.6 },
    { id: 'marte',      kHz: 401600,    nome: 'Marte · retransmissão UHF',              corpo: 'Marte',   niv: 0.42 },
    { id: 'pulsar',     kHz: 408000,    nome: 'Pulsar B0329+54',                        corpo: null,      niv: 1.1 },
    { id: 'hidrogenio', kHz: 1420400,   nome: 'Linha do hidrogênio · 21 cm',            corpo: null,      niv: 1 },
  ];
  const POR_ID = {}; ESTACOES.forEach(e => { e.lf = Math.log(e.kHz); POR_ID[e.id] = e; });
  const LF_MIN = Math.log(1), LF_MAX = Math.log(1.5e6), SIG = .013;
  const fmtF = k => k < 10 ? k.toFixed(2) + ' kHz' : k < 1000 ? k.toFixed(1) + ' kHz' : k < 1e5 ? (k / 1000).toFixed(2) + ' MHz' : k < 1e6 ? (k / 1000).toFixed(1) + ' MHz' : (k / 1e6).toFixed(4) + ' GHz';
  const idDoPerfil = p => PERFIL[p].est;
  const estacaoDoCorpo = c => { const p = perfilDe(c); return p === 'vazio' ? 'hidrogenio' : idDoPerfil(p); };

  function criaEstacao(id, destino) {
    const out = G(0), fontes = [], timers = []; out.connect(destino);
    const S = { out, src: (buf, d) => { const s = laco(buf, d); fontes.push(s); return s; }, osc: (t, f, d) => { const o = osc(t, f, d); fontes.push(o); return o; },
      cada: (a, b, fn, primeiro) => timers.push({ t: primeiro !== undefined ? primeiro : rnd(a, b), a, b, fn }) };
    GER[id](S);
    return { id, out, S, tick(dt) { for (const tm of timers) { tm.t -= dt; if (tm.t <= 0) { tm.fn(); tm.t = rnd(tm.a, tm.b); } } if (S.pre) S.pre(); },
      parar() { const t = ctx.currentTime; out.gain.cancelScheduledValues(t); out.gain.setTargetAtTime(0, t, .08); fontes.forEach(f => { try { f.stop(t + .5); } catch (_) {} }); setTimeout(() => { try { out.disconnect(); } catch (_) {} }, 900); } };
  }

  // ---------- RÁDIO ----------
  const R = { on: true, modo: 'auto', lf: Math.log(4), alvo: null, dir: 0, seg: 0, inst: {}, trava: 0, travaId: null, ultLock: null, sinal: 0, info: 0, volume: 1, tAnt: 0, aoTravar: null, mostrarT: 0 };
  try { const sv = JSON.parse(localStorage.getItem('elytraRadio') || '{}'); if (typeof sv.on === 'boolean') R.on = sv.on; } catch (_) {}
  const salvaRadio = () => { try { localStorage.setItem('elytraRadio', JSON.stringify({ on: R.on })); } catch (_) {} };
  const ordenadas = () => ESTACOES.slice().sort((a, b) => a.lf - b.lf);
  function vizinha(dir) { const o = ordenadas(); let a = null; if (dir > 0) { for (const e of o) if (e.lf > R.lf + SIG * .6) { a = e; break; } return a || o[0]; } for (let i = o.length - 1; i >= 0; i--) if (o[i].lf < R.lf - SIG * .6) { a = o[i]; break; } return a || o[o.length - 1]; }
  function pulsoEstatico(rapido) { if (!ctx || !pronto) return; const t = ctx.currentTime; sopro(busRadio, t, B.rosa, rapido ? .12 : .22, 2600, 1100, .5, .13, 'bandpass', .004); }
  const api = {};

  // ---------- grafo contínuo ----------
  function iniciar() {
    B.branco = mkBuf('branco', 3); B.rosa = mkBuf('rosa', 4); B.marrom = mkBuf('marrom', 4); B.chuva = mkBuf('chuva', 4); B.estalo = mkBuf('estalo', 4);
    mg = G(nivelG()); comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 14; comp.ratio.value = 4; comp.attack.value = .004; comp.release.value = .22; ligar(mg, comp, ctx.destination);
    revIn = G(1); const conv = ctx.createConvolver(); conv.buffer = mkIR(2.4); ligar(revIn, conv, G(.5), mg);
    busExt = G(1); extLP = bq('lowpass', 20000, .6); extG = G(1); ligar(busExt, extLP, extG, mg);
    busCab = G(1); cabG = G(0); ligar(busCab, cabG, mg);
    busFx = G(1); ligar(busFx, mg); busFx.connect(revIn);
    busRadio = G(1);
    // ----- RÁDIO: caixa de som da cabine (voz estreita, leve saturação)
    radioG = G(0); const hp = bq('highpass', 170, .7), pk = bq('peaking', 1300, 1.0), lp = bq('lowpass', 5200, .7), sh = ctx.createWaveShaper(), cv = new Float32Array(257); for (let i = 0; i < 257; i++) { const x = i / 128 - 1; cv[i] = Math.tanh(1.8 * x) / Math.tanh(1.8); } sh.curve = cv; pk.gain.value = 3.5;
    ligar(busRadio, hp, pk, sh, lp, radioG, mg);
    N.estB = bq('bandpass', 1800, .35); N.estG = G(0); ligar(laco(B.rosa), N.estB, N.estG, busRadio);               // estática (leve, "ar" do rádio)
    N.hetO = osc('sine', 900); N.hetG = G(0); ligar(N.hetO, N.hetG, busRadio);                                   // apito de batimento ao sintonizar
    // ----- VENTO (fora)
    const vs = laco(B.rosa), hpV = bq('highpass', 50, .5); vs.connect(hpV);
    N.wB = bq('bandpass', 400, .6); N.wBg = G(0); N.wH = bq('highpass', 2600, .5); N.wH2 = bq('lowpass', 9000, .4); N.wHg = G(0);
    hpV.connect(N.wB); N.wB.connect(N.wBg); hpV.connect(N.wH); N.wH.connect(N.wH2); N.wH2.connect(N.wHg);
    N.gust = G(.8); N.panV = pan(0); N.wBg.connect(N.gust); N.wHg.connect(N.gust); ligar(N.gust, N.panV, busExt);
    for (const f of [.21, .37]) { const l = osc('sine', f), lg = G(0); l.connect(lg); lg.connect(N.gust.gain); (N.lfo = N.lfo || []).push(lg); }
    // ----- GIRO (fora): o vento muda de direção quando a nave vira
    N.whB = bq('bandpass', 500, 1.2); N.whG = G(0); N.panW = pan(0); ligar(laco(B.rosa), N.whB, N.whG, N.panW, busExt);
    // ----- MOTOR (fora; na cabine chega pelo casco)
    N.eLP = bq('lowpass', 300, .6); N.eG1 = G(0); ligar(laco(B.marrom), N.eLP, N.eG1, busExt);
    N.eG2 = G(0); ligar(laco(B.estalo), bq('bandpass', 1800, .7), N.eG2, busExt);
    N.eO1 = osc('sawtooth', 52); N.eO2 = osc('sawtooth', 55.2); N.eG3 = G(0); const eLP2 = bq('lowpass', 240, .7); ligar(N.eO1, eLP2, N.eG3, busExt); N.eO2.connect(eLP2);
    N.eG4 = G(0); ligar(laco(B.rosa), bq('bandpass', 900, .5), N.eG4, busExt);
    // ----- CHUVA / CALOR / URAIVO / PAD
    N.rG = G(0); N.rB = bq('bandpass', 4300, .5); ligar(laco(B.chuva), N.rB, N.rG, busExt);
    N.mB = bq('bandpass', 2600, .45); N.mG = G(0); N.mP = pan(0); ligar(laco(B.rosa), N.mB, N.mG, N.mP, busExt); // grama e folhas no vento
    N.hG = G(0); N.hG2 = G(0); ligar(laco(B.rosa), bq('bandpass', 700, .6), N.hG, busExt); ligar(laco(B.estalo), bq('bandpass', 3200, .5), N.hG2, busExt);
    N.howB = bq('bandpass', 400, 13); N.howG = G(0); ligar(laco(B.rosa), N.howB, N.howG, busExt);
    const hl = osc('sine', .13), hlg = G(120); hl.connect(hlg); hlg.connect(N.howB.frequency); N.howLg = hlg;
    N.pad = [0, 1, 2, 3].map(i => { const o = osc(i % 2 ? 'triangle' : 'sine', 55 * (1 + i * .5)); const g = G(0); const f = bq('lowpass', 700, .4); const l = osc('sine', .05 + i * .037), lg = G(0); l.connect(lg); lg.connect(g.gain); ligar(o, g, f, busExt); return { o, g, lg }; });
    N.padG = G(0); // ganho geral do pad (aplicado nos g via valor base)
    // ----- CARGA DA DOBRA
    N.cO = osc('sawtooth', 80); N.cF = bq('lowpass', 300, .8); N.cG = G(0); N.cS = osc('sine', 50); N.cSg = G(0); ligar(N.cO, N.cF, N.cG, busExt); ligar(N.cS, N.cSg, busExt); N.cGc = G(0); N.cF.connect(N.cGc); N.cGc.connect(busCab);
    // ----- CABINE
    N.humG = G(.012); ligar(laco(B.marrom), bq('lowpass', 170, .5), N.humG, busCab);
    [[50, .5], [100.3, .38], [150.2, .1], [400, .018]].forEach(([f, v]) => { const g = G(v * .014); ligar(osc('sine', f), g, busCab); });
    ligar(laco(B.rosa), bq('bandpass', 650, .45), G(.006), busCab);                                            // ventilação
    N.whiB = bq('bandpass', 420, 8); N.whiG = G(0); ligar(laco(B.rosa), N.whiB, N.whiG, busCab);                  // turbina
    N.canB = bq('bandpass', 1500, 22); N.canG = G(0); ligar(laco(B.rosa), N.canB, N.canG, busCab);               // assobio da canopy
    N.rmG = G(0); ligar(laco(B.marrom), bq('lowpass', 105, .7), N.rmG, busCab);                                 // rumor da estrutura
    N.rcG = G(0); ligar(laco(B.chuva), bq('bandpass', 2600, .6), N.rcG, busCab);                                // chuva na canopy
    porta(cabG, mg); porta(radioG, mg); // cabine e rádio inteiros dormem na 3ª pessoa
    for (const g of [N.eG1, N.eG2, N.eG3, N.eG4, N.rG, N.hG, N.hG2, N.howG, N.cG, N.cSg]) porta(g, busExt);
    porta(N.whG, N.panW); porta(N.mG, N.mP); porta(N.wBg, N.gust); porta(N.wHg, N.gust); porta(N.cGc, busCab); porta(N.rcG, busCab);
    pronto = true;
  }
  function criarCtx() { // celular: 32 mil amostras por segundo (2/3 do trabalho; o que se perde fica acima de 16 kHz) e blocos um pouco maiores
    const AC = window.AudioContext || window.webkitAudioContext;
    if (matchMedia('(pointer:coarse)').matches) try { return new AC({ sampleRate: 32000, latencyHint: 'balanced' }); } catch (_) {}
    return new AC({ latencyHint: 'balanced' });
  }
  function pronta() {
    if (!ctx) {
      try { ctx = window.__criarAudioCtx ? window.__criarAudioCtx() : criarCtx(); iniciar(); } catch (e) { ctx = null; pronto = false; try { console.warn('áudio indisponível', e); } catch (_) {} }
    }
    if (ctx && !pausado && ctx.state === 'suspended' && ctx.resume && !ctx.startRendering) { try { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch (_) {} }
    return ctx;
  }

  // ---------- eventos "físicos" ----------
  function rangido(inten) { // estrutura rangendo: fricção "pega e solta" (stick-slip) com ressonâncias de metal
    if (!pronto) return; const t = ctx.currentTime + .005, dur = rnd(.22, .5) + .5 * inten * Math.random(), pico = (.05 + .09 * clamp(inten, 0, 1.4));
    const o = ctx.createOscillator(), f1 = bq('bandpass', rnd(380, 900), 7), f2 = bq('bandpass', rnd(1100, 2300), 9), g = ctx.createGain(), g2 = G(.45); o.type = 'sawtooth';
    let tt = 0, f = rnd(52, 150); o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0, t);
    while (tt < dur) { const passo = rnd(.012, .042); tt += passo; f = clamp(f * (1 + (Math.random() - .5) * .3 + (Math.random() < .5 ? .07 : -.1)), 38, 440); o.frequency.linearRampToValueAtTime(f, t + tt);
      const env = Math.sin(Math.PI * clamp(tt / dur, 0, 1)); g.gain.linearRampToValueAtTime(pico * env * (Math.random() < .25 ? .15 : rnd(.45, 1)), t + tt); }
    g.gain.linearRampToValueAtTime(0, t + dur + .03);
    o.connect(f1); o.connect(f2); f1.connect(g); f2.connect(g2); g2.connect(g); g.connect(busCab); g.connect(revIn); o.start(t); o.stop(t + dur + .06);
  }
  function chacoalhar(inten) { // peças soltas batendo: salvas curtas de estalos de plástico/metal
    if (!pronto) return; const t = ctx.currentTime + .004, n = 2 + Math.floor(Math.random() * 3 + inten * 3);
    for (let k = 0; k < n; k++) { const tk = t + k * rnd(.025, .075); sopro(busCab, tk, B.branco, rnd(.02, .05), rnd(1100, 3400), 0, 2.4, .05 + .06 * clamp(inten, 0, 1.2), 'bandpass', .002); if (Math.random() < .45) pip(busCab, tk, rnd(160, 260), rnd(70, 110), .07, .05 * clamp(inten, 0, 1), 'sine', .002); }
  }
  function pancada(a = .5) { // solavanco (turbulência, bolsão de ar, batida)
    if (!pronto) return; const t = ctx.currentTime + .003, v = clamp(a, 0, 1.4);
    pip(busCab, t, 110, 38, .3, .2 * v, 'sine', .004); sopro(busExt, t, B.marrom, .35, 380, 90, .5, .28 * v, 'lowpass', .006);
    if (fp) { chacoalhar(v); if (Math.random() < .7) setTimeout(() => rangido(v), rnd(40, 160)); } else sopro(busExt, t, B.rosa, .3, 900, 300, .8, .08 * v, 'bandpass', .02);
  }
  function tink(q) { // metal se dilatando: tique seco com toque de ressonância
    if (!pronto) return; const t = ctx.currentTime + .002, f = rnd(1300, 3200);
    pip(busCab, t, f, f * .96, rnd(.05, .15), .03 + .05 * q, 'sine', .001); sopro(busCab, t, B.branco, .012, 4500, 0, .6, .04 + .05 * q, 'highpass', .001);
  }
  function gelo(q) { // cristais de gelo e geada nas bordas: estalinhos agudos e secos
    if (!pronto) return; const t = ctx.currentTime + .002, n = 1 + Math.floor(Math.random() * 3);
    for (let k = 0; k < n; k++) sopro(busCab, t + k * rnd(.01, .06), B.branco, rnd(.006, .02), rnd(5200, 9000), 0, .7, .035 + .04 * q, 'highpass', .001, rnd(-.6, .6));
  }
  function rcs(lado, v) { // sopro de manobra no vácuo: o gás sibila e o casco "bate"
    if (!pronto) return; const t = ctx.currentTime + .002, dur = rnd(.12, .3) * (.6 + v * .6), vol = .08 + .14 * clamp(v, 0, 1);
    sopro(busExt, t, B.branco, dur, rnd(3400, 4800), rnd(2000, 2800), 1.1, vol, 'bandpass', .004, clamp(lado * .7, -.85, .85)); pip(busCab, t, 82, 60, .12, .07 * v, 'sine', .003); pip(busExt, t, 120, 60, .1, .05 * v, 'sine', .003);
  }
  function bip(f, dur, vol, dest, quando = 0, tipo = 'sine') { if (!pronto) return; const t = ctx.currentTime + quando; pip(dest || busCab, t, f, f, dur, vol, tipo, .004); }
  function alarme(tipo) {
    if (!pronto) return;
    if (tipo === 'rad') { bip(1100, .1, .04, busCab, 0, 'square'); bip(780, .1, .04, busCab, .14, 'square'); } else if (tipo === 'solo') { bip(620, .2, .035, busCab, 0, 'sine'); } else { bip(900, .12, .03, busCab, 0, 'sine'); }
  }
  // d: distância do raio · p: lado (-1..1) · toca: foi ao chão. Perto rasga e estoura; longe só rola, grave e comprido, indo de um lado para o outro
  function trovao(d = 800, p = 0, toca = true) {
    if (!pronto && !pronta()) return; const t = ctx.currentTime + .01, k = clamp(1 - d / 1700, 0, 1), lado = clamp(p * .8, -.8, .8);
    if (toca && k > .45) { const n = 3 + Math.floor(k * 5); for (let i = 0; i < n; i++) sopro(busExt, t + i * rnd(.02, .055), B.branco, rnd(.03, .08), rnd(1800, 4200), 500, .7, (.2 + .4 * k) * rnd(.5, 1), 'highpass', .001, lado); } // o ar rasgando
    sopro(busExt, t + .06 + (1 - k) * .3, B.marrom, 1.6 + 1.6 * (1 - k), 160 + 460 * k, 60, .4, .4 + .6 * k, 'lowpass', .03 + .5 * (1 - k), lado * .7);
    let q = .5, v = .55 + .15 * k, l = lado; const n = 3 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) { q += rnd(.45, 1.5); v *= rnd(.6, .92); l = clamp(l + rnd(-.7, .7), -.9, .9); sopro(busExt, t + q, B.marrom, rnd(1.4, 3), rnd(130, 210) + 190 * k, 50, .4, v, 'lowpass', rnd(.15, .6), l); } // o eco volta de vários lugares
    if (k > .5) { pip(busExt, t + .05, 74, 27, 1.1, .3 * k, 'sine', .01); if (fp) pip(busCab, t + .02, 90, 32, .7, .2 * k, 'sine', .01); }
  }

  // ---------- ATUALIZAÇÃO POR QUADRO ----------
  const CALMO = { mato: 0, vento: 0, lado: 0, f: 4300, k: 1 }; let tempo = CALMO; // temporal.js
  let rateS = 0, rateP = 0, creakT = 0, rattleT = 0, tinkT = 0, geloT = 0, alarmeT = 0, geigerT = 0, respT = 0, pingT = 6, blipT = 14, rcsCool = 0, onsetCool = 0, wasB = 0, cargaV = -1, ambInst = null, ambId = null, perfAtual = '', trovT = 0;
  function atualizar(dt, s) {
    if (!ctx || !pronto) return;
    acc += dt; if (acc < .028) return; const d = acc; acc = 0;
    const t = ctx.currentTime, set = (p, v, tc = .12) => alvo(p, v, t, tc);
    fp = !!s.fp;
    const rho = clamp(s.rho || 0, 0, 2), rhoE = Math.min(1, rho * 1.4), sp = clamp((s.speed || 0) / 180, 0, 1.35), hiper = !!s.hiper, Bo = s.boost ? 1 : 0, turb = s.turb || 0, calor = s.calor || 0, sunH = s.sunHeat || 0;
    const pn = perfilDe(s.corpo), pf = PERFIL[(s.altR !== undefined && s.altR > 14) ? 'vazio' : pn], near = 1 / (1 + (s.altR === undefined ? 0 : s.altR) / 2.5);
    // --- mistura 1ª / 3ª pessoa
    set(cabG.gain, fp ? 1 : 0, .15); set(extG.gain, (fp ? .62 * (1 - .6 * Nuances.ouvido) : 1) * (.3 + .7 * rhoE) * (1 - .72 * Altura.silencio), .15); // vácuo: o som de fora quase some (só sobra o que vibra pela estrutura)
    set(extLP.frequency, s.agua ? 460 : fp ? 520 + 1500 * rhoE * clamp(sp * 1.2, 0, 1) : Gestos.neve > .05 ? 20000 - 16500 * Math.sqrt(Gestos.neve) : Math.min(20000, ctx.sampleRate * .49), .15); // a neve abafa tudo; na cabine o som de fora chega abafado
    // --- vento
    const wL = hiper || s.agua ? 0 : rhoE * Math.pow(sp, 1.3), wg = pf.wg === 0 ? 0 : (pf.wg || 1) * (pn === 'vazio' ? 0 : 1);
    const tp = s.agua || hiper ? CALMO : tempo; set(N.wB.frequency, (170 + sp * 640 + tp.vento * 520) * (pf.wf || 1), .15); set(N.wBg.gain, Math.max(.85 * wL * Math.max(wg, 0), tp.vento), .18); set(N.mG.gain, tp.mato, .16); set(N.mB.frequency, 1900 + tp.mato * 9000, .2); set(N.mP.pan, tp.lado, .4); set(N.rB.frequency, tp.f, .5); set(N.wHg.gain, .3 * Math.pow(wL, 1.7) * (pf.hiss || 0), .12);
    const gd = clamp(.1 + turb * .36 + (s.vento || 0) * .3, 0, .46); set(N.gust.gain, 1 - gd, .3); N.lfo.forEach((lg, i) => set(lg.gain, gd * (i ? .45 : .6), .3));
    set(N.panV.pan, clamp((s.ventoLado || 0) * .7, -.9, .9), .2);
    // --- giro: o fluxo de ar muda de lado / sopros de manobra no vácuo
    const cy = s.ctlYaw || 0, cp = s.ctlPitch || 0, rate = Math.hypot(cy, cp * .8); rateS += (rate - rateS) * (1 - Math.exp(-7 * d)); const dR = (rateS - rateP) / d; rateP = rateS;
    const wh = clamp(rateS / 2.2, 0, 1) * clamp(.15 + rhoE, 0, 1) * clamp(.35 + sp, 0, 1.2) * (hiper ? .4 : 1);
    set(N.whG.gain, .3 * wh, .07); set(N.whB.frequency, (300 + rateS * 330 + sp * 280 + clamp(dR, -8, 8) * 45) * (pf.wf > 1 ? 1.2 : 1), .08); set(N.panW.pan, clamp(cy * .4, -.85, .85), .1);
    rcsCool -= d; if (rhoE < .15 && !hiper && rcsCool <= 0 && Math.abs(dR) > 2.2) { rcs(sgn(cy), clamp(Math.abs(dR) / 7, .2, 1)); rcsCool = rnd(.07, .2); }
    // --- motor e carga
    const Bs = hiper ? .12 : Bo, ab = .3 + .7 * rhoE; // no vácuo o motor não tem ar para soar: chega abafado, pela estrutura (grave, sem o rugido)
    set(N.eLP.frequency, (190 + Bs * 520 + sp * 220) * (.45 + .55 * rhoE), .25); set(N.eG1.gain, .22 * Bs * (hiper ? .6 : 1) * (.6 + .4 * rhoE), .2); set(N.eG2.gain, .07 * Bs * ab, .2); set(N.eG3.gain, .06 * Bs * ab, .25);
    set(N.eO1.frequency, 50 + sp * 22, .2); set(N.eO2.frequency, 53 + sp * 22.5, .2); set(N.eG4.gain, .08 * Bs * (.35 + .65 * rhoE), .12);
    if (s.agua) { set(N.eG2.gain, .02 * Bs, .3); set(N.eG3.gain, .02 * Bs, .3); set(N.eO1.frequency, 92 + sp * 70 + Bs * 34, .3); set(N.eO2.frequency, 138.6 + sp * 104 + Bs * 50, .3); set(N.eG4.gain, .05 + .05 * Bs, .3); } // debaixo d'água: turbina zumbindo no lugar do rugido
    if (Bo && !wasB && fp) { chacoalhar(.5); pip(busCab, t, 70, 40, .35, .1, 'sine', .02); } wasB = Bo;
    if (cargaV >= 0) { set(N.cG.gain, .1, .05); set(N.cGc.gain, .5, .05); set(N.cO.frequency, 80 + cargaV * 640, .05); set(N.cF.frequency, 300 + cargaV * 3200, .05); set(N.cSg.gain, .05 + .08 * cargaV, .08); set(N.cS.frequency, 42 + cargaV * 90, .08); }
    else if (hiper) { const zz = .5 + .5 * Math.sin(t * 1.7); set(N.cG.gain, .035, .4); set(N.cGc.gain, .25, .4); set(N.cO.frequency, 55 + zz * 4, .3); set(N.cF.frequency, 380, .4); set(N.cSg.gain, .11, .4); set(N.cS.frequency, 33, .4); } // dobra: zumbido grave e estável da bolha
    else { set(N.cG.gain, 0, .08); set(N.cGc.gain, 0, .08); set(N.cSg.gain, 0, .1); }
    // --- cabine: turbina, canopy, rumor, chuva
    set(N.whiG.gain, (.008 + .03 * Bs) * (hiper ? 1.4 : 1) * (.5 + .5 * sp), .2); set(N.whiB.frequency, 330 + sp * 650 + Bs * 140, .2);
    set(N.canG.gain, .028 * Math.pow(wL, 1.4), .15); set(N.canB.frequency, 1100 + sp * 1800, .15);
    set(N.rmG.gain, .2 * (turb * 1.0 + .55 * Bs + sp * rhoE * .25 + (hiper ? .22 : 0) + calor * .4), .15);
    const chuva = s.chuva || 0; set(N.rG.gain, .24 * chuva * rhoE * tp.k, .3); set(N.rcG.gain, .2 * chuva * rhoE, .3);
    // --- calor (reentrada, Sol) e "uivo" do mundo, pad, chuva
    const q = Math.max(calor, sunH * .9), qf = Math.max(q, s.fogo || 0); set(N.hG.gain, .26 * qf, .15); set(N.hG2.gain, .22 * qf * qf, .12);
    if (pf.howl) { set(N.howG.gain, pf.howlG * wL * (.6 + turb), .25); set(N.howB.frequency, (pf.howl[0] + pf.howl[1]) / 2, 1.5); set(N.howLg.gain, (pf.howl[1] - pf.howl[0]) / 2, 1.5); } else set(N.howG.gain, 0, .3);
    if (perfAtual !== (pn + (pf === PERFIL.vazio ? 'v' : ''))) { perfAtual = pn + (pf === PERFIL.vazio ? 'v' : ''); N.pad.forEach((p, i) => { const f = pf.pad[i % pf.pad.length] * (i >= pf.pad.length ? 2 : 1); p.o.frequency.setTargetAtTime(f, t, 1.8); }); }
    const vac = 1 - rhoE, padBase = fp ? (rhoE > .1 ? .05 * rhoE * (pf.padG || 0) : 0) : (pf.padG || .3) * (.04 + .035 * vac) * (.35 + .65 * near);
    N.pad.forEach((p, i) => { const pb = padBase / (1 + i * .35); set(p.g.gain, pb * .75, 1.2); set(p.lg.gain, pb * .25, 1.2); });
    // --- estresse estrutural: rangidos, chacoalhos, estalos térmicos
    const estr = clamp(Math.abs(cy) * .42 + Math.abs(cp) * .5 + ((s.g || 1) - 1) * .35 + turb * .75 + calor * .5 + (Bo && !hiper ? .1 : 0), 0, 1.6);
    creakT -= d; rattleT -= d; tinkT -= d; geloT -= d; alarmeT -= d; geigerT -= d; respT -= d; onsetCool -= d; pingT -= d; blipT -= d;
    if (fp) {
      if (estr > .28 && creakT <= 0) { rangido(estr); creakT = rnd(.45, 1.5) / (.4 + estr); }
      if (dR > 3.4 && onsetCool <= 0 && rateS > .35) { rangido(clamp(.6 + rateS * .3, 0, 1.4)); onsetCool = .7; }                     // início da curva: a estrutura "pega"
      else if (dR < -3.4 && onsetCool <= 0 && rateP > .2) { pip(busCab, t, 130, 70, .1, .06, 'sine', .003); sopro(busCab, t, B.branco, .03, 1600, 900, 2, .05, 'bandpass', .002); onsetCool = .5; } // fim: "clunk" leve
      if (turb > .14 && rattleT <= 0) { chacoalhar(turb * .6); rattleT = rnd(.8, 3.5) / (.3 + turb * 2.2); }
      if (q > .12 && tinkT <= 0) { tink(q * .6); tinkT = rnd(.3, 1.6) / (.3 + q * 3); }
      const fr = s.frio || 0; if (fr > .1 && geloT <= 0) { gelo(fr * .6); geloT = rnd(.8, 4) / (.3 + fr * 3); }
      if (rhoE < .05 && q < .1 && pingT <= 0) { tink(.12); pingT = rnd(70, 190); }                                   // contração térmica no vácuo (raro)
      if (blipT <= 0) { const f = rnd(1500, 2400); bip(f, .03, .004, busCab, 0, 'sine'); blipT = rnd(300, 900); } // avionics
      if ((s.alNivel || 0) > 0 && respT <= 0) { const tr = ctx.currentTime + .01, a = s.alNivel > 1 ? 1 : .6; sopro(busCab, tr, B.branco, .55, 700, 420, .9, .012 * a, 'bandpass', .22); respT = s.alNivel > 1 ? rnd(1.4, 1.9) : rnd(2.8, 3.8); } // respiração do piloto sob tensão
      if ((s.alRad || 0) > .1 && geigerT <= 0) { bip(rnd(2500, 4200), .012, .008 + .02 * s.alRad, busCab, 0, 'square'); geigerT = rnd(.03, .5) * (1.15 - s.alRad); } // contador Geiger: estala mais rápido com mais radiação
      if (s.alNivel === 2 && (s.alRad || 0) > .5 && alarmeT <= 0) { alarme('rad'); alarmeT = .9; }
      else if ((s.solo || q > .55) && alarmeT <= 0) { alarme(s.solo ? 'solo' : 'calor'); alarmeT = s.solo ? 1.8 : 2.4; }
    }
    // --- trovão eventual perto de tempestades (Júpiter/Vênus)
    trovT -= d; if ((pn === 'jupiter' || pn === 'venus') && rhoE > .3 && trovT <= 0) { trovao(); trovT = rnd(9, 24); } else if (trovT <= 0) trovT = 6;
    // --- ambiente do mundo na 3ª pessoa (emissão real transposta) e rádio na cabine
    atualizaAmbiente(d, s, pn, near, fp);
    atualizaRadio(d, s, fp);
  }

  function atualizaAmbiente(d, s, pn, near, fp3) {
    const querId = (fp3 || window.__semAmb) ? null : ((s.altR !== undefined && s.altR > 14) ? 'hidrogenio' : estacaoDoCorpo(s.corpo));
    if (querId !== ambId) { if (ambInst) ambInst.parar(); ambInst = querId ? criaEstacao(querId, busExt) : null; ambId = querId; }
    if (ambInst) { ambInst.tick(d); const alvo = (.55 + .45 * near) * .45 * (ESTACOES.find(e => e.id === ambId) || { niv: 1 }).niv; ambInst.out.gain.setTargetAtTime(alvo, ctx.currentTime, .6); }
  }

  function atualizaRadio(d, s, fp3) {
    const t = ctx.currentTime, tocando = R.on && fp3;
    alvo(radioG.gain, tocando ? .85 * R.volume : 0, t, .08);
    // --- movimento do dial
    const desejado = (s.altR !== undefined && s.altR > 14) ? POR_ID.hidrogenio : POR_ID[estacaoDoCorpo(s.corpo)];
    if (R.modo === 'auto' && desejado && Math.abs(R.lf - desejado.lf) > .002 && R.dir === 0 && R.alvo === null) R.alvo = desejado.lf;
    let mov = 0;
    if (R.dir !== 0) { // sintonia manual contínua com ímã nas estações
      let v = 1.1 * R.dir, near = 9; for (const e of ESTACOES) near = Math.min(near, Math.abs(R.lf - e.lf));
      const mag = near < SIG * 2.2 ? .25 + .75 * near / (SIG * 2.2) : 1; mov = v * mag * d; R.lf = clamp(R.lf + mov, LF_MIN, LF_MAX); R.seg += d;
    } else if (R.alvo !== null) {
      const dif = R.alvo - R.lf, passo = Math.min(Math.abs(dif), (.9 + Math.abs(dif) * 2.2) * d); mov = Math.sign(dif) * passo; R.lf += mov; if (Math.abs(R.alvo - R.lf) < .0015) { R.lf = R.alvo; R.alvo = null; }
    }
    const vel = Math.abs(mov) / Math.max(d, .001);
    // --- estações audíveis
    let lock = 0, lockE = null, nearAbs = 9, nearE = null;
    for (const e of ESTACOES) {
      const dl = R.lf - e.lf, a = Math.abs(dl); if (a < nearAbs) { nearAbs = a; nearE = e; }
      const g = Math.exp(-(dl / SIG) * (dl / SIG)); if (g > lock) { lock = g; lockE = e; }
      const ativa = R.inst[e.id];
      if (tocando && a < SIG * 5) {
        if (!ativa) R.inst[e.id] = criaEstacao(e.id, busRadio);
        const inst = R.inst[e.id], dist = e.corpo && s.altRDe ? s.altRDe(e.corpo) : null, forca = dist === null || dist === undefined ? .85 : .5 + .5 / (1 + dist / 2.5);
        inst.tick(d); inst.out.gain.setTargetAtTime(g * forca * e.niv * (1 + (s.fadeR || 0)), t, .04);
      } else if (ativa && (!tocando || a > SIG * 7)) { ativa.parar(); delete R.inst[e.id]; }
    }
    R.trava += (lock - R.trava) * (1 - Math.exp(-8 * d)); R.travaId = lock > .5 ? lockE.id : null; R.sinal = lock;
    if (R.travaId !== R.ultLock) { if (R.travaId && R.aoTravar) { try { R.aoTravar(lockE, fmtF(lockE.kHz)); } catch (_) {} } R.ultLock = R.travaId; R.mostrarT = 4; }
    R.mostrarT = Math.max(0, R.mostrarT - d);
    // --- estática, apito de batimento e "peneira" ao girar o dial
    const forcaTr = lock * (lockE && lockE.corpo && s.altRDe ? (.5 + .5 / (1 + (s.altRDe(lockE.corpo) || 0) / 2.5)) : .85);
    const est = tocando ? (.018 + .03 * (1 - forcaTr) + .05 * clamp(vel / 3, 0, 1)) : 0;
    N.estG.gain.setTargetAtTime(est, t, .06); N.estB.frequency.setTargetAtTime(900 + (R.lf / LF_MAX) * 2600 + clamp(vel, 0, 4) * 500, t, .06);
    const het = tocando && nearAbs < SIG * 4 && nearAbs > SIG * .35 && (vel > .05 || R.dir !== 0);
    N.hetG.gain.setTargetAtTime(het ? .003 * (1 - nearAbs / (SIG * 4)) : 0, t, .04); N.hetO.frequency.setTargetAtTime(120 + Math.min(nearAbs / SIG, 4) * 780, t, .03);
    if (tocando && Math.random() < d * .1) estalos(busRadio, t, .02, 1);                           // estalinhos de atmosfera, bem leves
  }

  // ---------- API ----------
  Object.assign(api, {
    destravar() { pronta(); },
    pausar(v) { pausado = !!v; if (!ctx || ctx.startRendering) return; try { const p = v ? ctx.suspend() : ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch (_) {} }, // aba em segundo plano: silêncio total
    mutar(v) { mudo = !!v; if (mg) mg.gain.setTargetAtTime(nivelG(), ctx.currentTime, .03); },
    volume(g, r) { geral = g; R.volume = r / .8; if (mg) mg.gain.setTargetAtTime(nivelG(), ctx.currentTime, .05); }, // 0 a 1
    get mudo() { return mudo; },
    atualizar, pancada,
    carga(f) { cargaV = f; },                              // f<0 desligado; 0..1 sobe até a dobra (aplicado em atualizar)
    // compatibilidade com chamadas antigas (o jogo agora usa atualizar)
    motor() {}, vento() {},
    // eventos de jogo
    // ANÉIS EM MÚSICA: cada anel toca o próximo pedaço da frase. Anéis espaçados tocam mais notas; rápidos, uma ou duas: quem voa embalado ouve a música correr.
    // Sem errar, a banda entra: grave (4), acorde (8), batida (12), segunda voz (18) e brilho (28). 6 s sem anel: recomeça com outra
    anel(n = 1) { if (!pronta()) return; const t = ctx.currentTime, HZ = m => 440 * Math.pow(2, (m - 69) / 12); if (!n) { pip(busFx, t, 1175, 1177, .5, .12, 'sine', .003); return; }
      const d = t - an.t; an.t = t; if (d > 6 || !an.p) { an.n = an.j = 0; an.p = null; } an.n++;
      const N = d > 6 || an.n < 2 ? 3 : d > 1.05 ? 4 : d > .6 ? 3 : d > .3 ? 2 : 1, st = Math.min(.165, d / (N + .7)), forte = Math.min(1, .75 + an.n * .02); let x = t;
      for (let k = 0; k < N; k++) { const i = an.j++; if (!(i % 32)) an.p = parte(); // parte nova a cada oito compassos curtos
        const P = an.p, c = i & 3, f4 = (i >> 2) & 3, r0 = P.pr[f4], r = r0 > 3 ? r0 - 7 : r0, volta2 = i % 32 > 15, des = f4 === 3 && volta2 ? P.f : f4 === 2 ? P.b : P.a;
        let g = des[c]; if (f4 === 1 && c === 3) g += volta2 ? 2 : -2; if (volta2 && f4 === 0) g = P.a[3 - c]; // variação e o desenho ao contrário
        let m = nota(r + g); while (m - an.ult > 9) m -= 12; while (an.ult - m > 9) m += 12; if (m > 89) m -= 12; if (m < 67) m += 12; an.ult = m;
        const f = HZ(m), v = (c ? .15 : .2) * forte, z = P.v;
        if (z === 0) { pip(busFx, x, f, f, .75, v, 'sine', .003); pip(busFx, x, f * 2.76, f * 2.76, .22, v * .16, 'sine', .002); pip(busFx, x, f * 2, f * 2, .3, v * .3, 'triangle', .003); } // sino
        else if (z === 1) { pip(busFx, x, f, f, .32, v * 1.1, 'sine', .002); pip(busFx, x, f * 4, f * 4, .07, v * .4, 'sine', .001); } // marimba
        else if (z === 2) { pip(busFx, x, f, f, .42, v * .8, 'triangle', .002); pip(busFx, x, f * 1.004, f * 1.004, .3, v * .14, 'sawtooth', .002); } // corda pinçada
        else if (z === 3) { pip(busFx, x, f, f, 1.1, v * .8, 'sine', .012); pip(busFx, x, f * 3, f * 3, .5, v * .12, 'sine', .01); pip(busFx, x, f * 1.006, f * 1.006, 1, v * .35, 'sine', .02); } // vidro
        else { pip(busFx, x, f, f, .5, v * .7, 'triangle', .015); pip(busFx, x, f / 2, f / 2, .3, v * .4, 'sine', .004); } // sopro
        pip(busFx, x + st * 1.5, f, f, .4, v * .18, 'sine', .01); // eco no tempo da frase
        const raiz = nota(r), ac = [raiz, nota(r + 2), nota(r + 4)];
        if (an.n >= 4 && (c === 0 || P.g === 1 && c === 2 || P.g === 2 && c === 3)) { const b = HZ((raiz > 65 ? raiz - 24 : raiz - 12) + (c === 2 ? 12 : 0)); pip(busFx, x, b, b, c ? .3 : .8, c ? .13 : .2, 'triangle', .006); if (!c) pip(busFx, x, b / 2, b / 2, .6, .16, 'sine', .006); }
        if (an.n >= 8 && c === 0) for (const q of ac) pip(busFx, x, HZ(q), HZ(q), 1.1, .042, 'triangle', .02);
        if (an.n >= 12) { if (c === 0) pip(busFx, x, 120, 46, .16, .2, 'sine', .002); else sopro(busFx, x, B.branco, .04, 7500, 6000, .8, c === 2 ? .05 : .025, 'highpass', .001); }
        if (an.n >= 18) { let q = nota(r + g + (c & 1 ? 2 : -2)); while (q >= m) q -= 12; pip(busFx, x, HZ(q), HZ(q), .4, .06, z === 3 ? 'sine' : 'triangle', .006); }
        if (an.n >= 28 && c !== 1) pip(busFx, x + st / 2, f * 2, f * 2, .2, .03, 'sine', .002);
        x += st * P.r[c]; } },
    boost() { if (!pronta()) return; const t = ctx.currentTime; [392, 523, 659, 784].forEach((f, i) => pip(busFx, t + i * .07, f, f, .16, .09, 'triangle', .005)); pip(busFx, t + .3, 784, 1568, .3, .06, 'triangle', .01); sopro(busFx, t, B.rosa, .5, 600, 3000, 1, .05, 'bandpass', .05); },
    nivel() { if (!pronta()) return; const t = ctx.currentTime; [523, 659, 784, 1046].forEach((f, i) => { pip(busFx, t + i * .09, f, f, .5, .12, 'sine', .004); pip(busFx, t + i * .09, f * 2.76, f * 2.76, .25, .035, 'sine', .004); }); },
    warpIn() { if (!pronta()) return; const t = ctx.currentTime; sopro(busExt, t, B.rosa, 1, 300, 5200, 1.2, .35, 'bandpass', .5); pip(busExt, t, 60, 220, .9, .22, 'sawtooth', .3); pip(busExt, t + .75, 70, 28, 1.2, .5, 'sine', .01); sopro(busExt, t + .75, B.marrom, 1, 600, 80, .5, .5, 'lowpass', .01); pip(busCab, t + .75, 60, 26, 1.3, .3, 'sine', .01); },
    // emissor da bolha encaixando no casco: "clunk" metálico curto (cab: ouvido de dentro da nave)
    encaixe(v = 1, cab) { if (!pronta()) return; const t = ctx.currentTime, bus = cab && fp ? busCab : busExt; pip(bus, t, 190, 85, .09, .1 * v, 'square', .002); pip(bus, t, 1300, 900, .04, .035 * v, 'sine', .001); sopro(bus, t, B.branco, .05, 2600, 1800, 3, .04 * v, 'bandpass', .002); },
    // outra nave entrando/saindo da dobra ao longe: estrondo grave (o som chega depois da luz)
    dobraLonge(dist, chegada) { if (!pronta()) return; const t = ctx.currentTime, v = clamp(1 - dist / 7000, .06, 1); pip(busExt, t, chegada ? 90 : 70, 28, 1.3, .3 * v, 'sine', .01); sopro(busExt, t, B.marrom, 1.1, 600, 70, .6, .4 * v, 'lowpass', .01); sopro(busExt, t, B.rosa, .8, chegada ? 4000 : 700, chegada ? 300 : 3500, 1.4, .12 * v, 'bandpass', .03); },
    // nave em dobra passando perto: zumbido rápido que sobe e desce (efeito "carro passando")
    passagem(k) { if (!pronta()) return; const t = ctx.currentTime, v = clamp(k, .05, 1); sopro(busExt, t, B.rosa, .35, 500, 2600, 1.6, .18 * v, 'bandpass', .25); sopro(busExt, t + .3, B.rosa, .5, 2600, 300, 1.6, .18 * v, 'bandpass', .01); pip(busExt, t + .25, 120, 45, .5, .12 * v, 'sawtooth', .02); },
    warpOut() { if (!pronta()) return; const t = ctx.currentTime; sopro(busExt, t, B.rosa, 1.1, 5200, 260, 1.2, .3, 'bandpass', .02); pip(busExt, t, 220, 55, 1, .2, 'sawtooth', .02); pip(busExt, t + .05, 50, 26, 1.1, .35, 'sine', .01); pip(busCab, t + .05, 50, 24, 1.2, .26, 'sine', .01); },
    // ---- viagem de portal (cena cinematográfica): subida de energia na aproximação, abertura, travessia, saída e fecho
    portalSobe(dur) { if (!pronta()) return; const t = ctx.currentTime; sopro(busExt, t, B.rosa, dur, 160, 3400, 1.3, .22, 'bandpass', dur * .7); pip(busExt, t, 48, 170, dur, .16, 'sawtooth', dur * .8); pip(busCab, t, 60, 220, dur, .1, 'sine', dur * .8); },
    portalAbre(e = 0) { if (!pronta()) return; const t = ctx.currentTime, f = [392, 330, 440, 294][e % 4]; sopro(busExt, t, B.rosa, .9, 400, 5200, 1.6, .28, 'bandpass', .05); pip(busExt, t, f * .5, f * 2, .7, .2, 'sine', .02);
      for (let k = 0; k < 4; k++) pip(busExt, t + .08 * k + .05, f * Math.pow(2, k / 3), f * Math.pow(2, k / 3) * 1.01, .5, .1, 'triangle', .01); pip(busExt, t, 55, 30, .8, .3, 'sine', .01); },
    portalCruza() { if (!pronta()) return; const t = ctx.currentTime; sopro(busExt, t, B.rosa, 1.3, 7000, 140, 1.1, .38, 'bandpass', .02); pip(busExt, t, 180, 40, 1.2, .3, 'sawtooth', .01); pip(busExt, t + .02, 42, 24, 1.6, .5, 'sine', .005); pip(busCab, t, 60, 26, 1.4, .3, 'sine', .005);
      [523, 659, 784].forEach((f, k) => pip(busExt, t + .12 + k * .05, f, f * 1.5, .9, .07, 'sine', .02)); },
    portalSai(e = 0) { if (!pronta()) return; const t = ctx.currentTime; sopro(busExt, t, B.branco, .5, 6000, 900, 1.2, .32, 'bandpass', .003); sopro(busExt, t + .05, B.rosa, 1.2, 600, 4200, 1.3, .26, 'bandpass', .3);
      pip(busExt, t, 90, 30, .8, .4, 'sine', .004); pip(busExt, t + .1, 330 + e * 40, 1320 + e * 80, .9, .12, 'triangle', .02); for (let k = 0; k < 5; k++) pip(busExt, t + .15 + k * .06, rnd(1400, 3200), rnd(900, 2000), .25, .05, 'sine', .004); },
    portalTunel(dur) { if (!pronta()) return; const t = ctx.currentTime; sopro(busExt, t, B.rosa, dur, 220, 1500, 2.2, .2, 'bandpass', dur * .6); pip(busExt, t, 58, 96, dur, .22, 'sine', .2); pip(busExt, t, 87, 145, dur, .08, 'sawtooth', dur * .7); for (let i = 0; i < 5; i++) sopro(busExt, t + .25 + i * dur * .17, B.branco, .3, 900, 5200, 3, .07 + i * .012, 'bandpass', .12); }, // aros passando cada vez mais fortes
    portalFecha() { if (!pronta()) return; const t = ctx.currentTime; pip(busExt, t, 700, 80, .45, .16, 'sine', .005); sopro(busExt, t, B.rosa, .4, 3200, 300, 1.2, .14, 'bandpass', .01); },
    tick() { if (!pronta()) return; bip(700, .05, .03, busFx, 0, 'sine'); },
    pedra(v = .5) { if (!pronta()) return; const t = ctx.currentTime; tink(v * .8); pip(busExt, t, rnd(900, 1600), rnd(400, 700), .05, .05 * v, 'sine', .001); sopro(busExt, t, B.branco, .02, 3000, 0, 1.2, .06 * v, 'bandpass', .001); }, // pedrinha batendo no casco (cinturões)
    bate() { if (!pronta()) return; const t = ctx.currentTime; pip(busExt, t, 150, 34, .35, .3, 'sine', .003); pip(busCab, t, 120, 30, .4, .3, 'sine', .003); sopro(busExt, t, B.branco, .12, 2200, 700, 1.1, .22, 'bandpass', .002); sopro(busExt, t, B.marrom, .4, 500, 90, .5, .35, 'lowpass', .004);
      if (fp) { chacoalhar(1); setTimeout(() => rangido(1), 70); setTimeout(() => rangido(.7), 330); } },
    falha() { if (!pronta()) return; const t = ctx.currentTime; pip(busFx, t, 440, 55, 1, .14, 'sawtooth', .01); pip(busFx, t + .15, 330, 40, 1.1, .1, 'sawtooth', .01); pip(busExt, t, 80, 26, 1.4, .35, 'sine', .01); [0, .3, .6].forEach(k => bip(880, .14, .06, busFx, k, 'triangle')); },
    trovão: trovao, temporal(x) { tempo = x; }, estatica(k = 1) { if (!pronto) return; const t = ctx.currentTime + .003; for (let i = 0; i < 4; i++) sopro(busRadio, t + i * rnd(.02, .07), B.branco, rnd(.02, .09), rnd(1400, 3600), 900, .6, .3 * k * rnd(.4, 1), 'bandpass', .001); },
    bolha(lava) { if (!pronta()) return; const t = ctx.currentTime + .005, n = 1 + (Math.random() * 3 | 0), f = lava ? .28 : 1; for (const b of [busExt, busCab]) for (let i = 0; i < n; i++) pip(b, t + i * .07 + Math.random() * .04, (240 + Math.random() * 260) * f, (520 + Math.random() * 480) * f, lava ? .22 : .08, (b === busCab ? .5 : 1) * .035, 'sine', .01); },
    mergulho(entra, f = .7) { if (!pronta()) return; const t = ctx.currentTime + .005; for (const b of [busExt, busCab]) { const k = (b === busCab ? .5 : 1) * (.45 + .6 * f); sopro(b, t, B.branco, .8 + .6 * f, entra ? 2400 : 900, entra ? 260 : 3200, .7, .5 * k, 'lowpass', .01); pip(b, t, 95, 34, .8, .4 * k, 'sine', .005); if (entra) for (let i = 0; i < 7; i++) pip(b, t + .3 + i * .13 + Math.random() * .08, 260 + Math.random() * 300, 620 + Math.random() * 500, .09, .05 * k, 'sine', .01); } },
    jato() { const f = () => { if (!pronta()) return; const t = ctx.currentTime + .02; for (const [q, d] of [[0, .5], [.55, .32], [.92, .5]]) { sopro(busFx, t + q, B.branco, d, 5200, 6800, .8, .22, 'bandpass', .04); sopro(busFx, t + q, B.rosa, d, 1500, 2300, .7, .1, 'bandpass', .04); } }; if (ctx && ctx.state === 'suspended') setTimeout(f, 90); else f(); }, // spray da oficina
    // armas (tecla 3)
    armaTiro(modo, tv) { if (!pronta()) return; const t = ctx.currentTime + .01; for (const b of [busExt, busCab]) { if (modo) { sopro(b, t, B.rosa, .5, 900, 180, 1.2, .3, 'bandpass', .01); pip(b, t, 160, 60, .4, .2, 'sine', .01); }
      else { pip(b, t, 90, 620, tv, .1, 'sawtooth', tv * .7); pip(b, t + tv, 210, 190, 2.8, .13, 'sawtooth', .03); pip(b, t + tv, 63, 48, 2.8, .3, 'sine', .03); sopro(b, t + tv, B.branco, 2.8, 2600, 3800, 3, .1, 'bandpass', .05); } } },
    sirene() { if (!pronta()) return; const t = ctx.currentTime + .01, b = fp ? busCab : busExt; for (let i = 0; i < 4; i++) { pip(b, t + i * .5, 620, 880, .25, .06, 'triangle', .03); pip(b, t + i * .5 + .25, 880, 620, .25, .06, 'triangle', .03); } },
    passou(k, p) { if (!pronta()) return; const t = ctx.currentTime + .003, v = clamp(k, .05, 1); sopro(busExt, t, B.rosa, .9, 1900, 260, .9, .5 * v, 'bandpass', .05, p); sopro(busExt, t, B.marrom, 1.3, 420, 70, .5, .55 * v, 'lowpass', .06); pip(busCab, t, 74, 36, .5, .12 * v, 'sine', .03); },
    // motor contínuo das naves vizinhas: uma voz por nave, criada na primeira vez e solta depois de 5 s sem uso
    trafego(i, v, f = 100, jato = 1, dop = 1, p = 0) { let z = viz[i]; if (!pronta()) return; const t = ctx.currentTime;
      if (!(v > .002)) { if (z) { z.g.gain.setTargetAtTime(0, t, .12); if (!z.fim) z.fim = t + 5; else if (t > z.fim) { for (const o of z.f) o.stop(); z.p.disconnect(); viz[i] = null; } } return; }
      if (!z) { const g = G(0), pp = pan(0), lp = bq('lowpass', 900, .7), gr = G(0), bp = bq('bandpass', 500, .8), a = ctx.createOscillator(), b = ctx.createOscillator(), r = ctx.createBufferSource(); a.type = 'sawtooth'; b.type = 'triangle'; r.buffer = B.rosa; r.loop = true; const ga = G(.22), gb = G(.3); ligar(a, ga, lp); ligar(b, gb, lp); ligar(r, bp, gr, g); ligar(lp, g, pp, busExt); for (const o of [a, b, r]) o.start(t); z = viz[i] = { g, p: pp, lp, gr, bp, a, b, ga, f: [a, b, r] }; }
      z.fim = 0; posta(z.g.gain, .85 * v, .08); posta(z.p.pan, p * .85, .08); posta(z.a.frequency, f * dop, .06); posta(z.b.frequency, f * dop * (jato < .5 ? 1.5 : .5), .06); posta(z.ga.gain, jato < .5 ? .06 : .22, .1); posta(z.gr.gain, jato * .9, .1); posta(z.bp.frequency, (380 + f * 4) * dop, .08); posta(z.lp.frequency, 500 + 1600 * v, .1); },
    sirenes(v, p = 0) { if (!pronta()) return; const t = ctx.currentTime; let z = sirV; if (!(v > .002)) { if (z) { z.g.gain.setTargetAtTime(0, t, .15); if (!z.fim) z.fim = t + 4; else if (t > z.fim) { z.o.stop(); z.m.stop(); z.p.disconnect(); sirV = null; } } return; }
      if (!z) { const o = ctx.createOscillator(), m = ctx.createOscillator(), gm = G(210), g = G(0), pp = pan(0), lp = bq('lowpass', 1900, .6); o.type = 'triangle'; o.frequency.value = 820; m.type = 'sine'; m.frequency.value = .62; ligar(m, gm); gm.connect(o.frequency); ligar(o, lp, g, pp, busExt); o.start(t); m.start(t); z = sirV = { o, m, g, p: pp }; } z.fim = 0; posta(z.g.gain, .3 * v, .12); posta(z.p.pan, p * .85, .1); },
    // navinhas de reparo: v = presença (0 a 1), l = lasers acesos (0 a 1), ar = densidade do ar. Zumbido dos motores, sopro dos jatos, e o chiado grave da solda com estalos
    operarias(v, l, ar = 1) { if (!oper && !(v > .002) || !pronta()) return; const t = ctx.currentTime; let z = oper;
      if (!(v > .002)) { z.g.gain.setTargetAtTime(0, t, .15); if (!z.fim) z.fim = t + 3; else if (t > z.fim) { for (const o of z.f) o.stop(); z.g.disconnect(); oper = null; } return; }
      if (!z) { const g = G(0), lp = bq('lowpass', 1500, .6), gm = G(.34), gr = G(.5), bp = bq('bandpass', 900, .7), gl = G(0), bl = bq('bandpass', 1250, 1.1), gn = G(.5), hp = bq('highpass', 2600, .6), f = [], o = (tp, fr, d) => { const x = ctx.createOscillator(); x.type = tp; x.frequency.value = fr; x.connect(d); f.push(x); return x; }, r = d => { const x = ctx.createBufferSource(); x.buffer = B.rosa; x.loop = true; x.connect(d); f.push(x); };
        const vb = G(5); o('sine', 3.1, vb); for (const [fr, tp] of [[148, 'triangle'], [221, 'triangle'], [297, 'sawtooth']]) { const e = G(tp === 'sawtooth' ? .16 : .5); vb.connect(o(tp, fr, e).frequency); e.connect(gm); } ligar(gm, lp, g); r(bp); ligar(bp, gr, g);
        o('sawtooth', 100, bl); o('square', 203, bl); ligar(bl, gl); r(hp); ligar(hp, gn, gl); gl.connect(g); g.connect(busExt); g.connect(busCab); for (const x of f) x.start(t); z = oper = { g, gl, gm, f, est: 0 }; sopro(busExt, t, B.branco, 1.3, 500, 2400, .8, .2, 'bandpass', .8); }
      z.fim = 0; posta(z.g.gain, v * (fp ? .12 : .22 / (.4 + .6 * Math.min(1, ar))), .12); posta(z.gl.gain, .5 * l, .03);
      if (l > .05 && t > z.est) { z.est = t + rnd(.04, .22); sopro(z.g, t + .003, B.branco, rnd(.02, .06), rnd(2600, 6500), 1800, 1.5, rnd(.5, 1.3), 'bandpass', .001); } },
    // nave que vem falar com o jogador: ronco grave, assobio da turbina, jato e o vento que ela sopra em cima de quem está perto
    visitante(v, o) { if (!visV && !(v > .002) || !pronta()) return; const t = ctx.currentTime; let z = visV;
      if (!(v > .002)) { z.g.gain.setTargetAtTime(0, t, .3); if (!z.fim) z.fim = t + 3; else if (t > z.fim) { for (const x of z.fs) x.stop(); z.p.disconnect(); visV = null; } return; }
      if (!z) { const g = G(0), p = pan(0), fs = [], os = (tp, d) => { const x = ctx.createOscillator(); x.type = tp; x.connect(d); fs.push(x); return x; }, ru = (b, d) => { const x = ctx.createBufferSource(); x.buffer = b; x.loop = true; x.connect(d); fs.push(x); };
        const lr = bq('lowpass', 170, .7), gr = G(.9), lj = bq('bandpass', 520, .5), gj = G(0), gt = G(0), lt = bq('lowpass', 2600, .6), lm = bq('lowpass', 420, .8), gm = G(0), bv = bq('bandpass', 420, .9), gv = G(0), lf = G(160), lf2 = G(0); ru(B.marrom, lr); ligar(lr, gr, g); ru(B.rosa, lj); ligar(lj, gj, g);
        const a = os('sawtooth', gm), b = os('sawtooth', gm), c = os('triangle', gt), d = os('triangle', gt); ligar(gm, lm, g); ligar(gt, lt, g); ru(B.rosa, bv); ligar(bv, gv, g); const l1 = os('sine', lf); l1.frequency.value = .37; lf.connect(bv.frequency); const l2 = os('sine', lf2); l2.frequency.value = 5.3; lf2.connect(gv.gain); g.connect(p); p.connect(busExt); p.connect(busCab); for (const x of fs) x.start(t); z = visV = { g, p, gr, lj, gj, gm, gt, gv, lf2, lm, a, b, c, d, fs }; }
      z.fim = 0; const K = fp ? .5 : 1 / (.35 + .65 * Math.min(1, o.ar)), F = o.f * o.dop, e = Math.min(1.5, o.emp), vt = o.vento; posta(z.g.gain, .29 * v * K * (.75 + .25 * o.peso), .12); posta(z.p.pan, o.pan * .7, .1); posta(z.gr.gain, .5 + .8 * o.peso * e, .15); posta(z.gj.gain, (o.alien ? .12 : .55) * e + .4 * o.frente, .12); posta(z.lj.frequency, (380 + 260 * e) * o.dop, .1); posta(z.gm.gain, o.alien ? .1 : .2, .1); posta(z.lm.frequency, 260 + 260 * e, .1);
      posta(z.a.frequency, F * (.9 + .12 * e), .15); posta(z.b.frequency, F * 1.51 * (.9 + .12 * e), .15); posta(z.c.frequency, F * (o.alien ? 4 : 11) * (.8 + .22 * e), .25); posta(z.d.frequency, F * (o.alien ? 6.03 : 11.13) * (.8 + .22 * e), .25); posta(z.gt.gain, o.alien ? .16 : .035, .1); posta(z.gv.gain, 1.1 * vt, .2); posta(z.lf2.gain, .35 * vt, .2); },
    // rádio de quem passa a missão. k: altura da voz · d: duração da fala
    comunica(que, k = 1, d = 0, alien = false) { if (!pronta()) return; const t = ctx.currentTime + .02, D = fp ? busCab : busFx, est = (x, n, v) => sopro(D, x, B.branco, n, 2600, 1700, .9, v, 'bandpass', .004);
      if (que === 'chama') { for (let i = 0; i < 2; i++) { pip(D, t + i * .34, 1175, 1175, .11, .07, 'sine', .006); pip(D, t + i * .34 + .12, 1568, 1568, .15, .07, 'sine', .006); } return; }
      if (que === 'abre') { est(t, .16, .07); pip(D, t + .1, 1760, 1760, .07, .05, 'square', .003); return; }
      if (que === 'fecha') { pip(D, t, 1320, 1320, .06, .06, 'sine', .004); pip(D, t + .09, 880, 880, .1, .06, 'sine', .004); est(t + .16, .2, .06); return; }
      let x = t + .22; const f = 165 * k; est(t + .08, d, .012); // sílabas: um tom com harmônicos passando pelo alto-falante do rádio
      while (x < t + d) { const s = .07 + Math.random() * .09, a = f * (.86 + Math.random() * .34), b = a * (.88 + Math.random() * .22); if (alien) { pip(D, x, a * 1.6, b * 2.3, s * 1.5, .05, 'sine', .02); pip(D, x, a * 3.21, b * 2.4, s * 1.3, .022, 'triangle', .02); } else { const q = bq('bandpass', 700 + Math.random() * 1300, 1.6); q.connect(D); pip(q, x, a, b, s, .17, 'sawtooth', .012); } x += s + (Math.random() < .16 ? .2 : .025); } },
    laser(v) { if (!pronta()) return; const t = ctx.currentTime + .003, f0 = 1500 + Math.random() * 900; pip(fp ? busCab : busExt, t, f0, 260, .13, .16 * v, 'sawtooth', .002); },
    armaBip(k) { if (!pronta()) return; const t = ctx.currentTime + .005; pip(fp ? busCab : busExt, t, 700 + 900 * k, 700 + 900 * k, .06, .09, 'sine', .004); },
    armaExplosao(v) { if (!pronta()) return; const t = ctx.currentTime + .01; for (const b of [busExt, busCab]) { const k = v * (b === busCab ? .6 : 1); pip(b, t, 70, 18, 4.5, .6 * k, 'sine', .005); sopro(b, t, B.branco, .12, 3000, 500, .5, .6 * k, 'highpass', .002); sopro(b, t + .02, B.marrom, 7, 700, 40, .4, 1.1 * k, 'lowpass', .03); sopro(b, t + 1.2, B.marrom, 8, 300, 35, .4, .6 * k, 'lowpass', .6); sopro(b, t + .3, B.rosa, 3, 1200, 160, .8, .25 * k, 'bandpass', .2); } },
    armaColapso(dur, v) { if (!pronta()) return; const t = ctx.currentTime + .01; for (const b of [busExt, busCab]) { const k = v * (b === busCab ? .6 : 1); pip(b, t, 34, 120, dur, .3 * k, 'sine', dur * .5); pip(b, t, 51, 260, dur, .07 * k, 'sawtooth', dur * .85); sopro(b, t, B.rosa, dur, 160, 1900, 1.6, .3 * k, 'bandpass', dur * .8); pip(b, t + dur, 90, 16, 2.6, .55 * k, 'sine', .005); sopro(b, t + dur, B.marrom, 2.6, 500, 40, .4, .6 * k, 'lowpass', .01); } },
    baleiaEspaco(v) { if (!pronta()) return; const t = ctx.currentTime + .02, b = fp ? busCab : busExt, f = 62 + Math.random() * 40, n = 2 + Math.floor(Math.random() * 3); let x = t; for (let i = 0; i < n; i++) { const d = 1.1 + Math.random() * 1.6, a = f * (1 + Math.random() * 1.3), c = f * (.8 + Math.random() * 1.9); pip(b, x, a, c, d, .2 * v, 'sine', d * .35); pip(b, x + .03, a * 2.01, c * 2.01, d * .9, .07 * v, 'triangle', d * .4); pip(b, x + .22, a, c, d * 1.3, .06 * v, 'sine', d * .5); x += d * .8; } },
    passagemGigante() { if (!pronta()) return; const t = ctx.currentTime + .01; for (const b of [busExt, busCab]) { const k = b === busCab ? .6 : 1; pip(b, t, 26, 58, 3.6, .45 * k, 'sine', 2.6); pip(b, t + 3.4, 58, 22, 3.8, .45 * k, 'sine', .1); sopro(b, t, B.marrom, 6.8, 70, 260, .6, .7 * k, 'lowpass', 3.2); pip(b, t + 1, 41, 39, 5, .12 * k, 'sawtooth', 2); } },
    // ---- fenômenos espaciais (procedurais)
    wormhole(fase) { if (!pronta()) return; const t = ctx.currentTime;
      if (fase === 'surge') { sopro(busExt, t, B.rosa, 1.6, 260, 620, 6, .05, 'bandpass', .4); pip(busFx, t, 180, 360, 1.2, .05, 'triangle', .5); }
      else if (fase === 'entra') { // varredura de filtro subindo e estalo no corte
        sopro(busExt, t, B.rosa, .5, 180, 7200, 3.2, .34, 'bandpass', .3); pip(busExt, t, 55, 640, .5, .2, 'sawtooth', .3);
        sopro(busFx, t + .5, B.branco, .09, 5200, 900, 1.1, .3, 'bandpass', .001); pip(busExt, t + .5, 120, 30, .35, .3, 'sine', .002); }
      else { sopro(busExt, t, B.rosa, .9, 7000, 220, 2.4, .26, 'bandpass', .01); pip(busExt, t, 900, 70, .8, .14, 'sawtooth', .01); } },
    estilingue() { if (!pronta()) return; const t = ctx.currentTime; sopro(busExt, t, B.rosa, .9, 400, 3200, 1.6, .2, 'bandpass', .12); pip(busExt, t, 90, 240, .7, .1, 'sawtooth', .2); },
    radioRuido(f = 1) { if (!pronta() || !R.on) return; sopro(busRadio, ctx.currentTime, B.rosa, .3 + .25 * f, 3400, 700, .6, .1 * Math.min(1.4, f), 'bandpass', .004); },
    cosmico(tipo) { if (!pronta()) return; const t = ctx.currentTime;
      if (tipo === 'tempestade') { sopro(busExt, t, B.marrom, 2.2, 140, 50, .8, .3, 'lowpass', .6); pip(busExt, t, 70, 40, 2, .16, 'sine', .5); }
      else if (tipo === 'flash') { pip(busExt, t, 300, 38, .6, .22, 'sine', .005); sopro(busFx, t, B.branco, .15, 3000, 400, 1, .12, 'bandpass', .004); }
      else sopro(busFx, t, B.branco, .35, 6000, 1800, 2, .07, 'bandpass', .02, (Math.random() * 2 - 1) * .8); },
    // ---- rádio
    radioLigar(v) { R.on = v === undefined ? !R.on : !!v; salvaRadio(); R.mostrarT = 4; if (pronta()) { pulsoEstatico(true); } return R.on; },
    radioProcurar(dir) { const e = vizinha(dir); R.modo = 'manual'; R.alvo = e.lf; R.mostrarT = 4; if (pronta()) pulsoEstatico(false); return e; },
    radioSintonia(dir) { R.dir = dir; if (dir) { R.modo = 'manual'; R.alvo = null; R.seg = 0; R.mostrarT = 4; if (pronta()) pulsoEstatico(true); } else { let n = null, dm = 9; for (const e of ESTACOES) { const a = Math.abs(R.lf - e.lf); if (a < dm) { dm = a; n = e; } } if (n && dm < SIG * 3) R.alvo = n.lf; } },
    radioAuto() { R.modo = 'auto'; R.alvo = null; R.dir = 0; R.mostrarT = 4; if (pronta()) pulsoEstatico(false); },
    radioIr(id) { const e = POR_ID[id]; if (!e) return; R.modo = 'manual'; R.alvo = null; R.dir = 0; R.lf = e.lf; R.mostrarT = 4; },
    aoSintonizar(fn) { R.aoTravar = fn; },
    radioInfo() { const e = R.travaId ? POR_ID[R.travaId] : null; return { on: R.on, auto: R.modo === 'auto', kHz: Math.exp(R.lf), txt: fmtF(Math.exp(R.lf)), lf: R.lf, lfMin: LF_MIN, lfMax: LF_MAX, nome: e ? e.nome : '', trava: R.trava, estacoes: ESTACOES, mostrar: R.mostrarT > 0 }; },
    micro() { if (!pronto) return; const t = ctx.currentTime + .002; tink(1); pip(busCab, t, 150, 60, .14, .09, 'sine', .002); sopro(busCab, t, B.branco, .05, 3000, 0, .8, .06, 'highpass', .001); }, // micrometeoroide no casco
    miudo(tipo, k = 0) { if (!pronta()) return; const R0 = i => i * .06 + Math.random() * .08; const t = ctx.currentTime + .01, e = busExt; // sons de quando se para para olhar (contempla.js): todos baixos
      if (tipo === 'oi') { const n = k === 1 ? [660, 660, 880, 660, 990] : k === 2 ? [990, 740] : [740, 990]; n.forEach((f, i) => pip(e, t + i * .11, f, f * 1.04, .1, .045, 'triangle', .006)); if (k === 2) sopro(e, t + .15, B.branco, .7, 2600, 900, .8, .05, 'bandpass', .03); }
      else if (tipo === 'tique') { const f = rnd(1500, 3600); pip(e, t, f, f * .95, rnd(.03, .09), .018 + .03 * k, 'sine', .001); }
      else if (tipo === 'gas') { sopro(e, t, B.branco, .22, 3800, 2300, 1.1, .05, 'bandpass', .004, k * .6); pip(busCab, t, 82, 60, .1, .035, 'sine', .003); }
      else if (tipo === 'cupula') { sopro(e, t, B.branco, .5, 1800, 700, 1.2, .05, 'bandpass', .02); pip(e, t, 120, 190, 1.4, .02, 'sawtooth', .2); pip(e, t + 1.5, 210, 90, .08, .06, 'sine', .002); }
      else if (tipo === 'grilo') { const f = rnd(4100, 4900), n = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) pip(e, t + i * .19 + j * .028, f, f, .022, .012, 'sine', .004); }
      else if (tipo === 'pio') { const n = 2 + Math.floor(Math.random() * 4), f = rnd(2300, 3800); for (let i = 0; i < n; i++) pip(e, t + i * rnd(.09, .15), f * rnd(.9, 1.15), f * rnd(.8, 1.4), .07, .014, 'sine', .008); }
      else if (tipo === 'gaivota') { const n = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) pip(e, t + i * .3, 1250, 820, .24, .012, 'sawtooth', .04); }
      else if (tipo === 'plop') { pip(e, t, 260, 720, .07, .05, 'sine', .004); sopro(e, t + .04, B.branco, .16, 1800, 700, .9, .03, 'bandpass', .01); }
      else if (tipo === 'late') for (let i = 0; i < 2; i++) { const q = t + i * .26; pip(e, q, 520, 210, .13, .1 * k, 'sawtooth', .012); sopro(e, q, B.rosa, .12, 1300, 600, 1.2, .16 * k, 'bandpass', .01); }
      else if (tipo === 'coruja') { pip(e, t, 390, 360, .28, .02, 'sine', .06); pip(e, t + .5, 390, 400, .14, .016, 'sine', .04); pip(e, t + .72, 390, 330, .5, .02, 'sine', .08); }
      else if (tipo === 'sapo') for (let i = 0; i < 4; i++) pip(e, t + i * .24, 170, 135, .13, .025, 'square', .02);
      else if (tipo === 'acorde') { const n = k === 2 ? [392, 523, 659, 784, 1046] : k === 1 ? [196, 294, 392, 587] : [262, 330, 392, 494]; n.forEach((f, i) => pip(busFx, t + i * (k === 2 ? .14 : .4), f, f, k === 2 ? 1.6 : 4.5, .028, 'sine', k === 2 ? .02 : 1.1)); }
      else if (tipo === 'estrondo') { for (const [d, v] of [[0, 1], [.13, .7]]) { pip(e, t + d, 95, 28, .45, .34 * v, 'sine', .003); sopro(e, t + d, B.marrom, .6, 900, 70, .5, .34 * v, 'lowpass', .003); } }
      else if (tipo === 'pipoco') for (let i = 0; i < 4; i++) { const q = t + .06 + i * rnd(.07, .13); pip(e, q, rnd(130, 190), 55, .07, .1 * (1 - i * .18), 'square', .002); sopro(e, q, B.branco, .04, 1500, 500, .8, .09 * (1 - i * .18), 'bandpass', .002); }
      else if (tipo === 'sinal') { pip(busFx, t, 1180, 1180, .05, .012 + .022 * k, 'sine', .004); if (k > .7) pip(busFx, t + .08, 1570, 1570, .05, .02 * k, 'sine', .004); }
      else if (tipo === 'sino') for (let i = 0; i < Math.min(12, k || 1); i++) for (const [f, v, d] of [[330, 1, 2.6], [662, .5, 1.7], [990, .28, 1.1], [1390, .14, .7]]) pip(e, t + i * 1.7, f, f * .998, d, .02 * v, 'sine', .004);
      else if (tipo === 'fogos') { pip(e, t + .9, 85, 30, .5, .14, 'sine', .004); sopro(e, t + .9, B.marrom, .7, 700, 90, .6, .16, 'lowpass', .004); for (let i = 0; i < 9; i++) sopro(e, t + 1.9 + R0(i), B.branco, .02, 3800, 0, 1, .02, 'bandpass', .001); }
      else if (tipo === 'alarme') for (let i = 0; i < 7; i++) { pip(e, t + i * .36, 1150, 820, .17, .012 * k, 'square', .01); if (i > 1) pip(e, t + i * .36 + .11, 900, 1300, .16, .006 * k, 'square', .01); }
      else if (tipo === 'revoada') { for (let i = 0; i < 16; i++) sopro(e, t + i * .06 + Math.random() * .05, B.rosa, .07, rnd(700, 1500), 500, .9, .05 * k * (1 - i / 18), 'bandpass', .008); for (let i = 0; i < 6; i++) { const f = rnd(1900, 3200); pip(e, t + rnd(.1, 1.2), f, f * rnd(.7, 1.2), .09, .012 * k, 'sine', .008); } }
      else if (tipo === 'escuta') { sopro(busFx, t, B.branco, .5, 2300, 3100, 2.2, .035, 'bandpass', .02); sopro(busFx, t + .62, B.branco, .12, 2700, 2700, 2.5, .03, 'bandpass', .004); pip(busFx, t + .8, 610, 604, .07, .008, 'sine', .004); }
      else if (tipo === 'abalo') { rangido(.5 + k * .7); chacoalhar(k); }
      else if (tipo === 'chia') sopro(e, t, B.branco, 3, 5200, 1900, .6, .11 * k, 'bandpass', .02);
      else if (tipo === 'respiro') { sopro(busCab, t, B.rosa, 1.3, 700, 1300, 1, .035, 'bandpass', .5); sopro(busCab, t + 1.6, B.rosa, 1.9, 1000, 420, 1, .03, 'bandpass', .4); }
      else if (tipo === 'assobio') { const f = rnd(520, 760); pip(e, t, f, f * .86, 3.2, .007 * k, 'sine', 1.1); sopro(e, t, B.rosa, 3.4, f * 2, f * 1.6, 6, .03 * k, 'bandpass', 1.2); }
      else if (tipo === 'ocaso') [494, 392, 330, 262, 196].forEach((f, i) => pip(busFx, t + i * .55, f, f, 4.6, .024, 'sine', 1.1));
      else if (tipo === 'eco') { pip(e, t, 740, 760, .16, .022 * k, 'sine', .03); pip(e, t + .11, 990, 1010, .2, .018 * k, 'sine', .03); }
      else if (tipo === 'gota') { const f = rnd(700, 1500); pip(e, t, f, f * 1.5, .035, .012 + .014 * k, 'sine', .001); }
      else if (tipo === 'uivaC') { pip(e, t + .35, 330, 560, .5, .05 * k, 'triangle', .1); pip(e, t + .8, 560, 420, 1.3, .05 * k, 'triangle', .08); }
      else if (tipo === 'estala') { sopro(e, t, B.branco, .03, rnd(1200, 3400), 0, 1.4, .05 * k, 'bandpass', .001); if (Math.random() < .3) pip(e, t + .02, rnd(300, 700), 180, .03, .03 * k, 'square', .001); }
      else if (tipo === 'sos') [0, 0, 0, 1, 1, 1, 0, 0, 0].reduce((q, l) => { pip(e, q, 760, 760, l ? .22 : .08, .02 * k, 'sine', .004); return q + (l ? .34 : .18); }, t);
      else if (tipo === 'boia') for (const [f, v, d] of [[520, 1, 1.8], [1210, .4, 1], [1890, .2, .5]]) pip(e, t, f, f * .997, d, .035 * v * k, 'sine', .003);
      else if (tipo === 'ouvido') { pip(busCab, t, 190, 420, .05, .07, 'sine', .002); sopro(busCab, t + .03, B.rosa, .3, 500, 2600, .8, .03, 'bandpass', .02); }
      else if (tipo === 'vulto') { sopro(e, t, B.rosa, 1.1, 1500, 380, 1.1, .22 * k, 'bandpass', .16); pip(e, t, 210, 118, 1, .05 * k, 'sawtooth', .16); }
      else if (tipo === 'orbe') for (const [f, v, q] of [[1, 1, 0], [1.5, .45, .7], [2.01, .25, 1.3]]) pip(busFx, t + q, k * f, k * f * .995, 5.5 - q, .045 * v, 'sine', 1.6);
      else if (tipo === 'duna') { const f = rnd(78, 98); for (const [m, v] of [[1, 1], [2, .4], [3.02, .16]]) pip(e, t, f * m, f * m * .93, 6, .035 * v * k, 'triangle', 2.2); }
      else if (tipo === 'onda') { sopro(e, t, B.rosa, 3.4, 260, 900, .6, .07 * k, 'bandpass', 1.5); sopro(e, t + 1.9, B.branco, 2.4, 3000, 1300, .7, .022 * k, 'bandpass', .5); }
      else if (tipo === 'rola') { sopro(e, t, B.marrom, 4.5, 190, 60, .5, .3 * k, 'lowpass', .9); sopro(e, t + 1.4, B.marrom, 3.2, 130, 50, .5, .2 * k, 'lowpass', .7); }
      else if (tipo === 'cigarra') { const f = rnd(4600, 5600); for (let i = 0; i < 26; i++) pip(e, t + i * .085, f, f * .985, .07, .0065 * k * Math.sin((i + 1) / 27 * Math.PI), 'triangle', .012); }
      else if (tipo === 'aperto') { const f = rnd(58, 84); pip(e, t, f, f * .72, 1.5, .09 * k, 'triangle', .25); pip(busCab, t, f * 1.5, f, 1.3, .08 * k, 'sawtooth', .3); sopro(e, t + 1.1, B.marrom, .3, 400, 120, .8, .12 * k, 'lowpass', .01); }
      else if (tipo === 'fino') { const f = rnd(900, 1300); sopro(e, t, B.rosa, 5, f, f * rnd(.75, 1.3), 9, .05 * k, 'bandpass', 2); }
      else if (tipo === 'coracao') for (const [d, v] of [[0, 1], [.27, .6]]) for (const u of [busFx]) pip(u, t + d, 62, 38, .16, .09 * v * k, 'sine', .012);
      else if (tipo === 'canto') { const f = rnd(150, 240); pip(busExt, t, f, f * 1.7, 2.4, .05 * k, 'sine', .7); pip(busExt, t + 2.1, f * 1.7, f * .8, 3, .045 * k, 'sine', .4); pip(busExt, t + .1, f * 2, f * 3.3, 2.2, .012 * k, 'triangle', .8); }
      else if (tipo === 'range') pip(e, t, rnd(300, 380), rnd(420, 520), .5, .012 * k, 'sawtooth', .12);
      else if (tipo === 'dados') for (let i = 0; i < 9; i++) { const f = 900 + Math.floor(Math.random() * 6) * 160; pip(e, t + i * .07, f, f, .05, .012 * k, 'square', .003); }
      else if (tipo === 'zumbe') { pip(busFx, t, 55, 55.6, 5, .05 * k, 'sine', 1.8); pip(busFx, t, 82.5, 83, 5, .03 * k, 'sine', 2); }
      else if (tipo === 'caixinha') [659, 784, 988, 880, 784, 659, 587, 659, 494, 587, 659].forEach((f, i) => { pip(busFx, t + i * .42, f, f, 1.1, .03 * k, 'sine', .004); pip(busFx, t + i * .42, f * 3, f * 3, .3, .006 * k, 'sine', .003); });
      else if (tipo === 'macarico') sopro(e, t, B.rosa, 1.5, 700, 380, .7, .12 * k, 'bandpass', .08);
      else if (tipo === 'buzina') { pip(e, t, 98, 97, 2.2, .022 * k, 'sawtooth', .25); pip(e, t, 147, 146, 2.2, .012 * k, 'sawtooth', .3); }
      else if (tipo === 'trem') for (const d of [0, .9, 2.1]) for (const f of [311, 370, 466]) pip(e, t + d, f, f * .985, d === 2.1 ? 1.6 : .6, .007 * k, 'triangle', .12);
      else if (tipo === 'sirene') for (let i = 0; i < 5; i++) pip(e, t + i * .8, i & 1 ? 780 : 560, i & 1 ? 560 : 780, .8, .006 * k, 'triangle', .05);
      else if (tipo === 'transito') { pip(e, t, 420, 415, .16, .012 * k, 'square', .02); pip(e, t + .3, 420, 415, .34, .012 * k, 'square', .02); sopro(e, t, B.rosa, 3, 420, 260, .6, .03 * k, 'bandpass', 1); }
      else if (tipo === 'uivo') sopro(e, t, B.rosa, 4.5, rnd(330, 460), rnd(520, 700), 7, .09 * k, 'bandpass', 1.6);
      else if (tipo === 'gelo') { pip(e, t, rnd(1500, 2300), 240, .35, .03 * k, 'sine', .001); pip(e, t + .16, 900, 130, .5, .025 * k, 'sine', .002); }
      else if (tipo === 'folhas') sopro(e, t, B.branco, 3.4, 2600, 3400, .5, .02 * k, 'bandpass', 1.3);
      else if (tipo === 'asa') for (let i = 0; i < 7; i++) sopro(e, t + i * .07, B.rosa, .05, 900, 500, .9, .05 * (1 - i * .1), 'bandpass', .01); },
    sintonia() { return true; },
    perfilDe,
  });
  return api;
})();
