'use strict';
/* ============================================================
   MÓDULO: Config — todos os ajustes do jogo num só lugar
   ============================================================ */
const Config = {
  bloco: 2, chunk: 16, raio: 8, mar: 16, anelRaio: 30,
  velBase: 30, velMin: 9, velMax: 180, velMaxEspaco: 220,
  // clima (partículas finas e discretas)
  chuvaQtd: 900, chuvaOp: 0.26, chuvaTam: 0.9,
  neveQtd: 450, neveTam: 0.32, neveOp: 0.6,
  caixaClima: 120,
  // espaço (altitudes em metros)
  atmoFim: 450, orbita: 900, espaco: 1500,
  // fogo de reentrada: filme fino colado na superfície (m) — passar longe não queima
  atmoFogo: 120,
  aneisParaBoost: 5,
  // dobra espacial (velocidade da luz)
  warpVel: 36000000, warpCarga: 1, nSistemas: 5, errante: true, // 4: o Sistema Solar + Trappist, Cygnus e Lyra (binário); errante: planeta sem estrela; nSistemas 1 = só o Solar
  // ESCALA (modelo jogável, geocêntrico):
  // · tamanhos: diâmetros dos planetas, luas e planetas-anões em proporção REAL entre si (Terra R 14 400 u = 6371 km);
  //   o Sol é o maior corpo de longe (R 360 000 u, 25 Terras; o real seria 109);
  // · o Sol fica a 215 raios dele da Terra, como na vida real: visto daqui ele tem 0,53° (o mesmo tamanho da Lua);
  // · planetas em órbita do SOL (heliocêntrico), na ordem real; as órbitas de fora são comprimidas para caber no jogo;
  // · naves e estações: escala humana (a nave tem ~3 u; a estação ~45 u, como a ISS frente a uma nave pequena).
  empuxo: 70, arrasto: .0018, sustent: 2.2,
  terraR: 14400, kmU: 14400 / 6371, escMundo: 6, // escMundo: quanto os mundos cresceram desde a 1ª escala (partidas antigas são convertidas por aqui)
  solR: 360000, solDist: 360000 * 215, // raio do Sol e distância Terra–Sol (1 UA do jogo)
  cLuz: 299792.458 * (14400 / 6371), // velocidade da luz na escala do mapa (≈ 677 600 u/s): abaixo dela vale a relatividade; acima, só a dobra (ficção)
  camLonge: 600000000, // alcance da câmera: enxerga o sistema inteiro e as estrelas vizinhas
};
