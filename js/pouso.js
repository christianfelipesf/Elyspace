'use strict';
/* ============================================================
   MÓDULO: Pouso — tudo o que acontece com a nave no chão e na água
   modo 'voo'      → quem manda é a física normal (game.js); trem recolhido
        'descendo' → Ctrl/G: nivela, freia, procura um lugar livre, baixa o trem certo e toca o chão sozinha
        'solo'     → rodas ou flutuadores: acelera, vira, freia, acompanha o relevo ou as ondas; parada = câmera 360
        'subindo'  → saiu do chão: sobe em rampa e recolhe o trem; depois devolve para 'voo'. Da plataforma, que é curta, sobe na vertical e só depois ganha velocidade
   Trem anfíbio: rodas em terra, flutuadores na água. O sensor olha um pouco à frente; na margem os dois ficam baixados.
   ============================================================ */
const Pouso = (() => {
  const { scene } = Cena, V = () => new THREE.Vector3(), VDEC = 62, H_RODA = 1.68, H_BOIA = 1.22;
  const e = { modo: 'voo', auto: false, frear: false, trem: 0, boia: 0, agua: false, giro: 0, dir: 0, comp: 0, vs: 0, tM: 0, rampa: 1, parada: false, procura: 0, desiste: false, vert: false, vv: 0, mao: false }; // mao: trem baixado pelo piloto (simulador)
  const d = V(), f = V(), n = V(), nA = V(), a = V(), b = V(), c = V(), u = V(), lado = V(), m = new THREE.Matrix4(), qd = new THREE.Quaternion(), Z0 = V();
  let compV = 0, nOk = false, obst = 0, obstT = 0, tempo = 0, aviso = 0;
  const ehAgua = (P, p) => Missoes.naBase(P, p) ? false : P.nome === 'Terra' ? Planetas.agua(p.x, p.y, p.z) : P.mesh.userData && P.mesh.userData.rel ? Planetas.aguaDe(P.mesh.userData.rel, p.x, p.y, p.z) : P.tipo === 'gas' && P.nome !== 'Vênus' || Fundo.gelado(P); // nos gigantes gasosos ela boia nas nuvens
  // ---------- respingos e poeira (posições relativas a uma âncora: longe da origem o float32 não treme)
  const NP = Cena.coarse ? 60 : 140, pp = new Float32Array(NP * 3).fill(-1e5), pc = new Float32Array(NP * 3), pv = Array.from({ length: NP }, () => V()), vida = new Float32Array(NP), G = new THREE.BufferGeometry();
  G.setAttribute('position', new THREE.BufferAttribute(pp, 3)); G.setAttribute('color', new THREE.BufferAttribute(pc, 3));
  const tx = document.createElement('canvas'); tx.width = tx.height = 32; { const x = tx.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); }
  const nuvem = new THREE.Points(G, new THREE.PointsMaterial({ size: 1.9, map: new THREE.CanvasTexture(tx), vertexColors: true, transparent: true, depthWrite: false, fog: true })); nuvem.frustumCulled = false; nuvem.visible = false; scene.add(nuvem);
  let iP = 0, vivas = 0, dia = 1;
  function solta(p, vel, cor, forca, t) { if (!vivas) { nuvem.position.copy(p); vivas = 1; } const i = iP = (iP + 1) % NP; pp[i * 3] = p.x - nuvem.position.x; pp[i * 3 + 1] = p.y - nuvem.position.y; pp[i * 3 + 2] = p.z - nuvem.position.z; pv[i].copy(vel).add(a.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(forca)); vida[i] = t; const k = .15 + .85 * dia; pc[i * 3] = cor[0] * k; pc[i * 3 + 1] = cor[1] * k; pc[i * 3 + 2] = cor[2] * k; }
  function particulas(dt) { if (!vivas) { nuvem.visible = false; return; } vivas = 0; for (let i = 0; i < NP; i++) { if (vida[i] <= 0) continue; vida[i] -= dt; if (vida[i] <= 0) { pp[i * 3] = -1e5; continue; } vivas++; pv[i].addScaledVector(u, -7 * dt); pp[i * 3] += pv[i].x * dt; pp[i * 3 + 1] += pv[i].y * dt; pp[i * 3 + 2] += pv[i].z * dt; } nuvem.visible = vivas > 0; G.attributes.position.needsUpdate = G.attributes.color.needsUpdate = true; }
  const AGUA = [.86, .94, 1], BRASA = [1, .45, .1], POEIRA = [.62, .53, .4], FUMO = [.75, .75, .78];
  function rastro(S, qt, cor, forca) { for (let i = 0; i < qt; i++) { b.copy(S.pos).addScaledVector(lado, (i & 1 ? 1 : -1) * (e.agua ? 2 : 1.08)).addScaledVector(u, -1.4).addScaledVector(f, -1.2 - Math.random()); c.copy(f).multiplyScalar(S.speed * .35).addScaledVector(lado, (i & 1 ? 1 : -1) * forca * .5).addScaledVector(u, forca * (.4 + Math.random() * .5)); solta(b, c, cor, forca * .6, .5 + Math.random() * .5); } }
  // ---------- utilidades
  const mostrar = t => Boosts.mostrar(t), centro = S => S.P.mesh.position;
  const nivela = (S, cima, inc, k) => { a.copy(f).multiplyScalar(Math.cos(inc)).addScaledVector(cima, Math.sin(inc)); m.lookAt(Z0, a, cima); qd.setFromRotationMatrix(m); S.q.slerp(qd, k); S.nose.set(0, 0, -1).applyQuaternion(S.q); };
  const deslocado = (S, fr, la, out) => out.copy(S.pos).addScaledVector(f, fr).addScaledVector(lado, la).sub(centro(S)).normalize();
  // o asfalto do aeroporto é desenhado um pouco acima do chão (pista.js: .1): sem somar isto, a roda afundava nele
  const ASF = .1, piso = (S, p) => S.superf(S.P, p) + (S.P.nome === 'Terra' && Planetas.pavimento(p.x, p.y, p.z) && !Missoes.naBase(S.P, p) ? ASF : 0);
  // CHÃO INCLINADO: morro ou barranco à frente não serve de pista. Compara a altura do chão em três distâncias com a daqui
  const chaoEm = (S, dir, dist) => S.superf(S.P, c.copy(S.pos).addScaledVector(dir, dist).sub(centro(S)).normalize());
  function ingreme(S, dir) { const h0 = S.superf(S.P, u); if (nOk && n.dot(u) < .985) return true; for (const x of [40, 110, 240]) if (Math.abs(chaoEm(S, dir, x) - h0) > x * .14) return true; return false; }
  // para que lado sair depois de subir: segue em frente se der; com a montanha na frente, vira para o lado mais aberto
  const rumo = V(), rT = V(); let temRumo = false;
  function escolherRumo(S) {
    const h0 = S.superf(S.P, u), alto = dir => Math.max(chaoEm(S, dir, 120), chaoEm(S, dir, 300), chaoEm(S, dir, 600)) - h0; temRumo = false; f.copy(S.nose).addScaledVector(u, -S.nose.dot(u)).normalize(); let m0 = alto(f); if (m0 < 45) return; lado.crossVectors(f, u);
    for (let k = 1; k < 12; k++) { const an = (k & 1 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 6, v = alto(rT.copy(f).multiplyScalar(Math.cos(an)).addScaledVector(lado, Math.sin(an))) + Math.abs(an) * 12; if (v < m0 - 10) { m0 = v; rumo.copy(rT); temRumo = true; } }
  }
  function subirReto(S) { escolherRumo(S); mudar('subindo'); e.vert = true; e.vs = 0; AudioFX.sobePouso && AudioFX.sobePouso(); S.vibra(30); mostrar('decolagem vertical'); }
  function mudar(mo) { e.modo = mo; e.tM = 0; e.parada = false; e.vert = false; e.vv = 0; e.desiste = false; }
  function trens(S, dt) { // o que deve estar baixado agora
    const agora = e.agua, ali = ehAgua(S.P, deslocado(S, 6 + S.speed * .7, 0, c)), chao = e.modo === 'solo' || (e.modo === 'descendo' && S.altS < 130) || (e.modo === 'subindo' && (S.altS < 6 || e.mao));
    const r = chao && !(agora && ali) ? 1 : 0, w = chao && (agora || ali) ? 1 : 0, antes = e.boia + e.trem;
    if (e.modo === 'solo' && S.speed > 1 && agora !== e._ag) { mostrar(agora ? 'terra → água · flutuadores' : 'água → terra · rodas'); rastro(S, 24, agora ? AGUA : POEIRA, 7); } e._ag = agora;
    e.trem += Utils.clamp(r - e.trem, -dt / .9, dt / .7); e.boia += Utils.clamp(w - e.boia, -dt / .9, dt / .7);
    if (r + w && antes < .02 && e.trem + e.boia > .02) AudioFX.encaixe(1, true);
  }
  function solo(S) {
    const { dt, P } = S, cen = centro(S); if (!nOk) { n.copy(u); nOk = true; }
    if (e.espera && S.boost && !Missoes.fx.auto) { e.espera = false; e.auto = true; } // na cabeceira, um toque no foguete basta: ela completa a decolagem
    const preso = Missoes.fx.auto; if (preso) e.auto = false; const gas = !preso && (S.boost || e.auto); // esperando o piloto aceitar a missão
    if (gas && (Missoes.naBase(P, u) || S.speed < 12 && !e.agua && !(P.nome === 'Terra' && Planetas.pavimento(u.x, u.y, u.z)) && (a.copy(S.nose).addScaledVector(u, -S.nose.dot(u)).normalize(), ingreme(S, a) || P.nome === 'Terra' && Paisagem.noCaminho(b.copy(S.pos).sub(cen), a, 330, 6)))) { subirReto(S); return; } // sem pista para correr, ou chão inclinado: na montanha ela andava para a frente e caía da encosta
    if (gas) { e.frear = false; if (S.speed < 78) S.speed += (e.agua ? 9.5 : P.nome === 'Terra' && Planetas.pavimento(u.x, u.y, u.z) ? 11.5 : 9.8) * dt; } else S.speed = Math.max(0, S.speed - (preso || S.freio || e.frear ? (e.agua ? 13 : P.tipo === 'gelo' ? 9 * Adapta.ganho('frio', .8) : 20) : /* no asfalto corre mais; no gelo escorrega */ e.agua ? 2.5 + S.speed * .12 : 3.5) * dt);
    if (S.speed < .12 && !gas) { S.speed = 0; e.frear = false; }
    // rumo: para onde o nariz aponta, no plano do chão
    f.copy(S.nose).addScaledVector(n, -S.nose.dot(n)).normalize(); lado.crossVectors(f, n);
    S.pos.addScaledVector(f, S.speed * dt);
    if (P.nome === 'Terra' && S.speed > 0) { const fu = Paisagem.bater(a.copy(S.pos).sub(cen), 2.4, b); if (fu > 0) { b.addScaledVector(u, -b.dot(u)); S.pos.addScaledVector(b, fu); S.speed = Math.min(S.speed, 3); } } // parede: a nave encosta e para, não atravessa
    d.copy(S.pos).sub(cen).normalize();
    e.agua = ehAgua(P, d);
    // inclinação: três pontos de apoio (ou ondas)
    if (e.agua) { const k = .018 + Math.min(.02, S.speed * .0004); nA.copy(d).addScaledVector(f, Math.sin(tempo * 1.1) * k).addScaledVector(lado, Math.sin(tempo * .83 + 1) * k * 1.4).normalize(); }
    else { const p = (fr, la, out) => { deslocado(S, fr, la, out); return out.multiplyScalar(S.superf(P, out)); }; p(1.6, 0, a); p(-1.1, -1.1, b); p(-1.1, 1.1, c); b.sub(a); c.sub(a); nA.crossVectors(b, c).normalize(); if (nA.dot(d) < 0) nA.negate(); if (nA.dot(d) < .8) nA.lerp(d, .5).normalize(); }
    n.lerp(nA, Math.min(1, 7 * dt)).normalize();
    // amortecedor: mola com o peso; o tranco do toque desce e volta
    compV += (-e.comp * 160 - compV * 13) * dt; e.comp = Utils.clamp(e.comp + compV * dt, -.1, .28);
    const alvo = (e.agua ? S.superf(P, d) : piso(S, d)) + (e.agua ? H_BOIA + Math.sin(tempo * 1.3) * .07 : H_RODA) - e.comp, r = S.pos.distanceTo(cen); S.pos.copy(cen).addScaledVector(d, Math.max(alvo, r + (alvo - r) * Math.min(1, 16 * dt)));
    if (!e.agua && S.speed > 6 && !P.sol) compV += (Math.random() - .5) * Math.min(1, S.speed / 50) * (Planetas.pavimento(d.x, d.y, d.z) && P.nome === 'Terra' ? .12 : .5); // o chão irregular vibra
    const fl = Utils.suave(VDEC * .72, VDEC, S.speed) * .05 + (e.agua ? Math.min(.05, S.speed * .0015) : 0) - e.comp * .1;
    nivela(S, n, fl, Math.min(1, 14 * dt));
    if (S.speed > 9 && Math.random() < dt * 60) { const pv = P.nome === 'Terra' && Planetas.pavimento(d.x, d.y, d.z); if (e.agua) rastro(S, 2, AGUA, 2 + S.speed * .07); else if (!pv && S.speed > 14) rastro(S, 1, POEIRA, 2 + S.speed * .03); }
    if (gas && S.speed >= VDEC) { mudar('subindo'); e.vs = 0; AudioFX.sobePouso && AudioFX.sobePouso(); if (e.agua) rastro(S, 16, AGUA, 6); mostrar('decolou'); return; }
    const pa = S.speed === 0 && !gas; if (pa && !e.parada) { mostrar(Controle.diz(S.fp ? 'parada · foguete decola' : 'parada · mouse gira a câmera · ESPAÇO decola', 'parada · arraste para ver em volta · manche para cima decola', 'parada · A decola')); } e.parada = pa;
  }
  function descer(S) {
    const { dt, P } = S, cen = centro(S); f.copy(S.nose).addScaledVector(u, -S.nose.dot(u)); if (f.lengthSq() < 1e-4) f.set(0, 1, 0).applyQuaternion(S.q).addScaledVector(u, -a.set(0, 1, 0).applyQuaternion(S.q).dot(u)); f.normalize(); lado.crossVectors(f, u);
    if (S.boost && e.tM > .4) { mudar('subindo'); mostrar('pouso cancelado'); return; }
    // base da missão por perto: vira para ela, segura a altura no caminho e desce em cima da plataforma
    const bA = Missoes.alvoPouso(S.pos); let dB = 0, piB = 0, fB = 1; if (bA) { a.copy(bA).sub(S.pos); a.addScaledVector(u, -a.dot(u)); dB = a.length(); if (dB > 14) { a.multiplyScalar(1 / dB); fB = Math.max(0, a.dot(f)); if (a.dot(f) < -.8) a.addScaledVector(lado, .8).normalize(); f.lerp(a, S.speed > 130 ? 1 - Math.exp(-2.2 * dt) : .4).normalize(); lado.crossVectors(f, u); } else { a.copy(Missoes.base.eixo); if (!Missoes.base.pista) { if (a.dot(f) < 0) a.negate(); f.lerp(a, 1 - Math.exp(-1.6 * dt)).normalize(); lado.crossVectors(f, u); } } /* em cima da pista: alinha com ela */ piB = Math.min(260, Math.max(0, (dB - 26) * .5)); }
    // lugar ocupado (árvore, prédio, cidade): segura a altura e segue até achar um livre
    if (!bA && (obstT -= dt) < 0) { obstT = .12; const p = S.altS < 140 && !ehAgua(P, d) ? Math.max(P.nome === 'Terra' && (p => p > 19 ? p + 12 : 0)(Planetas.altoPredios(d.x, d.y, d.z)) /* em vilarejo dá para descer entre as casas */, Paisagem.obstaculo(deslocado(S, 5 + S.altS * .5, 0, c), 9 + S.altS * .06, P.R) ? 24 : 0) : 0; obst = e.desiste && p && !(p > 24 && Paisagem.obstaculo(deslocado(S, 2 + S.altS * .3, 0, c), 8, P.R)) ? 0 : p; } // cansou de procurar: serve o vão entre as copas ou a rua entre os prédios. Antes rodava 25 s por cima da mata e hesitava
    if (bA) obst = 0; if (e.procura > (obst > 30 ? 14 : 5)) e.desiste = true; const segura = obst && S.altS < obst + 15 && e.procura < 40; if (segura) e.procura += dt; if (segura && tempo - aviso > 6 && obst > 30) { aviso = tempo; mostrar('procurando um lugar livre'); }
    const vA = segura ? 36 : bA ? Utils.clamp(8 + dB * .4 * fB, 8, 700) : Utils.clamp(7 + S.altS * .5, 7, 95); S.speed += Utils.clamp(vA - S.speed, (bA ? -Math.max(75, S.speed * .9) : -42) * dt, (bA && S.speed > 110 ? 0 : 20) * dt);
    const vs = bA && piB ? Utils.clamp((S.altS - piB) * .7, -26, 260) : segura ? Utils.clamp((S.altS - obst) * .8, -22, 12) : Utils.clamp(S.altS * .5, 1.1, 130); e.vs += (vs - e.vs) * Math.min(1, 2.6 * dt);
    S.pos.addScaledVector(f, S.speed * dt).addScaledVector(u, -e.vs * dt);
    nivela(S, u, segura ? .03 : S.altS < 20 ? .07 : -.05, Math.min(1, 2.4 * dt));
    d.copy(S.pos).sub(cen); const r = d.length(); d.multiplyScalar(1 / r); e.agua = ehAgua(P, d); const h = r - (e.agua ? S.superf(P, d) : piso(S, d)) - (e.agua ? H_BOIA : H_RODA);
    if (bA && dB > 30 && h < 5) { S.pos.addScaledVector(d, Math.min(5 - h, Math.max(-h, 40 * dt))); e.vs = Math.min(e.vs, 0); return; } // morro no caminho da base: passa por cima, não pousa longe dela
    if (h <= 0) { S.pos.addScaledVector(d, -h); mudar('solo'); nOk = false; compV = Math.min(3.2, 1 + e.vs * .5); e.frear = true; e.auto = false; AudioFX.encaixe(1, true); if (e.vs > 2.5) AudioFX.pancada(.7); S.vibra(30); rastro(S, 20, e.agua ? AGUA : P.nome === 'Terra' && Planetas.pavimento(d.x, d.y, d.z) ? FUMO : POEIRA, 4); mostrar(e.agua ? (P.tipo === 'gas' && !Fundo.gelado(P) ? 'flutuando nas nuvens' : 'pousou na água') : 'pousou · ' + P.nome); }
  }
  function subir(S) {
    const { dt, P } = S, cen = centro(S); f.copy(S.nose).addScaledVector(u, -S.nose.dot(u)).normalize(); lado.crossVectors(f, u);
    if (e.vert) { // sobe reto até passar das construções; daí inclina e acelera
      if (temRumo && S.altS > 8) { rumo.addScaledVector(u, -rumo.dot(u)).normalize(); f.lerp(rumo, f.dot(rumo) < -.9 ? .5 : 1 - Math.exp(-6 * dt)).addScaledVector(u, -f.dot(u)).normalize(); if (f.dot(rumo) < -.9) f.addScaledVector(lado, .4).normalize(); lado.crossVectors(f, u); }
      const k = Utils.suave(24, 60, S.altS) * (temRumo ? Utils.suave(.75, .97, f.dot(rumo)) : 1), alvo = 95 * k; e.vv += Utils.clamp(20 * (1 - .75 * k) - e.vv, -12 * dt, 9 * dt); S.speed += Utils.clamp(alvo - S.speed, -10 * dt, 26 * dt);
      nivela(S, u, .02 + .24 * k, Math.min(1, 4 * dt)); S.pos.addScaledVector(u, e.vv * dt).addScaledVector(S.nose, S.speed * dt);
      d.copy(S.pos).sub(cen); const r = d.length(); d.multiplyScalar(1 / r); e.agua = false; const mi = piso(S, d) + H_RODA; if (r < mi) S.pos.copy(cen).addScaledVector(d, mi);
      if (S.altS < 16 && Math.random() < dt * 45) for (let i = 0; i < 2; i++) { const w = Math.random() * 6.283; b.copy(S.pos).addScaledVector(u, -S.altS - 1.2); c.copy(f).multiplyScalar(Math.cos(w)).addScaledVector(lado, Math.sin(w)); b.addScaledVector(c, 1.5); c.multiplyScalar(13 - S.altS * .5).addScaledVector(u, 1.5); solta(b, c, FUMO, 2, .6 + Math.random() * .5); } // o sopro bate no piso e se abre
      if (S.altS > 45 && S.speed > 55 || e.tM > 12) { mudar('voo'); e.auto = false; e.rampa = 0; S.saiu(); } return;
    }
    S.speed += Utils.clamp(95 - S.speed, -10 * dt, 20 * dt); const inc = .06 + .2 * Utils.suave(0, 1.6, e.tM);
    nivela(S, u, inc, Math.min(1, 5 * dt)); S.pos.addScaledVector(S.nose, S.speed * dt);
    d.copy(S.pos).sub(cen); const r = d.length(); d.multiplyScalar(1 / r); e.agua = ehAgua(P, d); const mi = S.superf(P, d) + 1.2; if (r < mi) S.pos.copy(cen).addScaledVector(d, mi);
    if (S.altS > 45 || e.tM > 7) { mudar('voo'); e.auto = false; e.rampa = 0; S.saiu(); }
  }
  return {
    e, get noChao() { return e.modo !== 'voo'; }, get solo() { return e.modo === 'solo'; }, get parada() { return e.parada; }, get descendo() { return e.modo === 'descendo'; },
    // resposta do leme no chão: parada não gira; devagar vira muito, rápido vira pouco
    leme: v => e.modo === 'solo' ? .55 * Math.min(1, v / 10) / (1 + Math.max(0, v - 25) * .03) : .5,
    // na cabeceira da pista, parada, à espera do foguete ou do manche
    alinhar() { mudar('solo'); e.auto = false; e.espera = true; e.frear = false; e.trem = 1; e.boia = 0; e.agua = false; e._ag = false; e.comp = 0; compV = 0; nOk = false; },
    // restaurar uma partida salva com a nave pousada
    assentar(agua) { mudar('solo'); e.espera = false; e.auto = false; e.frear = true; e.agua = e._ag = !!agua; e.trem = agua ? 0 : 1; e.boia = agua ? 1 : 0; nOk = false; },
    sair() { mudar('voo'); e.mao = false; e.espera = false; e.auto = false; e.rampa = 1; },
    espirro(p, cima, qt, lava) { u.copy(cima); for (let i = 0; i < qt; i++) { c.copy(cima).multiplyScalar(5 + Math.random() * 11).add(a.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(13)); solta(p, c, lava ? BRASA : AGUA, 6, .7 + Math.random() * .8); } }, // entrou ou saiu do mar
    // POUSO NA MÃO (simulador): as rodas tocaram. vs: velocidade de descida (u/s)
    tocar(S, vs) {
      u.copy(S.pos).sub(centro(S)).normalize(); d.copy(u); f.copy(S.nose).addScaledVector(u, -S.nose.dot(u)).normalize(); lado.crossVectors(f, u); mudar('solo'); e.mao = true; e.espera = e.auto = e.frear = false; nOk = false; compV = Math.min(3.2, .6 + vs * .22); e.agua = e._ag = ehAgua(S.P, d);
      AudioFX.encaixe(1, true); if (vs > 6) AudioFX.pancada(Math.min(1, vs / 14)); S.vibra(vs > 6 ? 60 : 25); rastro(S, 20, e.agua ? AGUA : FUMO, 4); mostrar((vs < 3.5 ? 'pouso suave' : vs < 8 ? 'pouso firme' : 'pouso duro') + ' · ' + (vs / 1.5).toFixed(1).replace('.', ',') + ' m/s');
    },
    // Ctrl/G: no ar pousa; descendo, desiste; no chão, freia
    pedir(S) {
      if (e.modo === 'solo') { e.auto = false; e.frear = true; return; }
      if (e.modo === 'descendo') { mudar('subindo'); mostrar('pouso cancelado'); return; }
      if (e.modo === 'subindo' && S.altS < 8) return;
      if (S.P.sol) { mostrar('não dá para pousar no Sol'); return; } if (S.hiper) { mostrar('saia da dobra para pousar'); return; }
      if (S.alt > Math.max(Missoes.alvoPouso(S.pos) ? 5000 : 1500, RJ(S.P.R) * .4)) { mostrar('chegue mais perto de um mundo para pousar'); return; }
      mudar('descendo'); e.auto = false; e.procura = 0; e.vs = Utils.clamp(-S.speed * S.nose.dot(S.radial), -40, 130); mostrar('pousando · ' + Controle.diz('ESPAÇO cancela', 'manche para cima cancela', 'A cancela'));
    },
    passo(S) { // S: pos, q, nose, speed, P, superf, boost, freio, dt... devolve a nova velocidade
      S.pos.addScaledVector(S.P.v, S.dt); // o mundo já andou neste quadro: a nave vai junto antes de medir a altura (em Trappist isso errava 200 u, e o pouso levava minutos)
      tempo += S.dt; e.tM += S.dt; u.copy(S.pos).sub(centro(S)); const r = u.length(); u.multiplyScalar(1 / r); d.copy(u); dia = Utils.clamp(u.dot(S.sol) * 3 + .4, 0, 1); S.altS = r - piso(S, u) - H_RODA;
      (e.modo === 'solo' ? solo : e.modo === 'descendo' ? descer : subir)(S); trens(S, S.dt); return S.speed;
    },
    quadro(dt, speed) { // todo quadro, mesmo em voo
      e.giro += (e.modo === 'solo' && !e.agua ? speed : e.giroV || 0) * dt / (.17 * 1.5); e.giroV = e.modo === 'solo' && !e.agua ? speed : (e.giroV || 0) * Math.exp(-dt);
      if (e.modo === 'voo') { e.trem = e.mao ? Math.min(1, e.trem + dt / 1.6) : Math.max(0, e.trem - dt / .9); e.boia = Math.max(0, e.boia - dt / .9); e.rampa = Math.min(1, e.rampa + dt / 3.5); } particulas(dt);
    },
  };
})();
