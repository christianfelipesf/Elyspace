'use strict';
/* Anéis — cada mundo tem seu PERFIL: dificuldade (cor do anel) e uma MECÂNICA própria para pegar o anel.
   Sistema Solar: todos os planetas ciano NORMAL (relaxado), só o Sol laranja DIFÍCIL. Cada SISTEMA distante tem cor e jeito de pegar
   anéis EXCLUSIVOS (todos os planetas dele seguem o mesmo padrão).
   Mundos INVOCADOS (Semente): cada um sorteia a própria dificuldade (NORMAL a EXTREMO) pelo nome; o mesmo mundo é sempre igual.
   NENHUM anel se mexe (ficava difícil demais). O desafio vem de: esc (tamanho), arc (distância), amp (curvas), incl (inclinação fixa),
   varia (um grande, um pequeno), pisca (só abre em intervalos), vida (apaga se demorar), vento (rajadas empurram a nave). */
const Aneis = (() => {
  const { scene } = Cena, RR = Config.anelRaio;
  const geo = new THREE.TorusGeometry(RR - 2, 2.2, 8, 40);
  const ALVO = 0xffd740, CORES = [0x44ddff, 0xff9324, 0xff4a3b, 0xc04dff]; // no Fácil, amarelo é só do PRÓXIMO anel, em todos os mundos
  const CSS = CORES.map(c => '#' + c.toString(16).padStart(6, '0'));
  const NOMES = ['NORMAL', 'DIFÍCIL', 'MUITO DIFÍCIL', 'EXTREMO'], PTS = [1, 3, 4, 6];
  // ultra: o anel grava alfa negativo na imagem; é a marca para a água (traco.js) não refletir o marcador
  const marca = m => { if (Cena.ultra && !Cena.coarse) { m.blending = THREE.CustomBlending; m.blendSrc = m.transparent ? THREE.SrcAlphaFactor : THREE.OneFactor; m.blendDst = m.transparent ? THREE.OneMinusSrcAlphaFactor : THREE.ZeroFactor; m.blendSrcAlpha = THREE.OneFactor; m.blendDstAlpha = THREE.ZeroFactor; m.blendEquationAlpha = THREE.ReverseSubtractEquation; m.color.multiplyScalar(1.3); /* luz própria: passa de 1 e ganha halo */ } return m; };
  // a marca só vale na imagem intermediária. Quando o Ultra desenha direto na tela (efeitos desligados por falta de força), ela furava a tela: anel preto
  const semMarca = (r, cena, cam, geo, m) => { if (m.blending !== THREE.CustomBlending) return; const tela = r.getRenderTarget() === null; m.blendEquationAlpha = tela ? THREE.AddEquation : THREE.ReverseSubtractEquation; m.blendSrcAlpha = tela ? THREE.ZeroFactor : THREE.OneFactor; m.blendDstAlpha = tela ? THREE.OneFactor : THREE.ZeroFactor; };
  const matsDe = c => [marca(new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .5, fog: false })), marca(new THREE.MeshBasicMaterial({ color: c, fog: false }))];
  const mats = CORES.map(matsDe), matAlvo = matsDe(ALVO)[1];
  const corNova = c => { CORES.push(c); CSS.push('#' + c.toString(16).padStart(6, '0')); mats.push(matsDe(c)); return CORES.length - 1; }; // cor de sistema distante (índice em CORES/CSS/mats)
  // FECHADO não escurece nem fica transparente (passava batido): fica igual ao anel-alvo, sólido. O HUD avisa ✖ FECHADO.
  // t: dificuldade · est: manobras · esc: tamanho · amp: abertura das curvas · arc: espaçamento
  // incl: inclinação fixa (rad) · varia: quanto os pequenos encolhem (0..1) · pisca: fração do tempo aberto · vento: força lateral (u/s) · vida: segundos até apagar
  const VAZIO = { incl: 0, varia: 0, pisca: 0, vento: 0, vida: 0 };
  const PERF = { // jogo para relaxar: todos os mundos são NORMAIS (anéis grandes, sem pegadinhas); só o Sol é DIFÍCIL
    Terra: { t: 0, est: ['reto', 'slalom', 'espiral', 'ondas'], esc: 1.1, amp: 1, arc: 140, desc: 'Terra · NORMAL — anéis fixos, sem pegadinhas' },
    Lua: { t: 0, est: ['ondas', 'espiral'], esc: 1.15, amp: .9, arc: 150, desc: 'Lua · NORMAL — pouca gravidade, anéis em ondas' },
    'Mercúrio': { t: 0, est: ['slalom', 'espiral'], esc: 1.1, amp: 1, arc: 150, desc: 'Mercúrio · NORMAL — rocha e calor, anéis fixos' },
    Marte: { t: 0, est: ['ondas', 'espiral', 'slalom'], esc: 1.1, amp: 1, arc: 150, desc: 'Marte · NORMAL — mundo de poeira, anéis fixos' },
    'Vênus': { t: 0, est: ['ondas', 'slalom'], esc: 1.1, amp: 1, arc: 150, desc: 'Vênus · NORMAL — nuvens douradas, anéis fixos' },
    Saturno: { t: 0, est: ['espiral', 'ondas'], esc: 1.15, amp: 1, arc: 155, desc: 'Saturno · NORMAL — anéis fixos em espiral' },
    'Júpiter': { t: 0, est: ['slalom', 'ondas', 'espiral'], esc: 1.15, amp: 1, arc: 155, desc: 'Júpiter · NORMAL — gigante de gás, anéis fixos' },
    Urano: { t: 0, est: ['slalom', 'ondas'], esc: 1.1, amp: 1, arc: 150, desc: 'Urano · NORMAL — mundo gelado, anéis fixos' },
    Netuno: { t: 0, est: ['slalom', 'espiral', 'ondas'], esc: 1.1, amp: 1, arc: 155, desc: 'Netuno · NORMAL — mundo azul, anéis fixos' },
    Sol: { t: 1, est: ['slalom', 'ondas', 'espiral'], esc: 1, amp: 1.1, arc: 180, vento: 6, desc: 'Sol · DIFÍCIL — calor e vento solar, anéis grandes' },
  };
  for (const k in PERF) PERF[k].ci = PERF[k].t; // Sistema Solar: ciano (t 0) ou laranja (Sol, t 1)
  // Sistemas distantes: cada um com COR e MECÂNICA exclusivas, iguais para todos os seus planetas (todos NORMAIS, anéis grandes)
  const SIS = {
    Trappist: { cor: 0xb06bff, nome: 'violetas', mec: { varia: .3 }, txt: 'alternam grande e pequeno' },
    Cygnus: { cor: 0x4dff9a, nome: 'verdes', mec: { incl: .4 }, txt: 'vêm inclinados' },
    Errante: { cor: 0x9fb4d9, nome: 'prateados', mec: { incl: .25, est: ['ondas', 'espiral'] }, txt: 'vêm inclinados no vazio' },
    Kepler: { cor: 0xff4fd8, nome: 'magenta', mec: { pisca: .55 }, txt: 'piscam: passe quando abertos' },
    Lyra: { cor: 0xff8a4a, nome: 'âmbar', mec: { vento: 8 }, txt: 'têm vento lateral' },
    Vega: { cor: 0xf5f7ff, nome: 'brancos', mec: { est: ['oito', 'ondas'] }, txt: 'desenham um oito' },
    'Órion': { cor: 0xff6b6b, nome: 'coral', mec: { est: ['espiral', 'loop'] }, txt: 'formam redemoinhos' },
    'Hélios': { cor: 0x9dff3d, nome: 'lima', mec: { varia: .25, est: ['oito', 'slalom'] }, txt: 'mudam de tamanho em curvas' },
    'Éridanus': { cor: 0x3dffe8, nome: 'turquesa', mec: { vento: 6, incl: .25 }, txt: 'vêm inclinados e com vento' },
  };
  // Mundos invocados: base de cada dificuldade + quantas pegadinhas (sempre paradas) ela sorteia
  const NIVEIS = [
    { esc: 1.15, amp: 1, arc: 150, n: 0 },
    { esc: 1, amp: 1.12, arc: 170, n: 1, incl: .3, varia: .22, vida: 24 },
    { esc: .88, amp: 1.22, arc: 190, n: 2, incl: .4, varia: .26, vida: 19, pisca: .72 },
    { esc: .78, amp: 1.32, arc: 210, n: 3, incl: .5, varia: .3, vida: 15, pisca: .62 },
  ], ESTS = ['slalom', 'espiral', 'ondas', 'oito', 'loop'], TXT = { incl: 'inclinados', varia: 'grande e pequeno', vida: 'apagam se demorar', pisca: 'passe quando abertos' };
  function invocado(c) {
    let h = 7; for (let i = 0; i < c.nome.length; i++) h = Math.imul(h ^ c.nome.charCodeAt(i), 16777619) >>> 0;
    const rnd = () => { h = h + 0x6D2B79F5 >>> 0; let x = Math.imul(h ^ h >>> 15, 1 | h); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; }, tira = l => l.splice(Math.floor(rnd() * l.length), 1)[0];
    const q = rnd(), t = q < .27 ? 0 : q < .55 ? 1 : q < .8 ? 2 : 3, N = NIVEIS[t], v = .95 + rnd() * .1, es = ESTS.slice(0, t > 1 ? 5 : 4), op = Object.keys(TXT).filter(k => N[k]), tx = [];
    const p = { ...VAZIO, fixo: .8, /* encolhe pouco com a pontuação: senão todas as dificuldades acabariam iguais */ t, ci: t, est: [tira(es), tira(es)], esc: N.esc * v, amp: N.amp, arc: N.arc + rnd() * 30 };
    for (let i = 0; i < N.n; i++) { const k = tira(op); p[k] = N[k]; tx.push(TXT[k]); }
    p.desc = c.nome + ' · ' + NOMES[t] + ' — anéis ' + (tx.join(', ') || 'grandes, sem pegadinhas'); return p;
  }
  // DIFICULDADE escolhida em Opções › Jogo (api.dif). Fácil é o perfil do mundo como ele é; as outras encolhem o anel, abrem as curvas, inclinam e alternam o tamanho. Nenhuma faz anel se mexer
  const DIF = [{ esc: 1, amp: 1, arc: 1, incl: 0, varia: 0 }, { esc: .8, amp: 1.3, arc: 1.12, incl: .22, varia: .12 }, { esc: .64, amp: 1.65, arc: 1.25, incl: .4, varia: .2 }], difD = () => DIF[api.dif] || DIF[0];
  // cada dificuldade tem a sua cor: a do próximo anel e a da fila (no Fácil, a fila é da cor do mundo). Médio laranja, Difícil vermelho
  const hex = c => '#' + c.toString(16).padStart(6, '0'); DIF[0].alvo = hex(ALVO); DIF[0].mat = matAlvo; DIF[0].ci = -1; for (const [i, a, f] of [[1, 0xff8a1f, 0xffd0a0], [2, 0xff2f2f, 0xff9ab0]]) { DIF[i].alvo = hex(a); DIF[i].mat = matsDe(a)[1]; DIF[i].ci = corNova(f); }
  const ciDe = p => difD().ci < 0 ? p.ci : difD().ci;
  const cache = {};
  function perfilDe(c) {
    if (!c) return api.rumo && api.rumo.p ? api.rumo.perf : PERF.Terra;
    if (PERF[c.nome]) return PERF[c.nome];
    if (c.criado) return cache['*' + c.nome] || (cache['*' + c.nome] = invocado(c));
    if (!c.sistema) return cache.padrao || (cache.padrao = { t: 0, ci: 0, est: ['slalom', 'espiral', 'ondas'], esc: 1.1, amp: 1, arc: 155, ...VAZIO, desc: (c.nome || 'Mundo') + ' · NORMAL — anéis ciano, tranquilos' }); // Sistema Solar sem perfil próprio (Ceres, Plutão, Éris…): padrão ciano
    const sn = c.sistema; if (cache[sn]) return cache[sn];
    let h = 0; for (let i = 0; i < sn.length; i++) h = (h * 31 + sn.charCodeAt(i)) >>> 0;
    h ^= h >>> 15; h = Math.imul(h, 2246822507) >>> 0; h ^= h >>> 13; h = Math.imul(h, 3266489909) >>> 0; h ^= h >>> 16;
    const S = SIS[sn] || { cor: new THREE.Color().setHSL((h % 360) / 360, .85, .6).getHex(), nome: 'coloridos', mec: { incl: .3 }, txt: 'vêm inclinados' };
    return cache[sn] = Object.assign({ t: 0, cor: S.cor, ci: corNova(S.cor), est: ['slalom', 'espiral', 'ondas'], esc: 1.1, amp: 1, arc: 155, ...VAZIO,
      desc: sn + ' · NORMAL — anéis ' + S.nome + ' que ' + S.txt }, S.mec);
  }
  const ultC = { c: null, off: new THREE.Vector3() }; // o fim da fila anda junto com o mundo: guardado parado no espaço, o anel seguinte nascia a milhares de u dali nos mundos de órbita rápida
  const prender = c => { ultC.c = c; if (c) ultC.off.copy(ultimoP).sub(c.mesh.position); };
  const lista = [], ultimoP = new THREE.Vector3(), ultimoD = new THREE.Vector3(0, 0, -1);
  const rel = new THREE.Vector3(), eixo = new THREE.Vector3(), np = new THREE.Vector3(), nd = new THREE.Vector3(),
    u0 = new THREE.Vector3(), side = new THREE.Vector3(), up2 = new THREE.Vector3(), pf = new THREE.Vector3(), r2 = new THREE.Vector3(), tv = new THREE.Vector3(), tw = new THREE.Vector3(), dirN = new THREE.Vector3(), dn2 = new THREE.Vector3();
  const api = { corpos: [], dif: 0, nivel: 0, fac: 1, sim: false /* modo simulador: anéis maiores, bem mais longe um do outro e em curvas abertas, para uma nave que precisa de espaço para virar */, ventoF: 0, ventoX: 0, rumo: null, seca: false, baixo: false /* missão: rumo { c, d } leva a cadeia até a direção d do mundo c; { p, perf } até um ponto do espaço; baixo: rente ao chão */ };
  let gAnt = 1e9, nEm = 0, passo = 0, manobra = 'reto', restante = 4, agora = 0, recuperando = false;
  const saindo = [], passados = []; // anéis em animação de saída
  const piso = (c, d) => api.solo ? api.solo(c, d) : c.R;
  function corpoPerto(p) {
    let b = null, bd = 1e18;
    for (const c of api.corpos) { const d = p.distanceTo(c.mesh.position) - c.R; if (d < bd) { bd = d; b = c; } }
    return b && bd < b.R * 3 ? b : null;
  }
  // cria o anel com os vetores de trabalho (pf, nd, side, up2). Nasce crescendo (atraso em ms permite aparecer em sequência).
  // facil: anel de recuperação, um pouco maior e sem as pegadinhas do mundo (só a cor da dificuldade)
  function emitir(c, pf0, atraso, facil) {
    const m = new THREE.Mesh(geo, mats[ciDe(pf0)][0]), f = facil ? 0 : 1, f0 = api.sim ? 0 : f, D = difD(), esc = Math.max(.5, pf0.esc * (facil ? (1 + D.esc) / 2 : D.esc) * (api.sim ? 1.7 : 1) * (1 - f0 * Math.max(pf0.varia || 0, D.varia) * (++nEm & 1)) * Math.max(api.fac, api.sim ? 1 : pf0.fixo || 0) * (facil ? 1.25 : 1) * (api.assiste === false ? 1 : api.ajuda || 1)), li = Math.random() < .5 ? -1 : 1, iv = Math.random() < .4, inc = f0 * Math.max(pf0.incl || 0, D.incl) * li; /* nunca menor que .5: a nave precisa caber com folga */ m.onBeforeRender = semMarca;
    const uref = c ? pf.clone().sub(c.mesh.position).normalize() : new THREE.Vector3(0, 1, 0); // "para cima" local (radial do mundo)
    const sdv = new THREE.Vector3().crossVectors(dirN, uref); if (sdv.lengthSq() < 1e-4) sdv.copy(side); sdv.normalize();
    const upv = new THREE.Vector3().crossVectors(sdv, dirN).normalize();
    m.position.copy(pf); m.scale.setScalar(.001); m.visible = false; m.name = 'guia'; m.lookAt(tv.copy(pf).add(dirN)); scene.add(m);
    lista.push({ m, p: pf.clone(), base: pf.clone(), corpo: c, off: c ? pf.clone().sub(c.mesh.position) : null, dp: new THREE.Vector3(), side: sdv, up: upv, d: dirN.clone(), d0: dirN.clone(), dIn: dirN.clone(), uref,
      jy: f0 * (Math.random() - .5) * .4, jp: f0 * (Math.random() - .5) * .4, iy: iv ? 0 : inc, ip: iv ? inc : 0, pd: null, tier: pf0.t, ci: ciDe(pf0), esc, escAtual: esc,
      pisca: f * (pf0.pisca || 0), vida: f * (pf0.vida || 0) * (api.sim ? 2 : 1), facil: !!facil, ap0: null, atraso: atraso || 0,
      aberto: true, rest: null, nasc: null, freq: 1 + Math.random() * .6, ph: Math.random() * 6.28 });
  }
  // O anel acompanha o caminho: a normal vira a média da direção de chegada e de saída (e ganha uma pequena variação), então
  // os anéis inclinam em curvas, descem/sobem em ondas e ficam virados para cima ou para o lado em loops, como túneis.
  function alinhar(prev, pnew) {
    tv.copy(pnew).sub(prev.base).normalize();
    dn2.copy(prev.dIn).add(tv); if (dn2.lengthSq() < 1e-4) dn2.copy(tv); dn2.normalize();
    dn2.applyAxisAngle(prev.up, prev.jy).applyAxisAngle(prev.side, prev.jp).normalize();
    if (dn2.dot(tv) < .9) dn2.lerp(tv, .75).normalize(); // no máx. ~25° fora do caminho: o anel nunca fica de lado para quem vem por ele
    if (prev.iy || prev.ip) dn2.applyAxisAngle(prev.up, prev.iy).applyAxisAngle(prev.side, prev.ip).normalize(); // inclinação do mundo: fixa, até ~30°
    prev.d0.copy(dn2); prev.d.copy(dn2);
    prev.side.crossVectors(dn2, prev.uref); if (prev.side.lengthSq() < 1e-4) prev.side.set(1, 0, 0); prev.side.normalize();
    prev.up.crossVectors(prev.side, dn2).normalize();
    prev.m.lookAt(tv.copy(prev.p).add(dn2));
  }
  // devolve false quando a cadeia já chegou à base da missão: depois do destino não nasce mais nenhum anel
  // rumo.falta: anéis que a missão ainda pede. Se a base está mais perto do que eles, a cadeia dá uma volta antes de ir para ela
  function gerar(atraso) {
    if (api.seca) return false; // fora da zona: os anéis que já existem ficam até a nave passar, mas não nasce outro
    if (ultC.c) ultimoP.copy(ultC.c.mesh.position).add(ultC.off);
    const c = corpoPerto(ultimoP), pf0 = perfilDe(c), rm = api.rumo, longe = (!api.sim ? 1 : api.baixo ? 2.2 : 3.2) * difD().arc, base = c && rm && rm.c === c ? rm : null; let vira = !!base, calma = 1; if (base && rm.quieto && !lista.length) return false; /* passou o último perto da base: acabou */
    if (base) { const g = tw.copy(ultimoP).sub(c.mesh.position).normalize().angleTo(rm.d) * ultimoP.distanceTo(c.mesh.position), f = Math.max(0, (rm.falta || 0) - lista.length); if (!f && (g < 230 || g < 460 && g > gAnt - 40)) return false; gAnt = g; /* o último fica quase em cima da base (menos se a curva não deixar chegar mais perto) */ vira = !f || g > f * (pf0.arc + 35 + (api.sim ? 0 : api.nivel * 8)) * longe * .85; if (g < 900) calma = .3; else if (rm.manso) calma = .4; }
    let solta = false; if (c && rm && rm.alvo) { nd.copy(rm.alvo).sub(ultimoP).normalize(); solta = nd.dot(u0.copy(ultimoP).sub(c.mesh.position).normalize()) > .12; }
    if (solta) { // o próximo mundo já está acima do horizonte: os anéis sobem direto para ele, virando aos poucos
      const an = ultimoD.angleTo(nd); if (an > .4) { eixo.crossVectors(ultimoD, nd); if (eixo.lengthSq() < 1e-6) eixo.copy(u0); nd.copy(ultimoD).applyAxisAngle(eixo.normalize(), .4); }
      np.copy(ultimoP).addScaledVector(nd, (260 + Math.random() * 90) * (api.sim ? 1.6 : 1)); rel.copy(np).sub(c.mesh.position); const l = rel.length(), mn = piso(c, u0.copy(rel).multiplyScalar(1 / l)) + 75; if (l < mn) np.copy(c.mesh.position).addScaledVector(u0, mn); calma = .3;
    } else if (c) {
      rel.copy(ultimoP).sub(c.mesh.position);
      eixo.crossVectors(rel, ultimoD);
      if (eixo.lengthSq() < 1e-6) eixo.set(0, 1, 0); else eixo.normalize();
      const r0 = rel.length();
      np.copy(rel).normalize(); const alvoD = rm && rm.alvo ? r2.copy(rm.alvo).sub(c.mesh.position).normalize() : vira ? rm.d : null; if (alvoD && alvoD.angleTo(np) * r0 > 200) { // vira aos poucos para a base (no máximo ~35° por anel: nunca nasce um anel atrás da nave)
        tw.crossVectors(np, alvoD); if (tw.lengthSq() > 1e-14) { /* em mundo de tamanho real, 3 mil u são .0003 rad: com o limite antigo a fila nunca virava para a base */ tw.normalize(); const g = Math.atan2(tv.crossVectors(eixo, tw).dot(np), eixo.dot(tw)); eixo.applyAxisAngle(np, Utils.clamp(g, -.6, .6) + (Math.random() - .5) * .3 * calma); }
      } else eixo.applyAxisAngle(np, (Math.random() - .5) * (api.sim ? .35 : .6));
      rel.applyAxisAngle(eixo, (pf0.arc + Math.random() * 70 + (api.sim ? 0 : api.nivel * 8)) * longe / r0);
      u0.copy(rel).normalize(); const pz = piso(c, u0);
      if (api.baixo) rel.setLength(Utils.clamp(r0, pz + 40, Math.max(pz + 62, r0 - 250))); else if (rm && rm.alvo) rel.setLength(Math.max(r0 + 70, pz + 75)); /* a caminho do espaço: sobe enquanto dá a volta */ else rel.setLength(Utils.clamp(r0 + (Math.random() - .5) * 60, pz + 75, Math.max(pz + 150, r0 - (r0 - c.R < 1300 ? 130 : 250)))); // alto demais? os anéis descem em espiral até a faixa de voo
      np.copy(c.mesh.position).add(rel);
      nd.crossVectors(eixo, rel).normalize(); u0.copy(rel).normalize();
    } else {
      if (api.rumo && api.rumo.p) { nd.copy(api.rumo.p).sub(ultimoP).normalize(); ultimoD.lerp(nd, .16); }
      nd.copy(ultimoD).add(eixo.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(.35)).normalize();
      np.copy(ultimoP).addScaledVector(nd, (350 + Math.random() * 200) * (api.sim ? 1.5 : 1)); u0.set(0, 1, 0);
    }
    side.crossVectors(nd, u0).normalize(); up2.crossVectors(side, nd).normalize();
    const A = Math.min(170, (55 + (pf0.fixo ? Math.min(api.nivel, 3) : api.nivel) * 6) * pf0.amp); let a = 0, b = 0; passo++;
    if (manobra === 'slalom') a = (passo % 2 ? 1 : -1) * A;
    else if (manobra === 'espiral') { a = A * Math.cos(passo * 1.2); b = A * Math.sin(passo * 1.2); }
    else if (manobra === 'ondas') b = A * 1.3 * Math.sin(passo * .9);
    else if (manobra === 'oito') { a = A * 1.2 * Math.sin(passo * .8); b = A * .7 * Math.sin(passo * 1.6); }
    else if (manobra === 'loop') { a = A * 1.6 * Math.cos(passo * .8); b = A * 1.6 * Math.sin(passo * .8); }
    if (api.baixo && c) { a *= .8; b = 0; } if (api.sim) { a *= .6; b *= .6; } { const k = calma * difD().amp; a *= k; b *= k; }
    pf.copy(np).addScaledVector(side, a).addScaledVector(up2, b);
    for (const k of api.corpos) {
      r2.copy(pf).sub(k.mesh.position);
      { const l2 = r2.length(), mn = piso(k, u0.copy(r2).multiplyScalar(1 / l2)) + (api.baixo ? 40 : 75); if (l2 < mn) pf.copy(k.mesh.position).add(r2.setLength(mn)); }
    }
    const ult = lista.length ? lista[lista.length - 1] : null;
    if (c && ult) { let falta = 0; for (const t of api.sim ? [.25, .5, .75] : [.35, .7]) { r2.copy(ult.base).lerp(pf, t).sub(c.mesh.position); const l = r2.length(); falta = Math.max(falta, (piso(c, u0.copy(r2).multiplyScalar(1 / l)) + (api.baixo ? 30 : 45) - l) / t); } if (falta > 0) pf.addScaledVector(u0.copy(pf).sub(c.mesh.position).normalize(), Math.min(falta, 450)); } // nenhuma serra entre um anel e o próximo
    if (ult) { dirN.copy(pf).sub(ult.base).normalize(); alinhar(ult, pf); } else dirN.copy(nd);
    emitir(c, pf0, atraso, false);
    ultimoP.copy(np); ultimoD.copy(nd); prender(c);
    if (--restante <= 0) { manobra = pf0.est[(Math.random() * pf0.est.length) | 0]; restante = 5 + ((Math.random() * 4) | 0); passo = 0; }
    return true;
  }
  function atualizar(t) { // o anel fica parado em relação ao mundo dele; aqui só abre/fecha, conta o tempo e nasce
    const s = t * .001; agora = t;
    for (let i = saindo.length - 1; i >= 0; i--) { // anéis apagados somem em sequência (encolhendo e girando)
      const o = saindo[i], q = (t - o.ini) / o.dur;
      if (q >= 1) { scene.remove(o.m); saindo.splice(i, 1); continue; }
      if (q > 0) { o.m.scale.setScalar(Math.max(.001, o.esc * (1 - q) * (1 - q))); o.m.rotation.z += .22; }
    }
    for (let i = passados.length - 1; i >= 0; i--) { const { r, t: t0 } = passados[i], c = Cena.cam; if (r.corpo) r.m.position.copy(r.corpo.mesh.position).add(r.off);
      tw.copy(r.m.position).sub(c.position); if (tw.dot(tv.set(0, 0, -1).applyQuaternion(c.quaternion)) < 0 || t - t0 > 700) { scene.remove(r.m); passados.splice(i, 1); } }
    for (let i = 0; i < lista.length; i++) {
      const r = lista[i];
      if (r.corpo) r.base.copy(r.corpo.mesh.position).add(r.off);
      tw.copy(r.p); r.p.copy(r.base);
      r.dp.copy(r.p).sub(tw); /* só o andar do próprio mundo */ r.m.position.copy(r.p);
      r.aberto = r.pisca ? (((s * .4 * r.freq + r.ph) % 1) + 1) % 1 < r.pisca : true;
      let k = 1;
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
  const raioFator = (r, nose) => { const c = Math.abs(nose.dot(r.d)); return r.escAtual * (.85 + .15 * c); };
  function vento(c, t, nose, radial, out) { // rajadas laterais (só mundos com vento)
    const p = perfilDe(c), fv = p.vento + api.ventoX; out.set(0, 0, 0); api.ventoF = 0;
    if (!(fv > 0)) return out;
    const g = .25 + .75 * Math.abs(Math.sin(t * .0006 + c.R) * Math.cos(t * .00037 + 1)), sg = Math.sin(t * .00031 + c.R * .01) > 0 ? 1 : -1;
    out.crossVectors(radial, nose); if (out.lengthSq() < 1e-6) return out.set(0, 0, 0);
    out.normalize().multiplyScalar(fv * g * sg); api.ventoF = g; return out;
  }
  function marcar() { lista.forEach((r, i) => { r.m.material = i ? mats[r.ci][0] : difD().mat; }); } // o próximo é sempre sólido e da cor da dificuldade (amarelo no Fácil), aberto ou fechado
  function limpar() { for (const r of lista) scene.remove(r.m); for (const o of saindo) scene.remove(o.m); for (const o of passados) scene.remove(o.r.m); passados.length = 0; lista.length = 0; saindo.length = 0; recuperando = false; }
  // apaga TODOS os anéis em sequência (do mais próximo ao mais distante)
  function apagarTudo() {
    for (let i = 0; i < lista.length; i++) { const r = lista[i]; saindo.push({ m: r.m, esc: Math.max(r.escAtual, r.esc * .3), ini: agora + i * 90, dur: 320 }); }
    lista.length = 0; recuperando = false;
  }
  // errou/perdeu a cadeia: apaga tudo e põe a fila inteira de novo: o primeiro bem à frente, na linha de voo, e os outros dele em diante, em sequência
  function recuperar(pos, nose, vel, speed) {
    apagarTudo(); if (api.rumo && api.rumo.quieto) return; // já na base: nada de anel novo depois do destino
    const dir = vel && vel.lengthSq() > 4 ? tv.copy(vel).normalize() : tv.copy(nose).normalize();
    nd.copy(dir); np.copy(pos).addScaledVector(dir, api.sim ? Utils.clamp((speed || 60) * 3, 420, 900) : Utils.clamp((speed || 60) * 1.5, 170, 420));
    const c = corpoPerto(np), pf0 = perfilDe(c);
    if (c) { // nunca nasce dentro do chão: sobe até a faixa de voo
      rel.copy(np).sub(c.mesh.position); const l = rel.length() || 1; u0.copy(rel).multiplyScalar(1 / l);
      const minR = piso(c, u0) + 75; if (l < minR) np.copy(c.mesh.position).addScaledVector(u0, minR);
    } else u0.set(0, 1, 0);
    side.crossVectors(nd, u0); if (side.lengthSq() < 1e-6) side.set(1, 0, 0); side.normalize(); up2.crossVectors(side, nd).normalize();
    pf.copy(np); dirN.copy(nd); emitir(c, pf0, 0, true);
    ultimoP.copy(np); ultimoD.copy(nd); prender(c); manobra = 'reto'; restante = 3; passo = 0; for (let i = 1; lista.length < 6 && gerar(i * 110); i++); recuperando = lista.length < 2;
  }
  // perdeu um anel, mas o seguinte ainda está à frente: só o perdido some, o resto da fila fica onde está
  function pular(pos, nose) {
    const n = lista[1]; if (!n) return false; tv.copy(n.p).sub(pos); const d = tv.length(); if (d < 70 || d > (api.sim ? 2000 : 1100) || tv.dot(nose) < .45 * d) return false;
    const r = lista.shift(); saindo.push({ m: r.m, esc: Math.max(r.escAtual, r.esc * .3), ini: agora, dur: 320 }); recuperando = false; while (lista.length < 6 && gerar(0)); return true;
  }
  // fila presa da missão: não nasce outra na frente da nave. temProximo: dá para seguir do seguinte · perder: o primeiro some e a fila continua dali
  const temProximo = (pos, nose) => { const n = lista[1]; if (!n) return false; tv.copy(n.p).sub(pos); const d = tv.length(); return d >= 70 && d <= (api.sim ? 2000 : 1100) && tv.dot(nose) >= .45 * d; };
  function perder() { const r = lista.shift(); if (!r) return; saindo.push({ m: r.m, esc: Math.max(r.escAtual, r.esc * .3), ini: agora, dur: 320 }); recuperando = false; for (let i = 0; lista.length < 6 && gerar(i * 110); i++); }
  // o primeiro ficou para trás fora da zona: some sozinho, sem erro
  function soltar() { const r = lista.shift(); if (r) saindo.push({ m: r.m, esc: Math.max(r.escAtual, r.esc * .3), ini: agora, dur: 320 }); }
  // anel acertado: sai da lista; a fila volta a ter seis (se estava curta, em sequência)
  function consumir(r) {
    lista.shift(); passados.push({ r, t: agora }); // continua à vista até a câmera, que vem atrás da nave, atravessar também: sumir na hora era um clarão amarelo de um quadro
    const seq = recuperando || lista.length < 4; recuperando = false; for (let i = 0; lista.length < 6 && gerar(seq ? i * 140 : 0); i++);
  }
  function reiniciar(pos, vel) {
    limpar(); ultimoP.copy(pos); ultC.c = null; manobra = 'reto'; restante = 3; passo = 0;
    if (vel && vel.lengthSq() > 1) ultimoD.copy(vel).normalize();
    if (api.rumo && api.rumo.quieto) return; for (let i = 0; lista.length < 6 && gerar(i * 110); i++);
  }
  Object.defineProperty(api, 'ALVO', { get: () => difD().alvo });
  return Object.assign(api, { lista, gerar, reiniciar, limpar, apagarTudo, recuperar, pular, temProximo, perder, soltar, consumir, apagando: () => saindo.length > 0, atualizar, marcar, perfilDe, mats, NOMES, PTS, CSS, RR, raioFator, vento });
})();
