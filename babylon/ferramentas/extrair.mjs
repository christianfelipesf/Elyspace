// Gera src/orig.gen.js a partir dos arquivos do jogo original (../js): o porte usa O MESMO código de relevo, cidades,
// vegetação e os MESMOS shaders. Mudou algo na main? Basta `git merge main` e `npm run build`.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const ler = f => readFileSync(new URL('../../js/' + f, import.meta.url), 'utf8').replace(/^'use strict';/, '');
const fatia = (s, a, b, incl = 0) => { const i = s.indexOf(a), j = s.indexOf(b, i + a.length); if (i < 0 || j < 0) throw new Error('extrair: marcador sumiu do original: ' + (i < 0 ? a : b)); return s.slice(i, j + incl); };
const modulo = (nome, arq, args) => `export function ${nome}(${args}) {\n${ler(arq)}\nreturn ${nome.replace('cria', '')};\n}\n`;
const space = ler('space.js'), game = ler('game.js'), utils = ler('utils.js');
const glsl = (s, a) => { const i = s.indexOf(a); if (i < 0) throw new Error('extrair: ' + a); const f = s.indexOf('fragmentShader: `', i) + 17; return s.slice(f, s.indexOf('`', f)); };
let out = '// GERADO por ferramentas/extrair.mjs — não editar à mão\n';
out += 'export const Utils = (() => {' + fatia(utils, 'const Utils = (() => {', '})();', 5).slice('const Utils = (() => {'.length) + '\n';
out += modulo('criaPlanetas', 'planetas.js', 'THREE, Cena, Utils, Relat');
out += modulo('criaPaisagem', 'paisagem.js', 'THREE, Cena, Utils, Planetas');
out += 'export const FS_DOMO = ' + JSON.stringify(glsl(space, 'const domo = new THREE.Mesh')) + ';\n';
out += 'export const FS_SOL = ' + JSON.stringify(glsl(space, 'const solMesh = new THREE.Mesh')) + ';\n';
out += 'export function partida(V, Espaco, CE, Planetas, Config) {\n' + fatia(game, 'const spawnDir = V(', '\n  escolherSpawn();') + '\nescolherSpawn(); return { dir: spawnDir, rumo: spawnRumo };\n}\n';
out += ler('config.js').replace('const Config =', 'export const Config =') + '\n';
out += modulo('criaAneis', 'rings.js', 'THREE, Cena, Utils, Config');
out += modulo('criaBoosts', 'boosts.js', 'AudioFX, Config');
out += modulo('criaFeedback', 'feedback.js', 'THREE');
out += modulo('criaPoeira', 'poeira.js', 'THREE, Cena, Utils');
out += modulo('criaClima', 'weather.js', 'THREE, Cena, Utils, Config');
const heroi = ler('heroi.js');
out += 'export function criaFogo(THREE) {\n' + fatia(heroi, 'const VSF = ', '\n  const matsFogo') + '\nreturn { fogoMat, gChama };\n}\n';
mkdirSync(new URL('../dist', import.meta.url), { recursive: true });
writeFileSync(new URL('../dist/orig.css', import.meta.url), readFileSync(new URL('../../css/style.css', import.meta.url)));
writeFileSync(new URL('../src/orig.gen.js', import.meta.url), out);
console.log('orig.gen.js', (out.length / 1024).toFixed(0) + ' KB');
