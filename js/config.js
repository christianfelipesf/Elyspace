'use strict';
/* ============================================================
   MÓDULO: Config — todos os ajustes do jogo num só lugar
   ============================================================ */
const Config = {
  bloco: 2, chunk: 16, raio: 8, mar: 16, anelRaio: 30,
  velBase: 30, velMin: 9, velMax: 180, velMaxEspaco: 220,
  // clima (partículas finas e discretas)
  chuvaQtd: 650, chuvaOp: 0.26, chuvaTam: 0.9,
  neveQtd: 450, neveTam: 0.32, neveOp: 0.6,
  caixaClima: 120,
  // espaço (altitudes em metros)
  atmoFim: 450, orbita: 900, espaco: 1500,
  // fogo de reentrada: filme fino colado na superfície (m) — passar longe não queima
  atmoFogo: 120,
  aneisParaBoost: 5,
  // dobra espacial (velocidade da luz)
  warpVel: 48000, warpCarga: 1, nSistemas: 6,
  // ESCALA (modelo jogável, geocêntrico):
  // · tamanhos: diâmetros dos planetas, luas e planetas-anões em proporção REAL entre si (Terra R 2400 u = 6371 km);
  //   o Sol é o maior corpo de longe (R 60 000 u, 25 Terras; o real seria 109 — encolhido para caber no céu);
  // · distâncias: comprimidas, mas na ORDEM real e com folga entre as órbitas (nenhum mundo encosta no outro);
  // · naves e estações: escala humana (a nave tem ~3 u; a estação ~45 u, como a ISS frente a uma nave pequena).
  empuxo: 70, arrasto: .0018, sustent: 2.2,
  terraR: 2400, kmU: 2400 / 6371,
  solR: 60000, solDist: 600000, // raio do Sol e raio do caminho dele em volta da Terra (ciclo dia/noite)
  camLonge: 3000000, // alcance da câmera: enxerga o sistema inteiro e as estrelas vizinhas
};
