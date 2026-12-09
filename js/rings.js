'use strict';
/* Anéis — cada mundo tem seu PERFIL: dificuldade (cor do anel) e uma MECÂNICA própria para pegar o anel.
   Cores: ciano NORMAL · amarelo DIFÍCIL · laranja MUITO DIFÍCIL · vermelho EXTREMO · roxo IMPOSSÍVEL.
   Terra = normal. Mecânicas: pisca (só abre em intervalos), pulso (abre/fecha), mov (balança), orbita (anda em círculo),
   gira (inclina como pião), vento (rajadas laterais empurram a nave), vida (o anel se apaga se demorar). */
const Aneis = (() => {
  const { scene } = Cena, RR = Config.anelRaio;
  const geo = new THREE.TorusGeometry(RR - 2, 2.2, 8, 40);
  const CORES = [0x44ddff, 0xffd740, 0xff8a1f, 0xff3b3b, 0xc13bff];
  const CSS = CORES.map(c => '#' + c.toString(16).padStart(6, '0'));
  const NOMES = ['NORMAL', 'DIFÍCIL', 'MUITO DIFÍCIL', 'EXTREMO', 'IMPOSSÍVEL'], PTS = [1, 2, 3, 5, 8];
  const mats = CORES.map(c => [new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .5, fog: false }), new THREE.MeshBasicMaterial({ color: c, fog: false })]);
  const matFechado = new THREE.MeshBasicMaterial({ color: 0x66677a, transparent: true, opacity: .4, fog: false });
  // t: dificuldade · est: manobras · esc: tamanho · amp: abertura das curvas · arc: espaçamento
  // mov: balanço lateral (u) · pulso · pisca · orbita: raio do círculo (u) · gira · vento: força lateral (u/s) · vida: segundos até apagar
  const PERF = {
    Terra: { t: 0, est: ['reto', 'slalom', 'espiral', 'ondas'], esc: 1, amp: 1, arc: 140, desc: 'Terra · NORMAL — anéis fixos, sem pegadinhas' },
    Lua: { t: 0, est: ['ondas', 'espiral'], esc: 1.1, amp: .9, arc: 150, desc: 'Lua · NORMAL — pouca gravidade, anéis em ondas' },
    'Mercúrio': { t: 1, est: ['slalom', 'espiral'], esc: .8, amp: 1.4, arc: 190, pisca: 1, desc: 'Mercúrio · DIFÍCIL — o anel só abre a intervalos: cruze aceso' },
    Marte: { t: 1, est: ['ondas', 'espiral', 'slalom'], esc: .8, amp: 1.3, arc: 170, mov: 45, vento: 6, desc: 'Marte · DIFÍCIL — tempestade de poeira balança os anéis' },
    'Vênus': { t: 2, est: ['ondas', 'slalom'], esc: .7, amp: 1.2, arc: 190, pulso: 1, desc: 'Vênus · MUITO DIFÍCIL — anéis abrem e fecham: mire quando abrir' },
    Saturno: { t: 2, est: ['espiral', 'loop'], esc: .7, amp: 1.3, arc: 200, orbita: 55, desc: 'Saturno · MUITO DIFÍCIL — anéis giram em círculos: antecipe' },
    'Júpiter': { t: 3, est: ['slalom', 'loop', 'espiral'], esc: .55, amp: 1.6, arc: 220, mov: 50, vento: 18, vida: 20, desc: 'Júpiter · EXTREMO — tempestade lateral e anéis que se apagam em 20 s' },
    Urano: { t: 3, est: ['slalom', 'ondas'], esc: .5, amp: 1.8, arc: 220, pulso: 1, gira: 1, desc: 'Urano · EXTREMO — anéis inclinados giram como pião: entre alinhado' },
    Sol: { t: 4, est: ['slalom', 'loop', 'espiral'], esc: .5, amp: 1.8, arc: 300, mov: 80, pisca: 1, vento: 30, vida: 14, desc: 'Sol · IMPOSSÍVEL — calor extremo, vento solar, anéis que piscam e somem em 14 s' },
    Netuno: { t: 4, est: ['slalom', 'loop', 'espiral'], esc: .45, amp: 2, arc: 260, mov: 90, pulso: 1, gira: 1, vento: 26, vida: 12, desc: 'Netuno · IMPOSSÍVEL — vendaval, anéis minúsculos que giram, pulsam e somem em 12 s' },
  };
  const cache = {};
  function perfilDe(c) { // mundos sem perfil fixo (outros sistemas): difícil de verdade, 2 a 4, com perigos sorteados pelo nome
    if (!c) return PERF.Terra;
    if (PERF[c.nome]) return PERF[c.nome];
    const n = String(c.nome || 'x'); if (cache[n]) return cache[n];
    let h = 0; for (let i = 0; i < n.length; i++) h = (h * 31 + n.charCodeAt(i)) >>> 0;
    const t = 2 + h % 3, f = k => (h >> k) & 1;
    return cache[n] = { t, est: ['slalom', 'espiral', 'ondas', 'loop'], esc: [.7, .5, .4][t - 2], amp: 1.3 + .3 * (t - 2), arc: 230,
      mov: 40 + 30 * (t - 2), pulso: t >= 3 ? 1 : 0, pisca: f(1) && t < 4 ? 1 : 0, orbita: f(2) ? 50 : 0, gira: t >= 3 && f(3) ? 1 : 0,
      vento: t >= 3 ? 12 + 8 * (t - 3) : 0, vida: t >= 4 ? 14 : 0, desc: (n || 'Mundo distante') + ' · ' + NOMES[t] + ' — perigos desconhecidos' };
  }
  const lista = [], ultimoP = new THREE.Vector3(), ultimoD = new THREE.Vector3(0, 0, -1);
  const rel = new THREE.Vector3(), eixo = new THREE.Vector3(), np = new THREE.Vector3(), nd = new THREE.Vector3(),
    u0 = new THREE.Vector3(), side = new THREE.Vector3(), up2 = new THREE.Vector3(), pf = new THREE.Vector3(), r2 = new THREE.Vector3(), tv = new THREE.Vector3(), tw = new THREE.Vector3(), dirN = new THREE.Vector3(), dn2 = new THREE.Vector3();
  const api = { corpos: [], nivel: 0, fac: 1, ventoF: 0 };
  let passo = 0, manobra = 'reto', restante = 4, agora = 0, recuperando = false;
  const saindo = []; // anéis em animação de saída
  const piso = (c, d) => api.solo ? api.solo(c, d) : c.R;
  function corpoPerto(p) {
    let b = null, bd = 1e18;
    for (const c of api.corpos) { const d = p.distanceTo(c.mesh.position) - c.R; if (d < bd) { bd = d; b = c; } }
    return b && bd < b.R * 3 ? b : null;
  }
  // cria o anel com os vetores de trabalho (pf, nd, side, up2). Nasce crescendo (atraso em ms permite aparecer em sequência).
  // facil: anel de recuperação, um pouco maior e sem as pegadinhas do mundo (só a cor da dificuldade)
  function emitir(c, pf0, atraso, facil) {
    const m = new THREE.Mesh(geo, mats[pf0.t][0]), esc = pf0.esc * api.fac * (facil ? 1.25 : 1), f = facil ? 0 : 1;
    const uref = c ? pf.clone().sub(c.mesh.position).normalize() : new THREE.Vector3(0, 1, 0); // "para cima" local (radial do mundo)
    const sdv = new THREE.Vector3().crossVectors(dirN, uref); if (sdv.lengthSq() < 1e-4) sdv.copy(side); sdv.normalize();
    const upv = new THREE.Vector3().crossVectors(sdv, dirN).normalize();
    m.position.copy(pf); m.scale.setScalar(.001); m.visible = false; m.lookAt(tv.copy(pf).add(dirN)); scene.add(m);
    lista.push({ m, p: pf.clone(), base: pf.clone(), corpo: c, off: c ? pf.clone().sub(c.mesh.position) : null, dp: new THREE.Vector3(), side: sdv, up: upv, d: dirN.clone(), d0: dirN.clone(), dIn: dirN.clone(), uref,
      jy: facil ? 0 : (Math.random() - .5) * .8, jp: facil ? 0 : (Math.random() - .5) * (Math.random() < .25 ? 1.5 : .7), pd: null, tier: pf0.t, esc, escAtual: esc,
      mov: f * (pf0.mov || 0), pulso: f * (pf0.pulso || 0), pisca: f * (pf0.pisca || 0), orbita: f * (pf0.orbita || 0), gira: f * (pf0.gira || 0), vida: f * (pf0.vida || 0), facil: !!facil, ap0: null, atraso: atraso || 0,
      aberto: true, rest: null, nasc: null, freq: (1 + Math.random() * .6) * (pf0.t >= 4 ? 1.6 : 1), ph: Math.random() * 6.28 });
  }
  // O anel acompanha o caminho: a normal vira a média da direção de chegada e de saída (e ganha uma pequena variação), então
  // os anéis inclinam em curvas, descem/sobem em ondas e ficam virados para cima ou para o lado em loops, como túneis.
  function alinhar(prev, pnew) {
    tv.copy(pnew).sub(prev.base).normalize();
    dn2.copy(prev.dIn).add(tv); if (dn2.lengthSq() < 1e-4) dn2.copy(tv); dn2.normalize();
    dn2.applyAxisAngle(prev.up, prev.jy).applyAxisAngle(prev.side, prev.jp).normalize();
    if (dn2.dot(tv) < .72) dn2.lerp(tv, .5).normalize(); // sem exagero: continua de frente para quem vem pelo caminho
    prev.d0.copy(dn2); prev.d.copy(dn2);
    prev.side.crossVectors(dn2, prev.uref); if (prev.side.lengthSq() < 1e-4) prev.side.set(1, 0, 0); prev.side.normalize();
    prev.up.crossVectors(prev.side, dn2).normalize();
    prev.m.lookAt(tv.copy(prev.p).add(dn2));
  }
  function gerar(atraso) {
    const c = corpoPerto(ultimoP), pf0 = perfilDe(c);
    if (c) {
      rel.copy(ultimoP).sub(c.mesh.position);
      eixo.crossVectors(rel, ultimoD);
      if (eixo.lengthSq() < 1e-6) eixo.set(0, 1, 0); else eixo.normalize();
      const r0 = rel.length();
      np.copy(rel).normalize(); eixo.applyAxisAngle(np, (Math.random() - .5) * .6);
      rel.applyAxisAngle(eixo, (pf0.arc + Math.random() * 70 + api.nivel * 8) / r0);
      u0.copy(rel).normalize(); const pz = piso(c, u0);
      const folga = pf0.orbita ? 40 : 0; // anéis que circulam precisam de mais altura
      rel.setLength(Utils.clamp(r0 + (Math.random() - .5) * 60, pz + 75 + folga, Math.max(pz + 150 + folga, r0 - 250))); // alto demais? os anéis descem em espiral até a faixa de voo
      np.copy(c.mesh.position).add(rel);
      nd.crossVectors(eixo, rel).normalize(); u0.copy(rel).normalize();
    } else {
      nd.copy(ultimoD).add(eixo.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(.35)).normalize();
      np.copy(ultimoP).addScaledVector(nd, 350 + Math.random() * 200); u0.set(0, 1, 0);
    }
    side.crossVectors(nd, u0).normalize(); up2.crossVectors(side, nd).normalize();
    const A = Math.min(170, (55 + api.nivel * 6) * pf0.amp); let a = 0, b = 0; passo++;
    if (manobra === 'slalom') a = (passo % 2 ? 1 : -1) * A;
    else if (manobra === 'espiral') { a = A * Math.cos(passo * 1.2); b = A * Math.sin(passo * 1.2); }
    else if (manobra === 'ondas') b = A * 1.3 * Math.sin(passo * .9);
    else if (manobra === 'loop') { a = A * 1.6 * Math.cos(passo * .8); b = A * 1.6 * Math.sin(passo * .8); }
    pf.copy(np).addScaledVector(side, a).addScaledVector(up2, b);
    for (const k of api.corpos) {
      r2.copy(pf).sub(k.mesh.position);
      { const l2 = r2.length(), mn = piso(k, u0.copy(r2).multiplyScalar(1 / l2)) + 75 + (pf0.orbita ? 40 : 0); if (l2 < mn) pf.copy(k.mesh.position).add(r2.setLength(mn)); }
    }
    const ult = lista.length ? lista[lista.length - 1] : null;
    if (ult) { dirN.copy(pf).sub(ult.base).normalize(); alinhar(ult, pf); } else dirN.copy(nd);
    emitir(c, pf0, atraso, false);
    ultimoP.copy(np); ultimoD.copy(nd);
    if (--restante <= 0) { manobra = pf0.est[(Math.random() * pf0.est.length) | 0]; restante = 5 + ((Math.random() * 4) | 0); passo = 0; }
  }
  function atualizar(t) { // cada anel segue a mecânica do seu mundo
    const s = t * .001; agora = t;
    for (let i = saindo.length - 1; i >= 0; i--) { // anéis apagados somem em sequência (encolhendo e girando)
      const o = saindo[i], q = (t - o.ini) / o.dur;
      if (q >= 1) { scene.remove(o.m); saindo.splice(i, 1); continue; }
      if (q > 0) { o.m.scale.setScalar(Math.max(.001, o.esc * (1 - q) * (1 - q))); o.m.rotation.z += .22; }
    }
    for (let i = 0; i < lista.length; i++) {
      const r = lista[i];
      if (r.corpo) r.base.copy(r.corpo.mesh.position).add(r.off);
      tw.copy(r.p); r.p.copy(r.base);
      if (r.mov) r.p.addScaledVector(r.side, r.mov * Math.sin(s * r.freq + r.ph));
      if (r.orbita) { const w = s * .7 * r.freq + r.ph; r.p.addScaledVector(r.side, r.orbita * Math.cos(w)).addScaledVector(r.up, r.orbita * .5 * Math.sin(w)); }
      r.dp.copy(r.p).sub(tw); r.m.position.copy(r.p);
      if (r.gira) { r.d.copy(r.d0).applyAxisAngle(r.up, Math.sin(s * .8 * r.freq + r.ph) * 1.1); r.m.lookAt(tv.copy(r.p).add(r.d)); }
      r.aberto = r.pisca ? (((s * .4 * r.freq + r.ph) % 1) + 1) % 1 < .55 : true;
      let k = r.pulso ? .6 + .4 * (.5 + .5 * Math.sin(s * 1.2 * r.freq + r.ph * 2)) : 1;
      if (!r.aberto) k *= .8;
      if (i === 0 && r.vida) { // contagem só começa quando ele vira o alvo
        if (r.nasc === null) r.nasc = t; r.rest = r.vida - (t - r.nasc) * .001;
        if (r.rest < 3) k *= 1 + .12 * Math.sin(t * .03);
      } else r.rest = null;
      if (r.ap0 === null) r.ap0 = t + r.atraso; // nascimento: cresce em ~0,28 s depois do atraso
      const ap = Math.min(1, Math.max(0, (t - r.ap0) / 280)); k *= ap * ap * (3 - 2 * ap); r.m.visible = ap > 0;
      r.escAtual = r.esc * k; r.m.scale.setScalar(Math.max(.001, r.escAtual));
    }
  }
  // raio de passagem: anel inclinado "fecha" a abertura vista pela nave
  const raioFator = (r, nose) => { const c = Math.abs(nose.dot(r.d)); return r.escAtual * (r.gira ? Math.max(.45, c) : .78 + .22 * c); };
  function vento(c, t, nose, radial, out) { // rajadas laterais (só mundos com vento)
    const p = perfilDe(c); out.set(0, 0, 0); api.ventoF = 0;
    if (!p.vento) return out;
    const g = .25 + .75 * Math.abs(Math.sin(t * .0006 + c.R) * Math.cos(t * .00037 + 1)), sg = Math.sin(t * .00031 + c.R * .01) > 0 ? 1 : -1;
    out.crossVectors(radial, nose); if (out.lengthSq() < 1e-6) return out.set(0, 0, 0);
    out.normalize().multiplyScalar(p.vento * g * sg); api.ventoF = g; return out;
  }
  function marcar() { lista.forEach((r, i) => { r.m.material = (i === 0 && !r.aberto) ? matFechado : mats[r.tier][i ? 0 : 1]; }); }
  function limpar() { for (const r of lista) scene.remove(r.m); for (const o of saindo) scene.remove(o.m); lista.length = 0; saindo.length = 0; recuperando = false; }
  // apaga TODOS os anéis em sequência (do mais próximo ao mais distante)
  function apagarTudo() {
    for (let i = 0; i < lista.length; i++) { const r = lista[i]; saindo.push({ m: r.m, esc: Math.max(r.escAtual, r.esc * .3), ini: agora + i * 90, dur: 320 }); }
    lista.length = 0; recuperando = false;
  }
  // errou/perdeu a cadeia: apaga tudo e põe UM anel novo bem à frente, na linha de voo. Ao passar nele, a cadeia é gerada em sequência.
  function recuperar(pos, nose, vel, speed) {
    apagarTudo();
    const dir = vel && vel.lengthSq() > 4 ? tv.copy(vel).normalize() : tv.copy(nose).normalize();
    nd.copy(dir); np.copy(pos).addScaledVector(dir, Utils.clamp((speed || 60) * 1.5, 170, 420));
    const c = corpoPerto(np), pf0 = perfilDe(c);
    if (c) { // nunca nasce dentro do chão: sobe até a faixa de voo
      rel.copy(np).sub(c.mesh.position); const l = rel.length() || 1; u0.copy(rel).multiplyScalar(1 / l);
      const minR = piso(c, u0) + 75 + (pf0.orbita ? 40 : 0); if (l < minR) np.copy(c.mesh.position).addScaledVector(u0, minR);
    } else u0.set(0, 1, 0);
    side.crossVectors(nd, u0); if (side.lengthSq() < 1e-6) side.set(1, 0, 0); side.normalize(); up2.crossVectors(side, nd).normalize();
    pf.copy(np); dirN.copy(nd); emitir(c, pf0, 0, true);
    ultimoP.copy(np); ultimoD.copy(nd); manobra = 'reto'; restante = 3; passo = 0; recuperando = true;
  }
  // anel acertado: sai da lista; se era o anel de recuperação, nasce a cadeia inteira à frente (em sequência), senão só repõe um
  function consumir(r) {
    scene.remove(r.m); lista.shift();
    if (recuperando) { recuperando = false; for (let i = 0; lista.length < 6; i++) gerar(i * 140); } else gerar(0);
  }
  function reiniciar(pos, vel) {
    limpar(); ultimoP.copy(pos); manobra = 'reto'; restante = 3; passo = 0;
    if (vel && vel.lengthSq() > 1) ultimoD.copy(vel).normalize();
    for (let i = 0; lista.length < 6; i++) gerar(i * 110);
  }
  return Object.assign(api, { lista, gerar, reiniciar, limpar, apagarTudo, recuperar, consumir, apagando: () => saindo.length > 0, atualizar, marcar, perfilDe, mats, matFechado, NOMES, PTS, CSS, RR, raioFator, vento });
})();
