// Bolha de dobra, eventos do espaço (buraco de minhoca, estilingue, vento solar, cinturões de radiação, cometas, tempestade solar,
// chuva de meteoros, flash), faíscas, riscos de dobra e meteoros soltos: tudo código do original, desenhado pelo espelho.
import { THREE } from './tres.js';
import { criarEspelho } from './espelho.js';
import { Utils, Config, criaBolha, criaFenomenos, criaFaiscas, criaRiscos, criaAudioFX } from './orig.gen.js';
import { C } from './config.js';
const { clamp } = Utils;
export function criarFenomenos(scene, NIVEL, { alvos, SOL, J, campos }) {
  const V = () => new THREE.Vector3(), solU = { value: V().set(0, 0, 1) }, E = criarEspelho(scene, solU), AX = criaAudioFX();
  const cam = { position: V(), quaternion: new THREE.Quaternion() }, Cena = { scene: E.cena, cam, lite: matchMedia('(pointer:coarse)').matches || NIVEL === 'desempenho' || NIVEL === 'retro' };
  const solPos = V().set(SOL.p.x, SOL.p.y, SOL.p.z), CENTRO = V();
  const sistemas = alvos.filter(b => b.estrela).map(b => ({ nome: b.SISTEMA.nome, pos: V().set(b.p.x, b.p.y, b.p.z), rEst: b.R, estrela: true, descoberto: false }));
  for (const c of campos) { c.paraLocal = (p, o) => o.set(p.x - SOL.p.x, p.y - SOL.p.y, p.z - SOL.p.z); c.paraMundo = (l, o) => o.set(l.x + SOL.p.x, l.y + SOL.p.y, l.z + SOL.p.z); }
  const Faiscas = criaFaiscas(THREE, Cena), Riscos = criaRiscos(THREE, Cena, Utils, CENTRO);
  const Bolha = criaBolha(THREE, Cena, Utils, { ligado: false, lente() {} }, AX), prot = Bolha.criar({ esc: 1.22, ambar: true, plano: true, giro: -1, ativas: true });
  const F = criaFenomenos(THREE, Cena, Utils, { CENTRO, sistemas, campos }, { solPos, RSOL: C.solR, DSOL: C.UA }, AX, J.Boosts, J.Feedback, Faiscas);
  const P = V(), prev = V(), nose = V(), qN = new THREE.Quaternion(), meia = new THREE.Quaternion(0, 1, 0, 0), sB = { pos: P, q: qN, nose, cam }, sF = { pos: P, prev, nose, corpos: J.corpos }; let tem = false, protK = 0, protOn = false;
  F.atualizar(0, 0, { dia: 0, started: false }); // cria os cometas já, para entrarem no radar
  for (const c of F.cometas) { const p = { x: c.p.x, y: c.p.y, z: c.p.z }; alvos.push({ nome: 'Cometa de gelo', deep: true, tipo: -3, area: true, perto: 900000, R: 60, Rv: 1, cor: '#9fe6ff', mesh: { position: { copyFrom() {} }, scaling: { setAll() {} } }, get p() { p.x = c.p.x; p.y = c.p.y; p.z = c.p.z; return p; } }); }
  return {
    fx: F.fx, estado: F.estado, cometas: F.cometas, reiniciar() { F.reiniciar(); tem = false; }, Bolha, Faiscas, AX, espelho: E, get protK() { return protK; }, get protModo() { return prot.modo; },
    // física: muda pos (salto, batida, vento) e devolve os efeitos. s: { dt, t, fwd, camQ, vel, hiper, corpo, alt, rho, dia, ema, boost, on }
    fisica(pos, s) {
      P.set(pos.x, pos.y, pos.z); if (!tem) { prev.copy(P); tem = true; } nose.set(s.fwd.x, s.fwd.y, s.fwd.z); cam.quaternion.set(s.camQ.x, s.camQ.y, s.camQ.z, s.camQ.w); // só o lado (x) é lido: igual ao da tela
      Object.assign(sF, { speed: s.vel, hiper: s.hiper, P: s.corpo, alt: s.alt, rho: s.rho, started: s.on, dia: s.dia, ema: s.ema, boost: s.boost });
      const f = F.atualizar(s.dt, s.t * 1000, sF); P.addScaledVector(f.push, s.dt); pos.x = P.x; pos.y = P.y; pos.z = P.z; prev.copy(P); return f;
    },
    // desenho, com a câmera do quadro pronta. s: { dt, t, pos, q, fwd, camRel, carga, hiper, vel, cabine, perigo, alt, dia, naTerra }
    desenhar(s) {
      const { dt, t, pos } = s; P.set(pos.x, pos.y, pos.z); nose.set(s.fwd.x, s.fwd.y, s.fwd.z); cam.position.set(pos.x + s.camRel.x, pos.y + s.camRel.y, pos.z + s.camRel.z); qN.set(s.q.x, s.q.y, s.q.z, s.q.w).multiply(meia); // no original o nariz é -z
      solU.value.set(solPos.x - pos.x, solPos.y - pos.y, solPos.z - pos.z).normalize();
      protK += ((s.perigo > .03 ? 1 : 0) - protK) * Math.min(1, 3 * dt); protOn = !s.hiper && (protOn ? protK > .15 : protK > .5);
      Object.assign(sB, { dt, t, fp: s.cabine, carga: -1, hiper: protOn && s.carga < 0 && Bolha.modo === 'parado', frac: .25 }); prot.atualizar(sB);
      Object.assign(sB, { carga: prot.modo === 'parado' ? s.carga : -1, hiper: s.hiper, frac: s.hiper ? clamp(Math.log(Math.max(1, s.vel / 400)) / Math.log(Config.warpVel / 400), 0, 1) : 0 }); Bolha.atualizar(sB);
      const fr = clamp(Math.log(Math.max(1, s.vel / C.cLuz)) / Math.log(Config.warpVel / C.cLuz), 0, 1), dobra = s.hiper && s.vel >= C.cLuz; Riscos.streaks.visible = dobra; if (dobra) { Riscos.streaks.material.opacity = .1 + .4 * fr; Riscos.atualizarStreaks(cam.position, nose, dt, fr); }
      Riscos.atualizarMeteoros(dt, cam.position, s.hiper ? 0 : 1 - s.dia); Faiscas.atualizar(dt); E.quadro(pos);
    },
    estourar() { Bolha.estourar(nose, P); },
  };
}
