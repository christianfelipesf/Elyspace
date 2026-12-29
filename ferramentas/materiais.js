// INSPETOR DE MATERIAIS na linha de comando: abre materiais.html (sem mundo), mede cada material e fotografa. Leva segundos, não minutos.
//   node ferramentas/foto.js materiais [ultra|medio|desempenho] [grupos: metais,regua,nave,fotos,pecas; pecas:carro olha uma de perto] [semfoto]
// Saída: defeitos (erro/aviso) por grupo e fotos em SAIDA (ou na pasta atual). NUMEROS=1 mostra as medidas · JS="código" roda na página antes · PLACA=nao desenha pelo processador
const http = require('http'), fs = require('fs'), path = require('path');
module.exports = async (nivel = 'ultra', grupos = '', semfoto) => {
  const { chromium } = require('playwright'), RAIZ = path.join(__dirname, '..'), SAI = path.resolve(process.env.SAIDA || '.'), TIPO = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.webp': 'image/webp' }, t0 = Date.now(), seg = () => ((Date.now() - t0) / 1000).toFixed(1) + ' s';
  const srv = http.createServer((a, r) => { const f = path.join(RAIZ, path.normalize(decodeURIComponent(a.url.split('?')[0]))); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type': TIPO[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); }); await new Promise(k => srv.listen(0, '127.0.0.1', k));
  const b = await chromium.launch({ args: process.env.PLACA === 'nao' ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] : ['--no-sandbox', '--ignore-gpu-blocklist'] }); let falhas = 0, erros = 0;
  try {
    const [w, h] = (process.env.VP || '1280x720').split('x').map(Number), p = await b.newPage({ viewport: { width: w, height: h } });
    p.on('pageerror', e => { falhas++; console.log('ERRO JS', (e.stack || e.message).slice(0, 400)); }); p.on('console', m => { if (/ERROR|INVALID|Shader Error/.test(m.text()) && falhas++ < 6) console.log('ERRO GL', m.text().slice(0, 900)); });
    await p.goto(`http://127.0.0.1:${srv.address().port}/materiais.html?q=${nivel}`); await p.waitForFunction(() => window.__pronto, null, { timeout: 45000 }); await p.evaluate(() => { window.__parado = true; });
    console.log('aberto (' + nivel + ') em ' + seg()); if (process.env.JS) console.log(JSON.stringify(await p.evaluate(c => (0, eval)(c), process.env.JS)));
    for (const g of (grupos && grupos !== '-' ? grupos.split(',') : ['metais', 'regua', 'nave', 'fotos', 'pecas'])) {
      if (/^(fotos|pecas)/.test(g) && nivel === 'ultra') { await p.evaluate(() => Inspetor.carregarFotos()); for (let i = 0; i < 400 && !await p.evaluate(() => { Pbr.passo(1); return Inspetor.fotosProntas(); }); i++) await p.waitForTimeout(60); if (!await p.evaluate(() => Inspetor.fotosProntas())) console.log('  as fotos não carregaram: ' + await p.evaluate(() => Pbr.info())); }
      const [gr, foco] = g.split(':'), r = await p.evaluate(g => { Inspetor.abrir(g); return Inspetor.verificar(); }, gr); if (foco) await p.evaluate(n => Inspetor.escolher(n), foco); erros += r.achados.filter(a => a[0] === 'erro').length;
      console.log('\n' + g + ' (' + r.nums.length + ') · ' + seg()); for (const [n, a, t] of r.achados) console.log('  ' + n.toUpperCase() + ' ' + a + ': ' + t); if (!r.achados.length) console.log('  sem defeitos');
      if (process.env.NUMEROS) for (const n of r.nums) console.log('   ', JSON.stringify(n));
      if (!semfoto) { await p.evaluate(() => { for (let i = 0; i < 8; i++) Reflexo.atualizar('terra', new THREE.Vector3(0, 3, 0), []); for (let i = 0; i < 9; i++) Inspetor.quadro(); }); fs.mkdirSync(SAI, { recursive: true }); const f = path.join(SAI, 'materiais_' + nivel + '_' + g.replace(':', '_') + '.jpg');
        const d = await p.evaluate(() => { Inspetor.quadro(); return Cena.ren.domElement.toDataURL('image/jpeg', .9); }); fs.writeFileSync(f, Buffer.from(d.split(',')[1], 'base64')); console.log('  ' + f); }
    }
    console.log('\n' + (erros + falhas ? erros + ' defeito(s), ' + falhas + ' falha(s) de código' : 'nenhum defeito') + ' · ' + seg());
  } finally { await b.close(); srv.close(); } return erros + falhas;
};
