#!/usr/bin/env node
/* GRAVADOR DE CENAS E TRAILERS (guia completo: docs/GRAVAR.md)
   node ferramentas/gravar.js <roteiro.js> --previa            3 fotos por cena numa folha só, em segundos
   node ferramentas/gravar.js <roteiro.js>                     grava tudo e monta o MP4 (continua de onde parou)
     --cenas a,b     só estas cenas          --paralelo 2   cenas ao mesmo tempo (no Ultra, cada uma usa uns 8 GB)
     --so-montar     refaz só música, letreiros e MP4 (quadros já gravados)
     --nivel medio   troca a qualidade       --saida pasta  onde guardar (padrão: gravacoes/<nome>, fora do git)
   node ferramentas/gravar.js --procurar cidade|noite|serra|costa [quantos]     lugares da Terra, prontos para colar no roteiro
   Precisa de: Node, Playwright com Chromium e ffmpeg. */
const fs = require('fs'), path = require('path'), http = require('http'), { spawnSync } = require('child_process');
const RAIZ = path.resolve(__dirname, '..'), args = process.argv.slice(2), op = (n, p) => { const i = args.indexOf('--' + n); return i < 0 ? p : args[i + 1]; }, tem = n => args.includes('--' + n);
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => process.exit(130)); // interrompido, para de vez (o Playwright fecha o navegador na saída); sem isto a cena recomeçava sozinha

// ---------- procurar lugares (só a conta do relevo, sem navegador) ----------
function procurar(tipo, quantos = 5) {
  global.self = global; const M = new Function(fs.readFileSync(RAIZ + '/js/mundos.js', 'utf8') + ';return Mundos')(), R = 9556500, S = [.91, .29, .29], T = p => ({ ...M.terra(...p) });
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], nrm = a => { const l = Math.hypot(...a); return a.map(v => v / l); }, cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const achados = [], t0 = Date.now(); if (!['cidade', 'noite', 'serra', 'costa'].includes(tipo)) throw Error('lugar: cidade | noite | serra | costa');
  for (let i = 0; i < 3e6 && Date.now() - t0 < 50000; i++) {
    const y = 1 - 2 * ((i * .6180339887) % 1), a = i * 7.13, r = Math.sqrt(1 - y * y), u = [Math.cos(a) * r, y, Math.sin(a) * r], s = dot(u, S); if (Math.abs(y) > .62 || (tipo === 'noite' ? s > -.12 || s < -.35 : s < .35 || s > .8)) continue;
    const m = T(u), e = nrm(cr([0, 1, 0], u)), n = cr(u, e), at = (A, s, c = 0) => nrm([0, 1, 2].map(k => u[k] + ((e[k] * Math.cos(A) + n[k] * Math.sin(A)) * s + (n[k] * Math.cos(A) - e[k] * Math.sin(A)) * c) / R));
    let conta; // nota de cada rumo
    if (tipo === 'cidade' || tipo === 'noite') { if (!(m.cid > .6 && !m.vila && m.por > .75)) continue; conta = A => { let c = 0; for (let q = -2; q < 9; q++) { const z = T(at(A, q * 200)); if (z.cid > .4) c += z.cid * (.4 + z.por); } return c > 7 ? c : 0; }; }
    else if (tipo === 'serra') { if (!(m.h > 90 && m.h < 700 && m.v > .3)) continue; conta = A => { let hx = 0, lado = 0; for (let q = 0; q < 7; q++) if (T(at(A, q * 150)).h > m.h + 30) return 0; for (const c of [-600, -400, 400, 600]) for (const q of [300, 900]) lado += Math.max(0, T(at(A, q, c)).h - m.h); for (const q of [2500, 4000, 6000]) hx = Math.max(hx, T(at(A, q)).h - m.h); const c = Math.min(hx, 2500) / 400 + Math.min(lado, 5000) / 700; return c > 6 ? c : 0; }; }
    else { if (!(m.v > 0 && m.v < .02 && m.lago < -.1 && m.rio > .1)) continue; conta = A => { let c = 0; for (const q of [0, 300, 600, 900, 1300]) { const x = T(at(A, q, 220)).v; if (x > .01 && x < .2) c++; if (T(at(A, q, -220)).v <= 0) c++; } return c > 8 ? c : 0; }; }
    let b = { c: 0 }; for (let k = 0; k < 8; k++) { const c = conta(k * Math.PI / 4); if (c > b.c) b = { c, A: k * Math.PI / 4 }; } if (b.c) achados.push({ u, ...b });
  }
  achados.sort((a, b) => b.c - a.c); console.log(tipo + ': ' + achados.length + ' achados'); for (const o of achados.slice(0, quantos)) console.log(`{ u: [${o.u.map(v => +v.toFixed(8)).join(', ')}], rumo: ${+o.A.toFixed(4)} }   // nota ${o.c.toFixed(1)}`);
}

