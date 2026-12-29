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
  let on = false, compacto = false, el, pre, cv, ctx, tAnt = 0, tIni = 0, tM1 = 0, tM2 = 0, tIni0 = performance.now(), tTxt = 0, heapAnt = 0, progAnt = 0, nFr = 0, ultGpu = 0, gpuL = null, copiado = 0;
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
    if (qPend && qPend.fim && gl.getQueryParameter(qPend, gl.QUERY_RESULT_AVAILABLE)) { if (!gl.getParameter(tq.GPU_DISJOINT_EXT)) { ultGpu = gl.getQueryParameter(qPend, gl.QUERY_RESULT) / 1e6; if (gpuL) gpuL.push(ultGpu); } gl.deleteQuery(qPend); qPend = null; } } catch (_) { qPend = null; } };


  // —— tempo por módulo: ao ligar, cada Modulo.atualizar/desenhar/render/camera passa a ser cronometrado (desligar restaura) ——
  const MODS = ['Fenomenos', 'Cosmos', 'Espaco', 'Aneis', 'Bots', 'Alienigenas', 'Portal', 'Bolha', 'Heroi', 'Cabine', 'Sensacoes', 'Feedback', 'Clima', 'Paisagem', 'Terreno', 'Planetas', 'Detalhes', 'Brilho', 'Relat', 'Faiscas', 'Boosts', 'AudioFX', 'Intro', 'Reflexo', 'Poeira', 'Cristais', 'Particulas', 'Roda', 'Boosts'];
  const MET = ['atualizar', 'desenhar', 'render', 'camera', 'quadro'], mod = {}; let acc = {};
  const global_ = n => { try { return Function('return typeof ' + n + '!=="undefined"?' + n + ':null')(); } catch (_) { return null; } };
  function instrumentar(sim) {
    for (const n of MODS) { const o = global_(n); if (!o) continue;
      for (const m of MET) { if (typeof o[m] !== 'function') continue; const key = n + '.' + m;
        if (sim) { if (o[m].__dbg) continue; const f = o[m], w = function (...a) { const s0 = performance.now(); try { return f.apply(this, a); } finally { acc[key] = (acc[key] || 0) + performance.now() - s0; } }; w.__dbg = f; try { o[m] = w; } catch (_) {} }
        else if (o[m].__dbg) { try { o[m] = o[m].__dbg; } catch (_) {} } } }
  }
  function fechaModulos() { // fim do quadro: médias móveis, recentes e picos por módulo; devolve os 3 maiores deste quadro
    const ks = new Set([...Object.keys(mod), ...Object.keys(acc)]), top = [];
    for (const k of ks) { const v = acc[k] || 0, m = mod[k] || (mod[k] = { avg: 0, rec: 0, pico: 0 }); m.avg += (v - m.avg) * .05; m.rec = Math.max(v, m.rec * .985); m.pico = Math.max(m.pico, v); if (v > .3) top.push([k, v]); }
    top.sort((a, b) => b[1] - a[1]); acc = {}; return top.slice(0, 3).map(x => x[0] + ' ' + x[1].toFixed(0));
  }
  const modLinhas = n => Object.entries(mod).sort((a, b) => b[1].avg - a[1].avg).slice(0, n).map(([k, m]) => k + ' ' + m.avg.toFixed(2) + ' (rec ' + m.rec.toFixed(1) + ' pico ' + m.pico.toFixed(0) + ')');

  // —— caixas de colisão e eixos em 3D (o jogo fornece as formas em Debug.formas) ——
  let grupoH = null, usC = 0, usS = 0, hitOn = false; const poolC = [], poolS = [], matsH = {}, ZZ = new THREE.Vector3(0, 0, 1), XX = new THREE.Vector3(1, 0, 0), YY = new THREE.Vector3(0, 1, 0);
  const circGeo = (() => { const p = []; for (let i = 0; i <= 48; i++) { const a = i / 48 * 6.2832; p.push(new THREE.Vector3(Math.cos(a), Math.sin(a), 0)); } return new THREE.BufferGeometry().setFromPoints(p); })();
  const matH = c => matsH[c] || (matsH[c] = new THREE.LineBasicMaterial({ color: c, depthTest: false, transparent: true, opacity: .95, fog: false }));
  function circ(p, n, r, c) { let o = poolC[usC++]; if (!o) { o = new THREE.Line(circGeo, matH(c)); o.frustumCulled = false; o.renderOrder = 999; grupoH.add(o); poolC.push(o); } o.material = matH(c); o.visible = true; o.position.copy(p); o.quaternion.setFromUnitVectors(ZZ, n); o.scale.setScalar(Math.max(.001, r)); }
  function linha3(a, b, c) { let o = poolS[usS++]; if (!o) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3)); o = new THREE.Line(g, matH(c)); o.frustumCulled = false; o.renderOrder = 999; grupoH.add(o); poolS.push(o); } o.material = matH(c); o.visible = true; const q = o.geometry.attributes.position.array; q[0] = a.x; q[1] = a.y; q[2] = a.z; q[3] = b.x; q[4] = b.y; q[5] = b.z; o.geometry.attributes.position.needsUpdate = true; }
  function formasAtuais() { try { return Debug.formas ? Debug.formas() : []; } catch (e) { er('formas: ' + e.message); return []; } }
  function desenharFormas() {
    if (!grupoH) { grupoH = new THREE.Group(); grupoH.frustumCulled = false; Cena.scene.add(grupoH); }
    usC = 0; usS = 0; grupoH.visible = true;
    const grosso = (p, n, r, c) => { circ(p, n, r, c); circ(p, n, r * 1.01, c); circ(p, n, r * .99, c); }; // 3 cópias: linha de 1 px sumia no céu claro
    for (const f of formasAtuais()) { if (f.t === 'e') { grosso(f.p, XX, f.r, f.c); grosso(f.p, YY, f.r, f.c); grosso(f.p, ZZ, f.r, f.c); } else if (f.t === 'a') grosso(f.p, f.n, f.r, f.c); else if (f.t === 's') linha3(f.a, f.b, f.c); }
    for (let j = usC; j < poolC.length; j++) poolC[j].visible = false; for (let j = usS; j < poolS.length; j++) poolS[j].visible = false;
  }
  const esconderFormas = () => { if (grupoH) grupoH.visible = false; };
  function hit(v) { hitOn = v === undefined ? !hitOn : !!v; lsSet('elyDebugHit', hitOn ? '1' : '0'); if (!hitOn) esconderFormas(); else if (on) desenharFormas(); ev('caixas de colisão ' + (hitOn ? 'ON' : 'off')); return hitOn; }
  const comoTexto = v => { if (v === null || v === undefined) return '-'; if (typeof v === 'number') return String(+v.toFixed(2)); if (typeof v === 'boolean') return v ? 'T' : 'F'; if (v && typeof v.x === 'number') return '[' + [v.x, v.y, v.z].map(n => +n.toFixed(1)).join(',') + ']'; if (Array.isArray(v)) return '[' + v.map(comoTexto).join(',') + ']'; if (typeof v === 'object') return '{' + Object.entries(v).map(([k, x]) => k + ':' + comoTexto(x)).join(' ') + '}'; return String(v); };
  const secoesTexto = () => { // game.js registra Debug.secoes = () => ({ SECAO: { chave: () => valor } })
    let sec = {}; try { sec = Debug.secoes ? Debug.secoes() : {}; } catch (e) { return 'ERRO secoes: ' + e.message; }
    let t = ''; for (const [nome, campos] of Object.entries(sec)) { t += '## ' + nome + '\n'; let ln = ''; const itens = Array.isArray(campos) ? campos.map(x => String(x)) : Object.entries(campos).map(([k, f]) => { let v; try { v = typeof f === 'function' ? f() : f; } catch (e) { v = 'ERR ' + e.message; } return k + '=' + comoTexto(v); });
      for (const e of itens) { if (Array.isArray(campos)) { t += e + '\n'; continue; } if (ln.length + e.length > 104) { t += ln + '\n'; ln = ''; } ln += (ln ? '  ' : '') + e; } if (ln) t += ln + '\n'; t += '\n'; }
    return t;
  };

  function montar() {
    el = document.createElement('div'); el.id = 'dbg';
    el.style.cssText = 'position:fixed;top:max(4px,env(safe-area-inset-top));left:max(4px,env(safe-area-inset-left));z-index:60;width:min(calc(100vw - 8px),430px);box-sizing:border-box;max-height:96vh;overflow:hidden;pointer-events:none;font:10px/1.25 ui-monospace,Menlo,Consolas,monospace;color:#d6f2ff;background:rgba(0,6,16,.78);border:1px solid #44ddff55;border-radius:6px;padding:4px 5px;white-space:pre-wrap;word-break:break-word;';
    const bar = document.createElement('div'); bar.style.cssText = 'display:flex;flex-wrap:wrap;gap:3px;margin-bottom:3px;pointer-events:auto';
    const bt = (t, f) => { const b = document.createElement('button'); b.textContent = t; b.style.cssText = 'font:inherit;color:#d6f2ff;background:#44ddff22;border:1px solid #44ddff77;border-radius:4px;padding:2px 5px'; b.onclick = e => { e.stopPropagation(); f(b); }; bar.appendChild(b); return b; };
    bt('copiar relatório', b => { copiar(); b.textContent = 'copiado ✓'; setTimeout(() => b.textContent = 'copiar relatório', 1500); });
    bt('caixas', b => { hit(); b.style.background = hitOn ? '#ff5a4c66' : '#44ddff22'; });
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
    t += 'módulos (ms): ' + modLinhas(pq ? 3 : 5).join(' · ') + '\n';
    t += 'clima: chuva ' + ((g.chuva || 0)).toFixed(2) + ' neve ' + ((g.neve || 0)).toFixed(2) + ' · calor ' + (g.calor || 0).toFixed(2) + ' · turb ' + (g.turb || 0).toFixed(2) + ' · paisagem ' + (g.paisagem || '-') + '\n';
    t += 'jogo: pts ' + (g.aneis || 0) + ' · piloto ' + (g.piloto ? 'on' : 'off') + ' · 1ªpessoa ' + (g.fp ? 'on' : 'off') + ' · t ' + seg() + 's\n';
    t += '── quedas (>45ms) ──\n' + (quedas.length ? quedas.slice(pq ? -3 : -5).map(q => q.at + 's ' + q.ms + 'ms upd ' + q.upd + ' rnd ' + q.rnd + ' ocioso ' + q.idle + ' | res ' + q.pr + ' alt ' + q.alt + (q.boost ? ' BOOST' : '') + (q.dprog ? ' +shader' + q.dprog : '') + (q.dheap ? ' heap' + q.dheap : '') + ' ' + q.planeta + (q.mods ? ' | ' + q.mods : '')).join('\n') : '(nenhuma)') + '\n';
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
  function m2() { if (on) { if (hitOn) desenharFormas(); tM2 = performance.now(); gpuIni(); } else if (gpuL) gpuIni(); }
  // o teste de desempenho pede o tempo da placa sem ligar o painel: devolve a lista que vai enchendo (null = o aparelho não mede)
  const medirGpu = v => { gpuL = v && tq ? [] : null; return gpuL; };
  function fim() {
    if (!on) { if (gpuL) gpuFim(); return; } const t = performance.now(); gpuFim();
    ju[ult] = tM1 - tIni; jr[ult] = t - tM2; // este quadro: update e render em JS (o intervalo ft[ult] é o do quadro anterior até este)
    const ms = ft[ult], topM = fechaModulos();
    if (ms > 45 && nn > 10) { const g = gameState(), I = info(), h = heap();
      quedas.push({ at: seg(), ms: Math.round(ms), upd: Math.round(ju[ult]), rnd: Math.round(jr[ult]), idle: Math.round(Math.max(0, ms - ju[ult] - jr[ult])), pr: (g.pr || 0).toFixed(2), alt: Math.round(g.alt), boost: !!g.boost, dprog: I.prog - progAnt || 0, dheap: h && heapAnt ? Math.round(h - heapAnt) : 0, planeta: g.planeta, mods: topM.join(', ') }); if (quedas.length > 30) quedas.shift(); }
    if (t - tTxt > 250) { tTxt = t; const pq = pequeno(); el.style.fontSize = Math.max(8, Math.min(10, Math.min(innerHeight / 38, innerWidth / 46))).toFixed(1) + 'px'; cv.style.height = (pq ? 28 : 44) + 'px'; if (pq && innerWidth > innerHeight) el.style.width = 'min(62vw,430px)'; else el.style.width = 'min(calc(100vw - 8px),430px)'; el.style.maxHeight = 'calc(100vh - 8px)'; const I = info(); progAnt = I.prog; heapAnt = heap(); pre.textContent = texto(compacto) + (performance.now() - copiado < 1500 ? '\n[relatório copiado]' : ''); }
    grafico();
  }
  // foto com debug: PDF de 2 páginas — 1) a cena limpa (JPEG ≤960px, nada por cima) · 2) o relatório em texto compacto
  const lat1 = t => String(t).replace(/→/g, '->').replace(/[─—–]/g, '-').replace(/≥/g, '>=').replace(/[✓]/g, 'ok').replace(/[^\x09\x0a\x20-\xff]/g, '?');
  const esc = t => t.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  function textoPdf() {
    const s = stats(), d = dispositivo(), frames = Array.from({ length: Math.min(nn, 120) }, (_, j) => Math.round(ft[(ci - Math.min(nn, 120) + j + N * 2) % N])).join(' ');
    let t = 'ELYSPACE DEBUG ' + VER + ' - ' + new Date().toISOString() + ' - uptime ' + seg() + 's\n';
    t += 'Pagina 1 = cena limpa. Pagina 2 = a mesma cena com caixas de colisao (vermelho=planeta/terreno, laranja=zona do solo, ciano=nave, verde=anel aberto,\nvermelho-claro=anel fechado, amarelo=zona de anel perdido, magenta=linha ate o proximo anel, eixos: azul=nariz verde=cima amarelo=radial branco=velocidade).\n\n';
    t += '## APARELHO\nua=' + d.ua + '\ngpu=' + d.gpu + '\ntela=' + d.tela + ' dpr=' + d.dpr + ' nucleos=' + d.nucleos + ' ram=' + d.ramGB + 'GB coarse=' + d.coarse + ' webgl2=' + d.webgl2 + ' gpuTimer=' + d.gpuTimer + '\n\n';
    t += '## DESEMPENHO\n' + texto(false) + '\n\n';
    t += '## MODULOS (ms/quadro: media, recente, pico)\n' + (modLinhas(14).join('\n') || '(sem dados)') + '\n\n';
    t += secoesTexto();
    t += '## ULTIMOS ' + Math.min(nn, 120) + ' QUADROS (ms)\n' + frames + '\n\n';
    t += '## ERROS (' + erros.length + ')\n' + (erros.length ? erros.join('\n') : '(nenhum)') + '\n';
    return lat1(t);
  }
  function quebrar(t, cols) { const out = []; for (const raw of t.split('\n')) { let l = raw; if (!l) { out.push(''); continue; } while (l.length > cols) { out.push(l.slice(0, cols)); l = '  ' + l.slice(cols); } out.push(l); } return out; }
  const MAXP = 4, LPP = 88; // no máximo 4 páginas de texto (≈ 350 linhas): o arquivo não vira um romance
  // imgs: canvases (cada um vira uma página do tamanho da imagem) · depois as páginas de texto
  function montarPdf(imgs) {
    const partes = [], offs = {}; let tam = 0, nid = 3;
    const ASCII = t => { const u = new Uint8Array(t.length); for (let j = 0; j < t.length; j++) u[j] = t.charCodeAt(j) & 255; return u; };
    const add = x => { const b = typeof x === 'string' ? ASCII(x) : x; partes.push(b); tam += b.length; };
    const obj = (n, corpo) => { offs[n] = tam; add(n + ' 0 obj\n'); if (typeof corpo === 'string') add(corpo); else corpo.forEach(add); add('\nendobj\n'); };
    const kids = []; add('%PDF-1.4\n');
    obj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>');
    nid = 4;
    for (const cv0 of imgs) {
      const jpg = Uint8Array.from(atob(cv0.toDataURL('image/jpeg', .72).split(',')[1]), c => c.charCodeAt(0)), W = cv0.width, H = cv0.height, im = nid++, ct = nid++, pg = nid++, imgc = 'q ' + W + ' 0 0 ' + H + ' 0 0 cm /Im0 Do Q';
      obj(im, ['<< /Type /XObject /Subtype /Image /Width ' + W + ' /Height ' + H + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpg.length + ' >>\nstream\n', jpg, '\nendstream']);
      obj(ct, '<< /Length ' + imgc.length + ' >>\nstream\n' + imgc + '\nendstream');
      obj(pg, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + W + ' ' + H + '] /Resources << /XObject << /Im0 ' + im + ' 0 R >> >> /Contents ' + ct + ' 0 R >>'); kids.push(pg);
    }
    const linhas = quebrar(textoPdf(), 112); let cortado = linhas.length > MAXP * LPP;
    for (let p = 0; p < MAXP && p * LPP < linhas.length; p++) {
      const parte = linhas.slice(p * LPP, (p + 1) * LPP); if (cortado && p === MAXP - 1) parte[parte.length - 1] = '... (relatorio cortado: use "copiar relatorio" para o JSON completo)';
      const cont = 'BT /F1 7 Tf 9 TL 40 800 Td ' + parte.map(l => '(' + esc(l) + ') Tj T*').join(' ') + ' ET', ct = nid++, pg = nid++;
      obj(ct, '<< /Length ' + cont.length + ' >>\nstream\n' + cont + '\nendstream');
      obj(pg, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ' + ct + ' 0 R >>'); kids.push(pg);
    }
    obj(2, '<< /Type /Pages /Kids [' + kids.map(k => k + ' 0 R').join(' ') + '] /Count ' + kids.length + ' >>');
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    const xr = tam; add('xref\n0 ' + nid + '\n0000000000 65535 f \n'); for (let n = 1; n < nid; n++) add(String(offs[n]).padStart(10, '0') + ' 00000 n \n');
    add('trailer\n<< /Size ' + nid + ' /Root 1 0 R >>\nstartxref\n' + xr + '\n%%EOF');
    return new Blob(partes, { type: 'application/pdf' });
  }
  function salvarPdf(imgs) {
    const b = montarPdf(Array.isArray(imgs) ? imgs : [imgs]), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'elyspace-debug-' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + '.pdf';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); return b.size;
  }
  // captura para o PDF: o 1º quadro limpo, o 2º com as caixas (render() desenha a cena; fn() faz a captura e devolve o canvas)
  function capturas(render, copiar_) { const r = []; const vis = grupoH ? grupoH.visible : false; esconderFormas(); render(); r.push(copiar_()); desenharFormas(); render(); r.push(copiar_()); if (hitOn) desenharFormas(); else esconderFormas(); render(); return r; }
  function ligar(v) { on = !!v; lsSet('elyDebug', on ? '1' : '0'); if (on) { if (!el) montar(); el.style.display = 'block'; nFr = 0; instrumentar(true); if (lsGet('elyDebugHit') === '1') hit(true); ev('debug ligado'); } else { instrumentar(false); esconderFormas(); if (el) el.style.display = 'none'; } }
  if (lsGet('elyDebug') === '1' || /[?&]debug=1/.test(location.search)) addEventListener('DOMContentLoaded', () => ligar(true)), document.readyState !== 'loading' && ligar(true);
  return { medirGpu, testando: false, er, ini, m1, m2, fim, ev, ligar, salvarPdf, montarPdf, capturas, hit, formasAtuais, relatorio, copiar, S, get on() { return on; }, estado: null };
})();
