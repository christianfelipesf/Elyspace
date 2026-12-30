// MODELO PARA COPIAR (guia: docs/GRAVAR-FACIL.md). 6 s, 3 cenas. Troque só o que tem comentário "TROQUE".
module.exports = {
  nome: 'simples',                    // TROQUE: nome da pasta e do vídeo (sem espaço nem acento)
  dur: 6,                             // soma dos "dur" das cenas
  fps: 30, nivel: 'ultra',
  tamanho: [720, 1280], saida: [720, 1280], tela: [1080, 1920], // em pé (celular). Deitado: [1280, 720], [1280, 720], [1920, 1080]
  musica: { eventos: Array.from({ length: 20 }, (_, i) => ({ t: i * .25, som: 'anel', args: [1] })), some: 1 },
  cenas: [ // aparecem nesta ordem. TROQUE: lugares ("onde") e durações
    { nome: 'cidade', dur: 2, preparo: 75, percurso: 'chao', onde: { u: [0.31317619, 0.26395614, 0.91227618], rumo: 4.7124, vel: 170, alt: 130 }, clima: 'limpo', rola: [[0, -.3], [2, .2]], cam: [[0, [-6, 8, 30]], [2, [5, 7, 26]]], olha: [0, -1, -26] },
    { nome: 'serra', dur: 2, preparo: 75, percurso: 'chao', onde: { u: [0.85913844, -0.48846507, 0.15258773], rumo: 1.5708, vel: 220, alt: 130 }, clima: 'limpo', rola: [[0, -.4], [2, .3]], cam: [[0, [5, 4, 25]], [2, [-5, 6, 28]]], olha: [0, 4, -30], fov: 64 },
    { nome: 'saturno', dur: 2, preparo: 30, percurso: 'mundo', onde: { mundo: 'Saturno', dist: 3.4, sol: .7, volta: .5, mira: 2.6 }, rola: [[0, .4], [2, 0]], cam: [[0, [5, 4, 24]], [2, [0, 9, 38]]], olha: [0, 3, -50], fov: 60 },
  ],
  transicoes: [{ em: 2, dur: .15 }, { em: 4, dur: .25 }, { em: 6, tipo: 'preto', dur: .6 }], // "em": segundo do corte
  estilo: '.t{position:absolute;left:0;right:0;top:46%;text-align:center;font-weight:800;font-size:150px;letter-spacing:.13em;color:#fff;text-shadow:0 0 50px rgba(90,170,255,.75),0 6px 30px rgba(0,0,0,.6)}',
  letreiros: [{ de: 4.4, ate: 6, entra: .4, sai: .3, html: '<div class="t">ELYTRA</div>' }], // TROQUE: texto e segundos
};
