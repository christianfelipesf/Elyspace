'use strict';
/* ============================================================
   MÓDULO: Debug — painel de diagnóstico (escondido: Pausa → Mais opções → "Depuração")
   Pensado para um print resolver: FPS e gráfico de tempo de quadro, quanto do quadro é JS (update/render)
   e quanto é espera da GPU, tempo de GPU (quando o aparelho mede), quedas recentes com o contexto de cada uma,
   contadores do renderizador, memória, estado do jogo, eventos (resolução, boost, dobra) e erros capturados.
   Desligado = custo zero (só captura erros). Ligar: opções, ou ?debug=1 na URL.
   ============================================================ */
const Debug = (() => {
  const ren = Cena.ren, N = 240, VER = 'debug-1';
  const lsGet = k => { try { return localStorage.getItem(k); } catch (_) { return null; } }, lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} };
  const ft = new Float32Array(N), ju = new Float32Array(N), jr = new Float32Array(N), gp = new Float32Array(N); let ci = 0, nn = 0;
  const quedas = [], eventos = [], erros = [], longas = [];
  let on = false, compacto = false, el, pre, cv, ctx, tAnt = 0, tIni = 0, tM1 = 0, tM2 = 0, tIni0 = performance.now(), tTxt = 0, heapAnt = 0, progAnt = 0, nFr = 0, ultGpu = 0, copiado = 0;
  const S = { alt: 0, rho: 0, boost: false, planeta: '-', calor: 0, turb: 0, hiper: false, velocidade: 0 }; // o jogo preenche a cada quadro
  const seg = () => ((performance.now() - tIni0) / 1000).toFixed(1);
  const ev = txt => { eventos.push(seg() + 's ' + txt); if (eventos.length > 40) eventos.shift(); };
  const er = txt => { erros.push(seg() + 's ' + String(txt).slice(0, 220)); if (erros.length > 20) erros.shift(); };
  // erros: capturados sempre (mesmo com o painel desligado), para o relatório já nascer completo
  addEventListener('error', e => er('ERRO ' + e.message + (e.filename ? ' @' + e.filename.split('/').pop() + ':' + e.lineno : '')));
  addEventListener('unhandledrejection', e => er('PROMISE ' + (e.reason && e.reason.message || e.reason)));
  for (const k of ['error', 'warn']) { const o = console[k].bind(console); console[k] = (...a) => { er(k.toUpperCase() + ' ' + a.map(x => (x && x.message) || String(x)).join(' ')); o(...a); }; }
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) { longas.push(seg() + 's ' + Math.round(e.duration) + 'ms'); if (longas.length > 12) longas.shift(); } }).observe({ entryTypes: ['longtask'] }); } catch (_) {}
  // tempo de GPU (EXT_disjoint_timer_query_webgl2): só alguns aparelhos expõem
  let gl = null, tq = null, qPend = null; try { gl = ren.getContext(); tq = gl.getExtension('EXT_disjoint_timer_query_webgl2'); } catch (_) {}
  const gpuIni = () => { if (!tq || qPend) return; try { qPend = gl.createQuery(); gl.beginQuery(tq.TIME_ELAPSED_EXT, qPend); } catch (_) { qPend = null; } };
  const gpuFim = () => { if (!tq) return; try { if (qPend && !qPend.fim) { gl.endQuery(tq.TIME_ELAPSED_EXT); qPend.fim = 1; }
    if (qPend && qPend.fim && gl.getQueryParameter(qPend, gl.QUERY_RESULT_AVAILABLE)) { if (!gl.getParameter(tq.GPU_DISJOINT_EXT)) ultGpu = gl.getQueryParameter(qPend, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(qPend); qPend = null; } } catch (_) { qPend = null; } };

  function montar() {
    el = document.createElement('div'); el.id = 'dbg';
    el.style.cssText = 'position:fixed;top:max(4px,env(safe-area-inset-top));left:max(4px,env(safe-area-inset-left));z-index:60;width:min(calc(100vw - 8px),430px);box-sizing:border-box;max-height:96vh;overflow:hidden;pointer-events:none;font:10px/1.25 ui-monospace,Menlo,Consolas,monospace;color:#d6f2ff;background:rgba(0,6,16,.78);border:1px solid #44ddff55;border-radius:6px;padding:4px 5px;white-space:pre-wrap;word-break:break-word;';
    const bar = document.createElement('div'); bar.style.cssText = 'display:flex;flex-wrap:wrap;gap:3px;margin-bottom:3px;pointer-events:auto';
    const bt = (t, f) => { const b = document.createElement('button'); b.textContent = t; b.style.cssText = 'font:inherit;color:#d6f2ff;background:#44ddff22;border:1px solid #44ddff77;border-radius:4px;padding:2px 5px'; b.onclick = e => { e.stopPropagation(); f(b); }; bar.appendChild(b); return b; };
    bt('copiar relatório', b => { copiar(); b.textContent = 'copiado ✓'; setTimeout(() => b.textContent = 'copiar relatório', 1500); });
    bt('compacto', () => { compacto = !compacto; });
    bt('zerar', () => { quedas.length = 0; erros.length = 0; eventos.length = 0; longas.length = 0; nn = 0; ci = 0; });
    cv = document.createElement('canvas'); cv.width = N; cv.height = 44; cv.style.cssText = 'width:100%;height:44px;display:block;margin-bottom:2px;background:#00000066';
    ctx = cv.getContext('2d'); pre = document.createElement('div');
    el.append(bar, cv, pre); document.body.appendChild(el);
  }
  const med = (a, k) => { const n = Math.min(nn, k); if (!n) return 0; let s = 0; for (let j = 0; j < n; j++) s += a[(ci - 1 - j + N * 2) % N]; return s / n; };
  const pior = (a, k) => { const n = Math.min(nn, k); let m = 0; for (let j = 0; j < n; j++) m = Math.max(m, a[(ci - 1 - j + N * 2) % N]); return m; };
  function stats() {
    const n = Math.min(nn, 120), arr = []; for (let j = 0; j < n; j++) arr.push(ft[(ci - 1 - j + N * 2) % N]); arr.sort((a, b) => b - a);
    const avg = med(ft, 60), p1 = arr.length ? arr[Math.min(arr.length - 1, Math.floor(arr.length * .01))] : 0, mx = arr[0] || 0;
    const mu = med(ju, 60), mr = med(jr, 60), js = mu + mr;
    return { fps: avg ? 1000 / avg : 0, ms: avg, fpsMin: mx ? 1000 / mx : 0, p1ms: p1, mx, mu, mr, js, mUMx: pior(ju, 60), mRMx: pior(jr, 60) };
  }
  function veredito(s) {
    if (nn < 30) return 'coletando…';
    if (s.ms < 18) return 'ok (≥55 fps)';
    const f = s.js / s.ms; // fração do quadro em que o JS estava ocupado
    if (ultGpu && ultGpu > s.ms * .8) return 'GPU-bound (GPU ' + ultGpu.toFixed(1) + ' ms)';
    if (f > .7) return 'CPU-bound (JS ' + s.js.toFixed(1) + ' de ' + s.ms.toFixed(1) + ' ms) → ' + (s.mr > s.mu ? 'render/submissão' : 'lógica (update)');
    if (f < .4) return 'GPU/compositor-bound (JS só ' + s.js.toFixed(1) + ' de ' + s.ms.toFixed(1) + ' ms)';
    return 'misto (JS ' + s.js.toFixed(1) + ' de ' + s.ms.toFixed(1) + ' ms)';
  }
  const heap = () => (performance.memory ? performance.memory.usedJSHeapSize / 1048576 : 0);
  const info = () => { const i = ren.info; return { chamadas: i.render.calls, tri: i.render.triangles, pts: i.render.points, lin: i.render.lines, geo: i.memory.geometries, tex: i.memory.textures, prog: (i.programs || []).length }; };
  const dispositivo = () => ({ ua: navigator.userAgent.slice(0, 110), gpu: (Cena.gpu || '') || '?', dpr: devicePixelRatio, tela: innerWidth + 'x' + innerHeight, nucleos: navigator.hardwareConcurrency, ramGB: navigator.deviceMemory || '?', coarse: !!Cena.coarse, webgl2: !!ren.capabilities.isWebGL2, gpuTimer: !!tq, versao: VER });
  function gameState() { let o = {}; try { o = Debug.estado ? Debug.estado() : {}; } catch (e) { o = { erro: String(e) }; } return Object.assign({}, S, o); }
  const pequeno = () => innerHeight < 560 || innerWidth < 520; // celular: menos linhas por seção, fonte e gráfico menores
  function texto(compact) {
    const pq = pequeno();
    const s = stats(), I = info(), g = gameState(), h = heap();
    let t = 'FPS ' + s.fps.toFixed(0) + '  ' + s.ms.toFixed(1) + 'ms  min ' + s.fpsMin.toFixed(0) + '  p1% ' + s.p1ms.toFixed(0) + 'ms  pico ' + s.mx.toFixed(0) + 'ms\n';
    t += 'gargalo: ' + veredito(s) + '\n';
    if (compact) return t;
    t += 'JS: update ' + s.mu.toFixed(1) + ' (pico ' + s.mUMx.toFixed(0) + ') · render ' + s.mr.toFixed(1) + ' (pico ' + s.mRMx.toFixed(0) + ') ms' + (tq ? ' · GPU ' + ultGpu.toFixed(1) + 'ms' : ' · GPU: aparelho não mede') + '\n';
    t += 'gráfico: ' + Cena.nivel + (Cena.modo === 'auto' ? ' (auto)' : '') + ' · res ' + (g.pr || 0).toFixed(2) + '/' + (Cena.prMax || 0).toFixed(2) + ' · ' + innerWidth + 'x' + innerHeight + ' · teto ' + (g.teto > 5 ? '-' : (g.teto || 0).toFixed(2)) + ' · ema ' + (g.ema || 0).toFixed(1) + 'ms\n';
    t += 'draw ' + I.chamadas + ' · tri ' + (I.tri / 1000).toFixed(0) + 'k · geo ' + I.geo + ' · tex ' + I.tex + ' · shaders ' + I.prog + (h ? ' · heap ' + h.toFixed(0) + 'MB' : '') + '\n';
    t += 'mundo: ' + g.planeta + ' · alt ' + Math.round(g.alt) + 'u · vel ' + Math.round(g.velocidade) + ' · rho ' + (g.rho || 0).toFixed(2) + (g.boost ? ' · BOOST' : '') + (g.hiper ? ' · DOBRA' : '') + (g.pausado ? ' · PAUSADO' : '') + '\n';
    t += 'clima: chuva ' + ((g.chuva || 0)).toFixed(2) + ' neve ' + ((g.neve || 0)).toFixed(2) + ' · calor ' + (g.calor || 0).toFixed(2) + ' · turb ' + (g.turb || 0).toFixed(2) + ' · paisagem ' + (g.paisagem || '-') + '\n';
    t += 'jogo: pts ' + (g.aneis || 0) + ' · piloto ' + (g.piloto ? 'on' : 'off') + ' · 1ªpessoa ' + (g.fp ? 'on' : 'off') + ' · t ' + seg() + 's\n';
    t += '── quedas (>45ms) ──\n' + (quedas.length ? quedas.slice(pq ? -3 : -5).map(q => q.at + 's ' + q.ms + 'ms upd ' + q.upd + ' rnd ' + q.rnd + ' ocioso ' + q.idle + ' | res ' + q.pr + ' alt ' + q.alt + (q.boost ? ' BOOST' : '') + (q.dprog ? ' +shader' + q.dprog : '') + (q.dheap ? ' heap' + q.dheap : '') + ' ' + q.planeta).join('\n') : '(nenhuma)') + '\n';
    if (longas.length) t += 'longtasks: ' + longas.slice(pq ? -3 : -5).join(' ') + '\n';
    t += '── eventos ──\n' + (eventos.length ? eventos.slice(pq ? -3 : -5).join('\n') : '(nenhum)') + '\n';
    t += '── erros ──\n' + (erros.length ? erros.slice(pq ? -2 : -4).join('\n') : '(nenhum)');
    return t;
  }
  function relatorio() {
    const s = stats(), g = gameState();
    return JSON.stringify({ versao: VER, quando: new Date().toISOString(), uptimeS: +seg(), dispositivo: dispositivo(), desempenho: { fps: +s.fps.toFixed(1), msMedio: +s.ms.toFixed(2), fpsMin: +s.fpsMin.toFixed(1), p1ms: +s.p1ms.toFixed(1), picoMs: +s.mx.toFixed(1), jsUpdateMs: +s.mu.toFixed(2), jsRenderMs: +s.mr.toFixed(2), gpuMs: tq ? +ultGpu.toFixed(2) : null, gargalo: veredito(s) }, renderizador: info(), heapMB: +heap().toFixed(1), jogo: g, quedas, longtasks: longas, eventos, erros,
      ultimos120quadrosMs: Array.from({ length: Math.min(nn, 120) }, (_, j) => +ft[(ci - Math.min(nn, 120) + j + N * 2) % N].toFixed(1)) }, null, 1);
  }
  function copiar() { const t = relatorio(); try { navigator.clipboard.writeText(t).catch(() => cp2(t)); } catch (_) { cp2(t); } copiado = performance.now(); }
  function cp2(t) { const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); } catch (_) {} a.remove(); }
  function grafico() {
    const w = cv.width, h = cv.height; ctx.clearRect(0, 0, w, h); const k = h / 100; // 0..100 ms
    for (let j = 0; j < nn && j < N; j++) { const idx = (ci - 1 - j + N * 2) % N, v = ft[idx], x = w - 1 - j; const c = v < 20 ? '#4cff9a' : v < 34 ? '#ffd24c' : '#ff5a4c';
      ctx.fillStyle = '#44aaff88'; const a = Math.min(h, (ju[idx] + jr[idx]) * k); ctx.fillRect(x, h - a, 1, a); ctx.fillStyle = c; ctx.fillRect(x, h - Math.min(h, v * k), 1, 1.5); }
    ctx.fillStyle = '#ffffff55'; ctx.fillRect(0, h - 16.7 * k, w, 1); ctx.fillRect(0, h - 33.3 * k, w, 1);
  }
  // —— ganchos chamados pelo loop do jogo ——
  function ini(t) { if (!on) return; tIni = performance.now(); const dt = t - tAnt; tAnt = t; if (dt > 0 && dt < 1500 && nFr++ > 5) { ft[ci] = dt; ju[ci] = 0; jr[ci] = 0; ci = (ci + 1) % N; nn++; ult = (ci - 1 + N) % N; } }
  let ult = 0;
  function m1() { if (on) tM1 = performance.now(); }
  function m2() { if (on) { tM2 = performance.now(); gpuIni(); } }
  function fim() {
    if (!on) return; const t = performance.now(); gpuFim();
    ju[ult] = tM1 - tIni; jr[ult] = t - tM2; // este quadro: update e render em JS (o intervalo ft[ult] é o do quadro anterior até este)
    const ms = ft[ult];
    if (ms > 45 && nn > 10) { const g = gameState(), I = info(), h = heap();
      quedas.push({ at: seg(), ms: Math.round(ms), upd: Math.round(ju[ult]), rnd: Math.round(jr[ult]), idle: Math.round(Math.max(0, ms - ju[ult] - jr[ult])), pr: (g.pr || 0).toFixed(2), alt: Math.round(g.alt), boost: !!g.boost, dprog: I.prog - progAnt || 0, dheap: h && heapAnt ? Math.round(h - heapAnt) : 0, planeta: g.planeta }); if (quedas.length > 30) quedas.shift(); }
    if (t - tTxt > 250) { tTxt = t; const pq = pequeno(); el.style.fontSize = Math.max(8, Math.min(10, Math.min(innerHeight / 38, innerWidth / 46))).toFixed(1) + 'px'; cv.style.height = (pq ? 28 : 44) + 'px'; if (pq && innerWidth > innerHeight) el.style.width = 'min(62vw,430px)'; else el.style.width = 'min(calc(100vw - 8px),430px)'; el.style.maxHeight = 'calc(100vh - 8px)'; const I = info(); progAnt = I.prog; heapAnt = heap(); pre.textContent = texto(compacto) + (performance.now() - copiado < 1500 ? '\n[relatório copiado]' : ''); }
    grafico();
  }
  // foto com debug: desenha o painel (texto + gráfico) por cima de um quadro na resolução da tela (ou menor)
  function pintar(c, w, h) {
    const e = Math.max(.7, Math.min(1.6, w / 800)), fs = Math.round(11 * e), lh = Math.round(fs * 1.28), pad = Math.round(6 * e);
    const linhas = []; c.font = fs + 'px ui-monospace,Menlo,Consolas,monospace';
    const maxW = Math.min(w - 2 * pad, Math.round(520 * e));
    for (const raw of texto(false).split('\n')) { let l = raw; while (l.length) { let n = l.length; while (n > 1 && c.measureText(l.slice(0, n)).width > maxW - 2 * pad) n--; linhas.push(l.slice(0, n)); l = l.slice(n); } if (!raw) linhas.push(''); }
    const gh = Math.round(44 * e), bh = Math.min(h - 2 * pad, linhas.length * lh + gh + 3 * pad);
    c.fillStyle = 'rgba(0,6,16,.82)'; c.fillRect(pad, pad, maxW, bh); c.strokeStyle = '#44ddff88'; c.strokeRect(pad, pad, maxW, bh);
    c.drawImage(cv, pad * 2, pad * 2, maxW - 2 * pad, gh);
    c.fillStyle = '#d6f2ff'; c.textBaseline = 'top'; let y = pad * 3 + gh;
    for (const l of linhas) { if (y + lh > pad + bh) break; c.fillText(l, pad * 2, y); y += lh; }
    c.fillStyle = '#ffffffaa'; c.fillText(new Date().toISOString() + ' · ' + w + 'x' + h, pad * 2, h - lh - pad);
  }
  function ligar(v) { on = !!v; lsSet('elyDebug', on ? '1' : '0'); if (on) { if (!el) montar(); el.style.display = 'block'; nFr = 0; ev('debug ligado'); } else if (el) el.style.display = 'none'; }
  if (lsGet('elyDebug') === '1' || /[?&]debug=1/.test(location.search)) addEventListener('DOMContentLoaded', () => ligar(true)), document.readyState !== 'loading' && ligar(true);
  return { ini, m1, m2, fim, ev, er, ligar, pintar, relatorio, copiar, S, get on() { return on; }, estado: null };
})();
