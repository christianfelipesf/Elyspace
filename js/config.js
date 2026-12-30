'use strict';
/* ============================================================
   MÓDULO: Config — todos os ajustes do jogo num só lugar
   ============================================================ */
const Config = {
  bloco: 2, chunk: 16, raio: 8, mar: 16, anelRaio: 30,
  // VELOCIDADES em u/s (1 m = 1,5 u; km/h = u/s × 2,4). A Terra tem o tamanho real, então a nave voa como um jato: decola a 150 km/h, cruzeiro 240, foguete 860, espaço 1050.
  // Entre anéis próximos o foguete vai até velAneis (os anéis ficam no mesmo lugar; mais rápido que isso não dá para fazer a curva)
  velBase: 80, velMin: 66, velCruz: 100, velAneis: 230, velSubida: 185, velMax: 360, velMaxEspaco: 440, velVacuo: 900 /* motor espacial, longe do chão e sem ar: 2160 km/h */,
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
  warpVel: 36000000 * 9556500 * 109.2 / 360000, warpCarga: 1, nSistemas: 5, errante: true, // 4: o Sistema Solar + Trappist, Cygnus e Lyra (binário); errante: planeta sem estrela; nSistemas 1 = só o Solar
  // ESCALA (modelo jogável, geocêntrico):
  // · tamanhos: diâmetros dos planetas, luas e planetas-anões em proporção REAL entre si e com a nave (ESCALA REAL: 1 m = 1,5 u; a Terra tem 6371 km de raio);
  //   K: quantas vezes os mundos cresceram desde a escala 3× (R 14 400 u); KD: quantas vezes cresceram o Sol e as distâncias;
  //   o Sol tem 109 Terras de raio, como o de verdade;
  // · o Sol fica a 215 raios dele da Terra, como na vida real: visto daqui ele tem 0,53° (o mesmo tamanho da Lua);
  // · planetas em órbita do SOL (heliocêntrico), na ordem real; as órbitas de fora são comprimidas para caber no jogo;
  // · naves e estações: escala humana (a nave tem ~3 u; a estação ~45 u, como a ISS frente a uma nave pequena).
  empuxo: 70, arrasto: .0018, sustent: 2.2,
  terraR: 9556500, kmU: 1500, escMundo: 6 * 9556500 / 14400, K: 9556500 / 14400, KD: 9556500 * 109.2 / 360000, // escMundo: quanto os mundos cresceram desde a 1ª escala (partidas antigas são convertidas por aqui)
  solR: 9556500 * 109.2, solDist: 9556500 * 109.2 * 215, // raio do Sol e distância Terra–Sol (1 UA do jogo)
  cLuz: 299792.458 * 1500, // velocidade da luz na escala do mapa (≈ 450 milhões de u/s): abaixo dela vale a relatividade; acima, só a dobra (ficção)
  camLonge: 600000000 * 9556500 * 109.2 / 360000, // alcance da câmera: enxerga o sistema inteiro e as estrelas vizinhas
};

// RAIO DE JOGO: os limites de altitude (sair do ar, ligar a dobra, entrar em órbita) foram afinados com a Terra de 14 400 u. Na escala real eles
// continuam os mesmos em u: sair de um mundo não pode levar 600 vezes mais tempo. Corpos pequenos (que não cresceram) usam o próprio raio.
const RJ = R => Math.max(R / Config.K, Math.min(R, 3000));
