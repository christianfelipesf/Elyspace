'use strict';
/* ============================================================
   MÓDULO: Cosmos — sistema solar local, dobra espacial, asteroides,
   satélites, estação espacial, cometa, nebulosas e estrelas distantes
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
  // Brilho distante dos planetas: UMA textura grande e suave, compartilhada. Antes era 128 px esticados dezenas de vezes
  // e a interpolação mostrava o contorno do disco em segmentos retos (poligonal). Aqui a queda é suave até zero na borda.
  let _texFarol = null;
  function telaFarol() {
    if (_texFarol) return _texFarol;
    const s = 512, c = document.createElement('canvas'); c.width = c.height = s;
    const g = c.getContext('2d'), gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    for (let i = 0; i <= 32; i++) { const r = i / 32, a = Math.pow(1 - r, 2.6) * (1 - Math.pow(r, 6)); gr.addColorStop(r, 'rgba(255,255,255,' + (.9 * a).toFixed(4) + ')'); }
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
    _texFarol = new THREE.CanvasTexture(c); _texFarol.generateMipmaps = false; _texFarol.minFilter = THREE.LinearFilter;
    return _texFarol;
  }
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
  function telaLua() {
    const w = 128, h = 64, cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const g = cv.getContext('2d');
    g.fillStyle = '#b9b9c2'; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 90; k++) {
      const x = Math.random() * w, y = Math.random() * h, r = 1 + Math.random() * 6;
      g.fillStyle = 'rgba(70,70,80,' + (Math.random() * .35 + .1).toFixed(2) + ')';
      for (const ox of [-w, 0, w]) { g.beginPath(); g.arc(x + ox, y, r, 0, 7); g.fill(); }
      g.fillStyle = 'rgba(230,230,235,.25)';
      for (const ox of [-w, 0, w]) { g.beginPath(); g.arc(x + ox - r * .25, y - r * .25, r * .7, 0, 7); g.fill(); }
    }
    return new THREE.CanvasTexture(cv);
  }
  // Anel de Saturno de verdade: faixas radiais + divisão de Cassini
  function telaAnel() {
    const w = 256, h = 8, cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const g = cv.getContext('2d');
    for (let x = 0; x < w; x++) {
      const t = x / w;
      const cassini = (t > .6 && t < .65) ? .04 : 1; // falha escura
      const b = .4 + .6 * Math.abs(Math.sin(t * 43) * .55 + Math.sin(t * 14 + 2) * .45);
      g.fillStyle = 'rgba(216,196,154,' + (b * cassini).toFixed(3) + ')';
      g.fillRect(x, 0, 1, h);
    }
    return new THREE.CanvasTexture(cv);
  }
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
      transparent: true, opacity: 0, fog: false, depthWrite: false }));
    pts.frustumCulled = false;
    ceuProfundo.add(pts); camadasEstrelas.push(pts);
  }
  camadaEstrelas(2200, 1.5, .35, .7, true);
  camadaEstrelas(700, 2.2, .6, .95, true);
  camadaEstrelas(150, 3, .9, 1, false);
  scene.add(ceuProfundo);

  const texGranulo = telaGranulo(), texAnel = telaAnel(), texLua = telaLua();
  // Sistemas estelares (posições determinísticas)
  const NOMES = ['Kepler', 'Trappist', 'Cygnus', 'Lyra', 'Vega', 'Órion', 'Hélios', 'Éridanus'];
  const COR_ESTRELA = [0x9fc5ff, 0xffe9a8, 0xffb36b, 0xff8a5c, 0xffffff];
  // Sistemas leves: só 3 parâmetros (cor da estrela, nº de planetas, chance de anel nos gigantes).
  const SIS_LEVES = [{ cor: 0x9fc5ff, planetas: 3, aneis: .5 }, { cor: 0xffe9a8, planetas: 2, aneis: 0 }, { cor: 0xff8a5c, planetas: 4, aneis: .7 }, { cor: 0xffffff, planetas: 3, aneis: .3 }, { cor: 0xffb36b, planetas: 2, aneis: 1 }];
  const TIPOS = ['oceano', 'deserto', 'gelo', 'lava', 'gas'];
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
    const { mesh, casca, fis, solU } = Planetas.criar(nome, tipo === 'lua' ? 'lua' : tipo, seed, tam, atmoCor);
    grupo.add(mesh, casca);
    if (comAnel) { // Saturno: disco fino com faixas + divisão de Cassini
      const ri = tam * 1.35, ro = tam * 2.3;
      const anel = new THREE.Mesh(new THREE.RingGeometry(ri, ro, 96, 1),
        new THREE.MeshBasicMaterial({ map: texAnel, transparent: true, side: THREE.DoubleSide, fog: false, depthWrite: false }));
      const uvA = anel.geometry.attributes.uv, psA = anel.geometry.attributes.position;
      for (let vi = 0; vi < uvA.count; vi++) uvA.setX(vi, (Math.hypot(psA.array[vi * 3], psA.array[vi * 3 + 1]) - ri) / (ro - ri));
      mesh.add(anel); anel.rotation.x = 1.2;
    }
    const farol = new THREE.Sprite(new THREE.SpriteMaterial({ map: telaFarol(), color: new THREE.Color(atmoCor || 0xffffff).lerp(new THREE.Color(1, 1, 1), .45), transparent: true, opacity: .45, fog: false, depthWrite: false }));
    farol.scale.set(tam * 10, tam * 10, 1); grupo.add(farol);
    return { mesh, farol, casca, fis, surf: tam, solU };
  }
  // Cor da atmosfera por tipo: cada mundo tem seu céu.
  const ATMO_TIPO = { lua: 0x9aa0ad, deserto: 0xe0a45e, gas: 0xd8a05e, gelo: 0x7fd4ff, oceano: 0x3fa9ff, lava: 0xff5a26 };

  // Sistema local em ESCALA REAL PROPORCIONAL: diâmetros em razão real
  // entre si (Terra R500 = 6371 km), órbitas em razão real entre si
  // (1 UA = 4000 u; valores de diâmetro km e UA da NASA).
  // Exceção honesta: a Lua real ficaria a 10 u (dentro da Terra),
  // então ela orbita a 1100 u — o resto é proporcional de verdade.
  const KU = Config.kmU, UA = Config.au, S = Config.terraR / 500;
  const LOCAIS = [
    { nome: 'Lua', tipo: 'lua', diam: 3474, orbR: 1100 * S, y: 150, anel: false, atmo: 0x9aa0ad },
    { nome: 'Mercúrio', tipo: 'deserto', diam: 4879, ua: .387, y: 0, anel: false, atmo: 0xc9a06a },
    { nome: 'Vênus', tipo: 'gas', diam: 12104, ua: .723, y: 100, anel: false, atmo: 0xe8c25a },
    { nome: 'Marte', tipo: 'deserto', diam: 6779, ua: 1.524, y: -100, anel: false, atmo: 0xff7a3c },
    { nome: 'Júpiter', tipo: 'gas', diam: 139820, ua: 5.203, y: 200, anel: false, atmo: 0xe09a4e },
    { nome: 'Saturno', tipo: 'gas', diam: 116460, ua: 9.537, y: -200, anel: true, atmo: 0xe8cf8a },
    { nome: 'Urano', tipo: 'gelo', diam: 50724, ua: 19.19, y: 100, anel: false, atmo: 0x7fd4ff },
    { nome: 'Netuno', tipo: 'gelo', diam: 49244, ua: 30.07, y: 0, anel: false, atmo: 0x4e7dff },
  ];
  const sysLocal = { nome: 'Solar', pos: CENTRO.clone(), estrela: null, glow: null, rEst: 0, planetas: [], descoberto: false };
  LOCAIS.forEach((L, k) => {
    const tam = L.diam / 2 * KU, orbR = L.ua ? L.ua * UA : L.orbR;
    const { mesh, farol, casca, fis, surf, solU } = novoPlaneta(L.tipo, tam, 1000 + k * 37, L.anel, L.atmo, L.nome);
    // Velocidade orbital diferencial real (Kepler: v ∝ 1/√r), lenta de
    // propósito: o mundo continua lá quando você volta (dá para pousar).
    // atmoR = topo da atmosfera fina (fogo + arrasto só colado na superfície);
    // gravR curto com borda suave: passar ao lado não captura o foguete.
    const atmoR = fis.atmoR;
    const pl = { mesh, farol, casca, surf, atmoR, atmoCor: L.atmo, gravR: atmoR * 1.3, orbR, ang: k / LOCAIS.length * Math.PI * 2, vel: .02 / Math.sqrt(orbR), tamanho: tam, tipo: L.tipo, nome: L.nome, yOff: L.y * S, lua: null };
    if (L.nome === 'Júpiter') { // Júpiter ganha uma lua com crateras (Europa)
      const lm = new THREE.Mesh(new THREE.SphereGeometry(tam * .22, 32, 20),
        new THREE.MeshLambertMaterial({ map: texLua, fog: false, transparent: true }));
      grupo.add(lm);
      pl.lua = { mesh: lm, ang: 0, vel: .08 };
    }
    Object.assign(pl, fis, { R: tam, solU, v: new THREE.Vector3(), _p0: new THREE.Vector3() });
    sysLocal.planetas.push(pl);
  });
  sistemas.push(sysLocal);
  // O Sol é um corpo de verdade: tem posição, gravidade e pode ser visitado (cuidado com o calor!)
  const sol = Object.assign({ nome: 'Sol', mesh: Espaco.solMesh, R: Espaco.RSOL, tamanho: Espaco.RSOL, atmoCor: 0xffb050, sol: true, v: Espaco.solV },
    Planetas.fisica('Sol', 'lava', Espaco.RSOL));

  // Sistemas distantes: só estrelas e planetas SEM anel (o anel é só de Saturno).
  for (let i = 1; i < Config.nSistemas; i++) {
    const h = k => Utils.hash(i * 31 + k, 777);
    const ang = i / Config.nSistemas * Math.PI * 2 + h(1) * .7;
    const raio = 650000 + h(2) * 150000; // além de Netuno (120k): espaço profundo
    const pos = new THREE.Vector3(Math.cos(ang) * raio, 4800 + h(3) * 4200, Math.sin(ang) * raio);
    const PS = SIS_LEVES[(i - 1) % SIS_LEVES.length], cor = PS.cor, rEst = 340 + h(4) * 220;
    const estrela = new THREE.Mesh(new THREE.SphereGeometry(rEst, 24, 16),
      new THREE.MeshBasicMaterial({ color: cor, map: texGranulo, fog: false, transparent: true }));
    estrela.position.copy(pos); grupo.add(estrela);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: telaRadial('rgba(255,240,210,.9)'), transparent: true, fog: false, depthWrite: false, opacity: .9 }));
    glow.scale.set(rEst * 6, rEst * 6, 1); glow.position.copy(pos); grupo.add(glow);
    const planetas = [];
    const npl = PS.planetas;
    for (let k = 0; k < npl; k++) {
      // Longe daqui ninguém usa anel nem 'lua' (a Lua é só a nossa).
      const tipo = TIPOS[1 + Math.floor(h(6 + k) * (TIPOS.length - 1))];
      const tam = 120 + h(10 + k) * 240;
      const { mesh, farol, casca, fis, surf, solU } = novoPlaneta(tipo, tam, i * 7 + k * 13, (tipo === 'gas' || tipo === 'gelo') && h(70 + k) < PS.aneis, ATMO_TIPO[tipo] || 0x6fb7ff, '');
      const atmoR = fis.atmoR;
      const pl = { mesh, farol, casca, surf, atmoR, atmoCor: ATMO_TIPO[tipo] || 0x6fb7ff, gravR: atmoR * 1.3, orbR: 1500 + k * 950 + h(20 + k) * 300, ang: h(30 + k) * 6.28, vel: .008 + h(40 + k) * .02, tamanho: tam, tipo, nome: NOMES[i] + ' ' + 'bcde'[k], yOff: 0, lua: null };
      if (h(50 + k) > .55 && tipo !== 'gas') { // lua com crateras
        const lua = new THREE.Mesh(new THREE.SphereGeometry(tam * .28, 32, 20),
          new THREE.MeshLambertMaterial({ map: texLua, fog: false, transparent: true }));
        grupo.add(lua);
        pl.lua = { mesh: lua, ang: h(60 + k) * 6.28, vel: .05 + h(61 + k) * .06 };
      }
      Object.assign(pl, fis, { R: tam, solU, v: new THREE.Vector3(), _p0: new THREE.Vector3() });
      planetas.push(pl);
    }
    sistemas.push({ nome: NOMES[i], pos, estrela, glow, rEst, planetas, descoberto: false });
  }

  // Cinturão de asteroides: 420 rochas entre Marte e Júpiter (2,7 UA reais).
  const ROCHAS = 420;
  const cinturao = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0),
    new THREE.MeshLambertMaterial({ color: 0xffffff, fog: false, transparent: true }), ROCHAS);
  cinturao.frustumCulled = false;
  const rocha = { ang: new Float32Array(ROCHAS), rad: new Float32Array(ROCHAS), yo: new Float32Array(ROCHAS), es: new Float32Array(ROCHAS), vr: new Float32Array(ROCHAS) };
  {
    const c = new THREE.Color();
    for (let k = 0; k < ROCHAS; k++) {
      rocha.ang[k] = Math.random() * 6.283;
      rocha.rad[k] = (10000 + (Math.random() - .5) * 3000) * S;
      rocha.yo[k] = (Math.random() - .5) * 900 * S;
      rocha.es[k] = (10 + Math.random() * 40) * S;
      rocha.vr[k] = Math.random() * 6.283;
      cinturao.setColorAt(k, c.setHSL(.08 + Math.random() * .04, .18 + Math.random() * .15, .42 + Math.random() * .2));
    }
    cinturao.instanceColor.needsUpdate = true;
  }
  grupo.add(cinturao);

  // Satélites artificiais: 7 engenhocas orbitando baixo, com luz piscando.
  const satelites = [];
  for (let k = 0; k < 7; k++) {
    const g = new THREE.Group();
    const corpo = new THREE.Mesh(new THREE.BoxGeometry(22, 22, 34),
      new THREE.MeshLambertMaterial({ color: 0xc8ccd4, fog: false, transparent: true }));
    const painelM = new THREE.MeshLambertMaterial({ color: 0x2244aa, fog: false, transparent: true });
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(70, 3, 24), painelM);
    const p2 = new THREE.Mesh(new THREE.BoxGeometry(70, 3, 24), painelM);
    p1.position.x = 0; p2.position.x = 0;
    const pisca = new THREE.Sprite(new THREE.SpriteMaterial({ map: telaRadial('rgba(255,60,60,.95)'), transparent: true, fog: false, depthWrite: false }));
    pisca.scale.set(90, 90, 1);
    g.add(corpo, p1, p2, pisca); g.scale.setScalar(S);
    grupo.add(g);
    satelites.push({ g, corpo, p1, p2, pisca, r: (620 + k * 34) * S, y: CENTRO.y + (180 + (k % 3) * 45) * S, ang: k / 7 * 6.283, vel: .05 + (k % 4) * .012 });
  }

  // Estação espacial: núcleo + anel giratório, órbita baixa.
  const estacao = new THREE.Group();
  const estNucleo = new THREE.Mesh(new THREE.CylinderGeometry(18, 18, 130, 10),
    new THREE.MeshLambertMaterial({ color: 0xd8dce2, fog: false, transparent: true }));
  const estAnel = new THREE.Mesh(new THREE.TorusGeometry(85, 12, 8, 28),
    new THREE.MeshLambertMaterial({ color: 0x8a93a3, fog: false, transparent: true }));
  const estPainel = new THREE.Mesh(new THREE.BoxGeometry(220, 6, 40),
    new THREE.MeshLambertMaterial({ color: 0x1d3fae, fog: false, transparent: true }));
  estAnel.rotation.x = Math.PI / 2;
  estacao.add(estNucleo, estAnel, estPainel); estacao.scale.setScalar(S);
  grupo.add(estacao);
  const estOrb = { r: 780 * S, y: CENTRO.y + 80 * S, ang: 2.1, vel: .045 };

  // Nebulosas distantes: só cor de fundo, sem física.
  const nebulosas = [];
  for (const [nx, ny, nz, corN, esc] of [
    [-320000, 120000, -380000, 'rgba(120,80,220,.5)', 200000],
    [340000, 150000, -280000, 'rgba(60,180,220,.4)', 180000],
    [60000, 180000, 420000, 'rgba(220,90,140,.35)', 170000],
  ]) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: telaRadial(corN), transparent: true, fog: false, depthWrite: false, opacity: .16 }));
    sp.position.set(nx, ny, nz); sp.scale.set(esc, esc, 1);
    scene.add(sp); nebulosas.push(sp);
  }

  // Cometa: atravessa o sistema de tempos em tempos.
  const cometa = new THREE.Sprite(new THREE.SpriteMaterial({ map: telaRadial('rgba(180,230,255,.9)'), transparent: true, fog: false, depthWrite: false }));
  cometa.scale.set(2500, 2500, 1); grupo.add(cometa);
  const cometaSt = { p: new THREE.Vector3(-120000, 30000, -60000), v: new THREE.Vector3(3000, -400, 1100) };
  const contagem = () => sistemas.filter(s => s.descoberto).length;
  // Destinos da dobra: estrelas E planetas (cada planeta é visitável).
  // pos é referência viva: acompanha a órbita do planeta.
  const destinos = []; let fixo = null; // fixo: alvo travado pelo jogador (tecla T)
  destinos.push({ nome: 'Sol', sys: sysLocal, pl: sol, pos: sol.mesh.position, chegada: sol.R * 1.2 });
  for (const s of sistemas) {
    // Só estrela real vira destino; o sistema local se visita pelos planetas.
    if (s.estrela) destinos.push({ nome: s.nome, sys: s, pl: null, pos: s.pos, chegada: 1400 });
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
      sD[i] -= Config.warpVel * dt * (.6 + .8 * frac);
      if (sD[i] < 60) { sD[i] = 1500; const a = Math.random() * 6.283, r = 120 + Math.random() * 260; sOx[i] = Math.cos(a) * r; sOy[i] = Math.sin(a) * r; }
      _p.copy(cp).addScaledVector(dir, sD[i]).addScaledVector(_u, sOx[i]).addScaledVector(_v, sOy[i]);
      const j = i * 6;
      sPos[j] = _p.x; sPos[j + 1] = _p.y; sPos[j + 2] = _p.z;
      sPos[j + 3] = _p.x - dir.x * len; sPos[j + 4] = _p.y - dir.y * len; sPos[j + 5] = _p.z - dir.z * len;
    }
    gStreak.attributes.position.needsUpdate = true;
  }

  // Estado da dobra
  let warp = false, alvo = null, precisaSoltar = false, armado = false;
  const _alvo = new THREE.Vector3();
  // Pontua destino: perto ganha, e mirar em cheio ganha muito.
  // (Multiplicativo: a estrela no caminho não rouba a mira do planeta.)
  function pontuar(dist, angulo) { return dist * (1 + angulo * 20); }
  // Lei de aproximação: cruzeiro longe, desacelera perto para a curva fechar.
  function velAproximacao(dist) { return Utils.clamp(dist * 1.2, 350, Config.warpVel); }
  function escolherAlvo(pos, dir) {
    if (fixo) { _alvo.copy(fixo.pos).sub(pos); if (_alvo.length() < (fixo.pl ? fixo.chegada + 800 : 2500)) fixo = null; else return fixo; }
    let melhor = null, melhorScore = 1e9;
    for (const d of destinos) {
      _alvo.copy(d.pos).sub(pos);
      const dist = _alvo.length();
      if (dist < (d.pl ? d.chegada + 800 : 2500)) continue; // ignora o lugar onde já está
      _alvo.normalize();
      const angulo = Math.acos(Utils.clamp(_alvo.dot(dir), -1, 1));
      const score = pontuar(dist, angulo);
      if (score < melhorScore) { melhorScore = score; melhor = d; }
    }
    return melhor;
  }
  function ciclar(pos) { // T: troca o alvo da dobra, do mais próximo para o mais distante
    const ok = destinos.filter(d => d.pos.distanceTo(pos) >= (d.pl ? d.chegada + 800 : 2500)).sort((a, b) => a.pos.distanceTo(pos) - b.pos.distanceTo(pos));
    if (!ok.length) return fixo = null;
    return fixo = ok[(ok.indexOf(fixo) + 1) % ok.length];
  }
  let quadro = 0;
  const _m4 = new THREE.Matrix4(), _qt = new THREE.Quaternion(), _eu = new THREE.Euler(),
    _sv = new THREE.Vector3(), _pv = new THREE.Vector3();
  function atualizar(dt, t, s) {
    // Céu e astros: planetas, estrelas e Via Láctea só aparecem à noite;
    // no espaço profundo, sempre (prof cobre o dia).
    const vis = 1 - (s.dia || 0);
    // Órbitas (ecossistema vivo): cada planeta gira ao redor do centro do seu
    // sistema — os locais, ao redor da Terra; os distantes, ao redor da estrela.
    for (const sys of sistemas) {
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
        pl.ang += pl.vel * dt;
        // Sem deriva vertical: cada mundo fica no seu plano (yOff fixo), então
        // sair e voltar encontra o planeta do mesmo jeito.
        pl.mesh.position.set(
          sys.pos.x + Math.cos(pl.ang) * pl.orbR,
          sys.pos.y + (pl.yOff || 0),
          sys.pos.z + Math.sin(pl.ang) * pl.orbR);
        if (dt > 0) pl.v.copy(pl.mesh.position).sub(pl._p0).multiplyScalar(1 / dt);
        pl.farol.position.copy(pl.mesh.position);
        pl.mesh.material.uniforms.uVis.value = vis;
        pl.mesh.visible = vis > .02;
        pl.solU.value.copy(sys.estrela ? sys.pos : Espaco.solPos).sub(pl.mesh.position).normalize(); // lado iluminado aponta para o Sol
        pl.farol.material.opacity = .45 * vis;
        pl.farol.visible = vis > .02;
        if (pl.casca) {
          pl.casca.position.copy(pl.mesh.position);
          pl.casca.material.uniforms.uVis.value = vis;
          pl.casca.visible = vis > .02;
        }
        if (pl.lua) {
          pl.lua.ang += pl.lua.vel * dt;
          pl.lua.mesh.position.set(
            pl.mesh.position.x + Math.cos(pl.lua.ang) * pl.tamanho * 2.2,
            pl.mesh.position.y,
            pl.mesh.position.z + Math.sin(pl.lua.ang) * pl.tamanho * 2.2);
          pl.lua.mesh.material.opacity = vis;
          pl.lua.mesh.visible = vis > .02;
        }
      }
    }
    // Cinturão de asteroides: gira devagar; some quando a câmera está longe.
    cinturao.material.opacity = vis;
    cinturao.visible = vis > .02 && s.camPos.distanceTo(CENTRO) < 150000;
    if (cinturao.visible && (++quadro % 3 === 0)) {
      for (let k = 0; k < ROCHAS; k++) {
        rocha.ang[k] += dt * 220 / rocha.rad[k];
        rocha.vr[k] += dt * .4;
        _eu.set(rocha.vr[k], rocha.vr[k] * 1.3, 0);
        _qt.setFromEuler(_eu);
        _pv.set(CENTRO.x + Math.cos(rocha.ang[k]) * rocha.rad[k], CENTRO.y + rocha.yo[k], CENTRO.z + Math.sin(rocha.ang[k]) * rocha.rad[k]);
        _sv.setScalar(rocha.es[k]);
        _m4.compose(_pv, _qt, _sv);
        cinturao.setMatrixAt(k, _m4);
      }
      cinturao.instanceMatrix.needsUpdate = true;
    }
    // Satélites: órbita baixa e luz vermelha piscando.
    for (const st of satelites) {
      st.ang += st.vel * dt;
      st.g.position.set(Math.cos(st.ang) * st.r, st.y + Math.sin(t * .001 + st.r) * 30, Math.sin(st.ang) * st.r);
      st.g.rotation.y = -st.ang;
      st.pisca.material.opacity = (.35 + .65 * Math.abs(Math.sin(t * .004 + st.ang * 3))) * vis;
      st.g.visible = vis > .02;
      st.corpo.material.opacity = vis; st.p1.material.opacity = vis; st.p2.material.opacity = vis;
    }
    // Estação espacial em órbita baixa.
    estOrb.ang += estOrb.vel * dt;
    estacao.position.set(Math.cos(estOrb.ang) * estOrb.r, estOrb.y, Math.sin(estOrb.ang) * estOrb.r);
    estacao.rotation.y += dt * .3;
    estNucleo.material.opacity = vis; estAnel.material.opacity = vis; estPainel.material.opacity = vis;
    estacao.visible = vis > .02;
    // Cometa: cruza o céu e reaparece do outro lado.
    cometaSt.p.addScaledVector(cometaSt.v, dt);
    if (cometaSt.p.length() > 400000) cometaSt.p.set(-120000, 30000, -60000);
    cometa.position.copy(cometaSt.p);
    cometa.material.opacity = .8 * vis;
    cometa.visible = vis > .02;
    for (const nb of nebulosas) { nb.material.opacity = .16 * vis; nb.visible = vis > .02; }
    // Estrelas nítidas aparecem à noite e dominam no espaço
    ceuProfundo.position.copy(s.camPos);
    for (const camada of camadasEstrelas) camada.material.opacity = vis;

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
          destTxt = alvo.nome + ' · ' + (dist / 1000).toFixed(1) + ' al · X para parar';
        }
      } else warp = false;
    } else if (noEspaco) {
      if (!s.boost) precisaSoltar = false;
      if (s.boost && !precisaSoltar && s.boostSeg >= Config.warpCarga) {
        alvo = escolherAlvo(s.pos, s.dir);
        if (alvo) { warp = true; armado = false; }
      } else if (s.boost) { const pr = precisaSoltar ? null : escolherAlvo(s.pos, s.dir); destTxt = precisaSoltar ? 'segure de novo' : 'carregando dobra → ' + (pr ? pr.nome : '…'); }
      else destTxt = 'segure o foguete para a dobra';
    }
    // Riscos crescem com a velocidade: parados são pontos, em c dilatam
    const frac = Utils.clamp(((s.vel || 0) - 400) / (Config.warpVel - 400), 0, 1);
    streaks.material.opacity = .1 + .4 * frac;
    streaks.visible = warp || !!s.hiper;
    if (warp || s.hiper) atualizarStreaks(s.camPos, s.dir, dt, frac);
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
  return { cinturao: { n: ROCHAS, d: rocha, raio: 10000 * S, folga: 1500 * S + 240, altura: 450 * S + 240 }, sol, ciclar, alvoAtual: escolherAlvo, fixoAtual: () => fixo, atualizar, contagem, sistemas, visAlvo, pontuar, velAproximacao, CENTRO, corpoProximo, aquecimento };
})();
