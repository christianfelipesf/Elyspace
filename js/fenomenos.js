'use strict';
/* ============================================================
   MÓDULO: Fenômenos — buraco de minhoca, bolsões de universo, estilingue gravitacional,
   vento solar, cinturões de radiação, cometas, campo de asteroides, dilatação do tempo e
   eventos cósmicos curtos.
   Tudo é escalar/barato (sem n-corpos): distâncias aos centros, esferas de colisão e poucos
   objetos reaproveitados. Os eventos têm duração fixa + tempo de espera para poupar o celular.
   O jogo chama Fenomenos.atualizar() uma vez por quadro e lê o objeto de efeitos devolvido.
   ============================================================ */
const Fenomenos = (() => {
  const { scene, cam } = Cena, coarse = Cena.lite; // lite: celular ou gráfico Desempenho
  const V = () => new THREE.Vector3();
  const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
  const { clamp, suave } = Utils;
  const CE = Cosmos.CENTRO, solPos = Espaco.solPos, RSOL = Espaco.RSOL, D2R = Math.PI / 180;
  const grupo = new THREE.Group(); scene.add(grupo);
  const qInv = new THREE.Quaternion(), tA = V(), tB = V(), tC = V(), tD = V(), ax = V(), qT = new THREE.Quaternion(), qU = new THREE.Quaternion();

  // ---------------- efeitos devolvidos ao jogo ----------------
  // grav/arrasto/aneis/dil persistem (valem até mudarem); o resto é zerado todo quadro.
  const fx = {
    grav: 1, arrasto: 1, aneis: 1, dil: 1, esticar: 0,
    speedAdd: 0, speedMul: 1, push: V(), giro: null, salto: false, dano: 0, perdeCombo: false, drena: false, bonus: null,
    _giro: new THREE.Quaternion(),
  };
  const somaGiro = q => { if (fx.giro) fx.giro.premultiply(q); else fx.giro = fx._giro.copy(q); };

  // ---------------- HUD e sobreposições ----------------
  const hud = document.createElement('div'); hud.id = 'fen'; document.body.appendChild(hud);
  const chip = cls => { const d = document.createElement('div'); d.className = 'fchip ' + cls; hud.appendChild(d); return d; };
  const chUni = chip('uni'), chEvt = chip('evt'), chCin = chip('cin'), chDil = chip('dil');
  function setChip(el, txt, cor) {
    if (!txt) { if (el._t) { el._t = ''; el.style.display = 'none'; } return; }
    if (el._t !== txt) { el._t = txt; el.textContent = txt; el.style.display = 'block'; }
    if (cor && el._c !== cor) { el._c = cor; el.style.borderColor = cor; el.style.color = cor; }
  }
  const ov = (css, z) => { const d = document.createElement('div'); if (z !== 7) Utils.soVisivel(d); d.style.cssText = 'position:fixed;inset:0;pointer-events:none;opacity:0;z-index:' + z + ';' + css; document.body.appendChild(d); return d; };
  const ovFlash = ov('background:#fff', 7), ovVento = HudGL.on ? HudGL.camada('vento') : ov('', 2);
  ovVento.innerHTML = '<div style="position:absolute;inset:0;background:radial-gradient(ellipse at center,transparent 55%,rgba(255,140,40,.4) 160%)"></div>' +
    '<div style="position:absolute;left:0;top:0;bottom:0;width:22%;background:radial-gradient(ellipse 100% 60% at 0% 50%,rgba(255,176,80,.42),rgba(255,160,70,.16) 45%,transparent 100%);opacity:0"></div>' +
    '<div style="position:absolute;right:0;top:0;bottom:0;width:22%;background:radial-gradient(ellipse 100% 60% at 100% 50%,rgba(255,176,80,.42),rgba(255,160,70,.16) 45%,transparent 100%);opacity:0"></div>';
  const ventoL = HudGL.on ? HudGL.camada('ventoL') : ovVento.children[1], ventoR = HudGL.on ? HudGL.camada('ventoR') : ovVento.children[2];
  const somefl = () => { if (!ovFlash.getAnimations().length) ovFlash.style.display = 'none'; }; ovFlash.style.display = 'none'; // invisível não fica por cima do jogo
  const piscaTela = (dur, pico = .95) => { try { ovFlash.style.display = ''; ovFlash.animate([{ opacity: 0 }, { opacity: pico, offset: .25 }, { opacity: 0 }], { duration: dur, easing: 'ease-out' }).onfinish = somefl; } catch (_) {} };

  function glowTex(cor) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, cor); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }
  const texPonto = glowTex('rgba(255,255,255,.55)');

  // ---------------- estado ----------------
  const S = {
    uni: null, uniT: 0,
    wh: null, whCd: rnd(12, 22), trans: 0, transTipo: '',
    storm: 0, evt: '', evtT: 0, evtCd: rnd(30, 55),
    sl: { on: false, ganho: 0, fora: 0, nome: '', ouviu: false },
    dil: 1, venA: 0, venSin: 0,
    cinHit: 0, cinRuido: 0, cinNome: '',
    colCd: 0, cometaCd: 0,
    tVivo: 0,
  };

  // ============ BURACO DE MINHOCA ============
  const NWP = coarse ? 28 : 44, wpPos = new Float32Array(NWP * 3), wpCor = new Float32Array(NWP * 3), wpSeed = [];
  for (let i = 0; i < NWP; i++) wpSeed.push({ a: Math.random() * 6.283, f: Math.random(), v: rnd(.35, .8), o: rnd(-.12, .12) });
  const wpG = new THREE.BufferGeometry(); wpG.setAttribute('position', new THREE.BufferAttribute(wpPos, 3)); wpG.setAttribute('color', new THREE.BufferAttribute(wpCor, 3));
  const wpPts = new THREE.Points(wpG, new THREE.PointsMaterial({ size: coarse ? 3.4 : 3, map: texPonto, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  wpPts.frustumCulled = false; wpPts.visible = false; grupo.add(wpPts);
  const dirU = V(), dirV = V();

  // o destino já nasce decidido: a cor e o céu dentro do buraco (universos.js) contam qual é
  function sorteiaTipo() { const r = Math.random(); return r < .18 ? 'casa' : r < .84 ? (Math.random() < .85 ? Universos.gerar(Math.random() * 4294967295).nome : pick(BOLSOES).nome) : r < .94 && Cosmos.sistemas.some(x => x.estrela) ? 'sistema' : 'dano'; }
  function criaWormhole(centro, R, dirNormal, vida, tipo) {
    if (!tipo) do tipo = S.uni ? 'volta' : sorteiaTipo(); while (tipo === ultTipo && tipo !== 'volta'); if (tipo !== 'volta') ultTipo = tipo;
    S.wh = { p: centro.clone(), R, n: dirNormal.clone().normalize(), vida, t: 0, abre: 0, tipo }; wpPts.visible = true; Universos.apontar(tipo, tC.copy(S.wh.n).negate()); Universos.buraco.abrir(S.wh.p, tipo === 'volta' ? 'casa' : tipo); corW.set(cores(tipo)[1]);
    AudioFX.wormhole && AudioFX.wormhole('surge'); if (tipo !== 'volta') Boosts.mostrar('buraco de minhoca por perto');
  }
  let ultTipo = ''; const corW = new THREE.Color(), cores = t => Universos.T[t === 'volta' ? 'casa' : t].c;
  function fechaWormhole() { S.wh = null; wpPts.visible = false; Universos.buraco.fechar(); }

  function atualizaWormhole(dt, t, s) {
    const w = S.wh; if (!w) return;
    w.t += dt; w.abre = Math.min(1, w.abre + dt / .9);
    const resto = w.vida - w.t, fecha = clamp(resto / 1.6, 0, 1), esc = w.R * w.abre * fecha * (1 + .035 * Math.sin(t * .006));
    Universos.buraco.passo(esc, fecha);
    dirU.set(0, 1, 0).cross(w.n); if (dirU.lengthSq() < .01) dirU.set(1, 0, 0); dirU.normalize(); dirV.crossVectors(w.n, dirU); // poucas partículas: espiralam para dentro
    for (let i = 0; i < NWP; i++) {
      const o = wpSeed[i]; o.f -= dt * o.v; if (o.f <= 0) { o.f += 1; o.a = Math.random() * 6.283; }
      const rho = (.15 + o.f * 1.6) * esc, a = o.a + (1 - o.f) * 2.4, k = i * 3;
      wpPos[k] = w.p.x + (dirU.x * Math.cos(a) + dirV.x * Math.sin(a)) * rho + w.n.x * o.o * esc;
      wpPos[k + 1] = w.p.y + (dirU.y * Math.cos(a) + dirV.y * Math.sin(a)) * rho + w.n.y * o.o * esc;
      wpPos[k + 2] = w.p.z + (dirU.z * Math.cos(a) + dirV.z * Math.sin(a)) * rho + w.n.z * o.o * esc;
      const br = (1 - o.f) * .9 * fecha; wpCor[k] = corW.r * br; wpCor[k + 1] = corW.g * br; wpCor[k + 2] = corW.b * br;
    }
    wpG.attributes.position.needsUpdate = wpG.attributes.color.needsUpdate = true;
    const d = s.pos.distanceTo(w.p);
    if (!s.hiper && d < w.R * 2.6) { const f = suave(w.R * 2.6, w.R * 1.1, d); fx.push.copy(w.p).sub(s.pos).multiplyScalar(45 * f / Math.max(d, 1)); fx.esticar = Math.max(fx.esticar, .7 * f); } // perto dele o espaço puxa e a vista estica
    if (w.tipo === 'volta') { if (d > 30000 && !s.hiper) abrirCasa(tD.copy(w.p).sub(s.pos).normalize(), 8000, s); return; } // a porta de casa nunca fica para trás
    if (resto <= 0 || d > Math.max(60000, w.dist0 * 3 || 0)) fechaWormhole();
  }

  // distância do ponto c ao segmento a→b
  function distSeg(a, b, c) {
    tA.copy(b).sub(a); const L2 = tA.lengthSq(), u = L2 > 1e-6 ? clamp(tB.copy(c).sub(a).dot(tA) / L2, 0, 1) : 0;
    return tB.copy(a).addScaledVector(tA, u).distanceTo(c);
  }
  // há planeta/estrela ocupando o ponto p? (folga extra para não cair dentro de um mundo)
  function livreDeCorpos(p, corpos) {
    for (const c of corpos) if (p.distanceTo(c.mesh.position) < c.R * 1.9 + 700) return false;
    return true;
  }
  const BOLSOES = [
    { nome: 'ESPELHO', regra: 'gravidade invertida: mundos empurram', grav: -1, arrasto: 1, aneis: 1, cor: '#c13bff' },
    { nome: 'PLUMA', regra: 'gravidade ¼ e quase sem arrasto', grav: .25, arrasto: .35, aneis: 1, cor: '#44ddff' },
    { nome: 'OURO', regra: 'anéis ×3, gravidade ×1,6', grav: 1.6, arrasto: 1, aneis: 3, cor: '#ffd740' },
    { nome: 'MELAÇO', regra: 'arrasto ×2,6, anéis ×2', grav: 1, arrasto: 2.6, aneis: 2, cor: '#ff8a1f' },
    { nome: 'NEGATIVO', regra: 'o tempo anda para trás', grav: 1, arrasto: 1, aneis: 1, tempo: -.5, cor: '#e8edf2' },
  ];
  const SEM_PRESSA = 90; // s em que o relógio parado ou ao contrário vale; depois corre normal
  function entraUniverso(def, s) { // guarda o lugar de casa, muda os mundos de lugar e de nome e põe a nave perto de um deles, com a porta de volta logo atrás
    let P = null, m = 1e300; for (const c of s.corpos) if (c.nome === 'Terra' || c.sol || c.orbR) { const d = c.mesh.position.distanceTo(p0) - c.R; if (d < m) { m = d; P = c; } }
    if (!S.uni) S.casa = { P, r: p0.clone().sub(P.mesh.position), n: eixo.clone() };
    S.uni = def; S.uniT = SEM_PRESSA; fx.grav = def.grav; fx.arrasto = def.arrasto; fx.aneis = def.aneis;
    Cosmos.embaralhar(); Mapa.outroUniverso(true); Idioma.apelidar(Universos.nomes([...s.corpos.map(c => c.nome), ...Cosmos.sistemas.map(x => x.nome), ...Profundo.objetos.map(o => o.nome)].filter((n, i, l) => n && l.indexOf(n) === i), def.real || Math.random() * 4294967295));
    const alvo = pick(s.corpos.filter(c => !c.sol && !c.morre && c.orbR && !c.emTerra && c.R > 1500 && Cosmos.sistemas[0].planetas.includes(c))) || P, C = alvo.mesh.position;
    tA.copy(Espaco.solPos).sub(C).normalize().applyAxisAngle(tB.set(0, 1, 0), .7); s.pos.copy(C).addScaledVector(tA, alvo.R * 4.2 + 1500);
    const dir = tA.negate().applyAxisAngle(tB, .22).normalize().clone(); Universos.apontar(def.nome, dir); abrirCasa(tD.copy(dir).negate(), 2400, s); Boosts.mostrar('UNIVERSO ' + def.nome + ' · ' + def.regra);
    try { if (AudioFX.radioInfo().on) AudioFX.radioProcurar(1); } catch (_) { } // outra sintonia do rádio neste bolsão
    return dir;
  }
  function abrirCasa(dir, dist, s) { // porta de volta: fica aberta o tempo todo, nunca dentro de um mundo
    const d = dir.clone(); for (let i = 0; i < 12; i++) { tC.copy(s.pos).addScaledVector(d, dist); if (livreDeCorpos(tC, s.corpos)) break; d.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize(); }
    criaWormhole(tC, 260, tD.copy(s.pos).sub(tC), Infinity, 'volta'); S.wh.dist0 = dist;
  }
  function saiUniverso(msg) {
    if (!S.uni) return;
    S.uni = null; S.uniT = 0; Cosmos.arrumar(); Mapa.outroUniverso(false); Idioma.apelidar(null); if (S.wh && S.wh.tipo === 'volta') fechaWormhole(); fx.grav = fx.arrasto = fx.aneis = 1;
    if (msg) Boosts.mostrar(msg);
    try { if (AudioFX.radioInfo().on) AudioFX.radioProcurar(-1); } catch (_) { }
  }

  // Resolve o que a travessia faz: saída com vetor alterado, bolsão de universo, outro sistema estelar ou dano leve.
  function executaSalto(s) {
    const remotos = Cosmos.sistemas.filter(x => x.estrela), qual = S.vai, uni = BOLSOES.find(b => b.nome === qual) || (Universos.T[qual] && Universos.T[qual].real ? Universos.T[qual] : null), tipo = uni ? 'universo' : qual;
    const mult = s.hiper ? 1.7 : 1, nose = s.nose;
    let dest = null, dir = null;
    if (uni) { dir = entraUniverso(uni, s); dest = s.pos.clone(); }
    else if (tipo === 'volta' && S.casa) { const c = S.casa; saiUniverso('de volta ao universo de origem'); dest = c.P.mesh.position.clone().add(c.r); dir = c.n.clone(); S.casa = null; } // sai exatamente onde entrou
    fx.parar = true; fx.mudou = !!uni || tipo === 'volta';
    if (tipo === 'sistema') {
      const sys = pick(remotos);
      for (let k = 0; k < 10 && !dest; k++) {
        const a = Math.random() * 6.283, p = tC.set(sys.pos.x + Math.cos(a) * (sys.rEst * 2.2 + 8000), sys.pos.y + rnd(-500, 500), sys.pos.z + Math.sin(a) * (sys.rEst * 2.2 + 8000));
        if (livreDeCorpos(p, s.corpos)) dest = p.clone();
      }
      if (dest) {
        dir = tD.copy(sys.pos).sub(dest).normalize().clone(); sys.descoberto = true;
        fx.bonus = { txt: 'SISTEMA ' + sys.nome + ' · +3', n: 3 };
      }
    }
    if (!dest) { // vetor alterado: gira a proa (±25..80° de rumo, ±20° de arfagem) e salta em linha reta
      const J = (tipo === 'universo' ? rnd(4000, 10000) : tipo === 'dano' ? rnd(2500, 6000) : rnd(6000, 26000)) * mult;
      for (let k = 0; k < 10 && !dest; k++) {
        const yaw = (Math.random() < .5 ? -1 : 1) * rnd(25, 80) * D2R, pit = rnd(-20, 20) * D2R;
        const d = tD.copy(nose).applyAxisAngle(tA.set(0, 1, 0), yaw);
        ax.crossVectors(d, tA.set(0, 1, 0)); if (ax.lengthSq() > 1e-6) { ax.normalize(); d.applyAxisAngle(ax, pit); }
        d.normalize();
        const p = tC.copy(s.pos).addScaledVector(d, J * (1 - k * .08));
        if (livreDeCorpos(p, s.corpos)) { dest = p.clone(); dir = d.clone(); }
      }
      if (!dest) { dest = s.pos.clone().addScaledVector(nose, 1800); dir = nose.clone(); }
    }
    s.pos.copy(dest); fx.salto = true;
    somaGiro(qT.setFromUnitVectors(nose, dir));
    if (tipo === 'sistema') Boosts.mostrar('saída em outro sistema estelar');
    else if (tipo === 'dano') { fx.dano = 2; Boosts.mostrar('travessia turbulenta'); Feedback.flash('#ff3b3b', .5); }
    Feedback.tremer(1.5); Faiscas.estouro(s.pos, 30, .75, 32);
    AudioFX.wormhole && AudioFX.wormhole('sai');
    piscaTela(650, .75);
  }

  function spawnWormhole(s) { // longe e fora do rumo: quem está viajando passa reto, quem quiser vai até ele (o radar mostra). Na dobra nunca aparece
    if (s.hiper || Mapa.semSinal || !s.P || s.alt < RJ(s.P.R) * .2) return false; const dist = rnd(6000, 9000);
    for (let i = 0; i < 8; i++) { tA.set(Math.random() - .5, Math.random() - .5, Math.random() - .5); tA.addScaledVector(s.nose, -tA.dot(s.nose)).normalize(); const a = rnd(32, 55) * D2R; tC.copy(s.pos).addScaledVector(s.nose, Math.cos(a) * dist).addScaledVector(tA, Math.sin(a) * dist);
      if (livreDeCorpos(tC, s.corpos)) { criaWormhole(tC, rnd(420, 620), tD.copy(s.pos).sub(tC), 120); S.wh.dist0 = dist; return true; } }
    return false;
  }

  const p0 = V(), eixo = V();
  function entrar(s, tipo) {
    S.vai = tipo || S.wh.tipo; S.trans = S.transMax = S.vai === 'dano' ? 2.4 : S.vai === 'volta' || s.hiper ? 2.6 : 3.4; p0.copy(s.pos); eixo.copy(s.nose); fechaWormhole(); Aneis.apagarTudo();
    tA.set(0, 1, 0); if (Math.abs(tA.dot(eixo)) > .95) tA.set(1, 0, 0); tA.addScaledVector(eixo, -tA.dot(eixo)).normalize(); Portal.tunel.abrir(p0, eixo, tA, cores(S.vai), null);
    piscaTela(320, .6); Feedback.tremer(1.2); AudioFX.wormhole && AudioFX.wormhole('entra');
  }

  // ============ ESTILINGUE (assistência gravitacional) ============
  function estilingue(dt, s) {
    let melhor = null, mw = 0;
    if (!s.hiper && s.speed > 110) for (const c of s.corpos) {
      if (c.sol || c.nome === 'Terra' || !c.g) continue;
      const d = s.pos.distanceTo(c.mesh.position), x = (d - c.R) / c.R; // x: altura em raios do corpo
      if (x < .12 || x > 1.6) continue;
      tA.copy(s.pos).sub(c.mesh.position).multiplyScalar(1 / d);
      const tang = 1 - Math.abs(tA.dot(s.nose)); // 1 = voando rente, 0 = mergulhando/saindo
      if (tang < .55) continue;
      const w = suave(.12, .3, x) * (1 - suave(.9, 1.6, x)) * tang * tang;
      if (w > mw) { mw = w; melhor = c; }
    }
    const sl = S.sl;
    if (melhor && mw > .12) {
      if (!sl.on) { sl.on = true; sl.ganho = 0; sl.nome = melhor.nome; AudioFX.estilingue && AudioFX.estilingue(); Boosts.mostrar('estilingue gravitacional · ' + melhor.nome); }
      const a = (16 + melhor.g * 1.6) * mw * dt; // impulso tangencial (ao longo da proa) proporcional à gravidade e à proximidade
      fx.speedAdd += a; sl.ganho += a; sl.fora = 0;
    } else if (sl.on) {
      sl.fora += dt;
      if (sl.fora > .35) { sl.on = false; if (sl.ganho > 6) Boosts.mostrar('ESTILINGUE +' + Math.round(sl.ganho * 3.6 / 1.5) + ' km/h'); }
    }
    const alvoE = sl.on && sl.fora < .2 ? clamp(.25 + sl.ganho / 90, 0, 1) : 0; // rastro esticado e campo de visão abrindo
    fx.esticar += (alvoE - fx.esticar) * Math.min(1, 4 * dt);
  }

  // ============ VENTO SOLAR + pressão de radiação ============
  const NV = coarse ? 24 : 40, vpos = new Float32Array(NV * 3), vcor = new Float32Array(NV * 3), vG = new THREE.BufferGeometry();
  for (let i = 0; i < NV; i++) vpos[i * 3 + 1] = -1e7;
  vG.setAttribute('position', new THREE.BufferAttribute(vpos, 3)); vG.setAttribute('color', new THREE.BufferAttribute(vcor, 3));
  const vPts = new THREE.Points(vG, new THREE.PointsMaterial({ size: coarse ? 3.2 : 2.6, map: texPonto, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  vPts.frustumCulled = false; vPts.visible = false; grupo.add(vPts);
  let vSpawnado = false;
  const BOX = 900;
  function ventoSolar(dt, s) {
    // estrela mais forte: o Sol ou a estrela do sistema onde você está
    let I = 0, star = solPos, d0 = RSOL * 7; // forte só na vizinhança do Sol
    { const d = s.pos.distanceTo(solPos); I = Math.pow(d0 / Math.max(d, RSOL * 1.1), 2) * Espaco.luz.k; }
    for (const sys of Cosmos.sistemas) if (sys.estrela && !sys.reg.fim) { const d = s.pos.distanceTo(sys.pos), i2 = Math.pow(sys.rEst * 3.5 / Math.max(d, sys.rEst * 1.1), 2); if (i2 > I) { I = i2; star = sys.pos; } }
    I = clamp(I, 0, 1.5);
    const esp = 1 - suave(.005, .06, s.rho), st = S.storm; // só no vácuo; tempestades multiplicam
    const forca = I * esp * (s.hiper ? .35 : 1) * (1 + 2.2 * st);
    tA.copy(s.pos).sub(star).normalize(); // direção "para longe da estrela" (o vento sopra por aqui)
    const cauda = clamp(tA.dot(s.nose), -1, 1); // proa de costas para a estrela: vento de cauda; de frente: quase não empurra
    const mag = 16 * forca * (.45 + .55 * cauda);
    fx.push.copy(tA).multiplyScalar(mag);
    // feedback: vinheta/borda quente + lado de onde o vento empurra, e partículas recicladas
    const alvo = clamp((forca - .1) * .85, 0, .85);
    S.venA += (alvo - S.venA) * Math.min(1, 3 * dt);
    tB.copy(tA).applyQuaternion(qInv.copy(cam.quaternion).invert()); // vento visto da câmera
    S.venSin += ((tB.x > 0 ? 1 : -1) - S.venSin) * Math.min(1, 3 * dt);
    const o = S.venA > .03 ? S.venA : 0;
    if (ovVento._o !== o) { ovVento._o = o; ovVento.style.opacity = o; }
    const lat = S.venA > .25 ? Math.min(1, (S.venA - .25) * 1.6) : 0;
    ventoR.style.opacity = S.venSin > 0 ? lat : 0; ventoL.style.opacity = S.venSin > 0 ? 0 : lat;
    const on = S.venA > .06;
    vPts.visible = on;
    if (on) {
      const sp = 380 + 520 * forca, cp = cam.position;
      for (let i = 0; i < NV; i++) {
        const k = i * 3; let dx = vpos[k] - cp.x, dy = vpos[k + 1] - cp.y, dz = vpos[k + 2] - cp.z;
        if (!vSpawnado || dx * dx + dy * dy + dz * dz > BOX * BOX * 1.2 || vpos[k + 1] < -1e6) { // reciclada: nasce no lado de onde o vento vem
          tB.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(BOX).addScaledVector(tA, -BOX * .9);
          vpos[k] = cp.x + tB.x; vpos[k + 1] = cp.y + tB.y; vpos[k + 2] = cp.z + tB.z;
        } else { vpos[k] += tA.x * sp * dt; vpos[k + 1] += tA.y * sp * dt; vpos[k + 2] += tA.z * sp * dt; }
        const br = clamp(S.venA * 1.3, 0, 1); vcor[k] = br; vcor[k + 1] = br * .62; vcor[k + 2] = br * .25;
      }
      vSpawnado = true; vG.attributes.position.needsUpdate = vG.attributes.color.needsUpdate = true;
    }
  }

  // ============ CINTURÕES DE RADIAÇÃO ============
  const CINT_DEF = [
    { nome: 'Terra', rin: 1.9, rout: 3.0, f: 0, cor: 0x6fb0ff }, // só ruído no rádio (não pune a subida inicial)
    { nome: 'Júpiter', rin: 1.5, rout: 3.4, f: 1, cor: 0xff7a3a },
    { nome: 'Saturno', rin: 1.7, rout: 3.0, f: .8, cor: 0xffd070 },
    { nome: 'Urano', rin: 1.6, rout: 2.8, f: .6, cor: 0x7fe6ff },
  ];
  let cintos = null;
  function criaCintos(corpos) {
    cintos = [];
    const geo = new THREE.SphereGeometry(1, coarse ? 16 : 22, coarse ? 10 : 14);
    for (const d of CINT_DEF) {
      const c = corpos.find(x => x.nome === d.nome); if (!c) continue;
      const mat = new THREE.ShaderMaterial({
        uniforms: { uC: { value: new THREE.Color(d.cor) }, uA: { value: .12 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
        vertexShader: 'varying vec3 vN,vV;void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);vN=normalize(normalMatrix*normal);vV=-mv.xyz;gl_Position=projectionMatrix*mv;}',
        fragmentShader: 'uniform vec3 uC;uniform float uA;varying vec3 vN,vV;void main(){float f=abs(dot(normalize(vN),normalize(vV)));gl_FragColor=vec4(uC,uA*(.22+.78*pow(1.0-f,1.5)));}',
      });
      const m = new THREE.Mesh(geo, mat); m.scale.setScalar(c.R * d.rout); m.visible = false; grupo.add(m);
      cintos.push({ d, c, m, mat });
    }
  }
  function cinturoes(dt, s) {
    if (!cintos) criaCintos(s.corpos);
    let dentro = null, wMax = 0;
    for (const b of cintos) {
      const dist = s.pos.distanceTo(b.c.mesh.position), rel = dist / b.c.R;
      b.m.visible = false; // sem casca visível: a esfera gigante parecia um segundo planeta (o efeito continua no HUD e no rádio)
      if (s.hiper || rel < b.d.rin || rel > b.d.rout) continue;
      const w = 1 - Math.abs(2 * (rel - b.d.rin) / (b.d.rout - b.d.rin) - 1); // 1 no meio da faixa
      if (w > wMax) { wMax = w; dentro = b; }
    }
    if (dentro && wMax > .15) {
      S.cinNome = dentro.d.nome; S.cinRuido -= dt; S.cinHit -= dt;
      if (S.cinRuido <= 0) { S.cinRuido = rnd(.7, 1.3); AudioFX.radioRuido && AudioFX.radioRuido(.4 + wMax * .9); }
      if (dentro.d.f > 0 && S.cinHit <= 0) { S.cinHit = 3.2 / dentro.d.f; fx.drena = true; Feedback.flash('#ff8a30', .16 + .1 * wMax); Feedback.tremer(.12); }
      return dentro.d.f > 0 ? 'RADIAÇÃO · ' + dentro.d.nome : 'RUÍDO NO RÁDIO · ' + dentro.d.nome;
    }
    S.cinHit = Math.min(S.cinHit, 1.5);
    return '';
  }

  // ============ COMETAS DE GELO (núcleo de gelo sujo, coma e DUAS caudas: íons azul reta e poeira curva) ============
  // Cruzam o sistema interno em linha reta (devagar o bastante para serem vistos e encontrados). A cauda de íons aponta
  // SEMPRE para longe do Sol; a de poeira se curva para trás da trajetória. Quanto mais perto do Sol, mais longas.
  const NT = coarse ? 26 : 44, NCOM = coarse ? 3 : 4;
  const cometas = [];
  const geoNucleo = (() => { // batata de gelo irregular (mesma malha para todos, cada um com outra escala/rotação)
    const g = new THREE.IcosahedronGeometry(1, 2), pa = g.attributes.position, v = V();
    for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i); const k = .72 + .5 * Utils.vn(v.x * 2.1 + 5, v.y * 2.1 + v.z * 1.7); v.multiplyScalar(k); v.x *= 1.35; pa.setXYZ(i, v.x, v.y, v.z); }
    g.computeVertexNormals(); return g;
  })();
  const matNucleo = new THREE.MeshLambertMaterial({ color: 0xe4f3ff, emissive: 0x1a2a3a, fog: false, transparent: true });
  const texIon = glowTex('rgba(110,190,255,.7)'), texPoeira = glowTex('rgba(255,245,225,.6)');
  function caudaPts(tex, tam) {
    const pos = new Float32Array(NT * 3), cor = new Float32Array(NT * 3), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(cor, 3));
    const p = new THREE.Points(g, new THREE.PointsMaterial({ size: tam, map: tex, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, sizeAttenuation: true }));
    p.frustumCulled = false; grupo.add(p); return { p, pos, cor, g };
  }
  function novoCometa() {
    const head = new THREE.Mesh(geoNucleo, matNucleo);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('rgba(150,220,255,.75)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    const ion = caudaPts(texIon, coarse ? 260 : 220), poeira = caudaPts(texPoeira, coarse ? 340 : 300);
    grupo.add(head, glow);
    const seeds = []; for (let i = 0; i < NT; i++) seeds.push({ a: Math.random() * 6.283, r: Math.random(), f: i / NT });
    const c = { head, glow, ion, poeira, seeds, p: V(), v: V(), R: 60, L: 9000, lim: 1, avisou: false };
    reiniciaCometa(c, true); return c;
  }
  function reiniciaCometa(c, inicio) {
    tA.set(rnd(-1, 1), rnd(-.2, .2), rnd(-1, 1)).normalize();
    const r0 = rnd(50000, 330000);
    c.p.copy(CE).addScaledVector(tA, r0); c.p.y += rnd(-8000, 8000);
    tB.set(rnd(-1, 1), rnd(-.15, .15), rnd(-1, 1)).multiplyScalar(r0 * .45).add(CE).sub(c.p).normalize(); // passa pelo meio do sistema interno
    c.v.copy(tB).multiplyScalar(rnd(500, 1300)); c.R = rnd(45, 95); c.lim = r0 * 1.25; c.avisou = false;
    if (inicio) c.p.addScaledVector(c.v, rnd(0, r0 / c.v.length())); // no começo do jogo já estão no meio do caminho
    c.head.rotation.set(rnd(0, 6), rnd(0, 6), 0);
  }
  function cometasAtualiza(dt, s, vis) {
    for (const c of cometas) {
      c.p.addScaledVector(c.v, dt);
      if (c.p.distanceTo(CE) > c.lim) reiniciaCometa(c);
      c.head.position.copy(c.p); c.head.scale.setScalar(c.R); c.head.rotation.y += dt * .15;
      c.glow.position.copy(c.p); c.glow.scale.setScalar(c.R * 22);
      const vis2 = vis > .02; c.head.visible = c.glow.visible = c.ion.p.visible = c.poeira.p.visible = vis2;
      if (!vis2) continue;
      matNucleo.opacity = vis; c.glow.material.opacity = .85 * vis;
      if (s.pos && !c.avisou && s.started && s.pos.distanceTo(c.p) < 4000) { c.avisou = true; Boosts.mostrar('COMETA DE GELO · cuidado com o núcleo'); }
      const dSol = c.p.distanceTo(solPos);
      c.L = clamp(9000 * Espaco.DSOL / dSol, 5000, 26000);
      c.ion.p.material.size = c.L * .06; c.poeira.p.material.size = c.L * .085; // partículas crescem com a cauda: rastro contínuo de longe
      tA.copy(c.p).sub(solPos).normalize(); // a cauda de íons aponta SEMPRE para longe do Sol
      tB.set(0, 1, 0).cross(tA); if (tB.lengthSq() < 1e-4) tB.set(1, 0, 0); tB.normalize(); tC.crossVectors(tA, tB);
      tD.copy(c.v).normalize();
      const ion = c.ion, po = c.poeira;
      for (let i = 0; i < NT; i++) {
        const o = c.seeds[i]; o.f = (o.f + dt * .1) % 1; const u = o.f, k = i * 3;
        const jit = c.R * (1.5 + u * 8) * (o.r - .5) * 2, ca = Math.cos(o.a) * jit, sa = Math.sin(o.a) * jit;
        ion.pos[k] = c.p.x + tA.x * u * c.L + tB.x * ca + tC.x * sa; // reta e fina
        ion.pos[k + 1] = c.p.y + tA.y * u * c.L + tB.y * ca + tC.y * sa;
        ion.pos[k + 2] = c.p.z + tA.z * u * c.L + tB.z * ca + tC.z * sa;
        const Lp = c.L * .7, cv = u * u * Lp * .55, j2 = jit * 2.2; // poeira: mais larga, curva para trás do movimento
        po.pos[k] = c.p.x + tA.x * u * Lp - tD.x * cv + tB.x * ca * 2.2 + tC.x * sa * 2.2;
        po.pos[k + 1] = c.p.y + tA.y * u * Lp - tD.y * cv + tB.y * j2 * .3;
        po.pos[k + 2] = c.p.z + tA.z * u * Lp - tD.z * cv + tB.z * ca * 2.2 + tC.z * sa * 2.2;
        const br = (1 - u) * (1 - u) * vis;
        ion.cor[k] = .45 * br; ion.cor[k + 1] = .75 * br; ion.cor[k + 2] = 1 * br;
        po.cor[k] = .8 * br; po.cor[k + 1] = .76 * br; po.cor[k + 2] = .66 * br;
      }
      ion.g.attributes.position.needsUpdate = ion.g.attributes.color.needsUpdate = true;
      po.g.attributes.position.needsUpdate = po.g.attributes.color.needsUpdate = true;
    }
  }
  function desviar(s, dirFora, fracao) { // gira a proa para longe do obstáculo (dirFora = do obstáculo para a nave)
    const ang = Math.acos(clamp(s.nose.dot(dirFora), -1, 1));
    ax.crossVectors(s.nose, dirFora); if (ax.lengthSq() < 1e-6) ax.set(0, 1, 0).cross(s.nose); ax.normalize();
    somaGiro(qU.setFromAxisAngle(ax, Math.min(ang * fracao, .9)));
  }
  function bateu(s, centro, raio, tipo) {
    tD.copy(s.pos).sub(centro); const d = Math.max(tD.length(), 1e-3); tD.multiplyScalar(1 / d);
    s.pos.copy(centro).addScaledVector(tD, raio + 14); // empurra para fora da esfera
    desviar(s, tD, .55); fx.perdeCombo = true; fx.speedMul *= .72; S.colCd = 1.3;
    Feedback.impacto(.55); Faiscas.estouro(s.pos, 18, tipo === 'cometa' ? .55 : .08, 18); AudioFX.pancada && AudioFX.pancada(.9);
    Boosts.mostrar(tipo === 'cometa' ? 'COMETA · desvio, combo perdido' : 'ASTEROIDE · desvio, combo perdido');
  }
  function colisoes(dt, s) {
    S.colCd -= dt; if (S.colCd > 0 || s.hiper) return;
    for (const c of cometas) if (s.pos.distanceTo(c.p) < c.R * 2) { bateu(s, c.p, c.R * 2, 'cometa'); return; }
    for (const cb of Cosmos.campos || []) { // cinturões: rochas geradas em volta da nave (coordenadas do plano do Sol)
      if (!cb.n) continue;
      const l = cb.paraLocal(s.pos, tA);
      for (let k = 0; k < cb.n; k++) {
        const R = cb.r[k] * 1.05 + 6, dx = l.x - cb.x[k], dy = l.y - cb.y[k], dz = l.z - cb.z[k];
        if (dx * dx + dy * dy + dz * dz < R * R) { bateu(s, cb.paraMundo(tB.set(cb.x[k], cb.y[k], cb.z[k]), tC), R, 'asteroide'); return; }
      }
    }
  }

  // ============ EVENTOS CÓSMICOS CURTOS ============
  const NM = coarse ? 10 : 18, mpos = new Float32Array(NM * 6), mcor = new Float32Array(NM * 6), mG = new THREE.BufferGeometry(), met = [];
  mG.setAttribute('position', new THREE.BufferAttribute(mpos, 3)); mG.setAttribute('color', new THREE.BufferAttribute(mcor, 3));
  const mLin = new THREE.LineSegments(mG, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  mLin.frustumCulled = false; mLin.visible = false; grupo.add(mLin);
  for (let i = 0; i < NM; i++) { met.push({ p: V(), v: V(), life: 0, max: 1, len: 100 }); mpos[i * 6 + 1] = mpos[i * 6 + 4] = -1e7; }
  const radiante = V();
  const flashSp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('rgba(200,225,255,.9)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0 }));
  flashSp.visible = false; grupo.add(flashSp); let flashT = 0;

  function iniciaEvento(s) {
    const r = Math.random();
    S.evt = r < .42 ? 'tempestade' : (r < .82 && !s.hiper) ? 'meteoros' : 'flash';
    S.evtT = S.evt === 'tempestade' ? 14 : S.evt === 'meteoros' ? 10 : 3.2;
    if (S.evt === 'tempestade') { Boosts.mostrar('TEMPESTADE SOLAR · vento forte e rádio chiando'); AudioFX.cosmico && AudioFX.cosmico('tempestade'); }
    else if (S.evt === 'meteoros') { radiante.set(rnd(-1, 1), rnd(-.5, .5), rnd(-1, 1)).normalize(); mLin.visible = true; Boosts.mostrar('CHUVA DE METEOROS'); }
    else {
      tA.set(rnd(-1, 1), rnd(-.3, .8), rnd(-1, 1)).normalize(); flashSp.position.copy(cam.position).addScaledVector(tA, 150000); flashSp.scale.set(36000, 36000, 1);
      flashSp.visible = true; flashT = 0; Boosts.mostrar('flash cósmico distante'); AudioFX.cosmico && AudioFX.cosmico('flash');
    }
  }
  function eventos(dt, t, s) {
    const ativo = S.evt !== '';
    if (ativo) {
      S.evtT -= dt;
      if (S.evt === 'tempestade') {
        S.storm = Math.min(1, S.storm + dt * .5);
        if ((S.cinRuido -= dt) <= 0) { S.cinRuido = rnd(.6, 1.2); AudioFX.radioRuido && AudioFX.radioRuido(.9); if (Math.random() < .5) Feedback.tremer(.14); }
      } else if (S.evt === 'meteoros') {
        const cp = cam.position;
        for (let i = 0; i < NM; i++) {
          const m = met[i], k = i * 6;
          if (m.life <= 0) {
            if (S.evtT > 1.2 && Math.random() < dt * 2.4) {
              tA.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(); m.p.copy(cp).addScaledVector(tA, rnd(500, 2200));
              m.v.copy(radiante).multiplyScalar(rnd(1000, 2000)).addScaledVector(tA, rnd(-80, 80)); m.max = m.life = rnd(.7, 1.5); m.len = rnd(90, 240);
              if (Math.random() < .08) AudioFX.cosmico && AudioFX.cosmico('meteoro');
            } else { mpos[k + 1] = mpos[k + 4] = -1e7; continue; }
          }
          m.life -= dt; m.p.addScaledVector(m.v, dt);
          tB.copy(m.v).normalize();
          const O = Cena.cam.position; mLin.position.copy(O); mpos[k] = m.p.x - O.x; mpos[k + 1] = m.p.y - O.y; mpos[k + 2] = m.p.z - O.z; // medido da câmera: cabe no float32
          mpos[k + 3] = mpos[k] - tB.x * m.len; mpos[k + 4] = mpos[k + 1] - tB.y * m.len; mpos[k + 5] = mpos[k + 2] - tB.z * m.len;
          const br = clamp(Math.min(m.life, m.max - m.life) * 4, 0, 1) * (1 - s.dia);
          mcor[k] = .9 * br; mcor[k + 1] = .95 * br; mcor[k + 2] = br; mcor[k + 3] = mcor[k + 4] = mcor[k + 5] = 0;
        }
        mG.attributes.position.needsUpdate = mG.attributes.color.needsUpdate = true;
      } else if (S.evt === 'flash') {
        flashT += dt; const f = flashT < .25 ? flashT / .25 : Math.max(0, 1 - (flashT - .25) / 1.6);
        flashSp.material.opacity = f * (1 - s.dia * .6);
        if (flashT > .2 && flashT < .3) Feedback.flash('#dfeaff', .2);
      }
      if (S.evtT <= 0) { // fim do evento: espera (cooldown) antes do próximo, mais longa no celular
        if (S.evt === 'meteoros') { mLin.visible = false; for (let i = 0; i < NM; i++) { met[i].life = 0; mpos[i * 6 + 1] = mpos[i * 6 + 4] = -1e7; } }
        if (S.evt === 'flash') flashSp.visible = false;
        S.evt = ''; S.evtCd = coarse ? rnd(60, 115) : rnd(45, 90);
      }
    } else {
      S.storm = Math.max(0, S.storm - dt * .35);
      if (s.started && (s.alt > 600 || s.hiper)) { S.evtCd -= dt; if (S.evtCd <= 0) { if (s.ema > 24) S.evtCd = 8; else iniciaEvento(s); } }
    }
    if (S.evt === 'tempestade') return 'TEMPESTADE SOLAR · ' + Math.ceil(S.evtT) + 's';
    if (S.evt === 'meteoros') return 'CHUVA DE METEOROS · ' + Math.ceil(S.evtT) + 's';
    if (S.evt === 'flash') return 'FLASH CÓSMICO';
    return '';
  }

  // ============ DILATAÇÃO DO TEMPO (só no HUD / relógio, não mexe no cockpit) ============
  // Velocidade: a hipervelocidade é um MOTOR DE DOBRA — a nave fica parada numa bolha de espaço plano, então
  // não há dilatação por velocidade em nenhuma faixa (nem abaixo nem acima da luz): o relógio de bordo bate com o do Sistema Solar.
  // Gravidade (perto de mundos pesados) continua um efeito de jogo, exagerado de propósito.
  let lorentz = 1;
  function dilatacao(dt, s) {
    const b = 0; // dentro da bolha não há γ
    lorentz = Math.sqrt(Math.max(0, 1 - b * b));
    const P = s.P, prox = P && P.nome !== 'Terra' && s.alt >= 0 ? suave(.15, .0133, s.alt / RJ(P.R)) * (P.sol ? 1 : clamp((P.g || 1) / 10, .3, 1)) : 0;
    const alvo = Math.min(lorentz, 1 - .22 * prox);
    S.dil = s.hiper ? alvo : S.dil + (alvo - S.dil) * Math.min(1, 1.5 * dt); fx.dil = S.trans > 0 ? 0 : S.dil * (S.uni && S.uni.tempo !== undefined && (S.uni.tempo > 0 || S.uniT > 0) ? S.uni.tempo : 1); // na travessia o cronômetro para; no NEGATIVO ele volta
  }

  // ---------------- laço principal ----------------
  function atualizar(dt, t, s) {
    fx.speedAdd = 0; fx.speedMul = 1; fx.giro = null; fx.salto = fx.parar = fx.mudou = false; fx.dano = 0; fx.perdeCombo = false; fx.drena = false; fx.bonus = null; fx.push.set(0, 0, 0);
    if (!cometas.length) { for (let i = 0; i < NCOM; i++) cometas.push(novoCometa()); }
    const vis = 1 - s.dia;
    cometasAtualiza(dt, s, vis);
    Universos.atualizar(dt, S.uni ? S.uni.nome : '', 99, s.dia, S.trans > 0);
    if (!s.started || dt <= 0) { return fx; }
    S.tVivo += dt;
    // universo alternativo: cronômetro e retorno
    if (S.uni && !S.trans) { S.uniT -= dt; if (!S.wh) abrirCasa(tB.copy(s.nose).clone(), 6000, s); if (S.quer) entrar(s, 'volta'); } S.quer = false;
    // buraco de minhoca: aparece em rota de hipervelocidade ou perto de mundos massivos, sempre com tempo de espera
    if (!S.wh && !S.trans && !S.uni) {
      S.whCd -= dt;
      if (S.whCd <= 0) S.whCd = spawnWormhole(s) ? (coarse ? rnd(45, 90) : rnd(35, 70)) : 3;
    }
    if (S.wh) {
      atualizaWormhole(dt, t, s);
      if (S.wh && !S.trans && distSeg(s.prev, s.pos, S.wh.p) < S.wh.R * .85 * S.wh.abre) { // cruzou
        entrar(s);
      }
    }
    if (S.trans > 0) { // a travessia: a nave fica no eixo do túnel e a corrente a leva
      S.trans -= dt; const k = clamp(1 - S.trans / S.transMax, 0, 1); s.pos.copy(p0); Portal.tunel.seguir(p0); Portal.tunel.passo(dt, k); fx.esticar = Math.max(fx.esticar, .35 + .5 * k);
      qT.setFromUnitVectors(s.nose, eixo); qU.identity().slerp(qT, Math.min(1, dt * 3.5)); somaGiro(qU); if (S.vai === 'dano' && Math.random() < dt * 5) Feedback.tremer(.5);
      if (S.trans <= 0) { S.trans = 0; Portal.tunel.fechar(); fx.esticar = 0; executaSalto(s); S.whCd = coarse ? rnd(45, 90) : rnd(35, 70); }
      dilatacao(dt, s); return fx;
    }
    estilingue(dt, s);
    ventoSolar(dt, s);
    const cin = cinturoes(dt, s);
    colisoes(dt, s);
    const evt = eventos(dt, t, s);
    dilatacao(dt, s);
    // HUD
    setChip(chUni, S.uni ? '⌂ voltar para casa' + (coarse ? '' : ' · N') : '', S.uni ? S.uni.cor : '');
    setChip(chEvt, evt, '#ffb050');
    setChip(chCin, cin, '#ff7a3a');
    setChip(chDil, S.dil < .97 ? 'tempo ×' + S.dil.toFixed(S.dil < .1 ? 3 : 2).replace('.', ',') + (lorentz < .97 ? ' · Lorentz γ ' + (1 / Math.max(lorentz, 1e-3)).toFixed(1).replace('.', ',') : '') : '', '#9ad0ff');
    return fx;
  }

  function reiniciar() { // respawn / fim de corrida: encerra bolsão, buraco e eventos em curso
    saiUniverso(); fechaWormhole(); if (S.trans > 0) Portal.tunel.fechar(); S.trans = 0; S.sl.on = false; fx.esticar = 0; S.storm = 0; S.casa = null; S.quer = false;
    if (S.evt === 'meteoros') { mLin.visible = false; } if (S.evt === 'flash') flashSp.visible = false;
    S.evt = ''; S.evtCd = Math.max(S.evtCd, 25); S.whCd = Math.max(S.whCd, 12);
  }
  chUni.setAttribute('role', 'button'); chUni.style.pointerEvents = 'auto'; chUni.style.cursor = 'pointer';
  return { atualizar, reiniciar, voltar() { if (!S.uni || S.trans > 0) return false; S.quer = true; return true; }, botaoCasa: chUni, fx, estado: S, cometas, get atravessando() { return S.trans > 0; }, get corTunel() { return S.vai ? cores(S.vai)[1] : 0; }, abrir(s, dist, R, tipo) { criaWormhole(tC.copy(s.pos).addScaledVector(s.nose, dist), R, tD.copy(s.nose).negate(), 50, tipo); S.wh.dist0 = dist; } /* testes */ };
})();
