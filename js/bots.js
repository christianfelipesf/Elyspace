'use strict';
/* Bots — pilotos IA com personalidade. Cada um tem habilidade e ousadia, APRENDE com o que acontece (memória por mundo:
   começa com um palpite otimista/pessimista e corrige a cada anel), escolhe o próximo mundo pelo retorno esperado
   (pontos × chance − concorrência − distância), viaja em hipervelocidade desviando de planetas, e orbita coletando anéis
   na dificuldade e com a mecânica daquele mundo. Os melhores arriscam o Sol; os cautelosos ficam nos fáceis. */
const Bots = (() => {
  const { scene, cam } = Cena, V = () => new THREE.Vector3();
  // [nome, habilidade, ousadia, cor]
  const DEF = [['NOVA', .5, .2, 0xff6ad5], ['KAIRO', .62, .5, 0x7dff6a], ['ZEPH', .72, .3, 0xffb347], ['LYRA', .82, .6, 0x6ab7ff],
    ['ORION', .93, .9, 0xc99bff], ['VEGA', .58, .8, 0xff5a5a], ['TALOS', .76, .1, 0x5affea], ['RAIA', .88, .45, 0xfff06a],
    // mais pilotos, espalhados pelo sistema (no celular entram menos)
    ['ASTRA', .7, .55, 0xff8f6a], ['BOLT', .55, .7, 0xb6ff4a], ['CYRA', .8, .35, 0x4affb4], ['DRAKO', .9, .85, 0xff4a8f],
    ['ECHO', .6, .25, 0x8fa8ff], ['FENIX', .85, .95, 0xffa04a], ['GAIA', .66, .15, 0x7affc8], ['HALO', .74, .4, 0xe0e0ff],
    ['IRIS', .52, .5, 0xff9ae0], ['JUNO', .78, .65, 0x6ae0ff], ['KIRA', .69, .3, 0xd4ff6a], ['LUMA', .95, .75, 0xffd0a0]].slice(0, Cena.coarse ? 14 : 20);
  { let n = 0; try { n = +localStorage.getItem('elyFim') || 0; } catch (_) {} if (n) DEF.push(['Nº ' + (4417 + n), .93, .5, 0]); } // quem terminou o mapa continua voando
  // os pilotos trabalham para outras corporações; a cor da nave é a da empresa
  const CORPS = [['ORVANTA', 0xff9a3c], ['KHELDRA', 0x5dff8f], ['NUMIR', 0xff5fa8], ['TESSERO', 0x5ad7ff]];
  DEF.forEach((d, i) => { d[4] = CORPS[i % 4][0]; d[3] = CORPS[i % 4][1]; });
  const bots = []; let C = null;
  const Z0 = V(), m4 = new THREE.Matrix4(), tmp = V(), tmp2 = V(), av = V(), tmp3 = V(), Yup = new THREE.Vector3(0, 1, 0);
  const cv = document.createElement('canvas'); cv.width = cv.height = 32;
  const cx = cv.getContext('2d'), gr = cx.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  cx.fillStyle = gr; cx.fillRect(0, 0, 32, 32); const tex = new THREE.CanvasTexture(cv);
  let casco = null; const qR = new THREE.Quaternion(), eZ = new THREE.Vector3(0, 0, 1);
  const gAnel = new THREE.TorusGeometry(Config.anelRaio - 2, .6, 4, 28); // anel do bot: aro fino
  const matErro = new THREE.MeshBasicMaterial({ color: 0xff2a2a, fog: false });
  const css = c => '#' + c.toString(16).padStart(6, '0');
  const tierDe = c => Aneis.perfilDe(c).t, nomeDe = c => c.nome || 'sistema distante';
  // feed de eventos (canto inferior esquerdo)
  const feedEl = document.createElement('div');
  feedEl.id = 'feed';
  feedEl.style.cssText = 'position:fixed;left:12px;bottom:calc(env(safe-area-inset-bottom,0px) + 70px);font:600 11px sans-serif;z-index:3;pointer-events:none;text-shadow:0 0 4px #000;line-height:1.5;max-width:60vw';
  document.body.appendChild(feedEl);
  function feed(txt, cor) {
    const d = document.createElement('div'); d.style.cssText = 'color:' + cor + ';transition:opacity .6s'; d.textContent = txt; feedEl.appendChild(d);
    while (feedEl.children.length > 4) feedEl.removeChild(feedEl.firstChild);
    setTimeout(() => { d.style.opacity = 0; setTimeout(() => d.remove(), 700); }, 5000);
  }
  // chance REAL de acertar um anel naquele mundo (depende da habilidade, da dificuldade e das mecânicas)
  function pReal(hab, c) {
    const pf = Aneis.perfilDe(c), base = 1.15 * hab - .22 * pf.t;
    const pen = (pf.pisca ? .05 : 0) + (pf.incl ? .06 : 0) + (pf.vento ? .08 : 0) + (pf.vida ? .08 : 0) + (pf.varia ? .04 : 0);
    return Utils.clamp(base * (1 - pen * (1.25 - hab)), .03, .97);
  }
  // o que o bot ACHA que vai conseguir: palpite inicial enviesado, corrigido pela experiência
  function pEst(b, c) {
    const k = c.nome || '?', m = b.mem[k] || (b.mem[k] = { n: 0, ok: 0, vies: (Math.random() - .5) * .5 * (1 + b.ousadia) });
    const prior = Utils.clamp(pReal(b.hab, c) + m.vies, .05, .98);
    return (m.ok + prior * 3) / (m.n + 3);
  }
  function escolher(b) {
    let melhor = null, ev = -1;
    b.proxCuriosa = false;
    if (Math.random() < .07 + .06 * b.ousadia) { // às vezes o bot só vai dar uma olhada, sem coletar nada
      const alvos = C.corpos.filter(c => c !== b.alvo); b.proxCuriosa = true; return alvos[(Math.random() * alvos.length) | 0];
    }
    for (const c of C.corpos) {
      if (c === b.alvo) continue;
      const d = c.mesh.position.distanceTo(b.pos); if (d > 150000 && b.hab < .9) continue;
      const t = tierDe(c); let n = 0; for (const o of bots) if (o !== b && (o.alvo === c)) n++;
      let v = Aneis.PTS[t] * pEst(b, c) * (1 + b.ousadia * t * .25) / (1 + .6 * n) / (1 + d / 120000) * (.8 + Math.random() * .4);
      if (v > ev) { ev = v; melhor = c; }
    }
    return melhor;
  }
  function coletar(b, c, calado) {
    b.carga = -1;
    b.alvo = c; b.estado = 'coletar'; b.tAcao = 55 + Math.random() * 70; b.sup = null; b.supT = 0;
    b.curioso = !!b.proxCuriosa && !calado; b.proxCuriosa = false;
    if (b.curioso) b.tAcao = 14 + Math.random() * 10; // só uma visita rápida
    b.rel.copy(b.pos).sub(c.mesh.position); b.r = b.rel.length(); b.rel.normalize();
    if (!calado && c.R > 2e5) { // mundo de tamanho real: caindo num ponto qualquer do globo, ninguém nunca mais via uma rival. Quem chega sai da dobra na região onde o jogador está
      tmp2.copy(cam.position).sub(c.mesh.position); const al = tmp2.length() - c.R; if (al < 12000) { tmp2.normalize(); tmp.set(Math.random() - .5, Math.random() - .5, Math.random() - .5); tmp.addScaledVector(tmp2, -tmp.dot(tmp2)).normalize(); b.rel.copy(tmp2).addScaledVector(tmp, (900 + Math.random() * 1900) / c.R).normalize(); b.r = c.R + Math.max(400, al); b.pos.copy(c.mesh.position).addScaledVector(b.rel, b.r); }
    }
    tmp.set(Math.random() - .5, Math.random() - .5, Math.random() - .5); b.axis.crossVectors(b.rel, tmp);
    if (b.axis.lengthSq() < 1e-4) b.axis.set(0, 1, 0); b.axis.normalize();
    b.vel = 90; b.tRest = b.curioso ? 1e9 : 3 + Math.random() * 3; b.penal = 0; b.erroT = 0;
    const pf = Aneis.perfilDe(c); if (b.curioso) feed('◆ ' + b.nome + ' foi dar uma olhada em ' + nomeDe(c) + ' (curiosidade)', css(b.cor));
    else if (pf.t >= 1 && !calado) feed('◆ ' + b.nome + ' chegou em ' + nomeDe(c) + ' (' + Aneis.NOMES[pf.t] + ')', css(b.cor));
  }
  function iniciar(ctx) {
    C = ctx;
    DEF.forEach(([nome, hab, ousadia, cor, corp], idx) => {
      const mesh = new THREE.Group(); mesh.userData.move = true; // com luz do Sol e reflexo (antes: cor chapada); o leve brilho próprio mantém a cor do bot legível no lado noturno
      const nv = Visita.rival(cor); mesh.add(new THREE.Mesh(nv.casco, casco = casco || Visita.lataria(1))); const fogo = Heroi.fogo.mat(0, nv.jato[0], cor, 1.5, 0, 3), fogos = nv.fogos.map(([x, y, z, R]) => { const f = new THREE.Mesh(Heroi.fogo.geo, fogo); f.position.set(x, y, z); f.R = R; f.renderOrder = 6; mesh.add(f); return f; }); if (Cena.ultra) mesh.traverse(o => o.layers.set(1)); mesh.scale.setScalar(.8);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: cor, transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      // o anel do bot é um aro FINO e translúcido na cor dele: nunca parece o anel do jogador (que é grosso, ciano/amarelo)
      const anelMat = new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: .45, fog: false, depthWrite: false }), anelFech = anelMat; // fechado: igual ao aberto (não some nem escurece)
      const anel = new THREE.Mesh(gAnel, anelMat); anel.visible = false;
      const rastro = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(), V()]), new THREE.LineBasicMaterial({ color: cor, transparent: true, opacity: .8, blending: THREE.AdditiveBlending, fog: false }));
      rastro.frustumCulled = false; rastro.visible = false;
      const lab = document.createElement('div');
      lab.style.cssText = 'position:fixed;left:0;top:0;pointer-events:none;font:600 11px sans-serif;z-index:2;display:none;text-shadow:0 0 4px #000;white-space:nowrap;color:' + css(cor);
      document.body.appendChild(lab); scene.add(mesh, glow, anel, rastro);
      const b = { fogo, fogos, rolo: 0, emp: 1, va: 90, na: V(0, 0, -1), nome, corp, hab, ousadia, cor, mesh, glow, anel, anelMat, anelFech, rastro, lab, pos: V(), nose: V(0, 0, -1), rel: V(), axis: V(), vel: 90, r: 1, pts: 0, estado: 'coletar', alvo: null,
        tAcao: 0, tRest: 4, penal: 0, erroT: 0, mem: {}, ph: Math.random() * 6.28, seq: 0, carga: -1, saltoT: 0, passT: 0, bol: null, prev: V() };
      // espalhados pelo sistema inteiro: só 2 na Terra, e do OUTRO lado do globo (longe do jogador e dos anéis dele no início);
      // os ousados podem começar no Sol
      const mundos = C.corpos.filter(c => !c.sol || ousadia > .8), c = idx < 2 ? C.terra : mundos[(idx * 7 + ((Math.random() * 3) | 0)) % mundos.length];
      for (let k = 0; k < 20; k++) { tmp.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize(); if (c !== C.terra || !C.spawnDir || tmp.dot(C.spawnDir) < -.2) break; }
      b.pos.copy(c.mesh.position).addScaledVector(tmp, c.R + 300);
      coletar(b, c, true); bots.push(b);
    });
  }
  function resultado(b, c, pf, ok, perto, t) {
    const m = b.mem[c.nome || '?'] || (b.mem[c.nome || '?'] = { n: 0, ok: 0, vies: 0 }); m.n++; if (ok) m.ok++;
    const cor = css(b.cor);
    if (ok) {
      b.pts += Aneis.PTS[pf.t]; b.seq++;
      if (perto) { Faiscas.estouro(b.anel.position, 10, new THREE.Color(b.cor).getHSL({ h: 0, s: 0, l: 0 }).h, 12); }
      if (pf.t >= 1 && Math.random() < .5) feed('◆ ' + b.nome + ' pegou anel ' + Aneis.NOMES[pf.t] + ' em ' + nomeDe(c) + ' +' + Aneis.PTS[pf.t], cor);
    } else {
      b.penal = 2.2; b.erroT = .7; b.seq = 0;
      if (pf.t >= 1 && Math.random() < .6) feed('✖ ' + b.nome + ' falhou em ' + nomeDe(c), cor);
    }
  }
  // a reta câmera→bot passa por dentro de algum mundo? (a Terra usa o relevo médio: raio um pouco menor)
  const oc1 = V(), oc2 = V();
  function oculto(de, ate) {
    oc1.copy(ate).sub(de); const L = oc1.length(); if (L < 1) return false; oc1.multiplyScalar(1 / L);
    for (const o of C.corpos) {
      oc2.copy(o.mesh.position).sub(de); const tt = oc2.dot(oc1);
      if (tt <= 0 || tt >= L) continue;
      if (oc2.lengthSq() - tt * tt < o.R * o.R * .985) return true;
    }
    return false;
  }
  // ---------- CENA DE DOBRA dos bots (só perto da câmera) ----------
  // carga: os emissores saem e a bolha se forma · partida: estoura num risco de luz + anel de choque, e o estrondo chega
  // depois (atraso pela distância) · chegada: clarão, a bolha estoura e as peças voltam · passagem perto: risco + zumbido
  const CARGA = 1.6, PERTO = 4000, bolhas = [];
  function bolhaPara(b) {
    if (b.bol) return b.bol;
    if (!bolhas.length) for (let i = 0; i < 2; i++) bolhas.push(Bolha.criar());
    const l = bolhas.find(x => !x.dono && x.ocioso); if (!l) return null;
    l.dono = b; b.bol = l; return l;
  }
  function soltar(b) { if (b.bol) { b.bol.sumir(); b.bol.dono = null; b.bol = null; } }
  const som = (d, chegada) => setTimeout(() => AudioFX.dobraLonge && AudioFX.dobraLonge(d, chegada), Math.min(2500, d / 2.5)); // a luz chega antes do som
  function entrou(b) {
    const d = b.pos.distanceTo(cam.position); if (d > PERTO * 1.5) return;
    Bolha.onda(b.pos, b.nose, .6, .8); Bolha.risco(b.pos, tmp2.copy(b.pos).addScaledVector(b.nose, 2600), b.cor, .9, 2.2); som(d, false);
    if (d < PERTO) feed('◆ ' + b.nome + ' entrou em dobra', css(b.cor));
  }
  function chegou(b) {
    const d = b.pos.distanceTo(cam.position); if (d > PERTO * 1.5) return;
    const l = d < PERTO ? (b.bol || bolhaPara(b)) : null;
    tmp2.copy(b.pos).addScaledVector(b.nose, -1800); Bolha.risco(tmp2, b.pos, b.cor, .6, 2.2);
    if (l) { if (l.alfa > .05) l.estourar(b.nose, b.pos); else l.chegar(b.nose, b.pos); } else Bolha.onda(b.pos, b.nose, .6, .8);
    som(d, true); if (d < PERTO) feed('◆ ' + b.nome + ' saiu da dobra', css(b.cor));
  }
  function passou(b, dt) { // em dobra, passou perto da câmera? (menor distância do trecho percorrido neste quadro)
    b.passT -= dt; if (b.passT > 0 || b.vel < 2500) return;
    tmp2.copy(b.pos).sub(b.prev); const L = tmp2.length(); if (L < 1) return; tmp2.multiplyScalar(1 / L);
    tmp3.copy(cam.position).sub(b.prev); const u = Utils.clamp(tmp3.dot(tmp2), 0, L), dm = tmp3.addScaledVector(tmp2, -u).length();
    if (dm < 900) { tmp3.copy(b.prev).addScaledVector(tmp2, -1500); Bolha.risco(tmp3, b.pos, b.cor, .7, 3); AudioFX.passagem && AudioFX.passagem(1 - dm / 900); b.passT = 2; }
  }
  function cenaDobra(b, d, dt, t) {
    const quer = (b.carga >= 0 || (b.estado === 'viajar' && b.bol)) && d < PERTO; // em viagem só mantém a bolha que já tinha (não abre outra no caminho)
    const l = b.carga >= 0 && d < PERTO ? bolhaPara(b) : b.bol;
    if (!l) return;
    if (d > PERTO * 1.6) { soltar(b); return; }
    l.atualizar({ dt, t: t * .001, pos: b.pos, q: b.mesh.quaternion, nose: b.nose, carga: b.carga >= 0 ? b.carga / CARGA : -1, hiper: b.estado === 'viajar' && d < PERTO, frac: 0, fp: false, cam: null });
    if (!quer && l.ocioso) { l.dono = null; b.bol = null; }
  }
  let longe = null; // o jogador está em outro universo: as rivais ficam em casa, paradas no tempo
  function ausentes(v) { if (v === !!longe) return; if (v) { longe = []; for (const b of bots) { for (const k of ['mesh', 'glow', 'anel', 'rastro']) if (b[k]) { longe.push([b[k], b[k].visible]); b[k].visible = false; } if (b.labOn) { b.labOn = false; b.lab.style.display = 'none'; } } } else { for (const [o, x] of longe) o.visible = x; longe = null; } }
  function atualizar(dt, t, pp) {
    if (longe) return;
    if (!C || dt <= 0) return;
    for (const b of bots) {
      if (b.fora) continue;
      const c = b.alvo; let up = Yup;
      if (b.estado === 'viajar') {
        tmp.copy(c.mesh.position).sub(b.pos); const dist = tmp.length(), alt = dist - c.R; tmp.multiplyScalar(1 / dist);
        av.set(0, 0, 0); // desvia de planetas no caminho
        for (const o of C.corpos) {
          if (o === c) continue;
          tmp2.copy(o.mesh.position).sub(b.pos); const pr = tmp2.dot(b.nose);
          if (pr > 0 && pr < b.vel * 3 + o.R * 2) { tmp2.addScaledVector(b.nose, -pr); const pl = tmp2.length(); if (pl < o.R * (o.sol ? 2.2 : 1.3) + 300) av.addScaledVector(tmp2, -1 / Math.max(pl, 1)); }
        }
        tmp.addScaledVector(av, 1.5).normalize();
        b.nose.lerp(tmp, Math.min(1, 3 * dt)).normalize();
        b.saltoT -= dt; // logo após fechar a bolha a nave dispara (sai de cena num risco), mesmo perto de um mundo
        b.vel = Math.min(Math.max(b.vel, 400) * Math.exp(1.3 * dt), b.saltoT > 0 ? Config.warpVel : Utils.clamp(alt * .9, 240, Config.warpVel));
        b.prev.copy(b.pos); b.pos.addScaledVector(b.nose, b.vel * dt);
        for (const o of C.corpos) { if (o === c) continue; tmp2.copy(b.pos).sub(o.mesh.position); const l = tmp2.length(); if (l < o.R + 60) b.pos.copy(o.mesh.position).addScaledVector(tmp2.multiplyScalar(1 / l), o.R + 60); } // nunca atravessa um mundo
        passou(b, dt);
        if (alt < Math.max(500, RJ(c.R) * .067)) { coletar(b, c); chegou(b); }
      } else {
        const pf = Aneis.perfilDe(c), tier = pf.t;
        b.vel += ((60 + 40 * b.hab) * (b.penal > 0 ? .6 : 1) - b.vel) * Math.min(1, 2 * dt);
        b.rel.applyAxisAngle(b.axis, b.vel / b.r * dt);
        b.supT -= dt; if (b.sup === null || b.supT <= 0) { b.sup = C.superf(c, b.rel); b.supT = .2 + Math.random() * .1; } // relevo da Terra é caro: atualiza ~5x por segundo
        const folga = b.curioso ? (c.sol ? 9000 : 450 + RJ(c.R) * .027) : (c === C.terra ? 130 : 150) + (b.penal > 0 ? 90 : 0); // no Sol, curiosos ficam acima da zona de calor
        b.r += (b.sup + folga - b.r) * Math.min(1, 2 * dt);
        b.pos.copy(c.mesh.position).addScaledVector(b.rel, b.r);
        b.nose.crossVectors(b.axis, b.rel).normalize(); up = b.rel;
        b.penal = Math.max(0, b.penal - dt); b.erroT = Math.max(0, b.erroT - dt); b.tRest -= dt; b.tAcao -= dt;
        // anel virtual à frente na órbita: mesma cor e mesma mecânica do mundo (pisca, inclinado)
        const perto = !b.curioso && b.pos.distanceTo(pp) < 4000; b.anel.visible = perto;
        if (perto) {
          tmp2.copy(b.rel).applyAxisAngle(b.axis, b.vel * Math.max(0, b.tRest) / b.r);
          b.anel.position.copy(c.mesh.position).addScaledVector(tmp2, b.r);
          const aberto = !pf.pisca || ((((t * .0004 + b.ph) % 1) + 1) % 1 < pf.pisca);
          b.anel.material = b.erroT > 0 ? matErro : (aberto ? b.anelMat : b.anelFech);
          b.anel.scale.setScalar(pf.esc);
          tmp.crossVectors(b.axis, tmp2).normalize();
          if (pf.incl) tmp.applyAxisAngle(tmp2, pf.incl);
          b.anel.lookAt(tmp3.copy(tmp).add(b.anel.position));
        }
        if (b.tRest <= 0) {
          resultado(b, c, pf, Math.random() < pReal(b.hab, c), perto, t);
          b.tRest = 3.5 + tier * 1.1 + Math.random() * 2 + (pf.pisca ? .8 : 0);
        }
        if (b.tAcao <= 0 && b.carga < 0) { // hora de partir: decide o destino ANTES de abrir a bolha
          b.prox = escolher(b) || c;
          if (b.prox === c) { b.tAcao = 25 + Math.random() * 30; b.prox = null; } // melhor ficar: nem abre as peças (antes carregava e estourava sem sair)
          else b.carga = 0; // os emissores saem e a bolha se forma (~1,6 s)
        }
        if (b.carga >= 0 && (b.carga += dt) >= CARGA) {
          const novo = b.prox || c; b.prox = null;
          if (novo !== c) feed('◆ ' + b.nome + ' → ' + nomeDe(novo) + ' (' + Aneis.NOMES[tierDe(novo)] + ')', css(b.cor));
          b.alvo = novo; b.estado = 'viajar'; b.vel = 4000; b.saltoT = 1.2; b.carga = -1; b.anel.visible = false;
          // dispara para fora do mundo, já puxando para o destino
          tmp.copy(novo.mesh.position).sub(b.pos).normalize().add(b.rel).normalize(); b.nose.copy(tmp);
          entrou(b);
        }
      }
      // visual: nave, brilho, rastro de hipervelocidade, etiqueta
      m4.lookAt(Z0, b.nose, up); b.mesh.quaternion.setFromRotationMatrix(m4);
      { // deita na curva e a chama acompanha a força do motor
        const w = tmp.crossVectors(b.na, b.nose).dot(up) / dt, ac = (b.vel - b.va) / dt; b.na.copy(b.nose); b.va = b.vel; b.rolo += (Utils.clamp(w * Math.min(b.vel, 200) / 11, -1, 1) - b.rolo) * Math.min(1, 2 * dt); if (Math.abs(b.rolo) > .002) b.mesh.quaternion.multiply(qR.setFromAxisAngle(eZ, b.rolo));
        b.emp += (Utils.clamp(.45 + ac / 60 + (b.estado === 'viajar' ? .8 : 0), .25, 1.5) - b.emp) * Math.min(1, 3 * dt); const pt = b.pos.distanceToSquared(cam.position) < 4e6; b.fogo.uniforms.uT.value = t * .001 % 1000; b.fogo.uniforms.uI.value = .7 + .6 * b.emp; for (const f of b.fogos) if (f.visible = pt) f.scale.set(f.R, f.R, f.R * (1 + 4 * b.emp) * (.94 + .06 * Math.sin(t * .043 + f.position.x))); } b.mesh.position.copy(b.pos); if (b.mesh.visible) Barreira.outra(b, b.pos, b.mesh.quaternion, b.vel, b.rolo, 1.2, dt);
      const d = b.pos.distanceTo(cam.position), viaja = b.estado === 'viajar';
      cenaDobra(b, d, dt, t);
      b.glow.position.copy(b.pos); b.glow.scale.setScalar(Utils.clamp(d * .012, 8, 500) * (viaja ? 1.6 : 1));
      b.rastro.visible = viaja && d < 60000;
      if (b.rastro.visible) {
        const p = b.rastro.geometry.attributes.position, L = Math.min(b.vel * .25, d * .2 + 40);
        b.rastro.position.copy(b.pos); p.setXYZ(0, 0, 0, 0); p.setXYZ(1, -b.nose.x * L, -b.nose.y * L, -b.nose.z * L); p.needsUpdate = true;
      }
      // atrás de um planeta (do outro lado do mundo): some do HUD e o brilho não atravessa o chão
      if (((b.ocQ = (b.ocQ + 1) & 3) === 0) || b.oc === undefined) b.oc = oculto(cam.position, b.pos);
      b.glow.visible = !b.oc;
      let ok = false;
      if (d < 15000 && !b.oc) { tmp.copy(b.pos).project(cam); ok = tmp.z < 1 && Math.abs(tmp.x) < .95 && Math.abs(tmp.y) < .9; }
      if (ok !== b.labOn) { b.labOn = ok; b.lab.style.display = ok ? 'block' : 'none'; }
      if (ok) { const tx = '◆ ' + b.nome + ' · ' + b.corp + ' · ' + b.pts + (b.curioso ? ' · 👀' : ''); if (b.labT !== tx) { b.labT = tx; b.lab.textContent = tx; } b.lab.style.transform = 'translate(' + ((tmp.x * .5 + .5) * innerWidth + 10) + 'px,' + ((-tmp.y * .5 + .5) * innerHeight - 14) + 'px)'; }
    }
  }
  function placar(voce, max) {
    let l = [{ n: 'VOCÊ', p: voce, w: '', c: '#fff', tc: '' }].concat(bots.map(b => ({ n: b.nome, p: b.pts, w: b.estado === 'viajar' ? '→ ' + nomeDe(b.alvo) : nomeDe(b.alvo), c: css(b.cor), cz: !Mapa.conhecido(b.alvo.nome), tc: Aneis.CSS[Aneis.perfilDe(b.alvo).ci] })));
    l.sort((a, b) => b.p - a.p);
    if (max && l.length > max) { const iv = l.findIndex(e => e.n === 'VOCÊ'); const topo = l.slice(0, max - 1); l = iv < max - 1 ? l.slice(0, max) : topo.concat(l[iv]); }
    return l.map((e, i) => '<div style="color:' + e.c + '">' + (i + 1) + '. ' + e.n + ' <b>' + e.p + '</b> <small style="opacity:.8' + (e.cz ? ';color:#8b9099' : '') + '">' + (e.tc ? '<span style="color:' + e.tc + '">●</span> ' : '') + e.w + '</small></div>').join('');
  }
  // um mundo deixou de existir (armas.js): quem estava lá, ou a caminho, escolhe outro; sem mundo nenhum, vai embora
  function semMundo(c) {
    const i = C.corpos.indexOf(c); if (i >= 0) C.corpos.splice(i, 1);
    for (const b of bots) { if (b.prox === c) b.prox = null; if (b.alvo !== c) continue; const novo = C.corpos.length ? escolher(b) || C.corpos[0] : null;
      if (!novo) { b.fora = true; for (const o of [b.mesh, b.glow, b.anel, b.rastro]) o.visible = false; b.lab.style.display = 'none'; continue; }
      b.alvo = novo; b.estado = 'viajar'; b.vel = 4000; b.saltoT = 1.2; b.carga = -1; b.anel.visible = false; tmp.copy(novo.mesh.position).sub(b.pos).normalize(); b.nose.copy(tmp); }
  }
  function ouvir() { if (longe || !C) return; for (const b of bots) if (!b.fora && b.estado !== 'viajar' && b.vel < 600) Passagem.ouvir(b, b.pos, 'rival'); }
  return { iniciar, ouvir, ausentes, atualizar, placar, bots, semMundo };
})();
