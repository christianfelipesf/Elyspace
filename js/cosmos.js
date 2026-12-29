'use strict';
/* ============================================================
   MÓDULO: Cosmos — sistema solar local, dobra espacial, asteroides,
   luas, planetas-anões, cinturões de asteroides e de Kuiper, satélites e estação em escala humana,
   meteoros, nebulosas, galáxias e estrelas distantes (os cometas de gelo ficam em Fenomenos)
   ============================================================ */
const Cosmos = (() => {
  const { scene, cam } = Cena;

  function telaRadial(cor) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); // núcleo quente
    gr.addColorStop(.22, cor);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }
  // Brilho distante dos planetas: calculado POR PIXEL (círculo perfeito e queda suave até zero na borda, em qualquer zoom).
  // Textura de gradiente esticada demais mostra a interpolação como contorno poligonal; a conta no shader não.
  const FAROL_VS = 'varying vec2 vUv;void main(){vUv=uv;vec4 mv=modelViewMatrix*vec4(0.,0.,0.,1.);vec2 sc=vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));mv.xy+=position.xy*sc;gl_Position=projectionMatrix*mv;}';
  const FAROL_FS = 'precision highp float;uniform vec3 uC;uniform float uO;varying vec2 vUv;void main(){float r=length(vUv-.5)*2.;if(r>=1.)discard;float a=pow(1.-r,2.6)*(1.-pow(r,6.));gl_FragColor=vec4(uC,.9*a*uO);}';
  // Granulação estelar compartilhada (multiplica a cor da estrela)
  function telaGranulo() {
    const s = 128, cv = document.createElement('canvas');
    cv.width = s; cv.height = s / 2;
    const g = cv.getContext('2d'), img = g.createImageData(s, s / 2), d = img.data;
    for (let y = 0; y < s / 2; y++) for (let x = 0; x < s; x++) {
      const a = x / s * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const f = Utils.vn(ca * 3 + 11, sa * 3 + y * .12) * .6 + Utils.vn(ca * 9 + 4, y * .3 + sa * 6) * .4;
      const v = 215 + Math.floor(f * 40), i = (y * s + x) * 4;
      d[i] = v; d[i + 1] = v; d[i + 2] = v; d[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return new THREE.CanvasTexture(cv);
  }
  // Lua com crateras
  // (céu em textura removido: agora são pontos de luz nítidos, sem borrão)
  // Planetas: cada tipo tem sua "geologia"
  function texPlaneta(seed, tipo) {
    // 512x256: faixas e continentes nítidos até voar rente à superfície.
    const w = 512, h = 256, cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const g = cv.getContext('2d'), img = g.createImageData(w, h), d = img.data;
    for (let y = 0; y < h; y++) {
      const lat = Math.abs(y / h - .5) * 2;
      for (let x = 0; x < w; x++) {
        const a = x / w * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        const i = (y * w + x) * 4;
        let r = 0, gg = 0, b = 0;
        const det = Utils.vn(ca * 8 + seed * 5, y * .32 + sa * 8); // granulação fina
        if (tipo === 'gas') {
          const f = Utils.vn(ca * 1.2 + seed, y * .3 + seed * 2) * .55 + Utils.vn(ca * 3 + seed * 3, y * .8) * .3 + det * .15;
          const p = Utils.clamp(f, 0, 1);
          r = 200 - p * 70; gg = 170 - p * 60; b = 140 - p * 50;
          const sx = x / w - .68, sy = y / h - .62; // mancha como a de Júpiter
          if (sx * sx + sy * sy < .004) { r = 205; gg = 95; b = 60; }
        } else if (tipo === 'lava') {
          const c = Math.abs(Utils.vn(ca * 3 + seed, sa * 3 + y * .09) * 2 - 1);
          const c2 = Math.abs(Utils.vn(ca * 7 + seed * 3, sa * 7 + y * .22) * 2 - 1);
          if (c < .09 || c2 < .04) { r = 255; gg = 120 + Math.min(c, c2) * 900; b = 25; }
          else { r = 32 + c * 55 + det * 20; gg = 11 + det * 8; b = 10; }
        } else if (lat > .82) { r = 232; gg = 240; b = 247; } // calota polar em rochosos
        else if (tipo === 'gelo') {
          const f = Utils.vn(ca * 2 + seed, sa * 2 + y * .07) * .8 + det * .2;
          r = 200 + f * 55; gg = 222 + f * 33; b = 240;
        } else if (tipo === 'deserto') {
          const f = Utils.vn(ca * 2.4 + seed, sa * 2.4 + y * .08) * .8 + det * .2;
          const cint = 1 - Math.abs(lat - .25) * 1.6; // cinturão quente
          r = 185 + f * 55 + cint * 15; gg = 145 + f * 40; b = 92 + f * 28 - cint * 10;
        } else { // oceano: mar + continentes
          const f = Utils.vn(ca * 1.6 + seed, sa * 1.6 + y * .05) * .55 + Utils.vn(ca * 4 + seed * 2, y * .12) * .3 + det * .15;
          if (f < .5 - lat * .05) { const p = Utils.clamp((.5 - f) * 3.5, 0, 1); r = 12 + 22 * (1 - p); gg = 62 + 70 * (1 - p); b = 138 + 70 * (1 - p); }
          else if (lat > .85) { r = 235; gg = 242; b = 248; }
          else { const s = Utils.vn(ca * 2 + 40 + seed, sa * 2 + y * .06); r = 55 + f * 110 + s * 60; gg = 112 + f * 40 + s * 20; b = 42 + s * 15; }
        }
        d[i] = r; d[i + 1] = gg; d[i + 2] = b; d[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    return new THREE.CanvasTexture(cv);
  }

  // Relevo 3D nos planetas: desloca os vértices da esfera com ruído,
  // como o terreno da Terra (montanhas, vales, crateras). Dá para voar rente e encostar.
  function relevoGeo(geo, tam, seed, tipo) {
    const posA = geo.attributes.position, n = posA.count, cores = new Float32Array(n * 3);
    const v = new THREE.Vector3();
    const amp = tipo === 'gas' ? .03 : tipo === 'lava' ? .1 : .08;
    const mar = tipo === 'oceano';
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(posA, i).normalize();
      const f = Utils.vn(v.x * 2.5 + seed, v.y * 2.5 + v.z * 2.2 + seed * .7) * .62
        + Utils.vn(v.x * 6 + seed * 2, (v.y + v.z) * 6 + seed) * .38;
      const h = (f - .5) * 2;
      v.multiplyScalar(tam * (1 + h * amp));
      posA.setXYZ(i, v.x, v.y, v.z);
      let r = 1, g = 1, b = 1;
      if (mar && h < -.12) { r = .72; g = .85; b = 1; } // mar fundo
      else if (h > .38) { r = 1.12; g = 1.1; b = 1.08; } // picos nevados
      else if (h < -.3) { r = .85; g = .88; b = .92; } // baixadas
      cores[i * 3] = r; cores[i * 3 + 1] = g; cores[i * 3 + 2] = b;
    }
    posA.needsUpdate = true;
    geo.setAttribute('color', new THREE.BufferAttribute(cores, 3));
    geo.computeVertexNormals(); // normais reais: o sol direcional acerta o terminador
  }
  function visAlvo(dia, prof) { return Math.max(1 - dia, prof); } // astros só à noite; no espaço, sempre
  // Céu real: milhares de estrelas nítidas em 3 camadas de brilho,
  // com metade dos pontos grudados na faixa da Via Láctea (segue a câmera).
  const ceuProfundo = new THREE.Group();
  const camadasEstrelas = [];
  // RELATIVIDADE NO CÉU (abaixo da luz): ver Relat (utils.js) — estrelas, Sol, planetas, luas e anéis usam o mesmo efeito.
  function camadaEstrelas(qtd, tamanho, brMin, brMax, faixa) {
    const pos = new Float32Array(qtd * 3), cor = new Float32Array(qtd * 3);
    const nl = Math.hypot(.32, 1, .28), nx = .32 / nl, ny = 1 / nl, nz = .28 / nl;
    for (let i = 0; i < qtd; i++) {
      const u = Math.random() * 2 - 1, a = Math.random() * 6.283, s = Math.sqrt(1 - u * u);
      let x = s * Math.cos(a), y = u, z = s * Math.sin(a);
      if (faixa && i % 2 === 0) { // gruda no plano galáctico
        const d = x * nx + y * ny + z * nz, q = 1 - (.03 + Math.random() * .12);
        x -= nx * d * q; y -= ny * d * q; z -= nz * d * q;
        const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l;
      }
      const R = 80000, j = i * 3;
      pos[j] = x * R; pos[j + 1] = y * R; pos[j + 2] = z * R;
      const br = brMin + Math.random() * (brMax - brMin), t = Math.random();
      let r = 1, g = 1, bl = 1;
      if (t < .12) { r = 1; g = .8; bl = .62; } // quente
      else if (t < .38) { r = .76; g = .85; bl = 1; } // azulada
      cor[j] = r * br; cor[j + 1] = g * br; cor[j + 2] = bl * br;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(cor, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({
      size: tamanho, sizeAttenuation: false, vertexColors: true,
      transparent: true, opacity: 0, fog: false, depthWrite: false, blending: THREE.AdditiveBlending }));
    pts.frustumCulled = false; pts.renderOrder = -90; Relat.pronto(pts.material); Cintila.em(pts.material, true);
    ceuProfundo.add(pts); camadasEstrelas.push(pts);
  }
  const kE = Cena.ultra ? 1 : 0; // ultra: céu bem mais rico (estrelas fracas e Via Láctea mais densa)
  camadaEstrelas(2200 + kE * 4800, 1.5, .35, .7, true);
  camadaEstrelas(700 + kE * 900, 2.2, .6, .95, true);
  camadaEstrelas(150 + kE * 90, 3, .9, 1, false);
  scene.add(ceuProfundo);

  const texGranulo = telaGranulo();
  // Sistemas estelares (posições determinísticas)
  const NOMES = ['Kepler', 'Trappist', 'Cygnus', 'Lyra', 'Vega', 'Órion', 'Hélios', 'Éridanus'];
  const COR_ESTRELA = [0x9fc5ff, 0xffe9a8, 0xffb36b, 0xff8a5c, 0xffffff];
  // Sistemas leves: só 3 parâmetros (cor da estrela, nº de planetas, chance de anel nos gigantes).
  const SIS_LEVES = [{ cor: 0x9fc5ff, planetas: 3, aneis: .5 }, { cor: 0xffe9a8, planetas: 2, aneis: 0 }, { cor: 0xff8a5c, planetas: 4, aneis: .7 }, { cor: 0xffffff, planetas: 3, aneis: .3 }, { cor: 0xffb36b, planetas: 2, aneis: 1 }];
  const sistemas = [];
  const grupo = new THREE.Group(); scene.add(grupo);
  // Centro do sistema local: o CENTRO DA TERRA. Os planetas orbitam no plano
  // dela, cercando o globo por todos os lados — nunca amontoados em cima.
  const CENTRO = new THREE.Vector3(0, Config.mar * Config.bloco - Config.terraR, 0);

  // LOD geométrico: esfera rica de perto, simples de longe (troca no atualizar).
  // Uma única malha por planeta (sem troca de LOD): o que se vê de longe é
  // o mesmo corpo de perto — nada de "virar outro" ao aproximar. O detalhe
  // acompanha o tamanho do mundo (gigantes têm mais segmentos).
  function geoPlaneta(tam, seed, tipo) {
    const w = Math.min(64, Math.max(14, Math.round(tam / 90) + 14));
    const g = new THREE.SphereGeometry(tam, w, Math.max(10, Math.round(w * 2 / 3)));
    relevoGeo(g, tam, seed, tipo);
    return g;
  }
  function novoPlaneta(tipo, tam, seed, comAnel, atmoCor, nome) {
    const { mesh, casca, fis, solU, S } = Planetas.criar(nome, tipo === 'lua' ? 'lua' : tipo, seed, tam, atmoCor);
    grupo.add(mesh, casca);
    if (comAnel) { // Saturno: disco fino com faixas + divisão de Cassini
      const sat = nome === 'Saturno', a = k => sat ? .5 : Utils.vn(seed * 1.37 + k * 19.7 + 3, k * 7.3 + seed * .61) * 1.6 - .3, lim = (k, x, y) => x + (y - x) * Utils.clamp(a(k), 0, 1); // nos outros mundos o anel também é sorteado: largura, cor e inclinação
      const ri = tam * (sat ? 1.35 : lim(1, 1.3, 1.75)), ro = sat ? tam * 2.3 : ri * lim(2, 1.12, 1.8);
      const cA = sat ? new THREE.Color(.93, .82, .62) : new THREE.Color().setHSL(((a(3) * 1.7) % 1 + 1) % 1, lim(4, .1, .6), lim(5, .55, .78)), anel = Discos.anel({ R: tam, ri, ro, cor: cA, sol: solU, tipo: sat ? 1 : 0, sem: seed, vis: mesh.material.uniforms ? mesh.material.uniforms.uVis : null });
      mesh.add(anel); anel.rotation.x = sat ? 1.2 : lim(6, .5, 1.75); if (!sat) anel.rotation.y = lim(7, -.5, .5); Discos.sombra(mesh, anel, ri, ro, sat ? .72 : .5);
    }
    const farol = new THREE.Sprite(Relat.shader(new THREE.ShaderMaterial({ vertexShader: FAROL_VS, fragmentShader: FAROL_FS, transparent: true, depthWrite: false,
      uniforms: { uC: { value: new THREE.Color(atmoCor || 0xffffff).lerp(new THREE.Color(1, 1, 1), .45) }, uO: { value: .45 } } }), 'farol'));
    farol.scale.set(tam * 10, tam * 10, 1); grupo.add(farol);
    return { mesh, farol, casca, fis, surf: tam, solU, especie: S ? S.especie : '' };
  }
  // Cor da atmosfera por tipo: cada mundo tem seu céu.
  const atmoDe = (nome, tipo, seed, tam) => { const S = Mundos.sortear(nome, tipo, seed, tam); return S && S.atmo || ATMO_TIPO[tipo] || 0x6fb7ff; }; // nos mundos sorteados, a cor do céu vem da semente
  function novaLua(nome, seed, r) { const { mesh, solU } = Planetas.criar(nome, 'lua', seed, r, 0x9aa0ad, true); grupo.add(mesh); return { mesh, solU }; }
  const ATMO_TIPO = { lua: 0x9aa0ad, deserto: 0xe0a45e, gas: 0xd8a05e, gelo: 0x7fd4ff, oceano: 0x3fa9ff, lava: 0xff5a26 };

  // Sistema solar HELIOCÊNTRICO: os planetas orbitam o Sol (a Terra fica parada no centro do jogo — a órbita dela é lenta
  // demais para se notar). DIÂMETROS em proporção real (Terra R 14400 u). O Sol está a 1 UA = 215 raios solares (0,53° no
  // céu, como na vida real); as órbitas internas seguem as UA reais e as de fora são comprimidas, mantendo a ordem:
  // Mercúrio → Vênus → Terra → Marte → cinturão (Ceres) → Júpiter → Saturno → Urano → Netuno → Kuiper (Plutão, Éris).
  // ua: raio da órbita em UA do jogo · inc: inclinação da órbita (graus). A Lua orbita a Terra na distância real (60 raios).
  // luas: [nome, diâmetro km, distância em raios do planeta, cor]. Luas minúsculas (Fobos, Deimos) ganham tamanho mínimo para serem vistas.
  const KU = Config.kmU, UA = Config.solDist;
  const LOCAIS = [
    { nome: 'Lua', tipo: 'lua', diam: 3474, terra: 384400 * KU, inc: 5, atmo: 0x9aa0ad },
    { nome: 'Mercúrio', tipo: 'deserto', diam: 4879, ua: .387, inc: 7, atmo: 0xc9a06a },
    { nome: 'Vênus', tipo: 'gas', diam: 12104, ua: .723, inc: 3.4, atmo: 0xe8c25a },
    { nome: 'Marte', tipo: 'deserto', diam: 6779, ua: 1.38, inc: 1.9, atmo: 0xff7a3c, luas: [['Fobos', 22, 2.2, 0x8a7a6a], ['Deimos', 12, 3.4, 0x9a8a78]] },
    { nome: 'Ceres', tipo: 'lua', diam: 940, ua: 1.7, inc: 10, atmo: 0x9a9a9a },
    { nome: 'Júpiter', tipo: 'gas', diam: 139820, ua: 2.05, inc: 1.3, atmo: 0xe09a4e, anelFino: [1.4, 1.72, '170,150,130', .1],
      luas: [['Io', 3643, 2.2, 0xe8d27a], ['Europa', 3122, 3, 0xd9cdb8], ['Ganimedes', 5268, 4.2, 0x9c9184], ['Calisto', 4821, 6, 0x6e6458]] },
    { nome: 'Saturno', tipo: 'gas', diam: 116460, ua: 2.4, inc: 2.5, anel: true, atmo: 0xe8cf8a, luas: [['Reia', 1527, 3.2, 0xc8c4bc], ['Titã', 5150, 5.5, 0xd8a24a]] },
    { nome: 'Urano', tipo: 'gelo', diam: 50724, ua: 2.75, inc: .8, atmo: 0x7fd4ff, anelFino: [1.6, 2.0, '120,150,170', .2], inclina: 1.71,
      luas: [['Titânia', 1577, 3.4, 0xbdb3aa], ['Oberon', 1523, 4.5, 0xa89c92]] },
    { nome: 'Netuno', tipo: 'gelo', diam: 49244, ua: 3.05, inc: 1.8, atmo: 0x4e7dff, anelFino: [1.7, 2.1, '110,130,170', .12], luas: [['Tritão', 2707, 4, 0xd7c8c0]] },
    { nome: 'Plutão', tipo: 'gelo', diam: 2377, ua: 3.35, inc: 17, atmo: 0xd9c3a5, luas: [['Caronte', 1212, 16, 0x9a948e]] },
    { nome: 'Éris', tipo: 'gelo', diam: 2326, ua: 3.6, inc: 25, atmo: 0xe8e8f0, luas: [['Disnomia', 700, 30, 0x7c7a78]] },
  ];
  // Plano da eclíptica, em coordenadas "sem a rotação do dia" relativas ao centro da Terra (o mundo = CENTRO + qDia·local):
  // EA aponta da Terra para o Sol, EB completa o plano (inclinado em relação ao equador), EN é a normal.
  const EA = Espaco.S0.clone(), EB = new THREE.Vector3().crossVectors(Espaco.EIXO, EA).normalize();
  EB.multiplyScalar(Math.cos(.2)).addScaledVector(Espaco.EIXO, Math.sin(.2)).addScaledVector(EA, -EB.dot(EA)).normalize();
  const EN = new THREE.Vector3().crossVectors(EA, EB).normalize(), SOL_L = EA.clone().multiplyScalar(UA); // Sol no referencial local
  const qPlano = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(EA, EN, new THREE.Vector3().crossVectors(EA, EN))); // local do plano: x=EA, y=EN, z=EA×EN (±EB: base destra, senão o quatérnion sai torto)
  const _hl = new THREE.Vector3(), _hl2 = new THREE.Vector3(), ZERO = new THREE.Vector3();
  function orbitaLocal(r, ang, inc, centro, out) { // ponto da órbita circular (ang=0: lado oposto ao Sol), em coordenadas locais
    const c = Math.cos(ang), sn = Math.sin(ang);
    return out.copy(centro).addScaledVector(EA, -c * r).addScaledVector(EB, sn * r).addScaledVector(EN, sn * r * Math.sin(inc));
  }
  const paraMundo = (local, out) => out.copy(local).applyQuaternion(Espaco.qDia).add(CENTRO);
  const sysLocal = { nome: 'Solar', pos: CENTRO.clone(), estrela: null, glow: null, rEst: 0, planetas: [], descoberto: false };
  LOCAIS.forEach((L, k) => {
    const tam = L.diam / 2 * KU, orbR = L.terra || L.ua * UA;
    const { mesh, farol, casca, fis, surf, solU } = novoPlaneta(L.tipo, tam, 1000 + k * 37, L.anel, L.atmo, L.nome);
    // Órbitas lentas como as reais (no máx. ~25 u/s): o mundo continua lá quando você volta e dá para pousar.
    // atmoR = topo da atmosfera fina; gravR curto com borda suave: passar ao lado não captura o foguete.
    const atmoR = fis.atmoR;
    const pl = { mesh, farol, casca, surf, atmoR, atmoCor: L.atmo, gravR: atmoR * 1.3, orbR, ang: k ? 1 + (k * 2.39996) % 4.3 : 2, vel: 25 / orbR, tamanho: tam, tipo: L.tipo, nome: L.nome, luas: [],
      inc: (L.inc || 0) * Math.PI / 180, emTerra: !!L.terra };
    if (L.anelFino) { const [ri, ro, rgb, op] = L.anelFino, a = Discos.anel({ R: tam, ri: tam * ri, ro: tam * ro, cor: 'rgb(' + rgb + ')', sol: solU, tipo: 2, sem: 3 + k * 5, op: Math.min(1, op * 3.2), vis: mesh.material.uniforms.uVis }); mesh.add(a); a.rotation.x = Math.PI / 2 + (L.inclina ? 0 : .05); } // anéis tênues (Júpiter, Urano, Netuno)
    if (L.inclina) mesh.rotation.z = L.inclina; // Urano "deitado": anéis e luas giram na vertical
    for (const [nm, dkm, dist, cor] of L.luas || []) {
      const r = Math.max(10, dkm / 2 * KU), { mesh: lm, solU: sl } = novaLua(nm, dkm, r);
      pl.luas.push({ nome: nm, mesh: lm, solU: sl, r, dist: tam * dist, ang: Math.random() * 6.283, vel: Math.min(.9 / Math.pow(dist, 1.5) * .05, 25 / (tam * dist)), /* no máx. 25 u/s, como os planetas: dá para voar rente */ inclina: L.inclina || 0 });
    }
    Object.assign(pl, fis, { R: tam, solU, v: new THREE.Vector3(), _p0: new THREE.Vector3() });
    sysLocal.planetas.push(pl);
  });
  sistemas.push(sysLocal);
  // O Sol é um corpo de verdade: tem posição, gravidade e pode ser visitado (cuidado com o calor!)
  const sol = Object.assign({ nome: 'Sol', mesh: Espaco.solMesh, R: Espaco.RSOL, tamanho: Espaco.RSOL, atmoCor: 0xffb050, sol: true, v: Espaco.solV },
    Planetas.fisica('Sol', 'lava', Espaco.RSOL));

  // Sistemas distantes: estrelas de verdade (dezenas de vezes maiores que a Terra) com planetas em escala
  // (rochosos do tamanho da Terra, gigantes do tamanho de Júpiter), bem além de Éris.
  const OCEANOS = { Kepler0: 1, Trappist2: 1 }; // Kepler b e Trappist d: mundos cobertos de água
  const TAM_TIPO = { oceano: [10800, 24000], deserto: [6600, 21000], lava: [7200, 21600], gelo: [10200, 25200], vivo: [10200, 22800], gas: [60000, 108000] }, SORTE = ['vivo', 'deserto', 'gelo', 'vivo', 'lava', 'gas', 'deserto', 'gelo', 'oceano', 'gas'];
  for (let i = 1; i < Config.nSistemas; i++) {
    const h = k => Utils.hash(i * 31 + k, 777);
    const ang = i / Config.nSistemas * Math.PI * 2 + h(1) * .7;
    const raio = (1050000000 + h(2) * 450000000) * Config.KD; // 1050–1500 M u: bem além de Éris (≈ 279 M). Na dobra interestelar (2,5× mais veloz) leva ~25–35 s. Nos textos, 300 M u ≈ 3 anos-luz (ficção)
    const pos = new THREE.Vector3(Math.cos(ang) * raio, (h(3) - .5) * 48000000 * Config.KD, Math.sin(ang) * raio);
    const PS = SIS_LEVES[(i - 1) % SIS_LEVES.length], cor = PS.cor, rEst = (114000 + h(4) * 126000) * Config.KD;
    const estrela = new THREE.Mesh(new THREE.SphereGeometry(rEst, 40, 26),
      Sol.vestir(new THREE.MeshBasicMaterial({ color: cor, map: texGranulo, fog: false, transparent: true })));
    estrela.position.copy(pos); grupo.add(estrela);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: telaRadial('rgba(255,240,210,.9)'), transparent: true, fog: false, depthWrite: false, opacity: .9 }));
    glow.scale.set(rEst * 6, rEst * 6, 1); glow.position.copy(pos); grupo.add(glow);
    let bin = null; // sistemas BINÁRIOS: Lyra (i = 3), companheira alaranjada e afastada; Vega (i = 4), par azul e âmbar bem apertado e veloz
    const BIN = { 3: { k: .72, sep: 26, w: .0009, c: 0xffb06b, gl: 'rgba(255,190,130,.9)' }, 4: { k: .9, sep: 9, w: .0042, c: 0xffa54a, gl: 'rgba(255,175,100,.9)' } }[i];
    if (BIN) {
      const r2 = rEst * BIN.k, m2 = new THREE.Mesh(new THREE.SphereGeometry(r2, 32, 20), Sol.vestir(new THREE.MeshBasicMaterial({ color: BIN.c, map: texGranulo, fog: false, transparent: true })));
      const g2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: telaRadial(BIN.gl), transparent: true, fog: false, depthWrite: false, opacity: .9 }));
      grupo.add(m2, g2); bin = { mesh: m2, glow: g2, r2, sep: rEst * BIN.sep, w: BIN.w, ang: 0, pos: pos.clone() };
    }
    const planetas = [];
    const npl = PS.planetas;
    let orb = rEst * (130 + h(5) * 100) / 1.4; // 1º planeta a 130–230 raios da estrela (Mercúrio ≈ 83, Terra ≈ 215): a estrela fica ~0,5° no céu, como o Sol
    for (let k = 0; k < npl; k++) {
      const tipo = OCEANOS[NOMES[i] + k] ? 'oceano' : SORTE[Math.floor(h(6 + k) * SORTE.length)], fx = TAM_TIPO[tipo];
      const tam = (fx[0] + h(10 + k) * (fx[1] - fx[0])) * Config.K;
      orb *= 1.4 + h(20 + k) * .25; // órbitas espaçadas em progressão geométrica, como no Sistema Solar
      const sm = i * 331 + k * 57 + 11, atmo = atmoDe('', tipo, sm, tam), { mesh, farol, casca, fis, surf, solU, especie } = novoPlaneta(tipo, tam, sm, (tipo === 'gas' || tipo === 'gelo') && h(70 + k) < PS.aneis, atmo, '');
      const atmoR = fis.atmoR;
      const pl = { mesh, farol, casca, surf, especie, atmoR, atmoCor: atmo, gravR: atmoR * 1.3, orbR: orb, ang: h(30 + k) * 6.28, vel: .02 / Math.sqrt(orb), tamanho: tam, tipo, nome: NOMES[i] + ' ' + 'bcde'[k], sistema: NOMES[i], yOff: (h(80 + k) - .5) * 6000 * Config.KD, luas: [] };
      if (h(50 + k) > .45) { // lua com crateras
        const r = tam * (.12 + h(62 + k) * .14), { mesh: lua, solU: sl } = novaLua('', i * 97 + k * 11, r);
        pl.luas.push({ nome: '', mesh: lua, solU: sl, r, dist: tam * (2 + h(63 + k)), ang: h(60 + k) * 6.28, vel: (15 + h(61 + k) * 10) / (tam * 3), inclina: 0 });
      }
      Object.assign(pl, fis, { R: tam, solU, v: new THREE.Vector3(), _p0: new THREE.Vector3() });
      planetas.push(pl);
    }
    sistemas.push({ nome: NOMES[i], pos, estrela, glow, rEst, planetas, descoberto: false, bin, entrada: Math.min(...planetas.map(p => p.orbR)) * .7 });
  }
  // PLANETA ERRANTE: um mundo gelado sem estrela, sozinho no vazio (escuro; só aparece de perto e pelo radar)
  if (Config.errante) {
    const pos = new THREE.Vector3(Math.cos(.35) * 8.4e8, 1.8e7, Math.sin(.35) * 8.4e8).multiplyScalar(Config.KD), tam = 19500 * Config.K, atmo = 0x8fb4d9;
    const { mesh, farol, casca, fis, surf, solU } = novoPlaneta('gelo', tam, 4242, false, atmo, '');
    const pl = { mesh, farol, casca, surf, atmoR: fis.atmoR, atmoCor: atmo, gravR: fis.atmoR * 1.3, orbR: 0, ang: 0, vel: 0, tamanho: tam, tipo: 'gelo', nome: 'Errante', sistema: 'Errante', yOff: 0, luas: [] };
    Object.assign(pl, fis, { R: tam, solU, v: new THREE.Vector3(), _p0: new THREE.Vector3(), escuro: .06, especie: 'mundo sem estrela · a vida brilha no escuro' }); mesh.material.uniforms.uLz.value = .06; mesh.material.uniforms.uBr.value = 1;
    sistemas.push({ nome: 'Errante', pos, estrela: null, glow: null, rEst: 0, planetas: [pl], descoberto: false, rotulo: true, raioFix: 1.2e8 * Config.KD, entrada: tam * 9 });
  }

  // Cinturões (de asteroides, entre Marte e Júpiter; de Kuiper, de gelo, além de Netuno) em volta do Sol.
  // São enormes e, como os reais, quase vazios: de longe aparecem como uma faixa de poeira tênue; ao entrar na faixa,
  // as rochas mais próximas são geradas em volta da nave (sempre as mesmas no mesmo lugar) e têm colisão.
  // Coordenadas do campo: plano da eclíptica centrado no Sol (x, z no plano; y = altura).
  function telaPoeira(rgb) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 4; const g = c.getContext('2d');
    for (let x = 0; x < 256; x++) { const t = x / 256, b = Math.sin(t * Math.PI) * (.55 + .45 * Utils.vn(t * 40, 3)); g.fillStyle = 'rgba(' + rgb + ',' + (b * .5).toFixed(3) + ')'; g.fillRect(x, 0, 1, 4); }
    return new THREE.CanvasTexture(c);
  }
  const _corIni = new THREE.Color(.5, .5, .5);
  function criarCampo(o) {
    const g = new THREE.Group(); g.matrixAutoUpdate = false; grupo.add(g);
    const faixa = new THREE.Mesh(new THREE.RingGeometry(o.r1, o.r2, 160, 1), new THREE.MeshBasicMaterial({ map: telaPoeira(o.poeira), transparent: true, side: THREE.DoubleSide, fog: false, depthWrite: false, opacity: .5 }));
    { const uvA = faixa.geometry.attributes.uv, psA = faixa.geometry.attributes.position; for (let i = 0; i < uvA.count; i++) uvA.setX(i, (Math.hypot(psA.array[i * 3], psA.array[i * 3 + 1]) - o.r1) / (o.r2 - o.r1)); }
    faixa.rotation.x = -Math.PI / 2; g.add(faixa);
    const im = new THREE.InstancedMesh(o.geo, new THREE.MeshLambertMaterial({ color: 0xffffff, fog: false, transparent: true }), o.max);
    im.frustumCulled = false; g.add(im);
    for (let i = 0; i < o.max; i++) im.setColorAt(i, _corIni); // cria as cores por instância antes do 1º desenho
    im.count = 0;
    const c = { nome: o.nome, g, faixa, im, n: 0, x: new Float32Array(o.max), y: new Float32Array(o.max), z: new Float32Array(o.max), r: new Float32Array(o.max),
      r1: o.r1, r2: o.r2, h: o.h, celula: '', o, inv: new THREE.Matrix4() };
    c.paraLocal = (p, out) => out.copy(p).applyMatrix4(c.inv);
    c.paraMundo = (p, out) => out.copy(p).applyMatrix4(g.matrix);
    return c;
  }
  const geoRocha = new THREE.DodecahedronGeometry(1, 0), geoGelo = new THREE.IcosahedronGeometry(1, 0);
  const campos = [
    criarCampo({ nome: 'asteroides', r1: 1.55 * UA, r2: 1.85 * UA, h: 5000, cel: 5000, por: 3, tam: [10, 140], geo: geoRocha, max: 360, poeira: '150,130,110',
      cor: (c, f) => c.setHSL(.07 + f * .05, .12 + f * .15, .34 + f * .2) }),
    criarCampo({ nome: 'Kuiper', r1: 3.2 * UA, r2: 3.75 * UA, h: 9000, cel: 7000, por: 3, tam: [40, 420], geo: geoGelo, max: 360, poeira: '150,180,210',
      cor: (c, f) => f < .7 ? c.setHSL(.55 + f * .05, .25, .72 + f * .2) : c.setHSL(.06, .2, .4 + f * .15) }),
  ];
  const _cl = new THREE.Vector3(), _cq = new THREE.Quaternion(), _cs = new THREE.Vector3(), _ce = new THREE.Euler(), _cc = new THREE.Color();
  function atualizarCampo(c, cam, vis) {
    if (c.morto) { c.g.visible = false; c.n = 0; return; } // varrido pela supernova
    // posição do campo no mundo: Sol, girado pela rotação do dia, no plano da eclíptica
    paraMundo(SOL_L, _cl); c.g.matrix.compose(_cl, _cq.copy(Espaco.qDia).multiply(qPlano), _cs.set(1, 1, 1)); c.g.matrixWorldNeedsUpdate = true;
    c.inv.copy(c.g.matrix).invert();
    c.paraLocal(cam, _cl);
    const rr = Math.hypot(_cl.x, _cl.z), o = c.o, fora = Math.max(Math.abs(_cl.y), c.r1 - rr, rr - c.r2);
    c.faixa.material.opacity = .22 * vis * Utils.suave(60000, 2000000, fora); // a poeira some quando você está dentro dela
    c.im.material.opacity = vis; c.g.visible = vis > .02;
    const perto = rr > c.r1 - 40000 && rr < c.r2 + 40000 && Math.abs(_cl.y) < c.h + 40000;
    const ix = Math.floor(_cl.x / o.cel), iz = Math.floor(_cl.z / o.cel), chave = perto ? ix + ',' + iz : '';
    if (chave === c.celula) return;
    c.celula = chave; c.n = 0;
    if (perto) for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) {
      const cx = ix + a, cz = iz + b, rc = Math.hypot((cx + .5) * o.cel, (cz + .5) * o.cel);
      if (rc < c.r1 || rc > c.r2) continue;
      for (let k = 0; k < o.por && c.n < o.max; k++) {
        const h = j => Utils.hash(cx * 7919 + cz * 104729 + k * 31 + j, c.nome.length * 977);
        if (h(0) > .7) continue;
        const i = c.n++, f = h(5);
        c.x[i] = (cx + h(1)) * o.cel; c.z[i] = (cz + h(2)) * o.cel; c.y[i] = (h(3) - .5) * 2 * o.h * Math.min(1, .3 + h(7));
        c.r[i] = o.tam[0] + Math.pow(h(4), 3) * (o.tam[1] - o.tam[0]);
        c.im.setMatrixAt(i, _m4.compose(_pv.set(c.x[i], c.y[i], c.z[i]), _qt.setFromEuler(_ce.set(h(6) * 6, f * 6, 0)), _sv.setScalar(c.r[i])));
        c.im.setColorAt(i, o.cor(_cc, f));
      }
    }
    c.im.count = c.n; c.im.instanceMatrix.needsUpdate = true; if (c.im.instanceColor) c.im.instanceColor.needsUpdate = true;
  }

  // Satélites artificiais em escala humana (~2 u de corpo, painéis de ~8 u): órbita baixa e uma camada mais alta (tipo GPS).
  // De longe aparecem como pontinhos piscando que andam no céu, como os de verdade.
  const satelites = [];
  const geoCorpoSat = new THREE.BoxGeometry(1.6, 1.6, 2.6), geoPainelSat = new THREE.BoxGeometry(3.4, .08, 1.5),
    matCorpoSat = Reflexo.material('ouro', 0xd6c48a, { transparent: true }), matPainelSat = Reflexo.material('solar', 0x2747a8, { transparent: true }); // folha dourada e células solares: brilham no Sol
  const texPisca = telaRadial('rgba(255,90,90,.95)'), texLuzBranca = telaRadial('rgba(235,245,255,.95)');
  const pontoLuz = (tex, s) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, fog: false, depthWrite: false, sizeAttenuation: false })); sp.scale.set(s, s, 1); return sp; };
  const NSAT = 22;
  for (let k = 0; k < NSAT; k++) {
    const g = new THREE.Group(), alto = k % 3 === 2;
    const corpo = new THREE.Mesh(geoCorpoSat, matCorpoSat), p1 = new THREE.Mesh(geoPainelSat, matPainelSat), p2 = new THREE.Mesh(geoPainelSat, matPainelSat);
    p1.position.x = 2.6; p2.position.x = -2.6;
    const pisca = pontoLuz(k % 2 ? texPisca : texLuzBranca, .006);
    g.add(corpo, p1, p2, pisca); grupo.add(g);
    const eixo = new THREE.Vector3(Math.random() - .5, 3, Math.random() - .5).normalize(); // órbitas inclinadas, cada uma num plano
    satelites.push({ g, pisca, r: Config.terraR + (alto ? 7400 + Math.random() * 1800 : 5900 + Math.random() * 600), eixo, ang: Math.random() * 6.283, vel: alto ? .012 : .035 + Math.random() * .015, ph: Math.random() * 6 });
  }

  // Estação espacial no tamanho certo: treliça de ~46 u com 8 asas solares, módulos habitáveis e radiadores
  // (parecida com a ISS, que tem 109 m: ~15 vezes o comprimento da nave). Telescópio espacial ao lado, em outra órbita.
  const estacao = new THREE.Group();
  const mEst = (tipo, c) => Reflexo.material(tipo, c, { transparent: true });
  const matEst = [mEst('branco', 0xd8dce2), mEst('metal', 0x8a93a3), mEst('solar', 0x3b3f6e), mEst('branco', 0xf2f2f2)]; // módulos, treliça de metal, painéis solares (reflexo forte), radiadores
  {
    const add = (geo, mat, x, y, z, rx, rz) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (rx) m.rotation.x = rx; if (rz) m.rotation.z = rz; estacao.add(m); return m; };
    add(new THREE.BoxGeometry(46, .9, .9), matEst[1], 0, 0, 0); // treliça principal
    const asa = new THREE.BoxGeometry(3.2, .06, 11);
    for (const x of [-21, -17, 17, 21]) for (const s of [-1, 1]) add(asa, matEst[2], x, 0, s * 6.4);
    const mod = new THREE.CylinderGeometry(1.1, 1.1, 7, 12);
    add(mod, matEst[0], 0, -1.6, 0, Math.PI / 2); add(mod, matEst[0], 0, -1.6, 7, Math.PI / 2); add(mod, matEst[0], 0, -1.6, -6.5, Math.PI / 2);
    add(new THREE.CylinderGeometry(1.1, 1.1, 6, 12), matEst[0], 3.5, -1.6, 2, 0, Math.PI / 2);
    add(new THREE.BoxGeometry(7, .06, 2.4), matEst[3], -8, 0, 2.2); add(new THREE.BoxGeometry(7, .06, 2.4), matEst[3], 8, 0, -2.2); // radiadores
  }
  const estLuz = pontoLuz(texLuzBranca, .012); estacao.add(estLuz);
  grupo.add(estacao);
  const telescopio = new THREE.Group();
  {
    const tubo = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 5.2, 14), mEst('metal', 0xd0d4da)); tubo.rotation.z = Math.PI / 2;
    const pa = new THREE.Mesh(new THREE.BoxGeometry(.06, 6, 1.6), matEst[2]); pa.position.set(0, 0, 0);
    telescopio.add(tubo, pa, pontoLuz(texLuzBranca, .005)); grupo.add(telescopio);
  }
  let soltos = null; // a Terra sumiu: 1 (colapso) satélites e estação seguem em linha reta; 2 (explosão) foram junto com ela
  const semTerra = (modo, t) => { soltos = { modo, t }; };
  // acima do ar (~3000 u) e das serras (2400 u): nos 1080 u de antes a estação passava por dentro da montanha
  const estOrb = { linha: 2, r: Config.terraR + 5000, eixo: new THREE.Vector3(.35, 1, .1).normalize(), ang: 2.1, vel: .038 };
  const telOrb = { linha: 3, r: Config.terraR + 5400, eixo: new THREE.Vector3(-.2, 1, .25).normalize(), ang: 4.4, vel: .034 };
  const _orbA = new THREE.Vector3(), _orbB = new THREE.Vector3();
  // Na escala real, uma órbita sorteada no globo inteiro nunca passaria perto de ninguém: estação, telescópio e satélites passam pelo céu
  // do aeroporto de partida (u), e seguem o caminho deles bem devagar
  function pertoDe(u) {
    const t = new THREE.Vector3(), p = new THREE.Vector3(), x = new THREE.Vector3(0, 1, 0).cross(u).normalize(), y = new THREE.Vector3().crossVectors(u, x);
    [estOrb, telOrb, ...satelites].forEach((o, i) => { const a = i < 2 ? 1 + i * 2.4 : Math.random() * 6.283, d = i < 2 ? 5200 + i * 3000 : 4000 + Math.sqrt(Math.random()) * 26000, w = Math.random() * 6.283; p.copy(u).multiplyScalar(o.r).addScaledVector(x, Math.cos(a) * d).addScaledVector(y, Math.sin(a) * d).normalize(); t.copy(x).multiplyScalar(Math.cos(w)).addScaledVector(y, Math.sin(w));
      o.eixo.crossVectors(p, t).normalize(); _orbA.set(1, 0, 0).addScaledVector(o.eixo, -o.eixo.x).normalize(); _orbB.crossVectors(o.eixo, _orbA); o.ang = Math.atan2(p.dot(_orbB), p.dot(_orbA)); o.vel = (o.linha || 9 + Math.random() * 16) / o.r; });
  }
  // corpos pequenos em que a nave pode entrar em órbita (orbita.js)
  const inteiro = () => estacao.visible, pequenos = [{ nome: 'Estação espacial', pos: estacao.position, R: 28, min: 75, alc: 420, vivo: inteiro }, { nome: 'Telescópio espacial', pos: telescopio.position, R: 6, min: 30, alc: 260, vivo: inteiro }, ...satelites.map(s => ({ nome: 'Satélite', pos: s.g.position, R: 5, min: 26, alc: 220, vivo: inteiro }))];
  function posOrbita(o, out) { // ponto na órbita circular inclinada (eixo = normal do plano) ao redor da Terra
    _orbA.set(1, 0, 0).addScaledVector(o.eixo, -o.eixo.x).normalize(); _orbB.crossVectors(o.eixo, _orbA);
    if (soltos) { if (o.solta === undefined) o.solta = o.ang - o.vel * soltos.t; const a = o.solta, k = o.ang - a; return out.copy(CENTRO).addScaledVector(_orbA, (Math.cos(a) - k * Math.sin(a)) * o.r).addScaledVector(_orbB, (Math.sin(a) + k * Math.cos(a)) * o.r); }
    return out.copy(CENTRO).addScaledVector(_orbA, Math.cos(o.ang) * o.r).addScaledVector(_orbB, Math.sin(o.ang) * o.r);
  }

  // Nebulosas e galáxias distantes: só cor de fundo, sem física.
  const nebulosas = [];
  for (const [nx, ny, nz, corN, esc] of [
    [-2600000, 900000, -2400000, 'rgba(120,80,220,.5)', 1300000],
    [2700000, 1100000, -1800000, 'rgba(60,180,220,.4)', 1100000],
    [500000, 1300000, 3000000, 'rgba(220,90,140,.35)', 1000000],
  ]) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: telaRadial(corN), transparent: true, fog: false, depthWrite: false, opacity: .16 }));
    sp.position.set(nx, ny, nz); sp.scale.set(esc, esc, 1);
    sp.userData.op = .16; scene.add(sp); nebulosas.push(sp);
  }
  function telaGalaxia(rgb) { // galáxia espiral vista de lado-ish: núcleo + dois braços de pontinhos
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    const gr = g.createRadialGradient(128, 128, 0, 128, 128, 40); gr.addColorStop(0, 'rgba(255,248,230,1)'); gr.addColorStop(1, 'rgba(255,240,210,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1400; i++) {
      const br = i % 2, t = Math.random(), a = t * 9 + br * Math.PI, r = 8 + t * 110, j = (Math.random() - .5) * 14 * (.4 + t);
      g.fillStyle = 'rgba(' + rgb + ',' + (.5 * (1 - t) + .1).toFixed(2) + ')';
      g.fillRect(128 + Math.cos(a) * r + j, 128 + Math.sin(a) * r * .45 + j * .45, 1.6, 1.6);
    }
    return new THREE.CanvasTexture(c);
  }
  for (const [gx, gy, gz, rgb, esc, rot] of [[-1800000, -700000, 3200000, '190,200,255', 420000, .5], [3300000, -500000, 800000, '255,215,190', 300000, -.9]]) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: telaGalaxia(rgb), transparent: true, fog: false, depthWrite: false, opacity: .5, rotation: rot }));
    sp.position.set(gx, gy, gz); sp.scale.set(esc, esc, 1); sp.userData.op = .5; scene.add(sp); nebulosas.push(sp);
  }

  // Meteoros esporádicos (fundo constante): riscos rápidos e curtos. Na Terra à noite são "estrelas cadentes" no alto
  // do céu; no espaço, pedrinhas que passam perto da nave. (A CHUVA de meteoros é um evento à parte, em Fenomenos.)
  const NMET = Cena.lite ? 10 : 18, metPos = new Float32Array(NMET * 6), metCor = new Float32Array(NMET * 6), mets = [];
  const gMet = new THREE.BufferGeometry();
  gMet.setAttribute('position', new THREE.BufferAttribute(metPos, 3)); gMet.setAttribute('color', new THREE.BufferAttribute(metCor, 3));
  const meteoros = new THREE.LineSegments(gMet, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  meteoros.frustumCulled = false; scene.add(meteoros);
  for (let i = 0; i < NMET; i++) mets.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), vida: 0, dur: 1, L: 1, r: 1, g: 1, b: 1 });
  const metSt = { prox: 2 };
  const _mUp = new THREE.Vector3(), _mA = new THREE.Vector3(), _mB = new THREE.Vector3();
  function lancarMeteoro(m, cp, naTerra) {
    if (naTerra) { // alto no céu, quase na horizontal, caindo de leve
      _mUp.copy(cp).sub(CENTRO).normalize();
      _mA.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).addScaledVector(_mUp, -_mA.dot(_mUp)).normalize();
      _mB.crossVectors(_mUp, _mA);
      m.p.copy(cp).addScaledVector(_mUp, 1500 + Math.random() * 2500).addScaledVector(_mA, (Math.random() - .5) * 5000).addScaledVector(_mB, (Math.random() - .5) * 5000);
      m.v.copy(_mA).multiplyScalar(-1).addScaledVector(_mB, (Math.random() - .5) * .6).addScaledVector(_mUp, -.35).normalize().multiplyScalar(2500 + Math.random() * 2500);
      m.r = 1; m.g = .9; m.b = .75;
    } else { // no espaço: passa pela vizinhança da nave
      _mA.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize();
      m.p.copy(cp).addScaledVector(_mA, 700 + Math.random() * 2600);
      _mB.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(1200).add(cp).sub(m.p).normalize();
      m.v.copy(_mB).multiplyScalar(900 + Math.random() * 1600);
      const quente = Math.random() < .4; m.r = 1; m.g = quente ? .7 : .92; m.b = quente ? .45 : 1;
    }
    m.dur = m.vida = .8 + Math.random() * 1.4; m.L = .07 + Math.random() * .05;
  }
  function atualizarMeteoros(dt, cp, vis) {
    const naTerra = cp.distanceTo(CENTRO) < Config.terraR * 2.2;
    metSt.prox -= dt;
    if (metSt.prox <= 0 && vis > .05) {
      const m = mets.find(x => x.vida <= 0); if (m) lancarMeteoro(m, cp, naTerra);
      metSt.prox = 1.2 + Math.random() * 2.8;
    }
    let algum = false;
    for (let i = 0; i < NMET; i++) {
      const m = mets[i], j = i * 6;
      if (m.vida > 0) {
        m.vida -= dt; m.p.addScaledVector(m.v, dt);
        const f = Math.sin(Math.PI * Utils.clamp(1 - m.vida / m.dur, 0, 1)) * vis; // acende, brilha e some
        metPos[j] = m.p.x - cp.x; metPos[j + 1] = m.p.y - cp.y; metPos[j + 2] = m.p.z - cp.z;
        metPos[j + 3] = metPos[j] - m.v.x * m.L; metPos[j + 4] = metPos[j + 1] - m.v.y * m.L; metPos[j + 5] = metPos[j + 2] - m.v.z * m.L;
        metCor[j] = m.r * f; metCor[j + 1] = m.g * f; metCor[j + 2] = m.b * f; metCor[j + 3] = metCor[j + 4] = metCor[j + 5] = 0;
        algum = true;
      } else { metCor[j] = metCor[j + 1] = metCor[j + 2] = 0; metPos.fill(0, j, j + 6); }
    }
    meteoros.visible = algum; meteoros.position.copy(cp);
    if (algum) gMet.attributes.position.needsUpdate = gMet.attributes.color.needsUpdate = true;
  }
  const contagem = () => sistemas.filter(s => s.descoberto).length;
  // Destinos da dobra: estrelas E planetas (cada planeta é visitável).
  // pos é referência viva: acompanha a órbita do planeta.
  const Lp = Config.camLonge * .8; // além do alcance da câmera: a estrela vira impostor (mesma direção, mais perto, escala reduzida)
  // minA: tamanho angular mínimo (rad) do brilho: de longe uma estrela nunca fica menor que um ponto visível
  const colocarLonge = (obj, p, esc, cam, minA) => { const d = cam.distanceTo(p), m = minA ? Math.min(d, Lp) * minA : 0; if (d > Lp) { obj.position.copy(cam).addScaledVector(_pv.copy(p).sub(cam), Lp / d); obj.scale.setScalar(Math.max(esc * Lp / d, m)); } else { obj.position.copy(p); obj.scale.setScalar(Math.max(esc, m)); } };
  const destinos = []; let fixo = null; // fixo: alvo travado pelo jogador (tecla T)
  destinos.push({ nome: 'Sol', sys: sysLocal, pl: sol, pos: sol.mesh.position, chegada: sol.R * 1.15 + 6000 });
  for (const s of sistemas) {
    // Só estrela real vira destino; o sistema local se visita pelos planetas.
    if (s.rotulo) destinos.push({ nome: s.nome, sys: s, pl: null, pos: s.pos, chegada: s.entrada });
    if (s.estrela) destinos.push({ nome: s.nome, sys: s, pl: null, pos: s.pos, chegada: s.entrada || s.rEst * 1.6 + 1400 }); // a dobra para a estrela termina na entrada do sistema (antes do 1º planeta), não colada nela
    for (const pl of s.planetas) destinos.push({ nome: pl.nome, sys: s, pl, pos: pl.mesh.position, chegada: pl.tamanho * 1.5 + 800 });
  }

  // Riscos de dobra afinados: poucos, fracos e longe do centro da tela,
  // para dar velocidade sem tampar a visão.
  const NST = 260, sPos = new Float32Array(NST * 6), sOx = new Float32Array(NST), sOy = new Float32Array(NST), sD = new Float32Array(NST);
  for (let i = 0; i < NST; i++) {
    const a = Math.random() * 6.283, r = 120 + Math.random() * 260;
    sOx[i] = Math.cos(a) * r; sOy[i] = Math.sin(a) * r; sD[i] = 100 + Math.random() * 1400;
  }
  const gStreak = new THREE.BufferGeometry();
  gStreak.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  const streaks = new THREE.LineSegments(gStreak, new THREE.LineBasicMaterial({ color: 0xd6e9ff, transparent: true, opacity: .5, fog: false }));
  streaks.frustumCulled = false; streaks.visible = false; scene.add(streaks);
  const _u = new THREE.Vector3(), _v = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _p = new THREE.Vector3();
  function atualizarStreaks(cp, dir, dt, frac) {
    _u.crossVectors(dir, _up);
    if (_u.lengthSq() < 1e-4) _u.set(1, 0, 0); else _u.normalize();
    _v.crossVectors(dir, _u);
    const len = 40 + 220 * frac; // quanto mais rápido, mais dilatado
    for (let i = 0; i < NST; i++) {
      sD[i] -= 48000 * dt * (.6 + .8 * frac); // riscos na velocidade visual (a dobra real é muito mais rápida)
      if (sD[i] < 60) { sD[i] = 1500; const a = Math.random() * 6.283, r = 120 + Math.random() * 260; sOx[i] = Math.cos(a) * r; sOy[i] = Math.sin(a) * r; }
      _p.set(0, 0, 0).addScaledVector(dir, sD[i]).addScaledVector(_u, sOx[i]).addScaledVector(_v, sOy[i]);
      const j = i * 6;
      sPos[j] = _p.x; sPos[j + 1] = _p.y; sPos[j + 2] = _p.z;
      sPos[j + 3] = _p.x - dir.x * len; sPos[j + 4] = _p.y - dir.y * len; sPos[j + 5] = _p.z - dir.z * len;
    }
    streaks.position.copy(cp); gStreak.attributes.position.needsUpdate = true; // pontos medidos da câmera: longe da origem o float32 da placa erra dezenas de u
  }

  // Estado da dobra
  let warp = false, alvo = null, precisaSoltar = false, armado = false;
  const _alvo = new THREE.Vector3();
  // Pontua destino: perto ganha, e mirar em cheio ganha muito.
  // (Multiplicativo: a estrela no caminho não rouba a mira do planeta.)
  function pontuar(dist, angulo) { return dist * (1 + angulo * 20); }
  // Lei de aproximação: cruzeiro longe, desacelera perto para a curva fechar.
  function velAproximacao(dist) { return Utils.clamp(dist * 1.5, 350, Config.warpVel); }
  const elegivel = d => !d.pl || d.pl.sol || d.sys.ativo !== false; // planeta de outro sistema não é destino (só a estrela)
  function escolherAlvo(pos, dir) {
    if (fixo) { _alvo.copy(fixo.pos).sub(pos); if (_alvo.length() < (fixo.chegada + 800)) fixo = null; else return fixo; }
    let melhor = null, melhorScore = 1e9;
    for (const d of destinos) {
      if (!elegivel(d)) continue;
      _alvo.copy(d.pos).sub(pos);
      const dist = _alvo.length();
      if (dist < (d.chegada + 800)) continue; // ignora o lugar onde já está
      _alvo.normalize();
      const angulo = Math.acos(Utils.clamp(_alvo.dot(dir), -1, 1));
      const score = pontuar(dist, angulo);
      if (score < melhorScore) { melhorScore = score; melhor = d; }
    }
    return melhor;
  }
  function ciclar(pos) { // T: troca o alvo da dobra, do mais próximo para o mais distante
    const ok = destinos.filter(d => elegivel(d) && d.pos.distanceTo(pos) >= (d.chegada + 800)).sort((a, b) => a.pos.distanceTo(pos) - b.pos.distanceTo(pos));
    if (!ok.length) return fixo = null;
    return fixo = ok[(ok.indexOf(fixo) + 1) % ok.length];
  }
  let quadro = 0, betaV = 0;
  const _m4 = new THREE.Matrix4(), _qt = new THREE.Quaternion(), _eu = new THREE.Euler(),
    _sv = new THREE.Vector3(), _pv = new THREE.Vector3();
  function seguir(sys) {
    if (sys.segue) { sys.pos.copy(sys.off); if (sys.solar) sys.pos.applyQuaternion(Espaco.qDia); sys.pos.add(sys.segue.mesh.position); } else if (sys.solar) paraMundo(sys.off, sys.pos);
  }
  function colocar(sys, pl, st, tg) { // o lugar do planeta na órbita
    if (sys === sysLocal) { // em volta do Sol (ou da Terra, a Lua), girando junto com o céu enquanto você está na Terra
      orbitaLocal(pl.orbR, pl.ang, pl.inc, pl.emTerra ? ZERO : SOL_L, _hl);
      if (st !== undefined) { const c0 = pl.emTerra ? ZERO : SOL_L; orbitaLocal(pl.orbR, st, pl.inc, c0, _hl); orbitaLocal(pl.orbR, st + Math.PI / 2, pl.inc, ZERO, _hl2); _hl.addScaledVector(_hl2, tg); }
      paraMundo(_hl, pl.mesh.position);
    } else if (st !== undefined) pl.mesh.position.set(sys.pos.x + (Math.cos(st) - tg * Math.sin(st)) * pl.orbR, sys.pos.y + (pl.yOff || 0), sys.pos.z + (Math.sin(st) + tg * Math.cos(st)) * pl.orbR);
    else pl.mesh.position.set(sys.pos.x + Math.cos(pl.ang) * pl.orbR, sys.pos.y + (pl.yOff || 0), sys.pos.z + Math.sin(pl.ang) * pl.orbR);
  }
  // põe todos os mundos no lugar sem esperar o 1º quadro (carregar uma partida salva longe da Terra)
  function posicionar() { for (const sys of sistemas) { if (sys.criado) seguir(sys); for (const pl of sys.planetas) colocar(sys, pl, pl.solta, pl.solta === undefined ? 0 : pl.ang - pl.solta); } }
  // OUTRO UNIVERSO: os mundos trocam de órbita e de lugar nela; arrumar() devolve cada um exatamente aonde estava
  let casaO = null;
  function embaralhar() {
    if (casaO) arrumar(); casaO = [];
    for (const sys of sistemas) {
      if (sys.criado) continue; const L = sys.planetas.filter(p => !p.emTerra && p.solta === undefined); if (!L.length) continue;
      for (const p of L) casaO.push([p, p.orbR, p.ang, p.inc, p.yOff]); const raios = L.map(p => p.orbR);
      for (let k = 0; k < 40; k++) { // sorteia até ninguém ficar perto de ninguém
        for (let i = raios.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)), x = raios[i]; raios[i] = raios[j]; raios[j] = x; }
        L.forEach((p, i) => { p.orbR = raios[i]; p.ang = Math.random() * 6.283; if (sys === sysLocal) p.inc = (Math.random() - .5) * .5; colocar(sys, p); });
        const fixos = sys === sysLocal ? [[Espaco.terra.position, Config.terraR * 30], [Espaco.solPos, Espaco.RSOL * 3]] : [];
        if (L.every((p, i) => fixos.every(f => p.mesh.position.distanceTo(f[0]) > f[1] + p.R * 40) && L.every((q, j) => j <= i || p.mesh.position.distanceTo(q.mesh.position) > (p.R + q.R) * 40))) break;
      }
    }
    fixo = null; posicionar();
  }
  function arrumar() { if (!casaO) return; for (const [p, r, a, i, y] of casaO) { p.orbR = r; p.ang = a; p.inc = i; p.yOff = y; } casaO = null; fixo = null; posicionar(); }
  // olho: arruma os astros como se a câmera estivesse em p (o céu visto por um portal, fenda.js); sem p, devolve ao lugar do jogo
  let visC = 0; const ceuVis = () => visC;
  let ultS = null, ultT = 0; const olhoS = { olho: true, dia: 0, atm: 0, hiper: false, camPos: null };
  function deOlho(p, dia, atm) { if (!ultS) return; olhoS.camPos = p || ultS.camPos; olhoS.dia = p ? dia : ultS.dia; olhoS.atm = p ? atm : ultS.atm; atualizar(0, ultT, olhoS); }
  function atualizar(dt, t, s) {
    if (!s.olho) { ultS = s; ultT = t; }
    // Céu e astros: planetas, estrelas e Via Láctea só aparecem à noite;
    // no espaço profundo, sempre (prof cobre o dia).
    const vis = (1 - (s.dia || 0)) * (1 - .97 * Temporal.nuvem); visC = vis; // nem estrelas atrás de nuvem de chuva
    // Órbitas (ecossistema vivo): cada planeta gira ao redor do centro do seu
    // sistema — os locais, ao redor da Terra; os distantes, ao redor da estrela.
    for (const sys of sistemas) {
      // Só se vê o sistema em que se está: de outro sistema os planetas somem (ficam só as estrelas, como pontos)
      if (sys.criado) { // mundo criado pelo jogador: anda junto com o planeta vizinho (segue), para um nunca atravessar o outro; perto do Sol, gira com o céu
        seguir(sys);
      }
      if (!sys.raio) sys.raio = sys.raioFix || sys.planetas.reduce((m, p) => Math.max(m, p.orbR), 0) * 1.15 + (sys === sysLocal ? 6e6 * Config.KD : 4.5e6 * Config.KD);
      const kS = 1 - Utils.suave(sys.raio, sys.raio * 1.3, s.camPos.distanceTo(sys === sysLocal ? sol.mesh.position : sys.pos));
      if (sys.estrela) { colocarLonge(sys.estrela, sys.pos, 1, s.camPos); colocarLonge(sys.glow, sys.pos, sys.rEst * 6, s.camPos, .032); }
      if (sys.bin) { const b = sys.bin; b.ang += b.w * dt; b.pos.set(sys.pos.x + Math.cos(b.ang) * b.sep, sys.pos.y + Math.sin(b.ang * .7) * b.sep * .15, sys.pos.z + Math.sin(b.ang) * b.sep); colocarLonge(b.mesh, b.pos, 1, s.camPos); colocarLonge(b.glow, b.pos, b.r2 * 6, s.camPos, .018); b.mesh.material.opacity = vis; b.mesh.visible = vis > .02; b.glow.material.opacity = (.75 + Math.sin(t * .002 + b.ang) * .12) * vis; b.glow.visible = vis > .02; }
      sys.k = kS; sys.ativo = kS > .02; for (const pl of sys.planetas) pl.ativo = sys.ativo;
      if (sys.glow) {
        sys.glow.material.opacity = (.75 + Math.sin(t * .002 + sys.pos.x) * .15) * vis;
        sys.glow.visible = vis > .02;
      }
      if (sys.estrela) {
        sys.estrela.material.opacity = vis;
        sys.estrela.visible = vis > .02;
      }
      for (const pl of sys.planetas) {
        pl._p0.copy(pl.mesh.position);
        pl.ang += pl.vel * dt; const st = pl.solta, tg = st === undefined ? 0 : pl.ang - st; // solta: o ângulo em que perdeu a estrela; dali em diante segue reto pela tangente
        colocar(sys, pl, st, tg);
        if (dt > 0) pl.v.copy(pl.mesh.position).sub(pl._p0).multiplyScalar(1 / dt);
        pl.farol.position.copy(pl.mesh.position);
        // o céu de dia esconde os astros DISTANTES; o mundo em que você está chegando nunca some (ele "piscava" e
        // ficava invisível ao sair da hipervelocidade dentro da atmosfera dele)
        const dCam = s.camPos.distanceTo(pl.mesh.position) - pl.R, visP = Math.max(vis, 1 - Utils.suave(pl.R * 3, pl.R * 8, dCam)) * kS;
        pl.mesh.material.uniforms.uVis.value = visP;
        pl.mesh.visible = visP > .02;
        pl.solU.value.copy(sys.bn ? sys.bn.pos : sys.estrela ? sys.pos : sys.hospede && sys.hospede.estrela ? sys.hospede.pos : Espaco.solPos).sub(pl.mesh.position).normalize(); // lado iluminado aponta para o Sol
        const fF = Utils.clamp(s.camPos.distanceTo(pl.mesh.position) / (pl.R * 120) - .5, 0, 1); // brilho de longe: some de perto (não vira um "segundo planeta")
        pl.farol.material.uniforms.uO.value = .45 * vis * fF * kS;
        pl.farol.visible = vis * fF * kS > .02;
        if (pl.casca) {
          pl.casca.position.copy(pl.mesh.position);
          pl.casca.material.uniforms.uVis.value = visP;
          pl.casca.visible = visP > .02;
        }
        for (const lu of pl.luas) { // luas: órbita no equador do planeta (no Urano deitado, na vertical)
          lu.ang += lu.vel * dt;
          const ls = lu.solta, lt = ls === undefined ? 0 : lu.ang - ls, c = (ls === undefined ? Math.cos(lu.ang) : Math.cos(ls) - lt * Math.sin(ls)) * lu.dist, sn = (ls === undefined ? Math.sin(lu.ang) : Math.sin(ls) + lt * Math.cos(ls)) * lu.dist, ci = Math.cos(lu.inclina), si = Math.sin(lu.inclina);
          lu.mesh.position.set(pl.mesh.position.x + c * ci, pl.mesh.position.y + c * si, pl.mesh.position.z + sn);
          lu.mesh.material.uniforms.uVis.value = visP; lu.solU.value.copy(pl.solU.value);
          lu.mesh.visible = visP > .02;
        }
      }
    }
    if (!s.olho) for (const c of campos) atualizarCampo(c, s.camPos, vis);
    // Satélites e estação: órbitas inclinadas em volta da Terra, luz piscando (de longe, um pontinho que anda no céu).
    const sv = vis > .02 && !(soltos && soltos.modo === 2);
    matCorpoSat.opacity = matPainelSat.opacity = vis;
    for (const st of satelites) {
      st.ang += st.vel * dt;
      posOrbita(st, st.g.position);
      st.g.rotation.y = -st.ang;
      st.pisca.material.opacity = (Math.sin(t * .003 + st.ph) > .6 ? 1 : .25) * vis;
      st.g.visible = sv;
    }
    estOrb.ang += estOrb.vel * dt; posOrbita(estOrb, estacao.position);
    estacao.lookAt(CENTRO); estacao.rotateX(Math.PI / 2);
    const visE = Math.max(vis, 1 - Utils.suave(4000, 9000, estacao.position.distanceTo(s.camPos))); // de dia ela some no céu, mas não para quem está chegando
    for (const m of matEst) m.opacity = visE;
    estLuz.material.opacity = (.55 + .45 * Math.sin(t * .002)) * visE;
    estacao.visible = visE > .02 && !(soltos && soltos.modo === 2);
    telOrb.ang += telOrb.vel * dt; posOrbita(telOrb, telescopio.position); telescopio.rotation.y += dt * .05; telescopio.visible = sv;
    if (!s.olho) atualizarMeteoros(dt, s.camPos, vis);
    for (const nb of nebulosas) { nb.material.opacity = nb.userData.op * vis; nb.visible = vis > .02; }
    // Estrelas nítidas aparecem à noite e dominam no espaço
    ceuProfundo.position.copy(s.camPos); Cintila.definir(s.hiper ? 0 : Utils.clamp((s.atm || 0) * 1.6, 0, 1), t * .001);
    for (const camada of camadasEstrelas) camada.material.opacity = vis * (Espaco.crep ?? 1);
    if (s.olho) return;

    // Dobra espacial: segurar o foguete no espaço carrega, depois dobra
    let alvoDir = null, chegou = null, destTxt = '', saiuDobra = false, velAlvo = Config.warpVel;
    const noEspaco = s.altM > Config.espaco;
    if (warp) {
      if (!s.boost) armado = true; // dobra segue sozinha: soltar e apertar de novo (ou X) cancela
      if ((armado && s.boost) || s.cancelar) { warp = false; alvo = null; precisaSoltar = true; saiuDobra = true; armado = false; }
      else if (alvo) {
        _alvo.copy(alvo.pos).sub(s.pos);
        const dist = _alvo.length();
        if (dist < alvo.chegada) { // chegou!
          warp = false; chegou = alvo; alvo.sys.descoberto = true; alvo = null; precisaSoltar = true; saiuDobra = true;
        } else {
          _alvo.normalize();
          alvoDir = _alvo.clone();
          velAlvo = velAproximacao(dist); // desacelera chegando: curva fecha
          destTxt = alvo.nome + ' · ' + (dist > 3.9e8 * Config.KD ? (dist / 1e8 / Config.KD).toFixed(1).replace('.', ',') + ' anos-luz' : (dist / Config.cLuz / 60).toFixed(1).replace('.', ',') + ' min-luz') + Controle.diz(' · X para parar', ' · baixe o manche para parar', ' · LT para parar');
        }
      } else warp = false;
    } else if (noEspaco) {
      if (!s.boost) precisaSoltar = false;
      if (s.boost && !precisaSoltar && s.boostSeg >= Adapta.carga) {
        alvo = escolherAlvo(s.pos, s.dir);
        if (alvo) { warp = true; armado = false; }
      } else if (s.boost) { const pr = precisaSoltar ? null : escolherAlvo(s.pos, s.dir); destTxt = precisaSoltar ? 'segure de novo' : 'carregando dobra → ' + (pr ? pr.nome : '…'); }
      else destTxt = Cena.cmd('segure o foguete para a dobra');
    }
    // Riscos crescem com a velocidade: parados são pontos, em c dilatam
    // Abaixo da luz, nada de riscos (não é o que se veria): o céu se deforma pela relatividade. Acima, na DOBRA
    // (ficção), voltam os riscos do túnel de dobra, que crescem com os múltiplos de c.
    const C = Config.cLuz, v = s.vel || 0, sub = !!s.hiper && v < C;
    // β mostrado: segue a velocidade, mas ao SAIR da dobra (0 → ~0,9c num quadro) entra suave em vez de saltar
    const bAlvo = sub ? Math.min(v / C, .995) : 0;
    betaV = bAlvo > betaV ? betaV + (bAlvo - betaV) * Math.min(1, 3.5 * dt) : bAlvo;
    Relat.definir(betaV, s.dir);
    const frac = Utils.clamp(Math.log(Math.max(1, v / C)) / Math.log(Config.warpVel / C), 0, 1);
    const dobra = warp || (!!s.hiper && !sub);
    streaks.material.opacity = .1 + .4 * frac;
    streaks.visible = dobra;
    if (dobra) atualizarStreaks(s.camPos, s.dir, dt, frac);
    return { warp, velAlvo, alvoDir, chegou, destTxt, saiuDobra };
  }
  // Corpo mais próximo da posição (superfície mais perto): base da
  // gravidade local, atmosfera e fogo de reentrada em qualquer planeta.
  // Retorna objeto novo por chamada (sem estado compartilhado).
  function corpoProximo(p) {
    let melhor = null, melhorSys = null, melhorAlt = 1e18, melhorDist = 0;
    for (const sys of sistemas) for (const pl of sys.planetas) {
      const d = Math.hypot(p.x - pl.mesh.position.x, p.y - pl.mesh.position.y, p.z - pl.mesh.position.z);
      const alt = d - pl.tamanho;
      if (alt < melhorAlt) { melhorAlt = alt; melhor = pl; melhorSys = sys; melhorDist = d; }
    }
    if (!melhor) return null;
    const esp = Math.max(1, melhor.atmoR - melhor.tamanho);
    return { pl: melhor, sys: melhorSys, dist: melhorDist, altU: melhorAlt, fracAtmo: Utils.clamp(1 - melhorAlt / esp, 0, 1) };
  }
  // Fogo de reentrada: 0 fora da atmosfera ou devagar, até 1 fundo e rápido.
  function aquecimento(vel, altU, espAtmoU) {
    if (altU >= espAtmoU) return 0;
    const frac = 1 - altU / Math.max(1, espAtmoU);
    return frac * Utils.clamp((vel - 55) / 90, 0, 1);
  }
  // céu de fundo preso à câmera NO QUADRO em que se desenha: em dobra a nave anda mais que o raio do céu por quadro
  const ceuNaCamara = p => ceuProfundo.position.copy(p), estrelas = v => { const a = camadasEstrelas[0] ? camadasEstrelas[0].material.opacity : 0; for (const c of camadasEstrelas) c.material.opacity = v; return a; }; // o céu visto por um portal tem o seu próprio dia (fenda.js)
  // MUNDO NOVO (armas.js): um planeta de verdade num ponto qualquer. off: distância até o planeta que ele segue (ou a posição, se não segue ninguém);
  // solar: off está no referencial do Sistema Solar, que gira com o céu
  function nascer({ nome, tipo, tam, seed, segue, off, solar, hospede }) {
    const pos = off.clone(); if (solar) pos.applyQuaternion(Espaco.qDia); pos.add(segue ? segue.mesh.position : solar ? CENTRO : ZERO);
    const atmo = atmoDe(nome, tipo, seed, tam), { mesh, farol, casca, fis, surf, solU, especie } = novoPlaneta(tipo, tam, seed, seed % 5 === 0, atmo, nome);
    const pl = { mesh, farol, casca, surf, especie, atmoR: fis.atmoR, atmoCor: atmo, gravR: fis.atmoR * 1.3, orbR: 0, ang: 0, vel: 0, tamanho: tam, tipo, nome, sistema: nome, yOff: 0, luas: [], criado: true };
    Object.assign(pl, fis, { R: tam, solU, v: new THREE.Vector3(), _p0: new THREE.Vector3() }); mesh.position.copy(pos);
    const sys = { nome, pos: pos.clone(), off, solar, segue, hospede, estrela: null, glow: null, rEst: 0, planetas: [pl], descoberto: false, raioFix: 6e7 * Config.KD, entrada: tam * 9, criado: true, dEst: pos.distanceTo(hospede && hospede.estrela ? hospede.pos : Espaco.solPos) };
    sistemas.push(sys); return { sys, pl };
  }
  const espacoK = () => { let m = 0; for (const s of sistemas) m = Math.max(m, s.k || 0); return 1 - m; }; // 1 entre sistemas, 0 dentro de um
  const noSolar = () => !(sysLocal.k <= .02); // dentro do Sistema Solar nada de naves estranhas surgindo
  return { estrelas, deOlho, ceuVis, pertoDe, embaralhar, arrumar, posicionar, nascer, raioEstacao: () => estacao.position.distanceTo(CENTRO), semTerra, get soltar() { return precisaSoltar; }, get estacaoViva() { return !(soltos && soltos.modo === 2); }, espacoK, ceuNaCamara, estacao, campos, sol, ciclar, destinos, fixar: d => (fixo = d), alvoAtual: escolherAlvo, fixoAtual: () => fixo, atualizar, contagem, sistemas, visAlvo, pontuar, velAproximacao, noSolar, pequenos, CENTRO, corpoProximo, aquecimento };
})();
