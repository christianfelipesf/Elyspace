'use strict';
/* Jogo — controle arcade leve (o foguete sempre voa para onde o nariz aponta) + gravidade planetária:
   perto de um mundo o foguete contorna o globo, se alinha com o "para cima" local e mergulhar/subir muda a velocidade. */
const Jogo = (() => {
  const { scene, cam, ren } = Cena, RR = Config.anelRaio;
  const $ = id => document.getElementById(id) || { textContent: '', style: {} };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const pos = V(), vel = V(), prev = V(), nose = V(), upV = V(), tmp = V(), radial = V(), Z0 = V(), dirC = V(),
    Xa = new THREE.Vector3(1, 0, 0), Ya = new THREE.Vector3(0, 1, 0), Za = new THREE.Vector3(0, 0, 1);
  const q = new THREE.Quaternion(), qd = new THREE.Quaternion(), qt = new THREE.Quaternion(), qs = new THREE.Quaternion(), qI = new THREE.Quaternion(),
    camQ = new THREE.Quaternion(), qB = new THREE.Quaternion(), qAP = new THREE.Quaternion(), qDA = new THREE.Quaternion(), m4 = new THREE.Matrix4();
  const CE = Cosmos.CENTRO;
  const terra = Object.assign({ nome: 'Terra', mesh: { position: CE }, R: Config.terraR, v: V() }, Planetas.fisica('Terra', 'oceano', Config.terraR));
  const terraM = { nome: 'Terra', mesh: Espaco.terra, R: Config.terraR }; // terra.mesh só tem a posição; sombras e pedras precisam da malha
  const corpos = [terra];
  const vazio = Object.assign({ nome: '', vazio: true, mesh: { position: V(0, -1e8, 0) }, R: 1, v: V(), sky: new THREE.Color(0x88aadd), refl: new THREE.Color(0x222222) }, Planetas.fisica('Lua', 'lua', 1)); // lugar nenhum: quando não sobra corpo algum (armas.js)
  const LONGE = V(0, 1e12, 0), cenTerra = () => Espaco.luz.terra ? terra.mesh.position : LONGE; // sem a Terra, mar, árvores, pistas e bichos também não existem
  const fG = new THREE.Vector3(), vG = new THREE.Vector3(); let feixeT = 0; // gravidade de buraco negro (aceleração e velocidade acumulada) e recarga do feixe do pulsar
  for (const s of Cosmos.sistemas) for (const pl of s.planetas) corpos.push(pl);
  corpos.push(Cosmos.sol); // o Sol também é um destino
  for (const c of corpos) c.sky = new THREE.Color(c === terra ? 0x9ad0f0 : (c.atmoCor || 0x88aadd)).lerp(new THREE.Color(0xffffff), c === terra ? 0 : .25);
  for (const c of corpos) c.refl = new THREE.Color(c === terra ? 0x5c9be0 : c.atmoCor && c.rho0 > 0 ? c.atmoCor : 0x9a9a9a); // cor que o mundo reflete na nave por baixo
  Aneis.corpos = corpos; Aneis.solo = (c, d) => superf(c, d) + (c === terra ? Planetas.altoPredios(d.x, d.y, d.z) : 0); /* anel nunca nasce dentro de um prédio */
  const superf = (c, d) => Missoes.piso(c, d, chaoDe(c, d)), chaoDe = (c, d) => Fundo.em === c ? Fundo.leito(c, d) : c === terra ? c.R + Planetas.alturaMalha(d.x, d.y, d.z) * (c.K || 1) : c.mesh.userData && c.mesh.userData.rel ? c.R + Planetas.alturaDe(c.mesh.userData.rel, d.x, d.y, d.z) * (c.K || 1) : c.R; // d = direção unitária
  // PONTO DE PARTIDA: a cabeceira do aeroporto com a melhor luz agora (Sol alto e de lado), com o rumo da pista
  const spawnDir = V(1, 0, 0), spawnRumo = V(0, 0, -1);
  const solBase = V().copy(Espaco.solPos).sub(CE).normalize(); // o aeroporto sai da luz de antes do sorteio da hora: senão cada partida cairia num canto do mundo
  function escolherSpawn() { const p = Pista.escolher(solBase); /* sempre o mesmo aeroporto: girar esta luz com o tempo de página aberta mandava cada jogo novo para outro canto do mundo */ Pista.ponto(p, -186, spawnDir); spawnRumo.fromArray(p.h); Cosmos.pertoDe(spawnDir); Absocorp.sobre(spawnDir, spawnRumo); }
  // cada partida começa numa hora sorteada: quase sempre de dia, às vezes de noite. ?hora=21 escolhe; o Diretor fica com a luz de sempre
  const URLP = new URLSearchParams(location.search); function sortearHora() { if (URLP.has('diretor')) return; const u = parseFloat(URLP.get('hora')), h = u >= 0 ? u : Math.random() < .8 ? 5.6 + Math.random() * 12.6 : 18.2 + Math.random() * 11.4; Espaco.acertarHora(spawnDir, h % 24); }
  escolherSpawn(); sortearHora();
  Bots.iniciar({ corpos: corpos.filter(c => c === terra || c.sol || Cosmos.sistemas[0].planetas.includes(c)), terra, superf, spawnDir }); // bots só no Sistema Solar

  const kmS = v => { const k = v / Config.cLuz * 299792.458; return k >= 1000 ? (k / 1000).toFixed(1).replace('.', ',') + ' mil' : String(Math.round(k)); }; // abaixo de 1% da luz o mostrador fala em km/s: "0,00c" parecia travado
  // em viagem da campanha: enquanto o nariz não aponta para o destino, a velocidade não passa de uma fração da distância até ele. Assim dá tempo de fazer a curva, em vez de passar direto
  const rumoV = new THREE.Vector3(), curvaMissao = () => { const c = Missoes.viajando && Missoes.corpo, b = Missoes.viajando && !c && Missoes.ponto; if (!b && (!c || !c.mesh)) return Infinity; rumoV.copy(b || c.mesh.position).sub(pos); const d = rumoV.length(), k = rumoV.dot(nose) / d; return k > .985 ? Infinity : Math.max(6e4, d * (.1 + .25 * Utils.clamp(k, 0, 1))); };
  let saiD = 0; // quanto a bolha já andou desde que se formou
  let count = 0, best = 0, started = false, boostSeg = 0, warpOn = false, travado = false, speedW = 0, speed = 40, tetoV = Config.velMax,
    keys = {}, mouseR = 0, tb = 0, down = false, wasBoost = false, arMode = '', pousado = false, alt = 0, calor = 0,
    infl = 1, rk = 0, hiper = false, visitados = new Set(), nTr = 0, timer = 30, combo = 0, comboT = 0, impT = 0, tickT = 0, chama = 0, ema = 16.7, teto = 9, tSubiu = -1e9, pr = Math.min(Cena.prMax, Cena.coarse ? 1.25 : 1.5), tAdj = 0, tUp = 0, Pprev = null, bank = 0, yawAcc = 0, pitchAcc = 0, ctlYaw = 0, ctlPitch = 0, gCarga = 1;
  // ---- 1ª pessoa: câmera com inércia (mola angular) + turbulência; áudio dirigido pelo estado do voo
  const fpQ = new THREE.Quaternion(), fpW = V(), qE = new THREE.Quaternion(), qR = new THREE.Quaternion(), vA = V(), vX = V(), vY = V(), vZ = V(), qJ = new THREE.Quaternion(), eJ = new THREE.Euler(), altRs = {}, audSt = { altRDe: n => altRs[n] };
  let espDia = 0, fpInit = false, turb = 0, bumpT = 3, bumpV = 0, lagYaw = 0, lagPitch = 0, rollS = 0, tTurb = 0;
  const STORM = { 'Júpiter': 1, Netuno: 1, 'Vênus': .8, Urano: .6, Saturno: .5, Marte: .55, Sol: .7, Terra: .12 };
  let miraC = null, miraT = 0, miraLivre = 0; // mira assistida: corpo na frente do nariz, tempo da "travadinha", trava só depois de soltar
  let cleanMode = false, autoPilot = false, autoTravel = false, autoTravelT = 0, autoPegos = 0, autoZonaT = 0, autoViagemT = 0, autoTarget = null, autoLivre = false, autoBrakeT = 0, autoCancelWarp = false, autoAnelT = 0, autoAnelR = null, autoApertado = false, autoPouco = false;
  const autoVisitas = new Map(); // quantas vezes o piloto já passou por cada mundo nesta partida (prefere os novos)
  const info = { rho: 1, up: V(), cor: terra.sky, terra: true };
  const setT = (el, t) => { if (el._t !== t) { el._t = t; el.textContent = t; } }; // evita reflow do DOM quando nada mudou
  const vtmp = V(), tmp2 = V(), tmp3 = V(), rV = V(), qB2 = new THREE.Quaternion(); let fitaE = null, fitaD = null, vacNave = 0; const heroiSt = { vac: 0, yaw: 0, pitch: 0, bank: 0, lento: false }; let avisoP = null, sunHeat = 0, perigoK = 0, perigoNome = '', protK = 0, protOn = false, ondaP = 0, ondaBip = 0, perigoPos = null, zonaOn = false, atrasT = 0;
  // ---- preferências (salvas no aparelho)
  const cfg = Object.assign({ fp: false, mudo: false, visuais: false, vibra: true, vol: 1, volM: .55, volR: .8, sens: 1, inv: false, sim: false, anel: true, mini: true, man: true, manC: false, mir: true, dif: 0, cam: false, camD: 1 }, // dif: dificuldade dos anéis (0 fácil, 1 médio, 2 difícil) · man (celular: manC)/mir: simulador, trem e flaps na mão / a nave segue a mira do mouse
    // anel: assistente de anéis · vol/volM/volR: geral, música, rádio · sens/inv: comandos
    (() => { try { return JSON.parse(localStorage.getItem('elytraCfg') || '{}'); } catch (_) { return {}; } })());
  const salvarCfg = () => { try { localStorage.setItem('elytraCfg', JSON.stringify(cfg)); } catch (_) {} };
  try { best = +localStorage.getItem('elytraBest') || 0; } catch (_) {}
  $('rec').textContent = best;

  // OLHAR LIVRE no espaço: sem o propulsor, mouse/dedo/WASD giram a CÂMERA em volta da nave (o bico fica onde está).
  // Ao apertar o propulsor, a nave faz uma curva suave (acelera o giro, inclina as asas, freia no fim) até onde você olhava.
  let cena = null; // cena do portal em curso (tecla 1)
  const corPt = new THREE.Color(), upPt = V(); let paradaK = 0; const stP = { pos, q, nose, superf, vibra: ms => vibra(ms), saiu() { vel.copy(nose).multiplyScalar(speed); Aneis.reiniciar(pos, vel); } };
  let sc = 0, scT = 0, scV = 0, scDito = false, anelT = -1e9, vLimAtual = 1e9, olharLivre = false, curvaOn = false, curvaT = 0, curvaAng = 0, avisoLivreT = -1e9;
  let mexeuT = 0; // a vista vai sozinha até quem chega para falar; se o jogador mexer nela, é dele
  function focar(dt) { const fo = Visita.foco(tmp); mexeuT -= dt; if (!fo) { mexeuT = Math.min(mexeuT, 0); return; } if (mexeuT > 0 || !Pouso.parada) return;
    fo.sub(pos).normalize(); const el = fo.dot(radial), pit = Utils.clamp(Math.asin(Utils.clamp(el, -1, 1)) * .45, -.12, .34); fo.addScaledVector(radial, -el).normalize();
    if (cfg.fp) { qLv.copy(q).conjugate(); fo.applyQuaternion(qLv); const alv = Utils.clamp(Math.atan2(-fo.x, -fo.z), -2.2, 2.2), k = 1 - Math.exp(-1.8 * dt); cabY += Utils.clamp((alv - cabY) * k, -1.1 * dt, 1.1 * dt); cabP += (Math.min(.5, Math.asin(Utils.clamp(el, -1, 1)) * .8) - cabP) * k; cabParada = 0; return; }
    if (!olharLivre) return; tmp2.set(0, 0, -1).applyQuaternion(lookQ); const p0 = Math.asin(Utils.clamp(tmp2.dot(radial), -1, 1)); tmp2.addScaledVector(radial, -tmp2.dot(radial)).normalize(); const ay = Math.atan2(tmp3.crossVectors(tmp2, fo).dot(radial), tmp2.dot(fo)), m = mexeuT; girarVista(Utils.clamp(ay * 1.7, -1.1, 1.1) * dt, Utils.clamp((pit - p0) * 1.7, -.7, .7) * dt); mexeuT = m; }
  const lookQ = new THREE.Quaternion(), qLv = new THREE.Quaternion(), qCv = new THREE.Quaternion(), fpQS = new THREE.Quaternion(), curvaDir = new THREE.Vector3(), curvaUp = new THREE.Vector3();
  function girarVista(ay, ap) { // gira só a vista (eixos da própria câmera); durante a curva, move também o destino dela
    if (Math.abs(ay) + Math.abs(ap) > 1e-4) mexeuT = 6;
    if (Pouso.parada) { // pousada: gira em volta da vertical do lugar (horizonte sempre reto) e para antes do zênite
      lookQ.premultiply(qLv.setFromAxisAngle(radial, ay)); qCv.copy(lookQ).multiply(qLv.setFromAxisAngle(Xa, ap)); if (Math.abs(tmp3.set(0, 0, -1).applyQuaternion(qCv).dot(radial)) < .97) lookQ.copy(qCv); lookQ.normalize(); return; }
    lookQ.multiply(qLv.setFromAxisAngle(Ya, ay)).multiply(qLv.setFromAxisAngle(Xa, ap)).normalize();
    if (curvaOn) { curvaDir.set(0, 0, -1).applyQuaternion(lookQ); curvaUp.set(0, 1, 0).applyQuaternion(lookQ); }
  }
  // as outras aeronaves perto, para a esteira que deixam nas nuvens (esteira.js)
  const noArA = new THREE.Vector3(); function outrosNoAr(cada, P) { const c = P.mesh.position; if (P.nome === 'Terra') for (const r of Ares.rotas) if (r.vivo && r.pos) cada(r.pos, r.d, r.v); for (const b of Bots.bots) if (b.pos.distanceToSquared(pos) < 2.5e7) cada(noArA.copy(b.pos).sub(c), b.nose, Math.min(400, b.vel)); const v = Visita.vis; if (v && v.p && v.v && v.v.length) { const n = v.v.length(); if (n > 15) cada(v.p, noArB.copy(v.v).multiplyScalar(1 / n), n); } }
  const noArB = new THREE.Vector3();
  const ventS = { pos, nose, cam, superf }, sujSt = {}, basS = { pos, nose, cima: radial, superf, pronta() { Missoes.consertada(); Boosts.mostrar('nave limpa e reparada'); } }, orbS = { pos, prev, q, lookQ, camQ, nose, qIni: new THREE.Quaternion(), vibra: x => vibra(x), corte() { bank = 0; fpInit = false; trilhaReset(); } };
  const giro = (ax, a) => { qd.setFromAxisAngle(ax, a); q.multiply(qd).normalize(); };
  // NIVELAR: rente a um corpo (planeta, lua, Miller, Mann) a nave guarda a inclinação que o piloto escolheu em relação ao CHÃO dele; perto de zero, voa reta.
  // Só levanta o bico o que o relevo à frente pede, e volta sozinha. (Antes o bico subia sem parar abaixo de 90 u, até ficar na vertical.)
  const COR_TITA = new THREE.Color(.86, .56, .2), HOR_TITA = [.93, .68, .34];
  const refN = { k: null, c: null, R: 1, n: V(), h: null }, nvT = V(), nvD = V(), rolP = V(), refC = V(); let pitT = 0, pAlvo = 0, nvOn = null, refAnt = null;
  function referencia(P) { // o corpo que manda no "para cima": o planeta, ou a lua em volta da qual se voa
    refN.k = null; const usar = (k, c, R, h) => { const d = pos.distanceTo(c); if (d > R * 2.2 + 180) return false; refN.k = k; refN.c = c; refN.R = R; refN.h = h; refN.n.copy(pos).sub(c).multiplyScalar(1 / Math.max(d, 1e-3)); refN.d = d; return true; };
    if (P.luas) for (const lu of P.luas) if (lu.mesh.visible && lu.mesh.scale.x > .999 && lu.mesh.userData.rel && usar(lu, lu.mesh.position, lu.r, n => lu.r + Planetas.alturaDe(lu.mesh.userData.rel, n.x, n.y, n.z))) return;
  }
  let bocaD = 0; // distância do portal que a nave está mirando (0: nenhum). O relevo depois dele não importa: ela não chega lá
  function nivelar(dt, k, c, R, n, d, altura) {
    const lim = bocaD || 1e9;
    pitT = Math.max(0, pitT - dt); const h0 = altura(n), clear = d - h0, p = Math.asin(Utils.clamp(nose.dot(n), -1, 1));
    let f = 1 - Utils.suave(200, 420, clear), serra = -9; // serra à frente (até ~6 s de voo): começa a subir de longe
    if (d - R < 1300) { nvT.copy(nose).addScaledVector(n, -nose.dot(n)).normalize(); for (const x of [speed * 3.4 + 90, speed * 4.7 + 130, speed * 6 + 170]) { if (x > lim) break; nvD.copy(n).multiplyScalar(d).addScaledVector(nvT, x).normalize(); const h = altura(nvD); serra = Math.max(serra, Math.atan2(h + 55 - d, x)); f = Math.max(f, 1 - Utils.suave(200, 420, d - h)); } }
    if (f <= 0 || Math.abs(p) > 1.45) { nvOn = null; return; }
    if (autoPilot || miraT > 0 || curvaOn || bocaD) { nvOn = k; pAlvo = p; } // quem guia é o piloto automático ou a mira
    else if (nvOn !== k || pitT > 0) { nvOn = k; pAlvo = Math.abs(p) < .1 ? 0 : p; }
    const folga = clear < 90 && (k === terra || k.R && k.mesh && k.mesh.userData) && (Fundo.prof(k, n) > 0 || (k === terra ? Planetas.agua(n.x, n.y, n.z) : k.mesh.userData.rel && Planetas.aguaDe(k.mesh.userData.rel, n.x, n.y, n.z))) ? 9 : 26 + 14 * Adapta.J.bate; // sobre líquido dá para voar rente
    let sobe = -9; nvT.copy(nose).addScaledVector(n, -nose.dot(n)).normalize(); // rumo sobre o chão
    for (const x of [speed * .6 + 20, speed * 1.3 + 40, speed * 2.2 + 60]) { if (x > lim) break; nvD.copy(n).multiplyScalar(d).addScaledVector(nvT, x).normalize(); sobe = Math.max(sobe, Math.atan2(altura(nvD) + folga - d, x)); }
    if (serra > .12) sobe = Math.max(sobe, serra); sobe = Math.min(sobe, 1.15); if (sobe > pAlvo && clear < (folga < 20 ? 20 : 60) && pAlvo < 0 && !pitT) pAlvo = 0; // chegou embaixo: segue reta
    const alvo = Math.max(pAlvo, sobe), e = alvo - p; if (e < 0 && pitT > 0) return; // o piloto está subindo o bico
    if (pitT > 0 && sobe <= p) return;
    giro(Xa, Utils.clamp(e * 3, -.8, 1.8 * (1 + .4 * Adapta.J.bate)) * dt * f * Pouso.e.rampa); nose.set(0, 0, -1).applyQuaternion(q);
  }
  const bocaPerto = () => { const T = Fundo.tun; for (const v of [T.A, T.B]) if (nvT.copy(v).applyQuaternion(T.c.mesh.quaternion).dot(radial) > 1 - .5 * Math.pow(150 / T.c.R, 2)) return true; return false; };
  let ctlK = 1; // resposta do comando no mundo atual (Vênus pesada, Marte solta)
  const yaw = a => { if (Missoes.fx.auto) return; a *= ctlK; if (Pouso.noChao) { a *= Pouso.leme(speed); Pouso.e.dir = a > 0 ? .4 : a < 0 ? -.4 : 0; } giro(Ya, a); yawAcc += a; };
  function pitch(a) { // inclina, mas não passa da vertical perto de um mundo (o controle nunca inverte)
    if (Pouso.noChao || Missoes.fx.auto) return; // no chão, no pouso e na saída a altura do nariz é automática
    if (Math.abs(a) > 6e-4) pitT = .3; const cima = refN.k ? refN.n : radial;
    a *= ctlK; const s0 = Math.abs(nose.dot(cima)); qs.copy(q); giro(Xa, a);
    nose.set(0, 0, -1).applyQuaternion(q);
    const s1 = Math.abs(nose.dot(cima));
    if (infl > .3 && s1 > .985 && s1 > s0) { q.copy(qs); nose.set(0, 0, -1).applyQuaternion(q); } else pitchAcc += a;
  }
  // 1ª PESSOA: o mouse/dedo vira a CABEÇA do piloto dentro da cabine; quem vira a nave é o manche (WASD, clique segurado ou o lado esquerdo da tela)
  let cabY = 0, cabP = 0, cabYs = 0, cabPs = 0, cabParada = 0, cabToque = false; const REPOUSO = -.05, cabQ = new THREE.Quaternion(), cabecaQ = new THREE.Quaternion(), eCab = new THREE.Euler(0, 0, 0, 'YXZ');
  const virarCabeca = (dx, dy, s) => { if (!dx && !dy) return; mexeuT = 6; s *= cfg.sens; cabY = Utils.clamp(cabY - dx * s, -2.5, 2.5); cabP = Utils.clamp(cabP - dy * s, -1.25, 1.3); cabParada = 0; };
  const fovCab = () => Utils.clamp(2 * Math.atan(.54 / cam.aspect) * 57.296, 74, 94); // celular em pé: abre o campo de visão para caber o HUD e as telas
  const cabecaFrente = () => { cabY = cabP = 0; };
  // trocar de vista é um movimento de câmera: ela voa de trás da nave para dentro da cabine (e volta) sem perder o rumo
  const OLHO = new THREE.Vector3(0, .7, -.85), TROCA = .8; let trocaT = 0; const trocaP = V(), trocaQ = new THREE.Quaternion(), trocaA = V(), poseCab = { position: V(), quaternion: cabQ };
  function trocarVista() { man.on = false; man.x = man.y = man.sx = man.sy = 0; cabecaFrente(); cabYs = cabPs = 0; if (!started || cena) return; qLv.copy(q).conjugate(); trocaP.copy(cam.position).sub(pos).applyQuaternion(qLv); trocaQ.copy(qLv).multiply(cam.quaternion); trocaT = TROCA; }
  const inv = () => cfg.inv ? -1 : 1, guiar = (dx, dy, s) => {
    s *= cfg.sens; if (!olharLivre) dy *= inv();
    if (olharLivre || curvaOn) { girarVista(-dx * s, -dy * s); return; } // na curva, o mouse continua mirando: a nave segue a mira
    const f = (travado ? .45 : 1) * (miraT > 0 ? .35 : 1); yaw(-dx * s * f); pitch(-dy * s * f);
  };
  function olhar(d, up, out) {
    const u = tmp3.copy(up);
    if (Math.abs(u.dot(d)) > .98) { if (upV.lengthSq() > .5 && Math.abs(upV.dot(d)) < .9) u.copy(upV); else u.set(Math.abs(d.x) < .8 ? 1 : 0, 0, Math.abs(d.x) < .8 ? 0 : 1); }
    m4.lookAt(Z0, d, u); return out.setFromRotationMatrix(m4);
  }
  const simOn = () => cfg.sim && started && !autoPilot && !cena && !Missoes.fx.auto && !Intro.ativa(); // modo simulador: simula.js
  // SIMULADOR NO PC: trem, flaps e freio na mão do piloto. gT: quando o G (ou B) foi apertado
  let gT = 0; const manK = Cena.coarse ? 'manC' : 'man', manP = () => cfg[manK] && simOn(), mudarTrem = () => { gT = 0; if (Pouso.noChao) return; const v = Pouso.e.mao = !Pouso.e.mao; Boosts.mostrar(v ? 'trem baixado' : 'trem recolhido'); AudioFX.encaixe(1, true); };
  let manNovo = true; // partida nova ou carregada: o manche se acerta sozinho (no chão, parada; no ar, voo normal)
  let freio = null; // { c, fora }: parada automática da dobra antes de abrir um portal
  function respawn() { Missoes.voltou(); tb = 0; manNovo = true; freio = null; // na cabeceira de um aeroporto que esteja de dia, pronta para decolar
    if (cena) { Portal.A.fechar(); Portal.B.fechar(); fimCena(); } // recomeço no meio da cena do portal: encerra a cena
    Fenomenos.reiniciar(); Alienigenas.reiniciar(); Detalhes.novaCorrida();
    if (!Espaco.luz.terra || terra.morre) { nascerNoEspaco(); return; }
    escolherSpawn(); sortearHora(); dirC.copy(spawnDir); pos.copy(CE).addScaledVector(dirC, superf(terra, dirC) + 1.68); Pouso.alinhar();
    radial.copy(dirC); olhar(tmp.copy(spawnRumo).addScaledVector(dirC, -spawnRumo.dot(dirC)).normalize(), dirC, q); camQ.copy(q); fpInit = false; olharLivre = false; curvaOn = false; speed = 0; Pprev = null; calor = 0; Reentrada.zerar(); trilhaReset(); hiper = false;
    nose.set(0, 0, -1).applyQuaternion(q); vel.copy(nose).multiplyScalar(speed);
    Aneis.reiniciar(tmp.copy(pos).addScaledVector(nose, 500), nose); // ficam escondidos até a nave sair do chão
  }
  function nascerNoEspaco() { // a Terra não existe mais: recomeça perto de outro mundo; sem mundo nenhum, ao lado da sede da ABSOCORP
    let c = null, m = 1e300; for (const o of corpos) { if (o.sol || o.morre || o.ativo === false) continue; const k = o.mesh.position.distanceTo(CE) * (Mapa.conhecido(o.nome) ? 1 : 1e3); if (k < m) { m = k; c = o; } }
    const alvo = c ? c.mesh.position : Absocorp.sede.mesh.position, u = V().copy(Espaco.solPos).sub(alvo).normalize(), h = c ? c.R * 1.8 + 1500 : 5000;
    u.addScaledVector(Ya, .4).normalize(); pos.copy(alvo).addScaledVector(u, h); prev.copy(pos); radial.copy(u); Pouso.sair(); Pouso.e.trem = Pouso.e.boia = 0;
    olhar(tmp.copy(u).negate().addScaledVector(V(u.z, 0, -u.x), .45).normalize(), Ya, q); camQ.copy(q); fpInit = false; olharLivre = false; curvaOn = false; speed = 45; Pprev = null; calor = 0; Reentrada.zerar(); trilhaReset(); hiper = false;
    nose.set(0, 0, -1).applyQuaternion(q); vel.copy(nose).multiplyScalar(speed); Aneis.apagarTudo();
  }
  respawn();

  const soToque = matchMedia('(pointer:coarse)').matches, travarMouse = () => { if (!soToque) try { const r = ren.domElement.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (_) {} }; // no celular não há cursor para travar (e o Chrome mostrava um aviso por cima do jogo)
  let dedo = false; addEventListener('pointerdown', e => { dedo = e.pointerType === 'touch'; }, { capture: true, passive: true }); // notebook com tela de toque: o clique que o navegador inventa depois do toque não prende o mouse
  addEventListener('mousedown', e => { if (e.button === 1 && cfg.fp && started) { e.preventDefault(); cabecaFrente(); return; } if (Roda.aberta) { if (e.button === 2) Roda.fechar(); else if (document.pointerLockElement && !Cena.coarse) Roda.confirmar(); return; } if (!started || pausadoMenu || cena || dedo || (e.target.closest && e.target.closest('.tbtn'))) return; if (e.button === 2) mouseR = 1; else { if (!cfg.fp) desligarPiloto(); down = true; travarMouse(); } });
  addEventListener('mouseup', e => { if (e.button === 2) mouseR = 0; down = false; });
  addEventListener('mousemove', e => { if (!e.buttons && (mouseR || down)) { mouseR = 0; down = false; } /* soltou o botão fora da janela */ if (Roda.aberta) { if (document.pointerLockElement) Roda.mover(e.movementX, e.movementY); return; } if (started && !cena && (document.pointerLockElement || down)) { if (simOn()) { if (Simula.mirando && !mouseR) { const s = .0022 * cfg.sens; Simula.mirar(e.movementX * s, e.movementY * s * inv()); } else if (cfg.fp) virarCabeca(e.movementX, e.movementY, .0022); else { const s = .0022 * cfg.sens; Simula.olhar(e.movementX * s, e.movementY * s); } } else if (!cfg.fp) guiar(e.movementX, e.movementY, .0022); else if (down && document.pointerLockElement) { desligarPiloto(); guiar(e.movementX, e.movementY, .0022); } else virarCabeca(e.movementX, e.movementY, .0022); } });
  addEventListener('wheel', e => { if (simOn() && !pausadoMenu && !Roda.aberta) Simula.roda(Utils.dente(e)); else if (cfg.cam && !cfg.fp && started && !cena && !pausadoMenu && !Roda.aberta && !Estudio.on && !Carta.aberta) { camMuda(cfg.camD * Math.exp(Utils.dente(e) * .1)); clearTimeout(camT); camT = setTimeout(salvarCfg, 600); } }, { passive: true });
  let camDs = 1, camT = 0, afK = 0, afV = 0, afT = 0, afSubia = false, afHip = false, afAlto = true; // af*: recuo suave da câmera ao decolar e ao sair de um mundo
  const camMuda = v => { cfg.camD = Utils.clamp(+v || 1, .6, 3); $('cCamD').value = cfg.camD; $('cCamDV').textContent = Math.round(cfg.camD * 100) + '%'; }; // distância da câmera na 3ª pessoa (1 = normal)
  addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('keydown', e => {
    if (e.code === 'Escape' && Roda.aberta) { Roda.fechar(); return; }
    if (Telas.noFinal) return;
    if (Carta.aberta) { if (!e.repeat && e.code === 'Escape') Carta.voltar(); else if (!e.repeat && /^Key[MT]$/.test(e.code)) Carta.fechar(); return; }
    if (e.code === 'Escape' && !started) { if (!Telas.voltar()) fecharPausa(); return; }
    if (Estudio.on) { if (e.code === 'Escape' && !e.repeat) Estudio.fechar(); return; }
    if (sedeOn && e.code === 'KeyE' && !e.repeat && !pausadoMenu && !cena) { irPintar(); return; }
    if (e.code === 'Escape') { if (pausadoMenu) { if (performance.now() - tPausa > 350 && !Telas.voltar()) fecharPausa(); } else abrirPausa(); return; }
    if (pausadoMenu && !e.repeat && (e.code === 'Enter' || e.code === 'NumpadEnter') && Telas.atual() === 'pausa' && document.activeElement === document.body) { fecharPausa(); return; } // Enter continua
    if (cena && !pausadoMenu && e.code === 'KeyR' && !e.repeat) { respawn(); return; }
    if (pausadoMenu || cena) return; // pausado: só o Esc conta; na cena do portal, também Espaço (pula) e R (recomeça)
    if (freio && e.code !== 'KeyR') { if (/^(KeyX|KeyG|Control(Left|Right))$/.test(e.code) && !e.repeat) pedirPouso(); if (e.code === 'Space') e.preventDefault(); return; } // parando para o portal: X desiste
    if (e.repeat && !keys[e.code] && (e.code === 'Space' || e.code.startsWith('Shift'))) { e.preventDefault(); return; } // propulsor segurado desde antes da cena: só volta soltando e apertando de novo
    if (Roda.aberta && e.code.startsWith('Arrow')) { e.preventDefault(); Roda.girar(/Right|Down/.test(e.code) ? 1 : -1); return; }
    if (Roda.aberta && !e.repeat) { // roda de ações aberta: 1/Enter confirma, Q fecha; o resto do voo segue
      if (/^(Digit|Numpad)[13]$/.test(e.code)) return; // segurar 1 mantém a roda; confirma só com o mouse
      if (e.code === 'KeyQ') { Roda.fechar(); return; }
      if (e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); Roda.confirmar(); return; }
    }
    if (!e.repeat && (e.code === 'Digit1' || e.code === 'Numpad1')) { abrirRoda(); return; }
    if (!e.repeat && (e.code === 'Digit2' || e.code === 'Numpad2')) { porFenda(); return; }
    if (!e.repeat && (e.code === 'Digit3' || e.code === 'Numpad3')) { abrirArmas(); return; }
    if (e.code === 'KeyG' && manP() && !Pouso.noChao && !Fundo.em && !hiper) { if (!e.repeat) gT = performance.now(); return; } // toque: trem · segurado: pouso automático
    if (e.code === 'ControlLeft' || e.code === 'ControlRight' || e.code === 'KeyG') { if (e.code !== 'KeyG' && simOn()) { e.preventDefault(); if (!e.repeat) guardarAba(); keys[e.code] = 1; return; } /* simulador: Ctrl baixa a potência */ if (!e.repeat && started) { if (e.code !== 'KeyG') guardarAba(); pedirPouso(); } return; }
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyV') return; // colar um local (TempoTeste.irLocal)
    if (e.ctrlKey && started) e.preventDefault(); // Ctrl+S, Ctrl+D... não podem abrir nada do navegador no meio do voo
    keys[e.code] = 1; if (e.code === 'Space') e.preventDefault();
    if (!e.repeat && e.code === 'KeyL' && manP()) Simula.flaps(); if (!e.repeat && e.code === 'KeyY' && Simula.PC && simOn()) { cfg.mir = $('cMir').checked = !cfg.mir; Simula.frente(); salvarCfg(); Boosts.mostrar(cfg.mir ? 'mouse pilota' : 'mouse só olha'); }
    if (!e.repeat && e.code === 'KeyH') mudarClean();
    if (!e.repeat && e.code === 'KeyP' && started) mudarPiloto();
    if (!e.repeat && e.code === 'KeyN' && started) irPraCasa();
    if (['KeyA','KeyD','KeyW','KeyS','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code)) desligarPiloto();
    if (e.code === 'KeyR' && started) respawn(); if (!e.repeat && (e.code === 'KeyM' || e.code === 'KeyT') && started) { abrirMapa(); return; }
    if (e.code === 'KeyV' && started) mudarFp(); if (e.code === 'KeyB' && started) { cabecaFrente(); Simula.frente(); }
    if (!e.repeat && e.code === 'KeyJ' && started) Minimapa.mudar();
    if (!e.repeat && e.code === 'KeyK') mudarSom();
    if (!e.repeat && e.code === 'KeyC') pedirFoto();
    if (started && !e.repeat) {
      if (e.code === 'KeyF') radioAlternar();
      if (e.code === 'KeyZ') radioAuto();
      if (!simOn() && (e.code === 'KeyQ' || e.code === 'KeyE')) radioTecla(e.code === 'KeyE' ? 1 : -1);
    }
    if (e.code === 'KeyO') { if (started) { abrirPausa(); if (pausadoMenu) Telas.abrir('config'); } else if (!Telas.atual()) painel(true); } });
  addEventListener('keyup', e => { if (/^(Digit|Numpad)[13]$/.test(e.code) && Roda.aberta && !Cena.coarse && !(rodaArmas && !/3$/.test(e.code) && keys3)) Roda.fechar(); if (/3$/.test(e.code)) keys3 = false; keys[e.code] = 0; if (e.code === 'KeyG' && gT) mudarTrem(); if (e.code === 'KeyQ' || e.code === 'KeyE') radioSolta(); });
  // ---- rádio da cabine: F liga/desliga · Q/E procura a estação anterior/seguinte (segure para varrer o dial) · Z automático
  let radioHold = null, radioVarre = false;
  const radioAlternar = () => { const on = AudioFX.radioLigar(); Boosts.mostrar(!on ? 'rádio desligado' : cfg.fp ? Controle.diz('rádio ligado · Q/E sintoniza · Z automático', 'rádio ligado', 'rádio ligado · direcional sintoniza') : Controle.diz('rádio ligado · ouça na cabine (V)', 'rádio ligado · ouça na cabine', 'rádio ligado · ouça na cabine (Y)')); };
  const radioAuto = () => { AudioFX.radioAuto(); Boosts.mostrar('rádio automático · estação do mundo mais próximo'); };
  const radioTecla = dir => { if (!AudioFX.radioInfo().on) AudioFX.radioLigar(true); AudioFX.radioProcurar(dir); clearTimeout(radioHold); radioVarre = false; radioHold = setTimeout(() => { radioVarre = true; AudioFX.radioSintonia(dir); }, 380); };
  const radioSolta = () => { clearTimeout(radioHold); if (radioVarre) { radioVarre = false; AudioFX.radioSintonia(0); } };
  const radioBt = dir => { if (!started) return; if (!AudioFX.radioInfo().on) AudioFX.radioLigar(true); AudioFX.radioProcurar(dir); };
  $('rOn').onclick = () => { if (started) radioAlternar(); }; $('rPrev').onclick = () => radioBt(-1); $('rNext').onclick = () => radioBt(1); $('rAuto').onclick = () => { if (started) radioAuto(); };
  AudioFX.aoSintonizar((est, f) => { if (cfg.fp && AudioFX.radioInfo().on) Boosts.mostrar('📻 ' + f + ' · ' + est.nome); });
  // Toque: um dedo livre aponta a nave (rastreado pelo id, então segurar o foguete com o outro dedo não atrapalha)
  // Na cabine o lado esquerdo é um MANCHE: ele nasce onde o dedo encosta, e quanto mais longe do centro, mais rápido a nave vira (segurar = continuar virando)
  const man = { on: false, x: 0, y: 0, px: 0, py: 0, sx: 0, sy: 0, R: 58, toque: false };
  function moverMan(X, Y) { let dx = X - man.px, dy = Y - man.py; const d = Math.hypot(dx, dy); if (d > man.R) { const k = 1 - man.R / d; man.px += dx * k; man.py += dy * k; dx = X - man.px; dy = Y - man.py; } man.x = dx / man.R; man.y = dy / man.R; if (d > man.R * .1) desligarPiloto(); }
  const soltarMan = () => { sid = null; man.on = false; man.x = man.y = 0; };
  function suavizarMan(dt) {
    const k = Math.min(1, 12 * dt), l = Math.hypot(man.x, man.y), f = l < .1 ? 0 : (l - .1) / .9 / l * (.3 + .7 * l); // zona morta no centro e resposta fina no começo
    man.sx += (man.x * f - man.sx) * k; man.sy += (man.y * f - man.sy) * k; if (!man.on && Math.abs(man.sx) + Math.abs(man.sy) < .004) man.sx = man.sy = 0;
  }
  function guiarMan(dt) {
    suavizarMan(dt); const a = (travado ? .6 : 1) * (miraT > 0 ? .5 : 1);
    if (Math.abs(man.sx) > .002) yaw(-man.sx * 1.7 * a * cfg.sens * dt); if (Math.abs(man.sy) > .002) pitch(-man.sy * 1.3 * a * cfg.sens * inv() * dt);
  }
  let sid = null, slt = null, hid = null, hlt = null, hT = 0; // sid: dedo que pilota · hid: dedo que vira a cabeça (1ª pessoa, lado direito)
  const ehBotao = t => t.target && t.target.closest && t.target.closest('.tbtn');
  const menuNaFrente = () => pausadoMenu || Roda.aberta || Estudio.on || Telas.noFinal; // o dedo é do menu, não da nave
  const perdidos = e => { const v = [...e.touches].map(t => t.identifier); if (sid !== null && !v.includes(sid)) soltarMan(); if (hid !== null && !v.includes(hid)) hid = null; }; // o navegador não avisa quando o botão tocado some da página: sem isto a nave deixava de obedecer
  // SIMULADOR no toque: o primeiro dedo leva a mira (a bolinha) e a nave vai atrás; um segundo dedo olha em volta. Fora dele, um dedo guia a nave
  addEventListener('touchstart', e => { if (!started) return; perdidos(e); if (menuNaFrente()) return; const sm = simOn(); for (const t of e.changedTouches) if (ehBotao(t)) continue; else if (sm ? sid !== null : cfg.fp && t.clientX > innerWidth * .5) { if (hid === null) { const a = performance.now(); if (a - hT < 300) cabecaFrente(); hT = a; cabToque = true; hid = t.identifier; hlt = [t.clientX, t.clientY]; } } else if (sid === null) { if (sm) { /* a mira */ } else if (cfg.fp) { man.on = man.toque = true; man.px = t.clientX; man.py = t.clientY; man.x = man.y = 0; } else desligarPiloto(); sid = t.identifier; slt = [t.clientX, t.clientY]; } }, { passive: true });
  addEventListener('touchmove', e => { if (sid === null && hid === null || menuNaFrente()) { slt = null; return; } e.preventDefault(); if (!slt || cena) { for (const t of e.touches) { if (t.identifier === sid) slt = [t.clientX, t.clientY]; if (t.identifier === hid) hlt = [t.clientX, t.clientY]; } if (!slt) slt = [0, 0]; return; } const sm = simOn(), s = .0048 * cfg.sens; if (sm && man.on) { man.on = false; man.x = man.y = 0; }
    for (const t of e.changedTouches) if (t.identifier === hid) { const dx = t.clientX - hlt[0], dy = t.clientY - hlt[1]; if (sm && !cfg.fp) Simula.olhar(dx * s, dy * s); else virarCabeca(dx, dy, .006); hlt = [t.clientX, t.clientY]; } else if (t.identifier === sid) { const dx = t.clientX - slt[0], dy = t.clientY - slt[1]; if (sm) { if (Simula.mirando) Simula.mirar(dx * s, dy * s * inv()); else if (cfg.fp) virarCabeca(dx, dy, .006); else Simula.olhar(dx * s, dy * s); } else if (cfg.fp && man.on) moverMan(t.clientX, t.clientY); else guiar(dx, dy, .0048); slt = [t.clientX, t.clientY]; } }, { passive: false });
  const fimToque = e => { for (const t of e.changedTouches) { if (t.identifier === sid) soltarMan(); if (t.identifier === hid) hid = null; } };
  addEventListener('touchend', fimToque); addEventListener('touchcancel', fimToque);
  // LEME do simulador (celular), abaixo do manche: arrasta para os lados e, solto, volta ao centro. O nariz vira sem inclinar as asas, como Q e E no PC; quanto mais longe, mais vira
  // Dois toques seguidos no mesmo lado: giro completo de 360° para aquele lado. Só a nave (ou a cabine) gira; a trajetória segue, e ela termina na inclinação em que estava
  let leme = 0, gir = 0, girT = 0, girA = 0, lemT = 0, lemL = 0; const GIRO = .9;
  const girar = v => { if (girT > 0 || !simOn() || Pouso.noChao || Pouso.e.procura || cena || alturaSolo() < 25) return; gir = v; girT = GIRO; lemT = 0; vibra(25); };
  const girQuadro = dt => { if (girT <= 0) return; girT = !simOn() || Pouso.noChao ? 0 : Math.max(0, girT - dt); girA = girT ? gir * 2 * Math.PI * Utils.suave(0, 1, 1 - girT / GIRO) : 0; };
  { const b = $('leme'), K = b.querySelector('i'), CURSO = 32; let id = null, x0 = 0, t0 = 0, andou = false;
    const por = d => { d = Utils.clamp(d, -1, 1); const a = Math.abs(d); leme = a < .08 ? 0 : -Math.sign(d) * Math.pow((a - .08) / .92, 1.3); /* fino perto do centro; esquerda é positivo */ K.style.transform = 'translateX(' + (d * CURSO).toFixed(1) + 'px)'; };
    b.onpointerdown = e => { if (!started || cena || id !== null || menuNaFrente()) return; e.preventDefault(); id = e.pointerId; x0 = e.clientX; t0 = performance.now(); andou = false; b.classList.add('pega'); try { b.setPointerCapture(id); } catch (_) {} };
    b.onpointermove = e => { if (e.pointerId !== id) return; const d = e.clientX - x0; if (Math.abs(d) > 5) andou = true; if (andou) por(d / CURSO); };
    const solta = e => { if (e.pointerId !== id) return; id = null; b.classList.remove('pega'); por(0); if (e.type !== 'pointerup' || andou) return; const a = performance.now(), r = b.getBoundingClientRect(), v = e.clientX < r.left + r.width / 2 ? 1 : -1; if (a - t0 > 250) return; if (lemL === v && a - lemT < 350) girar(v); else { lemL = v; lemT = a; } };
    b.onpointerup = b.onpointercancel = b.onlostpointercapture = solta; }
  const bt = $('b');
  // MANCHE (celular), três posições: 0 pousar (no chão, parada), 1 voo normal, 2 foguete e dobra. Fica onde o dedo deixou, então tirar a mão sem querer não apaga o motor
  const mch = { id: null, y0: 0, k0: 0, p: 0, ver: -1, mexeu: false, usou: false, dica: false, hip: false, chao: null, doca: false, para: 0, sim: false, g: -1, g0: 0 }, mchK = bt.querySelector('i'), mchCurso = () => bt.clientHeight - mchK.offsetHeight - 8, MCH = ['■', '▲', '▲▲'], MCHN = ['pousar', 'voo normal', 'foguete'];
  const mchPor = k => { mchK.style.transform = 'translateY(' + (-k * mchCurso()).toFixed(1) + 'px)'; };
  const mchVer = () => { const p = mch.p; if (mch.ver === p) return; mch.ver = p; bt.classList.toggle('on', p === 2); bt.classList.toggle('meio', p === 1); mchK.textContent = MCH[p]; bt.setAttribute('aria-valuenow', p); bt.setAttribute('aria-valuetext', MCHN[p]); if (mch.id === null) mchPor(p / 2); }; // só mexe na página quando a posição muda
  const mchIr = (p, quieto) => { const a = mch.p; if (p === a) return; mch.p = p; tb = p === 2 ? 1 : 0; if (started && !quieto) { vibra(p > a ? 25 : 12); Som.toca(p > a ? 'sobe' : 'desce'); } mchVer(); };
  const mchMao = p => { const a = mch.p; mchIr(p); if (p > a && Pouso.descendo && !Missoes.fx.auto) Pouso.pedir(stP); }; // a mão subiu o manche no meio do pouso: desiste dele
  bt.onpointerdown = e => { if (!started || cena || mch.id !== null) return; e.preventDefault(); mch.id = e.pointerId; mch.y0 = e.clientY; mch.k0 = simOn() ? Simula.e.gas : mch.p / 2; mch.g0 = mch.k0; mch.p0 = mch.p; mch.mexeu = false; bt.classList.add('pega'); try { bt.setPointerCapture(e.pointerId); } catch (_) {} };
  bt.onpointermove = e => { if (e.pointerId !== mch.id) return; const d = mch.y0 - e.clientY; if (Math.abs(d) > 9) mch.mexeu = true; if (!mch.mexeu) return; const k = Utils.clamp(mch.k0 + d / Math.max(30, mchCurso()), 0, 1); if (simOn()) { if (Missoes.fx.presa) return; if (k > mch.g0 + .15 && Pouso.descendo) { Pouso.pedir(stP); mch.g0 = 1; } Simula.por(k > .97 ? 1 : k < .03 ? 0 : k); return; } mchPor(k); if (Math.abs(k - mch.p / 2) > .3) mchMao(Math.round(k * 2)); };
  const mchFim = e => { if (e.pointerId !== mch.id) return; mch.id = null; bt.classList.remove('pega'); const d = mch.y0 - e.clientY; if (simOn()) { mch.g = -1; return; } if (e.type === 'pointerup') { if (!mch.mexeu) mchMao(mch.p === 1 ? 2 : 1); else if (mch.p === mch.p0 && Math.abs(d) > 14) mchMao(Utils.clamp(mch.p + Math.sign(d), 0, 2)); } mchPor(mch.p / 2); }; // toque simples: parada → voo normal, e daí alterna entre foguete e voo normal. Puxão curto também muda uma posição. Parar, só puxando
  bt.onpointerup = bt.onpointercancel = mchFim; bt.onclick = e => { if (started && !e.detail && !e.pointerType) mchMao((mch.p + 1) % 3); }; // leitor de tela
  bt.onlostpointercapture = e => { if (e.pointerId === mch.id) { mch.id = null; bt.classList.remove('pega'); mchPor(mch.p / 2); } }; // um menu escondeu o manche com o dedo nele: o fim do toque não chega, e ele ficava morto
  const mchForca = (p, quieto) => { if (p === mch.p) return; if (mch.id !== null) { try { bt.releasePointerCapture(mch.id); } catch (_) {} mch.id = null; bt.classList.remove('pega'); } mchIr(p, quieto); };
  const mchBaixar = () => mchForca(Pouso.noChao ? 0 : Math.min(mch.p, 1));
  const mchVale = () => Controle.meio === 'toque'; // com controle ou teclado quem manda são os botões
  // parar no ar: manche embaixo no celular; X ou LT segurado no teclado e no controle
  const pairar = () => (mchVale() && mch.p === 0 && !simOn() || (keys.KeyX || Controle.freio) && !hiper && !simOn()) && started && !autoPilot && !Pouso.noChao && !Missoes.fx.auto && !Orbita.on && !Orbita.atracando && !cena && !keys.Space;
  // MANCHE EMBAIXO É POUSAR: o mesmo pouso do Ctrl no PC, que procura um lugar livre. Vale uma vez por puxada; levantar o manche desiste
  const ALTO = 1500, alturaSolo = () => { const P = Pprev || terra; return pos.distanceTo(P.mesh.position) - superf(P, tmp3.copy(pos).sub(P.mesh.position).normalize()); };
  function manchePousa(dt) {
    const para = mchVale() && started && !cena && !autoPilot && !Pouso.noChao && (!hiper || freio) && !Missoes.fx.presa && !Missoes.fx.auto && !Orbita.on && !Orbita.atracando && (simOn() ? !cfg[manK] && Simula.e.gas <= .1 && speed < 85 : mch.p === 0); // no simulador: potência baixa e nave devagar, como no PC
    if (!para) { mch.para = 0; mch.alto = false; return; } if (mch.para < 0) return; mch.para += dt; if (mch.para < .15) return; mch.para = -1; if (freio) { pedirPouso(); mchForca(1); return; } const P = Pprev || terra; if (Fundo.em || !P.sol && alturaSolo() <= ALTO) pedirPouso(); else { if (simOn()) mch.para = 0; if (!P.sol && alturaSolo() < 40000 && !mch.alto) Boosts.mostrar(simOn() ? 'alto demais para pousar' : 'alto demais para pousar · parada no ar'); mch.alto = true; } // até 1 km do chão desce; mais alto, ou no espaço, só paira. No simulador ela plana, e pousa quando chegar lá
  }
  const mchQuadro = dt => { manchePousa(dt); const sm = simOn(); if (sm !== mch.sim) { mch.sim = sm; mch.g = -1; if (sm) { if (!Pouso.noChao) Simula.por(Math.max(Simula.e.gas, mch.p ? .6 : 0)); } else { mch.ver = -1; mch.chao = null; } }
    if (sm) { // simulador: o manche é a potência, sem degraus. A página só muda quando ela muda
      manNovo = false; const f = Missoes.fx, g = Math.round(Simula.e.gas * 50) / 50; if (f.presa && Simula.e.gas > .6) Simula.por(.6); if (Pouso.noChao && Pouso.solo && g <= 0 && Pouso.e.auto) { Pouso.e.auto = false; Pouso.e.frear = true; }
      tb = 0; if (g !== mch.g) { mch.g = g; mch.p = g >= 1 ? 2 : g > 0 ? 1 : 0; mch.ver = -1; mchVer(); mchPor(g); } if (g > 0) mch.usou = true; if (mch.hip !== hiper) { mch.hip = hiper; bt.classList.toggle('dobra', hiper); } if (mch.dica) { mch.dica = false; bt.classList.remove('dica'); } return;
    }
    if (manNovo) { manNovo = false; mch.chao = null; } const f = Missoes.fx, chao = Pouso.noChao, dc = !!Orbita.atracando && !Orbita.saindo;
    if (chao !== mch.chao || Pouso.descendo && !mch.desce) { if (mch.chao === null || !started || Pouso.descendo || chao && Pouso.solo) mchForca(chao ? 0 : 1, !started || mch.chao === null); else if (!chao && mch.p === 0) mchForca(1); mch.chao = chao; } mch.desce = Pouso.descendo; // pousou: parada. Saiu do chão: pelo menos voo normal
    if (!tb && mch.p === 2) mchBaixar(); else if (tb && (f.presa || f.auto || f.solta || dc && !mch.doca || Cosmos.soltar)) mchBaixar(); mch.doca = dc; if (chao && f.auto) mchForca(0); if (!mchVale() && mch.p === 2) mchBaixar(); // no chão, enquanto a missão pousa, fecha ou fala, o manche não solta os freios
    if (mchVale() && Pouso.solo && !autoPilot && !f.auto) { if (mch.p) Pouso.e.auto = true; else if (Pouso.e.auto) { Pouso.e.auto = false; Pouso.e.frear = true; } } // no chão, o manche solta ou aciona os freios
    if (mch.p && started) mch.usou = true; mchVer();
    if (mch.hip !== hiper) { mch.hip = hiper; bt.classList.toggle('dobra', hiper); } // na dobra ele fica roxo, como a bolha
    const dica = mchVale() && !mch.usou && !f.presa && !cena && Missoes.on && Missoes.i === 0 && chao; if (mch.dica !== dica) { mch.dica = dica; bt.classList.toggle('dica', dica); }
  }; // primeira missão: uma seta mostra o manche até ele subir pela primeira vez
  // MAPA (carta.js): M, toque no minimapa ou LB. O jogador fixa o destino; a marca dourada, o portal e a dobra passam a apontar para ele
  let marcado = null; const dTerra = { nome: 'Terra', sys: Cosmos.sistemas[0], pl: terra, pos: terra.mesh.position, chegada: terra.R * 1.5 + 800 }; // a Terra só entra na dobra quando é escolhida no mapa
  const alvoMarcado = () => marcado && Cosmos.fixoAtual() === marcado.d && alvosPortal.includes(marcado.c) ? marcado.c : null; // chegou, foi destruído ou o alvo mudou: não vale mais
  // O LUGAR DA MISSÃO como destino: um de cada vez. Fixar a missão solta o planeta; fixar um planeta solta a missão
  const missaoC = { nome: 'Missão', lugar: true, get mesh() { return missaoM; }, R: 480 }, missaoM = { position: V() }, missaoL = () => { const l = Missoes.lugar; if (l) missaoM.position.copy(l.p); return l; };
  function fixouMissao(d) { marcado = null; Cosmos.fixar(d && !(d.pl && d.pl === Pprev && alt < d.pl.R * 2.5) ? d.pl === terra ? dTerra : d : null); }
  const alvoMissao = () => { if (!Missoes.livreJa || !Missoes.fixada) return null; if (missaoL()) return pos.distanceTo(missaoM.position) > 4000 ? missaoC : null; const d = Missoes.destino(), c = d && alvosPortal.find(a => a.nome === d.nome); return c && pos.distanceTo(c.mesh.position) - c.R > c.R * 2.5 ? c : null; };
  const alvoT = () => abrirMapa();
  function abrirMapa() {
    if (!started || pausadoMenu || cena || freio || Estudio.on || Telas.atual() || Missoes.fx.auto || Conversa.on || Intro.fase() !== 'pronto') return; Roda.fechar();
    const m = alvoMarcado(), grupos = [], solos = [], ra = c => radarItens.find(r => r.corpo === c || r.fixo && r.fixo === c.mesh.position) || {};
    const it = (c, tipo, sub, de) => !c || !alvosPortal.includes(c) || c.morre ? null : { c, nome: c.nome, cor: ra(c).cor || '#9ab', R: c.R, tipo: tipo || '', sub: sub || c.especie || ra(c).desc || '', de, dist: fmtKm(Math.max(0, pos.distanceTo(c.mesh.position) - c.R)), cinza: !Mapa.conhecido(c.nome), on: c === m, aqui: c === Pprev && alt < c.R * 2.5, p: c.mesh.position };
    const grupo = (nome, sol, l, p) => { l = l.filter(Boolean); if (sol || l.length) grupos.push({ nome, sol, l, p }); }, fixo = p => alvosPortal.find(a => a.estrela && a.mesh.position === p), criados = f => Cosmos.sistemas.filter(s => s.criado && !s.bn && f(s)).flatMap(s => s.planetas), perto = (l, p) => l.map(c => [c.mesh.position.distanceTo(p), c]).sort((a, b) => a[0] - b[0]).map(e => e[1]);
    const S0 = Cosmos.sistemas[0], dEst = s => s.hospede && s.hospede.estrela;
    grupo('Sistema Solar', it(Cosmos.sol, 'sol', 'estrela'), [...perto([terra, ...S0.planetas.filter(p => !p.emTerra), ...criados(s => !dEst(s))], Espaco.solPos).map(c => it(c)), ...S0.planetas.filter(p => p.emTerra).map(c => it(c, '', '', 'Terra')), it(Absocorp.sede, 'base', 'estação', 'Terra')], Espaco.solPos);
    if (!Espaco.luz.terra) for (const i of grupos[0] ? grupos[0].l : []) i.de = undefined; // sem a Terra, a Lua e a sede ficam por conta própria
    for (const s of Cosmos.sistemas) if (s.estrela) grupo(s.nome, it(fixo(s.pos), 'sol', 'estrela'), perto([...s.planetas, ...criados(q => q.hospede === s)], s.pos).map(c => it(c)), s.pos);
      else if (s.rotulo) for (const c of s.planetas) solos.push(it(c)); // Errante
    for (const o of Profundo.objetos) { const f = Cosmos.sistemas.filter(s => s.bn === o).flatMap(s => s.planetas), bn = o.tipo === 'buraco', i = it(fixo(o.pos), bn ? 'buraco' : 'nuvem', bn ? 'buraco negro' : ''); if (f.length) grupo(o.nome, i, perto(f, o.pos).map(c => it(c)), o.pos); else solos.push(i); } // o buraco negro é o centro dos mundos que o cercam
    if (Missoes.livreJa) { const l = missaoL(), d = Missoes.destino(), n = l ? l.c.nome : d && d.nome, g = n && grupos.find(g => [g.sol, ...g.l].some(i => i && i.nome === n)), i = n && { c: missaoC, nome: 'Missão', cor: '#ffc64a', R: 1, tipo: 'missao', sub: n, de: l && g && g.l.some(i => i.nome === n) ? n : undefined, dist: l ? fmtKm(pos.distanceTo(missaoM.position)) : d ? fmtKm(pos.distanceTo(d.pos)) : '', on: Missoes.fixada, p: l ? missaoM.position : d && d.pos }; if (i) (g ? g.l : solos).push(i); }
    pausadoMenu = true; tPausa = performance.now(); keys = {}; down = false; mouseR = 0; tb = 0; sairLock = !!document.pointerLockElement; try { document.exitPointerLock(); } catch (_) {} AudioFX.pausar(true); Musica.pausar(true); Carta.abrir({ grupos, solos: solos.filter(Boolean), onde: grupos.find(g => g.l.some(i => i.aqui)) || null });
  }
  Carta.ligar({
    fixar(c, tira) {
      if (c === missaoC) { Missoes.fixar(!tira); vibra(20); Boosts.mostrar(tira ? 'destino solto' : 'destino: Missão'); return; }
      const d = c === terra ? dTerra : Cosmos.destinos.find(d => d.pl === c) || Cosmos.destinos.find(d => d.pos === c.mesh.position); if (!d) return; if (tira) { marcado = null; Cosmos.fixar(null); Boosts.mostrar('destino solto'); return; }
      Missoes.fixar(false, true); marcado = { c, d }; Cosmos.fixar(d); vibra(20); Boosts.mostrar('destino: ' + c.nome + (Mapa.conhecido(c.nome) ? '' : ' · não descoberto, vá pela dobra'));
    },
    fechou() { pausadoMenu = false; keys = {}; AudioFX.pausar(false); Musica.pausar(false); travarMouse(); }
  });
  Minimapa.tocar = () => abrirMapa();
  function atualizarBotoesModo() {
    document.body.classList.toggle('clean', cleanMode);
    { const b = $('bcDesk'); b.classList.toggle('on', cleanMode); b.setAttribute('aria-pressed', String(cleanMode)); $('cClean').checked = cleanMode; $('cAuto').checked = autoPilot; }
    for (const id of ['bp', 'bpDesk']) { const b = $(id); b.classList.toggle('on', autoPilot); b.setAttribute('aria-pressed', String(autoPilot)); }
  }
  // Ctrl com o W apertado é o atalho de fechar a aba, e o navegador não deixa bloquear: por 2 s ele pede confirmação antes
  let tAba = 0; const segurarAba = e => { e.preventDefault(); e.returnValue = ''; };
  function guardarAba() { addEventListener('beforeunload', segurarAba); clearTimeout(tAba); tAba = setTimeout(() => removeEventListener('beforeunload', segurarAba), 2000); }
  let trAv = 0; function simulador(dt, mao) { // uma vez por quadro, só no simulador
    if (gT && performance.now() - gT > 450) { gT = 0; pedirPouso(); } const e = Simula.e; e.freio = !hiper && !!(keys.KeyX || Hotas.freio || (Controle.freio || Cena.coarse && mao) && e.gas <= 0); if (Hotas.pot !== null && !freio && !Missoes.fx.presa) Simula.por(Hotas.pot);
    if (!mao || hiper || Fundo.em) Pouso.e.mao = false; else if (Pouso.solo) Pouso.e.mao = true; if (!mao) e.flap = 0; else if (e.flap && speed > 210) { e.flap = 0; Boosts.mostrar('rápido demais · flaps recolhidos'); }
    if (Pouso.e.mao && !Pouso.noChao && speed > 170) { if ((trAv += dt) > 2.5) { trAv = -25; Boosts.mostrar(Controle.diz('trem baixado freia · G recolhe', 'trem baixado freia · recolha')); } } else trAv = Math.min(trAv + dt, 0);
  }
  function pedirPouso(missao) {
    if (missao !== true && Missoes.fx.auto) return; // a missão está pousando a nave: ninguém cancela
    if (!started || cena || pausadoMenu || Intro.ativa()) return; if (freio) { freio = null; Boosts.mostrar('portal cancelado'); return; } // parando para o portal: o botão de pousar desiste, em qualquer aparelho
    if (!hiper) mchBaixar();
    if (!Pouso.noChao) { if (hiper) { Boosts.mostrar('saia da dobra para pousar'); return; } desligarPiloto(); olharLivre = curvaOn = false; autoBrakeT = 0; }
    if (Fundo.em) { if (!Fundo.tunel) { emergir = !emergir; Boosts.mostrar(emergir ? 'subindo à tona' : 'subida cancelada'); } return; } // pousar debaixo d'água: sobe, nivela e fica boiando
    if (!Pouso.noChao && refN.k && refN.k !== Pprev && refN.d - refN.R < 6000) { Boosts.mostrar('esta lua é só para sobrevoar'); return; }
    if (missao !== true && !Pouso.noChao && !(Pprev || terra).sol && alturaSolo() > ALTO && alturaSolo() < 40000) { Boosts.mostrar('alto demais para pousar'); return; }
    stP.P = Pprev || terra; stP.speed = speed; stP.alt = alt; stP.hiper = hiper; stP.radial = radial; Pouso.pedir(stP);
  }
  function mudarClean() { cleanMode = !cleanMode; atualizarBotoesModo(); }
  function desligarPiloto() {
    if (!autoPilot) return;
    autoPilot = false; autoTravel = false; autoTravelT = 0; autoTarget = null; autoPegos = 0;
    autoLivre = false; boostSeg = 0; autoBrakeT = 1.5; autoCancelWarp = hiper;
    if (hiper) {
      hiper = false; travado = false; speed = Config.velBase; vel.copy(nose).multiplyScalar(speed); Pprev = null;
      Aneis.reiniciar(pos, vel); AudioFX.warpOut(); elFlash.style.opacity = .45;
    }
    atualizarBotoesModo();
  }
  let pilPede = false; // pedido feito no menu: vale assim que o voo começar ou continuar
  function mudarPiloto() {
    pilPede = false;
    if (Missoes.fx.auto || freio) return;
    if (autoPilot) { desligarPiloto(); Boosts.mostrar('piloto automático desligado'); return; }
    autoPilot = true; autoTravel = false; autoTravelT = 0; autoPegos = 0; autoZonaT = 0;
    autoTarget = Cosmos.fixoAtual() || proximoAlvo(Pprev || terra); autoBrakeT = 0; autoCancelWarp = false; autoAnelT = 0; autoPouco = false;
    atualizarBotoesModo(); Boosts.mostrar(Controle.diz('piloto automático ligado · P desliga', 'piloto automático ligado', 'piloto automático ligado'));
  }
  $('bcDesk').onclick = $('cClean').onchange = mudarClean;
  // FOTO: no fim do próximo quadro a cena 3D é desenhada de novo numa resolução bem maior que a da tela (sem HUD, sem cabine) e salva em PNG
  let fotoPedida = false;
  const pedirFoto = () => { fotoPedida = true; };
  $('bfoto').onclick = $('bfotoDesk').onclick = e => { e.currentTarget.blur(); pedirFoto(); };
  function tirarFoto() {
    const pr0 = ren.getPixelRatio(), sz = ren.getSize(new THREE.Vector2()), gl = ren.getContext();
    const maxD = Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), gl.getParameter(gl.MAX_VIEWPORT_DIMS)[0], 8192);
    const lado = Math.max(sz.x, sz.y), alvo = Cena.coarse ? 2560 : 5120; // PC: lado maior ~5K · celular: ~2,5K (memória)
    const dbg = Debug.on, k = dbg ? pr0 : Math.max(pr0, Math.min(alvo, maxD) / lado); // com o debug ligado: resolução normal da tela (nunca maior), com o painel desenhado por cima
    let ok = false;
    try {
      Traco.amostrar(16); if (!dbg) ren.setPixelRatio(k); cam.updateMatrixWorld(); Relat.camara(cam); const tira = dbg ? () => {} : Observador.foto(miS); Brilho.render(scene, cam); tira();
      if (dbg) { const cw = ren.domElement.width, ch = ren.domElement.height, f = Math.min(1, 960 / Math.max(cw, ch)); // PDF: página 1 cena limpa, página 2 com caixas de colisão, depois o relatório
        const imgs = Debug.capturas(() => { cam.updateMatrixWorld(); Relat.camara(cam); Brilho.render(scene, cam); }, () => { const c2 = document.createElement('canvas'); c2.width = Math.round(cw * f); c2.height = Math.round(ch * f); c2.getContext('2d').drawImage(ren.domElement, 0, 0, c2.width, c2.height); return c2; });
        const kb = Math.round(Debug.salvarPdf(imgs) / 1024); elFlash.style.opacity = .35; Boosts.mostrar('PDF de debug salvo · cena + caixas + relatório · ' + kb + ' KB'); return; }
      const nome = 'elyspace-' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + '.png';
      ren.domElement.toBlob(b => { // o navegador copia a imagem já aqui, antes de a tela voltar ao tamanho normal
        if (!b) { Boosts.mostrar('não deu para salvar a foto'); return; }
        const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nome; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      }, 'image/png');
      ok = true;
    } catch (_) { ok = false; }
    Traco.amostrar(1); ren.setPixelRatio(pr0); Brilho.render(scene, cam); // volta ao normal e redesenha este quadro
    elFlash.style.opacity = .35; if (ok) Conquistas.marcar('foto'); Boosts.mostrar(ok ? 'foto salva · ' + Math.round(sz.x * k) + '×' + Math.round(sz.y * k) : 'não deu para salvar a foto');
  }
  $('bp').onclick = $('bpDesk').onclick = () => { if (started) mudarPiloto(); };
  $('bt').onclick = () => { if (started) alvoT(); };
  $('br').onclick = () => { if (started) { if (pausadoMenu) fecharPausa(); respawn(); } };
  $('barmas').onclick = e => { e.currentTarget.blur(); if (started) abrirArmas(); }; // celular: só aparece perto de um corpo
  $('bportal').onclick = e => { e.currentTarget.blur(); if (started) abrirRoda(); }; // celular: abre a roda de ações (toque na fatia confirma)
  $('bf').onclick = () => { // tela cheia + paisagem (onde o aparelho permite)
    try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {})).catch(() => {}); } catch (_) {}
  };
  let wl = null; const manterTela = async () => { try { if (navigator.wakeLock && !wl) { wl = await navigator.wakeLock.request('screen'); wl.addEventListener('release', () => wl = null); } } catch (_) {} };
  document.addEventListener('visibilitychange', () => { if (!document.hidden && pausadoMenu && document.pointerLockElement) { sairLock = true; try { document.exitPointerLock(); } catch (_) {} } if (!document.hidden && started) manterTela(); AudioFX.pausar(document.hidden); }); // sair da aba: o som para e o jogo congela (o quadro não roda em aba oculta)
  addEventListener('pagehide', () => AudioFX.pausar(true)); addEventListener('pageshow', () => AudioFX.pausar(document.hidden));
  const vibra = ms => { if (cfg.vibra) Controle.vibrar(ms); if (Cena.coarse && cfg.vibra && navigator.vibrate) try { navigator.vibrate(ms); } catch (_) {} };
  const pc = v => Math.round(v * 100) + '%', volumes = () => { Som.volume(cfg.vol, cfg.mudo); AudioFX.volume(cfg.vol, cfg.volR); Musica.volume(cfg.volM, cfg.vol, cfg.mudo); };
  for (const [id, k] of [['cVol', 'vol'], ['cVolM', 'volM'], ['cVolR', 'volR'], ['cSens', 'sens']]) { $(id).value = cfg[k]; $(id + 'V').textContent = pc(cfg[k]); $(id).oninput = e => { cfg[k] = +e.target.value; $(id + 'V').textContent = pc(cfg[k]); if (k !== 'sens') volumes(); }; $(id).onchange = () => salvarCfg(); }
  delete cfg.semMissao; // a chave de missões saiu do menu (v298): voo sem missões é o "Voo livre com tudo liberado"
  { const bs = document.querySelectorAll('#pDif button'), ver = () => { Aneis.dif = cfg.dif = [0, 1, 2].includes(cfg.dif) ? cfg.dif : 0; bs.forEach(b => { const on = +b.dataset.d === cfg.dif; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); };
    bs.forEach(b => b.onclick = () => { if (cfg.dif === +b.dataset.d) return; cfg.dif = +b.dataset.d; ver(); salvarCfg(); Aneis.marcar(); if (started && zonaOn && !Missoes.prende && Aneis.lista.length) Aneis.recuperar(pos, nose, vel, speed); /* a fila à frente já nasce na dificuldade nova */ }); ver(); }
  Aneis.assiste = cfg.anel; $('cAnel').checked = cfg.anel; $('cAnel').onchange = e => { Aneis.assiste = cfg.anel = e.target.checked; salvarCfg(); };
  camMuda(cfg.camD); $('cCam').checked = cfg.cam; $('pCam').hidden = !cfg.cam; $('cCam').onchange = e => { cfg.cam = e.target.checked; $('pCam').hidden = !cfg.cam; salvarCfg(); }; $('cCamD').oninput = e => camMuda(e.target.value); $('cCamD').onchange = salvarCfg;
  Minimapa.ligar(cfg.mini); $('cMini').checked = cfg.mini; $('cMini').onchange = e => { cfg.mini = e.target.checked; Minimapa.ligar(cfg.mini); salvarCfg(); };
  $('cAuto').onchange = e => { pilPede = e.target.checked; if (!pilPede) { desligarPiloto(); atualizarBotoesModo(); } }; // ligar espera a nave estar solta (ver o quadro)
  const trocaMan = () => document.body.classList.toggle('mao', cfg[manK]); // celular: pouso manual mostra os botões do trem e dos flaps
  $('bTrem').onclick = () => { if (manP() && !pausadoMenu && !cena && !Pouso.noChao && !Fundo.em && !hiper) mudarTrem(); }; $('bFlap').onclick = () => { if (manP() && !pausadoMenu && !cena) Simula.flaps(); };
  $('cSim').checked = cfg.sim; $('cSim').onchange = e => { cfg.sim = e.target.checked; Simula.frente(); $('pSimPC').hidden = !cfg.sim; salvarCfg(); };
  $('pSimPC').hidden = !cfg.sim; for (const [id, k] of [['cMan', manK], ['cMir', 'mir']]) { $(id).checked = cfg[k]; $(id).onchange = e => { cfg[k] = e.target.checked; Simula.frente(); trocaMan(); salvarCfg(); }; } trocaMan();
  if (Simula.PC) { Hotas.montar($('hotB')); Hotas.ligar(k => { if (!started || pausadoMenu || cena || !manP()) return; if (k === 'flap') Simula.flaps(); else if (!Fundo.em && !hiper) mudarTrem(); }); }
  $('cInv').checked = cfg.inv; $('cInv').onchange = e => { cfg.inv = e.target.checked; salvarCfg(); };
  function aplicarCfg() {
    AudioFX.mutar(cfg.mudo); volumes(); Feedback.modo(true); // efeitos visuais sempre, com ou sem som
    Cabine.ligar(cfg.fp); document.body.classList.toggle('fp', cfg.fp); // layout enxuto em primeira pessoa (o cockpit mostra velocidade/local)
    $('cFp').checked = cfg.fp; $('cSom').checked = !cfg.mudo;
    $('cVib').checked = cfg.vibra; salvarCfg();
  }
  const mudarFp = () => { if (cena) return; cfg.fp = !cfg.fp; aplicarCfg(); trocarVista(); Boosts.mostrar(!cfg.fp ? 'terceira pessoa' : Controle.diz('cabine · mouse vira a cabeça · WASD ou clique segurado pilota · B olha para a frente', 'cabine · manche à esquerda · à direita, olhe em volta', 'cabine · analógico esquerdo pilota · direito olha em volta')); };
  const mudarSom = () => { cfg.mudo = !cfg.mudo; aplicarCfg(); Boosts.mostrar(cfg.mudo ? 'sem som' : 'som ligado'); };
  $('bo').onclick = () => { if (started) abrirPausa(); };
  // ---------- MENU DE PAUSA (Esc) com gráficos Auto / Ultra / Médio / Desempenho ----------
  // Com o mouse preso (pointer lock) o navegador usa o Esc para soltá-lo e não manda a tecla: perder a trava no meio do
  // jogo também abre a pausa. Trocar o nível recarrega o jogo (estrelas, planetas e efeitos são montados no início).
  let pausadoMenu = false, sairLock = false, tPausa = 0, autoLento = 0, autoFolga = 0, autoFeito = false;
  const NOME_G = { auto: 'Auto', ultra: 'Ultra', medio: 'Médio', desempenho: 'Desempenho', opcional: 'Opcional' };
  const lsGet = k => { try { return localStorage.getItem(k); } catch (_) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} };
  const nivelAuto = () => { const a = lsGet('elyAutoNivel'), N = Cena.NIVEIS; return N.includes(a) && N.indexOf(a) <= N.indexOf(Cena.capaz) ? a : Cena.capaz; };
  function grafInfo(msg) {
    document.querySelectorAll('#pGraf button').forEach(b => b.classList.toggle('on', b.dataset.g === Cena.modo));
    const fps = Math.round(1000 / Math.max(1, ema));
    $('pGrafInfo').textContent = msg || ((Cena.modo === 'opcional' ? 'O gráfico fica do seu jeito: nada muda sozinho.' : Cena.modo === 'auto' ? 'Auto: usando ' + NOME_G[Cena.nivel] + ' — verifica o FPS e escolhe o melhor para este aparelho.' : 'Fixo em ' + NOME_G[Cena.nivel] + '.') + ' Agora: ~' + fps + ' FPS.');
  }
  function painel(menu) { // o mesmo painel serve à pausa e às Opções do menu principal
    Telas.abrir(menu ? 'config' : 'pausa');
  }
  function abrirPausa() {
    Roda.fechar();
    if (!started || pausadoMenu || Intro.fase() !== 'pronto') return;
    pausadoMenu = true; tPausa = performance.now(); keys = {}; down = false; mouseR = 0;
    sairLock = true; try { document.exitPointerLock(); } catch (_) {}
    AudioFX.pausar(true); Musica.pausar(true); guardarPartida(); painel(false);
  }
  function fecharPausa() {
    if (!pausadoMenu) { Telas.fechar(); return; }
    pausadoMenu = false; Telas.fechar(); keys = {};
    AudioFX.pausar(false); Musica.pausar(false); travarMouse();
  }
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement) { if (pausadoMenu) { sairLock = true; try { document.exitPointerLock(); } catch (_) {} } return; } // menu aberto: o cursor tem de ficar solto
    if (Roda.aberta) { Roda.fechar(); return; } // Esc com a roda aberta: só fecha a roda (clique de novo prende o mouse)
    if (sairLock) { sairLock = false; return; } // fomos nós que soltamos (menu, opções)
    if (started && !pausadoMenu && Intro.fase() === 'pronto') abrirPausa();
  });
  $('pCont').onclick = fecharPausa;
  // ESTÚDIO: câmera livre em volta da nave com o jogo congelado (foto, pela pausa; pintura, ao lado da sede)
  const camAnt = { p: V(), q: new THREE.Quaternion(), fov: 60, near: 1, fp: false }; let sedeOn = false, estPint = false, luzDoca = 0;
  function entrarEstudio(modo) {
    camAnt.p.copy(cam.position); camAnt.q.copy(cam.quaternion); camAnt.fov = cam.fov; camAnt.near = cam.near; camAnt.fp = cfg.fp; estPint = modo === 'pintura'; Telas.fechar();
    if (cfg.fp) cfg.fp = false; Terreno.eu.visible = true; Terreno.corpoLeve.visible = false;
    Heroi.atualizar(Terreno.eu, .1, ultimoT * .001, Terreno.eu.quaternion, true, 0, Object.assign({}, heroiSt, { dentro: false })); if (estPint) Heroi.estudio(true);
    cam.fov = 50; cam.near = Math.min(cam.near, .5); cam.updateProjectionMatrix();
    let yaw = estPint ? 0 : .7; if (estPint) { const s = tmp.copy(pos).sub(Absocorp.sede.mesh.position), u = upEst(), f = tmp2.copy(nose).addScaledVector(u, -nose.dot(u)).normalize(); yaw = Math.atan2(s.dot(tmp3.crossVectors(f, u)), -s.dot(f)) + .35; } // a sede fica ao fundo
    Estudio.abrir(modo, { yaw, pit: estPint ? .5 : .28, dist: estPint ? Math.min(46, 21 * Math.max(1, 1.15 / cam.aspect)) : modo === 'loja' ? 15 * Math.max(1, 1.1 / cam.aspect) : Cena.coarse ? 13 : 11 });
  }
  const upE = V(), upEst = () => alt < 3000 && !vacNave ? upE.copy(radial) : upE.set(0, 1, 0).applyQuaternion(q);
  const chaoEst = p => { if (!Pprev || Pprev.vazio) return; dirC.copy(p).sub(Pprev.mesh.position); const d = dirC.length(); dirC.multiplyScalar(1 / d); const m = superf(Pprev, dirC) + 1.2; if (d < m) p.copy(Pprev.mesh.position).addScaledVector(dirC, m); };
  // PINTURA: o jogo está parado, mas a nave não: ela termina de descer no berço, as garras fecham, a proteção recolhe as peças, o motor baixa e os lasers trabalham
  let tDoca = 0, docaK = 0, docaV = false; const stDoca = {}, cD = V(), cU = V(), qD = new THREE.Quaternion();
  function docaViva(dr, t) {
    tDoca += dr; const eu = Terreno.eu, h = 7 * Math.pow(1 - Math.min(1, tDoca / 2), 2.2); eu.position.copy(pos).addScaledVector(cU.set(0, 1, 0).applyQuaternion(q), h); eu.quaternion.copy(q).multiply(qD.setFromAxisAngle(Za, Math.sin(tDoca * 2.4) * .012 * h)); eu.visible = true;
    Absocorp.garras(Utils.suave(1.2, 2.2, tDoca)); const b = { dt: Math.min(dr, .05), t: t * .001, pos: eu.position, q: eu.quaternion, nose, carga: -1, hiper: false, frac: 0, fp: false, cam }; prot.atualizar(b); Bolha.atualizar(b);
    Heroi.atualizar(eu, h > .05 ? .15 + h * .09 : .03, t * .001, eu.quaternion, true, 0, Object.assign(stDoca, heroiSt, { dentro: false, vac: 1, yaw: 0, pitch: 0, bank: 0 })); Heroi.estudio(true); if (tDoca > 2.2) Casco.consertar(b.dt, b.t);
  }
  // nave presa, com o jogo andando: a câmera olha a doca de cima e de longe, balançando devagar; ao soltar, volta para trás da nave
  function docaCam(dt, t) {
    if (Orbita.presa && !cfg.fp) docaK = 1; else docaK = cfg.fp || !Orbita.saindo && docaK < .01 ? 0 : Math.max(0, docaK - dt / 1.8);
    if (!(docaK > 0)) { if (docaV) { docaV = false; Absocorp.abrirVista(null); } return; } const k = docaK * docaK * (3 - 2 * docaK), a = .55 + .35 * Math.sin(t * .00012); cU.set(0, 1, 0).applyQuaternion(q); cD.set(Math.sin(a) * 25, 13, Math.cos(a) * 25).multiplyScalar(Math.min(1.7, Math.max(1, 1.1 / cam.aspect))).applyQuaternion(q).add(pos);
    qD.setFromRotationMatrix(m4.lookAt(cD, pos, cU)); cam.position.lerp(cD, k); cam.quaternion.slerp(qD, k); docaV = true; Absocorp.abrirVista(cam.position);
  }
  function abrirPintura() { abrirPausa(); if (pausadoMenu) entrarEstudio('pintura'); }
  function irPintar() { if (Missoes.fx.auto) return; if (Orbita.presa) { abrirPintura(); return; } if (Orbita.atracando) return; desligarPiloto(); tDoca = 0; Orbita.atracar(pos, abrirPintura); } // a nave encaixa na doca da sede e a pintura abre
  Estudio.ligar({ foto: pedirFoto, comprou() { AudioFX.pausar(false); AudioFX.nivel(); vibra(30); }, jato() { AudioFX.pausar(false); AudioFX.jato(); vibra(40); Conquistas.marcar('cor'); }, fechou() { cfg.fp = camAnt.fp; Terreno.eu.visible = !cfg.fp; Heroi.estudio(false); cam.position.copy(camAnt.p); cam.quaternion.copy(camAnt.q); cam.fov = camAnt.fov; cam.near = camAnt.near; cam.updateProjectionMatrix(); luzDoca = 0; Absocorp.luzes(0); docaV = true; fecharPausa(); if (Orbita.presa) Boosts.mostrar('nave presa na doca · foguete para soltar'); } });
  $('pPint').onclick = () => { if (pausadoMenu) entrarEstudio('loja'); };
  $('pFoto').onclick = () => { if (pausadoMenu) entrarEstudio('foto'); };
  const chipSede = document.createElement('button'); chipSede.id = 'chipSede'; chipSede.className = 'tbtn'; const rotSede = () => { const h = Controle.diz('<b>E</b> ', '<i>◐</i> ', `<b>${Controle.ps ? '○' : 'B'}</b> `) + 'Pintar a nave'; if (h !== chipSede._h) chipSede.innerHTML = chipSede._h = h; }; rotSede(); document.body.appendChild(chipSede); chipSede.onclick = e => { e.stopPropagation(); irPintar(); };
  $('pMenu').onclick = () => { guardarPartida(); location.reload(); }; // volta ao menu principal; Continuar retoma daqui
  $('pausa').addEventListener('mousedown', e => e.stopPropagation());
  document.querySelectorAll('#pGraf button').forEach(b => b.onclick = () => {
    const g = b.dataset.g; if (g === 'opcional' && (Cena.modo === g || !Grafico.salvo())) { Telas.abrirSub('avancado'); return; } const base = g === 'opcional' ? Grafico.base() : g, alvo = g === 'auto' ? nivelAuto() : base, troca = g !== Cena.modo && (g === 'opcional' || Cena.modo === 'opcional');
    const grava = () => { if (started && !cena) guardarPartida(); Grafico.provar(); lsSet('elyGrafico', g); Cena.modo = g; };
    if (alvo === Cena.nivel && !troca) { grava(); grafInfo(); return; } // já está nele: nada recarrega
    Vigia.confirmar(g, NOME_G[g], alvo, started && !cena, () => { grava(); grafInfo('Aplicando ' + NOME_G[g === 'opcional' ? g : alvo] + '… o jogo vai recarregar.'); setTimeout(() => Vigia.recarregar(), 350); }); // ?q= na URL mandaria no lugar da escolha
  });
  { // MOTOR DE DESENHO: automático (index.html decide pelo nível), WebGL 2 ou WebGPU; vale ao recarregar. Sempre à vista: sem WebGPU, diz por quê
    const i = $('pGpuI'), usa = !!ren.getContext().webgpu, g = lsGet('elyGpu'), agora = g === '0' || g === '1' ? g : 'auto'; let tem = usa || !!navigator.gpu, placa = true, troca = false;
    const motor = () => { i.textContent = 'Usando ' + (usa ? 'WebGPU' : 'WebGL 2') + '. ' + (!placa ? 'Este aparelho não tem suporte a WebGPU.' : window.gpuCaiu ? 'O WebGPU não abriu da última vez.' : !tem ? (window.isSecureContext ? 'Este navegador não tem WebGPU: use o Chrome ou o Edge atualizado.' : 'WebGPU só funciona em endereço https ou localhost.') : 'No automático, o Ultra usa WebGL 2 e os outros usam WebGPU.');
      document.querySelectorAll('#pGpu button').forEach(b => { const m = b.dataset.m; b.classList.toggle('on', m === agora); b.disabled = m === '1' && !tem; }); };
    document.querySelectorAll('#pGpu button').forEach(b => { const m = b.dataset.m; b.onclick = () => { if (m === agora || troca) return; troca = true; document.querySelectorAll('#pGpu button').forEach(x => x.classList.toggle('on', x === b)); i.textContent = 'Aplicando ' + b.textContent + '… o jogo vai recarregar.';
      setTimeout(() => { if (started) guardarPartida(); if (m === 'auto') try { localStorage.removeItem('elyGpu'); } catch (_) {} else lsSet('elyGpu', m); const u = new URL(location.href); u.searchParams.delete('gpu'); history.replaceState(null, '', u); Vigia.recarregar(); }, 350); }; });
    motor(); if (tem && !usa) navigator.gpu.requestAdapter().then(a => a, () => null).then(a => { if (!a) { tem = placa = false; if (!troca) motor(); } }); } // o navegador pode ter WebGPU e a placa não: aí o botão também fica cinza
  const pxM = new Uint8Array(4); // GRÁFICOS AVANÇADOS (grafico.js): o que muda na hora passa por aqui
  Grafico.ligar({
    opcional() { if (!Cena.resFixa) definirRes(maisPerto()); grafInfo(); resInfo(); Espaco.nuvensQ(1); Brilho.religar(); },
    jogando: () => started,
    recarregar() { if (started) guardarPartida(); Vigia.recarregar(); },
    desenhar() { Brilho.render(scene, cam); const gl = ren.getContext(); if (gl.webgpu) { gl.mostrar(); return gl.dev.queue.onSubmittedWorkDone(); } gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pxM); }, // ler um ponto obriga a placa a terminar
    // o que cada opção desenha: tira() devolve como repor
    partes() {
      const o = Cena.op, r = {}, op0 = k => () => { const a = o[k]; o[k] = 0; return () => { o[k] = a; }; }, some = f => () => { const m = []; scene.traverse(x => { if (!x.isLight && f(x)) { m.push([x, x.layers.mask]); x.layers.mask = 0; } }); return () => { for (const [x, k] of m) x.layers.mask = k; }; }, transp = x => [].concat(x.material || []).some(m => m.transparent), planta = x => x.material && x.material.uniforms && x.material.uniforms.uVN;
      if (Brilho.ligado) { if (o.bloom) r.bloom = op0('bloom'); if (o.camera) r.camera = () => Brilho.cam(false); if (o.raios) r.raios = op0('raios'); if (o.espelho) r.espelho = op0('espelho'); if (o.luzAr) r.luzAr = op0('luzAr'); }
      if (Traco.ligado) { r.tracado = () => Traco.testar(false); for (const k of ['metal', 'alcance', 'sombraLuz']) if (o[k]) r[k] = op0(k); } if (o.sombra && SombraU.on) r.sombra = op0('sombra'); if (o.cantos && !Traco.ligado) r.cantos = op0('cantos');
      if (Nuvens.on) r.nuvens = () => Nuvens.testar(false); else if (o.nuvens !== 'nao') { const s = new Set(); for (const g of [Espaco.nuvensTerra, NuvLeve.L.m, NuvLeve.L.bolotas.m]) g.traverse(x => s.add(x)); r.nuvens = some(x => s.has(x)); }
      r.paisagem = some(x => x.isInstancedMesh && !transp(x)); if (o.grama || o.vida) r.grama = some(planta); if (Clima.chuva && Clima.chuva.visible) r.chuva = some(x => x === Clima.chuva); return r;
    },
    pesado() { if (started) guardarPartida(); Vigia.recarregar('gráfico novo pesado demais: voltou o anterior'); },
    vivo(id, v) {
      if (id === 'cantos') Traco.ativo || Traco.soltar(); else if (id === 'camera') Brilho.cam(!!v); else if (id === 'tracado') Traco.ligar(!!v); else if (id === 'nuvens') { Nuvens.desligar(); Nuvens.religar(); } else if (id === 'nuvQual') { if (Nuvens.grauFixo) Nuvens.grauFixo(v); } else if (id === 'nuvQtd') Espaco.nuvensQ(1);
      if (/^nuv/.test(id)) for (let i = 0; i < 3; i++) Espaco.verNuvens(cam.position); // parado atrás do menu o céu não se refaz sozinho
      ema = emaR = 16.7;
    },
  });
  if (Cena.modo === 'opcional') { Espaco.nuvensQ(1); if (Nuvens.grauFixo) Nuvens.grauFixo(Cena.op.nuvQual); }
  // RESOLUÇÃO: dinâmica (o jogo ajusta sozinho) ou fixa, em % da resolução real da tela. Vale na hora, sem recarregar.
  const DPR = window.devicePixelRatio || 1, RES = DPR >= 1.75 ? [.35, .5, .75, 1] : [.5, .75, 1, 1.5];
  $('pRes').innerHTML = RES.map(r => '<button class="tbtn" data-r="' + r + '">' + Math.round(r * 100) + '%</button>').join('');
  function resInfo() {
    const f = Cena.resFixa, c = ren.domElement, cD = ren.getDrawingBufferSize(new THREE.Vector2()); $('pResDin').style.display = Cena.modo === 'opcional' ? 'none' : ''; /* no Opcional nada se ajusta sozinho */ $('pResDin').textContent = 'Resolução dinâmica: ' + (f ? 'desligada' : 'ligada'); $('pResDin').classList.toggle('on', !f);
    document.querySelectorAll('#pRes button').forEach(b => b.classList.toggle('on', !!f && Math.abs(b.dataset.r - f) < .01));
    $('pResInfo').textContent = (f ? 'Fixa em ' + Math.round(f * 100) + '% da tela' : 'O jogo ajusta sozinho para segurar o FPS') + ' · agora ' + cD.x + '×' + cD.y + (c.width > cD.x ? ', reconstruída para ' + c.width + '×' + c.height : '') + (f && f * DPR > Cena.prMax + .3 ? ' · acima do recomendado, pode pesar' : '');
  }
  function definirRes(f) { // f: fração da tela, ou null para dinâmica
    Cena.resFixa = f; lsSet('elyRes', f || 'dinamica'); antesQ = null; teto = 9; subiu = null; ema = emaR = 16.7; tUp = tAdj = performance.now() + 3000;
    const np = Cena.prFixa || Math.min(Cena.prMax, Cena.coarse ? 1.25 : 1.5); if (Math.abs(np - ren.getPixelRatio()) > 1e-3) { Debug.ev('resolução ' + pr.toFixed(2) + ' → ' + np.toFixed(2) + (f ? ' (fixa)' : ' (dinâmica)')); ren.setPixelRatio(np); } pr = np; resInfo();
  }
  function maisPerto() { return RES.reduce((a, b) => Math.abs(b * DPR - pr) < Math.abs(a * DPR - pr) ? b : a); }
  $('pResDin').onclick = () => definirRes(Cena.resFixa ? null : maisPerto()); // desligar: fica na opção mais próxima da atual
  document.querySelectorAll('#pRes button').forEach(b => b.onclick = () => definirRes(+b.dataset.r));
  Vigia.ligar({
    pausar() { if (started) { keys = {}; down = false; mouseR = 0; sairLock = true; } AudioFX.pausar(true); Brilho.render(scene, cam); }, // redesenha: baixar a resolução limpa a tela
    continuar() { if (!pausadoMenu) AudioFX.pausar(false); ultimoT = performance.now(); },
    jogando: () => started,
    resDinamica() { try { localStorage.removeItem('elyResInutil'); } catch (_) {} travaRes = 0; definirRes(null); },
    salvar: () => started && !cena ? { t: Date.now(), count, timer: Math.max(timer, 15), combo } : null,
    aliviar() { if (Cena.modo === 'ultra' && Nuvens.on) { Nuvens.aliviar(); Nuvens.aliviar(); } /* quem escolheu o Ultra não perde as nuvens: se continuar lento, a vigia pergunta */ else Brilho.desligar(); Espaco.nuvensQ(.35); if (Cena.resFixa || performance.now() < travaRes) return; antesQ = { pr, ms: emaR, t: performance.now() }; teto = pr = Math.min(pr, Cena.coarse ? .7 : .5); ren.setPixelRatio(pr); Brilho.render(scene, cam); /* trocar a resolução limpa a tela, e o quadro já tinha sido desenhado: piscava */ tUp = performance.now() + 20000; },
    recuperar() { teto = 9; tUp = 0; Espaco.nuvensQ(1); Brilho.religar(); }, // a resolução sobe aos poucos, como sempre
  });
  { const a = Vigia.aviso(); if (a) setTimeout(() => Boosts.mostrar(a), 1200); }
  $('cFp').onchange = e => { if (cena) { e.target.checked = cfg.fp; return; } cfg.fp = e.target.checked; aplicarCfg(); trocarVista(); };
  $('cSom').onchange = e => { cfg.mudo = !e.target.checked; aplicarCfg(); };
  $('cDbg').onchange = e => Debug.ligar(e.target.checked);
  // teste do aparelho (teste.js): o piloto voa sozinho perto da Terra e o tempo da partida fica parado
  let tstTempo = 0, tstPiloto = false, tstPts = null;
  $('cMedo').onclick = () => { const vai = () => { fecharPausa(); if (Estranho._.S.vez++ % 4 === 3) Observador.chamar(); else Estranho.chamar(); }; if (started) vai(); else vooLivre(vai); };
  $('cTeste').onclick = () => { if (started) Teste.rodar(); else vooLivre(() => setTimeout(() => Teste.rodar(), 1500)); };
  Telas.confirmar($('cLivre'), 'A partida vai parar de salvar. Tocar de novo', () => vooLivre());
  Debug.controle = {
    pronto: () => started && !cena && Intro.fase() === 'pronto',
    comecar() { tstP = partidaAgora(); travaSalvar = true; soltarMissoes(); if (Espaco.luz.terra && !terra.morre) soltarNoAr(lugarPesado(), 120); tstTempo = timer; tstPts = { count, best, combo, nivel: Aneis.nivel, fac: Aneis.fac }; fecharPausa(); keys = {}; down = false; tb = 0; tstPiloto = autoPilot; if (!autoPilot) mudarPiloto(); },
    manter() { timer = tstTempo; autoPegos = 0; autoZonaT = 0; autoTravel = false; },
    terminar() { timer = Math.max(tstTempo, 10); if (autoPilot && !tstPiloto) desligarPiloto(); if (tstP) { const p = tstP; tstP = null; Missoes.recomecar(); if (areia) { soltarMissoes(); lerPartida({ ...p, missoes: LIVRE }); } else { carregarPartida(p); travaSalvar = false; } } abrirPausa();
      if (tstPts) { ({ count, best, combo } = tstPts); Aneis.nivel = tstPts.nivel; Aneis.fac = tstPts.fac; $('n').textContent = count; $('rec').textContent = best; try { localStorage.setItem('elytraBest', best); } catch (_) {} } }, // os anéis do piloto não contam ponto nem recorde
  };
  Controle.ligar({ sim: () => simOn() && !cena, trem: v => { if (!manP() || Pouso.noChao || Fundo.em || hiper) { if (v) pedirPouso(); gT = 0; } else if (v) gT = performance.now(); else if (gT) mudarTrem(); }, flaps: () => { if (manP()) Simula.flaps(); }, sede: () => sedeOn && !pausadoMenu && !cena, pintar: irPintar, cena: () => !!cena, pular: pularCena, pausa: () => { if (started) abrirPausa(); }, voltar: () => { if (Carta.aberta) Carta.voltar(); else if (Estudio.on) Estudio.fechar(); else if (Telas.atual() && !Telas.voltar()) fecharPausa(); },
    pouso: () => pedirPouso(), roda: abrirRoda, armas: abrirArmas, vista: () => { if (started) mudarFp(); }, alvo: () => { if (started) alvoT(); }, piloto: () => { if (started) mudarPiloto(); }, clean: mudarClean, frente: () => { if (!Contempla.saudar()) cabecaFrente(); }, /* L3 com a nave parada: ela responde */
    radio: () => { if (started) radioAlternar(); }, foto: () => { if (started) pedirFoto(); }, estacao: d => radioBt(d) });
  $('cVib').onchange = e => { cfg.vibra = e.target.checked; aplicarCfg(); };
  aplicarCfg();
  // início: o toque dispara a vinheta de decolagem (Intro); ao terminar, o jogo começa de verdade
  // PARTIDA SALVA: posição relativa ao mundo mais próximo (os planetas andam), anéis, tempo e se estava pousada
  // VOO DE TESTE (menu Testes): como se a campanha já tivesse acabado, com as armas liberadas e sem relógio. Nada é gravado: a partida do jogador fica como estava
  let areia = null, tstP = null; const LIVRE = { v: 2, i: 0, f: 'viajar', n: 0, zerou: true, guia: true, guiaL: true, lida: 99 };
  function lugarPesado() { // onde o jogo mais trabalha: de dia, mata fechada com cidade ou vila perto e relevo em volta. A busca é sempre a mesma
    const M = Paisagem.chao(null), s = V().copy(Espaco.solPos).sub(terra.mesh.position).normalize(), a = V(-s.z, 0, s.x).normalize(), b = V().crossVectors(s, a), d = V(), m = V(); let nota = -1e9;
    for (let i = 0; i < 2600; i++) { const r = .15 + .75 * Math.sqrt((i + .5) / 2600), g = i * 2.39996; d.copy(s).addScaledVector(a, Math.cos(g) * r).addScaledVector(b, Math.sin(g) * r).normalize(); if (Math.abs(d.y) > .6) continue; const c = M.campo(d.x, d.y, d.z);
      if (c.v < .06 || c.v > .34 || c.lago > -.03) continue; const n = Math.min(c.cid, .5) * 2.2 + (1 - c.u) * 1.2 - Math.abs(c.v - .2); if (n > nota) { nota = n; m.copy(d); } }
    return nota > -1e9 ? m : s; }
  function soltarNoAr(d, h) { Pouso.sair(); Pouso.e.trem = Pouso.e.boia = 0; Fundo.sair(); hiper = false; freio = null; dirC.copy(d).normalize(); Planetas.garantir(Espaco.terra, tmp.copy(dirC).applyQuaternion(new THREE.Quaternion().copy(Espaco.terra.quaternion).invert())); radial.copy(dirC);
    pos.copy(CE).addScaledVector(dirC, superf(terra, dirC) + h); tmp.crossVectors(dirC, Ya).normalize(); olhar(tmp, dirC, q); nose.set(0, 0, -1).applyQuaternion(q); camQ.copy(q); fpInit = false; olharLivre = curvaOn = false; speed = 60; vel.copy(nose).multiplyScalar(speed); prev.copy(pos); Pprev = null; manNovo = true; timer = 40; trilhaReset(); Aneis.reiniciar(pos, nose); }
  // HORA DO DIA: a do mundo onde a nave está, pela estrela que o ilumina. No espaço não há hora de lugar nenhum
  const naHora = P => P && !P.sol && !hiper && !Fenomenos.estado.uni && pos.distanceTo(P.mesh.position) < P.R * 2, solDe = P => V().copy(P === terra ? Espaco.solPos : Astros.atual.pos).sub(P.mesh.position).normalize();
  const marcarHora = P => Espaco.marcarHora(naHora(P) ? Espaco.horaEm(radial, P === terra ? null : solDe(P)) : null);
  // em outro mundo o Sol não sai do lugar: quem gira é o mundo, com a nave junto, no mesmo ponto do chão
  TempoTeste.acertar = h => { const P = Pprev; if (!started || cena || !naHora(P) || P === terra || Missoes.temBase(P) || Fundo.em) return false; const C = P.mesh.position, g = new THREE.Quaternion().setFromAxisAngle(Espaco.EIXO, -(h - Espaco.horaEm(radial, solDe(P))) / 3.8197186);
    P.mesh.quaternion.premultiply(g).normalize(); P.mesh.updateMatrixWorld(true); pos.sub(C).applyQuaternion(g).add(C); for (const k of [q, camQ, lookQ, fpQ]) k.premultiply(g).normalize(); for (const v of [nose, vel, radial, rolP]) v.applyQuaternion(g); if (ancora && ancora.P === P) ancora.r.applyQuaternion(g); prev.copy(pos); fpInit = false; trilhaReset(); Aneis.reiniciar(pos, nose); marcarHora(P); return true; };
  TempoTeste.ir = d => { if (!started || cena || terra.morre) return; soltarNoAr(d, 260); fecharPausa(); };
  // LOCAL (menu Testes): um texto que recria a cena, para mostrar um defeito a alguém. "Mundo @ latitude, longitude, altura em metros, rumo, inclinação, giro | hora | clima | velocidade | câmera | gráfico | versão"
  // Perto de um mundo gira com ele (é sempre o mesmo ponto do chão); longe (mais de 5 raios) os eixos são fixos; no vazio conta a partir da estrela mais perto, que não sai do lugar. Assim todo ponto do universo tem um
  const giroLocal = (P, a) => P.sol || a > P.R * 5 ? new THREE.Quaternion() : (P === terra ? Espaco.terra : P.mesh).quaternion.clone(), nomeSim = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase(), GR = 180 / Math.PI;
  const eixosLocal = d => { const n = V(0, 1, 0).addScaledVector(d, -d.y); if (n.lengthSq() < 1e-9) n.set(0, 0, 1); n.normalize(); return [n, V().crossVectors(n, d)]; }; // norte e leste
  let horaPend = null;
  TempoTeste.local = () => {
    if (!started || cena || Fenomenos.estado.uni || Fenomenos.atravessando) return null; const longe = c => pos.distanceTo(c.mesh.position), perto = f => { let m = 1e300, r = terra; for (const c of corpos) if (f(c) && !c.morre && longe(c) - c.R < m) { m = longe(c) - c.R; r = c; } return r; };
    let P = Pprev || perto(() => true); if (longe(P) > P.R * 50) P = perto(c => c.sol);
    const d = V().copy(pos).sub(P.mesh.position), a = d.length() - P.R, g = giroLocal(P, a).invert(), up = d.normalize().clone(), qr = new THREE.Quaternion(); olhar(nose, up, qr); qr.invert().multiply(q); d.applyQuaternion(g); const f = V().copy(nose).applyQuaternion(g), [n, e] = eixosLocal(d), h = Espaco.relogio, z = v => +v || 0;
    const t = [P.nome + ' @ ' + [(Math.asin(Utils.clamp(d.y, -1, 1)) * GR).toFixed(7), (Math.atan2(d.x, d.z) * GR).toFixed(7), z((a / 1.5).toFixed(1)), Math.round(Math.atan2(f.dot(e), f.dot(n)) * GR + 360) % 360, z((Math.asin(Utils.clamp(f.dot(d), -1, 1)) * GR).toFixed(1)), z((Utils.clamp(((2 * Math.atan2(qr.z, qr.w) * GR + 540) % 360 + 360) % 360 - 180, -180, 180)).toFixed(1))].join(', ')];
    if (h.hora) t.push('hora ' + h.hora); let k = 'clima ' + TempoTeste.clima(); if (P === terra && a < 60000 && TempoTeste.clima() === 'natural') { const [tp, fo, nu, ch] = Tormenta.em(up.x, up.y, up.z), pc = v => Math.round(v * 100) + '%'; k += ' (nuvens ' + pc(nu) + ', chuva ' + pc(ch) + (tp ? ', ' + tp + ' ' + pc(fo) : '') + ')'; } if (P === terra) t.push(k);
    t.push(Math.round(speed * 2.4) + ' km/h'); if (Pouso.solo) t.push(Pouso.e.agua ? 'pousada na água' : 'pousada'); if (Fundo.em) t.push('dentro da água'); t.push(cfg.fp ? '1ª pessoa' : '3ª pessoa', cfg.sim ? 'simulador' : 'voo normal', 'gráfico ' + Cena.nivel, 'resolução ' + (Cena.resFixa ? Math.round(pr / DPR * 100) + '%' : 'dinâmica'), innerWidth + 'x' + innerHeight); { const v = document.querySelector('script[src*="game.js?v="]'); if (v) t.push('v' + v.src.split('?v=')[1]); } return t.join(' | ');
  };
  // devolve o motivo quando não dá para ir. Do menu, abre em voo livre (nada é salvo por cima da partida); no meio de uma viagem, espera ela acabar. O jogo nunca recarrega: um local atrás do outro, na mesma sessão
  let localPend = null, localT = 0; const LOCAL = /^\s*[^@|]{2,40}@\s*-?\d/;
  TempoTeste.irLocal = txt => {
    const e = saltar(txt, !started || !!cena || Fenomenos.atravessando); if (e || started && !cena && !Fenomenos.atravessando) return e;
    if (!started) { if (Intro.fase() !== 'titulo' || Telas.carregando) return 'abra uma partida'; vooLivre(() => saltar(txt)); clearInterval(localT); localT = setInterval(() => { if (started) clearInterval(localT); else Intro.pular(); }, 200); return ''; }
    localPend = txt; Boosts.mostrar('espere a viagem acabar'); fecharPausa(); clearInterval(localT); localT = setInterval(() => { if (cena || Fenomenos.atravessando) return; clearInterval(localT); const m = saltar(localPend); if (m) Boosts.mostrar(m); }, 200); return '';
  };
  // colar as coordenadas em qualquer hora (Ctrl+V), sem abrir menu nenhum
  document.addEventListener('paste', e => { if (e.target.closest && e.target.closest('input,textarea')) return; const t = e.clipboardData && e.clipboardData.getData('text/plain') || ''; if (!LOCAL.test(t)) return; e.preventDefault(); const m = TempoTeste.irLocal(t); if (m) Boosts.mostrar(m); });
  function saltar(txt, soVer) { // Só o nome do mundo também serve; o que faltar no texto fica como está. soVer: só confere o texto
    const partes = String(txt).split('|').map(x => x.trim()), [nm, resto] = partes[0].split('@'), nome = nomeSim(nm), P = corpos.find(c => nomeSim(c.nome) === nome), v = resto === undefined ? [0, 0, NaN] : resto.trim().split(/[\s,;]+/).map(Number), acha = r => { for (const x of partes) { const m = r.exec(x); if (m) return m; } return null; };
    if (!nome || resto !== undefined && (v.length < 3 || !v.every(Number.isFinite) || Math.abs(v[0]) > 90 || Math.abs(v[2]) > 1e13)) return 'local inválido'; if (!P) return 'mundo desconhecido'; if (P.morre || perdido(P.nome)) return 'esse mundo foi destruído'; if (soVer) return '';
    boomT = 0; if (Fenomenos.estado.uni) Fenomenos.reiniciar(); Pouso.sair(); Pouso.e.trem = Pouso.e.boia = 0; Fundo.sair(); hiper = travado = false; freio = null; if (autoPilot) desligarPiloto();
    const a = Number.isFinite(v[2]) ? v[2] * 1.5 : P.R * (P.sol ? 3 : .5), la = v[0] / GR, lo = v[1] / GR, g = giroLocal(P, a), d = V(Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)), [n, e] = eixosLocal(d), r = (v[3] || 0) / GR, inc = Utils.clamp(v[4] || 0, -90, 90) / GR;
    if (!P.sol && a < P.R) Planetas.garantir(P === terra ? Espaco.terra : P.mesh, tmp.copy(d)); const f = n.multiplyScalar(Math.cos(r)).addScaledVector(e, Math.sin(r)).multiplyScalar(Math.cos(inc)).addScaledVector(d, Math.sin(inc)).applyQuaternion(g).normalize(); d.applyQuaternion(g); radial.copy(d);
    const chao = superf(P, d), pousa = acha(/^pousada/) && !P.sol && Math.abs(P.R + a - chao) < 15, vk = acha(/^(\d+) km\/h$/), ho = acha(/^hora (\d+):(\d+)$/), cl = acha(/^clima ([^(]+)/), pe = acha(/^([13])ª pessoa$/);
    pos.copy(P.mesh.position).addScaledVector(d, pousa || P.R + a > chao + 3 ? P.R + a : Aneis.solo(P, d) + 50); olhar(f, d, q); q.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), (v[5] || 0) / GR)); nose.set(0, 0, -1).applyQuaternion(q); camQ.copy(q); lookQ.identity(); fpInit = olharLivre = curvaOn = false;
    if (pousa) { speed = 0; Pouso.assentar(!!acha(/^pousada na água/)); } else speed = Utils.clamp(vk ? vk[1] / 2.4 : 60, 40, Config.velMaxEspaco); vel.copy(nose).multiplyScalar(speed); prev.copy(pos); Pprev = null; calor = 0; Reentrada.zerar(); manNovo = true; timer = Math.max(timer, 40); trilhaReset(); Aneis.reiniciar(pos, nose);
    ancora = P === terra ? null : { P, r: pos.clone().sub(P.mesh.position), n: 4, q: q.clone() }; if (cl) TempoTeste.clima(cl[1].trim()); horaPend = null; if (ho) { const h = (+ho[1] + ho[2] / 60) % 24; if (P === terra) Espaco.acertarHora(d, h); else horaPend = { h, t: 3 }; } if (pe && (pe[1] === '1') !== !!cfg.fp) mudarFp();
    if (!cfg.sim) { $('cSim').checked = true; $('cSim').onchange({ target: $('cSim') }); } keys = {}; Simula.chegar(speed, P.atmoR && P.R + a < P.atmoR ? Simula.VCRU : Simula.VLIVRE, !!pousa); // sempre no simulador
    fecharPausa(); return '';
  }
  function soltarMissoes() { if (cena) { Portal.A.fechar(); Portal.B.fechar(); fimCena(); } Missoes.recomecar(); Missoes.carregar(LIVRE); dificuldade(); }
  function vooLivre(depois) {
    guardarPartida(); travaSalvar = true; Carteira.liberar(); Mapa.liberar(); areia = depois || (() => {});
    if (!started) { iniciar(null); return; }
    fecharPausa(); soltarMissoes(); Boosts.mostrar('tudo liberado · nada mais é salvo'); areia(); } // continua onde estava
  let travaSalvar = false, fimVisto = false; // travaSalvar: vai recarregar com outra partida, nada pode ser gravado por cima
  function guardarPartida() { const p = travaSalvar || Debug.testando ? null : partidaAgora(); if (p) Menu.salvar(p); }
  function partidaAgora() {
    if (!started || cena) return null; const E = Fenomenos.estado.uni && Fenomenos.estado.casa, P = E ? E.P : Pprev || terra, c = P.mesh.position; // noutro universo guarda o lugar de casa por onde entrou
    return { fim: fimVisto, esc: Config.escMundo, corpo: P.nome, r: E ? E.r.toArray() : [pos.x - c.x, pos.y - c.y, pos.z - c.z], q: q.toArray(), speed: Math.min(speed, Config.velMax), count, timer: Math.max(15, timer), combo, chao: !E && Pouso.solo, agua: !E && Pouso.e.agua, vis: [...visitados], mapa: Mapa.guardar(), missoes: Missoes.guardar(), cargas: Cargas.guardar(), armas: Armas.guardar(), mundos: Armas.guardarNovos(), suj: Casco.guardar(), rot: P.nome };
  }
  setInterval(() => { if (!pausadoMenu && !document.hidden) guardarPartida(); }, 6000); addEventListener('pagehide', guardarPartida);
  let ancora = null;
  // partida estragada (número inválido, campo que falta): começa de novo na pista, e o que havia fica guardado à parte
  function carregarPartida(p) {
    try { const n = a => Array.isArray(a) && a.every(Number.isFinite); if (n(p.r) && p.r.length === 3 && n(p.q) && p.q.length === 4 && Math.hypot(...p.q) > .1 && lerPartida(p)) return true; } catch (e) { console.warn('partida estragada', e); }
    try { localStorage.setItem('elyPartidaRuim', JSON.stringify(p)); } catch (_) {} return false;
  }
  function lerPartida(p) {
    Cargas.carregar(p.cargas);    manNovo = true;    fimVisto = !!p.fim; let novaP = null;
    Armas.carregarNovos(p.mundos, Config.escMundo / (p.esc || 1)); Armas.carregar(p.armas); Casco.carregar(p.suj); Cosmos.posicionar();
    const P = corpos.find(c => c.nome === p.corpo && !c.morre && !perdido(c.nome)); /* não olhar 'ativo': ao abrir, os mundos de outras estrelas ainda estão desligados pela distância, e a partida salva lá se perdia */ if (!P && !(p.armas && p.armas.length)) return false;
    if (P) { 
        pos.fromArray(p.r); if ((p.esc || 1) !== Config.escMundo) { const l = pos.length(), Ra = P.R * (p.esc || 1) / Config.escMundo; pos.setLength(P.R + Math.max(5, l - Ra)); if (P === terra && p.chao) { const u = tmp.copy(pos).normalize(), b = Planetas.portoPerto(u.x, u.y, u.z); pos.fromArray(b.d).multiplyScalar(P.R + b.alt + 5); novaP = b; } } pos.add(P.mesh.position); /* partida da escala antiga: mesma altura no mundo maior */ q.fromArray(p.q).normalize(); if (novaP) olhar(tmp3.fromArray(novaP.h), tmp2.fromArray(novaP.d), q); /* parada na Terra antiga: volta na pista mais próxima da nova */ nose.set(0, 0, -1).applyQuaternion(q); radial.copy(pos).sub(P.mesh.position).normalize(); { const g = P === terra ? Espaco.terra : P.mesh; Planetas.garantir(g, tmp.copy(radial).applyQuaternion(new THREE.Quaternion().copy(g.quaternion).invert())); } }
    Missoes.carregar(p.missoes && p.esc !== Config.escMundo ? { ...p.missoes, b: null } : p.missoes); count = p.count | 0; timer = +p.timer || 30; combo = p.combo | 0; $('n').textContent = count; dificuldade(); for (const n of p.vis || []) visitados.add(n); Mapa.carregar(p.mapa, p.vis);
    if (!P) { nascerNoEspaco(); return true; } // o mundo onde a nave estava foi destruído
    const mi = superf(P, radial); if (p.chao) { speed = 0; Pouso.assentar(p.agua); } else { Pouso.sair(); Pouso.e.trem = Pouso.e.boia = 0; speed = Math.max(40, +p.speed || 40); if (pos.distanceTo(P.mesh.position) < mi + 50) pos.copy(P.mesh.position).addScaledVector(radial, mi + 50); }
    vel.copy(nose).multiplyScalar(speed); prev.copy(pos); Pprev = null; camQ.copy(q); fpInit = false; trilhaReset(); Aneis.reiniciar(pos, nose); ancora = P === terra ? null : { P, r: pos.clone().sub(P.mesh.position) }; return true;
  }
  const iniciar = salva => {
    if (started || pausadoMenu || Intro.fase() !== 'titulo' || Telas.carregando) return;
    AudioFX.destravar(); manterTela();
    if (Pbr.falta()) { Telas.carregar(() => iniciar(salva)); return; } // Ultra: só abre com as texturas no lugar
    Telas.preparar(() => abrirVoo(salva));
  };
  const abrirVoo = salva => {
    Cargas.carregar(null); if (areia) { Missoes.recomecar(); respawn(); } else if (!(salva && carregarPartida(salva))) { const mi = salva && salva.missoes; Missoes.recomecar(); if (mi && Number.isInteger(mi.i)) try { Missoes.carregar({ ...mi, f: 'viajar', n: 0, b: null }); } catch (_) { Missoes.recomecar(); } /* o lugar se perdeu, a campanha não */ respawn(); } dificuldade();
    travarMouse();
    Menu.fechar(); Telas.fechar(); if (nq > 40) { repreparar(); quente = false; } // o que o lugar da partida acabou de criar (pista, hangares) é preparado atrás da tela de espera, e não no primeiro quadro do voo
    Intro.iniciar(() => {
      const assumir = () => { // assume a nave e a resolução no MESMO quadro em que a intro termina: nada some, nada é recriado
        pr = ren.getPixelRatio(); ema = 16.7; tAdj = ultimoT + 3000; tUp = ultimoT + 10000; Terreno.eu.visible = !cfg.fp; Terreno.corpoLeve.visible = false;
        if (!cfg.fp) Heroi.atualizar(Terreno.eu, hiper ? 1.8 : .3 + Utils.clamp(speed / 330, 0, .45), ultimoT * .001, Terreno.eu.quaternion, true, 0, heroiSt); else Heroi.ocultar();
      };
      prev.copy(pos); Pprev = null; trilhaReset();
      camQ.copy(q); fpInit = false; started = true; guardarVolta();
      const vt = Vigia.volta(); if (vt && Date.now() - vt.t < 600000) { count = vt.count | 0; timer = +vt.timer || 30; combo = vt.combo | 0; $('n').textContent = count; dificuldade(); } // o gráfico mudou no meio da partida: continua com os mesmos anéis
      assumir(); if (areia) { soltarMissoes(); soltarNoAr(dirC.copy(pos).sub(CE).normalize(), 500); Boosts.mostrar('tudo liberado · nada mais é salvo'); areia(); }
      let visto = false; try { visto = !!localStorage.getItem('ely_dica'); localStorage.setItem('ely_dica', '1'); } catch (_) {}
      if (!visto) { Boosts.mostrar(Controle.diz('mouse guia · ESPAÇO foguete · CTRL pousa', 'arraste para guiar · manche para cima: foguete · para baixo: pousa', 'analógico guia · A foguete · B pousa')); setTimeout(() => Boosts.mostrar('atravesse os anéis para ganhar tempo'), 3200); }
    });
  };
  // OBJETIVO: descobrir todos os lugares e voltar à sede. O que foi destruído não pode mais ser descoberto, então não conta.
  const perdido = n => Armas.regs.some(r => r.morre && r.nome === n);
  const mapaCompleto = () => Mapa.faltam().every(perdido);
  const lugares = () => Mapa.total - Mapa.faltam().filter(perdido).length, feitosN = () => Mapa.total - Mapa.faltam().length;
  Telas.ligar({ novo: () => iniciar(null), placa: () => prepFim ? (quente ? 0 : 1) : prepFalta || 1, /* a tela de espera só sai com tudo aquecido */ jogando: () => started, partida: () => areia ? null : partidaAgora(), fechar: fecharPausa, travar() { travaSalvar = true; },
    missao: () => Missoes.ordem(), temMissao: () => Missoes.on,
    objetivo: () => areia ? 'Tudo liberado · nada é salvo' : Missoes.on && !Missoes.aceitaJa ? 'Voo livre · próxima missão: ' + Missoes.ordem().nome : Missoes.on ? 'Missão ' + (Missoes.i + 1) + '/' + Missoes.N + ' · ' + Missoes.ordem().ordem : mapaCompleto() ? (fimVisto ? 'Mapa completo' : 'Mapa completo · volte à sede da ABSOCORP') : 'Mapa: ' + feitosN() + '/' + lugares() + ' lugares descobertos',
    config() { $('cDbg').checked = Debug.on; $('cClean').checked = cleanMode; grafInfo(); resInfo(); },
    carregar(p) { if (!started) { iniciar(p); return; } travaSalvar = true; try { localStorage.setItem('elyPartida', JSON.stringify(p)); sessionStorage.setItem('elyCarregar', '1'); } catch (_) {} location.reload(); } }); // os mundos são montados no início: trocar de partida recarrega
  function verFinal() { // com o mapa completo, a sede encerra a coleta
    if (fimVisto || !sedeOn || cena || hiper || !mapaCompleto()) return; let n = 0; try { n = +localStorage.getItem('elyFim') || 0; localStorage.setItem('elyFim', n + 1); } catch (_) {}
    fimVisto = true; pausadoMenu = true; keys = {}; down = false; tb = 0; sairLock = true; try { document.exitPointerLock(); } catch (_) {} AudioFX.pausar(true); Conquistas.marcar('fim');
    Telas.final(4418 + n, lugares(), novo => { if (novo) { Mapa.carregar({ f: [] }); visitados.clear(); mapAviso.clear(); fimVisto = false; } pausadoMenu = false; AudioFX.pausar(false); travarMouse(); guardarPartida(); });
  }
  // campanha: a tela da missão abre no chão da base (e no começo); o fim é atravessar o horizonte do Abismo
  const mzS = { pos, nose, radial, cam, sol: V(), flash: k => { elFlash.style.opacity = k; }, vibra: x => vibra(x) };
  Passagem.ligar(x => vibra(x)); Missoes.ligar({ fixouMissao, terra, corpos, superf, anel: () => Aneis.lista[0] && Aneis.lista[0].p, vibra: x => vibra(x), pousar: () => pedirPouso(true), guardar: () => guardarPartida(), coletar(p, longe) { // anel de viagem: conta, brilha e soa como os outros
    count++; if (!autoPilot) Carteira.ganhar(1); $('n').textContent = count; anelT = ultimoT; if (started && !hiper) timer = Math.min(40, timer + 4); AudioFX.anel(1 + count % 8); vibra(18); Feedback.acerto(Aneis.ALVO, 1, false, 1);
    if (!longe) for (let k = 0; k < 2; k++) { tmp.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(60).add(p); Faiscas.estouro(tmp, 16, Math.random(), 22); }
  }, soltar() { Roda.fechar(); freio = null; keys = {}; down = false; mouseR = 0; tb = 0; desligarPiloto(); if (document.pointerLockElement) { sairLock = true; try { document.exitPointerLock(); } catch (_) {} } }, aceita() { timer = Math.max(timer, 40); if (!pausadoMenu) travarMouse(); }, volta: () => travarMouse(), renova() { if (Pouso.noChao) return; atrasT = 0; Aneis.limpar(); if (zonaOn && !hiper) Aneis.recuperar(pos, nose, vel, speed); }, manual() { desligarPiloto(); }, abrir(tela = 'missao') { if (pausadoMenu || !started) return; pausadoMenu = true; tPausa = performance.now(); keys = {}; down = false; mouseR = 0; sairLock = !!document.pointerLockElement; try { document.exitPointerLock(); } catch (_) {} AudioFX.pausar(true); Musica.pausar(true); guardarPartida(); Telas.abrir(tela); } });
  function finalAbismo() {
    let n = 0; try { n = +localStorage.getItem('elyFim') || 0; localStorage.setItem('elyFim', n + 1); } catch (_) {} Missoes.fim(); try { localStorage.setItem('elyArsenal', '1'); } catch (_) {} respawn(); guardarPartida();
    pausadoMenu = true; keys = {}; down = false; tb = 0; sairLock = true; try { document.exitPointerLock(); } catch (_) {} AudioFX.pausar(true);
    Telas.final(4418 + n, 0, novo => { if (novo) { Mapa.carregar({ f: [] }); visitados.clear(); mapAviso.clear(); fimVisto = false; Missoes.recomecar(); Missoes.atrasar(2); } pausadoMenu = false; AudioFX.pausar(false); travarMouse(); guardarPartida(); }, 1);
  }
  let avisoFim = false;
  setInterval(() => { // trilha, conquistas e final: de 2 em 2 s, fora do quadro
    if (!started || pausadoMenu || document.hidden || Debug.testando || Intro.ativa()) return; const P = Pprev || terra, uni = !!Fenomenos.estado.uni, tudo = mapaCompleto(), a = pos.distanceTo(P.mesh.position) - P.R;
    Musica.cena(hiper ? 'dobra' : Altura.musica && !uni && alNivel < 2 ? 'altura' : !uni && Missoes.trilha ? Missoes.trilha : uni ? 'estranho' : alNivel === 2 ? 'perigo' : a > Math.max((P.atmoR || P.R) - P.R, RJ(P.R) * .05) ? (Date.now() / 180000 & 1 ? 'melancolia' : 'espaco') : 'mundo'); Musica.abaixar((cfg.fp && AudioFX.radioInfo().on ? .25 : Altura.musica && !hiper ? 1.3 : 1) * (Estranho.abafa > .97 ? 1 : Math.round(Estranho.abafa * 10) / 10));
    Conquistas.ver({ dt: 2, best, combo, hiper, uni, completo: tudo, mapa: Mapa.guardar().f, fp: cfg.fp, solo: Pouso.solo && !Pouso.e.agua, corpo: P.nome });
    if (tudo && !fimVisto) { if (!avisoFim) { avisoFim = true; setTimeout(() => Boosts.mostrar('mapa completo · volte à sede da ABSOCORP'), 3500); } verFinal(); }
  }, 2000);
  Menu.ligar({ comecar: iniciar, tela: t => Telas.abrir(t) });
  try { if (sessionStorage.getItem('elyCarregar')) { sessionStorage.removeItem('elyCarregar'); const p = Menu.ler(); if (p) iniciar(p); } else if (URLP.get('local')) { const m = TempoTeste.irLocal(URLP.get('local')); if (m) console.warn('?local: ' + m); } } catch (e) { console.warn(e); } // ?local=<texto do Copiar local>: abre direto ali
  // aba em segundo plano / app minimizado: abre a pausa
  const pausar = () => {
    if (!started || pausadoMenu || Intro.fase() !== 'pronto') return; // já no menu de pausa: continua nele (sem a tela de abertura por baixo)
    soltarMan(); hid = null; abrirPausa();
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) pausar(); });
  // clicou num botão do painel com o mouse: ele não guarda o foco, senão o ENTER ou o ESPAÇO seguintes o apertavam de novo no meio do voo
  addEventListener('click', e => { const b = started && !pausadoMenu && e.detail && e.target.closest && e.target.closest('.tbtn'); if (b && !b.closest('#pausa,#menu,#final,#estudio,#vigia')) b.blur(); }, true);
  // celular: o gesto de voltar (fácil de fazer sem querer guiando pela borda da tela) pausa ou fecha o menu aberto, em vez de sair do jogo
  const guardarVolta = () => { if (Cena.coarse) try { if (!(history.state && history.state.ely)) history.pushState({ ely: 1 }, ''); } catch (_) {} };
  addEventListener('popstate', () => { if (!Cena.coarse) return; if (!started) { if (Telas.atual()) { guardarVolta(); if (!Telas.voltar()) fecharPausa(); } else history.back(); return; }
    guardarVolta(); if (Telas.noFinal) return; if (Roda.aberta) Roda.fechar(); else if (Estudio.on) Estudio.fechar(); else if (pausadoMenu) { if (!Telas.voltar()) fecharPausa(); } else abrirPausa(); });
  addEventListener('blur', () => { keys = {}; down = false; mouseR = 0; }); // a janela perdeu o foco: a tecla solta lá fora não avisa, e o foguete ficava preso ligado

  // Rastros: uma fita em cada ponta de asa (como vórtices). Amostrada em PASSOS DE TEMPO FIXOS com interpolação entre um
  // quadro e outro (o espaçamento não oscila com o FPS), plana no plano das asas (sem virar para a câmera: nada de torcer
  // nem "piscar" em triângulos) e desenhada em coordenadas locais à ponta (sem tremor de precisão longe da origem).
  const NT = 40, PASSO = 1 / 60;
  const tcv = document.createElement('canvas'); tcv.width = 64; tcv.height = 4;
  { const c = tcv.getContext('2d'), g = c.createLinearGradient(0, 0, 64, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 4); }
  const tMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(tcv), vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }); // mistura normal + alpha por vértice: aparece no céu claro e no escuro
  const tIdx = []; for (let i = 0; i < NT - 1; i++) { const a = i * 2; tIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  function mkFita(mat) {
    const P = new Float32Array(NT * 6), C = new Float32Array(NT * 8), U = new Float32Array(NT * 4), g = new THREE.BufferGeometry();
    for (let i = 0; i < NT; i++) { const v = i / (NT - 1); U[i * 4] = 0; U[i * 4 + 1] = v; U[i * 4 + 2] = 1; U[i * 4 + 3] = v; }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 4)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(tIdx);
    const m = new THREE.Mesh(g, mat || tMat); m.frustumCulled = false; m.visible = false; scene.add(m);
    return { P, C, g, m, n: 0, acc: 0, pp: V(), pr: V(), h: Array.from({ length: NT }, () => ({ p: V(), r: V() })) };
  }
  fitaE = mkFita(); fitaD = mkFita(); // o escape dos motores é a chama do Heroi: sem fita própria
  const tcol = new THREE.Color(.82, .95, 1), tAlvo = new THREE.Color(), tipV = V(), rtV = V(), cmV = V();
  function trilhaReset() { if (fitaE) fitaE.n = fitaD.n = 0; }
  function empurra(f, p, r, dt) { // h[0] é a ponta "viva" (presa na asa); h[1..] são amostras fixas, uma a cada PASSO segundos
    if (f.n && p.distanceToSquared(f.pp) > 250000) f.n = 0; // teleporte/respawn: recomeça a fita
    if (!f.n) { f.h[0].p.copy(p); f.h[0].r.copy(r); f.pp.copy(p); f.pr.copy(r); f.n = 1; f.acc = 0; return; }
    f.acc += dt; let k = 0;
    while (f.acc >= PASSO && k++ < NT) { // amostra no instante exato entre o quadro anterior e este
      f.acc -= PASSO; const t = dt > 0 ? 1 - f.acc / dt : 1;
      const s = f.h.pop(); s.p.copy(f.pp).lerp(p, t); s.r.copy(f.pr).lerp(r, t).normalize(); f.h.splice(1, 0, s); f.n = Math.min(NT, f.n + 1);
    }
    f.h[0].p.copy(p); f.h[0].r.copy(r); f.pp.copy(p); f.pr.copy(r);
  }
  function montaFita(f, w0, inten) {
    const n = f.n; f.m.visible = n > 2; if (n < 3) return;
    const o0 = f.h[0].p; f.m.position.copy(o0); // vértices relativos à ponta: precisão total mesmo a milhões de unidades da origem
    const cp = cam.position;
    for (let i = 0; i < NT; i++) {
      const j = Math.min(i, n - 1), a = f.h[j].p, r = f.h[j].r;
      const u = j / (n - 1), fade = i < n ? 1 - u : 0, w = w0 * Math.pow(fade, .7) * (.35 + .65 * Math.min(1, u * 6));
      const dc = cmV.copy(a).sub(cp).length(), perto = Utils.clamp((dc - 3) / 18, 0, 1); // some ao passar rente à câmera
      const c = fade * fade * inten * perto, o = i * 6, x = a.x - o0.x, y = a.y - o0.y, z = a.z - o0.z;
      f.P[o] = x + r.x * w; f.P[o + 1] = y + r.y * w; f.P[o + 2] = z + r.z * w;
      f.P[o + 3] = x - r.x * w; f.P[o + 4] = y - r.y * w; f.P[o + 5] = z - r.z * w;
      const q4 = i * 8;
      f.C[q4] = f.C[q4 + 4] = tcol.r; f.C[q4 + 1] = f.C[q4 + 5] = tcol.g; f.C[q4 + 2] = f.C[q4 + 6] = tcol.b; f.C[q4 + 3] = f.C[q4 + 7] = c;
    }
    f.g.attributes.position.needsUpdate = f.g.attributes.color.needsUpdate = true;
  }
  function trilha(dt, boost, warp, ar) { // ar: densidade do ar (vórtice de ponta de asa só condensa no ar; no vácuo não há rastro)
    // Rastros ficam do lado de fora das asas; não os desenhe dentro do cockpit.
    if (cfg.fp || warp) { fitaE.m.visible = fitaD.m.visible = false; trilhaReset(); return; }
    rtV.set(1, 0, 0).applyQuaternion(Terreno.eu.quaternion); // lado direito da nave (inclui a inclinação)
    for (const lado of [-1, 1]) { // ponta de cada asa
      const o = Heroi.pontas[lado < 0 ? 0 : 1]; o.updateWorldMatrix(true, false); tipV.setFromMatrixPosition(o.matrixWorld);
      empurra(lado < 0 ? fitaE : fitaD, tipV, rtV, dt);
    }
    if (calor > .4) tAlvo.setRGB(1, .45, .2); else tAlvo.setRGB(.9, .94, .98); // condensação: branca (o dourado no propulsor não existia de verdade)
    tcol.lerp(tAlvo, Math.min(1, 6 * dt));
    const kAr = Math.max(Utils.clamp((ar || 0) * 4, 0, 1), Utils.clamp(calor * 2, 0, 1)); // some no espaço; na reentrada fica o plasma
    const fc = Utils.clamp(Math.max(gCarga - 1.4, Math.abs(ctlYaw) * speed / 150 - .4) / 2.2, 0, 1) * Utils.clamp(ar * 2, 0, 1); // curva fechada no ar úmido: o vórtice da ponta condensa forte
    const inten = Utils.clamp(speed / 190, .3, 1) * (boost ? .7 : .55) * kAr * (.8 + .9 * fc), w0 = (boost ? .5 : .4) * (1 + .6 * fc);
    montaFita(fitaE, w0, inten); montaFita(fitaD, w0, inten);
  }
  const rankEl = document.createElement('div');
  rankEl.id = 'rank';
  rankEl.style.cssText = 'position:fixed;right:12px;top:calc(env(safe-area-inset-top,0px) + 118px);font:600 12px system-ui,sans-serif;z-index:3;pointer-events:none;text-align:right;line-height:1.4;padding:7px 10px;max-width:46vw';
  document.body.appendChild(rankEl);
  // marcador do alvo da dobra
  const mira = document.createElement('div');
  mira.id = 'target-marker';
  mira.style.cssText = 'position:fixed;left:0;top:0;pointer-events:none;color:#7fe;font:600 12px system-ui,sans-serif;z-index:3;display:none;text-shadow:0 0 4px #000;white-space:nowrap';
  document.body.appendChild(mira); const miraM = document.createElement('div'); miraM.id = 'marcaMissao'; miraM.className = 'rmk alvo missao'; miraM.style.display = 'none'; const mmI = miraM.appendChild(document.createElement('i')), mmB = miraM.appendChild(document.createElement('b')), mmS = miraM.appendChild(document.createElement('span')); document.body.appendChild(miraM); // destino da campanha: a mesma marca do espaço, também dentro do ar
  const arEl = $('ar'), elZone = $('zone'), elFlash = HudGL.camada('flash', $('flash')), elFogo = HudGL.camada('fogo', $('fogo')); if (!HudGL.on) { Utils.soVisivel(elFlash); Utils.soVisivel(elFogo); } else arEl.remove(); // celular: seta e efeitos de tela são desenhados no 3D
  let hudN = 0, alT = 0, miraV = false, miraE = false, miraX = -1, miraY = -1; // celular: os números do HUD mudam ~4 vezes por segundo (cada troca de texto refaz a página por cima do jogo)
  let altC = 0, simRl = 0, hiperA = false, pousoT = 0, naRota = true, foraT = 0, rotaA = 9, fogoS = 0; const alS = {};
  function atualizarCamera(dt) {
    Terreno.eu.position.copy(pos);
    girQuadro(dt); qB.setFromAxisAngle(Za, bank + girA); Terreno.eu.quaternion.copy(q).multiply(qB);
    Terreno.eu.visible = !cfg.fp; tTurb += dt;
    if (!cfg.fp && (turb > .02 || bumpV > .02)) { // 3ª pessoa: a nave também treme na turbulência
      const a = turb * .035 + bumpV * .12; eJ.set(Math.sin(tTurb * 9.3) * a, Math.sin(tTurb * 7.1 + 1) * a * .5, Math.sin(tTurb * 11.7 + 2) * a * 1.4); Terreno.eu.quaternion.multiply(qJ.setFromEuler(eJ));
    }
    if (!cfg.fp && Barreira.estado.treme > .02) { const a = Barreira.estado.treme * .009; eJ.set(Math.sin(tTurb * 71) * a, 0, Math.sin(tTurb * 53 + 1) * a * 1.3); Terreno.eu.quaternion.multiply(qJ.setFromEuler(eJ)); } // perto do som: vibração curta e rápida (o balanço da turbulência fazia a nave gingar)
    bumpV *= Math.exp(-6 * dt);
    if (cfg.fp) { // primeira pessoa: a câmera segue o nariz por uma MOLA angular (atraso + leve overshoot = nave "virando/rangendo"); turbulência e solavancos entram como torque
      if (!fpInit) { fpQ.copy(q); fpW.set(0, 0, 0); fpInit = true; }
      const d = Math.min(dt, .05); fpQS.copy(fpQ);
      vX.set(1, 0, 0).applyQuaternion(fpQ); vY.set(0, 1, 0).applyQuaternion(fpQ); vZ.set(0, 0, 1).applyQuaternion(fpQ);
      qE.copy(fpQ).conjugate().premultiply(q); if (qE.w < 0) { qE.x = -qE.x; qE.y = -qE.y; qE.z = -qE.z; qE.w = -qE.w; }
      const th = 2 * Math.acos(Math.min(1, qE.w)), sn = Math.sqrt(Math.max(0, 1 - qE.w * qE.w));
      if (sn > 1e-5) vA.set(qE.x / sn, qE.y / sn, qE.z / sn); else vA.set(0, 0, 0);
      olharLivre = curvaOn = false; // o olhar livre é da 3ª pessoa: aqui a cabeça já é livre
      lagYaw += (Utils.clamp(vA.dot(vY) * th, -.32, .32) - lagYaw) * Math.min(1, 14 * d); lagPitch += (Utils.clamp(vA.dot(vX) * th, -.32, .32) - lagPitch) * Math.min(1, 14 * d);
      const om = 10, zeta = .5;
      fpW.addScaledVector(vA, om * om * th * d);
      if (turb > .01) {
        const k = turb, n1 = Math.sin(tTurb * 1.7) + .7 * Math.sin(tTurb * 4.3 + 1) + .4 * Math.sin(tTurb * 9.1 + 2), n2 = Math.sin(tTurb * 1.3 + 3) + .7 * Math.sin(tTurb * 3.7) + .4 * Math.sin(tTurb * 8.3 + 5), n3 = Math.sin(tTurb * 2.1 + 4) + .6 * Math.sin(tTurb * 5.9 + 1) + .4 * Math.sin(tTurb * 11 + 3);
        fpW.addScaledVector(vX, n1 * k * 5 * d); fpW.addScaledVector(vZ, n2 * k * 7 * d); fpW.addScaledVector(vY, n3 * k * 2 * d);
      }
      fpW.multiplyScalar(Math.exp(-2 * zeta * om * d));
      const ang = fpW.length() * d; if (ang > 1e-7) { qR.setFromAxisAngle(vA.copy(fpW).normalize(), ang); fpQ.premultiply(qR).normalize(); }
      if (curvaOn) { fpQ.copy(fpQS); fpW.set(0, 0, 0); }
      else if (th > .32) fpQ.slerp(q, 1 - .32 / th); // a vista nunca se afasta demais do nariz
      rollS += (bank * .85 + Utils.clamp(lagYaw, -.2, .2) * 1.2 - rollS) * Math.min(1, 6 * d);
      qB2.setFromAxisAngle(Za, rollS + girA); cabQ.copy(fpQ).multiply(qB2); camQ.copy(fpQ);
      if (hid !== null) cabParada = 0; if (cabToque && cabParada > .9) { const k = Math.exp(-4 * d); cabY *= k; cabP *= k; } // no toque, soltou o dedo: a cabeça volta sozinha para a frente
      cabParada += d; if (cabParada > 1.2 && Math.abs(cabY) < .12 && Math.abs(cabP) < .1) { cabY *= Math.exp(-2 * d); cabP *= Math.exp(-2 * d); } // quase de frente: a cabeça assenta sozinha
      { const k = 1 - Math.exp(-20 * d); cabYs += (cabY - cabYs) * k; cabPs += (cabP - cabPs) * k; }
      const cR = Cabine.cabeca(dt); cam.quaternion.copy(cabQ).multiply(cabecaQ.setFromEuler(eCab.set(cabPs + REPOUSO + cR.x, cabYs + cR.y, -cabYs * .03 + cR.z)));
      Cabine.olho(cabecaQ, tmp).add(OLHO).applyQuaternion(cabQ); cam.position.copy(pos).add(tmp); poseCab.position.copy(pos);
    } else {
      fpInit = false;
      if (olharLivre || curvaOn) camQ.slerp(lookQ, Math.min(1, 18 * dt)); // a câmera fica na mira; na curva, a nave vira e se alinha com ela
      else camQ.slerp(q, Math.min(1, 10 * dt));
      paradaK += ((Pouso.parada && olharLivre ? 1 : 0) - paradaK) * Math.min(1, 3 * dt);
      camDs += ((cfg.cam ? cfg.camD : 1) - camDs) * Math.min(1, 7 * dt);
      { const sb = Pouso.e.modo === 'subindo', W = Pprev || terra, al = alt > Math.max(1500, 3 * (W.H || 0)); if (sb && !afSubia || hiper && !afHip || al && !afAlto) afT = 2.6; afSubia = sb; afHip = hiper; afAlto = al; afT = Math.max(0, afT - dt); const h = Math.min(dt, .05); afV += (((afT > 0 ? 1 : 0) - afK) * 2.2 - afV * 3) * h; afK += afV * h; }
      tmp.set(0, 2.5 - 1.9 * paradaK, 8.6 + Math.min(speed * .008, 2) + paradaK).multiplyScalar(camDs * (1 + .95 * Math.max(0, afK))); // perto, com a nave grande na tela
      let cv = Altura.vista(camQ, radial, altC, (Pprev || terra).R, dt, olharLivre, lookQ); if (cfg.sim && simOn()) cv = Simula.vista(qLv.copy(cv), dt); tmp.applyQuaternion(cv); cam.quaternion.copy(cv); cam.position.copy(pos).add(tmp);
    }
    if (trocaT > 0) { trocaT = cena ? 0 : Math.max(0, trocaT - dt); const k = Utils.suave(0, 1, 1 - trocaT / TROCA); trocaA.copy(trocaP).applyQuaternion(q).add(pos).lerp(cam.position, k).addScaledVector(upV, Math.sin(k * Math.PI) * 1.1); cam.position.copy(trocaA); cam.quaternion.copy(qLv.copy(q).multiply(trocaQ).slerp(cam.quaternion, k)); }
    cam.near = cfg.fp || trocaT > 0 ? .5 : 1; // de dentro, o nariz da nave passa a menos de 1 u do olho
    for (const c of corpos) { // câmera nunca entra no terreno nem nos mundos
      const d = cam.position.distanceTo(c.mesh.position);
      if (Fundo.em === c && Fundo.tunel) { if (!cfg.fp && d < c.R - 8) Fundo.conter(cam.position, 2, Fundo.tun.i); continue; }
      if (Fundo.em === c && !cfg.fp) { const fora = c.R - pos.distanceTo(c.mesh.position) < 3, lim = c.R + (fora ? 1.8 : -1.7); /* a câmera cruza a tona de uma vez: rente a ela o plano de corte veria através da água */ if (fora ? d < lim : d > lim) cam.position.sub(c.mesh.position).multiplyScalar(lim / d).add(c.mesh.position); if (fora || d > lim) continue; } // nadando rente à tona, a câmera fica dentro d'água
      if (d < c.R + Math.max(460, c.mesh.userData && c.mesh.userData.solo ? c.mesh.userData.solo.rel.hmax + 20 : c === terra ? 2400 : 0)) { // até o topo das serras: com 460 fixos a câmera entrava nas montanhas altas
         dirC.copy(cam.position).sub(c.mesh.position).multiplyScalar(1 / d); const rs = superf(c, dirC) + (cfg.fp ? .5 : 4 - 3.2 * paradaK); /* na cabine a câmera não sai do lugar do piloto */ if (d < rs) { cam.position.copy(c.mesh.position).addScaledVector(dirC, rs);
        if (paradaK > .3) { m4.lookAt(cam.position, pos, tmp3.set(0, 1, 0).applyQuaternion(camQ)); cam.quaternion.slerp(qLv.setFromRotationMatrix(m4), paradaK); } } } // pousada, de baixo: a câmera corre rente ao chão sem perder a nave
    }
    Feedback.aplicar(dt, cam, cfg.fp); // tremida de câmera + vinheta de alerta
  }
  let emergir = false, hidroDito = false; const merS = { pos, q, nose, cima: radial, superf };
  const mnV = { pos, q, terra, corpos, bots: Bots.bots, aneis: Aneis.lista }; // o que o minimapa vê
  let calorAr = 0; const reSt = {}, mnS = { pos, nose, radial, terra, bots: Bots.bots }, ctS = { pos, q, radial, terra, corpos, bots: Bots.bots }, miS = { pos, q, radial, corpos, terraC: terra, superf, solPos: Espaco.solPos, bots: Bots.bots, vibra: x => vibra(x) };
  let mvR = { mul: 1 }; const mvS = { pos, prev, nose, q, bonus, vibra: ms => vibra(ms), tremer: k => Feedback.impacto(Math.min(1, k)), flash: k => { elFlash.style.opacity = k; } }; // cemitério de naves, casulo, baleias, encontros na dobra: maravilhas.js
  function bonus(txt, n) {
    count += n; Carteira.ganhar(n); if (count > best) { best = count; Detalhes.recorde(); $('rec').textContent = best; try { localStorage.setItem('elytraBest', best); } catch (_) {} }
    $('n').textContent = count; Boosts.mostrar(txt); AudioFX.nivel();
  }
  // na campanha a dificuldade vem da missão; no voo livre, da pontuação
  function dificuldade() { const m = Missoes.dificuldade(); Aneis.nivel = m ? m.nivel : Math.floor(count / 10); Aneis.fac = m ? m.fac : Math.max(.5, 1 - Aneis.nivel * .06); }
  function aoAtravessar(r, frac) {
    anelT = ultimoT;
    const nivel0 = Aneis.nivel, tr = r.tier, pts = Math.round(Aneis.PTS[tr] * Boosts.usarX2() * Fenomenos.fx.aneis), antes = count, perfeito = frac < .12; // centro de verdade: raro
    combo = comboT > 0 ? combo + 1 : 1; comboT = 5; if (autoPilot) autoPegos++;
    timer = Math.min(40, timer + Math.max(2.5, 6 - nivel0 * .35) * (Aneis.sim ? 1.6 : 1) * (1 + .3 * tr) + (perfeito ? 1.5 : 0) + Manhas.salva(timer) + Manhas.acertou(perfeito, frac)); // anel difícil dá mais tempo; no centro, mais ainda
    count += pts + (combo % 5 === 0 ? 1 : 0) + (perfeito ? 1 : 0); if (!autoPilot) Carteira.ganhar(count - antes); // o saldo fica com o jogador; o piloto automático não ganha
    vibra(perfeito ? 35 : 18); Feedback.acerto(Aneis.ALVO, pts + (perfeito ? 1 : 0), perfeito, combo);
    if (Missoes.campanha) { /* sem placar na campanha */ } else if (perfeito) Boosts.mostrar('PERFEITO · +' + (pts + 1)); else if (combo % 10 === 0) Boosts.mostrar('combo ×' + combo); // banner só no raro
    dificuldade();
    speed = Math.min(speed + 14, Boosts.tem('nitro') ? Config.velMaxEspaco : Config.velMax);
    for (let k = 0; k < 2; k++) { tmp.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(60).add(r.p); Faiscas.estouro(tmp, 16, Math.random(), 22); }
    AudioFX.anel(combo); Missoes.anel(frac);
    if (Math.floor(count / 10) > Math.floor(antes / 10)) { if (!Missoes.on) AudioFX.nivel(), Boosts.mostrar('nível ' + (1 + Math.floor(count / 10))); }
    if (Math.floor(count / Config.aneisParaBoost) > Math.floor(antes / Config.aneisParaBoost)) { Boosts.sortear(); Feedback.boost(); Faiscas.estouro(r.p, 40, Math.random(), 30); }
    if (count > best) { best = count; Detalhes.recorde(); $('rec').textContent = best; try { localStorage.setItem('elytraBest', best); } catch (_) {} }
    $('n').textContent = count;
    Aneis.consumir(r); atrasT = 0; // se era o anel de recuperação, a cadeia nova nasce em sequência à frente
  }

  // Errou (passou batido, anel fechado, anel apagado ou ficou para trás): perde o combo, e TODOS os anéis são apagados em sequência.
  // Uma fila nova nasce à frente, na sua linha de voo. Nunca é preciso voltar.
  function errou(txt, custo, r) {
    if (custo) timer -= custo;
    const segue = Aneis.pular(pos, nose); combo = Manhas.errou(combo, !custo); comboT = combo ? 6 : 0; atrasT = 0; Boosts.mostrar(segue && !custo ? 'passou do anel · siga o próximo' : txt); AudioFX.bate(); vibra(custo ? [40, 30, 40] : 25);
    Feedback.erro(custo); Missoes.errou();
    if (r) Faiscas.estouro(r.p, 14, .0, 14);
    if (!segue) { if (Missoes.prende) Aneis.perder(); else Aneis.recuperar(pos, nose, vel, speed); } // na missão a fila não nasce de novo à frente: continua onde estava
  }
  let fimP = null; // o recomeço espera o começo do próximo quadro: no meio dele a nave ia para a Terra ainda presa ao chão do mundo anterior, e era jogada longe
  function fim(msg) {
    AudioFX.falha(); Feedback.impacto(1); Boosts.mostrar((msg || 'tempo esgotado') + ' · ' + count + ' anéis');
    Manhas.zerar(); count = 0; $('n').textContent = 0; timer = 30; combo = 0; dificuldade();
    const mf = Missoes.falhou(!!msg); if (mf === 2) { const o = Profundo.porNome.Abismo; tmp.copy(pos).sub(o.pos).normalize(); pos.copy(o.pos).addScaledVector(tmp, o.Rh * 12); prev.copy(pos); vG.set(0, 0, 0); hiper = false; speed = 60; Pprev = null; trilhaReset(); olhar(tmp.negate().addScaledVector(Ya, .3).normalize(), Ya, q); camQ.copy(q); lookQ.copy(q); fpInit = false; nose.set(0, 0, -1).applyQuaternion(q); vel.copy(nose).multiplyScalar(speed); }
    if (mf) { Aneis.reiniciar(pos, vel); return; } // na campanha ninguém volta para o começo: perde metade dos anéis da missão
    if (!msg && Pprev && Pprev.sol) { Aneis.reiniciar(pos, vel); return; } // no Sol o tempo voa e a viagem é longa: perde os pontos, mas continua lá
    respawn();
  }
  // EXPLOSÃO (modo simulador): batida forte destrói a nave. Ela some na bola de fogo, tudo para por um instante e o voo recomeça no ar, sobre o mesmo lugar
  let boomT = 0; const boO = V(), boQ = new THREE.Quaternion(); let boC = null;
  const forte = (vn, v) => v > 60 && vn > 18 || vn > 35; // vn: velocidade contra a superfície (u/s) · v: a da nave
  // chão: a encosta à frente conta. Voar reto contra um morro é bater de frente, mesmo com o nariz no horizonte
  const contraChao = (c, d, rs) => { boO.copy(d).multiplyScalar(rs).addScaledVector(nose, 25); const l = boO.length(), s = Utils.clamp((superf(c, boO.multiplyScalar(1 / l)) - superf(c, d)) / 25, -3, 3); return (speed * (s - nose.dot(d)) + Simula.e.queda) / Math.sqrt(1 + s * s); };
  function explodir(c) {
    if (boomT > 0) return; boomT = 1.7; boC = c; boO.copy(pos).sub(c.mesh.position); boQ.copy(q); speed = 0; Simula.por(0); Simula.e.queda = 0; Simula.frente();
    Faiscas.bola(pos, c); Faiscas.estouro(pos, 140, .07, 34); Faiscas.estouro(pos, 60, .12, 16); elFlash.style.opacity = .35; AudioFX.bate(); AudioFX.armaExplosao(.8); Feedback.impacto(1); vibra([80, 40, 160]); Povo.alertar(); trilhaReset();
  }
  const presaNaBatida = () => { speed = 0; Simula.e.gas = Simula.e.queda = 0; pos.copy(boC.mesh.position).add(boO); q.copy(boQ); nose.set(0, 0, -1).applyQuaternion(q); };
  function renascer() {
    boomT = 0; AudioFX.falha(); Boosts.mostrar(Missoes.campanha ? 'a nave explodiu' : 'a nave explodiu · ' + count + ' anéis'); Manhas.zerar(); count = 0; $('n').textContent = 0; timer = 30; combo = 0; dificuldade(); Missoes.falhou(false);
    const c = boC; Pouso.sair(); Pouso.e.trem = Pouso.e.boia = 0; Pouso.e.mao = false; Simula.e.flap = 0; dirC.copy(boO).normalize(); pos.copy(c.mesh.position).addScaledVector(dirC, (c.lua || superf(c, dirC)) + 420); radial.copy(dirC);
    tmp.set(0, 0, -1).applyQuaternion(boQ); tmp.addScaledVector(dirC, -tmp.dot(dirC)); if (tmp.lengthSq() < .01) tmp.set(0, 1, 0).applyQuaternion(boQ).addScaledVector(dirC, -tmp.dot(dirC)); olhar(tmp.normalize(), dirC, q); camQ.copy(q); lookQ.copy(q); fpInit = false; nose.set(0, 0, -1).applyQuaternion(q);
    speed = 150; vel.copy(nose).multiplyScalar(speed); prev.copy(pos); Pprev = null; calor = 0; impT = 1; trilhaReset(); Simula.por(.6); Simula.frente(); Aneis.reiniciar(tmp.copy(pos).addScaledVector(nose, 300), nose);
  }
  // Direção de subida do piloto automático: começa rasa, vai ficando íngreme com a altitude e só perto do
  // espaço mistura com a direção do alvo. Mantém o rumo atual no começo e as asas sempre niveladas.
  const saTg = V(), saHz = V(), saNz = V(), autoDest = V(), dvW = V(), dvP = V();
  // META do piloto automático em cada mundo: pega ao menos AUTO_META anéis antes de partir (o Sol, difícil, pede menos).
  // O relógio de desistência só corre enquanto há anéis na zona (descendo até ela não conta).
  // A meta é longa (fica um bom tempo em cada mundo) e ele só parte com o relógio quase cheio: a viagem gasta tempo
  // (subida, carga da dobra, descida) e chegar sem tempo era morte certa.
  const AUTO_META = 60, AUTO_META_SOL = 48, AUTO_MAX = 900, AUTO_TEMPO_SAIDA = 32, AUTO_TEMPO_MIN = 9;
  // PRÓXIMO DESTINO: perto ganha, mundo ainda não visitado ganha muito (dá +8 s e pontos), o Sol só de vez em quando.
  function proximoAlvo(aqui) {
    if (Missoes.viajando) { const m = Missoes.destino(); if (m && m.pl !== aqui) { Cosmos.fixar(m); return m; } }
    let melhor = null, mk = 1e300;
    for (const d of Cosmos.destinos) {
      if (!d.pl || d.pl === aqui || d.pl.ativo === false) continue;
      const dist = d.pos.distanceTo(pos); if (dist < d.chegada + 800) continue;
      const n = autoVisitas.get(d.pl) || 0;
      const k = dist * (1 + 2.5 * n) * (visitados.has(d.pl.nome) ? 1.6 : 1) * (d.pl.sol ? 3 : 1) * (.85 + .3 * Math.random());
      if (k < mk) { mk = k; melhor = d; }
    }
    if (!melhor) return Cosmos.ciclar(pos);
    Cosmos.fixar(melhor); return melhor;
  }
  const zonaDe = c => Utils.clamp(RJ(c.R) * .4, 1800, 6000); // altura onde nascem os anéis de cada mundo
  // ROTA com desvio: se a linha reta até o alvo passa perto de outro corpo (o Sol entre você e um planeta "atrás" dele),
  // mira um ponto ao lado dele, com folga, em vez de atravessá-lo. Grava em autoDest.
  function rotaAuto() {
    autoDest.copy(autoTarget.pos);
    let melhorT = 1e30;
    const L = tmp2.copy(autoTarget.pos).sub(pos).length(); if (L < 1) return;
    tmp2.multiplyScalar(1 / L);
    for (const c of corpos) {
      if (c === autoTarget.pl || c.mesh.position === autoTarget.pos) continue;
      dvW.copy(c.mesh.position).sub(pos); const tt = dvW.dot(tmp2);
      const folga = c.R * 1.3 + 2500;
      if (tt < -folga || tt > L || tt > melhorT) continue;
      if (tt < 0 && -tt > dvW.length() * .3) continue; // o mundo já está para trás e a saída é para cima: com o destino a pino, ele virava obstáculo e a nave dava voltas
      dvP.copy(dvW).addScaledVector(tmp2, -tt); let d = dvP.length();
      if (d >= folga) continue;
      if (d < 1e-3) { dvP.set(tmp2.y, -tmp2.x, 0); if (dvP.lengthSq() < 1e-6) dvP.set(0, tmp2.z, -tmp2.y); d = 0; }
      dvP.normalize(); melhorT = tt;
      autoDest.copy(c.mesh.position).addScaledVector(dvP, -folga * 1.25); // contorna pelo lado em que já está
      if (tt < 0) autoDest.addScaledVector(tmp2, folga); // já passando por ele: segue tangente e para a frente
    }
  }
  function saidaDaAtmosfera(out) {
    const P = Pprev || terra, thr = Math.max(700, Math.min(RJ(P.R) * .0834, 1800)), h = Utils.clamp(alt / thr, 0, 1);
    saTg.copy(autoDest).sub(pos).normalize();
    saHz.copy(saTg).addScaledVector(radial, -saTg.dot(radial));
    saNz.copy(nose).addScaledVector(radial, -nose.dot(radial));
    if (saNz.lengthSq() < 1e-4) saNz.copy(saHz);
    if (saHz.lengthSq() < 1e-4) saHz.copy(saNz);
    if (saHz.lengthSq() < 1e-4) saHz.set(1, 0, 0).addScaledVector(radial, -radial.x);
    saNz.normalize(); saHz.normalize();
    saHz.lerp(saNz, 1 - Utils.suave(.12, .6, h)).normalize(); // sobe reto primeiro e só depois curva para o alvo
    const ang = Utils.lerp(.3, 1.35, Utils.suave(0, 1, h));
    out.copy(saHz).multiplyScalar(Math.cos(ang)).addScaledVector(radial, Math.sin(ang));
    const w = Utils.suave(.65, 1, h) * Utils.suave(-.15, .2, saTg.dot(radial)); // alvo abaixo do horizonte: continua subindo
    out.lerp(saTg, w).normalize();
  }
  // ---- MIRA ASSISTIDA: o nariz chegou perto de um mundo? a nave "agarra" a mira (travadinha curta) e segue
  // puxando de leve para ele, para não passar batido. Virar com vontade solta a trava.
  // a caminho da missão só o mundo dela conta: chegando à Lua, a mira pegava Ceres, quase atrás dela, e virava a nave para lá. Quem larga a rota volta a mirar o que quiser
  const mundoFoco = () => { const c = Missoes.on && Missoes.corpo; return c && c.mesh && naRota && (rotaA < .35 || pos.distanceTo(c.mesh.position) < c.R * 60) ? c : null; };
  // o globo de um mundo próximo tampa este ponto?
  const mAt = V(), mAc = V(); const tampa = (p, c, P) => { if (!P || !P.mesh || P === c) return false; mAt.copy(p).sub(pos); const d = mAt.length(); mAc.copy(P.mesh.position).sub(pos); if (mAc.lengthSq() > P.R * P.R * 25) return false; /* de longe o globo é só um ponto: quem está atrás dele continua marcado */ const k = mAc.dot(mAt) / (d || 1); return k > 0 && k < d && mAc.lengthSq() - k * k < P.R * P.R * .98; };
  const atrasDe = (p, c, P) => tampa(p, c, P) || tampa(p, c, Missoes.on && Missoes.corpo);
  let miraveis = null; // corpos + lugares pequenos do espaço (maravilhas.js)
  const mDir = V(), qM = new THREE.Quaternion();
  function mirarAssistido(dt, P, alt, livre) {
    miraT = Math.max(0, miraT - dt); miraLivre = Math.max(0, miraLivre - dt);
    if (cena) return; // a cena do portal pilota a nave
    if (!started || autoPilot || olharLivre || curvaOn || !(livre || hiper) || Intro.ativa()) { miraC = null; return; }
    let melhor = null, melhorK = 1, melhorA = 0; const daM = mundoFoco();
    for (const c of miraveis || (miraveis = { l: ['Cemitério de Naves', 'Casulo', 'Voraz'].map(n => alvosPortal.find(o => o.nome === n)), *[Symbol.iterator]() { yield* corpos; yield* this.l; } })) {
      if (c.ativo === false) continue; // planeta de outro sistema: não se mira nem se viaja até ele
      mDir.copy(c.mesh.position).sub(pos); const d = mDir.length();
      if (d - c.R < c.R * 2.5 || d < 1) continue; // o mundo em que você está não conta
      if (daM && c !== daM || atrasDe(c.mesh.position, c, P)) continue; // fora da missão, ou escondido atrás do globo
      const a = Math.acos(Utils.clamp(mDir.dot(nose) / d, -1, 1));
      const lim = Math.asin(Math.min(1, c.R / d)) + (c === miraC ? .16 : .08); // ~4,6° além da borda; quem já está travado solta só a ~9°
      const k = a / lim;
      if (k < melhorK) { melhorK = k; melhor = c; melhorA = a; }
    }
    if (melhor !== miraC) {
      if (melhor && !miraLivre) { if (hiper || boost) miraT = .9; AudioFX.tick && AudioFX.tick(); Feedback.tique && Feedback.tique(false); Boosts.mostrar('◎ mirado: ' + melhor.nome + (hiper ? '' : Cena.cmd(' · segure o foguete para ir · 1: ações'))); }
      if (!melhor && miraC) miraLivre = .4; // acabou de soltar: não agarra de novo no mesmo instante
      miraC = melhor && !miraLivre ? melhor : null;
    }
    if (!miraC || melhorA < 1e-4 || !(hiper || boost)) return; // passeando ou tirando foto, a mira só marca o mundo: quem vira a nave é o piloto
    mDir.copy(miraC.mesh.position).sub(pos).normalize();
    olhar(mDir, radial.lengthSq() > .5 ? radial : Ya, qM);
    const forca = (miraT > 0 ? 3.2 : 1.4) * (1 - .6 * melhorK); // forte na travada, depois um imã leve
    q.slerp(qM, Math.min(1, forca * dt));
    nose.set(0, 0, -1).applyQuaternion(q).normalize();
  }
  // ---- RADAR: ícone + nome + distância de todos os mundos e lugares exploráveis (no espaço tudo é longe e pequeno)
  let rankH = ''; let dopK = 0, dopOp = -1, microT = 60 + Math.random() * 60;
  const elDopp = document.createElement('div'); elDopp.id = 'dopp'; document.body.appendChild(elDopp);
  let alRad = 0, alTurb = 0, alNivel = 0, alNome = '', alTxt = '';
  const elAlerta = document.createElement('div'); elAlerta.id = 'alerta'; elAlerta.className = 'n0'; document.body.appendChild(elAlerta);
  const radarEl = document.createElement('div'); radarEl.id = 'radar'; document.body.appendChild(radarEl);
  const KM = 1 / Config.kmU;
  const fmtKm = u => { const km = u * KM; return km >= 1e6 ? (km / 1e6).toFixed(km >= 1e7 ? 0 : 1).replace('.', ',') + ' mi km' : km >= 1000 ? Math.round(km / 1000) + ' mil km' : Math.round(km) + ' km'; };
  const fmtLuz = u => { const s = u / Config.cLuz; return s < 1 ? '<1 s' : s < 90 ? Math.round(s) + ' s' : s < 5400 ? Math.round(s / 60) + ' min' : s < 172800 ? (s / 3600).toFixed(1).replace('.', ',') + ' h' : s < 3.15e7 * 2 ? Math.round(s / 86400) + ' dias' : (s / 3.156e7).toFixed(1).replace('.', ',') + ' anos'; }; // tempo que a luz e o rádio levam
  const ANOES = { Ceres: 1, 'Plutão': 1, 'Éris': 1 };
  const radarItens = [], CINZA = '#8b9099'; // mundo não mapeado: sem nome e sem cor
  const novoItem = (o) => {
    const el = document.createElement('div'); el.className = 'rmk ' + (o.cls || '');
    el.innerHTML = '<i></i><b></b><span></span>'; radarEl.appendChild(el);
    const it = Object.assign({ el, ic: el.children[0], nm: el.children[1], ds: el.children[2], p: V(), on: false, txt: '', cor: '' }, o);
    it.ic.textContent = o.icone; it.nm.textContent = o.nome; el.style.setProperty('--c', o.cor); el.style.display = 'none';
    radarItens.push(it); return it;
  };
  const css = c => '#' + new THREE.Color(c).getHexString();
  for (const c of corpos) {
    if (c === terra) novoItem({ corpo: c, nome: 'Terra', icone: '◉', cor: '#7fd0ff', cls: 'mundo', desc: 'casa' });
    else if (c.sol) novoItem({ corpo: c, nome: 'Sol', icone: '☀', cor: '#ffc24a', cls: 'mundo sol', desc: '' });
    else if (c.nome === 'Lua') novoItem({ corpo: c, nome: 'Lua', icone: '☾', cor: '#dfe6ee', cls: 'mundo' });
    else novoItem({ corpo: c, nome: c.nome, icone: ANOES[c.nome] ? '◌' : '●', cor: css(c.atmoCor || 0x88aadd).replace('#000000', '#9ab'), cls: 'mundo' + (ANOES[c.nome] ? ' anao' : ''), desc: ANOES[c.nome] ? 'planeta anão' : '' });
  }
  for (const sy of Cosmos.sistemas) if (sy.estrela) novoItem({ fixo: sy.pos, sis: sy, nome: sy.nome, icone: '✦', cor: css(sy.estrela.material.color), cls: 'mundo sol', desc: sy.bin ? 'sistema binário' : 'sistema distante' });
    else if (sy.rotulo) novoItem({ fixo: sy.pos, sis: { rEst: sy.entrada / 3 }, nome: sy.nome, icone: '●', cor: '#9fb4d9', cls: 'mundo', desc: 'planeta sem estrela' });
  for (const o of Profundo.objetos) novoItem({ fixo: o.pos, sis: o.sis, nome: o.nome, icone: o.icone, cor: o.cor, cls: 'mundo sol', desc: o.desc });
  for (const cp of Cosmos.campos) novoItem({ campo: cp, nome: cp.nome === 'Kuiper' ? 'Cinturão de Kuiper' : 'Cinturão de asteroides', icone: '⁂', cor: cp.nome === 'Kuiper' ? '#a9d4ff' : '#d8b48a', cls: 'area' });
  novoItem({ fixo: Cosmos.estacao.position, nome: 'Estação espacial', icone: '✚', cor: '#e8f4ff', cls: 'area', perto: 600000 });
  { const Pl = corpos.find(c => c.nome === 'Plutão'); if (Pl) { Fundo.atualizar(0, 0, cam, pos, Espaco.solPos, corpos); novoItem({ fixo: Fundo.boca, tunel: Pl, nome: 'Túnel de gelo', icone: '◠', cor: '#8fe0ff', cls: 'area', perto: Pl.R * 12 }); } }
  novoItem({ fixo: Absocorp.sede.mesh.position, nome: 'ABSOCORP', icone: '◬', cor: '#b98cff', cls: 'area', perto: 3e6 });
  for (const b of Bots.bots) novoItem({ bot: b, fixo: b.pos, nome: b.nome + ' · ' + b.corp, icone: '◆', cor: css(b.cor), cls: 'area nave' }); // naves das outras corporações
  for (const cm of Fenomenos.cometas) novoItem({ fixo: cm.p, nome: 'Cometa de gelo', icone: '☄', cor: '#9fe6ff', cls: 'area', perto: 900000 });
  novoItem({ casa: 1, tipoB: 1, fixo: V(), nome: 'CASA', icone: '⌂', cor: '#8fe6ff', cls: 'mundo' }); novoItem({ tipoB: 2, fixo: V(), nome: 'Buraco de minhoca', icone: '◎', cor: '#c9a8ff', cls: 'area' });
  novoItem({ missao: 1, fixo: Missoes.base.p, nome: 'Área da missão', icone: '⌂', cor: '#ffc64a', cls: 'mundo' });
  let uniR = null, rkF = false; const rL = V(), rA = V();
  const rF = V(), tmpFw = V();
  let radarQ = 0; const VAGAS = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5];
  function atualizarRadar(P, alt, livre, alvoFixo) {
    const agora = performance.now() / 1000;
    const noEspaco = started && !Intro.ativa() && (livre || hiper || alt > RJ(P.R) * .2);
    radarEl.style.display = noEspaco ? '' : 'none';
    if (!noEspaco) return false;
    if (Mapa.semSinal || Missoes.fx.cego) { radarEl.style.display = 'none'; return true; } // mundo não mapeado: aqui o radar não funciona
    const W = innerWidth, H = innerHeight, peq = W < 640 || H < 480, ocupados = [];
    radarEl.classList.toggle('peq', peq);
    const uni = Fenomenos.estado.uni, wh = Fenomenos.estado.wh; if (uni !== uniR) { uniR = uni; for (const it of radarItens) { it.oculto = undefined; it.nmA = null; it.nmT = 0; } } // outro universo: outros nomes, tudo cinza menos a porta de casa
    // distância de cada um (para ordenar: perto primeiro ganha o espaço da tela)
    for (const it of radarItens) {
      if (it.corpo) { it.p.copy(it.corpo.mesh.position); it.d = Math.max(0, pos.distanceTo(it.p) - it.corpo.R); }
      else if (it.campo) { // ponto mais próximo da faixa do cinturão
        const cp = it.campo; cp.paraLocal(pos, rL); const rr = Math.hypot(rL.x, rL.z) || 1, r = Utils.clamp(rr, cp.r1, cp.r2);
        const dentro = rr === r && Math.abs(rL.y) < cp.h * 3;
        rA.set(rL.x / rr * r, 0, rL.z / rr * r); cp.paraMundo(rA, it.p); it.d = dentro ? 0 : pos.distanceTo(it.p);
      } else { if (it.tipoB && wh) it.fixo.copy(wh.p); it.p.copy(it.fixo); it.d = pos.distanceTo(it.p); }
    }
    radarItens.sort((a, b) => a.d - b.d);
    const mFoco = mundoFoco(); let nBorda = 0, nNaves = 0, nOutros = 0; const foco = (boost || hiper) && Missoes.vivo; // sem missão (voo livre, campanha terminada) as marcas ficam sempre: são elas que dizem aonde ir · com o foguete ligado a tela é da nave e dos anéis: só o destino e o que estiver na mira têm marca. As outras voltam ao soltar, para escolher aonde ir
    const ehAlvo = it => !!alvoFixo && (it.corpo ? alvoFixo.pl === it.corpo : !!it.fixo && !alvoFixo.pl && it.fixo === alvoFixo.pos), escolhido = !!alvoMarcado();
    for (const it of radarItens) {
      let mostra = true; const ma = ehAlvo(it), mk = ma && escolhido; /* fixado no mapa: a marca não some, esteja onde estiver */ if (it.tipoB && (!wh || (wh.tipo === 'volta') !== !!it.casa)) mostra = false; if (uni && !it.tipoB && !it.corpo && !it.sis) mostra = false;
      if (mostra && !mk && !it.missao && !it.casa && (it.corpo || it.sis || it.campo) && (mFoco && it.corpo !== mFoco && it.corpo !== terra || atrasDe(it.p, it.corpo, P))) mostra = false; // nada de marca atravessando o globo, nem de outros mundos na chegada da missão
      if (it.missao && !Missoes.baseVista) mostra = false; if (it.corpo && it.corpo === P && alt < P.R * 2.5) mostra = false; // já está nele
      if (it.corpo && it.corpo.ativo === false && !mk) mostra = false; // planeta de outro sistema: invisível daqui
      if (it.sis && it.d < it.sis.rEst * 3) mostra = false; // já está na estrela
      if (it.bot && (it.bot.labOn || it.d > 400000 || ++nNaves > (peq ? 2 : 4))) mostra = false; // só as mais próximas; quem já tem etiqueta na tela não repete
      if (it.perto && it.d > it.perto) mostra = false; // estação e cometas só aparecem perto da Terra
      if (it.campo && !Cosmos.sistemas[0].ativo) mostra = false; // cinturões do Sistema Solar não aparecem de outro sistema
      if (it.campo && it.d === 0) mostra = false; // dentro do cinturão o aviso é o próprio cinturão
      if (mostra && !it.missao && !it.casa && !(it.corpo && (it.corpo === miraC || it.corpo === Missoes.corpo)) && !ma && !(it.fixo && it.fixo === Missoes.ponto) && (foco || peq && ++nOutros > 4)) mostra = false;
      if (!mostra) { if (it.on) { it.el.style.display = 'none'; it.on = false; } continue; }
      Relat.aberrar(tmp.copy(it.p), cam.position); rF.copy(tmp).sub(cam.position); const atras = rF.dot(tmpFw.set(0, 0, -1).applyQuaternion(cam.quaternion)) < 0; tmp.project(cam); let mx = tmp.x, my = tmp.y; // 'atrás' pelo produto escalar: objetos além do alcance da câmera (z > 1) continuam na frente; posição aparente (aberração abaixo da luz)
      if (atras) { mx = -mx; my = -my; }
      const mirado = it.corpo && it.corpo === miraC, daMissao = it.missao || it.corpo && it.corpo === Missoes.corpo || it.fixo && it.fixo === Missoes.ponto, alvo = it.casa || daMissao || ma;
      const vis = !atras && Math.abs(mx) < .96 && Math.abs(my) < .94;
      if (!vis && it.bot) { if (it.on) { it.el.style.display = 'none'; it.on = false; } continue; }
      if (!vis && !mirado && !alvo && !it.tipoB && nBorda >= (peq ? 3 : 5)) { if (it.on) { it.el.style.display = 'none'; it.on = false; } continue; } // na borda só os mais próximos
      let ang = 0;
      if (!vis) { nBorda++; const k2 = 1 / Math.max(Math.abs(mx) / .9, Math.abs(my) / .86, 1e-4); mx *= k2; my *= k2; ang = Math.atan2(-my * H, mx * W); }
      let sx = (mx * .5 + .5) * W, sy = (-my * .5 + .5) * H;
      if (!vis) { sx = Utils.clamp(sx, 16, W - 16); sy = Utils.clamp(sy, peq ? H > W ? 236 : 128 : 176, H - (peq ? H > W ? 216 : 110 : 72)); } // fora dos painéis do HUD
      const esq = sx > W * .62; // na direita o nome vai para o lado de dentro da tela
      // CORPOS NA MESMA LINHA: cada nome desce ou sobe até achar lugar livre, formando uma lista ao lado; o ícone fica no ponto certo. Começa pelo lugar do quadro anterior, para não pular
      let livreTxt = false; const lw = 24 + it.nome.length * 7 + (vis && (!peq || mirado || alvo) || alvo && !peq ? 8 + (it.txt || '').length * 5.6 : 0), lx = esq ? sx - 12 - lw : sx + 12, v0 = (it.volta = (it.volta | 0) + 1) % 60 ? it.vaga || 0 : 0; // de tempos em tempos tenta voltar para junto do ícone
      if (daMissao) livreTxt = true; else for (let k = -1; k < VAGAS.length; k++) { const g = k < 0 ? v0 : VAGAS[k], ly = sy + g * 20; if (ly < 12 || ly > H - 12) continue; let bate = false; for (const o of ocupados) if (lx < o[0] + o[2] && o[0] < lx + lw && Math.abs(o[1] - ly) < 19) { bate = true; break; } if (!bate) { livreTxt = true; it.vaga = g; break; } }
      if (!livreTxt) it.vaga = 0; const vaga = daMissao ? 0 : it.vaga || 0; if (vaga !== it.vagaA) { it.vagaA = vaga; it.el.style.setProperty('--dy', vaga * 20 + 'px'); }
      if (livreTxt || mirado || alvo) ocupados.push([lx, sy + vaga * 20, lw]); ocupados.push([sx - 10, sy, 20]);
      const cls = 'rmk ' + (it.cls || '') + (vis ? '' : ' borda') + (mirado ? ' mirado' : '') + (alvo ? ' alvo' : '') + (daMissao ? ' missao' : '') + (livreTxt || mirado || alvo ? '' : ' mudo') + (esq ? ' esq' : '');
      if (cls !== it.clsA) { it.el.className = cls; it.clsA = cls; }
      if (it.oculto !== false && (!it.nmT || agora > it.nmT)) { it.nmT = agora + .5; const oc = !it.missao && !Mapa.conhecido(it.nome); if (oc !== it.oculto) { it.oculto = oc; it.el.style.setProperty('--c', oc ? CINZA : it.cor); } const nm = it.nome; if (nm !== it.nmA) it.nm.textContent = it.nmA = nm; it.txt = ''; } // não mapeado: cinza
      if (it.txt === '' || (radarQ & 7) === 0 || mirado !== it.mirA) { const txt = daMissao && !mirado ? fmtKm(it.d) : (mirado ? 'MIRADO · ' : '') + fmtKm(it.d) + (mirado || alvo && !it.casa ? ' · luz/rádio ' + fmtLuz(it.d) : '') + (it.desc && (mirado || alvo) && !it.oculto ? ' · ' + it.desc : '');
      if (txt !== it.txt) { it.ds.textContent = txt; it.txt = txt; } }
      it.mirA = mirado;
      it.el.style.transform = 'translate(' + sx.toFixed(1) + 'px,' + sy.toFixed(1) + 'px)' + (esq ? ' translateX(calc(-100% + 18px))' : '');
      it.ic.style.transform = vis ? '' : 'rotate(' + ang.toFixed(3) + 'rad)';
      if (!vis && it.ic.textContent !== '➤') it.ic.textContent = '➤'; else if (vis && it.ic.textContent !== it.icone) it.ic.textContent = it.icone;
      if (!it.on) { it.el.style.display = ''; it.on = true; }
    }
    radarQ++; return true;
  }
  // ---------- PORTAL CINEMATOGRÁFICO: tecla 1 com um mundo mirado ----------
  // faixas de cinema → a nave acelera rumo a um portal que se abre à frente → mergulha (clarão) → sai por outro portal
  // perto do mundo mirado, disparada na direção dele → o portal fecha e o controle volta. A física do jogo move a nave;
  // a cena só define direção e velocidade, e a câmera de cinema se mistura à do jogo no fim.
  const cnP = V(), cnL = V(), cnU = V(), cnM = new THREE.Matrix4(), cnQ = new THREE.Quaternion(), cnGP = V(), cnGQ = new THREE.Quaternion();
  // estrelas dos outros sistemas também são destino do portal (a dobra leva até a entrada do sistema; o portal, direto)
  const alvosPortal = corpos.concat(Cosmos.sistemas.filter(s => s.estrela).map(s => ({ nome: s.nome, mesh: { position: s.pos }, R: s.rEst, sol: true, estrela: true, saidaD: s.entrada })),
    Profundo.objetos.map(o => ({ nome: o.nome, mesh: { position: o.pos }, R: o.R, sol: true, estrela: true, saidaD: o.chegada * 1.05 }))); // e o espaço profundo (nebulosas, pulsar, buraco negro…)
  for (const o of Profundo.objetos) Cosmos.destinos.push({ nome: o.nome, sys: o.sis, pl: null, pos: o.pos, chegada: o.chegada }); // também são destinos da dobra (T cicla)
  alvosPortal.push(Absocorp.sede); Cosmos.destinos.push({ nome: Absocorp.sede.nome, sys: Cosmos.sistemas[0], pl: null, pos: Absocorp.sede.mesh.position, chegada: 1700 });
  Mapa.registrar(alvosPortal.concat(Cosmos.destinos).map(c => c.nome).filter(n => n !== 'ABSOCORP'));
  // MAPEAMENTO: em que lugar não descoberto a nave está (mundo perto, ou estrela/objeto distante) e se já entrou na atmosfera dele
  let mapT = 0, mapN = null, mapE = false; const mapAviso = new Set();
  const altDescobre = P => Math.max((P.atmoR || P.R) - P.R, RJ(P.R) * .05); // mundo sem ar: um voo baixo
  function mapear(dt, P, alt) {
    if (!started || cena || hiper || Intro.ativa()) { Mapa.passo(0, null); mapN = null; mapT = 0; return; }
    if ((mapT -= dt) <= 0) { mapT = .5; mapE = false; mapN = P.nome && alt < P.R * 2.5 ? P.nome : null;
      if (!mapN || Mapa.conhecido(mapN)) for (const c of alvosPortal) if (c.estrela && !Mapa.conhecido(c.nome) && pos.distanceTo(c.mesh.position) < c.saidaD * 1.3) { mapN = c.nome; mapE = true; break; } }
    const n = Mapa.passo(dt, mapN, mapE, !mapE && mapN === P.nome && alt < altDescobre(P));
    if (n) { Boosts.mostrar(n + ' · descoberto'); AudioFX.nivel(); vibra(40); }
    else if (Mapa.semSinal && !mapAviso.has(mapN)) { mapAviso.add(mapN); Boosts.mostrar(mapE ? 'sem sinal · fique por perto para descobrir' : 'sem sinal · entre na atmosfera para descobrir'); }
  }
  setInterval(() => { if (!started || pausadoMenu || document.hidden || Debug.testando || Intro.ativa()) return; if (Pouso.solo && Pprev && Pprev.nome === 'Lua') Oficina.marcar('lua'); Oficina.ver(2, { best, mapa: Mapa.guardar().f }); }, 2000); // desbloqueio de pinturas
  function alvoPortal() {
    { const m = alvoMarcado(); if (m && pos.distanceTo(m.mesh.position) - m.R > m.R * 2.5) return m; } // o que foi fixado no mapa manda
    { const m = alvoMissao(); if (m) return m; }
    if (miraC) return miraC;
    let melhor = null, mk = .2; // senão: o mundo mais perto do centro da tela (até ~11° além da borda) — vale também no olhar livre
    const vis = cnU.set(0, 0, -1).applyQuaternion(cam.quaternion);
    for (const c of alvosPortal) {
      if (c.ativo === false) continue; // planeta de outro sistema: não se mira nem se viaja até ele
      mDir.copy(c.mesh.position).sub(pos); const d = mDir.length();
      if (d - c.R < c.R * 2.5 || d < 1) continue;
      const k = Math.acos(Utils.clamp(mDir.dot(vis) / d, -1, 1)) - Math.asin(Math.min(1, c.R / d));
      if (k < mk) { mk = k; melhor = c; }
    }
    return melhor;
  }
  const dC = V(); let origemPortal = null; // origemPortal: de onde saiu no último portal (o portal de retorno volta para lá)
  const prot = Bolha.criar({ esc: 1.22, ambar: true, plano: true, giro: -1, ativas: true }); // campo de proteção: outra bolha (âmbar, anel horizontal, gira ao contrário)
  let btPortalT = 0; const elPortal = $('bportal');
  const EMERGE = .5; // s com o portal de saída abrindo, vazio, antes da nave irromper
  function irPraCasa() { // de outro universo, a qualquer hora: N, o aviso no alto da tela ou a roda
    if (Missoes.fx.auto || !started || cena || freio || !Fenomenos.estado.uni) return; if (Fundo.em) { Boosts.mostrar('saia daqui primeiro'); return; } if (Pouso.noChao) Pouso.sair(); Orbita.zerar(); if (Fenomenos.voltar()) vibra(40);
  }
  Fenomenos.botaoCasa.onclick = e => { e.stopPropagation(); irPraCasa(); };
  // roda de ações (tecla 1): por enquanto só o Portal — a viagem normal continua sendo a dobra, no propulsor
  function abrirRoda() {
    if (Missoes.fx.auto || !started || cena || freio || pausadoMenu || Intro.ativa()) return;
    const c = alvoPortal() || (hiper ? destinoDobra() : null), noL = c === missaoC && missaoL();
    const ri = noL ? { nome: 'Missão', cor: '#ffc64a' } : c && radarItens.find(r => r.corpo === c || (r.fixo && r.fixo === c.mesh.position)); // nome e cor do destino, mostrados na roda
    const dica = Controle.diz('clique para ir', 'toque para ir', 'A para ir'), freia = hiper ? 'para a dobra → ' : '→ ';
    const ret = destinoRetorno(), est = { nome: 'Estação espacial', mesh: { position: Cosmos.estacao.position }, R: 150, saidaD: 260 };
    const longe = (d, lim) => pos.distanceTo(d.mesh.position) > lim;
    const fora = !!Fenomenos.estado.uni, novo = !!c && !Mapa.conhecido(noL ? noL.c.nome : c.nome); // mundo não descoberto: o portal não chega lá, só a dobra
    Roda.abrir([
      { nome: 'PORTAL', icone: '◎', destino: ri ? ri.nome : c ? c.nome : '', trava: novo, cor: ri ? !novo ? ri.cor : CINZA : '', ok: !!c && !novo, dica,
        sub: fora ? 'só há portal para casa' : novo ? 'não descoberto' : c ? freia + c.nome : 'mire num mundo', acao: () => portal(c) },
      fora ? { nome: 'CASA', icone: '⌂', destino: 'CASA', cor: '#8fe6ff', ok: true, dica, sub: 'voltar para casa', acao: irPraCasa } : { nome: 'RETORNO', icone: '↺', destino: ret.nome, cor: '#9fe6ff', ok: longe(ret, 20000), dica,
        sub: longe(ret, 20000) ? freia + ret.nome : 'você já está aqui', acao: () => portal(ret) },
      { nome: 'ALEATÓRIO', icone: '⚄', destino: '???', cor: '#ffd27a', ok: !fora, dica,
        sub: fora ? 'só há portal para casa' : hiper ? 'para a dobra e salta' : 'salto às cegas', acao: () => { const s = sortearDestino(); if (s) { Boosts.mostrar('✦ salto às cegas · ' + s.nome); portal(s); } } },
      { nome: 'ESTAÇÃO', icone: '✚', destino: 'Estação espacial', cor: '#e8f4ff', ok: !fora && Cosmos.estacaoViva && longe(est, 6000), dica,
        sub: fora ? 'só há portal para casa' : !Cosmos.estacaoViva ? 'destruída' : longe(est, 6000) ? freia + 'Estação espacial' : 'você já está aqui', acao: () => portal(est) },
      { nome: 'ARMAS', icone: '✺', destino: '', cor: '#ff8a4a', ok: armasOk(), trava: !armasOk(), dica, sub: !armasOk() ? 'termine a campanha' : Controle.diz('tecla 3', 'destruir', 'destruir'), acao: abrirArmas },
      sedeOn ? { nome: 'PINTURA', icone: '◐', destino: '', cor: '#b98cff', ok: true, dica, sub: 'cor e material', acao: irPintar } : { nome: 'DOIS PORTAIS', icone: '◎', destino: '', cor: '#3aa0ff', ok: !fora && !hiper, dica: Controle.diz('tecla 2', 'pôr aqui', 'A põe aqui'), sub: fora ? 'só há portal para casa' : hiper ? 'saia da dobra' : Fenda.tipo === 'meu' && Fenda.ativa && !Fenda.ligadas ? 'pôr o segundo' : 'entre e saia', acao: porFenda }]);
    AudioFX.tick && AudioFX.tick();
  }
  // ---------- ARMAS (tecla 3): destruir o corpo que está perto ----------
  const dirMira = () => olharLivre ? cnU.set(0, 0, -1).applyQuaternion(lookQ) : nose; // no olhar livre vale para onde se olha
  let tiroT = 0, tiroR = null; // depois do disparo a nave (e a vista) se alinham com o alvo
  function alinharTiro(dt) {
    if (tiroT <= 0) return; tiroT -= dt; if (hiper || cena || Pouso.noChao) { tiroT = 0; return; }
    olhar(tmp.copy(tiroR.pos).sub(pos).normalize(), radial.lengthSq() > .5 ? radial : Ya, qd); const k = Math.min(1, 3.4 * dt) * Math.min(1, tiroT * 2);
    q.slerp(qd, k); nose.set(0, 0, -1).applyQuaternion(q).normalize(); if (olharLivre) lookQ.slerp(qd, k);
  }
  let avisoTun = false, rodaArmas = false, keys3 = false; const elArmas = $('barmas');
  // as armas são o prêmio do fim da campanha: antes dela, destruir um mundo quebraria a linha das missões
  const armasOk = () => !!Missoes.st.zerou;
  function abrirArmas() {
    if (Missoes.fx.auto) return;
    if (!armasOk()) { if (started) Boosts.mostrar('armas · termine a campanha'); return; }
    if (!started || cena || freio || pausadoMenu || Intro.ativa()) return;
    const fora = !!Fenomenos.estado.uni; // noutro universo nada dispara: os corpos são os mesmos, e o estrago apareceria no universo do jogador
    const r = !fora && !hiper && !Pouso.noChao && !Fundo.em && Armas.mirar(pos, dirMira()), nome = r ? r.nome : '', off = fora ? 'só no seu universo' : hiper ? 'saia da dobra' : Fundo.em ? 'saia daqui primeiro' : Pouso.noChao ? 'decole primeiro' : 'chegue perto de um corpo';
    const tn = fora || hiper || Pouso.noChao || Fundo.em ? null : Armas.terreno(pos, dirMira()); Armas.aquecer(ren, cam); keys3 = true; rodaArmas = true;
    const it = (n, icone, cor, txt, modo) => ({ nome: n, icone, cor, destino: nome, ok: !!r, dica: txt, sub: r ? txt : off, acao: () => atirar(r, modo) });
    Roda.abrir([it('LASER', '✺', '#ff8a4a', r && r.astro ? 'supernova: leva os mundos em volta' : 'explode', 0), null,
      { nome: 'SEMENTE', icone: '❂', cor: '#7dffc8', destino: tn && !tn.nao ? 'mundo novo' : '', ok: !!tn && !tn.nao, dica: tn && tn.de ? 'junta os destroços' : 'cria um mundo', sub: !tn ? off : tn.nao || (tn.de ? 'junta os destroços' : 'cria um mundo'), acao: () => semear() }, null, it('ESFERA', '◉', '#b98cff', r && Armas.instavel(r) ? 'implode e desintegra' : 'vira buraco negro', 1)], () => { rodaArmas = false; });
    AudioFX.tick && AudioFX.tick();
  }
  function semear() {
    if (!started || cena || hiper || Pouso.noChao || Fenomenos.estado.uni) return; const n = Armas.plantar(Armas.terreno(pos, dirMira()), pos); if (!n) return;
    tiroR = n; tiroT = 3.2; curvaOn = false; desligarPiloto(); vibra([20, 40, 80]);
  }
  function atirar(r, modo) {
    if (!started || cena || hiper || Fenomenos.estado.uni || !Armas.disparar(r, modo, pos)) return;
    tiroR = r; tiroT = 2.6; curvaOn = false; desligarPiloto(); vibra(modo ? 30 : [20, 20, 60]); Feedback.impacto(.15); Povo.alertar(45);
    if (r.tipo === 'terra') terra.morre = true; else if (r.corpo) r.corpo.morre = true;
  }
  const tirar = (l, f) => { for (let i = l.length - 1; i >= 0; i--) if (f(l[i])) l.splice(i, 1); };
  Armas.ligar({
    raio(r, k) { if (r.tipo === 'terra') { terra.R = r.R * k; terra.K = k; } },
    sumiu(r, quieto) { // o corpo deixou de existir: sai da gravidade, do radar, dos destinos e dos anéis
      if (!r.modo && !r.rastro) Oficina.marcar('laser'); const c = r.tipo === 'terra' ? terra : r.corpo;
      if (c) {
        if (Pouso.noChao && Pprev === c) Pouso.sair();
        tirar(corpos, o => o === c); tirar(alvosPortal, o => o === c); tirar(corposSol, o => o === c); Bots.semMundo(c);
        tirar(radarItens, i => { if (i.tunel !== c) return false; i.el.remove(); return true; }); tirar(Cosmos.destinos, d => d.pl === c || (d.nome === r.nome)); tirar(radarItens, i => { if (i.corpo !== c && i.nome !== r.nome) return false; i.el.remove(); return true; });
        if (Pprev === c) { Pprev = null; Aneis.apagarTudo(); } if (miraC === c) miraC = null; if (autoTarget && autoTarget.pl === c) autoTarget = null;
      }
      if (r.tipo === 'terra') { Espaco.luz.terra = false; if (!Cosmos.estacaoViva) tirar(radarItens, i => { if (i.nome !== 'Estação espacial') return false; i.el.remove(); return true; }); }
      if (r.tipo === 'estrela' && r.sis.reg.fim && (!r.sis.bin || r.sis.regB.fim)) for (const i of radarItens) if (i.sis === r.sis) { i.cor = CINZA; i.desc = 'sistema sem estrela'; i.icone = '◌'; i.txt = ''; i.oculto = undefined; } // o lugar continua no mapa: os planetas dela seguem lá, no escuro
      const f = Cosmos.fixoAtual(); if (f && !Cosmos.destinos.includes(f)) Cosmos.fixar(null);
      if (!quieto) { Boosts.mostrar(r.nome + (r.inst ? ' · núcleo instável' : r.modo ? ' · virou buraco negro' : ' · destruído')); if (r.tipo === 'sol') setTimeout(() => Boosts.mostrar(r.frente && Espaco.luz.terra ? 'supernova · a onda de choque chega à Terra em ~1 min' : 'a última luz do Sol ainda viaja até a Terra'), 5000); guardarPartida(); }
    },
    buraco(r) { Oficina.marcar('buraco'); novoItem({ fixo: r.pos, nome: 'Buraco negro', icone: '◍', cor: '#ffb070', cls: 'area', perto: Math.max(r.R0 * 60, 9e4) }); },
    nasceu(n, quieto) { // mundo criado pela semente: entra em tudo que os outros mundos já têm (gravidade, radar, portal, dobra, pouso)
      const c = n.pl; c.sky = new THREE.Color(c.atmoCor).lerp(new THREE.Color(0xffffff), .25); c.refl = new THREE.Color(c.atmoCor); corpos.splice(1, 0, c); corposSol.push(c); alvosPortal.unshift(c); Cosmos.destinos.push({ nome: c.nome, sys: n.sys, pl: c, pos: c.mesh.position, chegada: c.tamanho * 1.5 + 800 });
      const it = novoItem({ corpo: c, nome: c.nome, icone: '●', cor: css(c.atmoCor), cls: 'mundo', desc: c.especie || Armas.CLIMA[c.tipo] }); it.oculto = false;
      Oficina.marcar('semente'); if (quieto) return; const d = tmp.copy(pos).sub(c.mesh.position).length(); if (d < c.R + 260) { pos.copy(c.mesh.position).addScaledVector(tmp.multiplyScalar(1 / Math.max(d, 1)), c.R + 260); prev.copy(pos); } // quem estava no meio sai por cima
      if (Aneis.lista.some(a => a.p.distanceTo(c.mesh.position) < c.R * 1.6)) Aneis.reiniciar(pos, vel); // anel que ficaria dentro do mundo novo
      elFlash.style.opacity = .3; Feedback.impacto(.35); vibra([40, 30, 120]); Boosts.mostrar('nasceu ' + c.nome + ' · ' + (c.especie || Armas.CLIMA[c.tipo]) + ' · anéis: ' + Aneis.NOMES[Aneis.perfilDe(c).t]); guardarPartida();
    },
    atingido(r) { if (r.tipo === 'terra') terra.morre = true; else if (r.corpo) r.corpo.morre = true; }, // a frente da supernova chegou lá
    boom(r, d) { const k = Utils.clamp(1.3 - d / (r.R * 16), .12, 1); elFlash.style.opacity = (r.modo ? .3 : .85) * k; Feedback.impacto(k * (r.modo ? .5 : 1)); vibra([90, 40, 160, 60, 220]); },
    onda(r, k, nova) { if (hiper || cena || k <= 0) return; vG.addScaledVector(tmp.copy(pos).sub(r.pos).normalize(), (40 + 170 * k) * (1 - .75 * protK)); Feedback.impacto((.5 + .5 * k) * (1 - .4 * protK)); vibra([60, 30, 120]); elFlash.style.opacity = .35 * k; Boosts.mostrar(protK > .5 ? 'a proteção segurou a onda de choque' : 'onda de choque'); },
  });
  function destinoRetorno() { return (origemPortal && Mapa.conhecido(origemPortal.mundo) && origemPortal) || (Espaco.luz.terra ? { nome: 'Terra', mesh: terra.mesh, R: terra.R, saidaD: terra.R * 1.6 + 1500 } : { nome: 'ABSOCORP', mesh: Absocorp.sede.mesh, R: Absocorp.sede.R, saidaD: Absocorp.sede.saidaD }); } // volta ao ponto de partida do último portal; sem portal anterior (ou se saiu de perto de um mundo não descoberto), à Terra
  function sortearDestino() { // um corpo qualquer, que não seja o mundo onde se está nem um que esteja colado
    const lista = alvosPortal.filter(c => c.ativo !== false && Mapa.conhecido(c.nome) && pos.distanceTo(c.mesh.position) - c.R > c.R * 2.5 + 5000 && c !== Pprev);
    return lista.length ? lista[Math.floor(Math.random() * lista.length)] : null;
  }
  function destinoDobra() { const d = Cosmos.alvoAtual(pos, nose); return (d && alvosPortal.find(a => (a.ativo !== false || a === alvoMarcado()) && a.nome === d.nome)) || null; } // para onde a dobra está indo
  // PORTAL EM DOBRA: 1) solta o propulsor e freia sozinha; 2) abaixo de 400 u/s a bolha estoura (saída normal da dobra); 3) um respiro e a cena do portal começa
  function frearParaPortal(c) {
    if (autoPilot) { autoPilot = autoTravel = autoLivre = false; autoTravelT = autoPegos = 0; autoTarget = null; atualizarBotoesModo(); } // sem desligarPiloto(): ele cortaria a dobra num tranco
    freio = { c, fora: 0 }; olharLivre = false; curvaOn = false; vibra([30, 30, 30]);
    Boosts.mostrar('fechando a dobra → portal para ' + c.nome + Controle.diz(' · X cancela', ' · manche para baixo cancela', ' · B cancela'));
  }
  function freioPasso(dt) {
    keys = {}; down = false; mouseR = 0; tb = 0; if (Roda.aberta) Roda.fechar();
    if (hiper || (freio.fora += dt) < .7) return; // espera a bolha terminar de se desfazer
    const c = freio.c; freio = null;
    if (pos.distanceTo(c.mesh.position) < c.R * 2.5 + 5000) Boosts.mostrar('você já está em ' + c.nome); else portal(c);
  }
  function portal(c) {
    if (Missoes.fx.auto || !started || cena || freio || pausadoMenu || Intro.ativa()) return;
    c = c || alvoPortal() || (hiper ? destinoDobra() : null); if (!c) { Boosts.mostrar('mire num mundo e aperte 1 para abrir um portal'); return; }
    const lm = c === missaoC && missaoL(); if (c === missaoC && !lm) return; const nm = lm ? lm.c.nome : c.nome;
    if (!Mapa.conhecido(nm)) { Boosts.mostrar(nm + ' não foi descoberto · vá pela dobra'); return; }
    if (c.morre) { Boosts.mostrar(c.nome + ' está deixando de existir'); return; }
    if (Fenomenos.atravessando) return;
    if (Fundo.em) { Boosts.mostrar(Fundo.tunel ? 'saia do túnel para abrir o portal' : 'suba à tona para abrir o portal'); return; }
    if (hiper) { frearParaPortal(c); return; }
    if (Fenomenos.estado.uni) { Boosts.mostrar('só há portal para casa'); return; }
    fendaPara(c);
  }
  // ARQUIVADA (v367): a viagem com túnel e câmera de cinema. Ninguém mais chama; para voltar a usar, basta chamar viagemAntiga(c, onde) no fim de portal().
  // Tudo que lê "cena" (cenaPasso, cenaTrilho, cenaCamera, cenaPassoFp…) é dela e fica parado enquanto cena for null.
  function viagemAntiga(c, onde) {
    desligarPiloto();
    origemPortal = { nome: 'Partida · ' + (onde || (Pprev || terra).nome || 'espaço'), mundo: Pprev && alt < Pprev.R * 2.5 ? Pprev.nome : null, mesh: { position: pos.clone() }, R: 300, saidaD: 1800 }; // o portal de retorno volta para cá
    const dir = V().copy(c.mesh.position).sub(pos).normalize(), up = V().copy(radial.lengthSq() > .5 ? radial : Ya);
    const naCabine = cfg.fp; // PRIMEIRA PESSOA = simulação: sem cena de cinema. Ninguém sai da cabine, nada corta: ver cenaPassoFp
    const T = naCabine ? 4.2 : 3.4, v0 = Math.min(Math.max(60, speed), 260), v1 = 380, D = v0 * T + (v1 - v0) * T / 3;
    const dn = up.dot(dir); if (dn < .3 && alt < D * 1.3) dir.addScaledVector(up, .3 - dn).normalize(); // não mergulha no chão do mundo atual
    const side = V().crossVectors(dir, up); if (side.lengthSq() < 1e-3) side.set(1, 0, 0); side.normalize(); up.crossVectors(side, dir).normalize();
    cena = Object.assign(estiloCena(), { fp: naCabine, t: 0, T, v0, v1, c, dir, up, side, ini: pos.clone(), portalP: pos.clone().addScaledVector(dir, D), fase: 0, abriu: false, fechouB: false, w: 0, T2: T + TUNEL, vA: V(), vB: V(), tg: dir.clone(), lado: side.clone(), giroC: 0, q0: q.clone(), imgA: null, imgB: null, saiu: false,
      saida: V(), dir2: V(), up2: V(), side2: V() });
    // caminho em curva (Hermite): sai na direção em que a nave já ia e chega de frente no portal, sem virar de repente
    cena.vA.copy(nose); { const m = cena.vA.dot(radial); if (alt < 400 && m < .12) cena.vA.addScaledVector(radial, .12 - m).normalize(); } cena.vA.multiplyScalar(Math.max(30, Math.min(speed, 160)) * T); cena.vB.copy(dir).multiplyScalar(v1 * T);
    chegada(cena); cena.de = alt < Math.max((Pprev || terra).R * 2.5, 14000) ? Pprev || terra : null; if (cena.de) cena.deP = cena.de.mesh.position.clone(); // o mundo de partida também anda na órbita
    AudioFX.portalSobe && AudioFX.portalSobe(T);
    if (naCabine) cabecaFrente();
    keys = {}; down = false; mouseR = 0; tb = 0; manNovo = true; olharLivre = false; curvaOn = false; Pouso.sair();
    if (naCabine) Boosts.mostrar('piloto automático · portal para ' + (c.nome || 'destino')); else Portal.cinema(true, 'PORTAL  →  ' + (c.nome || 'destino').toUpperCase());
  }
  // ---------- PORTAL EM ESFERA (fenda.js): o outro lado aparece ao vivo e a nave atravessa voando, sem cena
  // Tecla 1 com um mundo do sistema mirado: abre uma boca à frente e a outra lá (perto do chão, para quem está voando baixo; em órbita, para quem está no espaço).
  // Tecla 2: o jogador põe as duas bocas onde quiser; a terceira muda a mais antiga de lugar.
  const infoF = { up: V(), cor: null, janela: true }, dF = V();
  const mundoDe = p => { const P = Pprev; return P && !P.vazio && p.distanceTo(P.mesh.position) - P.R < Math.max(P.R * 1.5, 14000) ? P : null; };
  const naTerra = c => c !== terra && c.saidaD && Espaco.luz.terra && c.mesh.position.distanceTo(terra.mesh.position) < terra.R + 14000; // a estação e a ABSOCORP ficam no céu da Terra
  Fenda.ligar({ malha: c => c === terra || naTerra(c) ? Espaco.terra : c.mesh,
    info(P, p) { // o ar de lá (o mesmo que update faz para o lugar da nave)
      if (P && naTerra(P)) P = terra; if (!P || P.sol || P.rho0 === undefined) return null; const o = infoF; o.mundo = P; const h = Math.max(0, dF.copy(p).sub(P.mesh.position).length() - P.R), hC = P === terra ? P.H * 4 : Math.min(4200, Math.max(P.H * 4, RJ(P.R) * .35)); dF.normalize();
      const rS = P.mesh.userData && P.mesh.userData.rel && P.mesh.userData.rel.S; o.rho = P.rho0 * Math.exp(-h / hC); o.cor = P.sky; o.terra = P === terra; o.alt = h; o.ar = Math.min(1, P.rho0 * 4); o.veu = P.rho0 > .1 && P.rho0 < .55 ? .75 / P.rho0 : 1; if (!o.terra && P.rho0 > .1 && h < 2000 && rS) o.veu *= Math.exp(Utils.clamp(chaoDe(P, dF) - P.R, 0, 300) * .9 / hC);
      o.sol = !o.terra && P.solU ? P.solU.value : null; o.hor = rS && rS.hor || null; o.clima = null; o.up.copy(dF); o.dip = Math.acos(Utils.clamp(P.R / (P.R + h), 0, 1)); return o;
    } });
  function bocaAqui() { // à frente da nave, com tempo de mirar: ~6 s de voo (com o foguete a nave ainda acelera). No chão, depois da corrida de decolagem (~500 u) e na altura da subida
    const P = mundoDe(pos), up = V().copy(radial.lengthSq() > .5 ? radial : upV), noSolo = Pouso.noChao && !Pouso.descendo && !!P && !P.sol, d = nose.clone(); let h = 0;
    const D = noSolo ? Utils.clamp(P.R * .5, 700, 1700) : window.Diretor ? Utils.clamp(speed * 2.6, 210, 1100) /* cena gravada: a travessia cabe em 2 s */ : Utils.clamp(speed * 6, 1200, 3000);
    if (noSolo) { d.addScaledVector(up, -d.dot(up)); if (d.lengthSq() < .01) d.crossVectors(up, Xa).cross(up); d.normalize(); } else if (P && alt < 3000 && !P.sol) { const s = d.dot(up); if (s < -.05) d.addScaledVector(up, -.05 - s).normalize(); }
    const p = pos.clone().addScaledVector(d, D); if (noSolo) p.addScaledVector(up, D * .17);
    if (P && !P.sol) { const C = P.mesh.position, u = p.clone().sub(C), l0 = u.length(), r0 = pos.distanceTo(C), w = V(); let l = l0; u.multiplyScalar(1 / l0); up.copy(u); const ch = superf(P, u); l = Math.max(l, Aneis.solo(P, u) + Fenda.RAIO + 8);
      if (l - ch < 3000) for (let i = noSolo ? 5 : 2; i < 16; i++) { const t = i / 16; w.copy(pos).lerp(p, t).sub(C).normalize(); l = Math.max(l, Math.min(r0 + (Aneis.solo(P, w) + 60 - r0) / t, l0 + D * .6)); } // sobe até a reta da nave ao portal passar por cima de morro e prédio
      p.addScaledVector(u, l - l0); h = l - ch; }
    return { p, d, up, corpo: P, h };
  }
  function bocaNoChao(c) { // um lugar bonito para chegar: seco, de dia, com caminho livre à frente
    const C = c.mesh.position, s = (c === terra ? Planetas.uSol.value : c.solU ? c.solU.value : V().copy(Espaco.solPos).sub(C)).clone().normalize(), a = V(.3, .9, -.2).cross(s).normalize(), b = V().crossVectors(s, a), rel = c.mesh.userData && c.mesh.userData.rel; let bom = null, nota = 1e9; const w0 = Math.random() * 6.283;
    for (let i = 0; i < 48; i++) { const w = w0 + i * 2.39996, k = .5 + .3 * (i * .618 % 1), r = Math.sqrt(1 - k * k), u = s.clone().multiplyScalar(k).addScaledVector(a, Math.cos(w) * r).addScaledVector(b, Math.sin(w) * r).normalize(); if (Math.abs(u.y) > .8) continue;
      if (c === terra ? Planetas.agua(u.x, u.y, u.z) || Planetas.cidade(u.x, u.y, u.z) > .1 : Planetas.aguaDe(rel, u.x, u.y, u.z)) continue; const h0 = superf(c, u), e = V(.2, 1, .1).cross(u).normalize(), n = V().crossVectors(u, e);
      for (let j = 0; j < 6; j++) { const g = j * 1.047, d = e.clone().multiplyScalar(Math.cos(g)).addScaledVector(n, Math.sin(g)); let m = 0, z = 0; for (const x of [150, 350, 700, 1200, 2000]) { const y = superf(c, dF.copy(u).addScaledVector(d, x / c.R).normalize()) - h0; m = Math.max(m, y - x * .06); z += Math.abs(y); } const q = Math.max(0, m) * 3 - Math.min(z, 500) * .2 + Math.abs(d.dot(s)) * 25; if (q < nota) { nota = q; bom = { u, d, h0 }; } } }
    if (!bom) return null; const h = Fenda.RAIO + 30; return { p: V().copy(C).addScaledVector(bom.u, bom.h0 + h), d: bom.d, up: bom.u, corpo: c, h };
  }
  // Onde se sai: quem está dentro de um mundo (no ar dele) sai dentro do outro, perto do chão; quem está no espaço sai no espaço, vendo o destino.
  // No Sol, nas estrelas e no espaço profundo não há "dentro": sai-se em volta. chao: força a saída no chão (gravador)
  function bocaNoAr(c) { // gigante gasoso: rente às nuvens, de dia
    const C = c.mesh.position, s = (c.solU ? c.solU.value : V().copy(Espaco.solPos).sub(C)).clone().normalize(), a = V(.3, .9, -.2).cross(s).normalize(), u = s.clone().multiplyScalar(.72).addScaledVector(a, .69).normalize(), d = V().crossVectors(u, s).normalize();
    return { p: V().copy(C).addScaledVector(u, superf(c, u) + 900), d, up: u, corpo: c, h: 900 };
  }
  let origemN = null, fendaAlvo = null;
  function bocaNaMissao(l) { // a uns 2 km da coluna de luz, de frente para ela, do lado em que o terreno deixa passar
    const c = l.c, a = V(.2, 1, .1).cross(l.d).normalize(), b = V().crossVectors(l.d, a), w = V(), m = Math.min(1900, c.R * .6), h0 = superf(c, l.d); let bom = null, nota = 1e9;
    for (let i = 0; i < 16; i++) { const g = i * .3927, r = a.clone().multiplyScalar(Math.cos(g)).addScaledVector(b, Math.sin(g)); let y = h0; for (let k = 0; k <= 8; k++) y = Math.max(y, superf(c, w.copy(l.d).addScaledVector(r, m * k / 7 / c.R).normalize())); if (y < nota) { nota = y; bom = r; } }
    const u = V().copy(l.d).addScaledVector(bom, m / c.R).normalize(), h = nota + Fenda.RAIO + 60; return { p: V().copy(c.mesh.position).addScaledVector(u, h), d: bom.clone().negate().addScaledVector(u, bom.dot(u)).normalize(), up: u, corpo: c, h: h - superf(c, u) };
  }
  function saidaPara(c, orbita) {
    const C = { c, ini: pos.clone(), saida: V(), dir2: V(), up2: V(), side2: V() }; chegada(C);
    if (orbita && !c.saidaD) { const r = c.sol ? c.R * 2.4 : Math.max(c.R * 1.35, c.R + ((c.atmoR || c.R) - c.R) * 1.3) + 400, a = Math.asin(c.R / r) * .85; C.saida.copy(c.mesh.position).addScaledVector(C.fora, r); C.dir2.copy(C.fora).multiplyScalar(-Math.cos(a)).addScaledVector(C.side2, Math.sin(a)); C.up2.copy(C.fora); }
    if (naTerra(c)) { const E = terra.mesh.position, r = V().copy(c.mesh.position).sub(E).normalize(), u = C.fora.addScaledVector(r, .12 - C.fora.dot(r)).normalize(), v = V(); C.saida.copy(c.mesh.position).addScaledVector(u, c.saidaD); v.copy(C.saida).sub(E); const l = v.length(), h = superf(terra, v.multiplyScalar(1 / l)) + Fenda.RAIO + 60; if (l < h) C.saida.addScaledVector(v, h - l); C.dir2.copy(c.mesh.position).addScaledVector(r, c.R * .25).sub(C.saida).normalize(); C.up2.copy(r); } // chega no nível dela, nunca dentro de um morro, e a rota passa por cima dela
    return { p: C.saida, d: C.dir2, up: C.up2, corpo: c, h: 0 };
  }
  function fendaPara(c, chao) {
    if (c.corpo) c = c.corpo; const M = mundoDe(pos), solido = c === terra || c.mesh.userData && c.mesh.userData.rel, dentro = chao || M && !M.sol && M === Pprev && alt < Math.max(altDescobre(M), 5000), l = c === missaoC ? bocaNaMissao(missaoL()) : dentro && !c.sol && !c.estrela && !c.saidaD && (solido ? bocaNoChao(c) : bocaNoAr(c)) || saidaPara(c, !!M); fendaAlvo = marcado && marcado.c === c ? c : null;
    { const rel = pos.clone(); if (M) rel.sub(M.mesh.position); const p = V(); origemN = { nome: 'Partida · ' + ((M || {}).nome || 'espaço'), mundo: M ? M.nome : null, corpo: M, mesh: { get position() { return M ? p.copy(M.mesh.position).add(rel) : rel; } }, R: 300, saidaD: 1800 }; } // o retorno volta para cá (e o mundo de partida anda)
    desligarPiloto(); Fenda.fechar(true); Fenda.por(0, bocaAqui(), 'mundo'); Fenda.por(1, l, 'mundo'); fendaVez = 0; AudioFX.portalAbre && AudioFX.portalAbre(0); vibra(25); Boosts.mostrar('portal para ' + c.nome + (Pouso.solo ? ' · decole e atravesse a esfera' : ' · atravesse a esfera')); return true;
  }
  let fendaVez = 0;
  function porFenda() {
    if (Missoes.fx.auto || !started || cena || freio || pausadoMenu || Intro.ativa() || Fenomenos.atravessando) return; if (hiper) { Boosts.mostrar('saia da dobra para pôr um portal'); return; } if (Fundo.em) { Boosts.mostrar('suba à tona para abrir o portal'); return; } if (Fenomenos.estado.uni) { Boosts.mostrar('só há portal para casa'); return; }
    if (Fenda.tipo !== 'meu') { Fenda.fechar(true); fendaVez = 0; } const l = bocaAqui(), o = Fenda.bocas[1 - fendaVez]; if (o.on && o.p.distanceTo(l.p) < Fenda.RAIO * 3) { Boosts.mostrar('perto demais do outro portal'); return; }
    desligarPiloto(); origemN = null; Fenda.por(fendaVez, l, 'meu'); fendaVez = 1 - fendaVez; AudioFX.portalAbre && AudioFX.portalAbre(1); vibra(25); Boosts.mostrar(Fenda.ligadas ? 'portais ligados · entre em um e saia no outro' : 'primeiro portal · ponha o segundo onde quiser');
  }
  function fendaCruza() { // começo do quadro: tudo ainda está onde foi desenhado
    const x = !hiper && !cena && Fenda.cruzar(cam); if (!x) { if (Fenda.ativa && Fenda.tipo === 'mundo' && Fenda.bocas.every(b => b.on && b.k >= 1 && b.p.distanceTo(pos) > 6000)) Fenda.fechar(); return; }
    if (x.de.i === 0 && origemN) { origemPortal = origemN; origemN = null; if (marcado && fendaAlvo === marcado.c) { if (Cosmos.fixoAtual() === marcado.d) Cosmos.fixar(null); marcado = null; } } // chegou ao destino do mapa
    const g = x.giro, c = x.para.corpo; x.leva(pos); prev.copy(pos); for (const k of [q, camQ, lookQ, fpQ]) k.premultiply(g).normalize(); for (const v of [nose, vel, vG, fpW, luzFd]) v.applyQuaternion(g); x.leva(cam.position); cam.quaternion.premultiply(g).normalize();
    curvaOn = false; Pprev = null; if (c) radial.copy(pos).sub(c.mesh.position).normalize(); trilhaReset(); Reflexo.girar(g); Reflexo.renovar(); Aneis.reiniciar(pos, vel); Conquistas.marcar('portal'); AudioFX.portalCruza && AudioFX.portalCruza(); vibra([40, 30, 80]);
    if (c && c !== terra && c.nome && !visitados.has(c.nome)) { visitados.add(c.nome); bonus(c.nome + ' · +' + (c.sol ? 10 : 5), c.sol ? 10 : 5); timer = Math.min(40, timer + 8); }
  }
  const TUNEL = 2.6, cP0 = V(), cP1 = V(), cM = new THREE.Matrix4();
  function chegada(C) { // onde e para onde se sai: do lado de onde se veio, olhando para o mundo
    const c = C.c, u = V().copy(C.ini).sub(c.mesh.position).normalize(), h = c.saidaD || c.R * (c.sol ? 2.4 : 1.6) + Math.min(1500, c.R * 1.2 + 600); // estrela de outro sistema: sai na entrada do sistema
    if (!c.sol) { const sl = V().copy(Espaco.solPos).sub(c.mesh.position); if (sl.lengthSq() > 1) { sl.normalize(); u.addScaledVector(sl, -u.dot(sl)); if (u.lengthSq() < 1e-3) u.set(0, 1, 0).addScaledVector(sl, -sl.y); u.normalize().multiplyScalar(.62).addScaledVector(sl, .78).normalize(); } } // chega com o mundo iluminado e um pedaço em sombra
    C.fora = u; C.rel = V().copy(u).multiplyScalar(h); C.saida.copy(c.mesh.position).add(C.rel); C.dir2.copy(u).negate();
    C.up2.set(0, 1, 0).addScaledVector(C.dir2, -C.dir2.y); if (C.up2.lengthSq() < 1e-3) C.up2.set(1, 0, 0); C.up2.normalize(); C.side2.crossVectors(C.dir2, C.up2).normalize();
  }
  // posição na aproximação, s = 0..1: curva de Hermite entre a saída e o portal
  const hermite = (C, k, out) => { const a = k * k, b = a * k; return out.copy(C.ini).multiplyScalar(2 * b - 3 * a + 1).addScaledVector(C.portalP, 3 * a - 2 * b).addScaledVector(C.vA, b - 2 * a + k).addScaledVector(C.vB, b - a); };
  const temFoto = c => c === terra || !!(c.mesh && c.mesh.isObject3D); // estação e objetos do espaço profundo: a janela mostra uma nuvem de energia
  function cenaPasso(dt) {
    const C = cena; C.t += dt; keys = {}; if (C.fp) Portal.tunel.relogio(dt);
    if (C.fp && C.fase > 0) { cenaPassoFp(C, dt); return; }
    if (C.fase === 0) {
      if (!C.voltou) { C.voltou = true; if (!cru2 && !C.fp) C.imgB = Portal.foto('volta', C.ini, cP0.copy(C.dir).negate(), C.up, null, cam); } // o que fica para trás, para o portal de saída; tirada no começo: na hora de cruzar, congelava a nave no portal
      else if (C.t > .15 && !C.imgA && !C.semFoto) { if (temFoto(C.c)) C.imgA = Portal.foto('ida', C.saida, C.dir2, C.up2, C.c === terra ? Espaco.terra : C.c.mesh, cam); C.semFoto = !C.imgA; } // um quadro antes de abrir
      else if (C.t > .3 && !C.abriu) { C.abriu = true; Portal.A.abrir(C.portalP, C.dir, C.cores[0], C.fp ? Portal.RT : 58, C.fp ? 0 : C.ep, { up: C.up, cor2: C.cores[1], img: C.imgA, espaco: true, furo: C.fp }); AudioFX.portalAbre && AudioFX.portalAbre(C.ep); Faiscas.estouro(C.portalP, 24, .55, 40); vibra(25); }
      const k = Math.min(1, C.t / C.T); hermite(C, Math.max(0, k - .012), cP0); hermite(C, Math.min(1, k + .012), cP1); speed = cP0.distanceTo(cP1) / (.024 * C.T); if (k < .988 && cP1.distanceToSquared(cP0) > 1e-4) C.tg.copy(cP1).sub(cP0).normalize(); else C.tg.copy(C.dir);
      C.lado.crossVectors(C.tg, C.up).normalize(); hermite(C, Math.min(1, k + .05), cP0); hermite(C, k, cP1); cP0.sub(cP1).normalize(); // inclina para dentro da curva
      const gi = Utils.clamp(cP0.dot(C.lado) * 5, -1, 1) * .9 * (1 - Utils.suave(.7, 1, k)); C.giroC += (gi - C.giroC) * Math.min(1, 5 * dt);
      cP1.copy(C.up).addScaledVector(C.lado, C.giroC).normalize(); olhar(C.tg, cP1, q); q.slerp(C.q0, 1 - Utils.suave(0, .7, C.t));
      if (C.fp) { const z = hermite(C, k, cP0).sub(C.portalP).dot(C.dir); if (z > -16 && C.t > C.T * .7) entrarFp(C, z); } // o furo já ocupa a vista inteira e o bico ainda não tocou nele
      else if (C.t >= C.T) atravessar();
    } else if (C.fase === 1) { // dentro do túnel: a nave fica no eixo e balança; a parede é que corre
      const k = Math.min(1, (C.t - C.T) / TUNEL); speed = 380; olhar(C.dir2, cP1.copy(C.up2).addScaledVector(C.side2, Math.sin(C.t * 1.9) * .35 * (1 - k)).normalize(), q); Portal.tunel.passo(dt, k);
      if (C.t >= C.T2) sairDoTunel();
    } else {
      olhar(C.dir2, C.up2, q);
      const kk = C.t - C.T2 - EMERGE; speed = kk < 0 ? 150 : 150 + 80 * kk;
      if (kk >= 0 && !C.saiu) { C.saiu = true; AudioFX.portalSai && AudioFX.portalSai(C.ep); elFlash.style.opacity = .3; Faiscas.estouro(C.saida, 18, .55, 22); vibra(40); } // a nave irrompe do portal
      if (kk > 1 && !C.fechouB) { C.fechouB = true; Portal.B.fechar(); AudioFX.portalFecha && AudioFX.portalFecha(); }
      if (kk > 2.2) fimCena();
    }
    nose.set(0, 0, -1).applyQuaternion(q); vel.copy(nose).multiplyScalar(speed);
  }
  // ---- PORTAL VISTO DA CABINE. A boca de entrada desenha o túnel que está atrás dela; quando ela já cobre toda a vista, a nave passa para dentro do tubo de verdade
  // (parado, encostado no mundo de destino) na mesma posição e atitude em relação a ele: a imagem não muda. A ponta do tubo é aberta: por ela se vê o destino ao vivo.
  const qFa = new THREE.Quaternion(), qFb = new THREE.Quaternion(), VFP = 380;
  function entrarFp(C, z) {
    C.fase = 1; C.T = C.t; C.z0 = z; C.T2 = C.T + (Portal.COMP + 14 - z) / VFP;
    olhar(C.dir, C.up, qFa); olhar(C.dir2, C.up2, qFb); qFa.conjugate().premultiply(qFb); // giro que leva a entrada para a saída
    q.premultiply(qFa).normalize(); fpQ.premultiply(qFa).normalize(); fpW.applyQuaternion(qFa); camQ.copy(fpQ); C.qE = q.clone(); // a cabeça e o balanço da cabine continuam de onde estavam
    Portal.A.fechar(true); Portal.tunel.abrirFp(C.saida, C.dir2, C.up2, C.cores); Aneis.apagarTudo(); trilhaReset();
    AudioFX.portalCruza && AudioFX.portalCruza(); AudioFX.portalTunel && AudioFX.portalTunel(C.T2 - C.T); vibra([60, 40, 120]);
    pos.copy(C.saida).addScaledVector(C.dir2, z - Portal.COMP); prev.copy(pos); Pprev = null;
  }
  const trilhoFp = C => { const s = C.t - C.T2; return s < 0 ? C.z0 + VFP * (C.t - C.T) - Portal.COMP : 14 + 150 * s + (VFP - 150) / 1.6 * (1 - Math.exp(-1.6 * s)); }; // distância ao plano da saída: velocidade constante no túnel, depois freia aos poucos
  function cenaPassoFp(C, dt) {
    const s = C.t - C.T2, r = Utils.suave(0, .7, C.t - C.T) * (1 - Utils.suave(-.7, 0, s)); // balanço só no meio do túnel
    olhar(C.dir2, cP1.copy(C.up2).addScaledVector(C.side2, Math.sin(C.t * 1.7) * .16 * r).normalize(), q); q.slerp(C.qE, 1 - Utils.suave(0, .5, C.t - C.T));
    if (C.fase === 1) { speed = VFP; fpW.addScaledVector(C.side2, Math.sin(C.t * 23) * 2.2 * r * dt).addScaledVector(C.up2, Math.sin(C.t * 17 + 1) * 1.8 * r * dt); } // trepidação leve
    if (C.fase === 1 && s >= 0) { // passou pela ponta: o tubo já ficou todo para trás
      const c = C.c; C.fase = 2; Portal.tunel.fechar(); Portal.B.abrir(C.saida, C.fora, C.cores[1], Portal.RT, 0, { up: C.up2, cor2: C.cores[0], pronto: true }); AudioFX.portalSai && AudioFX.portalSai(0); vibra(40);
      nose.set(0, 0, -1).applyQuaternion(q); Aneis.reiniciar(pos, vel.copy(nose).multiplyScalar(speed));
      if (c !== terra && c.nome && !Fenomenos.estado.uni && !visitados.has(c.nome)) { visitados.add(c.nome); bonus(c.nome + ' · +' + (c.sol ? 10 : 5), c.sol ? 10 : 5); timer = Math.min(40, timer + 8); }
    }
    if (C.fase === 2) { speed = 150 + (VFP - 150) * Math.exp(-1.6 * s); if (s > .5 && !C.fechouB) { C.fechouB = true; Portal.B.fechar(); AudioFX.portalFecha && AudioFX.portalFecha(); } if (s > 1.2) fimCena(); }
    nose.set(0, 0, -1).applyQuaternion(q); vel.copy(nose).multiplyScalar(speed);
  }
  const alongSaida = kk => -9 + 150 * kk + (kk > 0 ? 40 * kk * kk : 0); // posição ao longo do eixo da saída: vem sempre em movimento, e em kk = 0 o nariz toca o plano do portal
  // antes de cruzar o portal de saída a nave não existe deste lado (nem casco, nem rastro, nem escudo)
  const naveOculta = () => !!cena && !cena.fp && cena.fase === 2 && alongSaida(cena.t - cena.T2 - EMERGE) < -9;
  function cenaTrilho() { // depois da física: a nave segue exatamente o trilho da cena (gravidade e arrasto não a desviam do portal)
    const C = cena; if (!C) return;
    // os mundos andam a mais de 100 mil u/s: os dois lados da viagem vão junto com eles (antes o planeta já tinha ido embora quando a nave saía)
    if (C.de && C.fase === 0) { cP0.copy(C.de.mesh.position).sub(C.deP); C.deP.copy(C.de.mesh.position); C.ini.add(cP0); C.portalP.add(cP0); if (C.fixo) C.fixo.add(cP0); if (C.abriu) Portal.A.g.position.copy(C.portalP); }
    C.saida.copy(C.c.mesh.position).add(C.rel); if (C.fp && C.fase > 0) { const r = C.fase === 1 ? Utils.suave(.1, 1, C.t - C.T) * (1 - Utils.suave(-.8, 0, C.t - C.T2)) : 0, d = trilhoFp(C); pos.copy(C.saida).addScaledVector(C.dir2, d).addScaledVector(C.side2, Math.sin(C.t * 1.7) * 1.6 * r).addScaledVector(C.up2, Math.sin(C.t * 2.3) * r);
      if (C.fase === 1) Portal.tunel.passoFp(C.saida, d + Portal.COMP, Utils.suave(0, 1.1, C.t - C.T)); else Portal.B.g.position.copy(C.saida); return; }
    if (C.fase === 1) Portal.tunel.seguir(C.saida); else if (C.fase === 2) Portal.B.g.position.copy(C.saida);
    if (C.fase === 0) { hermite(C, Math.min(1, C.t / C.T), pos); if (alt < 600 && Pprev && !Pprev.sol) { cP0.copy(pos).sub(Pprev.mesh.position); const d = cP0.length(); cP0.multiplyScalar(1 / d); const mi = superf(Pprev, cP0) + Math.min(14, 2 + C.t * 10); if (d < mi) pos.copy(Pprev.mesh.position).addScaledVector(cP0, mi); } } // nunca raspa num morro
    else if (C.fase === 1) pos.copy(C.saida).addScaledVector(C.side2, Math.sin(C.t * 1.7) * 2.2).addScaledVector(C.up2, Math.cos(C.t * 2.3) * 1.3);
    else pos.copy(C.saida).addScaledVector(C.dir2, alongSaida(C.t - C.T2 - EMERGE)); // escondida atrás do portal até ele abrir; ao sair já vem em velocidade (sem engatinhar pelo portal)
  }
  function atravessar() { // cruza o plano do portal: começa o túnel
    const C = cena; C.fase = 1; C.t = Math.max(C.t, C.T);
    elFlash.style.opacity = .6; AudioFX.warpIn(); AudioFX.portalTunel && AudioFX.portalTunel(TUNEL); vibra([60, 40, 120]); Portal.A.fechar(true); AudioFX.portalCruza && AudioFX.portalCruza();
    pos.copy(C.saida); prev.copy(pos); Pprev = null; trilhaReset(); fpInit = false; olhar(C.dir2, C.up2, q); camQ.copy(q); nose.copy(C.dir2); speed = 380; vel.copy(nose).multiplyScalar(speed); Aneis.apagarTudo();
    Portal.tunel.abrir(C.saida, C.dir2, C.up2, C.cores, C.imgA);
  }
  function sairDoTunel() {
    const C = cena, c = C.c; Conquistas.marcar('portal'); C.fase = 2; C.t = Math.max(C.t, C.T2); Portal.tunel.fechar(); elFlash.style.opacity = .75;
    Portal.B.abrir(C.saida, C.fora, C.cores[1], 30, C.ep, { up: C.up2, cor2: C.cores[0], img: C.imgB, adianta: .3 });
    pos.copy(C.saida).addScaledVector(C.dir2, alongSaida(C.t - C.T2 - EMERGE)); prev.copy(pos); trilhaReset(); speed = 150; vel.copy(nose).multiplyScalar(speed); Aneis.reiniciar(pos, vel);
    if (c !== terra && c.nome && !Fenomenos.estado.uni && !visitados.has(c.nome)) { visitados.add(c.nome); bonus(c.nome + ' · +' + (c.sol ? 10 : 5), c.sol ? 10 : 5); timer = Math.min(40, timer + 8); }
  }
  const cru2 = Cena.cru;
  function pularCena() { const C = cena; if (!C || C.fp || C.t < .7 || pausadoMenu) return false; // na cabine não há cena para pular
    // Espaço, clique ou toque: vai direto para a saída
    if (C.fase === 0) atravessar(); if (C.fase === 1) { C.t = C.T2; sairDoTunel(); } else if (C.t < C.T2 + EMERGE + 1.6) C.t = C.T2 + EMERGE + 1.6; return true; }
  addEventListener('keydown', e => { if (cena && e.code === 'Space' && !e.repeat) { pularCena(); e.preventDefault(); } }); addEventListener('pointerdown', () => { if (cena) pularCena(); });
  function fimCena() {
    Portal.cinema(false); Portal.tunel.fechar(); const daCabine = cena.fp && cfg.fp;
    lookQ.copy(q); olharLivre = curvaOn = false; if (marcado && cena.c === marcado.c) { if (Cosmos.fixoAtual() === marcado.d) Cosmos.fixar(null); marcado = null; } /* chegou ao destino do mapa */ cena = null; if (daCabine) return; // na cabine a vista segue como está
    camQ.copy(q); fpInit = false;
  }
  // ESTILOS da cena do portal: a cada viagem sorteia um ângulo de câmera na saída (ec) e outro na chegada (ech), um jeito do portal abrir (ep)
  // e um par de cores — as viagens não ficam repetidas. ec: 0 órbita até a frente · 1 plano lateral · 2 ângulo baixo ao lado do portal · 3 perseguição colada com lente que abre
  const PALETAS = [[0x2a8cff, 0x8fe6ff], [0x7a3cff, 0xd9a8ff], [0xff6a1c, 0xffd08a], [0x12c98a, 0xb0ffe0], [0xff3a8c, 0xffb8dc]];
  let ultEst = -1;
  const sortear = (n, ult) => { let k; do k = Math.floor(Math.random() * n); while (n > 1 && k === ult); return k; };
  function estiloCena() { const ec = sortear(4, ultEst); ultEst = ec; const pal = PALETAS[Math.floor(Math.random() * PALETAS.length)];
    return { ec, ech: Math.floor(Math.random() * 3), ep: Math.floor(Math.random() * 4), cores: pal, fovAdd: 0 }; }
  function cenaCamera(dt) {
    const C = cena; if (C.fp) return; cnGP.copy(cam.position); cnGQ.copy(cam.quaternion); // câmera que o jogo calculou
    let w; C.fovAdd = 0;
    if (C.fase === 0) {
      const tFix = C.T - 1.2; // a câmera para um pouco antes do mergulho: a nave ainda está a ~300 u do portal e dá para ver a entrada inteira
      if (C.ec === 0) {
        // 1) a câmera sai de trás da nave e, num arco suave, passa para a FRENTE dela: a nave aparece de frente, vindo
        //    em direção à câmera (e ao portal, que fica às costas da câmera); 2) no último segundo a câmera para no espaço,
        //    a nave passa raspando por ela, e a câmera vira acompanhando a nave mergulhar no portal → clarão
        const gi = Utils.suave(0, 1.7, C.t), a = .15 + (Math.PI * .84 - .15) * gi, dd = 14 - 5.5 * gi;
        if (C.t < tFix || !C.fixo) {
          cnP.copy(pos).addScaledVector(C.tg, -Math.cos(a) * dd).addScaledVector(C.lado, Math.sin(a) * dd).addScaledVector(C.up, 3 - 1.2 * gi);
          if (C.t >= tFix) C.fixo = cnP.clone();
        } else cnP.copy(C.fixo);
        cnL.copy(pos).lerp(C.portalP, Utils.suave(C.T - .45, C.T, C.t) * .6); cnU.copy(C.up); w = Utils.suave(0, 1.3, C.t);
      } else if (C.ec === 1) { // plano lateral: a câmera corre ao lado da nave, olhando de perfil, e para quando o portal chega; a nave cruza o quadro e mergulha
        const gi = Utils.suave(0, C.T, C.t);
        if (C.t < tFix || !C.fixo) {
          cnP.copy(pos).addScaledVector(C.lado, 17 - 3 * gi).addScaledVector(C.tg, -8 + 16 * gi).addScaledVector(C.up, 2.2 + 1.5 * gi);
          if (C.t >= tFix) C.fixo = cnP.clone();
        } else cnP.copy(C.fixo);
        cnL.copy(pos).lerp(C.portalP, Utils.suave(C.T - .8, C.T, C.t) * .7); cnU.copy(C.up); w = Utils.suave(0, .9, C.t); C.fovAdd = -8 * gi;
      } else if (C.ec === 2) { // ângulo baixo: a câmera vai à frente da nave, rente e por baixo, olhando para trás para a nave; ela passa por cima da câmera e mergulha no portal
        if (C.t < tFix || !C.fixo) {
          cnP.copy(pos).addScaledVector(C.tg, 12 - 3 * Utils.suave(0, C.T, C.t)).addScaledVector(C.lado, 4.5).addScaledVector(C.up, -2.4);
          if (C.t >= tFix) C.fixo = cnP.clone();
        } else cnP.copy(C.fixo);
        cnL.copy(pos).lerp(C.portalP, Utils.suave(C.T - 1.4, C.T - .1, C.t)); cnU.copy(C.up).addScaledVector(C.lado, .2 * Math.sin(C.t * .7)).normalize();
        w = Utils.suave(0, .8, C.t); C.fovAdd = 10 * Utils.suave(C.T - 1.8, C.T, C.t);
      } else { // perseguição colada: a câmera voa grudada atrás da nave, a lente vai abrindo e o portal cresce à frente
        const k = Utils.suave(0, C.T, C.t);
        cnP.copy(pos).addScaledVector(C.tg, -7 + 2 * k).addScaledVector(C.up, 2 - .4 * k).addScaledVector(C.lado, Math.sin(C.t * 1.3) * 1.6 * (1 - k));
        cnL.copy(pos).addScaledVector(C.tg, 28); cnU.copy(C.up).addScaledVector(C.lado, .18 * Math.sin(C.t * 2.1)).normalize(); w = Utils.suave(0, .7, C.t); C.fovAdd = 34 * k;
      }
    } else if (C.fase === 1) { // túnel: atrás da nave, a câmera gira devagar em volta do eixo; perto do fim cola nela e a lente abre
      const k = Utils.clamp((C.t - C.T) / TUNEL, 0, 1), a = -.5 + 1.1 * k + C.ec * .8, dd = 13 - 3 * k; w = 1;
      cnP.copy(pos).addScaledVector(C.dir2, -dd).addScaledVector(C.up2, 2.6 + Math.cos(a) * 1.2).addScaledVector(C.side2, Math.sin(a) * 4 * (1 - k)); cnL.copy(pos).addScaledVector(C.dir2, 16 + 40 * k).addScaledVector(C.up2, .8);
      cnU.copy(C.up2).addScaledVector(C.side2, Math.sin(C.t * 1.4) * .22 * (1 - k)).normalize(); C.fovAdd = 14 + 18 * k * k;
    } else {
      // do outro lado: três ângulos de chegada (ech). 0: a câmera espera DE FRENTE para o portal e a nave irrompe passando por ela; 1: câmera baixa na frente do portal, a nave
      // sai por cima dela; 2: plano lateral largo, a nave cruza o quadro. Nos três a câmera termina em perseguição atrás da nave e se mistura à câmera do jogo
      const kk = C.t - C.T2 - EMERGE, g = Utils.suave(.4, 1.6, kk);
      if (C.ech === 0) cnP.copy(C.saida).addScaledVector(C.dir2, 70).addScaledVector(C.side2, 10).addScaledVector(C.up2, 3.5);
      else if (C.ech === 1) cnP.copy(C.saida).addScaledVector(C.dir2, 46).addScaledVector(C.side2, -17).addScaledVector(C.up2, -9);
      else cnP.copy(C.saida).addScaledVector(C.dir2, 18).addScaledVector(C.side2, 58).addScaledVector(C.up2, 9);
      cnL.copy(pos).addScaledVector(C.dir2, -14).addScaledVector(C.up2, 3.5); cnP.lerp(cnL, g); // posição de perseguição atrás da nave
      cnL.copy(C.saida).addScaledVector(C.dir2, Math.max(0, alongSaida(kk)) + 30 * g); cnU.copy(C.up2); w = 1 - Utils.suave(1.6, 2.2, kk);
      C.fovAdd = C.ech === 2 ? -6 * (1 - g) : C.ech === 1 ? 10 * (1 - g) : 0;
    }
    cnM.lookAt(cnP, cnL, cnU); cnQ.setFromRotationMatrix(cnM);
    cam.position.copy(cnGP).lerp(cnP, w); cam.quaternion.copy(cnGQ).slerp(cnQ, w); cam.updateMatrixWorld();
  }
  function update(dt, t) {
    if (freio && dt > 0) freioPasso(dt);
    if (cena && dt > 0) cenaPasso(dt); // cena do portal: dirige a nave (direção e velocidade); a física normal a move
    prev.copy(pos); yawAcc = 0; pitchAcc = 0; const qAntes = qAP.copy(q); orbS.qIni.copy(q);
    const kf = Missoes.fx.leme * (travado ? .45 : 1) * (miraT > 0 ? .35 : 1) * (hiper && speed > Config.cLuz ? .6 : 1); // acima da luz a nave mal "conversa" com a parede da bolha: só curvas suaves // em hipervelocidade a mira fica mais mansa; ao travar num planeta, mais ainda
    nose.set(0, 0, -1).applyQuaternion(q);
    if (autoPilot && started && !Pouso.noChao) {
      const Pa = Pprev || terra;
      if (!autoTravel && !hiper) {
        if (zonaOn && Aneis.lista.length) { autoTravelT += dt; autoZonaT = 0; } else autoZonaT += dt;
        const meta = Pa.sol ? AUTO_META_SOL : AUTO_META;
        // parte quando bate a meta E o relógio está cheio; só desiste se ficar MUITO tempo na zona sem conseguir,
        // ou se o mundo não tiver zona alcançável
        const longe = !zonaOn && alt > zonaDe(Pa) * 1.7; // ligado no espaço aberto: não fica vagando, parte já para o destino
        const cumpriu = autoPegos >= meta || autoTravelT > AUTO_MAX || (Missoes.viajando && Missoes.corpo !== Pa);
        if (cumpriu && timer < AUTO_TEMPO_SAIDA && zonaOn && !autoPouco) { autoPouco = true; Boosts.mostrar('piloto automático · meta batida · enchendo o relógio antes de partir'); }
        if (((cumpriu && (timer >= AUTO_TEMPO_SAIDA || !zonaOn)) || autoZonaT > 90 || longe) && autoTarget) {
          if (autoTarget.pl === Pa) autoTarget = proximoAlvo(Pa);
          autoTravel = true; autoViagemT = 0; autoPouco = false; Boosts.mostrar('piloto automático · ' + autoPegos + ' anéis aqui · rumo a ' + autoTarget.nome);
        }
      } else if (autoTravel && !hiper && zonaOn && Aneis.lista.length && timer < AUTO_TEMPO_MIN && autoViagemT > 1) {
        autoTravel = false; autoTravelT = 0; autoZonaT = 0; // saindo com o relógio no fim: volta a pegar anéis antes de seguir
        Boosts.mostrar('piloto automático · pouco tempo · pegando anéis antes de seguir');
      }
      let orientar = false, perseguindoAnel = false, subindo = false; autoApertado = false;
      if (autoTravel && autoTarget) {
        rotaAuto();
        if (hiper || autoLivre) tmp.copy(autoDest).sub(pos);
        else { subindo = true; saidaDaAtmosfera(tmp); } // saída em arco, sem puxar 90° de uma vez
        orientar = true;
      } else if (!hiper && Aneis.lista.length) {
        const r0 = Aneis.lista[0]; tmp.copy(r0.p).sub(pos); orientar = true; perseguindoAnel = true;
        if (r0 !== autoAnelR) { autoAnelR = r0; autoAnelT = 0; } else autoAnelT += dt;
        // anel DENTRO do círculo de curva (ao lado e perto): a nave giraria em volta dele para sempre. Freia (raio menor) para entrar.
        const dd = tmp.length(), sen = Math.sqrt(Math.max(0, 1 - Math.pow(Utils.clamp(tmp.dot(nose) / Math.max(dd, 1e-3), -1, 1), 2)));
        autoApertado = dd < 2 * (speed / 1.5) * sen + 10;
        if (autoAnelT > 9 && zonaOn) { autoAnelT = 0; autoAnelR = null; Aneis.recuperar(pos, nose, vel, speed); } // rodou demais atrás de um só: renova à frente
      }
      else if (!hiper && !zonaOn && alt > zonaDe(Pa) * .7) { // chegou alto demais (Sol, gigantes): desce em espiral suave até a zona dos anéis
        tmp.copy(nose).addScaledVector(radial, -nose.dot(radial)); if (tmp.lengthSq() < 1e-4) tmp.set(radial.y, -radial.x, 0);
        tmp.normalize().multiplyScalar(.5).addScaledVector(radial, -.87).multiplyScalar(1000); orientar = true; subindo = true; // (×1000: o teste abaixo ignora vetores curtos)
      }
      if (orientar && tmp.lengthSq() > 1) {
        tmp.normalize();
        // Não inverte a nave para perseguir um anel que já ficou para trás.
        if (!perseguindoAnel || nose.dot(tmp) > -.2) {
          olhar(tmp, radial.lengthSq() > .5 ? radial : Ya, qd);
          // limite de giro (rad/s): curva suave e natural em vez de chicote
          const ang = 2 * Math.acos(Math.min(1, Math.abs(q.dot(qd)))), lim = (subindo ? .75 : hiper ? 1.6 : 1.5) * dt;
          if (ang > 1e-4) q.slerp(qd, Math.min(1, Math.max(lim / ang, Math.min(1, .6 * dt))));
        }
        nose.set(0, 0, -1).applyQuaternion(q).normalize();
        // o que o piloto automático girou conta como comando (inclina a nave nas curvas e mexe o manche)
        qDA.copy(qAntes).conjugate().multiply(q); yawAcc += 2 * qDA.y; pitchAcc += 2 * qDA.x;
      }
    }
    const kL = keys.KeyA || keys.ArrowLeft, kR = keys.KeyD || keys.ArrowRight, kU = keys.KeyW || keys.ArrowUp, kD = keys.KeyS || keys.ArrowDown;
    if (Simula.PC) Hotas.ler(); const pX = Controle.x || Hotas.rol, pY = Controle.y || -Hotas.nar * inv() /* joystick de voo: puxar sempre levanta o nariz */, sim = simOn(), mao = sim && cfg[manK]; simRl = 0; Simula.painel(sim); if (sim) { if (olharLivre || curvaOn) { olharLivre = curvaOn = false; } const desce = keys.ControlLeft || keys.ControlRight || keys.KeyX && hiper || Controle.freio; if (sim) simulador(dt, mao); if (tAba && (keys.ControlLeft || keys.ControlRight)) guardarAba(); if (hiperA && !hiper) Simula.por(Math.min(Simula.e.gas, .6)); hiperA = hiper; /* saiu da dobra por qualquer motivo: a potência no máximo a religaria */ if (hiperA && !hiper) Simula.por(Math.min(Simula.e.gas, .6)); hiperA = hiper; /* saiu da dobra por qualquer motivo: a potência no máximo a religaria */ if (hiper && desce) Simula.por(.6); else if (dt > 0) Simula.comandos(dt, !freio && !Missoes.fx.presa && (keys.ShiftLeft || keys.ShiftRight || Controle.turbo), desce, Pouso.noChao);
      pousoT -= dt; if (desce && !mao && !keys.KeyX && !hiper && !Pouso.noChao && Simula.e.gas <= 0 && speed < 85 && pousoT <= 0) { pousoT = 1.5; pedirPouso(); } } // motor no zero e nave devagar: segurar Ctrl pousa
    if (!sim && !Pouso.solo) Pouso.e.mao = false; if (Math.abs(pX) + Math.abs(pY) > .08) desligarPiloto();
    if (olharLivre || curvaOn) { const vx = pX || Controle.rx, vy = pY || Controle.ry; if (vx || vy) girarVista(-vx * 2 * dt, -vy * 1.5 * dt); }
    else {
      const a = (travado ? .6 : 1) * (miraT > 0 ? .5 : 1) * kf * dt; if (sim && !Pouso.noChao) { /* logo abaixo */ } else { if (pX) yaw(-pX * 1.7 * a * cfg.sens); if (pY) pitch(-pY * 1.3 * a * cfg.sens * inv()); }
      if (sim && !cfg.fp && (Controle.rx || Controle.ry)) Simula.olhar(Controle.rx * 2.4 * dt, Controle.ry * 1.7 * dt);
      if (cfg.fp && (Controle.rx || Controle.ry)) virarCabeca(Controle.rx * 2.4 * dt, Controle.ry * 1.7 * dt, 1);
    }
    if (olharLivre || curvaOn) girarVista(((kL ? 1 : 0) - (kR ? 1 : 0)) * 1.6 * dt, ((kD ? 1 : 0) - (kU ? 1 : 0)) * 1.2 * dt);
    else {
      if (sim && !Pouso.noChao) { // simulador: W/S nariz, A/D asas, Q/E leme; inclinada, a nave curva sozinha
        { // o comando cresce e para aos poucos, a força G limita a curva e a mira (mouse ou dedo) guia: simula.js
          const k0 = kf * ctlK, up = refN.k ? refN.n : radial, ar = infl > .05 && !autoLivre && !Fundo.em && !Orbita.on && !hiper; let rl = (kL ? 1 : 0) - (kR ? 1 : 0) - pX, lm = (keys.KeyQ ? 1 : 0) - (keys.KeyE ? 1 : 0) + Controle.leme - Hotas.lem + (girT > 0 ? 0 : leme), nz = ((kD ? 1 : 0) - (kU ? 1 : 0)) * inv() - pY * inv();
          const m = Simula.pilotar(dt, cfg.mir || Cena.coarse, q, up, infl > .05 && !hiper, Math.abs(rl) + Math.abs(nz) + Math.abs(lm) > .04, cfg.fp, bocaD > 0 || cfg.anel && rotaA < 1); rl += m.rl; nz += m.nz; lm += m.lm;
          const inc = tmp.set(1, 0, 0).applyQuaternion(q).dot(up), w = 1.25 * k0, cu = Math.abs(inc) > .02 && infl > .05 ? inc * infl * Math.min(.4, 50 / Math.max(speed, 1)) : 0, c = Simula.comandar(dt, { rl, nz, lm, v: speed, ar, cima: tmp.set(0, 1, 0).applyQuaternion(q).dot(up), curva: Math.abs(cu * inc), w }); simRl = Math.abs(rl) > .04 ? rl : 0;
          if (c.r) giro(Za, 2.1 * c.r * k0 * dt); if (c.l) yaw(.55 * c.l * kf * dt); if (c.n) { const a = c.n * w * dt; giro(Xa, a); pitchAcc += a; if (nz) pitT = .3; }
          if (cu) { qd.setFromAxisAngle(up, cu * dt); q.premultiply(qd).normalize(); yawAcc += inc * .1 * dt; } nose.set(0, 0, -1).applyQuaternion(q);
        }
      } else {
      if ((cfg.fp || sim) && (man.on || Math.abs(man.sx) + Math.abs(man.sy) > .004)) guiarMan(kf * dt);
      if (sim && leme) yaw(1.6 * leme * kf * dt); // no chão, o leme vira a nave
      if (kL) yaw(1.6 * kf * dt);
      if (kR) yaw(-1.6 * kf * dt);
      if (kU) pitch(-1.2 * inv() * kf * dt);
      if (kD) pitch(1.2 * inv() * kf * dt); }
    }
    const boF = Fenda.ligadas && dt > 0 && !autoPilot && !olharLivre && !curvaOn && !Pouso.noChao && !cena && !hiper ? Fenda.mira(pos, nose) : null;
    bocaD = boF ? Math.max(1, Math.min(...Fenda.bocas.map(b => b.on ? b.p.distanceTo(pos) : 1e9))) : 0;
    if (boF) { const an = Math.acos(Utils.clamp(nose.dot(boF), -1, 1)), mao = Math.min(1, (Math.abs(yawAcc) + Math.abs(pitchAcc)) / dt / 1.6); if (an > .002) { tmp3.crossVectors(nose, boF).normalize(); qd.setFromAxisAngle(tmp3, Math.min(an, (.06 + an * 1.4) * (1 - .8 * mao) * dt)); q.premultiply(qd).normalize(); nose.set(0, 0, -1).applyQuaternion(q); } }
    else if (dt > 0 && !autoPilot && !olharLivre && !curvaOn && !Pouso.noChao && !cena && !Fundo.em && !freio) { // ESTRADA DE ANÉIS: a caminho do próximo mundo o nariz é puxado para o anel seguinte. Quem insiste em virar sai dela
      const tp = Missoes.trilho.ponto, r = !tp && Missoes.vivo && Missoes.st.f === 'viajar' ? Aneis.lista[0] : null; rotaA = 9; // no ar, a subida segue a fila do planeta
      if (tp || r) { const d = tmp.copy(tp || r.p).sub(pos).length(); if (d < Math.max(tp ? 120 : 40, speed * .5)) tmp.copy(tp ? Missoes.trilho.eixo : r.d); else tmp.multiplyScalar(1 / d);
      const an = Math.acos(Utils.clamp(nose.dot(tmp), -1, 1)); rotaA = tp ? an : 9; const mao = Math.min(1, (Math.abs(yawAcc) + Math.abs(pitchAcc)) / dt / 1.6);
      // na dobra o caminho faz viradas grandes: a nave acompanha todas. Só larga a rota quem vira para longe dela por mais de um segundo; volta a valer ao apontar para um anel
      if (an < .5 || !hiper && !tp) { naRota = true; foraT = 0; } else if (mao > .35 && an > .75) { if ((foraT += dt) > 1.1) naRota = false; } else foraT = Math.max(0, foraT - dt * .4); const larga = hiper && tp && naRota;
      if (cfg.anel && an > .002 && (an < .75 || larga)) { const gi = Math.min(an, Math.min(1.5, .12 + an * 1.7) * (1 - .55 * mao) * (larga ? 1 : 1 - Utils.suave(.5, .75, an)) * dt); tmp3.crossVectors(nose, tmp); if (tmp3.lengthSq() < 1e-6) tmp3.set(0, 1, 0).applyQuaternion(q); tmp3.normalize(); qd.setFromAxisAngle(tmp3, gi); q.premultiply(qd).normalize(); nose.set(0, 0, -1).applyQuaternion(q); } } }
    mchQuadro(dt); const boostManual = sim ? !!(keys.Space || Hotas.fogo || Simula.turbo || Pouso.noChao && Simula.e.gas > .2) && !freio : !!(keys.Space || Hotas.fogo || keys.ShiftLeft || keys.ShiftRight || mouseR || tb || (Controle.turbo && !freio)), turbo = Boosts.tem('turbo') && !pairar(); // manche em parada: nem o prêmio de turbo empurra a nave
    let boost = (boostManual || turbo) && !Missoes.fx.semTurbo;
    if (Pouso.noChao) autoBrakeT = 0;
    if (autoBrakeT > 0) {
      if (!sim && !autoPilot && !boostManual && !turbo && !hiper) speed += (Config.velBase - speed) * Math.min(1, 4 * dt);
      autoBrakeT = Math.max(0, autoBrakeT - dt);
    }
    if (pilPede && dt > 0 && started && !cena && !freio && !Missoes.fx.auto && !Intro.ativa()) { if (autoPilot) pilPede = false; else mudarPiloto(); }
    if (started && (areia || !Missoes.fx.relogio)) timer = Math.max(timer, 30); // tudo liberado ou voo livre: o tempo não acaba, nem com batida
    if (fimP) { const m = fimP; fimP = null; if (m === '@abismo') finalAbismo(); else fim(m === '-' ? '' : m); boomT = 0; }
    if (boomT > 0) { if (cena || hiper) boomT = 0; else if ((boomT -= dt) <= 0) renascer(); else presaNaBatida(); }
    // mundo mais próximo: ar, céu, altitude, "para cima" local
    let P = vazio, pa = 1e18, pd = 1;
    for (const c of corpos) { const d = pos.distanceTo(c.mesh.position), al = d - c.R; altRs[c.nome] = Math.max(0, al) / Math.max(1, c.R); if (al < pa) { pa = al; P = c; pd = d; } }
    if (P === vazio) { vazio.mesh.position.set(pos.x, pos.y - 1e8, pos.z); pa = pd = 1e8; }
    alt = Math.max(0, pa);
    sunHeat = P.sol ? Utils.clamp(1 - alt / 6000, 0, 1) : 0; // quanto mais perto do Sol, mais o relógio e a nave sofrem
    { const pg = Profundo.perigo(pos); miS.bn = pg.bn; perigoK = Math.max(sunHeat, pg.k); perigoNome = sunHeat >= pg.k ? 'Sol' : pg.nome; perigoPos = sunHeat >= pg.k ? P.mesh.position : pg.pos; } // zona de perigo: a dobra vira ESCUDO (cor âmbar)
    { // SENSOR DE PERIGO: onda de choque a caminho (de estrela, de planeta ou tempestade solar). A proteção fecha sozinha em volta da nave, voando ou pousada, e fica até o pior passar
      const antes = ondaP, tOnda = started && !cena && Armas.regs.length ? Armas.chegada(pos) : Infinity, tempestade = started && !cena && info.rho < .01 && Fenomenos.estado.storm > .1; ondaP = tOnda < 7 ? 10 : Math.max(0, ondaP - dt, tempestade ? 2 : 0);
      if (tOnda < 7 && dt > 0 && (ondaBip -= dt) <= 0) { const k = 1 - tOnda / 7; ondaBip = .75 - .63 * k; AudioFX.armaBip(k); vibra(12 + 25 * k); } // bipes cada vez mais rápidos até ela bater
      if (ondaP && !antes && !hiper) { Boosts.mostrar(tOnda < 7 ? 'PERIGO · onda de choque chegando · proteção ativada' : 'tempestade solar · proteção ativada'); }
    }
    const escudo = perigoK > .03; protK += (((escudo || ondaP > 0) && started && !cena ? 1 : 0) - protK) * Math.min(1, 3 * dt); protOn = !hiper && !Intro.ativa() && (protOn ? protK > .15 : protK > .5);
    if (started && !hiper && P !== avisoP && alt < P.R * 1.6) { avisoP = P; const dsc = Aneis.perfilDe(P).desc; if (dsc) Boosts.mostrar(dsc); }
    radial.copy(pos).sub(P.mesh.position).multiplyScalar(1 / Math.max(1, pd));
    const rho = P.rho0 * Math.exp(-alt / P.H);
    if (Fundo.em && (hiper || cena || Fundo.em.morre || Pouso.noChao || pos.distanceTo(Fundo.em.mesh.position) > Fundo.em.R + 60)) Fundo.sair();
    const livre = !Fundo.em && !Orbita.atracando && !(Missoes.fx.zona && alt > 0 && !hiper && (!P.sol || alt < 3000)) && rho < .01 && alt > (escudo ? 500 : Math.max(700, Math.min(RJ(P.R) * .0834, 1800)));
    autoLivre = livre; const livreD = livre && !Altura.sobe; // subindo da Terra, a dobra espera a vista (altura.js)
    { // VÁCUO para a nave se transformar (asas, motor, RCS): com margem dos dois lados para não ficar abrindo e fechando na fronteira
      const thr = Math.max(700, Math.min(RJ(P.R) * .0834, 1800));
      if (hiper || (rho < .004 && alt > thr * 1.15)) vacNave = 1; else if (rho > .012 || alt < thr * .85) vacNave = 0;
    }
    if (autoPilot && autoTravel && started) boost = true;
    else if (autoPilot && started && !hiper && autoApertado) { boost = false; speed += (Config.velMin - speed) * Math.min(1, 2.5 * dt); } // anel apertado: freia para fechar a curva
    else if (autoPilot && started && !hiper && Aneis.lista.length &&
      speed < (livre ? Config.velMaxEspaco : Config.velMax) * .9 &&
      (pos.distanceTo(Aneis.lista[0].p) > 900 || speed < (wasBoost ? 150 : 95))) boost = true; // ar denso (Vênus...) segura a nave: não deixa cair abaixo de ~90
    else if (autoPilot && started && !hiper && !autoTravel && !zonaOn && alt > zonaDe(P) * .7) boost = true; // descendo até a zona: sem dobra (só viaja com autoTravel)
    if (Pouso.noChao) boost = boostManual || (autoPilot && !Pouso.descendo);
    if (Missoes.fx.semTurbo) boost = false; if (freio) boost = false; // parando para abrir o portal: nem turbo nem piloto automático empurram
    {
      const solto = started && !hiper && (livre && !(zonaOn && Aneis.lista.length && !pairar()) /* com anéis à frente, a mão guia a nave: o olhar livre deixava ela seguir reto e perder todos */ || Pouso.parada || Orbita.on) && !boost && !autoPilot && !Intro.ativa() && !cfg.fp && !sim;
      if (solto && !olharLivre && !cena) { // na cena do portal não: guardaria a mira de antes da viagem e a câmera chegava virada
         // entrou no olhar livre: a vista parte de onde a câmera já está
        olharLivre = true; curvaOn = false;
        if (cfg.fp) lookQ.copy(fpInit ? fpQ : q); else lookQ.copy(camQ);
        if (livre && t - avisoLivreT > 25000) { avisoLivreT = t; Boosts.mostrar(Cena.cmd('olhar livre · relógio parado · segure o foguete para ir aonde olha')); }
      } else if (!solto && olharLivre) { // saiu: com o propulsor, curva até onde olhava
        olharLivre = false;
        curvaDir.set(0, 0, -1).applyQuaternion(lookQ); curvaUp.set(0, 1, 0).applyQuaternion(lookQ);
        curvaOn = !Pouso.noChao && boost && !autoPilot && curvaDir.dot(nose) < .9995; curvaT = 0;
        camQ.copy(lookQ); if (cfg.fp) { fpQ.copy(lookQ); fpW.set(0, 0, 0); fpInit = true; }
      }
    }
    if (curvaOn) { // curva espacial: giro começa manso, ganha ritmo e assenta no fim; as asas inclinam na curva
      if (hiper && !boost) curvaOn = false;
      olhar(curvaDir, infl > .05 ? upV : curvaUp, qd); // perto de um mundo: só a direção (a inclinação fica com a gravidade)
      const ang = 2 * Math.acos(Math.min(1, Math.abs(q.dot(qd))));
      // pronto = o NARIZ aponta para onde se olha (a inclinação das asas não conta: perto de um mundo a gravidade
      // endireita as asas e brigava com a curva, que nunca terminava — a dobra ficava travada até soltar e apertar de novo)
      const angN = Math.acos(Utils.clamp(tmp.set(0, 0, -1).applyQuaternion(q).dot(curvaDir), -1, 1));
      curvaAng = angN;
      if (ang < .01 || angN < .01 || !curvaOn || curvaT > 3) curvaOn = false;
      else {
        curvaT += dt;
        const w = Math.min(1.7, .45 + ang * 1.5) * Utils.suave(0, .45, curvaT); // rad/s
        const qAntC = qCv.copy(q);
        q.slerp(qd, Math.min(1, w * dt / ang)).normalize();
        qDA.copy(qAntC).conjugate().multiply(q); yawAcc += 2 * qDA.y; pitchAcc += 2 * qDA.x;
      }
    }
    if (travado || Fundo.em) refN.k = null; else referencia(P);
    const cimaL = refN.k ? refN.n : radial, refK = refN.k || P;
    infl = travado || Fundo.tunel ? 0 : refN.k ? 1 - Utils.suave(Math.max(80, refN.R * .6), Math.max(170, refN.R * 1.2), refN.d - refN.R) : 1 - Utils.suave(RJ(P.R) * .27, RJ(P.R) * .84, alt);
    if (dt > 0 && infl > 0) {
      // Gravidade como alinhamento: gira o foguete junto com a curvatura do mundo (contorna o globo)...
      if (Pprev === P && refAnt === refK) { qt.setFromUnitVectors(rolP, cimaL); qs.copy(qI.identity()).slerp(qt, infl); q.premultiply(qs); }
      // ...e endireita a asa: "para cima" aponta para longe do planeta
      nose.set(0, 0, -1).applyQuaternion(q); upV.set(0, 1, 0).applyQuaternion(q);
      tmp.copy(cimaL).addScaledVector(nose, -cimaL.dot(nose));
      if (tmp.lengthSq() > .02) { tmp.normalize(); qt.setFromUnitVectors(upV, tmp); qs.copy(qI.identity()).slerp(qt, Math.min(1, (sim && !Pouso.noChao ? simRl ? 0 : .22 : 3) * dt) * infl); /* no simulador as asas ficam onde o piloto deixou */ q.premultiply(qs); }
    }
    if (refN.k) { if (refAnt === refK && dt > 0 && !cena) { tmp.copy(refN.c).sub(refC); if (tmp.lengthSq() < 1e4) { tmp.addScaledVector(P.v, -dt * (1 - Utils.suave(Math.max(P.R, 6000), Math.max(P.R * 2.5, 14000), alt))); pos.addScaledVector(tmp, infl); } } refC.copy(refN.c); } // a lua anda na órbita e leva a nave junto
    rolP.copy(cimaL); refAnt = refK;
    Pprev = P;
    nose.set(0, 0, -1).applyQuaternion(q); upV.set(0, 1, 0).applyQuaternion(q);
    const hC = P === terra ? P.H * 4 : Math.min(4200, Math.max(P.H * 4, RJ(P.R) * .35)); info.rho = P.rho0 * Math.exp(-alt / hC); /* altura do céu em u: em Marte o dia virava noite estrelada a 400 u do chão */ info.cor = P.sky; info.terra = P === terra; info.alt = alt; info.ar = P.sol ? 0 : Math.min(1, P.rho0 * 4); info.veu = P.rho0 > .1 && P.rho0 < .55 ? .75 / P.rho0 : 1; /* ar fino com poeira ainda pinta o céu de dia */ if (P !== terra && P.rho0 > .1 && alt < 2000 && P.mesh.userData && P.mesh.userData.rel) info.veu *= Math.exp(Utils.clamp(chaoDe(P, radial) - P.R, 0, 300) * .9 / hC); /* no alto de uma montanha o céu continua céu */ info.sol = P !== terra && P.solU ? P.solU.value : null; info.hor = P.mesh.userData && P.mesh.userData.rel && P.mesh.userData.rel.S && P.mesh.userData.rel.S.hor || null; { const rS = P.mesh.userData && P.mesh.userData.rel && P.mesh.userData.rel.S; info.clima = rS && rS.clima && alt < P.R ? rS.clima : null; /* o tempo muda de lugar para lugar e com as horas */ if (info.clima) info.climaK = Utils.suave(.62 - info.clima.freq * .5, .8 - info.clima.freq * .5, Utils.vn(radial.x * 5 + radial.y * 3 + t * .000006 + rS.seed, radial.z * 5 - radial.y * 2)) * (1 - Utils.suave(450, 900, alt)); } info.up.copy(radial); info.dip = Math.acos(Utils.clamp(P.R / (P.R + alt), 0, 1)); // inclinação do horizonte real (planeta curvo)
    if (refN.k && refN.k.nome === 'Titã') { // a única lua com ar de verdade: bruma alaranjada que esconde as estrelas e some subindo
      info.rho = .66 * Math.exp(-Math.max(0, refN.d - refN.R) / 5200); info.cor = COR_TITA; info.hor = HOR_TITA; info.ar = 0; info.up.copy(refN.n); info.veu = 1; info.clima = null; info.dip = 0; info.terra = false; info.sol = null;
    }
    const esp = Espaco.atualizar(dt, pos.x, pos.z, P === terra ? alt / Config.bloco : 1e5, 0, t, info);
    marcarHora(P);
    { // VÁCUO: sem ar não há luz difusa — sombras bem pretas e o Sol mais duro
      const vac = Utils.clamp(esp.espacial || 0, 0, 1); luzAmb = .36 * (1 - .72 * vac); luzBase = 1.15 * (1 + .3 * vac);
      // DOPPLER na dobra: estrelas à frente azuladas no centro, atrás avermelhadas nas bordas
      const dk = hiper ? Utils.clamp(speed / (Config.cLuz * 2), .25, 1) : 0; dopK += (dk - dopK) * Math.min(1, 2 * dt); if (Math.abs(dopK - dopOp) > .01) { dopOp = dopK; elDopp.style.opacity = dopK.toFixed(2); elDopp.style.display = dopK < .01 ? 'none' : ''; }
      // micrometeoroide: raríssimo, só no vácuo — um estalo seco no casco
      if (started && !hiper && vac > .9 && !Intro.ativa()) { microT -= dt; if (microT <= 0) { microT = 80 + Math.random() * 140; AudioFX.micro(); vibra(18); Boosts.mostrar('micrometeoroide no casco'); } }
    }
    espDia = esp.dia;
    boostSeg = (boost && livreD && !hiper && !(curvaOn && curvaAng > .2) && (!autoPilot || autoTravel)) ? Manhas.carga(boostSeg, dt) : Manhas.larga(boostSeg); // a dobra só carrega depois que a curva alinha
    if (!hiper && boost && livreD && boostSeg >= Adapta.carga && Bolha.pronta) { /* só fecha a bolha com os 4 emissores no lugar */ hiper = true; saiD = 0; speed = Math.max(speed, 1500); /* arranca forte em qualquer lugar: devagar, parecia travada */ AudioFX.warpIn(); vibra([70, 50, 160]); elFlash.style.opacity = .6; Boosts.mostrar('bolha de dobra formada'); }
    const cancelarDobra = autoCancelWarp || !!freio;
    Profundo.atualizar(dt, t, pos, 1 - esp.dia);
    { const s = mvS; s.dt = dt; s.ts = t * .001; s.vis = 1 - esp.dia; s.speed = speed; s.hiper = hiper; s.livre = livre; s.cena = !!cena; s.started = started && !Intro.ativa(); mvR = Maravilhas.atualizar(s); speed *= mvR.mul; if (mvR.seg && !hiper) boostSeg = 0; }
    { const n = Cristais.atualizar(dt, t * .001, pos, speed, 1 - esp.dia, started && !cena && !hiper && !Intro.ativa()); // centelhas dos mundos do buraco negro: coleta relaxada, sem combo
      if (n) { count += n; if (!autoPilot) Carteira.ganhar(n); timer = Math.min(40, timer + 1.2 * n); $('n').textContent = count; if (count > best) { best = count; Detalhes.recorde(); $('rec').textContent = best; try { localStorage.setItem('elytraBest', best); } catch (_) {} }
        Feedback.acerto(Cristais.cor, n, false, 0); AudioFX.anel(0); vibra(8); if (Cristais.total % 10 === 0) Boosts.mostrar('✦ ' + Cristais.total + ' centelhas colhidas'); } }
    if (!hiper && !cena && started) { // buraco negro: puxa a nave (velocidade acumulada que se dissipa devagar); o horizonte engole
      Profundo.forca(pos, fG);
      if (fG.lengthSq() > 0 || vG.lengthSq() > .01) { vG.addScaledVector(fG, dt).multiplyScalar(Math.exp(-.2 * dt)); pos.addScaledVector(vG, dt); }
      feixeT -= dt; if (Profundo.estado.feixe && feixeT <= 0 && protK > .6) { feixeT = 1.6; Boosts.mostrar('a proteção absorveu o feixe do pulsar'); } else if (Profundo.estado.feixe && feixeT <= 0) { feixeT = 1.6; elFlash.style.opacity = .5; vibra(30); timer -= .6; Boosts.mostrar('FEIXE DO PULSAR · radiação'); }
    } else vG.set(0, 0, 0);
    if (started && !cena) { const bn = Profundo.engolido(pos); if (bn && Missoes.engolida(bn)) { hiper = false; vG.set(0, 0, 0); fimP = '@abismo'; } else if (bn) { elFlash.style.opacity = 1; vG.set(0, 0, 0); fimP = 'engolido por ' + bn.nome + ' · cruzou o horizonte de eventos'; } } // vale também em dobra
    const cz = Cosmos.atualizar(dt, t, { pos, dir: nose, camPos: cam.position, boost, boostSeg, cancelar: cancelarDobra, altM: 0, hiper, vel: speed, dia: esp.dia, atm: 1 - esp.espacial });
    if (ancora) { pos.copy(ancora.P.mesh.position).add(ancora.r); prev.copy(pos); trilhaReset(); if (ancora.q) { q.copy(ancora.q); camQ.copy(q); nose.set(0, 0, -1).applyQuaternion(q); vel.copy(nose).multiplyScalar(speed); Pprev = null; fpInit = false; } Aneis.reiniciar(pos, nose); if (!(--ancora.n > 0)) ancora = null; } /* o céu gira no 1º quadro depois de carregar: a nave vai junto com o mundo (n: por quantos quadros, ao sair da Terra num salto do menu Testes) */ else if (horaPend && started) { /* a estrela que ilumina demora uns quadros para trocar: confere por 3 s */ const P = Pprev; if (naHora(P) && P !== terra) { const df = Math.abs(Espaco.horaEm(radial, solDe(P)) - horaPend.h); if (df > .03 && df < 23.97) TempoTeste.acertar(horaPend.h); } if ((horaPend.t -= dt) <= 0) horaPend = null; }
    autoCancelWarp = false;
    if (cz.alvoDir && hiper) {
      olhar(cz.alvoDir, radial.lengthSq() > .5 ? radial : Ya, qd);
      q.slerp(qd, Math.min(1, 2.8 * dt));
      nose.set(0, 0, -1).applyQuaternion(q).normalize();
    }
    travado = hiper; pousado = false;
    alinharTiro(dt); mirarAssistido(dt, P, alt, livre);
    if (dt > 0) { Manhas.tick(dt, Pouso.noChao || !!cena || hiper || !started, hiper); if (started) Manhas.aceno(dt, ctlYaw, pos, Bots.bots); if (Pouso.parada && !autoPilot && started) timer = Manhas.descanso(timer, dt); }
    if (hiper || Pouso.noChao || cena) sc = scT = 0;
    if (started && !hiper && !cena && !Pouso.noChao && !(livre && !boost) && sc < .3) { // relógio (parado no chão): cada anel dá tempo; sem tempo, recomeça (no espaço sem o propulsor ele para)
      if (!Debug.testando && !Fundo.em && !Orbita.on && !Orbita.atracando) timer -= dt * (Conversa.on || pairar() ? 0 : 1) * Manhas.taxa(timer) * Missoes.fx.relogio * (1 + sunHeat * Missoes.fx.calor * (1 - protK) * Adapta.ganho('calor', -.3)) * Fenomenos.fx.dil * Profundo.tempoK(pos); impT -= dt; comboT = Math.max(0, comboT - dt * Manhas.ritmo(Aneis.lista[0], pos, nose) * Fenomenos.fx.dil); if (!comboT) combo = 0;
      if (timer < 8 && timer > 0) { tickT -= dt; if (tickT <= 0) { tickT = timer < 4 ? .4 : .8; AudioFX.tick(); Feedback.tique(timer < 4); } }
      if (timer <= 0) fimP = fimP || '-';
    }
    { const fc = !hiper && boost && livreD ? Math.min(1, boostSeg / Adapta.carga) : -1; AudioFX.carga(fc);
      // indicador visual da dobra (para quem joga sem som): carga com o motivo, e em dobra a velocidade + túnel nas bordas
      if (hiper) {
        const C = Config.cLuz, b = speed / C, preso = boost && radial.dot(nose) < -.02 && vLimAtual < C * .3 && speed >= vLimAtual * .97;
        cabSt.dobRot = freio ? 'FECHANDO A DOBRA · PORTAL' : !boost ? 'SAINDO DA DOBRA' : preso ? 'POÇO GRAVITACIONAL · APONTE PARA FORA' : 'DOBRA ESPACIAL'; cabSt.dobF = 1;
        Feedback.dobra({ modo: 'dobra', quieto: Cena.coarse && !preso && !freio, /* no celular a velocidade já está no canto */ f: 1, dt, t: t * .001, k: Utils.clamp(Math.log(Math.max(1, speed / 400)) / Math.log(Config.warpVel / 400), 0, 1),
          meio: b < .01 ? kmS(speed) : b < 1 ? b.toFixed(2).replace('.', ',') + 'c' : (b >= 10 ? Math.round(b) : b.toFixed(1).replace('.', ',')) + '×',
          rotulo: freio ? 'FECHANDO A DOBRA · PORTAL' : !boost ? 'SAINDO DA DOBRA' : preso ? 'POÇO GRAVITACIONAL · APONTE PARA FORA' : b < .01 ? 'EM DOBRA · KM/S' : 'EM DOBRA', cor: preso ? '#ffb040' : '#5fd8ff' });
      } else if (fc >= 0 && (!autoPilot || autoTravel)) {
        const f = .5 * Bolha.forma + .5 * fc, alin = curvaOn && curvaAng > .2;
        cabSt.dobRot = alin ? 'ALINHANDO A NAVE' : Bolha.forma < .95 ? 'FORMANDO A BOLHA' : 'ENTRANDO EM DOBRA'; cabSt.dobF = f;
        Feedback.dobra({ modo: 'carga', f, dt, t: t * .001, meio: Math.round(f * 100) + '%', cor: alin ? '#ffd27a' : '#5fd8ff',
          rotulo: alin ? 'ALINHANDO A NAVE' : Bolha.forma < .95 ? 'FORMANDO A BOLHA' : 'ENTRANDO EM DOBRA' });
      } else { cabSt.dobRot = ''; Feedback.dobra(null); }
    }
    if (hiper) Aneis.ventoF = 0;
    if (hiper) { // VIAGEM LIVRE: você pilota; o limite de velocidade cai com a distância ao chão (freio automático)
      // freio do poço gravitacional: só conta a parte da velocidade que vai EM DIREÇÃO ao mundo (≈ 1/3 s até o chão);
      // saindo dele ou passando de lado, a bolha acelera livre (antes ficava presa em ~3× a altitude mesmo se afastando)
      saiD += speed * dt; const altS = -radial.dot(nose) > .02 ? alt : Math.max(alt, saiD); // saindo de lado a altura quase não cresce, e o limite pela altura prendia a bolha: vale também o caminho já feito
      const aprox = -radial.dot(nose), wMax = Math.min(Config.warpVel * (1 + 1.5 * Cosmos.espacoK()), Profundo.limite(pos, nose), curvaMissao()), longe = P.sol || P.R < 2e5 ? 1 : Utils.suave(.15, 1.6, altS / P.R), vLim = vLimAtual = aprox > .02 ? Utils.clamp(alt * (.8 + 2.2 * longe) / aprox, 240, wMax) : longe < .999 ? Math.min(wMax, 3000 + altS * (2 + 3 * longe) / (1 - longe)) : wMax; /* longe: perto de um mundo grande a bolha cresce (e freia) devagar, para dar tempo de ver o globo se formar */ // entre sistemas a bolha chega a 2,5× (≈ 270 c)
      // só acelera ENQUANTO o propulsor está apertado; soltou, a nave freia rápido e suave até a velocidade normal
      // MOTOR DE DOBRA: a nave fica parada numa bolha de espaço plano; o espaço encolhe à frente e estica atrás.
      // Sem força G, sem dilatação do tempo e sem a barreira da luz: a bolha só ganha velocidade (mais rápido acima de c).
      // O céu deformado (Relat) agora é a luz atravessando a parede da bolha, que age como lente.
      const C = Config.cLuz;
      if (boost) {
        const v0 = speed; speed = Math.min(speed * Math.exp(3 * dt), vLim);
        if (v0 < C && speed >= C) { elFlash.style.opacity = .45; vibra(40); Boosts.mostrar('acima da luz · a bolha segura a nave'); }
      } else speed = Math.min(speed * Math.exp(-5 * dt), vLim);
      pos.addScaledVector(nose, speed * dt).addScaledVector(P.v, dt * (1 - Utils.suave(Math.max(P.R, 6000), Math.max(P.R * 2.5, 14000), alt))); /* junto de um mundo a bolha anda com ele: os de órbita rápida atropelavam a nave na saída */ Maravilhas.ancorar(pos);
      const pocoP = Missoes.beira(pos) || (escudo ? null : Profundo.poco(pos)); // buraco negro / pulsar: a bolha não resiste ao poço
      const piso = escudo ? 500 : Math.max(500, Math.min(RJ(P.R) * .067, 1500), P === terra ? P.H * 4.5 : 0); if (alt < piso || cfg.sim && simOn() && !boost || keys.KeyX || Controle.freio || (!boost && speed < 400) || pocoP || mvR.rompe) { // chegou perto de um mundo (ou X): sai da hipervelocidade
        if (pocoP) Boosts.mostrar((pocoP.campo || 'poço gravitacional de ' + pocoP.nome) + ' · bolha desfeita'); else if (alt < piso && P.nome) Boosts.mostrar('poço gravitacional de ' + P.nome + ' · bolha desfeita');
        hiper = false; if (cfg.sim) Simula.por(Math.min(Simula.e.gas, .6)); /* a potência no máximo religava a dobra em seguida */ if (P === terra && alt < piso && boost) { sc = 1; scT = 9; scDito = true; speed = Math.min(speed, 800); } else speed = Math.min(speed, 220); /* na Terra a volta continua em supercruzeiro, freando com o ar */ AudioFX.warpOut(); elFlash.style.opacity = boost ? .6 : .35; Bolha.estourar(nose, pos); // ao estourar, a bolha solta à frente a luz que acumulou
        if (P !== terra && alt < P.R * 2 && !Fenomenos.estado.uni && !visitados.has(P.nome) && P.nome) { visitados.add(P.nome); bonus(P.nome + ' · +' + (P.sol ? 10 : 5), P.sol ? 10 : 5); timer = Math.min(40, timer + 8); }
        vel.copy(nose).multiplyScalar(speed); Aneis.reiniciar(pos, vel); Pprev = null;
        autoCancelWarp = false;
      }
    } else if (Pouso.noChao && !cena) { // pista, pouso, água e saída do chão: pouso.js
      stP.dt = dt; stP.speed = speed; stP.P = P; stP.alt = alt; stP.boost = boost; stP.freio = keys.KeyX || keys.KeyS || keys.ArrowDown || Controle.freio || Simula.e.freio || sim && (!mao || Cena.coarse) && Simula.e.gas < .02; stP.fp = cfg.fp; stP.radial = radial; stP.hiper = false; stP.sol = Planetas.uSol.value; if (P !== terra) stP.sol = tmpP.copy(Espaco.solPos).sub(pos).normalize();
      if (dt > 0) { if (autoPilot && Pouso.solo && !Missoes.fx.auto) Pouso.e.auto = true; const v = Pouso.passo(stP); speed = v; }
      pousado = true; Aneis.ventoF = 0; yawAcc *= .3; Pouso.e.dir *= Math.exp(-6 * dt);
    } else if ((Missoes.fx.presa || !boost && !Fundo.em && pairar()) && !cena) { // manche em "parada", ou no ar ouvindo a missão: para e paira, acompanhando o mundo
      speed *= Math.exp(-2.5 * dt); const h = pd - superf(P, tmp3.copy(radial)); pos.addScaledVector(nose, speed * dt).addScaledVector(P.v, dt * (1 - Utils.suave(Math.max(P.R, 6000), Math.max(P.R * 2.5, 14000), alt))); if (h < 30) pos.addScaledVector(radial, (30 - h) * Math.min(1, 2 * dt)); vel.copy(nose).multiplyScalar(speed); Aneis.ventoF = 0;
    } else {
      // física arcade leve: subir cansa, mergulhar acelera; o ar puxa para o cruzeiro; o propulsor é forte
      const d = pd, grav = Fundo.em ? 0 : (6 + P.g * .6) * (P.R / d) * (P.R / d) * (1 - Utils.suave(RJ(P.R) * .67, RJ(P.R) * 1.67, alt));
      speed += -radial.dot(nose) * grav * Fenomenos.fx.grav * Adapta.ganho('peso', -.35) * (Boosts.tem('leve') ? .5 : 1) * dt;
      if (sim && !Fundo.em && !Orbita.on) { if (!boost) speed = Simula.motor(speed, dt, rho, livre, Simula.e.gas <= 0 && (keys.ControlLeft || keys.ControlRight || Controle.freio) || mchVale() && !mao && Simula.e.gas <= .1 && alturaSolo() <= ALTO); speed = Math.max(0, speed - ((livre ? 0 : radial.dot(nose) * grav) + Simula.arrasto(speed, boost)) * dt); /* subir e curvar fechado freiam, mergulhar acelera */ /* no celular não há Ctrl: potência baixa perto do chão já freia para pousar */ }
      else speed += (Missoes.fx.base - speed) * (.12 + 1.1 * Math.min(1, rho)) * Fenomenos.fx.arrasto * (boost ? .25 * (1 - .85 * sc) : 1) * dt;
      if (boost) speed += Missoes.fx.motor * (sim && !livre ? .55 : 1) * (130 + 50 * (1 - Math.min(1, rho))) * (Boosts.tem('nitro') ? 1.5 : 1) * dt;
      else if (!sim && livre && speed > 130) speed += (130 - speed) * Math.min(1, 1.6 * dt); // no espaço, sem o propulsor a nave volta logo à velocidade normal
      if (!Fundo.em && started && !Orbita.on && !Orbita.atracando && !Intro.ativa() && !P.sol) { // manhas de pilotagem: manhas.js
        const m = mnS; m.dt = dt; m.P = P; m.h = pd - superf(P, radial); m.alt = alt; m.speed = speed; m.boost = boost; m.livre = livre; m.rho = rho; m.grav = grav; m.w = Math.hypot(ctlYaw, ctlPitch); m.auto = autoPilot; m.sol = tmp3.copy(Espaco.solPos).sub(pos).normalize();
        speed += Manhas.voo(m); if (Manhas.res.tempo) { timer = Math.min(40, timer + Manhas.res.tempo); vibra(20); }
      }
      { // SUPERCRUZEIRO: propulsor preso e nariz firme, a nave pega embalo. Subindo entra logo e, nivelando depois, continua; no plano, só para quem largou os anéis. Rente ao chão não há embalo
        const Z0 = zonaDe(P) * 1.25, hs = pd - superf(P, radial), firme = boost && started && !Fundo.em && !(Missoes.fx.fila && alt < Z0) && !Missoes.fx.zona && !Orbita.on && !Orbita.atracando && !P.sol && (!autoPilot || autoTravel) && hs > 40 && Math.hypot(ctlYaw, ctlPitch) < .75, sobe = radial.dot(nose);
        scT = firme ? scT + dt : Math.max(0, scT - 3 * dt); const quer = firme && (!livre || P === terra && sc > .25) && (sobe > .34 ? scT > 1 : (sobe > -.5 || P === terra && alt > 900) && (sc > .25 || scT > 2.5 && t - anelT > 6000));
        sc = Utils.clamp(sc + (quer ? dt / 2.6 : -dt / 1.2), 0, 1); const scA = sc * sc * (3 - 2 * sc) * (P === terra ? 100 * Utils.suave(30, 330, hs) + .16 * Utils.clamp(alt, 0, 6000) + .4 * Utils.clamp(alt - 6000, 0, P.R) : 480 * Utils.suave(30, 330, hs) + (P.sol ? 0 : .6 * Utils.clamp(alt - 1600, 0, P.R))); scV = P !== terra || hs < 0 ? scA : scV + (Utils.lerp(scA, Math.min(scA, sc * .012 * Utils.clamp(alt, 0, 6000)), Utils.suave(.12, .4, sobe)) - scV) * Math.min(1, 1.5 * dt); /* subindo da Terra: uns 25 s até o espaço, com tempo de ver o céu escurecer e as nuvens ficarem para baixo · Terra: a velocidade cresce com a altura, então o chão se afasta no mesmo ritmo do começo ao fim (e na descida, o contrário) */ /* acima do ar o limite cresce com a altura: em segundos a Terra inteira aparece, e na volta a nave freia sozinha */ if (sc > .3 && !scDito) { scDito = true; Boosts.mostrar('supercruzeiro · relógio parado'); vibra(30); }
        { const s = alS; s.dt = pausadoMenu ? 0 : dt; s.terra = P === terra; s.alt = altC = alt; s.sc = sc; s.up = sobe; s.hiper = hiper; s.olhar = olharLivre; s.ok = started && !cena && !Fundo.em && !Pouso.noChao && !P.sol && !Intro.ativa(); Altura.quadro(s); }
        scV = Math.max(scV, Altura.ritmo(alt, sc)); if (quer) speed += (P === terra ? 90 + scV * .8 : 300 + scV * 1.2) * sc * dt; }
      const an0 = zonaOn && sc < .3 && Aneis.lista[0], vac = P.sol || Missoes.fx.zona || Orbita.on ? 0 : (1 - Utils.suave(.004, .05, rho)) * Utils.suave(1200, 6000, alt), /* motor espacial: o teto sobe aos poucos ao deixar o ar e desce na volta */ vTop = Utils.lerp(rho > .05 ? Config.velMax : Config.velMaxEspaco, Config.velVacuo, vac), vAlvo = an0 && pos.distanceToSquared(an0.p) < Math.max(810000, speed * speed * 6) ? Config.velAneis : P === terra && !hiper ? Utils.lerp(vTop, Config.velSubida, Utils.suave(.2, .55, radial.dot(nose)) * (1 - vac)) : vTop; if (boost && vac > 0 && !hiper) speed += 160 * vac * dt;
      tetoV += (vAlvo - tetoV) * Math.min(1, 1.6 * dt); // com anel perto o foguete é mais curto (dá para fazer a curva); subindo da Terra também, para a viagem até o espaço durar o mesmo de sempre
      const vmax = tetoV + scV, vmin = sim ? 0 : Fundo.em || P.sol ? 9 : Config.velMin;
      if (speed < vmin) speed = Math.min(vmin, Math.max(9, speed) + 70 * dt); /* saindo de uma batida, retoma sem tranco */ if (boost && speed > vmax) speed = vmax;
      merS.boost = boost; if (Fundo.em && !Fundo.tunel) speed = Mergulho.fisica(dt, nose, radial, speed, boost); // densidade, inércia e empuxo: mergulho.js
      else if (Fundo.em) { const vm = boost ? 105 : 62; if (speed > vm) speed += (vm - speed) * Math.min(1, 2.2 * dt); }
      else if (dt > 0 && infl > .2 && !hiper) {
        const mergulho = !refN.k && !autoPilot && (radial.dot(nose) < -.12 && Fundo.prof(P, radial) > 8 || Fundo.boca && Fundo.tun.c.mesh === P.mesh && bocaPerto()); // mergulhar no mar ou entrar no túnel é escolha do piloto
        if (mergulho || sim) nvOn = null; else if (refN.k) nivelar(dt, refN.k, refN.c, refN.R, refN.n, refN.d, refN.h); else if (P === terra || P.mesh.userData && P.mesh.userData.rel || Fundo.gelado(P)) nivelar(dt, P, P.mesh.position, P.R, dirC.copy(radial), pd, n => superf(P, n));
      } else nvOn = null;
      pos.addScaledVector(nose, speed * dt); if (Fundo.em && !Fundo.tunel) pos.addScaledVector(Mergulho.extra, dt);
      pos.addScaledVector(P.v, dt * (1 - Utils.suave(Math.max(P.R, 6000), Math.max(P.R * 2.5, 14000), alt))); // acompanha o mundo em órbita
      Aneis.ventoX = Missoes.fx.vento; Aneis.vento(P, t, nose, radial, vtmp); // rajadas laterais: Marte, Júpiter, Netuno...
      const kV = 1 - Utils.suave(RJ(P.R) * .2, RJ(P.R) * .67, alt);
      if (vtmp.lengthSq() > 0 && kV > .05) { pos.addScaledVector(vtmp, dt * kV * Adapta.ganho('vento', -.4)); Aneis.ventoF *= Math.min(1, kV * 1.5); }
      else Aneis.ventoF = 0; // longe do mundo não há vento (a borda lateral acendia a milhões de km do Sol)
      if (sim) { const cai = Simula.estolar(speed, dt, !livre && infl > .1 && !Fundo.em && !Orbita.on && !P.sol, grav); if (Simula.e.queda) pos.addScaledVector(radial, -Simula.e.queda * dt); // sem velocidade as asas não seguram: o nariz cai e a nave desce
        if (cai && nose.dot(radial) > -.8) { tmp3.crossVectors(nose, radial).negate(); if (tmp3.lengthSq() < 1e-3) tmp3.set(1, 0, 0).applyQuaternion(q); qd.setFromAxisAngle(tmp3.normalize(), cai * dt); q.premultiply(qd).normalize(); nose.set(0, 0, -1).applyQuaternion(q); } }
      else if (speed < 24 && !Fundo.em) pos.addScaledVector(radial, -(24 - speed) * .35 * Math.exp(-alt / (RJ(P.R) * .2)) * dt); // queda lenta
      // terreno: a Terra tem colinas reais; os outros são esferas
      for (const c of corpos) {
        const dd = pos.distanceTo(c.mesh.position);
        if (dd > c.R + Math.max(460, c.mesh.userData && c.mesh.userData.solo ? c.mesh.userData.solo.rel.hmax + 20 : c === terra ? 2400 : 0)) continue; // até o topo das serras: com 460 fixos a nave atravessava as montanhas altas
        dirC.copy(pos).sub(c.mesh.position).multiplyScalar(1 / Math.max(dd, 1e-3));
        if (Fundo.em === c) { // por dentro: sobe à tona ou sai pela boca do túnel
          if (emergir && (boost || Fundo.tunel || !started)) emergir = false;
          if (emergir) {
            const fu = c.R - dd; speed += (12 - speed) * Math.min(1, 1.5 * dt); pos.addScaledVector(dirC, Utils.clamp(fu * .7, 8, 26) * dt);
            tmp3.copy(nose).addScaledVector(dirC, -nose.dot(dirC)); if (tmp3.lengthSq() > .01) { olhar(tmp3.normalize().addScaledVector(dirC, fu > 12 ? .35 : .08).normalize(), dirC, qd); q.slerp(qd, Math.min(1, 2 * dt)); nose.set(0, 0, -1).applyQuaternion(q); }
            if (fu < .4) { emergir = false; Fundo.sair(); AudioFX.mergulho(false, Mergulho.sair(c, pos, dirC, nose, speed) * .6); Pouso.assentar(true); Boosts.mostrar('pousou na água'); Pprev = null; Aneis.reiniciar(pos, vel); }
            continue;
          }
          if (dd > c.R + 9 || (dd > c.R + (Fundo.tunel ? 5 : 2) && nose.dot(dirC) > 0)) { const tn = Fundo.tunel; if (Fundo.sair()) Oficina.marcar('tunel'); if (!tn) { AudioFX.mergulho(false, Mergulho.sair(c, pos, dirC, nose, speed)); elFlash.style.opacity = .22; } Pprev = null; Aneis.reiniciar(pos, vel); continue; }
          if (Fundo.tunel) { const ex = Fundo.conter(pos, 5, Fundo.tun.i); Fundo.tun.i = Fundo.tun.k; if (ex > 0) { const ru = Fundo.rumo, s = nose.dot(ru) < 0 ? -1 : 1; if (speed > 50) { speed *= .72; Faiscas.estouro(pos, 14, .55, 10); vibra(20); Feedback.impacto(.25); } olhar(tmp3.copy(ru).multiplyScalar(s), upV, qd); q.slerp(qd, Math.min(1, 4 * dt)); nose.set(0, 0, -1).applyQuaternion(q); } continue; }
        } else if (dd < c.R + 5 && started && !autoPilot && !hiper) {
          const en = Fundo.entrada(c, dirC, nose);
          if (en) { Fundo.entrar(c, en, pos); Aneis.apagarTudo(); if (en === 'mar') { Oficina.marcar('mar'); if (!hidroDito) { hidroDito = true; let v; try { v = localStorage.elyHidro; localStorage.elyHidro = '1'; } catch (_) {} if (!v) Boosts.mostrar('a nave se adaptou · hidrojato'); } const k = Mergulho.entrar(c, pos, dirC, nose, speed); AudioFX.mergulho(true, k); elFlash.style.opacity = .12 + .12 * k; if (k > .6) { Feedback.impacto(.28 * k); vibra([30, 20, 60]); } } else if (!avisoTun) { avisoTun = true; Boosts.mostrar('túnel de gelo · atravessa Plutão'); } continue; }
        }
        const toca = mao && Pouso.e.trem > .85 && c === P, rs = superf(c, dirC) + (toca ? 1.8 : 5);
        if (toca && dd < rs) { // pouso na mão: descida mansa, asas retas e nariz não muito baixo. Fora disso, vale a batida de sempre
          const vs = Math.max(0, -speed * nose.dot(dirC) + Simula.e.queda), as = Math.abs(tmp3.set(1, 0, 0).applyQuaternion(q).dot(dirC)); if (vs < 17 && as < .4 && speed < 150 && nose.dot(dirC) > -.3) { pos.copy(c.mesh.position).addScaledVector(dirC, rs); Simula.e.queda = 0; stP.P = P; stP.speed = speed; Pouso.tocar(stP, vs); if (vs > 11) { Adapta.bateu(); Feedback.impacto(.4); } pousado = true; break; } }
        else if (mao && dd < rs && !Pouso.e.mao && speed < 150 && impT <= 0) Boosts.mostrar(Controle.diz('sem trem · G baixa as rodas', 'sem trem · baixe as rodas'));
        if (dd < rs) {
          if (sim && !boomT && !Pouso.noChao && !Pouso.descendo && forte(contraChao(c, dirC, rs), speed)) { pos.copy(c.mesh.position).addScaledVector(dirC, rs); explodir(c); break; } if (boomT > 0) break;
          pos.copy(c.mesh.position).addScaledVector(dirC, rs); pousado = true;
          if (sim && Simula.e.queda > 0) { const f = Simula.e.queda; Simula.e.queda = 0; if (f > 14 && impT <= 0) { impT = .6; Faiscas.estouro(pos, 40, .08, 14); timer -= 3 * Manhas.batida(1); Adapta.bateu(); Missoes.bateu(); AudioFX.bate(); Feedback.impacto(Math.min(1, f / 40)); vibra(60); } }
          if (sim && speed < 55 && Simula.e.gas < .5) { pedirPouso(); break; } // caiu sem motor: fica no chão
          if (speed > 45) { Faiscas.estouro(pos, 40, .08, 14); speed = 45; if (impT <= 0) { impT = .6; timer -= 3 * Manhas.batida(-nose.dot(dirC)); Adapta.bateu(); Missoes.bateu(); Povo.alertar(); AudioFX.bate(); Feedback.impacto(.8); } }
          else if (!boost) speed += (13 - speed) * Math.min(1, 2 * dt); // táxi no chão
          if (nose.dot(dirC) < .05) giro(Xa, 1.5 * dt); // o nariz sobe sozinho: não cava o chão
        }
      }
    }
    if (P === terra && started && !cena && !hiper && !autoPilot && !Pouso.noChao && !Fundo.em && alt < 1500) { // prédios: bate, desliza pela parede e segue; no telhado, passa por cima
      tmp3.copy(pos).sub(terra.mesh.position); const f = Paisagem.bater(tmp3, 4, dirC);
      if (f > 0) { pos.addScaledVector(dirC, f); const fr = -nose.dot(dirC);
        if (sim && !boomT && fr > .2 && forte(fr * speed, speed)) explodir(terra);
        if (fr > 0 && !boomT) { if (speed > 45 && fr > .25) { Faiscas.estouro(pos, 30, .08, 12); speed = Math.max(45, speed * (1 - fr)); if (impT <= 0) { impT = .6; timer -= 3 * Manhas.batida(fr); Adapta.bateu(); Missoes.bateu(); Povo.alertar(); AudioFX.bate(); Feedback.impacto(.8); } }
          tmp3.copy(nose).addScaledVector(dirC, fr + .12); if (tmp3.lengthSq() < .05) tmp3.crossVectors(radial, dirC); olhar(tmp3.normalize(), radial, qd); q.slerp(qd, Math.min(1, 7 * dt)); nose.set(0, 0, -1).applyQuaternion(q); } }
    }
    if (P.luas && !cena && !hiper) for (const lu of P.luas) { // luas: chão de verdade, não se atravessa
      const m = lu.mesh; if (!m.visible || m.scale.x < .999) continue; const d = pos.distanceTo(m.position), rl = m.userData.rel; if (d > lu.r + Math.min(260, lu.r * 2)) continue;
      dirC.copy(pos).sub(m.position).multiplyScalar(1 / Math.max(d, 1e-3)); const rs = lu.r + Planetas.alturaDe(rl, dirC.x, dirC.y, dirC.z) + 8;
      if (d < rs) { pos.copy(m.position).addScaledVector(dirC, rs); if (sim && !boomT && forte(-nose.dot(dirC) * speed, speed)) { explodir({ mesh: m, lua: rs }); break; } if (speed > 45) { Faiscas.estouro(pos, 30, .08, 12); speed = 45; Feedback.impacto(.5); Adapta.bateu(); } if (nose.dot(dirC) < .05) giro(Xa, 1.5 * dt); }
    }
    if (boomT > 0) presaNaBatida();
    { // corpos pequenos: entra em órbita sozinha quando o piloto larga o comando; e a atracação na sede
      Absocorp.atualizar(dt, cam.position); const s = orbS; s.dt = dt; s.speed = speed; s.hiper = hiper; s.livre = olharLivre; s.P = P; s.cmd = Math.abs(yawAcc) + Math.abs(pitchAcc) > 1e-4; s.foguete = boostManual || autoPilot; s.fp = cfg.fp;
      s.ativo = started && !cena && !Pouso.noChao && !Fundo.em; s.solto = !boost && !autoPilot && !curvaOn && !freio && !Intro.ativa(); const v = dt > 0 ? Orbita.passo(s) : -1; if (v >= 0) speed = v; }
    { // fenômenos: buraco de minhoca, estilingue, vento solar, cinturões, cometas/asteroides, eventos cósmicos
      const noSolo = Pouso.noChao, fen = Fenomenos.atualizar(dt, t, { pos, prev, nose, speed, hiper, P, alt, rho, corpos, started, dia: espDia, ema, boost });
      if (noSolo) { fen.speedAdd = 0; fen.speedMul = 1; fen.push.set(0, 0, 0); fen.giro = null; }
      if (fen.speedAdd) speed = Math.min(speed + fen.speedAdd, Config.velMaxEspaco * 1.35 + scV);
      if (sc > .02) Fenomenos.fx.esticar = Math.max(Fenomenos.fx.esticar, .32 * sc);
      if (fen.speedMul !== 1) speed *= fen.speedMul;
      pos.addScaledVector(fen.push, dt);
      if (fen.giro) { q.premultiply(fen.giro).normalize(); nose.set(0, 0, -1).applyQuaternion(q).normalize(); }
      if (fen.parar && hiper) { hiper = false; AudioFX.warpOut(); Bolha.estourar(nose, pos); autoCancelWarp = false; } if (fen.parar) speed = Math.min(speed, 220);
      if (fen.mudou) { desligarPiloto(); miraC = null; autoTarget = null; origemPortal = null; }
      if (fen.salto) { prev.copy(pos); Pprev = null; camQ.copy(q); fpInit = false; trilhaReset(); vel.copy(nose).multiplyScalar(speed); if (!hiper) Aneis.reiniciar(pos, vel); }
      if (fen.perdeCombo) { combo = 0; comboT = 0; }
      if (fen.dano) { if (Boosts.consumirEscudo()) Boosts.mostrar('ESCUDO ABSORVEU O IMPACTO'); else timer -= fen.dano; }
      if (fen.drena) { if (Boosts.consumirEscudo()) Boosts.mostrar('RADIAÇÃO DRENOU O ESCUDO'); else if (count > 0) { count--; $('n').textContent = count; Boosts.mostrar('radiação · -1 ponto'); } }
      if (fen.bonus) bonus(fen.bonus.txt, fen.bonus.n);
    }
    { // sensação de cada mundo: vento lateral, peso, névoa, partículas, relâmpagos, sombra dos anéis, calor do Sol
      let campo = false; for (const cp of Cosmos.campos) { cp.paraLocal(pos, rL); const rr = Math.hypot(rL.x, rL.z); if (rr > cp.r1 && rr < cp.r2 && Math.abs(rL.y) < cp.h) campo = true; }
      const sf = Sensacoes.atualizar({ dt, t: t * .001, P, pos, camPos: cam.position, radial, alt, rho, speed, vel, hiper, started: started && !Intro.ativa(), sunHeat, solPos: Espaco.solPos, superf, campo });
      if (!pousado) pos.addScaledVector(sf.empurra, dt * Adapta.ganho('vento', -.4)); ctlK = sf.ctl * Adapta.leme * (Fundo.em && !Fundo.tunel ? Mergulho.leme : 1);
      ventS.dt = dt; ventS.P = P; ventS.vel = vel; ventS.speed = speed; ventS.alt = alt; ventS.clima = Clima.nivel(); ventS.ativo = started && !hiper && !cena && !Fundo.em && !Intro.ativa(); Ventania.atualizar(ventS); if (!pousado && Ventania.estado.puxa.lengthSq() > .01) pos.addScaledVector(Ventania.estado.puxa, dt * Adapta.ganho('vento', -.4)); ventS.radial = radial; ventS.rho = rho; ventS.solo = pousado; Alturas.atualizar(ventS); Esteira.atualizar(dt, P, pos, speed, ventS.ativo && alt < 9000, outrosNoAr); if (!pousado && Alturas.estado.k > .02) pos.addScaledVector(Alturas.estado.puxa, dt * Adapta.ganho('vento', -.4)); Furacao.atualizar(dt, P, pos, alt, ventS.ativo); if (!pousado && Furacao.estado.k > .01) pos.addScaledVector(Furacao.estado.puxa, dt * Adapta.ganho('vento', -.4)); // poeira, lençóis de areia, rajadas e redemoinhos rente ao chão
    }
    Poeira.atualizar(dt, pos, started && livre && !hiper, Espaco.solPos); // poeira espacial: mostra que a nave anda mesmo em cruzeiro
    if (autoPilot && autoTravel) autoViagemT += dt;
    if (autoPilot && autoTravel && !hiper && autoTarget && autoViagemT > 2) {
      const pl = autoTarget.pl, dA = pos.distanceTo(autoTarget.pos);
      if (pl ? dA - pl.R < zonaDe(pl) * 1.1 : dA < (autoTarget.chegada || 2500) + 3500) {
        autoTravel = false; autoTravelT = 0; autoZonaT = 0; autoPegos = 0; autoPouco = false;
        if (pl) autoVisitas.set(pl, (autoVisitas.get(pl) || 0) + 1);
        autoTarget = proximoAlvo(pl);
        Boosts.mostrar('piloto automático · coletando anéis aqui (meta ' + ((pl && pl.sol) ? AUTO_META_SOL : AUTO_META) + ')');
      }
    }
    vel.copy(nose).multiplyScalar(speed);
    // fogo: mergulho rápido no ar denso; a chegada do espaço (reentrada.js) soma por cima
    // subindo quase não há fogo (um brilho que some com o ar); descendo ele cresce aos poucos com o mergulho. Trocava de força de uma vez quando o nariz cruzava o horizonte, e a chama piscava
    fogoS += ((hiper ? 0 : Utils.clamp(rho * 1.8 * Utils.clamp((speed - 190) / 170, 0, 1) * (.12 + 1.38 * Utils.suave(-.04, .3, -radial.dot(nose))) * (1 - .35 * Math.min(1, Clima.nivel().chuva)), 0, 1)) - fogoS) * Math.min(1, dt * 2.5); if (fogoS < .004) fogoS = 0; calor = fogoS; // a chuva esfria o casco
    if (calor > .45 && speed > 100) speed = Math.max(100, speed - calor * 30 * dt);
    calorAr = calor; reSt.dt = dt; reSt.P = P; reSt.alt = alt; reSt.speed = speed; reSt.desce = -radial.dot(nose); reSt.boost = boost; reSt.hiper = hiper; reSt.ativo = started && !Pouso.noChao && !Fundo.em && !Orbita.on; { const re = Reentrada.atualizar(reSt); calor = Math.max(calorAr, re); calorAr = Math.max(calorAr, re * .54); } // calorAr: o que treme e alerta; a entrada é mais bonita que perigosa
    elFogo.style.opacity = cfg.fp ? 0 : (Math.max(calor, sunHeat * .75) * (1 - .7 * protK)).toFixed(2); // em 1ª pessoa quem mostra o fogo é o vidro da cabine
    { // turbulência: ar denso e rápido, clima, rajadas, térmicas perto do chão, calor e vibração do motor; solavancos aleatórios
      const ar = Math.min(1, rho * 1.3) * Utils.clamp(speed / 260, .15, 1.3), cl = Clima.nivel();
      let tg = ar * ((STORM[P.nome] !== undefined ? STORM[P.nome] : (P.rho0 > 0 ? .3 : 0)) * .9 + .1) + (cl.chuva + cl.neve) * .35 * ar + Aneis.ventoF * .45 * ar + Ventania.estado.puxou * 1.3 + Furacao.estado.k * .75 + Alturas.estado.k * Alturas.estado.raj * .2; tg *= 1 - .8 * Furacao.estado.olho;
      if ((P === terra || P.mesh.userData && P.mesh.userData.rel) && alt < 160) tg += Utils.clamp(1 - alt / 160, 0, 1) * .22 * Math.min(1, speed / 60);
      tg = tg * Sensacoes.fx.turb * Adapta.ganho('vento', -.3) + Sensacoes.fx.turbAdd; tg += Math.max(calorAr - Reentrada.k * .3, 0) * .65 + sunHeat * .5 * Adapta.ganho('calor', -.5) + perigoK * .45 * (1 - .6 * protK) + (boost ? .08 : 0); if (hiper) tg = .1; if (Pouso.solo) tg = Math.min(.18, speed * .003);
      turb += (Utils.clamp(tg, 0, 1) - turb) * Math.min(1, 2.2 * dt);
      { // PAINEL DE ALERTAS: um nível só (0 normal · 1 atenção · 2 perigo) a partir de radiação, turbulência, calor e solo
        alRad = hiper ? 0 : perigoK * (1 - .6 * protK); alTurb = turb;
        const nv = (alRad > .5 || alTurb > .7 || calorAr > .6) ? 2 : (alRad > .12 || alTurb > .35 || calorAr > .25) ? 1 : 0;
        if (nv !== alNivel || (nv && alRad > alTurb && perigoNome !== alNome)) { alNivel = nv; alNome = perigoNome; }
        const dom = alRad >= alTurb && alRad >= calorAr ? ['RADIAÇÃO', alRad, perigoNome] : calorAr > alTurb ? ['CALOR', calorAr, ''] : ['TURBULÊNCIA', alTurb, ''];
        const txt = nv ? (nv === 2 ? '⚠ PERIGO · ' : '▲ ATENÇÃO · ') + dom[0] + ' ' + Math.round(dom[1] * 100) + '%' : '● SISTEMAS NORMAIS';
        // sobe de nível na hora; desce ou troca o número com calma (antes piscava entre dois estados várias vezes por segundo)
        const nvTela = alTxt ? +elAlerta._nv : -1, agA = performance.now();
        if (txt !== alTxt && (nv > nvTela || agA - alT > (nv < nvTela ? 900 : 400))) { alT = agA; alTxt = txt; elAlerta.textContent = txt; if (elAlerta._nv !== nv) { elAlerta._nv = nv; elAlerta.className = 'n' + nv; } }
      }
      bumpT -= dt;
      if (started && turb > .12 && bumpT <= 0) {
        const a = .25 + turb * .75 * Math.random(), sg = () => Math.random() < .5 ? -1 : 1;
        vX.set(1, 0, 0).applyQuaternion(fpQ); vY.set(0, 1, 0).applyQuaternion(fpQ); vZ.set(0, 0, 1).applyQuaternion(fpQ);
        fpW.addScaledVector(vX, sg() * a * .4).addScaledVector(vZ, sg() * a * .65).addScaledVector(vY, sg() * a * .15);
        bumpV = Math.max(bumpV, a); if (cfg.fp) Cabine.sacudir(a); AudioFX.pancada(cfg.fp ? a : a * .6);
        bumpT = (1.2 + Math.random() * 3.3) / (.3 + turb * 2.2);
      }
      rV.set(1, 0, 0).applyQuaternion(q);
      audSt.agua = !!Fundo.em && !Fundo.tunel; audSt.fp = cfg.fp; audSt.rho = rho; audSt.speed = speed; audSt.boost = boost; audSt.hiper = hiper; audSt.calor = calorAr; audSt.fogo = Reentrada.k; audSt.sunHeat = sunHeat; audSt.turb = turb; audSt.alNivel = alNivel; audSt.alRad = alRad;
      audSt.ctlYaw = ctlYaw; audSt.ctlPitch = ctlPitch; audSt.g = gCarga; audSt.chuva = cl.chuva; audSt.vento = Math.max(Aneis.ventoF, Alturas.estado.k * .7, Ventania.estado.som * .7, Furacao.estado.k, Barreira.estado.som) * (1 - .8 * Furacao.estado.olho); audSt.ventoLado = vtmp.dot(rV) > 0 ? Aneis.ventoF : -Aneis.ventoF;
      audSt.frio = Math.max(cl.neve, Sensacoes.fx.frio, Sensacoes.fx.gelo, (P.tipo === 'gelo' || P.nome === 'Urano' || P.nome === 'Netuno') && rho > .05 ? .7 : 0); audSt.chuva = Math.max(audSt.chuva, Sensacoes.fx.chuva);
      audSt.corpo = P; audSt.altR = alt / Math.max(1, P.R); audSt.timer = timer;
      audSt.solo = !pousado && alt < 140 && alt < P.R * 2.5 && speed * nose.dot(radial) < -10;
      AudioFX.atualizar(dt, audSt);
    }
    if (Debug.on) { const S = Debug.S; S.alt = alt; S.rho = rho; S.boost = boost; S.planeta = P.nome; S.calor = calor; S.turb = typeof turb === 'number' ? turb : 0; if (boost !== wasBoost) Debug.ev(boost ? 'boost ON' : 'boost off'); if (hiper !== !!Debug._h) { Debug._h = hiper; Debug.ev(hiper ? 'dobra ON' : 'dobra off'); } }
    wasBoost = boost;
    // anéis
    if (Aneis.sim !== cfg.sim) { Aneis.sim = cfg.sim; if (zonaOn && !Missoes.prende && Aneis.lista.length) Aneis.recuperar(pos, nose, vel, speed); } const aneis = Aneis.lista, cego = Missoes.fx.cego;
    Aneis.marcar(); Aneis.atualizar(t); if (Pouso.noChao) for (const o of aneis) o.m.visible = false; // no chão não há anéis: a cadeia nasce à frente quando ela sai
    // zona de anéis: só existem perto de um mundo. No espaço aberto e na hiperviagem eles somem (em sequência) e
    // voltam ao entrar na zona de outro mundo, então explorar não gera anéis em lugar nenhum.
    const Z = Utils.clamp(RJ(P.R) * .4, 1800, 6000);
    if (hiper || Pouso.noChao || Fundo.em || sc > .25) zonaOn = false; else if (Missoes.fx.zona) zonaOn = true; else if (!zonaOn && alt < Z && !(Missoes.trilho.ponto && nose.dot(radial) > 0)) zonaOn = true; /* subindo atrás de um anel de viagem: ele não dá lugar à fila do planeta */ else if (zonaOn && alt > Z * 1.25) zonaOn = false;
    Aneis.seca = !zonaOn && !Pouso.noChao; if (Pouso.noChao) atrasT = 0;
    else if (!zonaOn) { // saindo da zona: a fila não se desfaz na cara de quem vai pegar o anel. Cada um some depois que passou; só a dobra e o mergulho apagam tudo
      if (hiper || Fundo.em) { atrasT = 0; if (aneis.length) Aneis.apagarTudo(); }
      else if (!Missoes.prende) while (aneis.length) { if ((tmp2.copy(prev).sub(aneis[0].p).add(aneis[0].dp).dot(aneis[0].d) < 0) !== (tmp.copy(pos).sub(aneis[0].p).dot(aneis[0].d) < 0)) break; /* está cruzando agora: quem decide é a passagem, logo abaixo */ tmp.copy(aneis[0].p).sub(pos); const d = tmp.length(); if (d < 2600 && (tmp.dot(nose) > -.2 * d || tmp.dot(aneis[0].d) > 0)) break; Aneis.soltar(); }
    }
    else if (!aneis.length && !Aneis.apagando()) Aneis.recuperar(pos, nose, vel, speed);
    const presa = Missoes.prende && !autoPilot, r = aneis[0], erra = (txt, c) => zonaOn ? errou(txt, c, r) : Aneis.soltar(); // fora da zona, perder um anel não custa nada
    if (r && aneis[0] === r && (zonaOn || !Pouso.noChao)) {
      Manhas.visto(r);
      if (r.rest !== null && r.rest <= 0 && !(tmp.copy(r.p).sub(pos).dot(nose) > 0 && tmp.length() < 420)) erra('O ANEL SE APAGOU · -2s', 2); // quase chegando: ele espera
      else {
        // cruzou o plano do anel pelo SEU movimento (o mundo do anel pode estar andando)
        const dN = tmp.copy(pos).sub(r.p).dot(r.d), dP = tmp2.copy(prev).sub(r.p).add(r.dp).dot(r.d);
        if ((dP < 0) !== (dN < 0)) {
          const f = dP / (dP - dN), dist = tmp.copy(prev).sub(tmp2.copy(r.p).sub(r.dp)).lerp(tmp3.copy(pos).sub(r.p), f).length(), raio = RR * Aneis.raioFator(r, nose) * (Boosts.tem('ima') ? 1.8 : Missoes.fx.ima);
          if (Manhas.passa(dist, raio)) { if (Manhas.aberto(r) || autoPilot) aoAtravessar(r, dist / raio); else erra('ANEL FECHADO · -2s', 2); }
          else r.fora = true; // cruzou o plano do anel ao lado dele, numa curva: ele continua lá. Só conta como perdido quando fica para trás
        } else { // ficou para trás sem cruzar (curva larga, meia-volta): também conta como errado, sem precisar voltar
          tmp.copy(r.p).sub(pos); const dd = tmp.length();
          if (presa && !Aneis.temProximo(pos, nose)) atrasT = 0; // anéis da missão: esperam a nave voltar (longe demais, a missão se perde)
          else if (!presa && dd > 1800 && (zonaOn || dd > 2600)) erra('ANEL PERDIDO · anéis renovados', 0);
          else if (dd > (r.fora ? 60 : 380) && tmp.dot(nose) < (r.fora ? -.35 : -.1) * dd) { atrasT += dt; if (atrasT > (r.fora ? .3 : .8)) erra(r.fora ? 'PASSOU BATIDO · anéis renovados' : 'ANEL PERDIDO · anéis renovados', 0); } else atrasT = 0;
        }
      }
    }
    { const m = mzS; m.dt = pausadoMenu ? 0 : dt; m.t = t * .001; m.P = P; m.alt = alt; m.zona = zonaOn; m.hiper = hiper; m.livre = livre; m.boost = boost; m.livreMao = !autoPilot && !Pouso.noChao; m.speed = speed; m.parada = Pouso.parada; m.solo = Pouso.solo; m.noChao = Pouso.noChao; m.started = started && !Intro.ativa() && !Debug.testando; m.uni = !!Fenomenos.estado.uni; m.cena = !!cena; m.sol.copy(Espaco.solPos).sub(pos).normalize(); Missoes.quadro(m); Passagem.comecar(m, m.dt); Cenas.quadro(m, m.dt); m.superf = superf; m.mar = !!Fundo.em; m.ar = rho; m.fp = cfg.fp; Povo.quadro(m, m.dt); Visita.quadro(m, m.dt); if (!hiper) Bots.ouvir(); Passagem.terminar(); if (m.dt) focar(m.dt); if (Missoes.fx.giro && olharLivre && m.dt) girarVista(Missoes.fx.giro * dt, 0); }
    Boosts.atualizar(dt, count);
    Alienigenas.atualizar(dt, t, { pos, nose, alt, hiper, started });
    { const f = !!Fenomenos.estado.uni; if (f !== rkF) { rkF = f; Bots.ausentes(f); rankEl.style.visibility = f ? 'hidden' : ''; } } Bots.atualizar(dt, t, pos); if ((++rk & 15) === 0) { const peq = innerHeight < 480 || innerWidth < 640; rankEl.style.fontSize = peq ? '10px' : '12px'; rankEl.style.top = 'calc(env(safe-area-inset-top,0px) + ' + (peq ? 88 : 118) + 'px)'; const h = Bots.placar(count, peq ? 4 : 6); if (h !== rankH) { rankH = h; rankEl.innerHTML = h; } }
    bank += (Utils.clamp(dt > 0 ? yawAcc / dt * .22 : 0, -.7, .7) - bank) * Math.min(1, 5 * dt);
    if (dt > 0) { ctlYaw += (Utils.clamp(yawAcc / dt, -3, 3) - ctlYaw) * Math.min(1, 10 * dt); ctlPitch += (Utils.clamp(pitchAcc / dt, -3, 3) - ctlPitch) * Math.min(1, 10 * dt); gCarga += (1 + Utils.clamp(Math.abs(ctlPitch) * speed / 150, 0, 6) - gCarga) * Math.min(1, 4 * dt); }
    if (cena && dt > 0) cenaTrilho(); // a nave segue o trilho da cena antes de ser desenhada
    Pouso.quadro(dt, speed); { const e = Pouso.e; heroiSt.trem = e.trem; heroiSt.boia = e.boia; heroiSt.giro = e.giro; heroiSt.comp = e.comp; heroiSt.leme = Pouso.solo ? e.dir : 0; }
    const oculta = naveOculta() || boomT > 0; if (oculta) trilhaReset();
    altC = alt; if (hiper || Orbita.on) { alS.dt = dt; alS.hiper = true; Altura.quadro(alS); } // em dobra o voo comum não roda: a vista e a música saem daqui
    atualizarCamera(dt); docaCam(dt, t);
    const cargaAtual = hiper ? 1 : (boost && livreD ? Utils.clamp(boostSeg / Adapta.carga, 0, 1) : 0);
    // passagem de bastão entre as duas bolhas: nunca abrem juntas. A dobra só começa a formar depois que a proteção recolheu todas as peças,
    // e a proteção só reabre depois que a bolha de dobra se desfez por completo
    const cargaW = !hiper && boost && livreD && (!autoPilot || autoTravel) ? Math.max(.02, cargaAtual) : -1;
    prot.atualizar({ dt, t: t * .001, pos, q: Terreno.eu.quaternion, nose, carga: -1, hiper: protOn && !(window.Diretor && Diretor.semProt) && !Orbita.atracando && !oculta && !hiper && cargaW < 0 && Bolha.modo === 'parado', frac: .25, fp: cfg.fp, cam }); // campo de proteção (bolha própria)
    Bolha.atualizar({ dt, t: t * .001, pos, q: Terreno.eu.quaternion, nose, carga: prot.modo === 'parado' ? cargaW : -1, /* peças ficam fora enquanto segura (mesmo alinhando a curva): não abrem e fecham sem parar */ hiper, frac: hiper ? Utils.clamp(Math.log(Math.max(1, speed / 400)) / Math.log(Config.warpVel / 400), 0, 1) : 0, fp: cfg.fp, cam });
    if (Terreno.atualizar) Terreno.atualizar(t * .001, { boost, hiper, carga: cargaAtual, calor, frac: hiper ? Utils.clamp(speed / Config.warpVel, 0, 1) : Utils.clamp(speed / Config.velMaxEspaco, 0, 1) });
    if (!Intro.ativa()) { // a nave do jogo é a mesma da abertura (Heroi); o casco leve só fica de reserva
      Terreno.corpoLeve.visible = false;
      heroiSt.vac = vacNave; heroiSt.mar = Fundo.em && !Fundo.tunel ? 1 : 0; heroiSt.lava = heroiSt.mar && Fundo.lava(Fundo.em); heroiSt.g = gCarga; heroiSt.yaw = ctlYaw; heroiSt.pitch = ctlPitch; heroiSt.bank = bank; heroiSt.lento = !livre && speed < 40 && alt < 80;
      tmp3.copy(Espaco.solPos).sub(pos).normalize(); heroiSt.corP = P.refl; heroiSt.upP = radial; heroiSt.kP = P.sol || hiper ? 0 : .55 * Utils.clamp(1 - alt / (RJ(P.R) * .27), 0, 1) * Utils.clamp(radial.dot(tmp3) * 1.6 + .25, 0, 1);
      if (cena && cena.abriu) { const C = cena, G = C.fase === 0 ? C.portalP : C.saida; corPt.set(C.cores[C.fase === 2 ? 1 : 0]); heroiSt.corP = corPt; if (C.fase === 1) upPt.copy(C.dir2).negate(); else upPt.copy(pos).sub(G).normalize(); heroiSt.upP = upPt; heroiSt.kP = C.fase === 1 ? 2.4 : 2.6 * Utils.clamp(1 - pos.distanceTo(G) / 420, 0, 1); } // a luz do portal pinta a nave
      heroiSt.dentro = cfg.fp ? trocaT < TROCA * .25 : trocaT > TROCA * .75; Terreno.eu.visible = !cfg.fp || trocaT > TROCA * .15;
      Heroi.atualizar(cfg.fp && trocaT <= 0 ? poseCab : Terreno.eu, hiper ? .12 : Pouso.parada || Orbita.presa ? .03 : boost || Pouso.e.auto ? 1.3 : .3 + Utils.clamp(speed / 330, 0, .45), t * .001, Terreno.eu.quaternion, true, Math.max(calor, Sensacoes.fx.calorCasco), heroiSt); Reentrada.desenhar(dt, P, heroiSt.dentro);
      if (started && !cena) { const cl = Clima.nivel(); sujSt.P = P; sujSt.rho = rho; sujSt.alt = alt; sujSt.speed = Pouso.parada ? 0 : speed; sujSt.calor = calor; sujSt.chuva = Math.max(cl.chuva, Sensacoes.fx.chuva); if (Cena.ultra) { const m = Planetas.uMol, a = hiper || P.sol || alt > 6000 ? 0 : Utils.clamp((sujSt.chuva - .08) * 1.5, 0, 1); m.value += (a - m.value) * Math.min(1, dt / (a > m.value ? 7 : alt > 6000 ? 1 : 30)); } /* a chuva molha o chão; seca devagar */ sujSt.mar = !!Fundo.em; sujSt.hiper = hiper; { const v = Ventania.estado; sujSt.po = (v.po + (v.puxou > 0 && !Ventania.tor.molhado ? v.puxou * 9 : 0)) * Adapta.ganho('po', -.45); sujSt.poC = v.puxou > .1 ? Ventania.tor.c : v.cor; } Casco.sujar(dt, sujSt); if (Orbita.presa) Casco.consertar(dt, t * .001); else { const b = basS; b.solo = Pouso.solo; b.P = P; b.ar = rho; b.on = Pouso.parada && !Pouso.e.agua && (Missoes.naBase(P, radial) || P === terra && Planetas.pavimento(radial.x, radial.y, radial.z)); Casco.base(pausadoMenu ? 0 : dt, t * .001, b); } }
      trilha(dt, boost || Fenomenos.fx.esticar > .3, hiper, rho); // com a nave já na pose deste quadro (as asas dobram e batem)
      if (oculta) { Heroi.ocultar(); Terreno.eu.visible = false; trilhaReset(); fitaE.m.visible = fitaD.m.visible = false; } // depois de Heroi.atualizar, que sempre religa a nave
    }
    { const c = ctS; c.parada = Pouso.parada; c.calmo = started && !hiper && !cena && !boost && !autoPilot && !freio && !Fundo.em && !pausadoMenu && !Roda.aberta && !Intro.ativa() && !Debug.testando && (Pouso.parada || Orbita.on || livre && !protOn); c.livre = olharLivre; c.fp = cfg.fp; c.agua = Pouso.e.agua; c.P = P; c.dia = espDia; c.rho = rho; { const cl = Clima.nivel(); c.chuva = Math.max(cl.chuva, cl.neve, Sensacoes.fx.chuva); } c.alerta = alNivel > 0; c.pad = Controle.rx || Controle.ry;
      Contempla.atualizar(pausadoMenu ? 0 : dt, c); if (olharLivre && Contempla.deriva > 1e-4 && !Visita.vis) girarVista(Contempla.deriva * dt, 0); }
    { const m = miS, cl = Clima.nivel(); m.dt = pausadoMenu || !started || Intro.ativa() || cena ? 0 : dt; m.t = t * .001; m.P = P; m.cen = cenTerra(); m.terraOn = Espaco.luz.terra; m.speed = speed; m.alt = alt; m.hs = m.dt && alt < 3000 && !P.sol ? pos.distanceTo(P.mesh.position) - superf(P, radial) : alt; m.rho = rho; m.dia = espDia; m.chuva = Math.max(cl.chuva, P === terra ? 0 : Sensacoes.fx.chuva); m.neve = cl.neve > .1; m.boost = boost; m.hiper = hiper; m.solo = Pouso.solo; m.parada = Pouso.parada; m.agua = Pouso.e.agua; m.mar = !!Fundo.em; m.trem = Pouso.e.trem; m.freando = Pouso.e.frear; m.fp = cfg.fp; m.best = best; m.voando = !Pouso.noChao; Miudezas.atualizar(m); Ambiente.atualizar(m); Sons.atualizar(m); Colossos.atualizar(m); m.ctlYaw = ctlYaw; m.ctlPitch = ctlPitch; m.g = gCarga; Barreira.atualizar(m); m.auto = autoPilot || autoTravel; m.timer = timer; m.mexeu = !Contempla.hud; Gestos.atualizar(m); m.combo = combo; Nuances.atualizar(m); Matizes.atualizar(m); Temporal.atualizar(m); m.cena = !!cena || Fenomenos.atravessando; Observador.atualizar(m); Estranho.atualizar(m); m.calor = Math.max(calorAr, sunHeat); m.alerta = ondaP > 0 || alNivel > 1 && m.calor < .3; m.ventoF = Math.max(Aneis.ventoF, Furacao.estado.k, Ventania.estado.som * .9, rho > .05 && m.calor < .15 && !Fundo.em ? (turb - .22) * 2 : 0); /* tempestade dos gigantes: chega como turbulência */ m.po = Ventania.estado.po; m.real = pausadoMenu ? 0 : dt; m.tunel = Fundo.tunel; m.fase = cena ? cena.fase : Fenomenos.atravessando ? 1 : -1; m.corP = cena ? cena.cores[cena.fase === 2 ? 1 : 0] : Fenomenos.corTunel; Adapta.atualizar(m); }
    Detalhes.atualizar(dt, { pos, P, centro: P.mesh.position, superf, alt, solPos: Espaco.solPos, nose, ativo: started && !hiper && !Intro.ativa(), gravar: started && !hiper && !Intro.ativa(), mostrar: started && !hiper && alt < P.R * 1.5 && !Intro.ativa() });
    { const ctxR = hiper || vacNave ? 'espaco' : P === terra ? 'terra' : (P.sol || P.refl.r > P.refl.b * 1.1) ? 'quente' : 'frio'; // o que o metal reflete aqui
      { const cl = Clima.nivel(); Brilho.tom(dt, ctxR === 'terra' && alt > 14000 ? 'espaco' : ctxR, radial.dot(Planetas.uSol.value), Math.min(1, Math.max(cl.chuva, cl.neve))); }
      Reflexo.atualizar(ctxR, cfg.fp ? cam.position : pos, [Heroi.grupo], hiper || (Intro.ativa() && !Telas.preparando) || Vigia.alivio); } // na tela de carregamento o reflexo do lugar já fica pronto
    Feedback.seq(count % Config.aneisParaBoost, Config.aneisParaBoost, combo); rV.set(1, 0, 0).applyQuaternion(cam.quaternion); Feedback.vento(Aneis.ventoF, vtmp.dot(rV));
    cam.fov += ((hiper ? (cfg.fp ? Math.max(88, fovCab()) : speed < Config.cLuz ? 78 : 100) : cfg.fp ? fovCab() + Math.min(8, Math.max(0, speed - 24) * .05) : cena ? 56 : (Brilho.camera && Cena.ultra ? 60 : 70) + (Math.min(speed, 200) - 24) * .09 + Fenomenos.fx.esticar * 14) + (cena ? cena.fovAdd || 0 : cfg.fp ? 0 : Altura.fov + Contempla.fov + Gestos.fov + Matizes.fov + Barreira.estado.fov) - cam.fov) * Math.min(1, 3 * dt); cam.updateProjectionMatrix();
    // HUD
    const agoraH = performance.now(), hudQ = !Cena.coarse || agoraH - hudN > 220; if (hudQ) hudN = agoraH;
    if (hudQ) { if (hiper) { // abaixo da luz: fração de c; acima: múltiplos da luz
      const C = Config.cLuz, b = speed / C;
      if (b < .01) { setT($('sp'), kmS(speed)); setT($('un'), 'km/s · bolha'); }
      else if (b < 1) { setT($('sp'), b.toFixed(b > .9 ? 3 : 2).replace('.', ',') + 'c'); setT($('un'), 'luz · bolha'); } // dentro da bolha não há dilatação (sem γ)
      else { setT($('sp'), (b >= 10 ? Math.round(b) : b.toFixed(1).replace('.', ',')) + '×'); setT($('un'), 'luz · dobra'); }
    }
    else { setT($('sp'), Math.round(speed * 3.6 / 1.5)); setT($('un'), 'km/h'); }
    setT($('al'), Math.round(alt)); setT($('rel'), (Espaco.relogio.hora ? Espaco.relogio.hora + ' · ' : '') + Espaco.relogio.data); }
    const eT = $('tempo'); setT(eT, (Missoes.fx.relogio ? '⏱ ' + Math.max(0, timer).toFixed(0) + 's' : '') + (combo > 1 && !Missoes.campanha ? '  ×' + combo : '')); eT.style.color = timer < 8 ? '#ff6a5a' : '#fff';
    let dtx = hiper ? (boost ? Cena.cmd('dobra · solte o foguete para frear') : 'freando…') : (livreD ? (boost ? 'formando a bolha de dobra…' : Cena.cmd('segure o foguete 1 s: hipervelocidade · ' + Controle.diz('M', '⌖', 'LB') + ' abre o mapa')) : '');
    setT($('dest'), dtx || '');
    const al = Cosmos.fixoAtual() ? Cosmos.alvoAtual(pos, nose) : null, marcaM = al && (Missoes.viajando && al.pl && al.pl === Missoes.corpo || !!alvoMarcado());
    if (marcaM && !livre && !Pouso.noChao) { // na campanha, dentro do ar: anel dourado em volta do destino, nome em cima e distância embaixo; fora da tela, uma seta na borda
      const W = innerWidth, H = innerHeight, peq = H < 480 || W < 640; mira.style.display = 'none'; tmp2.copy(al.pos).sub(cam.position); const atras = tmp2.dot(tmpFw.set(0, 0, -1).applyQuaternion(cam.quaternion)) < 0; tmp.copy(al.pos).project(cam); let mx = tmp.x, my = tmp.y; if (atras) { mx = -mx; my = -my; }
      const vis = !atras && Math.abs(mx) < .9 && Math.abs(my) < .86; let ang = 0; if (!vis) { const k2 = 1 / Math.max(Math.abs(mx) / .9, Math.abs(my) / .86, 1e-4); mx *= k2; my *= k2; ang = Math.atan2(-my * H, mx * W); }
      let sx = (mx * .5 + .5) * W, sy = (-my * .5 + .5) * H; if (!vis) { sx = Utils.clamp(sx, 16, W - 16); sy = Utils.clamp(sy, peq ? H > W ? 236 : 128 : 176, H - (peq ? H > W ? 216 : 110 : 72)); }
      const esq = sx > W * .62, c = 'rmk alvo missao' + (vis ? '' : ' borda') + (esq ? ' esq' : ''); if (miraM.className !== c) miraM.className = c; setT(mmI, !vis ? '➤' : al.nome === 'Lua' ? '☾' : '●'); setT(mmB, al.nome); if (hudQ) setT(mmS, fmtKm(Math.max(0, pos.distanceTo(al.pos) - (al.pl ? al.pl.R : 0))));
      const tr = 'translate(' + Math.round(sx) + 'px,' + Math.round(sy) + 'px)' + (esq ? ' translateX(calc(-100% + 18px))' : ''); if (tr !== miraM._tr) miraM.style.transform = miraM._tr = tr; const ro = vis ? '' : 'rotate(' + ang.toFixed(2) + 'rad)'; if (ro !== mmI._ro) mmI.style.transform = mmI._ro = ro; if (miraM.style.display) miraM.style.display = '';
    } else if (miraM.style.display !== 'none') miraM.style.display = 'none';
    if (al && !marcaM) {
      tmp.copy(al.pos).project(cam); let mx = tmp.x, my = tmp.y; const atras = tmp.z > 1; if (atras) { mx = -mx; my = -my; }
      const vis = !atras && Math.abs(mx) < .92 && Math.abs(my) < .88;
      if (!vis) { const k2 = 1 / Math.max(Math.abs(mx) / .92, Math.abs(my) / .88, 1e-4); mx *= k2; my *= k2; }
      if (mira.style.display !== 'block') mira.style.display = 'block'; if (hudQ || !vis !== miraV) { miraV = !vis; miraE = !vis && mx > .24; const nm = al.nome + ' · ' + (pos.distanceTo(al.pos) / 1000).toFixed(1) + 'k'; setT(mira, vis ? '◎ ' + nm : miraE ? nm + ' ➤' : '➤ ' + nm); }
      const mX = Math.round((mx * .5 + .5) * innerWidth - 8), mY = Math.round((-my * .5 + .5) * innerHeight - 8); if (mX !== miraX || mY !== miraY) { miraX = mX; miraY = mY; mira.style.transform = 'translate(' + mX + 'px,' + mY + 'px)' + (miraE ? ' translateX(calc(-100% + 16px))' : ''); } // na direita o nome vai para dentro da tela
    } else if (mira.style.display !== 'none') mira.style.display = 'none';
    mapear(dt, P, alt);
    if (atualizarRadar(P, alt, livre, al)) mira.style.display = 'none'; // no espaço o radar já marca o alvo
    { const C = cena; cabSt.portal = !C || !C.fp || !C.abriu ? 0 : C.fase === 0 ? 1 - Utils.suave(60, 300, pos.distanceTo(C.portalP)) : C.fase === 1 ? 1 - .5 * Utils.suave(-.6, 0, C.t - C.T2) : .5 * (1 - Utils.suave(0, .5, C.t - C.T2)); if (C) cabSt.portalCor.set(C.cores[1]); }
    if (cfg.fp) { // cockpit: instrumentos, HUD e vidro reagem ao estado do voo
      const emDobra = hiper, carregando = !hiper && cargaAtual > 0, cl = Clima.nivel();
      cabSt.fp = true; cabSt.clean = cleanMode; cabSt.speed = speed; cabSt.vel = hiper ? speed < Config.cLuz * .01 ? kmS(speed) : (speed < Config.cLuz ? (speed / Config.cLuz).toFixed(2) : (speed / Config.cLuz).toFixed(speed >= Config.cLuz * 10 ? 0 : 1)) : Math.round(speed * 3.6 / 1.5);
      cabSt.hiper = hiper; cabSt.boost = boost; cabSt.carga = cargaAtual; cabSt.calor = calor; cabSt.sunHeat = sunHeat; cabSt.alt = alt; cabSt.vs = speed * nose.dot(radial);
      cabSt.perto = alt < P.R * 2.5; cabSt.pousado = pousado; cabSt.autoPilot = autoPilot; cabSt.autoTravel = autoTravel; cabSt.timer = timer;
      cabSt.chuva = Math.max(cl.chuva, Sensacoes.fx.chuva); cabSt.neve = Math.max(cl.neve, Sensacoes.fx.gelo); cabSt.raio = esp.clarão || 0; cabSt.dia = esp.dia; cabSt.noEspaco = esp.espacial > .5;
      cabSt.fov = cam.fov; cabSt.man = Cena.coarse || man.toque ? man : null; cabSt.cabQ = cabQ; cabSt.cabecaQ = cabecaQ; cabSt.pontos = count; cabSt.seq = count % Config.aneisParaBoost; cabSt.seqN = Config.aneisParaBoost; cabSt.mundoCor = P.atmoCor || null; cabSt.mundoQ = P.mesh.quaternion; cabSt.camPos = cam.position; cabSt.q = q; cabSt.pos = pos; cabSt.nose = nose; cabSt.radial = radial;
      cabSt.turb = turb; cabSt.alNivel = alNivel; cabSt.alRad = alRad; cabSt.alTurb = alTurb; cabSt.lagYaw = lagYaw; cabSt.lagPitch = lagPitch; cabSt.radio = AudioFX.radioInfo(); cabSt.semSinal = Mapa.semSinal; cabSt.mapaPct = Mapa.pct;
      cabSt.corpos = corposSol; cabSt.ctlYaw = ctlYaw; cabSt.ctlPitch = ctlPitch; cabSt.bank = bank; cabSt.g = simOn() ? Simula.e.g : gCarga;
      cabSt.local = hiper || alt < P.R * 2.5 ? P.nome || 'Espaço' : 'Espaço';
      cabSt.modo = emDobra ? 'DOBRA' : carregando ? 'CARGA DOBRA' : boost ? 'PROPULSOR' : pousado ? 'SOLO' : 'VOO';
      cabSt.cor = emDobra ? '#ffb040' : carregando ? '#ffd740' : '#44ddff';
      cabSt.alvoCinza = !!al && !Mapa.conhecido(al.nome); cabSt.alvoNome = al && !Mapa.semSinal ? al.nome : ''; cabSt.alvoDist = al ? pos.distanceTo(al.pos) / 1000 : -1; cabSt.alvoPos = al ? al.pos : null;
      cabSt.noChao = Pouso.noChao; cabSt.parada = Pouso.parada; cabSt.P = P; cabSt.superf = superf; cabSt.aneis = hiper || Pouso.noChao || cego ? cabNenhum : aneis; cabSt.anelCSS = Aneis.CSS; cabSt.anelNome = aneis[0] ? Aneis.NOMES[aneis[0].tier] : '';
      if (aneis[0] && !hiper && !Pouso.noChao && !cego) { cabSt.anelOk = true; cabSt.anelDist = pos.distanceTo(aneis[0].p); cabSt.anelCor = Aneis.ALVO; } else cabSt.anelOk = false;
      cabSt.barra = emDobra ? Utils.clamp(speed / Config.warpVel, 0, 1) : carregando ? cargaAtual : Utils.clamp(speed / Config.velMaxEspaco, 0, 1);
      cabSt.rotulo = emDobra ? 'VELOCIDADE DA DOBRA' : carregando ? 'CARGA DA DOBRA' : 'VELOCIDADE';
      Cabine.atualizar(dt, t * .001, cabSt);
    }
    setT($('sys'), Cosmos.contagem() ? ' · ' + Cosmos.contagem() + ' sistemas' : '');
    const fop = parseFloat(elFlash.style.opacity || 0); if (fop > 0) elFlash.style.opacity = Math.max(0, fop - dt * 1.1);
    const rh = aneis[0] && !hiper && !Pouso.noChao ? aneis[0] : null;
    elZone.style.color = rh ? Aneis.CSS[rh.ci] : ''; elZone.style.opacity = rh ? 1 : '';
    if (!HudGL.on) arEl.style.color = rh ? Aneis.ALVO : '';
    let mt = ''; if (rh) { if (rh.pisca) mt = rh.aberto ? '✔ ABERTO' : '✖ FECHADO'; if (rh.rest !== null) mt += (mt ? ' · ' : '') + '⏳ ' + Math.max(0, rh.rest).toFixed(0) + 's'; if (Aneis.ventoF > .35) mt += (mt ? ' · ' : '') + '💨 vento'; }
    setT($('mec'), mt); $('mec').style.color = rh ? Aneis.CSS[rh.ci] : '';
    setT(elZone, Mapa.semSinal ? 'SEM SINAL' + (Mapa.pct < 0 ? '' : ' · dados ' + Mapa.pct + '%') : (rh ? Aneis.NOMES[rh.tier] + ' · ' : '') + (hiper ? 'hipervelocidade' : sunHeat > .05 ? 'CALOR SOLAR · Sol' : calor > .45 ? 'REENTRADA · ' + P.nome : pousado ? P.nome + ' · solo'
      : rho > .02 ? P.nome + ' · atmosfera' : alt < P.R * 2.5 ? 'gravidade ' + P.nome : 'espaço'));
    if (HudGL.on && !(aneis[0] && !cego && !cfg.fp && !Pouso.noChao && !Missoes.fx.setaAnel)) HudGL.seta(false); else if (!HudGL.on) arEl.style.display = aneis[0] && !cego && !cfg.fp && !Pouso.noChao && !Missoes.fx.setaAnel ? '' : 'none'; // sem anéis (espaço aberto), sem seta; em 1ª pessoa quem indica é o HUD da cabine
    if (aneis[0] && !Pouso.noChao && !cego && !(Missoes.fx.setaAnel && !cfg.fp)) {
      if (!cfg.fp) {
      const v = aneis[0].p.clone().project(cam);
      let sx = v.x, sy = v.y; const atras = v.z > 1;
      if (atras) { sx = -sx; sy = -sy * .2; if (Math.abs(sx) < .25) sx = sx < 0 ? -.25 : .25; } // atrás da nave: a seta mostra para que lado virar
      const visivel = !atras && Math.abs(sx) < .9 && Math.abs(sy) < .85;
      if (!visivel) { const s = 1 / Math.max(Math.abs(sx) / .9, Math.abs(sy) / .85, 1e-4); sx *= s; sy *= s; }
      const angS = visivel ? 0 : Math.atan2(sx * innerWidth, sy * innerHeight) - Math.PI / 2; // a seta aponta para a direita quando o ângulo é 0
      if (HudGL.on) HudGL.seta(true, (sx * .5 + .5) * innerWidth, (-sy * .5 + .5) * innerHeight, visivel, angS, rh ? Aneis.ALVO : '#fff'); else {
      const m = visivel ? 'o' : 'a'; if (m !== arMode) { arMode = m; arEl.textContent = visivel ? '○' : '›'; }
      arEl.style.transform = 'translate(' + ((sx * .5 + .5) * innerWidth) + 'px,' + ((-sy * .5 + .5) * innerHeight) + 'px) rotate(' + (visivel ? 0 : angS) + 'rad)'; }
      }
    }
  }
  const cabSt = { portal: 0, portalCor: new THREE.Color() }, cabNenhum = [], tmpP = V(), corposSol = corpos.filter(c => !c.sol);
  Feedback.aoTremer(a => Cabine.tremer(a));
  const vSol = V(), vFr = V(); let luzAmb = .36, luzBase = 1.15;
  const SOL_VELHO = new THREE.Color(1, .36, .14);
  const luzFd = V(), luzFq = new THREE.Quaternion(), luzFr = new THREE.Quaternion(); // luz de antes do portal (fendaCruza a leva para o outro lado)
  function solNaTela() { // ultra: onde está na tela o astro que ilumina este lugar (raios de luz e clarão); 0 quando está atrás ou fora
    const A = Astros.escolher(cam.position); Astros.acender();
    if (A !== Astros.lista[0]) Cena.solReal.position.copy(A.pos).sub(cam.position).normalize().multiplyScalar(10000).add(cam.position); // em outro sistema a luz na nave vem da estrela de lá (o Sol já é posto por space.js)
    { const k = Armas.fatorLuz(A) * Fundo.luz * (estPint && Estudio.on ? .55 : 1); Cena.solReal.intensity = luzBase * k; Cena.amb.intensity = luzAmb * Utils.clamp(k, .22, 1.8); }
    if (Fenda.chegou < 1) { const f = Utils.suave(0, 1, Fenda.chegou), d = vSol.copy(Cena.solReal.position).sub(Cena.solReal.target.position).normalize(); if (f < .001) luzFq.setFromUnitVectors(d, luzFd); Cena.solReal.position.copy(d.applyQuaternion(luzFr.identity().slerp(luzFq, 1 - f))).multiplyScalar(10000).add(Cena.solReal.target.position); } // saiu de um portal: a luz na nave gira aos poucos da estrela de lá para a daqui
    else luzFd.copy(Cena.solReal.position).sub(Cena.solReal.target.position).normalize();
    Cena.solReal.color.copy(A.cor); if (Missoes.fx.velho && A === Astros.lista[0]) Cena.solReal.color.lerp(SOL_VELHO, Missoes.fx.velho * .5); // na campanha o Sol envelhece
    if (estPint && Estudio.on) { // na doca quem ilumina a nave são os refletores: acendem ao abrir a pintura
      luzDoca = Math.min(1, luzDoca + .02); const k = Utils.suave(0, 1, luzDoca); Absocorp.luzes(k); tmp.set(.35, 1, -.25).applyQuaternion(q); Cena.solReal.position.copy(cam.position).sub(pos).normalize().multiplyScalar(.75).add(tmp).multiplyScalar(10000).add(pos); Cena.solReal.target.position.copy(pos); Cena.solReal.color.setRGB(1, .95, .88); Cena.solReal.intensity = luzBase * (.3 + .5 * k); Cena.amb.intensity = luzAmb * (1 + .8 * k); }
    if (!Cena.ultra) return; vSol.copy(A.pos).sub(cam.position); const f = vSol.normalize().dot(vFr.set(0, 0, -1).applyQuaternion(cam.quaternion));
    if (f < .2) { Brilho.sol(0, 0, 0); return; } // na dobra também: o Sol não apaga porque a nave corre
    let vis = 1; // um mundo na frente apaga o clarão (bem na borda, aos poucos)
    for (const c of corpos) if (!c.sol && c.ativo !== false) { vFr.copy(c.mesh.position).sub(cam.position); const d = vFr.length(); if (d < c.R * 200 && d < A.d) vis = Math.min(vis, Utils.clamp((Math.acos(Utils.clamp(vFr.dot(vSol) / d, -1, 1)) - Math.asin(Math.min(1, c.R / d))) / .012 + .5, 0, 1)); }
    if (Fenda.ativa) vis *= Fenda.tapa(cam.position, vSol); // atrás da esfera do portal está outro mundo: o Sol daqui não aparece através dela
    Relat.aberrar(vSol.copy(A.pos), cam.position).project(cam); const m = Math.max(Math.abs(vSol.x), Math.abs(vSol.y)), k = vis * Utils.clamp((1.35 - m) / .35, 0, 1) * Math.min(1, A.pot * 3);
    const escuro = A.veu < .5, lp = Utils.clamp((A.d / A.raio - 4) / 8, escuro ? 0 : .12, 1); // de muito perto a câmera fecha e deixa ver a superfície; o centro do buraco negro nunca brilha
    if (cena && cena.fase === 1) { Brilho.sol(.5, .5, 0, 0, 1, A.cor); return; } // no túnel não se vê o Sol
    if (cena && cena.fp && cena.fase === 2) vis *= Utils.suave(0, .6, cena.t - cena.T2); // e ao sair o clarão dele acende aos poucos
    Brilho.sol(vSol.x * .5 + .5, vSol.y * .5 + .5, k * (escuro ? .5 * lp : 1), A.pot * A.veu * lp, Math.max(1, Math.min(9000, A.d * .6)), A.cor);
  }
  const vRa = V(), qRa = new THREE.Quaternion();
  let tVoo = 0, ultimoT = 0, olhaLado = false, pulaMenu = 0;
  // PC no ultra: a 60 Hz o quadro nunca fica abaixo de 16,7 ms, então 'folga' é estar na taxa da tela; se subir custar FPS, volta e espera cada vez mais
  const PC_ULTRA = Cena.ultra && !Cena.coarse, FOLGA = PC_ULTRA ? 17.4 : 14.5, PASSO_RES = PC_ULTRA ? .25 : .1; let subiu = null, esperaSubir = 30000;
  let nq = 0, emaR = 16, antesQ = null, semEfeito = 30000, travaRes = Cena.coarse && Cena.nivel === lsGet('elyResInutil') ? Infinity : 0; // celular em que baixar a resolução já se mostrou inútil: nem tenta (cada troca trava ~0,5 s)
  // AQUECIMENTO: desenha uma vez tudo o que existe (até o que está escondido) num cantinho da tela durante o título. A placa
  // só termina de preparar cada material no primeiro desenho: sem isto, a conta vinha toda ao entrar no jogo (~350 ms no celular).
  // Em fatias: cada quadro do menu prepara alguns materiais, e os botões respondem no meio. Devolve true quando não falta nenhum
  const jaQ = new Set(); function aquecer(max) {
    const m = [], ja = jaQ; let novos = 0; // um objeto por tipo de material basta (e não carrega na memória as texturas dos mundos distantes)
    scene.traverse(o => { if (o.isLight || o.isCamera) return; m.push([o, o.visible, o.frustumCulled, o.layers.mask]); }); /* a câmera mora na cena: sem camadas ela não via nada, e nada era preparado */
    try {
      for (const [o] of m) { let novo = false; for (const mt of [].concat(o.material || [])) { const pg = ren.properties.get(mt).currentProgram; if (pg && !ja.has(pg) && novos < max) { ja.add(pg); novo = true; novos++; } } o.visible = true; o.frustumCulled = false; if (!novo) o.layers.mask = 0; }
      ren.setScissorTest(true); ren.setScissor(0, 0, 4, 4); ren.render(scene, cam);
    } catch (e) { Debug.er && Debug.er('aquecer: ' + e.message); }
    ren.setScissorTest(false); for (const [o, v, f, l] of m) { o.visible = v; o.frustumCulled = f; o.layers.mask = l; } return novos < max;
  }
  // PREPARO DOS SHADERS: o jogo pede todos de uma vez e a placa os compila em segundo plano. Desenhar antes de ficarem prontos trava a página até o último
  // (medido num PC de escritório: 33 s com o menu congelado). Enquanto faltam, o quadro é pulado e o menu, que é HTML sobre uma foto, segue respondendo.
  let prepFila = null, prepNovo = false, prepT = 0, prepFim = false, prepFalta = 1; const PARALELO = ren.extensions.has('KHR_parallel_shader_compile');
  // de novo só o que nasceu depois ou depende das luzes: refazer tudo compilava o shader do chão (o maior do jogo) duas vezes, à toa
  const repreparar = () => { prepFila = []; prepT = performance.now(); prepFim = false; prepNovo = true; scene.traverse(o => { if (o.material && [].concat(o.material).some(m => m.lights || !ren.properties.get(m).currentProgram)) prepFila.push(o); }); };
  function preparando() {
    if (prepFim) return false; const t = performance.now(); if (!prepFila) { prepFila = scene.children.slice(); prepT = t; prepNovo = false; }
    while (prepFila.length) { const o = prepFila.pop(); try { ren.compile({ traverse: f => prepNovo ? f(o) : o.traverse(f), traverseVisible() {} }, cam, scene); } catch (_) {} /* as luzes vêm da cena: passar o objeto contava as dele em dobro, e saía um shader que ninguém usa */ if (performance.now() - t > 12) { prepFalta = 1; return true; } }
    prepFalta = 0; if (PARALELO && t - prepT < 120000) { for (const p of ren.info.programs) if (!p.isReady()) { prepFalta++; if (prepFalta > 3) break; } if (prepFalta) return true; }
    if (!aquecer(6)) return true; // prontos: o primeiro uso de cada um também vai em fatias, antes de pintar a cena inteira
    prepFim = true; return false;
  }
  let quente = false, tLim = 0; function frame(t) {
    requestAnimationFrame(frame);
    if (Cena.op.fps) { const iv = 1000 / Cena.op.fps; if (t < tLim - 2) return; tLim = t > tLim + iv ? t + iv : tLim + iv; } // limite de FPS (gráficos avançados)
    if (Menu.aberto && nq > 60 && quente && ++pulaMenu % 15) { if (Pbr.falta()) Pbr.passo(.016); return; } // menu parado na frente: depois de aquecer, quase não desenha (poupa bateria)
    if (Vigia.aberto) { ultimoT = t; return; } // aviso na tela: para de desenhar, para os botões responderem na hora
    const dr = Math.min(1, (t - ultimoT) / 1000 || 0); // tempo real (o dt abaixo é limitado)
    if (preparando()) { ultimoT = t; if (Pbr.falta()) Pbr.passo(.016); return; }
    if (++nq === 4 || nq === 40) { repreparar(); if (preparando()) { ultimoT = t; return; } } // o que nasceu nos primeiros quadros
    if (nq > 40 && !quente) quente = started ? (aquecer(1e9), true) : aquecer(8); // pré-compila todos os shaders (chamas, plasma, anéis, bots) enquanto a tela de título está aberta
    Debug.ini(t);
    const dt = Math.min(.05, (t - ultimoT) / 1000 || 0); ultimoT = t;
    if (!pausadoMenu) { if (Fenda.ativa) fendaCruza(); update(started ? dt : 0, t); }
    Debug.m1(); // pausado: tudo congela (a cena continua desenhada atrás do menu)
    if (cena && !pausadoMenu) cenaCamera(dt);
    Missoes.olhar(cam, dt, radial);
    if (Estudio.on) { if (Controle.ativo) { Estudio.girar(Controle.rx * dt * 2, Controle.ry * dt * 1.5); Estudio.andar(Controle.x, Controle.y); } if (estPint) docaViva(dr, t); Estudio.camera(cam, pos, nose, upEst(), chaoEst, dr); if (estPint) Absocorp.abrirVista(cam.position); }
    { const s = started && !cena && !hiper && !pausadoMenu && !Intro.ativa() && (!Orbita.atracando || Orbita.presa) && Absocorp.sede.mesh.position.distanceToSquared(pos) < 2.6e6; if (s !== sedeOn) { sedeOn = s; chipSede.classList.toggle('on', s); } if (s) rotSede(); }
    if (Cena.coarse && (btPortalT -= dt) < 0) { btPortalT = .3; elPortal.classList.toggle('on', started && !cena && !freio && (hiper || !!Fenomenos.estado.uni || !!alvoPortal())); elArmas.classList.toggle('on', armasOk() && started && !cena && !freio && !hiper && !Pouso.noChao && !Fundo.em && !!Armas.mirar(pos, dirMira())); } // celular: o botão do portal acende com um mundo na mira // câmera de cinema por cima da câmera do jogo
    Portal.atualizar(pausadoMenu ? 0 : dt, t * .001);
    Pista.atualizar(t * .001, cam.position, cenTerra(), Planetas.uSol.value); Intro.camera(dt, t, { pos, q, nose, speed, st: heroiSt }); // título e vinheta de decolagem assumem a câmera até o jogo começar
    emaR += (dr * 1000 - emaR) * .05;
    ema += (dt * 1000 - ema) * .05; // resolução adaptativa: segura o FPS em aparelhos fracos
    if (started && !pausadoMenu && Cena.modo === 'auto' && !Intro.ativa() && !autoFeito) { // AUTO: corrige o nível pelo FPS real
      const N = Cena.NIVEIS, i = N.indexOf(Cena.nivel);
      autoLento = ema > 26 && (pr <= .76 || Cena.resFixa || t < travaRes) ? autoLento + dr : Math.max(0, autoLento - dr * .5); // pesado mesmo com a resolução já baixa
      autoFolga = ema < 13 && (Cena.resFixa || pr >= Cena.prMax - .01) ? autoFolga + dt : 0;                  // sobrando muito, na resolução máxima
      if (autoLento > 16 && !Vigia.manteve && i > N.indexOf('desempenho')) /* a vigia pergunta antes */ {
        const novo = N[i - 1]; lsSet('elyAutoNivel', novo); autoFeito = true;
        Cena.prMax = novo === 'desempenho' ? Math.min(window.devicePixelRatio || 1, 1) : Math.min(window.devicePixelRatio || 1, 1.5); // já alivia agora
        Boosts.mostrar('gráfico automático → ' + NOME_G[novo] + ' (FPS baixo) · completo ao recomeçar');
      } else if (autoFolga > 40 && i < N.indexOf(Cena.capaz)) {
        const novo = N[i + 1]; lsSet('elyAutoNivel', novo); autoFeito = true;
        Boosts.mostrar('gráfico automático → ' + NOME_G[novo] + ' no próximo início (sobra FPS)');
      }
    }
    if (started && !pausadoMenu && !Debug.testando && !Cena.resFixa && Cena.modo !== 'opcional' && t - tAdj > 1500) {
      tAdj = t; let np = pr;
      // baixou a resolução e o FPS não melhorou? Então o peso não está no desenho 3D: devolve a nitidez e para de baixar por um tempo
      if (antesQ && t - antesQ.t > 2800) { const a = antesQ; antesQ = null;
        if (ema > 24 && emaR > a.ms * .88) { semEfeito = Math.min(semEfeito * 2, 240000); travaRes = t + semEfeito; teto = 9; np = a.pr; if (Cena.coarse) { travaRes = Infinity; lsSet('elyResInutil', Cena.nivel); } Debug.ev('baixar a resolução não ajudou (' + a.ms.toFixed(0) + ' → ' + emaR.toFixed(0) + ' ms): nitidez de volta'); } }
      if (subiu && t - subiu.t > 3000) { const a = subiu; subiu = null; if (pr > a.pr && ema > a.ms * 1.1 && ema > 14.5) { np = a.pr; esperaSubir *= 2; tUp = t + esperaSubir; Debug.ev('subir a resolução custou FPS: volta'); } }
      // desce rápido se pesar; só sobe depois de muito tempo folgado (cada troca recria o buffer e dá um tranco: subir e
      // descer sem parar travava o celular a cada ~10 s)
      if (np !== pr || (ema > 24 && (t < travaRes || antesQ))) { /* acabou de devolver a nitidez, ou ainda medindo o efeito da última troca */ }
      else if (ema > 24) { np = Math.min(pr, Math.max(Cena.coarse ? .7 : .5, pr - .2)); if (np < pr) antesQ = { pr, ms: emaR, t }; tUp = t + 20000; if (t - tSubiu < 45000) teto = Math.min(teto, np); } else if (!Vigia.alivio && ema < FOLGA && pr < Math.min(Cena.prMax, teto) && t > tUp) { np = Math.min(Cena.prMax, teto, pr + PASSO_RES); if (PC_ULTRA) subiu = { pr, ms: ema, t }; tUp = t + 6000; tSubiu = t; } // se subir e voltar a pesar logo (ex.: boost liga/desliga), trava o teto: nada de sobe-e-desce
      if (Math.abs(np - pr) > 1e-3) { Debug.ev('resolução ' + pr.toFixed(2) + ' → ' + np.toFixed(2) + ' (ema ' + ema.toFixed(1) + 'ms)'); pr = np; ren.setPixelRatio(pr); /* já refaz o buffer: chamar setSize junto recriava tudo duas vezes */ Espaco.nuvensQ(pr < .8 ? .5 : 1); }
    }
    Faiscas.atualizar(dt);
    let mV = null; for (const c of corpos) if (c !== terra && c.ativo !== false && !c.morre && c.mesh.userData && c.mesh.userData.rel && cam.position.distanceTo(c.mesh.position) - c.R < 3000) mV = c; // outro mundo por perto: as plantas são dele
    { const cT = cenTerra(); if (Ancora.mundo.em(tmpP.copy(cam.position).sub(mV ? mV.mesh.position : cT))) { const d = Ancora.mundo.d; Grama.mover(d); Vida.mover(d); } Orografia.mapa(pausadoMenu ? 0 : dt, tmpP.copy(cam.position).sub(cT), Vento.u.uVD.value, !mV && !hiper && !Cena.cru && tmpP.length() - terra.R < 9000 && !terra.morre, Ancora.mundo.A, Alturas.estado.exp); Vento.atualizar(pausadoMenu ? 0 : dt, Clima.nivel().chuva, tmpP.copy(pos).sub(cT), .35 + Math.min(1, speed / 120) * .8); Ondas.atualizar(pausadoMenu ? 0 : dt, Vento.u.uVF.value); const lu = corpos.find(c => c.nome === 'Lua'), uL = Planetas.uLua.value; if (!lu || lu.morre) uL.set(0, 0, 0); else { uL.copy(lu.mesh.position).sub(cam.position).normalize(); uL.multiplyScalar(Math.max(0, (1 - uL.dot(Planetas.uSol.value)) / 2)); } } // o mesmo vento move grama, árvores, nuvens e poeira
    Ares.atualizar(pausadoMenu ? 0 : dt, cam.position, cenTerra(), terra.R, pos, Planetas.uSol.value);
    { const cT = cenTerra(); Grama.atualizar(cam.position, mV ? mV.mesh.position : cT, mV ? mV.R : terra.R, mV); Vida.atualizar(pausadoMenu ? 0 : dt, cam.position, cT, terra.R, pos, Planetas.uSol.value); }
    Reflexo.uRico.uUpR.value.copy(radial); Mar.atualizar(pausadoMenu ? 0 : dt, t * .001, cam.position, cenTerra(), Planetas.uSol.value);
    if (!pausadoMenu) Mergulho.balanco(cam, t * .001, cfg.fp);
    { const m = merS; m.dt = pausadoMenu ? 0 : dt; m.c = Pprev; m.fora = !started || hiper || !!cena || Intro.ativa(); m.chao = Pouso.noChao; m.speed = speed; Mergulho.atualizar(m, cam); }
    Fundo.atualizar(pausadoMenu ? 0 : dt, t * .001, cam, pos, Astros.atual.pos, corpos); if (Fundo.sub) Clima.esconder();
    Paisagem.atualizar(cam.position, mV ? mV.mesh.position : cenTerra(), mV ? mV.R : terra.R, mV); Longe.atualizar(cam.position, cenTerra(), !mV); // árvores e rochas perto da câmera; matas e prédios até o horizonte
    if (!pausadoMenu) Armas.passo(dt, cam, pos, q, started && !hiper && !cena);
    Cosmos.ceuNaCamara(cam.position); Espaco.ceuNaCamara(cam.position); // estrelas centradas onde a câmera está AGORA (em dobra ela anda ~200 mil u por quadro)
    Brilho.forca = .5 * (1 - .6 * espDia); if (!started || pausadoMenu || Intro.ativa()) tVoo = t; const medindo = t - tVoo > 4000; /* só mede em voo: o menu desenha a 4 FPS de propósito, e isso desligava as nuvens e os reflexos antes de a partida começar */ if (medindo && !hiper && !(boostSeg > 0 && boostSeg < 4)) Brilho.quadro(dt, ema); /* carregando e em dobra nada troca de qualidade na frente do jogador */ // ultra: halo das luzes (mais fraco de dia: o céu claro já é brilhante)
    cam.updateMatrixWorld(); Relat.camara(cam); const bocaF = Fenda.ativa ? Fenda.lugar(pausadoMenu ? 0 : dt, cam) : null; Planetas.cuidar(cam); Planetas.recortar(Espaco.terra, cam);
    for (const o of scene.children) o.matrixWorldAutoUpdate = o.visible; // escondido não recalcula posição
    Heroi.sombraPropria();
    if (bocaF) Fenda.quadro(bocaF, cam, t * .001);
    { let m = null, am = 1e9; for (const c0 of corpos) { const c = c0 === terra ? terraM : c0; if (c.sol || c.ativo === false || c.morre || (c === terraM && terra.morre) || !c.mesh.matrixWorld) continue; const a = cam.position.distanceTo(c.mesh.position) - c.R; if (a < am) { am = a; m = c; } } { const comAr = m && (m.nome === 'Terra' || m.rho0 > .05); if (Nuvens.onde) Nuvens.onde(comAr && am < m.R * 14 ? m : null); NuvLeve.atualizar(pausadoMenu ? 0 : dt, comAr && !hiper && !cena ? m : null, pos, cam); Raios.mundo(comAr && !hiper && am < 9000 ? m : null, d => m.nome === 'Terra' ? Planetas.alturaMalha(...vRa.copy(d).applyQuaternion(qRa.copy(m.mesh.quaternion).invert()).toArray()) : superf(m, d) - m.R); } if (Pbr.GLSL) { Pbr.passo(dt); Pedras.atualizar(cam.position, m && am < 500 ? m : null); } const perto = m && am < m.R; Sombra.onde(perto && !hiper && Relat.beta() < .01 ? m.mesh : null, perto ? m.R : 0); if (Traco.pode) Traco.onde(perto ? m.mesh : null, perto ? m.R : 0, perto && m.nome === 'Terra' ? Utils.clamp(1.4 - am / Config.atmoFim, 0, 1) : perto ? .5 : 0, hiper || Relat.beta() > .01); }
    { const m = mnV; m.P = Pprev || vazio; m.alt = alt; m.speed = speed; m.hiper = hiper; m.boost = boostSeg > 0; m.t = t; m.uni = !!Fenomenos.estado.uni; m.cego = Missoes.fx.cego || !!Fundo.em; m.mostra = started && !Intro.ativa() && !pausadoMenu && !cena && !cfg.fp && !Estudio.on && !cleanMode; Minimapa.quadro(m); }
    Missoes.sinal(cam); Simula.marcas(cam, pos, nose, started && !pausadoMenu && !cena && !cleanMode && !Estudio.on && !Roda.aberta && !Carta.aberta); solNaTela(); Debug.m2(); if (window.Diretor) Diretor.jogo = { pos, q, corpos, vel(v) { speed = v; }, pessoa(n) { if (cfg.fp !== (n === 1)) mudarFp(); }, cabeca(y, p) { cabY = y; cabP = p; cabParada = 0; }, calma() { turb = bumpV = 0; }, portal(n) { return fendaPara(corpos.find(c => c.nome === n), true); } }; /* gravação de cenas: docs/GRAVAR.md */ if (!Menu.aberto || nq === 1 || nq === 41) Brilho.render(scene, cam); /* a foto do menu cobre a tela: o 3D por trás só é desenhado duas vezes, para a placa ficar pronta */
    if (fotoPedida) { fotoPedida = false; tirarFoto(); }
    if (!Estudio.on) HudGL.desenhar(t); // celular: seta e efeitos de tela
    if (cfg.fp && !Intro.ativa() && trocaT < TROCA * .12 && !Missoes.olhando) Cabine.desenhar();
    { const o = cfg.fp && (Math.abs(cabYs) > .55 || cabPs < -.5 || cabPs > .6); if (o !== olhaLado) { olhaLado = o; document.body.classList.toggle('olha', o); } } // cabeça virada: o relógio, que fica no HUD da frente, volta para o alto da tela
    Vigia.quadro(performance.now(), medindo && !Debug.testando);
    Debug.fim();
  }
  Debug.estado = () => {
    const cl = Clima.nivel(), r1 = n => +n.toFixed(1), v3 = v => [r1(v.x), r1(v.y), r1(v.z)], d3 = v => [+v.x.toFixed(3), +v.y.toFixed(3), +v.z.toFixed(3)];
    const cdir = new THREE.Vector3(); cam.getWorldDirection(cdir);
    const near = corpos.concat(typeof Cosmos.sistemas === 'function' ? [] : []).map(c => { const m = c.mesh.position, d = Math.hypot(pos.x - m.x, pos.y - m.y, pos.z - m.z); return { n: c.nome, alt: Math.round(d - c.R), d: Math.round(d) }; }).sort((a, b) => a.alt - b.alt).slice(0, 4);
    let lat = null, lon = null; const Pn = Debug.S.planeta && corpos.find(c => c.nome === Debug.S.planeta);
    if (Pn) { const m = Pn.mesh.position, dx = pos.x - m.x, dy = pos.y - m.y, dz = pos.z - m.z, l = Math.hypot(dx, dy, dz) || 1; lat = +(Math.asin(dy / l) * 57.2958).toFixed(2); lon = +(Math.atan2(dx, dz) * 57.2958).toFixed(2); }
    const an = Aneis.lista[0], al = Cosmos.fixoAtual() ? Cosmos.fixoAtual() : null;
    const dirSol = new THREE.Vector3().copy(Cena.solReal.position).normalize();
    const eu = Terreno.eu;
    return { pr, teto, ema, velocidade: speed, hiper, aneis: count, piloto: autoPilot, fp: cfg.fp, pausado: pausadoMenu, chuva: cl.chuva, neve: cl.neve, paisagem: Paisagem.info().join('/'),
      pos: v3(pos), mirando: d3(nose), cima: d3(upV), radial: d3(radial), cameraPos: v3(cam.position), cameraDir: d3(cdir), cameraFov: r1(cam.fov),
      quatNave: [q.x, q.y, q.z, q.w].map(n => +n.toFixed(3)), quatCam: [camQ.x, camQ.y, camQ.z, camQ.w].map(n => +n.toFixed(3)),
      rumoGraus: +(Math.atan2(nose.x, nose.z) * 57.2958).toFixed(1), arfagemGraus: +(Math.asin(Math.max(-1, Math.min(1, nose.y))) * 57.2958).toFixed(1), latLon: lat === null ? null : [lat, lon],
      olharLivre, curva: curvaOn, tempoRestante: r1(timer), combo, dia: +(espDia || 0).toFixed(2), dirSol: d3(dirSol),
      proximoAnel: an ? { pos: v3(an.p), dist: Math.round(an.p.distanceTo(pos)) } : null, alvoDobra: al ? (al.nome || '?') : null,
      corposPerto: near, naveVisivel: eu ? eu.visible : null, tela: innerWidth + 'x' + innerHeight, canvas: ren.domElement.width + 'x' + ren.domElement.height };
  };  // ---------- DEBUG: formas de colisão (3D) e seções de estado (PDF) ----------
  Debug.formas = () => {
    const F = [], RRa = Config.anelRaio, ima = Boosts.tem('ima') ? 1.8 : 1, V3 = THREE.Vector3;
    F.push({ t: 'e', p: pos, r: 5, c: 0x44ddff }); // nave: o jogo trata como ponto, o piso do terreno fica a +5 u
    const ax = (v, len, c) => F.push({ t: 's', a: pos, b: new V3().copy(pos).addScaledVector(v, len), c });
    ax(nose, 40, 0x4a8cff); ax(upV, 25, 0x4cff6a); ax(radial, 25, 0xffe14c); if (vel.lengthSq() > 1e-4) ax(new V3().copy(vel).normalize(), 35, 0xffffff);
    const per = corpos.map(c => ({ c, d: pos.distanceTo(c.mesh.position) })).sort((a, b) => (a.d - a.c.R) - (b.d - b.c.R)).slice(0, 3);
    for (const { c, d } of per) { if (d - c.R > c.R * 2 + 3000) continue; F.push({ t: 'e', p: c.mesh.position, r: c.R, c: 0xff3a3a }, { t: 'e', p: c.mesh.position, r: c.R + 200, c: 0xff9a2a }); } // superfície e zona onde o terreno empurra a nave
    const L = Aneis.lista; L.forEach((r, i) => { const rad = RRa * Aneis.raioFator(r, nose) * (i === 0 ? ima : 1); F.push({ t: 'a', p: r.p, n: r.d, r: rad, c: r.aberto ? 0x3aff6a : 0xff6a6a }); });
    if (L[0]) { F.push({ t: 's', a: pos, b: L[0].p, c: 0xff4fd8 }, { t: 'e', p: L[0].p, r: 380, c: 0xffe14c }); } // 380 u: depois disso, anel atrás da nave conta como perdido
    for (const b of Bots.bots) F.push({ t: 'e', p: b.mesh.position, r: 6, c: 0xffaa33 });
    return F;
  };
  Debug.secoes = () => {
    const v3 = v => v ? [v.x, v.y, v.z] : null, ks = Object.keys(keys).filter(k => keys[k]), pl = c => c.nome + ' d=' + Math.round(pos.distanceTo(c.mesh.position)) + ' alt=' + Math.round(pos.distanceTo(c.mesh.position) - c.R) + ' R=' + Math.round(c.R) + ' pos=[' + v3(c.mesh.position).map(n => Math.round(n)).join(',') + ']';
    const camD = new THREE.Vector3(); cam.getWorldDirection(camD); const Sg = Debug.S, plano = o => { const r = {}; if (o) for (const k of Object.keys(o)) { const x = o[k]; if (typeof x === 'number' || typeof x === 'boolean' || typeof x === 'string') r[k] = x; else if (x && typeof x.x === 'number') r[k] = x; } return r; };
    const C = o => Object.fromEntries(Object.entries(o).map(([k, f]) => [k, f]));
    return {
      MODO: C({ iniciado: () => started, pausado: () => pausadoMenu, cena: () => !!cena, intro: () => Intro.fase(), roda: () => Roda.aberta, piloto: () => autoPilot, viagemAuto: () => autoTravel, zonaOn: () => zonaOn, clean: () => cleanMode, primeiraPessoa: () => cfg.fp, grafico: () => Cena.nivel + '/' + Cena.modo, cfg: () => cfg }),
      NAVE: C({ pos: () => pos, vel: () => speed, velVec: () => vel, nariz: () => nose, cima: () => upV, radial: () => radial, quat: () => [q.x, q.y, q.z, q.w], rumo: () => Math.atan2(nose.x, nose.z) * 57.2958, arfagem: () => Math.asin(Math.max(-1, Math.min(1, nose.y))) * 57.2958, bank: () => bank, ctlYaw: () => ctlYaw, ctlPitch: () => ctlPitch, g: () => gCarga, alt: () => Sg.alt, rho: () => Sg.rho, planeta: () => Sg.planeta, pousado: () => pousado, infl: () => infl, boost: () => Sg.boost, boostSeg: () => boostSeg, hiper: () => hiper, vLim: () => vLimAtual, olharLivre: () => olharLivre, curva: () => curvaOn, impT: () => impT, atrasT: () => atrasT, calor: () => Sg.calor, turb: () => turb, timer: () => timer, combo: () => combo, pts: () => count }),
      CAMERA: C({ pos: () => cam.position, dir: () => camD, fov: () => cam.fov, near: () => cam.near, far: () => cam.far, aspect: () => cam.aspect, quat: () => [cam.quaternion.x, cam.quaternion.y, cam.quaternion.z, cam.quaternion.w], camQ: () => [camQ.x, camQ.y, camQ.z, camQ.w], cabine: () => Cabine.ativo(), naveVisivel: () => Terreno.eu.visible, canvas: () => ren.domElement.width + 'x' + ren.domElement.height, pr: () => pr, teto: () => teto, ema: () => ema }),
      MUNDO: corpos.map(c => ({ c, a: pos.distanceTo(c.mesh.position) - c.R })).sort((a, b) => a.a - b.a).slice(0, 8).map(x => pl(x.c)).concat(['dia=' + espDia.toFixed(2) + ' dirSol=' + JSON.stringify(v3(Cena.solReal.position.clone().normalize()).map(n => +n.toFixed(2)))]),
      'ANEIS (cada anel: dist, abre?, raio de passagem)': Aneis.lista.map((r, i) => '#' + i + ' dist=' + Math.round(pos.distanceTo(r.p)) + ' ' + (r.aberto ? 'ABERTO' : 'fechado') + ' tier=' + r.tier + ' esc=' + r.escAtual.toFixed(1) + ' raioPass=' + (Config.anelRaio * Aneis.raioFator(r, nose) * (i === 0 && Boosts.tem('ima') ? 1.8 : 1)).toFixed(1) + ' rest=' + (r.rest === null ? '-' : r.rest.toFixed(1)) + ' pos=[' + v3(r.p).map(n => Math.round(n)).join(',') + ']'),
      REGRAS_COLISAO: ['prédios da Terra: caixa sólida, -3s na batida de frente', 'terreno: nave empurrada para superficie+5u (superf(c,dir)); impacto >45 u/s = -3s e velocidade 45', 'anel: conta quando a trajetoria cruza o plano do anel dentro do raio de passagem (raio base ' + Config.anelRaio + ' x fator de inclinacao; x1.8 com IMA)', 'anel perdido: >1800u, ou >380u e anel atras do nariz por >0.8s', 'camera: empurrada para fora da superficie (+4u) perto de corpos'],
      BOTS: Bots.bots.map(b => b.nome + ' ' + b.estado + ' dist=' + Math.round(pos.distanceTo(b.mesh.position)) + ' vel=' + Math.round(b.vel) + ' pts=' + b.pts),
      BOOSTS: C({ nitro: () => Boosts.tem('nitro'), turbo: () => Boosts.tem('turbo'), ima: () => Boosts.tem('ima'), escudo: () => Boosts.tem('escudo'), x2: () => Boosts.tem('x2'), leve: () => Boosts.tem('leve') }),
      FENOMENOS: plano(Fenomenos.fx), 'FENOMENOS.estado': plano(Fenomenos.estado), SENSACOES: plano(Sensacoes.fx), CLIMA: C({ nivel: () => Clima.nivel() }),
      ENTRADA: C({ teclas: () => ks.join('+') || '-', mouseDir: () => mouseR, toque: () => tb, pointerLock: () => !!document.pointerLockElement, coarse: () => Cena.coarse, visivel: () => document.visibilityState, foco: () => document.hasFocus() }),
      SISTEMA: C({ online: () => navigator.onLine, bateria: () => (navigator.getBattery ? 'api' : 'n/a'), conexao: () => navigator.connection ? navigator.connection.effectiveType : 'n/a', paisagem: () => Paisagem.info().join('/'), cosmos: () => typeof Cosmos.contagem === 'function' ? Cosmos.contagem() : '-', formas: () => Debug.formasAtuais ? Debug.formasAtuais().length : 0 })
    };
  };
  requestAnimationFrame(frame);
  // estado para testes automáticos (somente leitura, exceto forçar a viagem do piloto)
  const _dbg = v => { if (v && v.portal) portal(); if (v && v.viajar) { autoTravel = true; autoViagemT = 0; } if (v && v.pegos) autoPegos = v.pegos; if (v && v.mirar) { olhar(V().copy(v.mirar).sub(pos).normalize(), Ya, q); camQ.copy(q); lookQ.copy(q); } if (v && v.timer) timer = v.timer; return { camDist: Math.round(cam.position.distanceTo(pos)), cenaT: cena ? +cena.t.toFixed(2) : -1, protModo: prot.modo, dobraModo: Bolha.modo, autoPilot, autoTravel, alvo: autoTarget && autoTarget.nome, autoPegos, hiper, alt: Math.round(alt), P: Pprev && Pprev.nome, speed: Math.round(speed), count, zonaOn, aneis: Aneis.lista.length, timer: +timer.toFixed(2), olharLivre, curvaOn, anelT: +autoAnelT.toFixed(1), apertado: autoApertado, noseLook: +nose.dot(tmp3.set(0, 0, -1).applyQuaternion(lookQ)).toFixed(4), noseCam: +nose.dot(tmp3.set(0, 0, -1).applyQuaternion(cam.quaternion)).toFixed(4), cena: !!cena }; };
  return { pos, vel, bonus, _dbg };
})();
