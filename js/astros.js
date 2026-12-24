'use strict';
/* ============================================================
   MÓDULO: Astros — quem ilumina este lugar
   Compara Sol, estrelas dos outros sistemas (e companheiras), buraco negro (disco de acreção), pulsar, quasar e anã branca:
   vale o que manda mais luz até aqui. Dele saem a direção e a cor da luz na nave, as sombras do path tracing e o clarão na lente.
   No ultra os que brilham de verdade passam do branco comum (luz HDR), e assim ganham halo e ofuscam.
   ============================================================ */
const Astros = (() => {
  const C = (r, g, b) => new THREE.Color(r, g, b), lista = [];
  // ref: distância em que a luz vale 1 (a do Sol na Terra) · raio: tamanho da fonte · veu: quanto ofusca a lente · f: brilho do momento
  const por = (nome, pos, ref, raio, cor, veu, f) => lista.push({ nome, pos, ref, raio, cor, veu, f, pot: 0, d: 0 });
  por('Sol', Espaco.solPos, Espaco.DSOL, Espaco.RSOL, C(1, .957, .878), 1);
  const suave = c => c.clone().lerp(C(1, 1, 1), .35), hdr = (m, k) => { if (Cena.ultra && m && m.color) m.color.multiplyScalar(k); };
  for (const s of Cosmos.sistemas) if (s.estrela) {
    por(s.nome, s.pos, s.rEst * 215, s.rEst, suave(s.estrela.material.color), 1);
    if (s.bin) por(s.nome + ' B', s.bin.pos, s.bin.r2 * 200, s.bin.r2, suave(s.bin.mesh.material.color), 1);
  }
  for (const o of Profundo.objetos) {
    if (o.tipo === 'buraco') por(o.nome, o.pos, o.Rh * 40, o.Rh * 8, C(1, .66, .36), .3); // a luz vem do disco; o centro continua preto
    if (o.tipo === 'quasar') { por(o.nome, o.pos, o.R * 60, o.R * 3, C(.86, .93, 1), 1); hdr(o.nucleo.material, 2.2); hdr(o.disco.material, 1.8); }
    if (o.tipo === 'pulsar') { por(o.nome, o.pos, o.R * .3, o.R * .01, C(.7, .86, 1), .8, () => o.nucleo.material.opacity); hdr(o.nucleo.material, 2.2); }
    if (o.corLuz) por(o.nome, o.pos, o.luzRef, o.luzRaio, C(...o.corLuz), 1);
    if (o.tipo === 'planetaria') por(o.nome, o.pos, o.R * .4, o.R * .008, C(.85, .93, 1), .7);
  }
  let atual = lista[0];
  return {
    lista, get atual() { return atual; },
    // chamado uma vez por quadro, com a posição da câmera
    escolher(p) {
      let m = null; for (const a of lista) { a.d = Math.max(a.raio, p.distanceTo(a.pos)); a.pot = Math.pow(a.ref / a.d, .7) * (a.f ? a.f() : 1); if (!m || a.pot > m.pot) m = a; } // quadrado da distância, comprimido como a câmera faz ao se ajustar
      atual = m; return m;
    },
    // estrelas dos sistemas: o jogo usa a cor delas nos menus, então o reforço entra só no primeiro quadro
    acender() { if (!Cena.ultra) return; for (const s of Cosmos.sistemas) if (s.estrela) { hdr(s.estrela.material, 1.8); if (s.bin) hdr(s.bin.mesh.material, 1.8); } this.acender = () => {}; },
  };
})();
