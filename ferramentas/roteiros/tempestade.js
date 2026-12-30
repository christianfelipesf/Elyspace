// Cena da tempestade do trailer de 15 s (v426): 2 s, chuva forte e dois raios à frente da nave. Sozinha: node ferramentas/gravar.js ferramentas/roteiros/tempestade.js
// Em outro roteiro: const { cena } = require('./tempestade.js'), e ponha 'cena' na lista (dur e eventos podem mudar)
// raio à frente da nave, do alto ao chão e dentro do quadro (o do jogo cai em qualquer lado)
const RAIO = `(() => { const C = Espaco.terra.position, k = Cena.cam, f = new THREE.Vector3(0, 0, -1).applyQuaternion(k.quaternion), l = new THREE.Vector3(1, 0, 0).applyQuaternion(k.quaternion), v = new THREE.Vector3(); for (let i = 0; i < 200; i++) { const o = k.position.clone().addScaledVector(f, 2100).addScaledVector(l, 330).sub(C).normalize(); Raios.cair(k.position, C, Config.terraR, f, () => {}, o); v.copy(Raios.golpe.p).project(k); if (Raios.golpe.toca && v.z < 1 && v.x > .1 && v.x < .7) break; } })()`;
// fim de tarde, debaixo da nuvem grossa: o clarão manda na luz da cena
const ESCURO = 'Espaco.acertarHora(new THREE.Vector3(0.78646182, 0.35710626, -0.50393741), 16.4)';
const cena = { nome: 'tempestade', dur: 2, preparo: 60, calma: true, passaros: false, veloc: 260, percurso: 'chao', onde: { u: [0.78646182, 0.35710626, -0.50393741], rumo: 3.927, vel: 190, alt: 105 }, clima: 'tempestade', eventos: [{ t: -1, js: ESCURO }, { t: .06, js: RAIO }, { t: 1.2, js: RAIO }],
  rola: [[0, -.3], [2, .2]], cam: [[0, [-6, 3, 26]], [2, [3, 4, 28]]], olha: [0, 9, -30], fov: 72 };
module.exports = { nome: 'tempestade', dur: 2, fps: 30, tamanho: [720, 1280], nivel: 'ultra', cenas: [cena], transicoes: [], letreiros: [], estilo: '', cena, RAIO, ESCURO };
