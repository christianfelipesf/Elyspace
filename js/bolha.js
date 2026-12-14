'use strict';
/* ============================================================
   MÓDULO: Bolha — a bolha de dobra (estilo Alcubierre) e os EMISSORES que a formam
   A hipervelocidade é justificada por um motor de dobra: a nave fica PARADA dentro de uma bolha de espaço plano;
   o espaço encolhe na frente e estica atrás. Por isso não há força G, a chama apaga e o tempo não dilata.
   - 4 emissores saem do casco (2 em cima, 2 embaixo) com jatinhos, voam até os cantos da bolha, ligam-se por arcos
     e a casca "cresce" a partir deles. Só entra em dobra quando todos estão no lugar.
   - ANIMAÇÃO PROCEDURAL: a cada uso sorteia ordem, atrasos, impulso inicial (caminho), mola (rigidez/amortecimento:
     uns chegam secos, outros balançam) e giro. As peças têm INÉRCIA: se a nave vira, elas ficam para trás e corrigem.
   - saída: a bolha estoura, solta à frente a luz acumulada (onda de choque) e as peças voltam em outra ordem,
     encaixando com faísca e "clunk".
   - no ULTRA a parede funciona como LENTE (só a bolha do jogador): entorta as estrelas atrás dela.
   Bolha.criar() faz outras instâncias (os bots usam para a cena de entrada/chegada na dobra).
   Bolha.onda(...) e Bolha.risco(...) são efeitos soltos no mundo (anel de choque, risco de luz de quem passou).
   ============================================================ */
