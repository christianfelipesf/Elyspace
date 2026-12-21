// Escala do mundo — mesmos números do jogo em Three.js (js/config.js).
// Terra R 2400 u = 6371 km · Sol R 60 000 u a 215 raios solares (1 UA do jogo) · naves em escala humana.
export const C = {
  terraR: 2400,
  kmU: 2400 / 6371,                 // unidades do jogo por km
  solR: 60000,
  UA: 60000 * 215,                  // distância Terra–Sol
  cLuz: 299792.458 * (2400 / 6371), // velocidade da luz em u/s (≈ 112 900)
  warpVel: 6000000,                 // dobra (ficção)
  velMin: 9, velMax: 180, velMaxEspaco: 220, velBase: 30,
  LIM: 2e5,                         // além disso o corpo vira "impostor": mesma direção, mais perto, escala reduzida
};
export const KM = 1 / C.kmU;
export const fmtKm = u => { const km = u * KM; return km >= 1e6 ? (km / 1e6).toFixed(km >= 1e7 ? 0 : 1).replace('.', ',') + ' mi km' : km >= 1000 ? Math.round(km / 1000) + ' mil km' : Math.round(km) + ' km'; };
export const fmtLuz = u => { const s = u * KM / 299792.458; return s < 1 ? '<1 s' : s < 90 ? Math.round(s) + ' s' : s < 5400 ? Math.round(s / 60) + ' min' : s < 172800 ? (s / 3600).toFixed(1).replace('.', ',') + ' h' : s < 3.15e7 * 2 ? Math.round(s / 86400) + ' dias' : (s / 3.156e7).toFixed(1).replace('.', ',') + ' anos'; };
