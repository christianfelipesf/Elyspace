/* Tira de novo as fotos do MENU (img/menu-*.webp) e a capa do README (img/capa.jpg), com os gráficos atuais, sem abrir janela.
     GPU=1 node ferramentas/capas.js                    tira todas e guarda em gravacoes/capas/ (não mexe no jogo)
     GPU=1 node ferramentas/capas.js cidade,serra       só essas
     node ferramentas/capas.js --usar                   põe no jogo as que estão em gravacoes/capas/ (ou: --usar cidade,serra)
   Precisa de Playwright e ffmpeg, como ferramentas/gravar.js. Guia: docs/GRAVAR.md */
const fs = require('fs'), path = require('path'), http = require('http'), { spawnSync } = require('child_process');
const RAIZ = path.resolve(__dirname, '..'), SAI = path.join(RAIZ, 'gravacoes', 'capas'), args = process.argv.slice(2), usar = args.includes('--usar'), lista = args.find(a => !a.startsWith('--'));
// foto: cena de roteiros/trailer.js, instante dela, quanto a câmera olha para a esquerda (o texto do menu fica à esquerda: a nave vai para a direita)
const FOTOS = { saturno: ['saturno', 2.4, 13], cidade: ['cidade', 1.6, 10], terra: ['abertura', 2.2, 13], serra: ['serra', 1.4, 10], noite: ['noite', .8, 10], jupiter: ['jupiter', 1, 14], cabine: ['cabine', .7, 0], lua: ['lua', 1, 12] };
const CAPA = 'cidade'; // qual delas vira img/capa.jpg
const quais = lista ? lista.split(',') : Object.keys(FOTOS), ruim = quais.filter(n => !FOTOS[n]); if (ruim.length) { console.error('Não conheço: ' + ruim + '. Fotos: ' + Object.keys(FOTOS).join(', ')); process.exit(1); }
fs.mkdirSync(SAI, { recursive: true });
if (usar) { // converte e troca
  const ff = (...a) => { const r = spawnSync('ffmpeg', ['-y', '-v', 'error', ...a], { stdio: 'inherit' }); if (r.status) { console.error('ffmpeg falhou'); process.exit(1); } };
  for (const n of quais) { const de = path.join(SAI, n + '.jpg'); if (!fs.existsSync(de)) { console.log(n, 'não foi tirada: pulei'); continue; }
    ff('-i', de, '-vf', 'scale=1600:900:flags=lanczos', '-c:v', 'libwebp', '-quality', '80', path.join(RAIZ, 'img', `menu-${n}.webp`)); if (n === CAPA) ff('-i', de, '-vf', 'scale=1200:675:flags=lanczos,crop=1200:630', '-q:v', '3', path.join(RAIZ, 'img', 'capa.jpg')); console.log(n, 'no jogo'); }
  process.exit(0);
}
const T = require('./roteiros/trailer.js'), v = (k, t) => { if (!Array.isArray(k) || !Array.isArray(k[0])) return k; let i = 0; while (i < k.length - 2 && t > k[i + 1][0]) i++; const [a, x] = k[i], [b, y] = k[i + 1], u = Math.min(1, Math.max(0, (t - a) / (b - a))); return x.map((p, j) => p + (y[j] - p) * u); };
(async () => {
  const tipo = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }, s = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') u = '/index.html'; fs.readFile(path.join(RAIZ, path.normalize(u)), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': tipo[path.extname(u)] || 'application/octet-stream' }); r.end(d); }); }); await new Promise(ok => s.listen(0, '127.0.0.1', ok));
  const b = await require('playwright').chromium.launch({ args: ['--use-gl=angle', '--use-angle=' + (process.env.GPU ? 'default' : 'swiftshader'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
  try { for (const n of quais) {
    const [cena, t, dx] = FOTOS[n], o = T.cenas.find(c => c.nome === cena), c = { ...o }; if (dx) { const e = v(o.olha, t); c.olha = [e[0] - dx, e[1], e[2]]; }
    const cx = await b.newContext({ viewport: { width: 1920, height: 1080 }, locale: 'pt-BR' }), p = await cx.newPage(); p.on('pageerror', e => console.log(n, 'ERRO', String(e).slice(0, 200)));
    await p.goto(`http://127.0.0.1:${s.address().port}/index.html?diretor&q=ultra`); await p.waitForFunction(() => window.Diretor && Diretor.pronto(), null, { timeout: 60000, polling: 200 });
    await p.evaluate(async c => { await Diretor.iniciar(); if (c.pessoa === 1) { const f = Cabine.atualizar; Cabine.atualizar = (dt, t, st) => { st.anelOk = false; f(dt, t, st); }; } Diretor.cena(c); }, c);
    for (let t0 = Date.now(), seg = o.percurso === 'chao' ? 45 : 8; Date.now() - t0 < seg * 1000;) { await p.evaluate(t => { for (let i = 0; i < 4; i++) Diretor.quadro(t); }, Math.max(0, t - 1)); await p.waitForTimeout(30); } // o mundo carrega aos poucos, um tanto por quadro
    const g = await p.evaluate(t => { let g; for (let i = 30; i >= 0; i--) g = Diretor.quadro(t - i / 30, i < 14); return g; }, t); fs.writeFileSync(path.join(SAI, n + '.jpg'), Buffer.from(g.split(',')[1], 'base64')); console.log(n, 'ok'); await cx.close();
  } } finally { await b.close(); s.close(); }
  console.log('Olhe as fotos em ' + SAI + '. Boas? node ferramentas/capas.js --usar');
})().catch(e => { console.error(String(e.stack).slice(0, 600)); process.exit(1); });