// ---------- servidor e página ----------
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const servir = pasta => new Promise(ok => { const s = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = u.startsWith('/@q/') ? path.join(pasta, path.normalize('/' + u.slice(4))) : path.join(RAIZ, path.normalize(u === '/' ? '/index.html' : u)); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TIPOS[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); }); s.listen(0, '127.0.0.1', () => ok(s)); });
const abrir = async () => require('playwright').chromium.launch({ args: ['--use-gl=angle', '--use-angle=' + (process.env.GPU ? 'default' : 'swiftshader'), '--enable-unsafe-swiftshader', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'], handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false }); // GPU=1: usa a placa de vídeo
async function pagina(b, porta, tam, nivel, nome) {
  const p = await (await b.newContext({ viewport: { width: tam[0], height: tam[1] }, locale: op('idioma', 'pt-BR') })).newPage(); let n = 0; p.erros = 0;
  p.on('pageerror', e => { p.erros++; if (n++ < 4) console.log(nome, 'ERRO', String(e.stack || e).slice(0, 300)); }); p.on('console', m => { if (/ERROR|INVALID|Shader/.test(m.text()) && n++ < 4) { p.erros++; console.log(nome, 'GL', m.text().slice(0, 500)); } });
  await p.goto(`http://127.0.0.1:${porta}/index.html?diretor&q=${nivel}`); await p.waitForFunction(() => window.Diretor && Diretor.pronto(), null, { timeout: 90000, polling: 200 }); return p;
}
const jpg = (f, u) => { fs.writeFileSync(f + '.tmp', Buffer.from(u.split(',')[1], 'base64')); fs.renameSync(f + '.tmp', f); };

// um navegador por cena (o Ultra enche a memória) e, se ele cair, recomeça do quadro que faltava
async function gravaCena(porta, R, c, dir, previa) {
  for (let k = 1; ; k++) { const b = await abrir(); try { return await tentaCena(b, porta, R, c, dir, previa); } catch (e) { if (k >= 4 || !/crash|closed|Timeout/i.test(e.message)) throw e; console.log(c.nome, 'caiu (' + e.message.split('\n')[0].slice(0, 60) + '), tentativa', k + 1); } finally { await b.close().catch(() => {}); } }
}
async function tentaCena(b, porta, R, c, dir, previa) {
  const fps = R.fps || 30, N = Math.round(c.dur * fps), pasta = path.join(dir, c.nome), arq = i => path.join(pasta, String(i).padStart(4, '0') + '.jpg'); fs.mkdirSync(pasta, { recursive: true });
  const quer = previa ? [0, N >> 1, N - 1] : [...Array(N).keys()].filter(i => !fs.existsSync(arq(i))); if (!quer.length) return console.log(c.nome, 'já gravada');
  const t0 = Date.now(), tam = previa ? R.tamanho.map(v => Math.round(v * 450 / R.tamanho[0])) : R.tamanho, p = await pagina(b, porta, tam, op('nivel', R.nivel || 'ultra'), c.nome);
  await p.evaluate(async c => { await Diretor.iniciar(); Diretor.cena(c); }, c);
  // o chão, as árvores e as nuvens são feitos em segundo plano: espera parado no começo da cena
  const espera = (previa ? (c.preparo || 12) / 2 : c.preparo || 12) * 1000, t1 = Date.now(); for (let k = 0; k < 30 || Date.now() - t1 < espera; k++) { await p.evaluate(() => Diretor.quadro(0)); await p.waitForTimeout(150); }
  for (let i = -fps; i < -4; i++) { await p.evaluate(([t, d]) => Diretor.quadro(t, false, d), [i / fps, 1000 / fps]); await p.waitForTimeout(20); } // um segundo de voo antes de valer: rastros e câmera já em movimento
  const set = new Set(quer), fim = quer[quer.length - 1]; let q = 0;
  for (let i = -4; i <= fim; i++) { const vale = set.has(i), antes = !vale && !previa && [1, 2, 3, 4].some(k => set.has(i + k)); /* desenha 4 quadros sem guardar antes de cada trecho: borrão de movimento e exposição dependem dos anteriores */ const u = await p.evaluate(([t, f, d]) => Diretor.quadro(t, f, d), [i / fps, vale || antes, 1000 / fps]); if (u && vale) { jpg(previa ? path.join(dir, `previa_${c.nome}_${q++}.jpg`) : arq(i), u); if (!previa && q++ % 15 === 0) console.log(c.nome, i + '/' + N, ((Date.now() - t0) / 1000 | 0) + 's'); } await p.waitForTimeout(previa ? 10 : 40); }
  console.log(c.nome, 'pronta em', ((Date.now() - t0) / 1000 | 0) + 's', 'erros', p.erros); await p.context().close();
}

// ---------- montagem: quadros + letreiros (HTML) + música ----------
async function monta(b, porta, R, dir) {
  const fps = R.fps || 30, dur = R.dur, [W, H] = R.saida || R.tamanho, m = R.musica, wav = path.join(dir, 'musica.wav');
  if (m) { const p = await pagina(b, porta, [300, 300], 'desempenho', 'musica'), r = await p.evaluate(([d, e]) => Diretor.musica(d, e), [dur, m.eventos]); fs.writeFileSync(wav, Buffer.from(r.wav, 'base64')); console.log('música', dur + 's', 'pico', r.pico.toFixed(2), 'erros', p.erros); await p.context().close(); if (!r.pico) throw Error('música saiu muda'); }
  const p = await (await b.newContext({ viewport: { width: (R.tela || [W, H])[0], height: (R.tela || [W, H])[1] }, deviceScaleFactor: W / (R.tela || [W])[0] })).newPage(); await p.goto(`http://127.0.0.1:${porta}/ferramentas/montagem.html`);
  await p.evaluate(R => preparar(R), { ...R, musica: undefined }); const tmp = path.join(dir, '_final'); fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp); const N = Math.round(dur * fps), t0 = Date.now();
  for (let i = 0; i < N; i++) { await p.evaluate(t => mostrar(t), i / fps); await p.screenshot({ path: path.join(tmp, String(i).padStart(5, '0') + '.jpg'), type: 'jpeg', quality: 95 }); }
  await p.context().close(); const mp4 = path.join(dir, R.nome + '.mp4');
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', path.join(tmp, '%05d.jpg'), ...(m ? ['-i', wav] : []), '-vf', 'unsharp=5:5:0.45,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', String(R.crf || 18), '-colorspace', 'bt709', '-movflags', '+faststart', ...(m ? ['-af', `loudnorm=I=-14:TP=-1.2,afade=t=out:st=${dur - (m.some || 1)}:d=${m.some || 1}`, '-ar', '48000', '-c:a', 'aac', '-b:a', '256k', '-shortest'] : []), mp4], { stdio: 'inherit' });
  if (r.status) throw Error('ffmpeg falhou'); fs.rmSync(tmp, { recursive: true, force: true }); console.log('montado em', ((Date.now() - t0) / 1000 | 0) + 's:', mp4, (fs.statSync(mp4).size / 1e6).toFixed(1) + ' MB');
}

(async () => {
  if (tem('procurar')) return procurar(op('procurar'), +(args[args.indexOf('--procurar') + 2] || 5));
  const arq = args.find(a => /\.js(on)?$/.test(a)); if (!arq) { console.log(fs.readFileSync(__filename, 'utf8').split('*/')[0]); process.exit(1); }
  const R = require(path.resolve(arq)), dir = path.resolve(op('saida', path.join(RAIZ, 'gravacoes', R.nome))), quais = op('cenas') && op('cenas').split(','), previa = tem('previa'), cenas = R.cenas.filter(c => c.percurso && (!quais || quais.includes(c.nome))); fs.mkdirSync(dir, { recursive: true });
  const s = await servir(dir), porta = s.address().port; let b;
  try {
    if (!tem('so-montar')) { const f = [...cenas], n = +op('paralelo', previa && op('nivel') && op('nivel') !== 'ultra' ? 2 : 1); await Promise.all(Array.from({ length: n }, async () => { while (f.length) await gravaCena(porta, R, f.shift(), dir, previa); })); }
    b = await abrir(); if (previa) { const fs3 = cenas.flatMap(c => [0, 1, 2].map(k => path.join(dir, `previa_${c.nome}_${k}.jpg`))), col = Math.min(9, fs3.length), w = 240, h = Math.round(w * R.tamanho[1] / R.tamanho[0]); const p = await b.newPage({ viewport: { width: col * w, height: Math.ceil(fs3.length / col) * h } }); await p.setContent(`<body style="margin:0;font-size:0">${fs3.map(f => `<img style="width:${w}px;height:${h}px" src="data:image/jpeg;base64,${fs.readFileSync(f, 'base64')}">`).join('')}`); await p.screenshot({ path: path.join(dir, 'previa.jpg'), type: 'jpeg', quality: 88 }); console.log('folha:', path.join(dir, 'previa.jpg')); }
    else if (!quais || tem('so-montar')) await monta(b, porta, R, dir);
  } finally { if (b) await b.close(); s.close(); }
})().catch(e => { console.error(String(e.stack || e).slice(0, 800)); process.exit(1); });
