// Trailer vertical de 30 s. Batida da música: um acorde por segundo, uma nota a cada 0,25 s; os cortes caem na batida.
const aneis = []; // a música dos anéis: cada anel é uma nota. Começa rala na abertura e a banda entra sozinha (grave, acorde, segunda voz, brilho)
for (let t = 0; t < 2; t += .5) aneis.push({ t, som: 'anel', args: [1] });
[0, 2, 1, 3].forEach((m, i) => { const a = 2 + i * 8; aneis.push({ t: a, som: 'melodia', args: [m] }); for (let t = a; t < Math.min(a + 8, 29); t += .25) aneis.push({ t, som: 'anel', args: [1] }); });
aneis.push({ t: 1.05, som: 'warpIn' }, { t: 17.5, som: 'warpOut' });

module.exports = {
  nome: 'trailer', dur: 30, fps: 30, tamanho: [720, 1280], saida: [720, 1280], tela: [1080, 1920], nivel: 'ultra', musica: { eventos: aneis, some: 1.2 },
  cenas: [
    { nome: 'splash', dur: 2, fundo: '#fefefe' }, // sem percurso: só letreiro
    { nome: 'abertura', dur: 4, percurso: 'mundo', onde: { mundo: 'Terra', dist: 1.9, sol: .75, volta: .4, mira: 2.2 }, rola: [[0, -.25], [4, .3]], cam: [[0, [-7, 4, 6]], [1.6, [-3, 7, 26]], [4, [5, 9, 46]]], olha: [[0, [0, 0, -40]], [4, [0, 6, -60]]] },
    { nome: 'cidade', dur: 2.5, preparo: 75, percurso: 'chao', onde: { u: [0.54984646, -0.12504785, 0.82585223], rumo: 2.3562, vel: 170, alt: [[0, 150], [2.5, 118]] }, clima: 'limpo', rola: [[0, -.3], [1.2, .32], [2.5, -.1]], cam: [[0, [-8, 9, 30]], [2.5, [6, 7, 26]]], olha: [0, -1, -26] },
    { nome: 'cabine', dur: 1.5, preparo: 75, percurso: 'chao', onde: { u: [0.54984646, -0.12504785, 0.82585223], rumo: 2.3562, vel: 170, alt: 105, avanco: 420 }, clima: 'limpo', pessoa: 1, rola: [[0, .28], [1.5, -.3]], cabeca: [[0, [.12, -.04]], [1.5, [-.1, -.06]]] },
    { nome: 'serra', dur: 2.5, preparo: 75, percurso: 'chao', onde: { u: [0.85913844, -0.48846507, 0.15258773], rumo: 1.5708, vel: 220, alt: 130 }, clima: 'limpo', rola: [[0, -.45], [1.3, .4], [2.5, .1]], cam: [[0, [5, 4, 25]], [2.5, [-5, 6, 28]]], olha: [0, 4, -30], fov: [[0, 62], [2.5, 69]] },
    { nome: 'noite', dur: 1.5, preparo: 75, percurso: 'chao', onde: { u: [0.22649978, -0.56854614, -0.79085595], rumo: 0.7854, vel: 190, alt: 130 }, clima: 'limpo', rola: [[0, .2], [1.5, -.3]], cam: [[0, [6, 8, 27]], [1.5, [-2, 8, 27]]], olha: [0, -3, -30] },
    { nome: 'chuva', dur: 2, preparo: 75, percurso: 'chao', onde: { u: [0.78646182, 0.35710626, -0.50393741], rumo: 3.927, vel: 190, alt: 105 }, clima: 'tempestade', eventos: [{ t: .35, faz: 'raio' }, { t: 1.3, faz: 'raio' }], rola: [[0, -.4], [2, .25]], cam: [[0, [-7, 5, 25]], [2, [4, 7, 28]]], olha: [0, 5, -26], fov: 68 },
    { nome: 'nuvens', dur: 1.5, preparo: 60, percurso: 'chao', onde: { u: [0.93306238, -0.30723741, -0.18708224], rumo: 3.1416, vel: 330, alt: [[-1, 1300], [2, 2900]] }, clima: 'limpo', rola: [[0, -.3], [1.5, .8]], cam: [[0, [6, -2, 26]], [1.5, [-5, 3, 26]]], olha: [0, 2, -22], fov: [[0, 66], [1.5, 74]] },
    { nome: 'orbita', dur: 2.5, preparo: 30, percurso: 'mundo', onde: { mundo: 'Terra', dist: 1.022, sol: .95, volta: .9, mira: .02 }, rola: [[0, 0], [1.3, .5], [2.5, .1]], cam: [[0, [-7, 8, 25]], [2.5, [6, 6, 27]]], olha: [0, -4, -40], fov: 66 },
    { nome: 'lua', dur: 2, preparo: 45, percurso: 'mundo', onde: { mundo: 'Lua', dist: 1.03, sol: .8, volta: .3, mira: .12 }, rola: [[0, .4], [2, -.4]], cam: [[0, [6, 5, 27]], [2, [-5, 9, 27]]], olha: [0, -4, -40], fov: 64 },
    { nome: 'marte', dur: 1.5, preparo: 30, percurso: 'mundo', onde: { mundo: 'Marte', dist: 1.7, sol: .6, volta: .3, mira: 1.6 }, rola: [[0, -.5], [1.5, .2]], cam: [[0, [-5, 3, 23]], [1.5, [2, 8, 30]]], olha: [0, 2, -50], fov: 60 },
    { nome: 'jupiter', dur: 1.5, preparo: 30, percurso: 'mundo', onde: { mundo: 'Júpiter', dist: 3, sol: .9, volta: 3.4, mira: 3 }, rola: [[0, 0], [1.5, .5]], cam: [[0, [6, 6, 27]], [1.5, [-5, 6, 28]]], olha: [0, 3, -50], fov: 60 },
    { nome: 'saturno', dur: 5, preparo: 30, percurso: 'mundo', onde: { mundo: 'Saturno', dist: 3.4, sol: .7, volta: .5, mira: 2.6 }, rola: [[0, .6], [2, .1], [5, -.15]], cam: [[0, [6, 3, 22]], [2, [0, 8, 34]], [5, [-3, 14, 70]]], olha: [[0, [0, 3, -50]], [5, [0, 4, -60]]], fov: 60 },
  ],
  transicoes: [{ em: 2, dur: .5 }, { em: 6, dur: .2 }, { em: 14, dur: .12, cor: '#cfe0ff' }, { em: 17.5, dur: .3 }, { em: 20, dur: .15 }, { em: 25, dur: .2 }, { em: 30, tipo: 'preto', dur: .8 }],
  estilo: `
    .c{position:absolute;left:0;right:0;text-align:center}
    .t{font-weight:800;letter-spacing:.13em;margin-right:-.13em;font-size:158px;line-height:1;text-shadow:0 0 50px rgba(90,170,255,.75),0 6px 30px rgba(0,0,0,.6)}
    .s{font-weight:400;letter-spacing:calc(.95em - .35em*var(--k));margin-right:calc(-.95em + .35em*var(--k));font-size:50px;margin-top:26px;color:#cfe6ff;text-shadow:0 0 24px rgba(0,0,0,.9)}
    .p{font-size:40px;letter-spacing:.42em;margin-right:-.42em;color:#9fd0ff;margin-bottom:30px;text-shadow:0 0 20px #000}
    .b{display:inline-block;margin-top:70px;padding:26px 56px;border-radius:99px;background:rgba(8,16,40,.62);border:3px solid rgba(150,205,255,.85);font-size:44px;font-weight:700}
    .u{margin-top:30px;font-size:33px;color:#dcecff;text-shadow:0 0 18px #000,0 0 6px #000}`,
  letreiros: [
    { de: 0, ate: 2, entra: .55, sai: 0, html: '<img src="/img/splash.webp" style="position:absolute;left:50%;top:50%;width:2050px;transform:translate(-50%,-50%) scale(calc(1 + .035*var(--k)))">' },
    { de: 2.9, ate: 6, entra: .7, sai: .25, html: '<div class="c" style="top:15%;transform:scale(calc(1.07 - .07*var(--k)))"><div class="p">ELYSPACE</div><div class="t">ELYTRA</div><div class="s">INFINITO</div></div>' },
    { de: 26.4, ate: 30.1, entra: .6, sai: 0, html: '<div class="c" style="top:13%"><div class="p">ELYSPACE</div><div class="t">ELYTRA</div><div class="s">INFINITO</div></div>' },
    { de: 27.2, ate: 30.1, entra: .5, sai: 0, html: '<div class="c" style="bottom:15%"><div class="b">Jogue grátis no navegador</div><div class="u">christianfelipesf.github.io/Elyspace</div></div>' },
  ],
};
