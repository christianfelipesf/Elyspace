'use strict';
/* ============================================================
   MÓDULO: Utils — ruído procedural e relevo da base de lançamento
   ============================================================ */
const Utils = (() => {
  function hash(x, z) {
    let n = Math.imul(x, 374761393) + Math.imul(z, 668265263) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  function vn(x, z) {
    const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz,
      u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
    const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const suave = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  return { hash, vn, clamp, lerp, suave };
})();

const Paleta = {
  AREIA: [.85, .8, .5], FUNDO_MAR: [.55, .5, .35], GRAMA: [.36, .66, .24],
  TERRA: [.45, .31, .19], PEDRA: [.5, .5, .53], NEVE: [.95, .97, 1],
  DESERTO: [.9, .78, .45], SAVANA: [.65, .65, .28], FLORESTA: [.17, .45, .18],
  CIDADE: [[.36, .36, .4], [.62, .42, .28], [.55, .6, .68], [1, .35, .05], [.22, .18, .18], [.85, .2, .2]],
  PISTA: [.42, .44, .48],
};

const Mundo_Gen = (() => {
  const B = Config.bloco, SEA = Config.mar;
  let FC = 0;
  // Base de lançamento: ilha suave no meio do oceano, sem biomas nem cidades.
  // O jogo é sobre sair da Terra para o espaço, não sobre o chão.
  function base(x, z) {
    const d = Math.hypot(x, z);
    const relevo = Utils.vn(x * .01 + 7, z * .01 + 7) * 4 + Utils.vn(x * .03, z * .03) * 2;
    // Ilha circular (~260 blocos de raio) com pista plana no centro
    const ilha = Utils.suave(260, 120, d);
    let h = SEA - 6 + ilha * (10 + relevo);
    if (d < 60) h = SEA + 8; // pátio da base: plano para decolar
    else if (d < 90) h = Math.max(h, SEA + 6); // pista estendida
    return Math.floor(h);
  }
  const tcache = new Map();
  function H(x, z) {
    FC = 0;
    return base(x, z);
  }
  // Chão da base: concreto na pista, grama fora, areia na borda, fundo do mar.
  function cor(h, fc, wx, wz) {
    if (h < SEA) return Paleta.FUNDO_MAR;
    if (h <= SEA + 1) return Paleta.AREIA;
    const d = Math.hypot(wx, wz);
    if (d < 90) return Paleta.PISTA;
    if (d < 110) return Paleta.AREIA;
    return Paleta.GRAMA;
  }
  const alturaBloco = (x, z) => H(Math.floor(x / B), Math.floor(z / B));
  const flagCidade = () => FC;
  return { H, cor, alturaBloco, flagCidade, SEA, B };
})();
