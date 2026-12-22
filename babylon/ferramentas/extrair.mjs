// Gera src/orig.gen.js a partir dos arquivos do jogo original (../js): o porte usa O MESMO código de relevo, cidades,
// vegetação e os MESMOS shaders. Mudou algo na main? Basta `git merge main` e `npm run build`.
import { copyFileSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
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
// bolha de dobra, eventos do espaço, faíscas, riscos e meteoros: posições em precisão dupla (o espelho converte já em relação à nave)
const f64 = s => s.split('new Float32Array(').join('new Float64Array(');
out += f64(modulo('criaBolha', 'bolha.js', 'THREE, Cena, Utils, Brilho, AudioFX'));
out += f64(modulo('criaFenomenos', 'fenomenos.js', 'THREE, Cena, Utils, Cosmos, Espaco, AudioFX, Boosts, Feedback, Faiscas'));
out += f64(modulo('criaFaiscas', 'particles.js', 'THREE, Cena'));
out += modulo('criaAudioFX', 'audio.js', '');
const cosmos = ler('cosmos.js');
out += f64('export function criaRiscos(THREE, Cena, Utils, CENTRO) {\nconst scene = Cena.scene;\n' + fatia(cosmos, 'const NMET = ', '\n  const contagem') + '\n' + fatia(cosmos, 'const NST = ', '\n  // Estado da dobra') + '\nreturn { streaks, atualizarStreaks, atualizarMeteoros };\n}\n');
{ const r = fatia(utils, 'const Relat = (() => {', 'const troca'), g = a => { const i = r.indexOf(a) + a.length; return r.slice(i, r.indexOf('`', i)); }; // céu comprimido à frente (parede da bolha como lente)
  out += 'export const REL_VS = ' + JSON.stringify(g('const VS = `')) + ', REL_FS = ' + JSON.stringify(g('const FS = `')) + ';\n'; }
mkdirSync(new URL('../dist', import.meta.url), { recursive: true });
mkdirSync(new URL('../dist/gpu', import.meta.url), { recursive: true }); // GLSL → WGSL (WebGPU), sem depender de CDN
for (const f of ['glslang/glslang.js', 'glslang/glslang.wasm', 'twgsl/twgsl.js', 'twgsl/twgsl.wasm']) copyFileSync(new URL('../node_modules/@babylonjs/core/assets/' + f, import.meta.url), new URL('../dist/gpu/' + f.split('/')[1], import.meta.url));
writeFileSync(new URL('../dist/orig.css', import.meta.url), readFileSync(new URL('../../css/style.css', import.meta.url)));
writeFileSync(new URL('../src/orig.gen.js', import.meta.url), out);
console.log('orig.gen.js', (out.length / 1024).toFixed(0) + ' KB');
// página principal do site (raiz): a mesma babylon/index.html com os caminhos ajustados. Edite sempre a de babylon/
const pag = readFileSync(new URL('../index.html', import.meta.url), 'utf8').replaceAll('"dist/', '"babylon/dist/').replace('<link rel="stylesheet"', '<meta name="theme-color" content="#000000"><meta name="mobile-web-app-capable" content="yes"><link rel="apple-touch-icon" href="icons/apple-touch-icon.png"><link rel="manifest" href="manifest.webmanifest">\n<link rel="stylesheet"').replace('<!DOCTYPE html>', '<!DOCTYPE html>\n<!-- GERADO por babylon/ferramentas/extrair.mjs a partir de babylon/index.html · a versão Three.js está em three.html -->');
writeFileSync(new URL('../../index.html', import.meta.url), pag);
