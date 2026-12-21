// Dados do Sistema Solar (mesmos do jogo original): diâmetro em km, órbita em UA do jogo, inclinação, tipo de superfície e cores.
// tipo: 0 oceânico (Terra) · 1 rochoso · 2 gasoso (faixas) · 3 gelo.  atm: [altura da atmosfera em u, densidade 0..1, cor do ar]
import { C } from './config.js';
const KU = C.kmU;
export const SUN_DIR = [0.55, 0.0, 0.835]; // direção Terra → Sol (plano da eclíptica)
const h = (r, g, b) => [r / 255, g / 255, b / 255];
export const LISTA = [
  { nome: 'Terra', tipo: 0, diam: 12742, centro: true, atm: [1400, 1, h(70, 140, 255)], cor: '#7fd0ff' },
  { nome: 'Lua', tipo: 1, diam: 3474, terra: 384400, inc: 5, A: h(110, 110, 115), B: h(170, 170, 176), cor: '#dfe6ee' },
  { nome: 'Mercúrio', tipo: 1, diam: 4879, ua: 0.387, inc: 7, A: h(122, 106, 90), B: h(176, 154, 128), cor: '#c9a06a' },
  { nome: 'Vênus', tipo: 2, diam: 12104, ua: 0.723, inc: 3.4, A: h(216, 180, 106), B: h(240, 216, 144), C: h(216, 190, 120), atm: [2200, 1, h(230, 190, 100)], cor: '#e8c25a' },
  { nome: 'Marte', tipo: 1, diam: 6779, ua: 1.38, inc: 1.9, A: h(154, 74, 42), B: h(208, 120, 60), atm: [900, 0.25, h(255, 150, 90)], cor: '#ff7a3c' },
  { nome: 'Ceres', tipo: 1, diam: 940, ua: 1.7, inc: 10, A: h(106, 106, 106), B: h(154, 154, 154), cor: '#9a9a9a' },
  { nome: 'Júpiter', tipo: 2, diam: 139820, ua: 2.05, inc: 1.3, A: h(200, 138, 82), B: h(240, 220, 192), C: h(168, 84, 47), cor: '#e09a4e' },
  { nome: 'Saturno', tipo: 2, diam: 116460, ua: 2.4, inc: 2.5, A: h(216, 191, 136), B: h(242, 228, 184), C: h(184, 154, 96), anel: [1.25, 2.3], cor: '#e8cf8a' },
  { nome: 'Urano', tipo: 2, diam: 50724, ua: 2.75, inc: 0.8, A: h(143, 224, 234), B: h(184, 240, 244), C: h(160, 230, 240), cor: '#7fd4ff' },
  { nome: 'Netuno', tipo: 2, diam: 49244, ua: 3.05, inc: 1.8, A: h(58, 98, 216), B: h(106, 142, 255), C: h(80, 120, 235), cor: '#4e7dff' },
  { nome: 'Plutão', tipo: 3, diam: 2377, ua: 3.35, inc: 17, A: h(184, 154, 128), B: h(232, 216, 196), cor: '#d9c3a5' },
  { nome: 'Éris', tipo: 3, diam: 2326, ua: 3.6, inc: 25, A: h(216, 216, 224), B: h(244, 244, 250), cor: '#e8e8f0' },
  { nome: 'Fobos', tipo: 1, diam: 22, pai: 'Marte', orb: 9376, A: h(90, 80, 74), B: h(130, 118, 108), cor: '#b8a89a' },
  { nome: 'Deimos', tipo: 1, diam: 12, pai: 'Marte', orb: 23463, A: h(110, 98, 88), B: h(150, 136, 122), cor: '#b8a89a' },
  { nome: 'Io', tipo: 1, diam: 3643, pai: 'Júpiter', orb: 421700, A: h(200, 170, 60), B: h(240, 224, 130), cor: '#f0d860' },
  { nome: 'Europa', tipo: 3, diam: 3122, pai: 'Júpiter', orb: 671000, A: h(190, 170, 140), B: h(235, 225, 210), cor: '#e8dcc8' },
  { nome: 'Ganimedes', tipo: 1, diam: 5268, pai: 'Júpiter', orb: 1070000, A: h(110, 100, 90), B: h(170, 160, 150), cor: '#b0a898' },
  { nome: 'Calisto', tipo: 1, diam: 4821, pai: 'Júpiter', orb: 1883000, A: h(70, 62, 54), B: h(120, 108, 96), cor: '#8c8070' },
  { nome: 'Titã', tipo: 2, diam: 5150, pai: 'Saturno', orb: 1222000, A: h(210, 150, 60), B: h(235, 185, 90), C: h(200, 140, 50), atm: [300, 0.8, h(230, 150, 60)], cor: '#e0a040' },
];

// Posições em DUPLA precisão (números do JS): a Terra fica na origem; planetas giram em torno do Sol; a Lua em torno da Terra.
export function criarPosicoes() {
  const sol = { x: SUN_DIR[0] * C.UA, y: SUN_DIR[1] * C.UA, z: SUN_DIR[2] * C.UA };
  const out = { sol, corpos: [] };
  let terra = null;
  LISTA.forEach((L, k) => {
    const R = L.diam / 2 * KU;
    let p;
    if (L.centro) { p = { x: 0, y: 0, z: 0 }; terra = p; }
    else if (L.pai) { const P = out.corpos.find(c => c.nome === L.pai).p, a = 0.7 + k * 1.9, r = L.orb * KU; p = { x: P.x + Math.cos(a) * r, y: P.y + Math.sin(a * 0.5) * r * 0.05, z: P.z + Math.sin(a) * r }; }
    else if (L.terra) { const a = 1.3, r = L.terra * KU, i = (L.inc || 0) * Math.PI / 180; p = { x: terra.x + Math.cos(a) * r, y: terra.y + Math.sin(i) * Math.sin(a) * r, z: terra.z + Math.sin(a) * r * Math.cos(i) }; }
    else { const a = 1 + (k * 2.39996) % 4.3, r = L.ua * C.UA, i = (L.inc || 0) * Math.PI / 180; p = { x: sol.x + Math.cos(a) * r, y: sol.y + Math.sin(i) * Math.sin(a) * r, z: sol.z + Math.sin(a) * r * Math.cos(i) }; }
    out.corpos.push(Object.assign({}, L, { R, p }));
  });
  return out;
}