const Bolha = (() => {
  const { scene } = Cena, V = () => new THREE.Vector3(), rnd = (a, b) => a + Math.random() * (b - a);
  const RX = 8, RY = 5.2, RZ = 13; // semieixos (unidades do mundo): cobre a nave com folga, alongada no sentido da viagem
  const VS = `varying vec3 vN,vV;varying float vZ;uniform float uT,uTrem;
void main(){vZ=position.z;vec3 p=position;p*=1.+uTrem*.06*sin(uT*37.+position.z*9.+position.x*7.);
vec4 mv=modelViewMatrix*vec4(p,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}`;
  const FS = `varying vec3 vN,vV;varying float vZ;uniform float uA,uT,uV;
void main(){float f=1.-abs(dot(vN,vV));f=pow(f,3.4);
float fr=smoothstep(.3,-.9,vZ); // z<0 é a frente (nariz): azulada; a traseira puxa para o violeta escuro
vec3 c=mix(vec3(.55,.3,.75),vec3(.6,.82,1.),fr);
float onda=.5+.5*sin(vZ*9.-uT*(6.+uV*10.));
float a=uA*(f*(.55+.45*onda))*.42;gl_FragColor=vec4(c*a,1.);}`;
  const gEsf = new THREE.SphereGeometry(1, 48, 24);
  // textura de brilho redondo (jatos, faíscas) e de anel (onda de choque)
  const tx = (fn) => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; fn(cv.getContext('2d')); return new THREE.CanvasTexture(cv); };
  const texBrilho = tx(c => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(170,210,255,.55)'); g.addColorStop(1, 'rgba(120,170,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
  const texAnel = tx(c => { const g = c.createRadialGradient(32, 32, 10, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.6, 'rgba(160,200,255,.25)'); g.addColorStop(.82, 'rgba(235,245,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
  const sprite = (tex, cor) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: cor || 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); s.visible = false; s.frustumCulled = false; scene.add(s); return s; };
  // emissor: cápsula curta de metal com miolo que acende
  const gPeca = new THREE.CylinderGeometry(.16, .22, .85, 10); gPeca.rotateX(Math.PI / 2);
  const gMiolo = new THREE.SphereGeometry(.13, 10, 8);
  const matPeca = (typeof Reflexo !== 'undefined' ? Reflexo.usar : m => m)(new THREE.MeshStandardMaterial({ color: 0x8d97a8, metalness: .85, roughness: .3 }), .6);

  // ---------- efeitos soltos no mundo ----------
  const ondas = Array.from({ length: 4 }, () => ({ sp: sprite(texAnel), t: 0, p: V(), d: V(), tam: 1, dur: .9 }));
  function onda(p, dir, tam = 1, dur = .9) { const o = ondas.find(x => x.t <= 0) || ondas[0]; o.t = 1; o.p.copy(p); o.d.copy(dir); o.tam = tam; o.dur = dur; }
  // risco de luz: cilindro fino e aditivo que some do rabo para a ponta
  const gRisco = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true); gRisco.translate(0, .5, 0);
  const riscos = Array.from({ length: 4 }, () => {
    const m = new THREE.Mesh(gRisco, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide,
      uniforms: { uA: { value: 0 }, uC: { value: new THREE.Color() } },
      vertexShader: 'varying float vY;void main(){vY=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform float uA;uniform vec3 uC;varying float vY;void main(){float a=uA*smoothstep(0.,1.,vY)*smoothstep(1.,.92,vY);gl_FragColor=vec4(mix(uC,vec3(1.),.45)*a,1.);}' }));
    m.visible = false; m.frustumCulled = false; scene.add(m); return { m, t: 0, dur: 1 };
  });
  const Yup = new THREE.Vector3(0, 1, 0), tA = V();
  function risco(a, b, cor, dur = .9, larg = 2.5) {
    const r = riscos.find(x => x.t <= 0) || riscos[0]; tA.copy(b).sub(a); const L = tA.length(); if (L < 1) return;
    r.m.position.copy(a); r.m.quaternion.setFromUnitVectors(Yup, tA.multiplyScalar(1 / L)); r.m.scale.set(larg, L, larg);
    r.m.material.uniforms.uC.value.set(cor || 0xa9c8ff); r.t = 1; r.dur = dur;
  }
  function efeitos(dt, cam) {
    for (const o of ondas) {
      if (o.t <= 0) { o.sp.visible = false; continue; }
      o.t = Math.max(0, o.t - dt / o.dur); const k = 1 - o.t;
      o.sp.position.copy(o.p).addScaledVector(o.d, (40 + 260 * k) * o.tam); o.sp.scale.setScalar((20 + 520 * k) * o.tam);
      o.sp.material.opacity = o.t * o.t; o.sp.visible = true;
    }
    for (const r of riscos) {
      if (r.t <= 0) { r.m.visible = false; continue; }
      r.t = Math.max(0, r.t - dt / r.dur); r.m.material.uniforms.uA.value = r.t * r.t * .9; r.m.visible = true;
    }
  }

  // ---------- uma bolha com seus emissores ----------
  // o: { esc (tamanho), lente (só a do jogador), som(tipo, v) chamado ao encaixar }
  function criar(o = {}) {
    const esc = o.esc || 1;
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uA: { value: 0 }, uT: { value: 0 }, uV: { value: 0 }, uTrem: { value: 0 } }, vertexShader: VS, fragmentShader: FS });
    const malha = new THREE.Mesh(gEsf, mat); malha.frustumCulled = false; malha.visible = false; malha.renderOrder = 5; scene.add(malha);
    // vagas no casco (locais, nariz em -z) e cantos da bolha onde os emissores ficam
    const SLOT = [V().set(-.5, .5, .9), V().set(.5, .5, .9), V().set(-.5, -.45, .9), V().set(.5, -.45, .9)];
    const DEST = [V().set(-6.2, 3.7, 0), V().set(6.2, 3.7, 0), V().set(-6.2, -3.7, 0), V().set(6.2, -3.7, 0)];
    const pecas = SLOT.map((s, i) => {
      const g = new THREE.Group(), corpo = new THREE.Mesh(gPeca, matPeca), mio = new THREE.Mesh(gMiolo, new THREE.MeshBasicMaterial({ color: 0x9fd0ff, transparent: true, fog: false }));
      mio.position.z = -.42; g.add(corpo, mio); g.visible = false; scene.add(g);
      return { g, mio, jato: sprite(texBrilho, 0xbfe0ff), L: s.clone(), VL: V(), alvo: 'slot', atraso: 0, k: 30, z: .6, ax: V(1, 0, 0), w: 0, rot: new THREE.Quaternion(), dentro: true, acc: 0, i };
    });
    // arcos de energia entre os emissores (anel 0-1-3-2-0), tremendo
    const ORD = [[0, 1], [1, 3], [3, 2], [2, 0]], NS = 10;
    const arcGeo = new THREE.BufferGeometry(); arcGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ORD.length * NS * 2 * 3), 3));
    const arcMat = new THREE.LineBasicMaterial({ color: 0xa9d4ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const arcos = new THREE.LineSegments(arcGeo, arcMat); arcos.frustumCulled = false; arcos.visible = false; scene.add(arcos);
    const faisca = sprite(texBrilho, 0xffffff); let faiscaT = 0;
    let a = 0, estouro = 0, modo = 'parado', tAbrir = 0, forma = 0, giro = 0, extra = 0, pronta = false, sumida = false;
    const qPrev = new THREE.Quaternion(), qInv = new THREE.Quaternion(), w = V(), T = V(), d = V(), pv = V(), pr = V(), c0 = V(), c1 = V(), mid = V(), ultP = V();
    let iniQ = false;
    function abrir() {
      modo = 'abrir'; tAbrir = 0; sumida = false;
      const ordem = [0, 1, 2, 3].sort(() => Math.random() - .5);
      ordem.forEach((idx, n) => {
        const p = pecas[idx]; p.alvo = 'dest'; p.atraso = n * rnd(.04, .12) + rnd(0, .06);
        p.k = rnd(26, 52); p.z = rnd(.35, .75); // rigidez e amortecimento sorteados: uns chegam secos, outros balançam
        if (p.dentro) { // impulso inicial: para fora do casco + um desvio aleatório (cada vez um caminho)
          p.VL.copy(SLOT[idx]).setZ(0).normalize().multiplyScalar(rnd(5, 9)).add(d.set(rnd(-2.5, 2.5), rnd(-2, 2), rnd(-4, 3)));
        }
        p.ax.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(); p.w = rnd(-7, 7);
      });
    }
    function fechar(atrasoExtra) {
      modo = 'fechar';
      const ordem = [0, 1, 2, 3].sort(() => Math.random() - .5);
      ordem.forEach((idx, n) => { const p = pecas[idx]; p.alvo = 'slot'; p.atraso = atrasoExtra + n * rnd(.05, .16); p.k = rnd(16, 30); p.z = rnd(.78, 1); });
    }
    // s: { dt, t, pos, q, nose, carga (<0 sem carga), hiper, frac, fp, cam }
    function atualizar(s) {
      const dt = Math.min(.05, s.dt); if (dt <= 0) return;
      mat.uniforms.uT.value = s.t;
      const quer = s.hiper || s.carga > 0;
      if (quer && (modo === 'parado' || modo === 'fechar')) abrir();
      else if (!quer && (modo === 'abrir' || modo === 'aberto')) { fechar(extra); extra = 0; }
      if (!iniQ) { qPrev.copy(s.q); iniQ = true; }
      qInv.copy(s.q).invert();
      tAbrir += dt; if (modo === 'aberto') giro += dt * .35;
      let noLugar = 0, guardadas = 0;
      for (const p of pecas) {
        if (sumida) { p.g.visible = false; p.jato.visible = false; continue; }
        if (p.dentro && p.alvo === 'slot') { p.g.visible = false; p.jato.visible = false; guardadas++; continue; }
        // INÉRCIA de rotação: a peça mantém a direção no mundo quando a nave vira (a mola puxa de volta)
        p.L.applyQuaternion(qPrev).applyQuaternion(qInv); p.VL.applyQuaternion(qPrev).applyQuaternion(qInv);
        if (p.alvo === 'dest') { T.copy(DEST[p.i]).applyAxisAngle(Za, Math.sin(giro + p.i) * .12).multiplyScalar(1 + .03 * Math.sin(s.t * 3 + p.i * 1.7)); }
        else T.copy(SLOT[p.i]);
        p.atraso -= dt; p.acc = 0;
        if (p.atraso <= 0 || !p.dentro) {
          if (p.atraso > 0) { /* ainda esperando: só deriva amortecida */ p.VL.multiplyScalar(Math.exp(-3 * dt)); p.L.addScaledVector(p.VL, dt); }
          else for (let k = 0; k < 2; k++) { // mola amortecida (2 subpassos)
            const h = dt / 2, c = 2 * p.z * Math.sqrt(p.k);
            d.copy(T).sub(p.L).multiplyScalar(p.k).addScaledVector(p.VL, -c); p.acc = Math.max(p.acc, d.length());
            p.VL.addScaledVector(d, h); p.L.addScaledVector(p.VL, h);
          }
          p.dentro = false;
        }
        if (p.dentro) { p.g.visible = false; p.jato.visible = false; continue; } // ainda na vaga, esperando a vez
        const dist = p.L.distanceTo(T), vel = p.VL.length();
        if (p.alvo === 'dest' && dist < 1.1) noLugar++;
        if (p.alvo === 'slot' && p.atraso <= 0 && dist < .14 && vel < 2.5) { // ENCAIXOU
          p.dentro = true; p.L.copy(SLOT[p.i]); p.VL.set(0, 0, 0); p.g.visible = false; p.jato.visible = false;
          faisca.position.copy(SLOT[p.i]).multiplyScalar(esc).applyQuaternion(s.q).add(s.pos); faiscaT = 1; if (o.som) o.som('encaixe', 1);
          guardadas++; continue;
        }
        // mundo: posição, giro (some ao chegar perto da vaga) e tamanho (sai/entra "de dentro" do casco)
        const sc = Utils.clamp(p.L.distanceTo(SLOT[p.i]) / 1.1, .3, 1);
        p.g.visible = true; p.g.position.copy(p.L).multiplyScalar(esc).applyQuaternion(s.q).add(s.pos); p.g.scale.setScalar(sc * esc);
        p.rot.setFromAxisAngle(p.ax, p.w * tAbrir * (p.alvo === 'slot' ? Utils.clamp(dist / 2, 0, 1) : 1));
        p.g.quaternion.copy(s.q).multiply(p.rot);
        p.mio.material.opacity = .35 + .65 * forma;
        const jt = Utils.clamp(p.acc / 90, 0, 1); // jatinho: acende quando a peça acelera
        p.jato.visible = jt > .05; if (p.jato.visible) { p.jato.position.copy(p.g.position); p.jato.scale.setScalar((.5 + jt * 1.4) * esc); p.jato.material.opacity = jt; }
      }
      qPrev.copy(s.q);
      if (modo === 'abrir' && !sumida && (noLugar === 4 || tAbrir > 1.8)) modo = 'aberto';
      if (modo === 'fechar' && (guardadas === 4 || sumida)) modo = 'parado';
      pronta = modo === 'aberto' || (modo === 'abrir' && noLugar === 4);
      // a casca cresce a partir das peças: força = fração das peças no lugar
      forma += ((sumida ? 0 : (modo === 'aberto' ? 1 : noLugar / 4)) - forma) * Math.min(1, 5 * dt);
      let alvo = 0, trem = 0;
      if (s.hiper) { alvo = .55 + .35 * s.frac; trem = Math.max(0, 1 - a * 2) * .5; }
      else if (s.carga > 0) { alvo = .55 * forma * (.6 + .4 * Math.sin(s.t * 31) * Math.sin(s.t * 13)); trem = 1; } // formando: tremula
      if (estouro > 0) { // saída: a casca se expande e some
        estouro = Math.max(0, estouro - dt / .55); const k = 1 - estouro;
        malha.scale.set(RX * (1 + 2.5 * k), RY * (1 + 2.5 * k), RZ * (1 + 1.5 * k)).multiplyScalar(esc); a = .9 * estouro;
      } else {
        a += (alvo - a) * Math.min(1, (alvo > a ? 4 : 8) * dt);
        const k = s.hiper ? 1 : .55 + .45 * forma;
        malha.scale.set(RX * k * esc, RY * k * esc, RZ * k * esc);
      }
      if (sumida) a = 0;
      malha.visible = a > .01;
      if (malha.visible || estouro > 0) { malha.position.copy(s.pos); /* centrada na nave */ malha.quaternion.copy(s.q); }
      mat.uniforms.uA.value = a * (s.fp ? .45 : 1); mat.uniforms.uV.value = s.frac || 0; mat.uniforms.uTrem.value = trem;
      // arcos: ligam peças vizinhas que já estão no lugar, com tremor elétrico
      const fa = (sumida ? 0 : forma) * (estouro > 0 ? estouro : 1);
      arcos.visible = fa > .03 && !s.fp;
      if (arcos.visible) {
        const P = arcGeo.attributes.position; let n = 0;
        for (const [i, j] of ORD) {
          c0.copy(pecas[i].L); c1.copy(pecas[j].L);
          for (let k = 0; k <= NS; k++) {
            const u = k / NS; mid.copy(c0).lerp(c1, u); const bojo = Math.sin(u * Math.PI);
            mid.x *= 1 + .14 * bojo; mid.y *= 1 + .2 * bojo; if (k > 0 && k < NS) mid.add(d.set(rnd(-.18, .18), rnd(-.18, .18), rnd(-.18, .18)));
            mid.multiplyScalar(esc).applyQuaternion(s.q).add(s.pos);
            if (k > 0) { P.setXYZ(n++, ultP.x, ultP.y, ultP.z); P.setXYZ(n++, mid.x, mid.y, mid.z); }
            ultP.copy(mid);
          }
        }
        P.needsUpdate = true; arcMat.opacity = .55 * fa * (.7 + .3 * Math.random());
      }
      if (faiscaT > 0) { faiscaT = Math.max(0, faiscaT - dt / .25); faisca.visible = true; faisca.scale.setScalar((.4 + 1.2 * (1 - faiscaT)) * esc); faisca.material.opacity = faiscaT; } else faisca.visible = false;
      // lente (só tem efeito com o Brilho ligado): centro e raio da bolha na tela
      if (o.lente && Brilho.ligado && s.cam) {
        const forca = s.hiper && !s.fp ? a : 0;
        if (forca > .02) {
          pv.copy(malha.position).project(s.cam);
          pr.set(RX * esc, 0, 0).applyQuaternion(s.cam.quaternion).add(malha.position).project(s.cam);
          const raio = Math.hypot((pr.x - pv.x) * s.cam.aspect, pr.y - pv.y) * .5;
          Brilho.lente(pv.x * .5 + .5, pv.y * .5 + .5, pv.z < 1 ? raio : 0, forca);
        } else Brilho.lente(0, 0, 0, 0);
      }
    }
    return {
      atualizar,
      // saída da dobra: estoura a bolha, solta a onda de choque à frente e as peças voltam (um pouco depois)
      estourar(nose, pos) { estouro = 1; extra = .3; if (pos) onda(pos, nose, esc); },
      // chegada vista de fora: aparece já aberta e estoura em seguida
      chegar(nose, pos) { sumida = false; for (const p of pecas) { p.L.copy(DEST[p.i]); p.VL.set(0, 0, 0); p.alvo = 'dest'; p.dentro = false; p.atraso = 0; p.k = 30; p.z = .6; p.ax.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(); p.w = rnd(-4, 4); } modo = 'aberto'; forma = 1; a = .8; this.estourar(nose, pos); },
      // partida vista de fora: a nave (com as peças) sai de cena num risco
      sumir() { sumida = true; a = 0; for (const p of pecas) { p.dentro = true; p.alvo = 'slot'; p.L.copy(SLOT[p.i]); p.VL.set(0, 0, 0); } modo = 'parado'; forma = 0; arcos.visible = false; malha.visible = false; },
      get alfa() { return a; }, get pronta() { return pronta; },
      get ocioso() { return modo === 'parado' && a < .01 && estouro <= 0 && faiscaT <= 0; },
      get modo() { return modo; },
      esconder() { malha.visible = arcos.visible = faisca.visible = false; for (const p of pecas) { p.g.visible = p.jato.visible = false; } },
    };
  }
  const Za = new THREE.Vector3(0, 0, 1);

  // a bolha do jogador
  const eu = criar({ lente: true, som: (tipo, v) => AudioFX.encaixe && AudioFX.encaixe(v, true) });
  return {
    criar, onda, risco,
    atualizar(s) { efeitos(s.dt, s.cam); eu.atualizar(s); },
    estourar(nose, pos) { eu.estourar(nose, pos); },
    get alfa() { return eu.alfa; }, get pronta() { return eu.pronta; }, get modo() { return eu.modo; },
  };
})();
