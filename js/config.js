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
  warpVel: 48000, warpCarga: 1, nSistemas: 4,
  // escala real proporcional (modelo planetário jogável, geocêntrico):
  // diâmetros em proporção real entre si, distâncias em proporção real
  // entre si (1 UA = 4000 u). Tamanhos exagerados ~47x frente às distâncias
  // para os planetas continuarem visitáveis — as RAZÕES são as reais.
  empuxo: 70, arrasto: .0018, sustent: 2.2,
  terraR: 2400, au: 19200, kmU: 2400 / 6371,
};
