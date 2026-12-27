'use strict';
/* ============================================================
   MÓDULO: Bolha — a bolha de dobra (estilo Alcubierre) e os EMISSORES que a formam
   A hipervelocidade é justificada por um motor de dobra: a nave fica PARADA dentro de uma bolha de espaço plano;
   o espaço encolhe na frente e estica atrás. Por isso não há força G, a chama apaga e o tempo não dilata.
   - 4 emissores saem do casco (2 em cima, 2 embaixo) com jatinhos e cada um se divide em 3: as 12 peças formam um
     anel girando em volta da nave e a casca NASCE desse anel (cresce para o nariz e a cauda). Só entra em dobra com todas no lugar.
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
  const VS = `varying vec3 vN,vV,vP;varying float vZ;uniform float uT,uTrem;
void main(){vZ=position.z;vP=position;vec3 p=position;p*=1.+uTrem*.06*sin(uT*37.+position.z*9.+position.x*7.);
vec4 mv=modelViewMatrix*vec4(p,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}`;
  // A CASCA NASCE DAS PEÇAS: só existe numa cinta em volta do anel de emissores e cresce para o nariz e a cauda
  // (uForma 0→1), com uma frente de energia avançando, pontos quentes em cada peça (uNos) e filamentos de luz
  // correndo das peças para os polos.
  const FS = `varying vec3 vN,vV,vP;varying float vZ;uniform float uEs,uA,uT,uV,uForma,uNosA,uFase;uniform vec3 uNos[12];
void main(){float f=1.-abs(dot(vN,vV));f=pow(f,3.4);
float fr=smoothstep(.3,-.9,vZ); // z<0 é a frente (nariz): azulada; a traseira puxa para o violeta escuro
vec3 c=mix(vec3(.55,.3,.75),vec3(.6,.82,1.),fr);c=mix(c,mix(vec3(.85,.3,.08),vec3(1.,.72,.32),fr),uEs);
float onda=.5+.5*sin(vZ*9.-uT*(6.+uV*10.));
float lim=uForma*1.3,az=abs(vP.z);
float cinta=smoothstep(lim,lim-.25,az);
float frente=exp(-pow((az-lim+.12)/.07,2.))*smoothstep(.0,.05,uForma)*(1.-smoothstep(.9,1.,uForma));
float ang=atan(vP.y,vP.x);
float fil=pow(max(0.,cos(ang*12.-uFase)),30.)*cinta*(.35+.65*pow(.5+.5*sin(az*18.-uT*14.),3.));
float hot=0.;for(int i=0;i<12;i++){vec3 d=vP-uNos[i];hot+=exp(-dot(d,d)*90.);}
float a=uA*(f*(.55+.45*onda)*.42*cinta+fil*.22);
gl_FragColor=vec4(c*a+vec3(.72,.88,1.)*(hot*uNosA*.55+frente*uNosA*.35),1.);}`;
  const gEsf = new THREE.SphereGeometry(1, 48, 24);
  // textura de brilho redondo (jatos, faíscas) e de anel (onda de choque)
  const tx = (fn) => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; fn(cv.getContext('2d')); return new THREE.CanvasTexture(cv); };
  const texBrilho = tx(c => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(170,210,255,.55)'); g.addColorStop(1, 'rgba(120,170,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
  const texAnel = tx(c => { const g = c.createRadialGradient(32, 32, 10, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.6, 'rgba(160,200,255,.25)'); g.addColorStop(.82, 'rgba(235,245,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
  const sprite = (tex, cor) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: cor || 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); s.visible = false; s.frustumCulled = false; scene.add(s); return s; };
  // emissor: cápsula curta de metal com miolo que acende
  const gPeca = new THREE.CylinderGeometry(.16, .22, .85, 10); gPeca.rotateX(Math.PI / 2);
  const gMiolo = new THREE.SphereGeometry(.13, 10, 8);
  // chama do propulsor: cone com a base no bocal (z=0) e a ponta em +z (para trás da peça)
  const gChamaP = new THREE.ConeGeometry(.14, 1, 8, 1, true); gChamaP.translate(0, .5, 0); gChamaP.rotateX(Math.PI / 2);
  const matPeca = Reflexo.material('metal', 0x8d97a8, { envMapIntensity: .6, fog: true });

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
  // 4 emissores saem do casco; no meio do caminho cada um SE DIVIDE em 3 (12 peças), que se espalham num anel em
  // volta da nave e ficam GIRANDO ao redor dela. A casca nasce desse anel. Na volta, as 3 partes se juntam de novo
  // e o emissor inteiro encaixa no casco.
  // o: { esc (tamanho), lente (só a do jogador), som(tipo, v) chamado ao encaixar }
  function criar(o = {}) {
    const esc = o.esc || 1, N = 12, RAD = Math.PI / 180;
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uEs: { value: 0 }, uA: { value: 0 }, uT: { value: 0 }, uV: { value: 0 }, uTrem: { value: 0 }, uForma: { value: 0 }, uNosA: { value: 0 }, uFase: { value: 0 }, uNos: { value: Array.from({ length: N }, () => V().set(9, 9, 9)) } },
      vertexShader: VS, fragmentShader: FS });
    if (o.ambar) mat.uniforms.uEs.value = 1;
    const malha = new THREE.Mesh(gEsf, mat); malha.frustumCulled = false; malha.visible = false; malha.renderOrder = 5; scene.add(malha);
    // vagas no casco (locais, nariz em -z), ponto onde cada emissor se divide, e ângulo de cada peça no anel
    const SLOT = [V().set(-.5, .5, .9), V().set(.5, .5, .9), V().set(-.5, -.45, .9), V().set(.5, -.45, .9)];
    const SPLIT = [V().set(-3.2, 2.2, .4), V().set(3.2, 2.2, .4), V().set(-3.2, -2.2, .4), V().set(3.2, -2.2, .4)];
    const BASE = [135, 45, 225, 315];
    const pecas = [];
    for (let m = 0; m < 4; m++) for (let j = 0; j < 3; j++) {
      const g = new THREE.Group(), corpo = new THREE.Mesh(gPeca, matPeca), mio = new THREE.Mesh(gMiolo, new THREE.MeshBasicMaterial({ color: 0x9fd0ff, transparent: true, fog: false }));
      mio.position.z = -.42; g.add(corpo, mio); if (o.ambar) mio.material.color.set(0xffb455); g.visible = false; scene.add(g);
      // propulsor de verdade: chama saindo do bocal traseiro + brilho no bocal (filhos da peça: viram junto com ela)
      const chama = new THREE.Mesh(gChamaP, new THREE.MeshBasicMaterial({ color: 0x9cc8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }));
      chama.position.z = .43; chama.visible = false; g.add(chama);
      const jato = new THREE.Sprite(new THREE.SpriteMaterial({ map: texBrilho, color: 0xbfe0ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      if (o.ambar) { chama.material.color.set(0xffa040); jato.material.color.set(0xffc070); }
      jato.position.z = .45; jato.visible = false; g.add(jato);
      pecas.push({ g, mio, jato, chama, ori: new THREE.Quaternion(), accL: V(), oriOk: false, m, j, ang0: (BASE[m] + (j - 1) * 30) * RAD, L: SLOT[m].clone(), VL: V(), fase: 'slot', tF: 0, tSep: 0, atraso: 0, k: 30, z: .6, k2: 30, z2: .6, ax: V(1, 0, 0), w: 0, rot: new THREE.Quaternion(), dentro: true, acc: 0 });
    }
    const ANEL = pecas.map((p, i) => i).sort((x, y) => ((pecas[x].ang0 + 6.2832) % 6.2832) - ((pecas[y].ang0 + 6.2832) % 6.2832));
    // anel de energia ligando as peças vizinhas, seguindo a curva da bolha (não mais um quadrado)
    const NS = 6;
    const arcGeo = new THREE.BufferGeometry(); arcGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * NS * 2 * 3), 3));
    const arcMat = new THREE.LineBasicMaterial({ color: o.ambar ? 0xffb860 : 0xa9d4ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const arcos = new THREE.LineSegments(arcGeo, arcMat); arcos.frustumCulled = false; arcos.visible = false; scene.add(arcos);
    const faisca = sprite(texBrilho, 0xffffff); let faiscaT = 0;
    let a = 0, estouro = 0, modo = 'parado', tAbrir = 0, forma = 0, giro = 0, extra = 0, pronta = false, sumida = false;
    const qPrev = new THREE.Quaternion(), qInv = new THREE.Quaternion(), T = V(), d = V(), pv = V(), pr = V(), mid = V(), ultP = V();
    let iniQ = false; const posAnt = V(), velAnt = V(), velN = V(), aNave = V(); let iniP = false;
    const qT = new THREE.Quaternion(), Zm = new THREE.Vector3(0, 0, -1), dirA = V();
    const SG = o.giro || 1; // campo de proteção: gira ao contrário, num anel horizontal (em volta da nave, como um halo) e com as peças acesas
    const destDe = (p, t, out) => { const an = p.ang0 + giro, r = .97 + .02 * Math.sin(t * 3 + p.ang0 * 3); return o.plano ? out.set(RX * r * Math.cos(an), .5 * Math.sin(t * 2 + p.ang0 * 2), RZ * r * Math.sin(an)) : out.set(RX * r * Math.cos(an), RY * r * Math.sin(an), .25 * Math.sin(t * 2 + p.ang0 * 2)); };
    function abrir() {
      modo = 'abrir'; tAbrir = 0; sumida = false;
      const ordem = [0, 1, 2, 3].sort(() => Math.random() - .5);
      ordem.forEach((m, n) => {
        const atr = n * rnd(.04, .12) + rnd(0, .06), k = rnd(30, 55), z = rnd(.45, .8), tSep = rnd(.25, .45);
        d.copy(SLOT[m]).setZ(0).normalize().multiplyScalar(rnd(5, 9)).add(T.set(rnd(-2.5, 2.5), rnd(-2, 2), rnd(-4, 3))); // impulso: cada vez um caminho
        for (const p of pecas) if (p.m === m) {
          p.fase = 'junta'; p.tF = 0; p.tSep = tSep; p.atraso = atr; p.k = k; p.z = z;
          p.k2 = rnd(18, 42); p.z2 = rnd(.35, .8); // depois de dividir, cada parte tem sua própria mola: umas chegam secas, outras balançam
          if (p.dentro) p.VL.copy(d).add(T.set(rnd(-.3, .3), rnd(-.3, .3), rnd(-.3, .3)));
          p.ax.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(); p.w = rnd(-7, 7);
        }
      });
    }
    function fechar(atrasoExtra) {
      modo = 'fechar';
      for (const p of pecas) if (p.dentro) p.fase = 'slot'; // ainda esperava a vez de sair: fica. Antes ela saía sozinha depois e nunca voltava, e a proteção "fechando" para sempre não deixava a dobra se formar
      const ordem = [0, 1, 2, 3].sort(() => Math.random() - .5);
      ordem.forEach((m, n) => {
        const atr = atrasoExtra + n * rnd(.05, .16), k = rnd(16, 30), z = rnd(.8, 1), tSep = rnd(.4, .6);
        for (const p of pecas) if (p.m === m && !p.dentro) { p.fase = 'volta'; p.tF = 0; p.tSep = tSep + rnd(0, .08); p.atraso = atr; p.k = k; p.z = z; p.k2 = rnd(24, 40); p.z2 = rnd(.7, .95); }
      });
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
      // aceleração da nave (no referencial dela): fora da dobra as peças SENTEM o empurrão e ficam para trás;
      // dentro da bolha não há força G (a bolha move o espaço), então nada empurra
      if (!iniP) { posAnt.copy(s.pos); iniP = true; }
      velN.copy(s.pos).sub(posAnt).multiplyScalar(1 / dt); posAnt.copy(s.pos);
      aNave.copy(velN).sub(velAnt).multiplyScalar(1 / dt); velAnt.copy(velN);
      if (s.hiper || aNave.lengthSq() > 1e8) aNave.set(0, 0, 0); else { aNave.applyQuaternion(qInv); if (aNave.length() > 30) aNave.setLength(30); }
      tAbrir += dt; giro += SG * dt * (modo === 'aberto' ? .55 + .5 * (s.frac || 0) : modo === 'abrir' ? .3 : .15); // o anel de peças gira em volta da nave
      let noLugar = 0, guardadas = 0; const nos = mat.uniforms.uNos.value;
      for (let i = 0; i < N; i++) {
        const p = pecas[i]; nos[i].set(9, 9, 9);
        if (sumida || (p.dentro && p.fase === 'slot')) { p.g.visible = false; p.oriOk = false; if (!sumida) guardadas++; continue; }
        p.atraso -= dt;
        if (p.dentro && p.atraso > 0) { p.g.visible = false; continue; } // ainda na vaga, esperando a vez
        p.dentro = false;
        // INÉRCIA de rotação: a peça mantém a direção no mundo quando a nave vira (a mola puxa de volta)
        p.L.applyQuaternion(qPrev).applyQuaternion(qInv); p.VL.applyQuaternion(qPrev).applyQuaternion(qInv);
        if (p.atraso <= 0) p.tF += dt;
        // alvo: saindo → ponto de divisão → seu lugar no anel · voltando → junta as 3 partes → vaga no casco
        let k = p.k, z = p.z;
        if (p.fase === 'junta' && p.tF >= p.tSep) p.fase = 'dest';
        if (p.fase === 'volta' && p.tF >= p.tSep) p.fase = 'slot';
        if (p.fase === 'junta' || p.fase === 'volta') T.copy(SPLIT[p.m]).add(d.set((p.j - 1) * .18, 0, 0));
        else if (p.fase === 'dest') { destDe(p, s.t, T); k = p.k2; z = p.z2; }
        else { T.copy(SLOT[p.m]); k = p.k2; z = p.z2; }
        p.acc = 0;
        p.VL.addScaledVector(aNave, -dt * .35); // inércia linear: a nave acelera, a peça fica para trás
        if (p.atraso > 0) { p.VL.multiplyScalar(Math.exp(-3 * dt)); p.L.addScaledVector(p.VL, dt); }
        else for (let n = 0; n < 2; n++) { // o PROPULSOR da peça faz a força da mola amortecida (2 subpassos)
          const h = dt / 2, c = 2 * z * Math.sqrt(k);
          d.copy(T).sub(p.L).multiplyScalar(k).addScaledVector(p.VL, -c); p.acc = Math.max(p.acc, d.length()); p.accL.copy(d);
          p.VL.addScaledVector(d, h); p.L.addScaledVector(p.VL, h);
        }
        const dist = p.L.distanceTo(T), vel = p.VL.length();
        if (p.fase === 'dest' && dist < 1.2) noLugar++;
        if (p.fase === 'slot' && (dist < .14 && vel < 2.5 || p.tF > p.tSep + 1.6)) { // ENCAIXOU (ou já tentou demais: junto do Sol a inércia segurava a peça fora da vaga e a dobra nunca se formava)
          p.dentro = true; p.L.copy(SLOT[p.m]); p.VL.set(0, 0, 0); p.g.visible = false;
          if (p.j === 1) { faisca.position.copy(SLOT[p.m]).multiplyScalar(esc).applyQuaternion(s.q).add(s.pos); faiscaT = 1; if (o.som) o.som('encaixe', 1); }
          guardadas++; continue;
        }
        // mundo: posição, giro próprio (some ao chegar perto da vaga) e tamanho (sai/entra "de dentro" do casco)
        const sc = Utils.clamp(p.L.distanceTo(SLOT[p.m]) / 1.1, .3, 1) * .62;
        p.g.visible = true; p.g.position.copy(p.L).multiplyScalar(esc).applyQuaternion(s.q).add(s.pos); p.g.scale.setScalar(sc * esc);
        // orientação: com empuxo forte a peça APONTA o nariz para onde acelera (o bocal fica do lado oposto);
        // parada no anel, gira devagar sobre si mesma
        const jt = Utils.clamp(p.acc / 70, 0, 1);
        p.rot.setFromAxisAngle(p.ax, p.w * tAbrir * (p.fase === 'slot' ? Utils.clamp(dist / 2, 0, 1) : p.fase === 'dest' ? .35 : 1));
        let jt2 = jt;
        if (o.ativas && p.fase === 'dest') { // peça do campo de proteção: nariz na direção da órbita, propulsor aceso
          const an = p.ang0 + giro; dirA.set(-RX * Math.sin(an), 0, RZ * Math.cos(an)).multiplyScalar(SG).normalize(); qT.setFromUnitVectors(Zm, dirA); jt2 = .62;
        } else if (jt > .12) { dirA.copy(p.accL).normalize(); qT.setFromUnitVectors(Zm, dirA); } else qT.copy(p.rot);
        if (!p.oriOk) { p.ori.copy(qT); p.oriOk = true; } else p.ori.slerp(qT, Math.min(1, (jt2 > .12 ? 10 : 3) * dt));
        p.g.quaternion.copy(s.q).multiply(p.ori);
        p.mio.material.opacity = .35 + .65 * forma;
        // chama: comprimento e brilho seguem o empuxo, com tremulação
        const fl = jt2 * (.75 + .25 * Math.sin(s.t * 60 + i * 2.3));
        p.chama.visible = p.jato.visible = jt2 > .04;
        if (p.chama.visible) { p.chama.scale.set(1, 1, .3 + 2.6 * fl); p.chama.material.opacity = .85 * fl; p.jato.scale.setScalar(.5 + .9 * fl); p.jato.material.opacity = fl; }
        if (p.fase === 'dest') nos[i].set(p.L.x / RX, p.L.y / RY, p.L.z / RZ); // ponto quente na casca, onde a peça está
      }
      qPrev.copy(s.q);
      if (modo === 'abrir' && !sumida && (noLugar === N || tAbrir > 2.2)) modo = 'aberto';
      if (modo === 'fechar' && (guardadas === N || sumida)) modo = 'parado';
      pronta = modo === 'aberto' || (modo === 'abrir' && noLugar === N);
      // a casca cresce a partir das peças: avança conforme elas chegam ao anel
      forma += ((sumida ? 0 : (modo === 'aberto' ? 1 : modo === 'abrir' ? noLugar / N : 0)) - forma) * Math.min(1, (modo === 'fechar' ? 3 : 2.2) * dt);
      let alvo = 0, trem = 0;
      if (s.hiper) { alvo = .55 + .35 * s.frac; trem = Math.max(0, 1 - a * 2) * .5; }
      else if (s.carga > 0) { alvo = .6 * (.75 + .25 * Math.sin(s.t * 31) * Math.sin(s.t * 13)); trem = 1; } // formando: tremula
      if (estouro > 0) { // saída: a casca se expande e some
        estouro = Math.max(0, estouro - dt / .55); const k = 1 - estouro;
        malha.scale.set(RX * (1 + 2.5 * k), RY * (1 + 2.5 * k), RZ * (1 + 1.5 * k)).multiplyScalar(esc); a = .9 * estouro;
      } else {
        a += (alvo - a) * Math.min(1, (alvo > a ? 4 : 8) * dt);
        malha.scale.set(RX * esc, RY * esc, RZ * esc);
      }
      if (sumida) a = 0;
      const nosA = sumida ? 0 : Math.max(forma, modo === 'abrir' ? noLugar / N : 0) * (estouro > 0 ? estouro : 1);
      malha.visible = a > .01 || nosA > .02;
      if (malha.visible || estouro > 0) { malha.position.copy(s.pos); /* centrada na nave */ malha.quaternion.copy(s.q); }
      const un = mat.uniforms;
      un.uA.value = a * (s.fp ? .45 : 1); un.uV.value = s.frac || 0; un.uTrem.value = trem;
      un.uForma.value = estouro > 0 ? 1 : forma; un.uNosA.value = nosA * (s.fp ? .5 : 1); un.uFase.value = 12 * (giro + 15 * RAD);
      // anel de energia: liga peças vizinhas pela curva da bolha, com tremor elétrico
      const fa = (sumida ? 0 : forma) * (estouro > 0 ? estouro : 1);
      arcos.visible = fa > .03 && !s.fp;
      if (arcos.visible) {
        const P = arcGeo.attributes.position; let n = 0;
        for (let q = 0; q < N; q++) {
          const A = pecas[ANEL[q]].L, B = pecas[ANEL[(q + 1) % N]].L;
          for (let k = 0; k <= NS; k++) {
            mid.copy(A).lerp(B, k / NS); const e = Math.hypot(mid.x / RX, mid.y / RY);
            if (e > .2 && !o.plano) { mid.x *= .97 / e; mid.y *= .97 / e; } // puxa para a curva da bolha
            if (k > 0 && k < NS) mid.add(d.set(rnd(-.12, .12), rnd(-.12, .12), rnd(-.12, .12)));
            mid.multiplyScalar(esc).applyQuaternion(s.q); // medido DA NAVE: a posição no espaço (centenas de milhões de u perto da Lua) não cabe no float32 da placa, e o anel virava linhas soltas pulando pela tela
            if (k > 0) { P.setXYZ(n++, ultP.x, ultP.y, ultP.z); P.setXYZ(n++, mid.x, mid.y, mid.z); }
            ultP.copy(mid);
          }
        }
        arcos.position.copy(s.pos); P.needsUpdate = true; arcMat.opacity = .45 * fa * (.7 + .3 * Math.random());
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
      chegar(nose, pos) { sumida = false; for (const p of pecas) { destDe(p, 0, p.L); p.VL.set(0, 0, 0); p.fase = 'dest'; p.tF = 0; p.dentro = false; p.atraso = 0; p.k2 = 30; p.z2 = .6; p.ax.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(); p.w = rnd(-4, 4); } modo = 'aberto'; forma = 1; a = .8; this.estourar(nose, pos); },
      // partida vista de fora: a nave (com as peças) sai de cena num risco
      sumir() { sumida = true; a = 0; for (const p of pecas) { p.dentro = true; p.fase = 'slot'; p.L.copy(SLOT[p.m]); p.VL.set(0, 0, 0); } modo = 'parado'; forma = 0; arcos.visible = false; malha.visible = false; },
      escudo(k) { mat.uniforms.uEs.value += (k - mat.uniforms.uEs.value) * .15; },
      get alfa() { return a; }, get pronta() { return pronta; }, get forma() { return forma; },
      get ocioso() { return modo === 'parado' && a < .01 && estouro <= 0 && faiscaT <= 0; },
      get modo() { return modo; },
      esconder() { malha.visible = arcos.visible = faisca.visible = false; for (const p of pecas) p.g.visible = false; },
    };
  }
  const Za = new THREE.Vector3(0, 0, 1);

  // a bolha do jogador
  const eu = criar({ lente: true, som: (tipo, v) => AudioFX.encaixe && AudioFX.encaixe(v, true) });
  return {
    criar, onda, risco,
    atualizar(s) { efeitos(s.dt, s.cam); eu.atualizar(s); },
    estourar(nose, pos) { eu.estourar(nose, pos); },
    escudo(k) { eu.escudo(k); },
    get alfa() { return eu.alfa; }, get pronta() { return eu.pronta; }, get forma() { return eu.forma; }, get modo() { return eu.modo; },
  };
})();
